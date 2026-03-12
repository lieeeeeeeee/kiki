import {
  DEFAULT_FIXED_COMMENT_DURATION_SECONDS,
  DEFAULT_FIXED_COMMENT_FONT_SIZE_PX,
  DEFAULT_FLOW_IMAGE_HEIGHT_PX,
  normalizeFixedCommentDurationSeconds,
  normalizeFixedCommentFontSizePx,
  normalizeFlowImageHeightPx,
} from "../shared/app-settings.js";
import {
  DEFAULT_BORDER_SIZE,
  DEFAULT_FONT_SIZE,
  DEFAULT_SPEED_MULTIPLIER,
  buildDanmakuTextShadow,
  calculateDanmakuSpeed,
  normalizeBorderSize,
  normalizeFontSize,
  normalizeSpeedMultiplier,
  resolveDanmakuDuration,
} from "../shared/danmaku.js";
import { createFixedCommentManager } from "./fixed-comments.js";
import { createDanmakuLaneManager } from "./lane-manager.js";

const MEASURE_SAMPLE_TEXT = "Hg";
const DISPLAY_HIGHLIGHT_DURATION_MS = 880;
const FLOW_IMAGE_MAX_WIDTH_RATIO = 0.35;
const FLOW_IMAGE_DURATION_SAMPLE_TEXT = "image";

export function createOverlayRenderer(
  overlay,
  initialSpeedMultiplier = DEFAULT_SPEED_MULTIPLIER,
  initialNormalCommentSize = DEFAULT_FONT_SIZE,
  initialBorderSize = DEFAULT_BORDER_SIZE,
  initialFixedCommentDuration = DEFAULT_FIXED_COMMENT_DURATION_SECONDS,
  initialFixedCommentFontSizePx = DEFAULT_FIXED_COMMENT_FONT_SIZE_PX,
  initialFlowImageHeightPx = DEFAULT_FLOW_IMAGE_HEIGHT_PX,
) {
  let speedMultiplier = normalizeSpeedMultiplier(initialSpeedMultiplier);
  let normalCommentSize = normalizeFontSize(initialNormalCommentSize);
  let borderSize = normalizeBorderSize(initialBorderSize);
  let fixedCommentDurationSeconds = normalizeFixedCommentDurationSeconds(
    initialFixedCommentDuration,
  );
  let fixedCommentFontSizePx = normalizeFixedCommentFontSizePx(initialFixedCommentFontSizePx);
  let flowImageHeightPx = normalizeFlowImageHeightPx(initialFlowImageHeightPx);
  let textShadow = buildDanmakuTextShadow(borderSize);
  let highlightNode = null;
  let highlightTimeoutId = null;

  const laneManager = createDanmakuLaneManager(overlay);
  const fixedCommentManager = createFixedCommentManager(overlay, {
    getFixedCommentFontSize: () => fixedCommentFontSizePx,
    getTextShadow: () => textShadow,
  });

  applyNormalCommentSize();
  refreshMeasurements();
  fixedCommentManager.setDurationSeconds(fixedCommentDurationSeconds);
  registerResizeHandling();

  return {
    setSpeedMultiplier(nextSpeedMultiplier) {
      speedMultiplier = normalizeSpeedMultiplier(nextSpeedMultiplier);
    },

    setNormalCommentSize(nextNormalCommentSize) {
      normalCommentSize = normalizeFontSize(nextNormalCommentSize);
      applyNormalCommentSize();
      refreshMeasurements();
    },

    setBorderSize(nextBorderSize) {
      borderSize = normalizeBorderSize(nextBorderSize);
      textShadow = buildDanmakuTextShadow(borderSize);
      syncVisibleDanmakuTextShadow();
      refreshMeasurements();
      fixedCommentManager.syncAppearance();
    },

    setFixedCommentDuration(nextDurationSeconds) {
      fixedCommentDurationSeconds = normalizeFixedCommentDurationSeconds(nextDurationSeconds);
      fixedCommentManager.setDurationSeconds(fixedCommentDurationSeconds);
    },

    setFixedCommentFontSize(nextFontSizePx) {
      fixedCommentFontSizePx = normalizeFixedCommentFontSizePx(nextFontSizePx);
      refreshMeasurements();
      fixedCommentManager.syncAppearance();
    },

    setFlowImageHeight(nextHeightPx) {
      flowImageHeightPx = normalizeFlowImageHeightPx(nextHeightPx);
      refreshMeasurements();
    },

    spawnDanmaku(text) {
      const content = String(text ?? "").trim();
      if (!content) {
        return;
      }

      const node = document.createElement("div");
      node.className = "danmaku";
      node.textContent = content;
      node.style.visibility = "hidden";
      node.style.animation = "none";
      node.style.textShadow = textShadow;
      overlay.appendChild(node);

      const width = node.offsetWidth;
      const height = node.offsetHeight;
      const durationSeconds = resolveDanmakuDuration(content, speedMultiplier);
      const now = performance.now();
      const speed = calculateDanmakuSpeed(resolveStageWidth(), width, durationSeconds);
      const placement = laneManager.place({ width, height, speed, durationSeconds, now });

      node.style.top = `${placement.top}px`;
      node.style.setProperty("--danmaku-duration", `${durationSeconds}s`);
      node.dataset.laneIndex = String(placement.laneIndex);
      node.dataset.spawnAt = String(now);
      node.dataset.endAt = String(now + durationSeconds * 1000);
      node.dataset.speed = String(speed);
      node.dataset.width = String(width);
      node.dataset.durationSeconds = String(durationSeconds);

      void node.offsetWidth;
      node.style.visibility = "visible";
      node.style.animation = "";
      node.addEventListener("animationend", () => node.remove());
    },

    spawnFixedText(text, color) {
      const content = String(text ?? "").trim();
      if (!content) {
        return;
      }

      fixedCommentManager.spawn({ text: content, color });
    },

    spawnFlowImage(imageUrl) {
      const source = String(imageUrl ?? "").trim();
      if (!isLikelyHttpsUrl(source)) {
        return;
      }

      const node = document.createElement("img");
      node.className = "danmaku flow-image";
      node.alt = "";
      node.decoding = "async";
      node.loading = "eager";
      node.draggable = false;
      node.style.visibility = "hidden";
      node.style.animation = "none";

      node.addEventListener("load", () => {
        if (!node.isConnected) {
          return;
        }

        const naturalWidth = Number(node.naturalWidth);
        const naturalHeight = Number(node.naturalHeight);
        if (
          !Number.isFinite(naturalWidth) ||
          !Number.isFinite(naturalHeight) ||
          naturalWidth <= 0 ||
          naturalHeight <= 0
        ) {
          node.remove();
          return;
        }

        const imageSize = resolveFlowImageRenderSize(naturalWidth, naturalHeight);
        node.style.width = `${imageSize.width}px`;
        node.style.height = `${imageSize.height}px`;

        const width = node.offsetWidth;
        const height = node.offsetHeight;
        if (width <= 0 || height <= 0) {
          node.remove();
          return;
        }

        const durationSeconds = resolveDanmakuDuration(FLOW_IMAGE_DURATION_SAMPLE_TEXT, speedMultiplier);
        const now = performance.now();
        const speed = calculateDanmakuSpeed(resolveStageWidth(), width, durationSeconds);
        const placement = laneManager.place({ width, height, speed, durationSeconds, now });

        node.style.top = `${placement.top}px`;
        node.style.setProperty("--danmaku-duration", `${durationSeconds}s`);
        node.dataset.laneIndex = String(placement.laneIndex);
        node.dataset.spawnAt = String(now);
        node.dataset.endAt = String(now + durationSeconds * 1000);
        node.dataset.speed = String(speed);
        node.dataset.width = String(width);
        node.dataset.durationSeconds = String(durationSeconds);

        void node.offsetWidth;
        node.style.visibility = "visible";
        node.style.animation = "";
        node.addEventListener("animationend", () => node.remove(), { once: true });
      });

      node.addEventListener("error", () => {
        node.remove();
      });

      overlay.appendChild(node);
      node.src = source;
    },

    highlightDisplay() {
      highlightNode?.remove();
      if (highlightTimeoutId !== null) {
        window.clearTimeout(highlightTimeoutId);
      }

      const node = document.createElement("div");
      node.className = "overlay-highlight";
      overlay.appendChild(node);
      highlightNode = node;
      highlightTimeoutId = window.setTimeout(() => {
        node.remove();
        if (highlightNode === node) {
          highlightNode = null;
        }
        highlightTimeoutId = null;
      }, DISPLAY_HIGHLIGHT_DURATION_MS);
    },
  };

  function applyNormalCommentSize() {
    overlay.style.setProperty("--danmaku-font-size", `${normalCommentSize}px`);
  }

  function syncVisibleDanmakuTextShadow() {
    overlay.querySelectorAll(".danmaku:not(.flow-image)").forEach((node) => {
      node.style.textShadow = textShadow;
    });
  }

  function refreshMeasurements() {
    const flowMeasurement = measureCommentBox("danmaku", MEASURE_SAMPLE_TEXT, { textShadow });
    const fixedMeasurement = measureCommentBox("fixed-comment", MEASURE_SAMPLE_TEXT, {
      fontSizePx: fixedCommentFontSizePx,
      textShadow,
    });
    laneManager.refresh(Math.max(flowMeasurement.height, flowImageHeightPx));
    fixedCommentManager.setCommentHeight(fixedMeasurement.height);
  }

  function measureCommentBox(className, sampleText, { fontSizePx, textShadow: nodeTextShadow } = {}) {
    const node = document.createElement("div");
    node.className = className;
    node.textContent = sampleText;
    node.style.visibility = "hidden";
    node.style.animation = "none";
    node.style.left = "0px";
    node.style.transform = "none";
    node.style.top = "0px";

    if (Number.isFinite(Number(fontSizePx))) {
      node.style.fontSize = `${Math.round(Number(fontSizePx))}px`;
    }

    if (nodeTextShadow) {
      node.style.textShadow = nodeTextShadow;
    }

    overlay.appendChild(node);
    const measurement = {
      width: node.offsetWidth,
      height: node.offsetHeight,
    };
    node.remove();
    return measurement;
  }

  function registerResizeHandling() {
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(() => {
        refreshMeasurements();
      });
      observer.observe(overlay);
      return;
    }

    window.addEventListener("resize", () => {
      refreshMeasurements();
    });
  }

  function resolveFlowImageRenderSize(naturalWidth, naturalHeight) {
    const requestedHeight = Math.max(1, normalizeFlowImageHeightPx(flowImageHeightPx));
    let width = (naturalWidth * requestedHeight) / naturalHeight;
    let height = requestedHeight;
    const maxWidth = resolveStageWidth() * FLOW_IMAGE_MAX_WIDTH_RATIO;

    if (width > maxWidth) {
      const scale = maxWidth / width;
      width = maxWidth;
      height *= scale;
    }

    return {
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
    };
  }

  function resolveStageWidth() {
    return overlay.clientWidth || window.innerWidth || 1280;
  }
}

function isLikelyHttpsUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}
