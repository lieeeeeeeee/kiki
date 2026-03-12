export const DEFAULT_FONT_SIZE = 36;
export const MAX_FONT_SIZE = 72;
export const MIN_FONT_SIZE = 20;
export const DEFAULT_BORDER_SIZE = 2;
export const MAX_BORDER_SIZE = 4;
export const MIN_BORDER_SIZE = 0;
export const DANMAKU_EXIT_PADDING_PX = 48;
export const BASE_DANMAKU_DURATION_SECONDS = 8;
export const MIN_DANMAKU_DURATION_SECONDS = 3.5;
export const DURATION_REDUCTION_PER_CHARACTER = 0.08;
export const DEFAULT_SPEED_MULTIPLIER = 1;
export const MAX_SPEED_MULTIPLIER = 3;
export const MIN_SPEED_MULTIPLIER = 0.25;

export function resolveDanmakuDuration(text, speedMultiplier) {
  const characterCount = Array.from(String(text ?? "")).length;
  const baseDuration =
    BASE_DANMAKU_DURATION_SECONDS -
    characterCount * DURATION_REDUCTION_PER_CHARACTER;
  const adjustedDuration = baseDuration / normalizeSpeedMultiplier(speedMultiplier);

  return Math.max(MIN_DANMAKU_DURATION_SECONDS, adjustedDuration);
}

export function calculateDanmakuTravelDistance(stageWidth, commentWidth) {
  return Math.max(0, Number(stageWidth) || 0) + Math.max(0, Number(commentWidth) || 0) + DANMAKU_EXIT_PADDING_PX;
}

export function calculateDanmakuSpeed(stageWidth, commentWidth, durationSeconds) {
  const duration = Math.max(0.001, Number(durationSeconds) || 0);
  return calculateDanmakuTravelDistance(stageWidth, commentWidth) / duration;
}

export function buildDanmakuTextShadow(borderSize) {
  const size = normalizeBorderSize(borderSize);
  const shadows = [];

  for (let y = -size; y <= size; y += 1) {
    for (let x = -size; x <= size; x += 1) {
      if (x === 0 && y === 0) {
        continue;
      }

      const distance = Math.hypot(x, y);
      if (distance > size + 0.35) {
        continue;
      }

      const alpha =
        size <= 1 ? 0.86 : Math.max(0.38, 0.94 - Math.max(0, distance - 1) * 0.2);
      shadows.push(`${x}px ${y}px 0 rgba(0, 0, 0, ${formatShadowAlpha(alpha)})`);
    }
  }

  shadows.push("0 2px 6px rgba(0, 0, 0, 0.28)");
  shadows.push(size === 0 ? "0 0 1px rgba(0, 0, 0, 0.45)" : "0 0 1px rgba(0, 0, 0, 0.72)");

  return shadows.join(", ");
}

export function normalizeSpeedMultiplier(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_SPEED_MULTIPLIER;
  }

  return Math.min(MAX_SPEED_MULTIPLIER, Math.max(MIN_SPEED_MULTIPLIER, parsed));
}

export function normalizeFontSize(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_FONT_SIZE;
  }

  return Math.round(Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, parsed)));
}

export function normalizeBorderSize(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_BORDER_SIZE;
  }

  return Math.round(Math.min(MAX_BORDER_SIZE, Math.max(MIN_BORDER_SIZE, parsed)));
}

function formatShadowAlpha(value) {
  return Math.min(1, Math.max(0, value)).toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
}
