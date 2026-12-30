// OMShell omc Web Worker.
//
// On wasm the omc compiler is a *separate* wasm module (built from
// libopenmodelica_compiler, `web` target) that exports omc_init/omc_eval/
// omc_set_env (see libopenmodelica_compiler/src/wasm_api.rs). Running it on the
// UI thread froze the page for the duration of every command, so it is hosted
// here instead: a dedicated module Worker that the GUI talks to via postMessage
// (see omshell_core::driver, wasm). The UI thread stays free, so the spinner
// animates and input keeps responding while omc works.
//
// The build stages this file at the web root next to the omc module, so the
// `./omc/` import below resolves regardless of which OMShell page loads it.
//
// Downloads: omc_eval is synchronous and cannot await a fetch, so a command that
// needs a file (installPackage, updatePackageIndex, ...) does not fetch it
// itself — Curl_wasm records the missing file as "pending" and the command fails.
// evalWithDownloads() drains that pending list (omc_take_pending_downloads),
// fetches each file here with a streaming reader (posting {progress} so the GUI
// can show a real download bar), stages the bytes in the store (wasi_write_file), and
// re-runs the command, which now finds them. This needs no SharedArrayBuffer /
// cross-origin isolation. See openmodelica_script_util/src/Curl_wasm.rs.
//
// The init/version orchestration mirrors the omshell_omc native backend
// (init_session / eval_with_errors in lib.rs); keep the two in step.
import init, {
  omc_init,
  omc_eval,
  omc_set_env,
  wasi_path_open,
  wasi_fd_read,
  wasi_fd_close,
  wasi_path_filestat_get,
  wasi_readdir,
  wasi_write_file,
  wasi_write_files,
  wasi_remove,
  wasi_rename,
  omc_take_pending_downloads,
  omc_take_plot_commands,
} from "./omc/OpenModelicaCompiler.js";
// omc_abi exists only when the omc module is built with `scripting_api` (the
// OMEdit web client). A named import of a missing export would break the worker
// for OMShell/OMNotebook, so reach it through the namespace and feature-detect it.
import * as OmcModule from "./omc/OpenModelicaCompiler.js";
import { installWasmBlobs } from "./wasm-blobs.js";
import { installFmuAot } from "./fmu-aot.js";
import { describeError } from "./wasm-stack.js";
import { createResourceCache } from "./resource-cache.js?v=2";
import { runtimeFiles, readDownload } from "./simulation-modules.js?v=2";

// Self-ID so a page console shows which omc_worker.js loaded (cache diagnosis).
console.log("omc_worker.js loaded (WASI file surface)");

const resourceCache = createResourceCache();
let allowDownloads = false;
let ready;

// Cooperative cancel + live progress (OMEdit-wasm): a long omc call (simulate,
// installPackage, …) blocks here, so the main thread shares a SharedArrayBuffer
// "control block" the worker reads/writes with Atomics. Layout (Int32Array):
//   [0] cancel   main→worker  0 run / 1 cancel requested (omc polls per step)
//   [1] progress worker→main  permille 0..1000, or -1 indeterminate
//   [2] phase    worker→main  0 idle,1 download,2 parse,3 instantiate,4 backend,5 sim
//   [3] generation main→both  bumped per op so a stale read is ignored
// Null-safe until the main thread hands over the buffer (`controlBuf`/`cancelBuf`).
let controlView = null;
// Set once the page hands over a port to the FMU native-platform compiler.
let fmuAot = false;
let lastProgress = {permille: -2, phase: -1};
globalThis.__omcPollCancel = () => (controlView ? Atomics.load(controlView, 0) : 0);
globalThis.__omcReportProgress = (permille, phase) => {
  if (phase !== lastProgress.phase || permille === -1 && lastProgress.permille !== -1 ||
      Math.abs(permille - lastProgress.permille) >= 10 || permille === 1000) {
    self.postMessage({kind: "simulationProgress", permille, phase});
    lastProgress = {permille, phase};
  }
  // Guard length so an older 4-byte (cancel-only) buffer doesn't throw.
  if (controlView && controlView.length >= 3) {
    Atomics.store(controlView, 1, permille);
    Atomics.store(controlView, 2, phase);
  }
};
// Clear cancel + progress once an op finishes, so a cancel flag set during (or
// after) one op never leaks into the next and spuriously aborts it — the flag is
// strictly per-op. Called after each eval/abi completes.
function resetControl() {
  if (!controlView) return;
  Atomics.store(controlView, 0, 0);
  if (controlView.length >= 3) {
    Atomics.store(controlView, 1, -1);
    Atomics.store(controlView, 2, 0);
  }
}

// Read a whole file from the worker store through the WASI preview1 flow
// (path_open → fd_read → fd_close). Returns a Uint8Array or undefined if absent.
function wasiReadFile(path) {
  const fd = wasi_path_open(path);
  if (fd < 0) return undefined;
  try {
    return wasi_fd_read(fd) || undefined;
  } finally {
    wasi_fd_close(fd);
  }
}

// Instantiate the omc wasm module once. omc_set_env mirrors the old host page:
// builtins resolve by basename, so OPENMODELICAHOME only needs to be non-empty.
async function initializeRuntime() {
  self.postMessage({kind: "status", message: "從裝置讀取 OpenModelica 引擎…"});
  const wasm = await resourceCache.get(runtimeFiles[0]);
  if (!wasm) throw new Error("尚未下載 OpenModelica 引擎，請先下載運算模組。");
  self.postMessage({kind: "status", message: "初始化 OpenModelica WebAssembly 引擎…"});
  const [, ...entries] = await Promise.all([
    init({module_or_path: wasm}),
    ...runtimeFiles.slice(1).map(async url => {
      const bytes = await resourceCache.get(url);
      if (!bytes) throw new Error("運算模組不完整，請重新下載。");
      return [url.split("/").pop(), bytes];
    })
  ]);
  installWasmBlobs(new Map(entries));
  omc_set_env("OPENMODELICAHOME", "/usr");
}

const trim = (s) => (s ?? "").trim();
const unquote = (s) => s.replace(/^"+|"+$/g, "");

// Mirrors omshell_omc's trims: result is just trimmed; diagnostics and the
// version string also have their surrounding quotes stripped.
const cleanError = (s) => trim(unquote(trim(s)));

// Stream one URL into a Uint8Array, posting {progress} as bytes arrive. `total`
// is 0 when the server sends no Content-Length (indeterminate bar).
async function fetchWithProgress(url, label) {
  const resp = await fetch(url, {cache: "no-store"});
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return readDownload(resp, (done, total) => {
    self.postMessage({kind: "progress", file: label, done, total});
  });
}

// Simulation reads installed files only; explicit installation may try mirrors.
async function fetchToVfs(urls, filename) {
  const label = filename.split("/").pop() || filename;
  for (const url of urls) {
    const cached = await resourceCache.get(url);
    if (cached) {
      self.postMessage({kind: "cache", state: "hit", file: label});
      wasi_write_file(filename, cached);
      return;
    }
  }
  if (!allowDownloads) throw new Error(`本機運算模組缺少 ${label}，請重新下載運算模組；模擬不會自動下載。`);
  const errors = [];
  for (const url of urls) {
    let bytes;
    try {
      bytes = await fetchWithProgress(url, label);
    } catch (error) {
      errors.push(`${url}: ${String(error)}`);
      continue;
    }
    wasi_write_file(filename, bytes);
    await resourceCache.put(url, bytes);
    self.postMessage({kind: "cache", state: "stored", file: label});
    return;
  }
  throw new Error(`${label} 下載失敗：${errors.join("; ")}`);
}

// Run `src`, then satisfy any downloads it requested and run it again, until it
// needs nothing new. `attempted` stops an undownloadable file from looping
// forever (the file stays absent, so the final run surfaces omc's own error).
async function evalWithDownloads(src) {
  const attempted = new Set();
  for (;;) {
    const result = omc_eval(src);
    const pending = omc_take_pending_downloads() || [];
    const todo = pending.filter((p) => !attempted.has(p.filename));
    if (todo.length === 0) return result;
    omc_eval("getErrorString()"); // discard the aborted run's diagnostics
    omc_take_plot_commands(); // and any plots it recorded before aborting
    for (const item of todo) {
      attempted.add(item.filename);
      await fetchToVfs(item.urls, item.filename);
    }
  }
}

// One typed OMEdit ABI call (JSON request -> JSON reply), draining downloads the
// call triggers (installPackage, loadModel deps) and retrying, like evalWithDownloads.
async function abiWithDownloads(request) {
  const attempted = new Set();
  for (;;) {
    const response = OmcModule.omc_abi(request);
    const pending = omc_take_pending_downloads() || [];
    const todo = pending.filter((p) => !attempted.has(p.filename));
    if (todo.length === 0) return response;
    omc_eval("getErrorString()"); // discard the aborted call's diagnostics
    omc_take_plot_commands(); // and any plots it recorded before aborting
    for (const item of todo) {
      attempted.add(item.filename);
      await fetchToVfs(item.urls, item.filename);
    }
  }
}

async function doInit(installMsl) {
  self.postMessage({kind: "status", message: "建立 OpenModelica 工作階段…"});
  if (!omc_init()) {
    return { kind: "ready", ok: false, error: "omc_init() failed" };
  }
  // Point the omc driver's cancel poll at __omcPollCancel (feature-detected).
  if (typeof OmcModule.omc_enable_cancel_poll === "function") {
    OmcModule.omc_enable_cancel_poll();
  }
  // Route omc progress reports into the control block (feature-detected).
  if (typeof OmcModule.omc_enable_progress_sink === "function") {
    OmcModule.omc_enable_progress_sink();
  }
  // The bundle's side modules (feature-detected).
  if (typeof OmcModule.omc_enable_wasm_blobs === "function") {
    OmcModule.omc_enable_wasm_blobs();
  }
  if (fmuAot && typeof OmcModule.omc_enable_fmu_aot === "function") {
    OmcModule.omc_enable_fmu_aot();
  }
  // The browser omc has no pre-installed library, so install the MSL to make the
  // shell immediately usable. Best-effort: a failure (e.g. no network) only
  // surfaces its diagnostics, it does not stop the shell from starting. A client
  // that wants its window up first (OMShell-qt) passes installMsl=false and runs
  // installPackage(Modelica) itself as an ordinary command after it is visible.
  let message = "";
  if (installMsl) {
    self.postMessage({kind: "status", message: "解壓與準備 Modelica 函式庫（首次載入可能需要數分鐘）…"});
    await evalWithDownloads('installPackage(Modelica, "4.1.0")');
    message = cleanError(omc_eval("getErrorString()"));
  }
  const version = unquote(trim(omc_eval("getVersion()")));
  const fmuPlatforms =
    fmuAot && typeof OmcModule.omc_fmu_platforms === "function" ? OmcModule.omc_fmu_platforms() : [];
  const fmuCsSolvers =
    typeof OmcModule.omc_fmu_cs_solvers === "function" ? OmcModule.omc_fmu_cs_solvers() : [];
  return { kind: "ready", ok: true, version, message, fmuPlatforms, fmuCsSolvers };
}

// Plot commands the eval recorded, each with the bytes of its result file from
// the VFS, plus the transferable buffers for postMessage. `args` is the 18
// PlotCallback strings (result file at [0]). Clients that don't plot ignore it.
function collectPlots() {
  const cmds = omc_take_plot_commands() || [];
  const plots = [];
  const transfer = [];
  for (const args of cmds) {
    const file = args[0] || "";
    const bytes = file ? wasiReadFile(file) : undefined;
    plots.push({ args, file, bytes });
    if (bytes) transfer.push(bytes.buffer);
  }
  return { plots, transfer };
}

// `keepErrors` (OMEdit): leave omc's Error buffer intact instead of draining it
// into `error`. OMEdit reads diagnostics itself via the typed
// getMessagesStringInternal ABI (OMCProxy::printMessagesStringInternal), exactly
// as the native build does; draining here would empty the buffer first and the
// GUI would show nothing. OMShell/OMNotebook leave it unset and consume `error`.
async function doEval(src, keepErrors) {
  const result = trim(await evalWithDownloads(src));
  const error = keepErrors ? "" : cleanError(omc_eval("getErrorString()"));
  const { plots, transfer } = collectPlots();
  return {
    msg: { kind: "done", result, error, plots, keep: src.trim() !== "quit()" },
    transfer,
  };
}

let buildingsMount = "";
async function prepareBuildings() {
  try {
    const {archiveURL, externalsURL, mount, projectBuildings} = await import("./buildings.js?v=20261231-10");
    const [bytes, externals] = await Promise.all([resourceCache.get(archiveURL),resourceCache.get(externalsURL)]);
    if (!bytes || !externals) return false;
    const written = OmcModule.omc_vfs_load_zip(mount + "Resources/Library/wasm32-wasip1/omc-1", externals);
    if (written < 1) throw new Error("Missing Buildings WebAssembly resources");
    const files = await projectBuildings(bytes, wasi_write_files);
    buildingsMount = mount;
    self.postMessage({kind:"status", message:"已準備 Buildings 元件與相依資源（" + files + " 個檔案）"});
    return true;
  } catch (error) {
    console.warn("使用完整 Buildings 函式庫", error);
    self.postMessage({kind:"status", message:"改用完整 Buildings 函式庫：" + error.message});
    return false;
  }
}

self.onmessage = async (e) => {
  const msg = e.data;
  // One-way setup message (no reply): store the shared control block. Before
  // `await ready` so it is in place before the first long call. `cancelBuf` is
  // the old name for the same message (a 4-byte cancel-only buffer).
  if (msg.cmd === "controlBuf" || msg.cmd === "cancelBuf") {
    try { controlView = msg.buf ? new Int32Array(msg.buf) : null; } catch (_) { controlView = null; }
    return;
  }
  if (msg.cmd === "fmuAotPort") {
    installFmuAot(msg.port);
    fmuAot = true;
    return;
  }
  try {
    if (msg.cmd === "init" && !ready) {
      allowDownloads = msg.allowDownloads === true;
      ready = initializeRuntime();
    }
    await ready;
    if (msg.cmd === "reuse") {
      allowDownloads = false;
      self.postMessage({kind: "reused", ok: true});
    } else if (msg.cmd === "init") {
      self.postMessage({kind: "runtimeReady"});
      self.postMessage(await doInit(msg.installMsl !== false));
    } else if (msg.cmd === "eval") {
      const prepare = msg.projectBuildings && msg.src === 'installPackage(Buildings, "14.0.0")';
      // Explicit installation still lets OMC resolve and cache all dependencies.
      if (prepare && !allowDownloads && await prepareBuildings()) {
        resetControl();
        self.postMessage({kind: "done", result: "true", projected: true});
        return;
      }
      const src = buildingsMount && msg.src === "loadModel(Buildings)" ?
        'loadFile("' + buildingsMount + 'package.mo", uses=false)' : msg.src;
      const { msg: reply, transfer } = await doEval(src, msg.keepErrors);
      if (prepare && allowDownloads && reply.result === "true") reply.projected = await prepareBuildings();
      resetControl();
      // Transfer the result-file buffers (zero-copy) rather than clone them.
      self.postMessage(reply, transfer);
    } else if (msg.cmd === "abi") {
      // Typed OMEdit call. `id` correlates the reply with the page-side promise
      // (Module.omcAbiCall). `response` is the JSON string omc_abi_dispatch made.
      const response =
        typeof OmcModule.omc_abi === "function"
          ? await abiWithDownloads(msg.request)
          : JSON.stringify({ error: "omc_abi unavailable (omc built without the scripting_api feature)" });
      resetControl();
      self.postMessage({ kind: "abiResult", id: msg.id, response });
    } else if (msg.cmd === "vfsGet") {
      // OMEdit reads some files (library index, install manifests, visual.xml)
      // on the main thread; omc wrote them into this worker's store, so read them
      // back through the WASI surface and hand the bytes to the page's file engine.
      let bytes;
      try { bytes = wasiReadFile(msg.path); } catch (e) { bytes = undefined; }
      // Tutorial runs have distinct result names. Release each CSV after reading
      // so a series of examples does not keep every result in the worker VFS.
      if (bytes && msg.consume && /^Studio\w+_res\.csv$/.test(msg.path)) {
        try { wasi_remove(msg.path); } catch { /* best effort */ }
      }
      const transfer = bytes ? [bytes.buffer] : [];
      self.postMessage({ kind: "vfsResult", id: msg.id, bytes: bytes || null }, transfer);
    } else if (msg.cmd === "vfsList") {
      // Directory enumeration for the page's QDir over worker-owned paths
      // (WASI fd_readdir). Returns [{ name, isDir }]; [] for a missing/empty dir.
      let entries;
      try { entries = wasi_readdir(msg.path) || []; } catch (e) { entries = []; }
      self.postMessage({ kind: "vfsListResult", id: msg.id, entries });
    } else if (msg.cmd === "vfsPut") {
      // The page writes into this worker's store, so omc and the GUI share one
      // filesystem and loadFile/setSourceFile find what the GUI wrote.
      let ok = true;
      try { wasi_write_file(msg.path, msg.bytes); } catch (e) { ok = false; }
      self.postMessage({ kind: "vfsPutResult", id: msg.id, ok });
    } else if (msg.cmd === "vfsPutMany") {
      // Bulk write, for restoring a cached cloud package tree in one round trip
      // rather than one per file. `written` lets the page verify completeness.
      let written = 0;
      try { written = wasi_write_files(msg.entries); } catch (e) { written = -1; }
      self.postMessage({ kind: "vfsPutManyResult", id: msg.id, written });
    } else if (msg.cmd === "vfsLoadZip") {
      // A zipped library the GUI picked: unzipped straight into this store, so
      // loadFile finds the Resources/ next to the .mo.
      let written = -1;
      let error = "";
      try {
        written = OmcModule.omc_vfs_load_zip(msg.mount, msg.bytes);
      } catch (e) {
        error = String(e);
      }
      self.postMessage({ kind: "vfsLoadZipResult", id: msg.id, written, error });
    } else if (msg.cmd === "vfsRemove") {
      // File or whole subtree; the store's directories are implicit.
      let ok = false;
      try { ok = wasi_remove(msg.path); } catch (e) { ok = false; }
      self.postMessage({ kind: "vfsRemoveResult", id: msg.id, ok });
    } else if (msg.cmd === "vfsRename") {
      let ok = false;
      try { ok = wasi_rename(msg.from, msg.to); } catch (e) { ok = false; }
      self.postMessage({ kind: "vfsRenameResult", id: msg.id, ok });
    } else if (msg.cmd === "vfsStat") {
      // WASI path_filestat_get's size (-1 if absent), for the file engine's size().
      let size;
      try { size = wasi_path_filestat_get(msg.path); } catch (e) { size = -1; }
      self.postMessage({ kind: "vfsStatResult", id: msg.id, size });
    }
  } catch (err) {
    // A trap inside omc must not silently wedge the shell: report it on the
    // channel the GUI is waiting on so it clears `busy`.
    if (msg.cmd === "init") {
      self.postMessage({ kind: "ready", ok: false, error: describeError(err) });
    } else if (msg.cmd === "abi") {
      self.postMessage({ kind: "abiResult", id: msg.id, response: JSON.stringify({ error: describeError(err) }) });
    } else {
      self.postMessage({ kind: "done", result: "", error: describeError(err), keep: true });
    }
  }
};
