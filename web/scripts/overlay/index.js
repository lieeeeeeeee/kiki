import { loadAppSettings } from "../shared/app-settings.js";
import { createI18n } from "../shared/i18n.js";
import { getOverlayDom } from "./dom.js";
import { registerOverlayEvents } from "./events.js";
import { createMessageStore } from "./messages.js";
import { createOverlayRenderer } from "./renderer.js";

async function bootstrap() {
  const settings = await loadAppSettings();
  const i18n = await createI18n({ locale: settings.language, namespaces: ["overlay"] });
  const dom = getOverlayDom();
  const renderer = createOverlayRenderer(
    dom.overlay,
    settings.speedMultiplier,
    settings.fontSize,
    settings.borderSize,
    settings.fixedCommentDurationSeconds,
    settings.fixedCommentFontSizePx,
    settings.flowImageHeightPx,
  );
  const messageStore = createMessageStore();

  i18n.apply();
  registerOverlayEvents(renderer, messageStore, i18n);
}

bootstrap();
