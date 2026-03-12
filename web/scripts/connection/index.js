import { loadAppSettings } from "../shared/app-settings.js";
import { createI18n } from "../shared/i18n.js";
import { invokeCommand, tauriEvent } from "../shared/tauri.js";
import { getConnectionDom } from "./dom.js";

const FALLBACK_STATE = Object.freeze({
  phase: "missingConfig",
  messageKey: "status.missingConfig",
  messageVars: {},
  canStart: false,
  canStop: false,
});

function normalizeState(state) {
  return {
    ...FALLBACK_STATE,
    ...(state ?? {}),
    messageVars: state?.messageVars ?? {},
  };
}

async function bootstrap() {
  const settings = await loadAppSettings();
  const i18n = await createI18n({ locale: settings.language, namespaces: ["connection"] });
  const dom = getConnectionDom();
  let state = FALLBACK_STATE;

  function applyStaticText() {
    i18n.apply();
    dom.openSettingsButton.setAttribute("aria-label", i18n.t("actions.settings"));
    dom.openSettingsButton.title = i18n.t("actions.settings");
  }

  function render() {
    document.body.dataset.phase = state.phase;
    dom.statusMessage.textContent = i18n.t(state.messageKey, state.messageVars);
    dom.startButton.disabled = !state.canStart;
    dom.stopButton.disabled = !state.canStop;
  }

  async function syncLocale() {
    try {
      const latestSettings = await loadAppSettings();
      if (latestSettings.language === i18n.locale) {
        return;
      }

      await i18n.setLocale(latestSettings.language);
      applyStaticText();
      render();
    } catch (error) {
      console.error("[connection] loadAppSettings failed", error);
    }
  }

  async function refreshState() {
    try {
      state = normalizeState(await invokeCommand("load_connection_state"));
      render();
    } catch (error) {
      console.error("[connection] load_connection_state failed", error);
    }
  }

  async function invokeAndRefresh(command) {
    try {
      await invokeCommand(command);
      await refreshState();
    } catch (error) {
      console.error(`[connection] ${command} failed`, error);
    }
  }

  dom.openSettingsButton.addEventListener("click", () => invokeAndRefresh("open_settings_window"));
  dom.startButton.addEventListener("click", () => invokeAndRefresh("start_connection"));
  dom.stopButton.addEventListener("click", () => invokeAndRefresh("stop_connection"));

  applyStaticText();
  await refreshState();
  window.addEventListener("focus", () => {
    void syncLocale();
    void refreshState();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      void syncLocale();
      void refreshState();
    }
  });

  if (!tauriEvent?.listen) {
    return;
  }

  tauriEvent.listen("connection-state", (event) => {
    state = normalizeState(event.payload);
    render();
  });

  tauriEvent.listen("streamkit-config-updated", async () => {
    await refreshState();
  });

  tauriEvent.listen("app-settings-updated", async () => {
    await syncLocale();
  });
}

bootstrap();
