export const moduleState = {ready: true, clears: 0, pendingStatus: false};

export async function getModuleStatus() {
  if (moduleState.pendingStatus) return new Promise(() => {});
  return {ready: moduleState.ready};
}

export async function withModuleLock(task) {
  return task();
}

export async function clearModules() {
  moduleState.clears++;
}

export async function installModules(prepare) {
  await prepare();
  return {ready: true};
}
