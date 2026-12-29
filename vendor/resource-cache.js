const STORE_NAME = "resources";

export function createResourceCache(databaseName = "modelica-studio-openmodelica") {
  let databasePromise;

  function openDatabase() {
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName, 2);
        request.onupgradeneeded = event => {
          if (!request.result.objectStoreNames.contains(STORE_NAME))
            request.result.createObjectStore(STORE_NAME, {keyPath: "url"});
          const sizes = request.result.createObjectStore("sizes");
          // Index existing installations once, without rewriting the binary files.
          if (event.oldVersion === 1) {
            const scan = request.transaction.objectStore(STORE_NAME).openCursor();
            scan.onsuccess = () => {
              const cursor = scan.result;
              if (!cursor) return;
              sizes.put(cursor.value.bytes.byteLength, cursor.key);
              cursor.continue();
            };
          }
        };
        request.onsuccess = () => {
          const database = request.result;
          database.onversionchange = () => database.close();
          resolve(database);
        };
        request.onerror = () => reject(request.error || new Error("無法開啟本機模擬資源快取。"));
        request.onblocked = () => reject(new Error("請關閉其他舊版建模分頁，再重新整理以更新快取。"));
      });
    }
    return databasePromise;
  }

  return {
    async entries() {
      const database = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = database.transaction("sizes", "readonly");
        const entries = [];
        const request = transaction.objectStore("sizes").openCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          entries.push({url: cursor.key, size: cursor.value});
          cursor.continue();
        };
        transaction.oncomplete = () => resolve(entries);
        transaction.onerror = () => reject(transaction.error || new Error("無法讀取運算模組清單。"));
        transaction.onabort = () => reject(transaction.error || new Error("運算模組清單讀取已中止。"));
      });
    },
    async remove(url) {
      const database = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = database.transaction([STORE_NAME, "sizes"], "readwrite");
        transaction.objectStore(STORE_NAME).delete(url);
        transaction.objectStore("sizes").delete(url);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error || new Error("無法移除運算模組紀錄。"));
        transaction.onabort = () => reject(transaction.error || new Error("移除運算模組紀錄已中止。"));
      });
    },
    async clear() {
      const database = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = database.transaction([STORE_NAME, "sizes"], "readwrite");
        transaction.objectStore(STORE_NAME).clear();
        transaction.objectStore("sizes").clear();
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error || new Error("無法清除運算模組。"));
        transaction.onabort = () => reject(transaction.error || new Error("清除運算模組已中止。"));
      });
    },
    async get(url) {
      const database = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readonly");
        const request = transaction.objectStore(STORE_NAME).get(url);
        request.onsuccess = () => {
          const bytes = request.result && request.result.bytes;
          resolve(bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : null);
        };
        request.onerror = () => reject(request.error || new Error("無法讀取本機模擬資源快取。"));
      });
    },
    async put(url, bytes) {
      const database = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = database.transaction([STORE_NAME, "sizes"], "readwrite");
        transaction.objectStore("sizes").put(bytes.byteLength, url);
        const data = bytes.byteLength === bytes.buffer.byteLength ? bytes.buffer :
          bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        transaction.objectStore(STORE_NAME).put({url, bytes: data});
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error || new Error("無法寫入本機模擬資源快取。"));
        transaction.onabort = () => reject(transaction.error || new Error("本機模擬資源快取寫入已中止。"));
      });
    },
    async close() {
      if (databasePromise) (await databasePromise).close();
    }
  };
}
