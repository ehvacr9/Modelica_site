const STORE_NAME = "resources";

export function createResourceCache(databaseName = "modelica-studio-openmodelica") {
  let databasePromise;

  function openDatabase() {
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName, 1);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains(STORE_NAME))
            request.result.createObjectStore(STORE_NAME, {keyPath: "url"});
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("無法開啟本機模擬資源快取。"));
        request.onblocked = () => reject(new Error("本機模擬資源快取正在由其他分頁更新。"));
      });
    }
    return databasePromise;
  }

  return {
    async entries() {
      const database = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readonly");
        const entries = [];
        const request = transaction.objectStore(STORE_NAME).openCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          entries.push({url: cursor.key, size: cursor.value.bytes.byteLength});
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
        const transaction = database.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).delete(url);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error || new Error("無法移除運算模組紀錄。"));
        transaction.onabort = () => reject(transaction.error || new Error("移除運算模組紀錄已中止。"));
      });
    },
    async clear() {
      const database = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).clear();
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
        const transaction = database.transaction(STORE_NAME, "readwrite");
        const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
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
