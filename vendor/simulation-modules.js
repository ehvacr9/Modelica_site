import {createResourceCache} from "./resource-cache.js?v=2";

const VERSION = "omc-3d51a586ef-msl-4.1.0-buildings-14.0.0-1";
const RECEIPT = "module:installation";
export const runtimeFiles = [
  "omc/OpenModelicaCompiler_bg.wasm",
  "wasm-blobs/index.json",
  "wasm-blobs/libc_pic.wasm",
  "wasm-blobs/liblapack.wasm",
  "wasm-blobs/ModelicaUtilities.wasm"
].map(path => new URL(path, import.meta.url).href);

export function createModuleStore(storage = createResourceCache()) {
  return {
    storage,
    async status() {
      const entries = await storage.entries();
      const bytes = await storage.get(RECEIPT);
      let receipt = null;
      if (bytes) receipt = JSON.parse(new TextDecoder().decode(bytes));
      const sizes = new Map(entries.map(entry => [entry.url, entry.size]));
      const ready = receipt?.version === VERSION && Array.isArray(receipt.files) &&
        runtimeFiles.every(url => sizes.has(url)) &&
        receipt.files.every(file => sizes.get(file.url) === file.size);
      return {ready, bytes: entries.reduce((sum, entry) => sum + entry.size, 0)};
    },
    async begin() {
      await storage.remove(RECEIPT);
    },
    async complete() {
      const files = (await storage.entries()).filter(entry => entry.url !== RECEIPT);
      if (!runtimeFiles.every(url => files.some(file => file.url === url)))
        throw new Error("運算模組下載不完整，請重新下載。");
      await storage.put(RECEIPT, new TextEncoder().encode(JSON.stringify({version: VERSION, files})));
    },
    async clear() {
      await storage.clear();
    }
  };
}

const modules = createModuleStore();

export async function getModuleStatus() {
  return modules.status();
}

export async function withModuleLock(task) {
  if (!navigator.locks) throw new Error("此瀏覽器不支援運算模組鎖定，請使用新版瀏覽器與 HTTPS 或 localhost。");
  return navigator.locks.request("modelica-studio-modules", {ifAvailable: true}, lock => {
    if (!lock) throw new Error("其他分頁正在下載、模擬或清除運算模組，請稍後再試。");
    return task();
  });
}

export async function readDownload(response, progress) {
  const length = Number(response.headers.get("content-length"));
  const total = !response.headers.get("content-encoding") && Number.isSafeInteger(length) && length > 0 ? length : 0;
  const reader = response.body.getReader();
  let buffer = new Uint8Array(Math.min(total, 128 * 1024 * 1024));
  let received = 0, last = performance.now();
  progress(0, total);
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    if (received + value.length > buffer.length) {
      const larger = new Uint8Array(Math.max(received + value.length, Math.ceil(buffer.length * 1.5)));
      larger.set(buffer);
      buffer = larger;
    }
    buffer.set(value, received);
    received += value.length;
    const now = performance.now();
    if (now - last >= 100) {
      progress(received, total);
      last = now;
    }
  }
  progress(received, total);
  return buffer.subarray(0, received);
}

async function download(url, status) {
  const label = url.split("/").pop();
  const response = await fetch(url, {cache: "no-store"});
  if (!response.ok) throw new Error(`${label} 下載失敗：HTTP ${response.status}`);
  const bytes = await readDownload(response, (received, total) => {
    status(`下載 ${label}：${(received / 1048576).toFixed(1)} MB${total ? ` / ${(total / 1048576).toFixed(1)} MB` : ""}`);
  });
  await modules.storage.put(url, bytes);
}

export async function installModules(prepare, status) {
  return withModuleLock(async () => {
    await modules.begin();
    const persistent = navigator.storage?.persist ? await navigator.storage.persist() : false;
    const cached = new Set((await modules.storage.entries()).map(entry => entry.url));
    const pending = runtimeFiles.filter(url => !cached.has(url));
    // Keep the lock until every active write has settled, even after a failure.
    let failure;
    async function next() {
      while (!failure && pending.length) {
        try { await download(pending.shift(), status); }
        catch (error) { failure = error; }
      }
    }
    await Promise.all([next(), next(), next()]);
    if (failure) throw failure;
    await prepare();
    await modules.complete();
    return {persistent, ...await modules.status()};
  });
}

export async function clearModules() {
  return withModuleLock(() => modules.clear());
}
