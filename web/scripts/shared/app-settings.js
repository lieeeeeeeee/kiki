import {
  DEFAULT_BORDER_SIZE,
  DEFAULT_FONT_SIZE,
  DEFAULT_SPEED_MULTIPLIER,
} from "./danmaku.js";
import { DEFAULT_LOCALE } from "./i18n.js";
import { invokeCommand } from "./tauri.js";

export const DEFAULT_FIXED_COMMENT_DURATION_SECONDS = 5;
export const MIN_FIXED_COMMENT_DURATION_SECONDS = 1;
export const MAX_FIXED_COMMENT_DURATION_SECONDS = 30;
export const DEFAULT_FIXED_COMMENT_FONT_SIZE_PX = DEFAULT_FONT_SIZE;
export const MIN_FIXED_COMMENT_FONT_SIZE_PX = 12;
export const MAX_FIXED_COMMENT_FONT_SIZE_PX = 200;
export const DEFAULT_FLOW_IMAGE_HEIGHT_PX = DEFAULT_FONT_SIZE * 2;
export const MIN_FLOW_IMAGE_HEIGHT_PX = 16;
export const MAX_FLOW_IMAGE_HEIGHT_PX = 480;

const DEFAULT_APP_SETTINGS = Object.freeze({
  language: DEFAULT_LOCALE,
  speedMultiplier: DEFAULT_SPEED_MULTIPLIER,
  fontSize: DEFAULT_FONT_SIZE,
  borderSize: DEFAULT_BORDER_SIZE,
  fixedCommentDurationSeconds: DEFAULT_FIXED_COMMENT_DURATION_SECONDS,
  fixedCommentFontSizePx: DEFAULT_FIXED_COMMENT_FONT_SIZE_PX,
  flowImageHeightPx: DEFAULT_FLOW_IMAGE_HEIGHT_PX,
  displayId: null,
});

export async function loadAppSettings() {
  try {
    const settings = await invokeCommand("load_app_settings");
    return normalizeAppSettings({ ...DEFAULT_APP_SETTINGS, ...(settings ?? {}) });
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export async function saveAppSettings(settings) {
  const currentSettings = await loadAppSettings();
  return invokeCommand("save_app_settings", {
    settings: normalizeAppSettings({ ...currentSettings, ...(settings ?? {}) }),
  });
}

export function normalizeFixedCommentDurationSeconds(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_FIXED_COMMENT_DURATION_SECONDS;
  }

  return Math.round(
    Math.min(
      MAX_FIXED_COMMENT_DURATION_SECONDS,
      Math.max(MIN_FIXED_COMMENT_DURATION_SECONDS, parsed),
    ),
  );
}

export function normalizeFixedCommentFontSizePx(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_FIXED_COMMENT_FONT_SIZE_PX;
  }

  return Math.round(
    Math.min(MAX_FIXED_COMMENT_FONT_SIZE_PX, Math.max(MIN_FIXED_COMMENT_FONT_SIZE_PX, parsed)),
  );
}

export function normalizeFlowImageHeightPx(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_FLOW_IMAGE_HEIGHT_PX;
  }

  return Math.round(
    Math.min(MAX_FLOW_IMAGE_HEIGHT_PX, Math.max(MIN_FLOW_IMAGE_HEIGHT_PX, parsed)),
  );
}

function normalizeAppSettings(settings) {
  return {
    ...settings,
    fixedCommentDurationSeconds: normalizeFixedCommentDurationSeconds(
      settings.fixedCommentDurationSeconds,
    ),
    fixedCommentFontSizePx: normalizeFixedCommentFontSizePx(settings.fixedCommentFontSizePx),
    flowImageHeightPx: normalizeFlowImageHeightPx(settings.flowImageHeightPx),
  };
}
