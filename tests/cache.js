import {createResourceCache} from "../vendor/resource-cache.js";

const output = document.getElementById("results");
const databaseName = `modelica-studio-cache-test-${Date.now()}-${Math.random()}`;
const cache = createResourceCache(databaseName);
const url = "https://cache-test.invalid/resource.bin";
const assert = (condition, message) => { if (!condition) throw new Error(message); };

try {
  assert(await cache.get(url) === null, "空快取應回傳未命中");
  await cache.put(url, new Uint8Array([0, 7, 128, 255]));
  const first = await cache.get(url);
  assert(first && Array.from(first).join(",") === "0,7,128,255", "快取未保留資源位元組");
  await cache.put(url, new Uint8Array([3, 5]));
  const replaced = await cache.get(url);
  assert(replaced && Array.from(replaced).join(",") === "3,5", "快取更新未取代舊資源");
  output.textContent = "PASS cache miss, byte persistence, and replacement";
  output.dataset.failures = "0";
} catch (error) {
  output.textContent = `FAIL ${error.message}`;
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
