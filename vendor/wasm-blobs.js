// omc_eval requests side modules synchronously, so preload them from local storage.
export function installWasmBlobs(files) {
  globalThis.__omcWasmBlob = (file) => {
    const bytes = files.get(file);
    if (!bytes) throw new Error(`本機運算模組缺少 ${file}，請重新下載運算模組。`);
    return bytes;
  };
}
