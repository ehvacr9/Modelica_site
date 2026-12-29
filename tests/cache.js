import {createResourceCache} from "../vendor/resource-cache.js";
import {readDownload, createModuleStore, runtimeFiles, withModuleLock} from "../vendor/simulation-modules.js?v=2";

const output = document.getElementById("results");
const databaseName = `modelica-studio-cache-test-${Date.now()}-${Math.random()}`;
const cache = createResourceCache(databaseName);
const url = "https://cache-test.invalid/resource.bin";
const assert = (condition, message) => { if (!condition) throw new Error(message); };

try {
  for (const headers of [{}, {"Content-Length":"2"}, {"Content-Length":"9"}, {"Content-Encoding":"gzip","Content-Length":"2"}]) {
    const result = await readDownload(new Response(new Uint8Array([7,8,9]), {headers}), () => {});
    assert(result.join() === "7,8,9", "下載長度不符時仍應完整保留內容");
  }
  await new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore("resources", {keyPath:"url"});
      store.put({url:"legacy", bytes:new Uint8Array([42]).buffer});
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => { request.result.close(); resolve(); };
  });
  assert((await cache.entries())[0].size === 1 && (await cache.get("legacy"))[0] === 42, "舊快取升級失敗");
  await cache.remove("legacy");
  assert(await cache.get(url) === null, "空快取應回傳未命中");
  await cache.put(url, new Uint8Array([0, 7, 128, 255]));
  const first = await cache.get(url);
  assert(first && Array.from(first).join(",") === "0,7,128,255", "快取未保留資源位元組");
  await cache.put(url, new Uint8Array([3, 5]));
  const replaced = await cache.get(url);
  assert(replaced && Array.from(replaced).join(",") === "3,5", "快取更新未取代舊資源");
  output.textContent = "PASS cache miss, byte persistence, and replacement\n";
  const modules = createModuleStore(cache);
  assert(!(await modules.status()).ready, "未安裝不應標示就緒");
  await modules.begin();
  for (const runtime of runtimeFiles) await cache.put(runtime, new Uint8Array([1, 2, 3]));
  assert(!(await modules.status()).ready, "僅下載引擎不應標示已安裝");
  await modules.complete();
  assert((await modules.status()).ready, "完整安裝紀錄應標示就緒");
  const reopened = createModuleStore(createResourceCache(databaseName));
  assert((await reopened.status()).ready, "重新建立儲存服務後應保留安裝紀錄");
  await reopened.storage.close();
  output.textContent += "PASS installation requires completion and survives reopening\n";
  await cache.remove(runtimeFiles[0]);
  assert(!(await modules.status()).ready, "遺失引擎不應標示就緒");
  await cache.put(runtimeFiles[0], new Uint8Array([1]));
  assert(!(await modules.status()).ready, "檔案大小變更應要求重新安裝");
  await modules.begin();
  assert(!(await modules.status()).ready, "重新下載中不應使用舊的安裝紀錄");
  output.textContent += "PASS missing, changed and interrupted modules are not ready\n";
  await modules.clear();
  const cleared = await modules.status();
  assert(!cleared.ready && cleared.bytes === 0 && await cache.get(url) === null,
    "清除應釋出所有模組與安裝紀錄");
  output.textContent += "PASS clearing removes all bytes and installation status\n";
  await withModuleLock(async () => {
    let blocked = false;
    try { await withModuleLock(() => { throw new Error("不應進入第二個操作"); }); }
    catch (error) { blocked = error.message.includes("其他分頁"); }
    assert(blocked, "同時操作應拒絕，避免清除下載中的檔案");
  });
  output.textContent += "PASS concurrent module operations are rejected";
  output.dataset.failures = "0";
} catch (error) {
  output.textContent += `\nFAIL ${error.message}`;
  output.dataset.failures = "1";
} finally {
  await cache.close();
  await new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(databaseName);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error || new Error("無法清除快取測試資料庫。"));
    request.onblocked = () => reject(new Error("快取測試資料庫仍在使用中。"));
  });
}
