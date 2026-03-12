import { tauriEvent } from "../shared/tauri.js";

export function registerOverlayEvents(renderer, messageStore, i18n) {
  if (!tauriEvent?.listen) {
    return;
  }

  tauriEvent.listen("discord-message", (event) => {
    const payload = event.payload ?? {};
    if (!payload.messageId || !messageStore.remember(payload.messageId)) {
      return;
    }

    switch (payload.kind) {
      case "fixed_text":
        renderer.spawnFixedText(payload.content ?? "", payload.color ?? "#FFFFFF");
        break;
      case "flow_image":
        renderer.spawnFlowImage(payload.imageUrl ?? "");
        break;
      case "flow_text":
      case undefined:
      case null:
        renderer.spawnDanmaku(payload.content ?? "");
        break;
      default:
        break;
    }
  });

  tauriEvent.listen("app-settings-updated", async (event) => {
    const settings = event.payload ?? {};
    await i18n.setLocale(settings.language);
    renderer.setSpeedMultiplier(settings.speedMultiplier);
    renderer.setNormalCommentSize(settings.fontSize);
    renderer.setBorderSize(settings.borderSize);
    renderer.setFixedCommentDuration(settings.fixedCommentDurationSeconds);
    renderer.setFixedCommentFontSize(settings.fixedCommentFontSizePx);
    renderer.setFlowImageHeight(settings.flowImageHeightPx);
    i18n.apply();
  });

  tauriEvent.listen("overlay-display-highlight", () => {
    renderer.highlightDisplay();
  });
}

