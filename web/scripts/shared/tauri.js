export const tauriCore = window.__TAURI__?.core ?? null;
export const tauriEvent = window.__TAURI__?.event ?? null;

export async function invokeCommand(command, args = {}) {
  if (!tauriCore?.invoke) {
    return null;
  }

  return tauriCore.invoke(command, args);
}
