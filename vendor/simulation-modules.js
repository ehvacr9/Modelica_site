import {createResourceCache} from "./resource-cache.js";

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

async function download(url, status) {
  const label = url.split("/").pop();
  const response = await fetch(url, {cache: "no-store"});
  if (!response.ok) throw new Error(`${label} 下載失敗：HTTP ${response.status}`);
  const total = Number(response.headers.get("content-length")) || 0;
  const reader = response.body.getReader(), chunks = [];
  let received = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    status(`下載 ${label}：${(received / 1048576).toFixed(1)} MB${total ? ` / ${(total / 1048576).toFixed(1)} MB` : ""}`);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  await modules.storage.put(url, bytes);
}

export async function installModules(prepare, status) {
  return withModuleLock(async () => {
    await modules.begin();
    const persistent = navigator.storage?.persist ? await navigator.storage.persist() : false;
    for (const url of runtimeFiles) {
      if (!await modules.storage.get(url)) await download(url, status);
    }
    await prepare();
    await modules.complete();
    return {persistent, ...await modules.status()};
  });
}

export async function clearModules() {
  return withModuleLock(() => modules.clear());
}
