import {
  DEFAULT_FIXED_COMMENT_DURATION_SECONDS,
  DEFAULT_FIXED_COMMENT_FONT_SIZE_PX,
  DEFAULT_FLOW_IMAGE_HEIGHT_PX,
  normalizeFixedCommentDurationSeconds,
  normalizeFixedCommentFontSizePx,
  normalizeFlowImageHeightPx,
  saveAppSettings,
} from "../shared/app-settings.js";
import {
  DEFAULT_BORDER_SIZE,
  DEFAULT_FONT_SIZE,
  DEFAULT_SPEED_MULTIPLIER,
  MAX_SPEED_MULTIPLIER,
  MIN_SPEED_MULTIPLIER,
  buildDanmakuTextShadow,
  normalizeBorderSize,
  normalizeFontSize,
} from "../shared/danmaku.js";
import { invokeCommand } from "../shared/tauri.js";

const PREVIEW_TEXT = "\u308f\u3053\u3064";

export function setupCommentForm(dom) {
  let normalCommentSize = DEFAULT_FONT_SIZE;
  let borderSize = DEFAULT_BORDER_SIZE;
  let fixedCommentDuration = DEFAULT_FIXED_COMMENT_DURATION_SECONDS;
  let fixedCommentFontSizePx = DEFAULT_FIXED_COMMENT_FONT_SIZE_PX;
  let flowImageHeightPx = DEFAULT_FLOW_IMAGE_HEIGHT_PX;

  function renderSpeedBubble() {
    const value = Number(dom.speedMultiplierInput.value);
    const normalizedValue = Number.isFinite(value) ? value : DEFAULT_SPEED_MULTIPLIER;

    dom.speedMultiplierBubble.textContent = formatSpeedMultiplier(normalizedValue);
    setRangeProgress(
      dom.speedMultiplierControl,
      normalizedValue,
      MIN_SPEED_MULTIPLIER,
      MAX_SPEED_MULTIPLIER,
    );
  }

  function renderNormalCommentSizeSelect() {
    dom.normalCommentSizeValue.textContent = formatPx(normalCommentSize);
    dom.normalCommentSizeItems.forEach((item) => {
      const isActive = Number(item.dataset.value) === normalCommentSize;
      item.classList.toggle("active", isActive);
      item.setAttribute("aria-selected", String(isActive));
    });
  }

  function renderBorderSizeSelect() {
    dom.borderSizeValue.textContent = formatPx(borderSize);
    dom.borderSizeItems.forEach((item) => {
      const isActive = Number(item.dataset.value) === borderSize;
      item.classList.toggle("active", isActive);
      item.setAttribute("aria-selected", String(isActive));
    });
  }

  function renderFixedCommentDurationSelect() {
    dom.fixedCommentDurationSelect.value = String(fixedCommentDuration);
  }

  function renderFixedCommentSizeSelect() {
    dom.fixedCommentSizeValue.textContent = formatPx(fixedCommentFontSizePx);
    dom.fixedCommentSizeItems.forEach((item) => {
      const isActive = Number(item.dataset.value) === fixedCommentFontSizePx;
      item.classList.toggle("active", isActive);
      item.setAttribute("aria-selected", String(isActive));
    });
  }

  function renderFlowImageSizeSelect() {
    dom.flowImageSizeValue.textContent = formatPx(flowImageHeightPx);
    dom.flowImageSizeItems.forEach((item) => {
      const isActive = Number(item.dataset.value) === flowImageHeightPx;
      item.classList.toggle("active", isActive);
      item.setAttribute("aria-selected", String(isActive));
    });
  }

  function openNormalCommentSizeMenu() {
    dom.normalCommentSizeSelect.classList.add("open");
    dom.normalCommentSizeTrigger.setAttribute("aria-expanded", "true");
    dom.normalCommentSizeMenu.hidden = false;
  }

  function closeNormalCommentSizeMenu() {
    dom.normalCommentSizeSelect.classList.remove("open");
    dom.normalCommentSizeTrigger.setAttribute("aria-expanded", "false");
    dom.normalCommentSizeMenu.hidden = true;
  }

  function toggleNormalCommentSizeMenu() {
    if (dom.normalCommentSizeMenu.hidden) {
      openNormalCommentSizeMenu();
      return;
    }

    closeNormalCommentSizeMenu();
  }

  function openBorderSizeMenu() {
    dom.borderSizeSelect.classList.add("open");
    dom.borderSizeTrigger.setAttribute("aria-expanded", "true");
    dom.borderSizeMenu.hidden = false;
  }

  function closeBorderSizeMenu() {
    dom.borderSizeSelect.classList.remove("open");
    dom.borderSizeTrigger.setAttribute("aria-expanded", "false");
    dom.borderSizeMenu.hidden = true;
  }

  function toggleBorderSizeMenu() {
    if (dom.borderSizeMenu.hidden) {
      openBorderSizeMenu();
      return;
    }

    closeBorderSizeMenu();
  }

  function openFixedCommentSizeMenu() {
    dom.fixedCommentSizeSelect.classList.add("open");
    dom.fixedCommentSizeTrigger.setAttribute("aria-expanded", "true");
    dom.fixedCommentSizeMenu.hidden = false;
  }

  function closeFixedCommentSizeMenu() {
    dom.fixedCommentSizeSelect.classList.remove("open");
    dom.fixedCommentSizeTrigger.setAttribute("aria-expanded", "false");
    dom.fixedCommentSizeMenu.hidden = true;
  }

  function toggleFixedCommentSizeMenu() {
    if (dom.fixedCommentSizeMenu.hidden) {
      openFixedCommentSizeMenu();
      return;
    }

    closeFixedCommentSizeMenu();
  }

  function openFlowImageSizeMenu() {
    dom.flowImageSizeSelect.classList.add("open");
    dom.flowImageSizeTrigger.setAttribute("aria-expanded", "true");
    dom.flowImageSizeMenu.hidden = false;
  }

  function closeFlowImageSizeMenu() {
    dom.flowImageSizeSelect.classList.remove("open");
    dom.flowImageSizeTrigger.setAttribute("aria-expanded", "false");
    dom.flowImageSizeMenu.hidden = true;
  }

  function toggleFlowImageSizeMenu() {
    if (dom.flowImageSizeMenu.hidden) {
      openFlowImageSizeMenu();
      return;
    }

    closeFlowImageSizeMenu();
  }

  async function saveNormalCommentSize(nextSize) {
    try {
      await saveAppSettings({ fontSize: nextSize });
    } catch (error) {
      console.error("[settings] failed to save normal comment size", error);
    }
  }

  async function saveBorderSize(nextBorderSize) {
    try {
      await saveAppSettings({ borderSize: nextBorderSize });
    } catch (error) {
      console.error("[settings] failed to save border size", error);
    }
  }

  async function saveFixedCommentDuration(nextDuration) {
    try {
      await saveAppSettings({ fixedCommentDurationSeconds: nextDuration });
    } catch (error) {
      console.error("[settings] failed to save fixed comment duration", error);
    }
  }

  async function saveFixedCommentFontSize(nextSize) {
    try {
      await saveAppSettings({ fixedCommentFontSizePx: nextSize });
    } catch (error) {
      console.error("[settings] failed to save fixed comment font size", error);
    }
  }

  async function saveFlowImageHeight(nextSize) {
    try {
      await saveAppSettings({ flowImageHeightPx: nextSize });
    } catch (error) {
      console.error("[settings] failed to save flow image height", error);
    }
  }

  async function handleSpeedChange() {
    const speedMultiplier = Number(dom.speedMultiplierInput.value);

    if (!Number.isFinite(speedMultiplier)) {
      return;
    }

    try {
      await saveAppSettings({ speedMultiplier });
    } catch (error) {
      console.error("[settings] failed to save speed multiplier", error);
    }
  }

  function renderCommentPreview() {
    dom.commentPreviewText.textContent = PREVIEW_TEXT;
    dom.commentPreviewText.style.textShadow = buildDanmakuTextShadow(borderSize);
    dom.commentPreviewLane.style.setProperty("--preview-font-size", `${normalCommentSize}px`);
  }

  function showIdlePreview() {
    dom.commentPreviewText.classList.add("idle");
  }

  async function playCommentPreview() {
    renderCommentPreview();
    showIdlePreview();
    try {
      await invokeCommand("preview_overlay_comment");
    } catch (error) {
      console.error("[settings] failed to preview overlay comment", error);
    }
  }

  dom.normalCommentSizeTrigger.addEventListener("click", toggleNormalCommentSizeMenu);
  dom.normalCommentSizeItems.forEach((item) => {
    item.addEventListener("click", async () => {
      normalCommentSize = normalizeFontSize(item.dataset.value);
      renderNormalCommentSizeSelect();
      renderCommentPreview();
      closeNormalCommentSizeMenu();
      await saveNormalCommentSize(normalCommentSize);
    });
  });

  dom.borderSizeTrigger.addEventListener("click", toggleBorderSizeMenu);
  dom.borderSizeItems.forEach((item) => {
    item.addEventListener("click", async () => {
      borderSize = normalizeBorderSize(item.dataset.value);
      renderBorderSizeSelect();
      renderCommentPreview();
      closeBorderSizeMenu();
      await saveBorderSize(borderSize);
    });
  });

  dom.fixedCommentSizeTrigger.addEventListener("click", toggleFixedCommentSizeMenu);
  dom.fixedCommentSizeItems.forEach((item) => {
    item.addEventListener("click", async () => {
      fixedCommentFontSizePx = normalizeFixedCommentFontSizePx(item.dataset.value);
      renderFixedCommentSizeSelect();
      closeFixedCommentSizeMenu();
      await saveFixedCommentFontSize(fixedCommentFontSizePx);
    });
  });

  dom.flowImageSizeTrigger.addEventListener("click", toggleFlowImageSizeMenu);
  dom.flowImageSizeItems.forEach((item) => {
    item.addEventListener("click", async () => {
      flowImageHeightPx = normalizeFlowImageHeightPx(item.dataset.value);
      renderFlowImageSizeSelect();
      closeFlowImageSizeMenu();
      await saveFlowImageHeight(flowImageHeightPx);
    });
  });

  dom.fixedCommentDurationSelect.addEventListener("change", async () => {
    fixedCommentDuration = normalizeFixedCommentDurationSeconds(
      dom.fixedCommentDurationSelect.value,
    );
    renderFixedCommentDurationSelect();
    await saveFixedCommentDuration(fixedCommentDuration);
  });

  document.addEventListener("click", (event) => {
    if (!dom.normalCommentSizeSelect.contains(event.target)) {
      closeNormalCommentSizeMenu();
    }

    if (!dom.borderSizeSelect.contains(event.target)) {
      closeBorderSizeMenu();
    }

    if (!dom.fixedCommentSizeSelect.contains(event.target)) {
      closeFixedCommentSizeMenu();
    }

    if (!dom.flowImageSizeSelect.contains(event.target)) {
      closeFlowImageSizeMenu();
    }
  });

  dom.normalCommentSizeTrigger.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeNormalCommentSizeMenu();
    }
  });

  dom.borderSizeTrigger.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeBorderSizeMenu();
    }
  });

  dom.fixedCommentSizeTrigger.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeFixedCommentSizeMenu();
    }
  });

  dom.flowImageSizeTrigger.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeFlowImageSizeMenu();
    }
  });

  dom.speedMultiplierInput.addEventListener("input", renderSpeedBubble);
  dom.speedMultiplierInput.addEventListener("change", handleSpeedChange);
  dom.commentPreviewPlayButton.addEventListener("click", playCommentPreview);

  return {
    applySettings(settings) {
      normalCommentSize = normalizeFontSize(settings.fontSize);
      borderSize = normalizeBorderSize(settings.borderSize);
      fixedCommentDuration = normalizeFixedCommentDurationSeconds(
        settings.fixedCommentDurationSeconds,
      );
      fixedCommentFontSizePx = normalizeFixedCommentFontSizePx(settings.fixedCommentFontSizePx);
      flowImageHeightPx = normalizeFlowImageHeightPx(settings.flowImageHeightPx);

      renderNormalCommentSizeSelect();
      renderBorderSizeSelect();
      renderFixedCommentSizeSelect();
      renderFixedCommentDurationSelect();
      renderFlowImageSizeSelect();
      renderCommentPreview();
      showIdlePreview();

      closeNormalCommentSizeMenu();
      closeBorderSizeMenu();
      closeFixedCommentSizeMenu();
      closeFlowImageSizeMenu();

      dom.speedMultiplierInput.value = String(settings.speedMultiplier ?? DEFAULT_SPEED_MULTIPLIER);
      renderSpeedBubble();
    },
    rerender() {},
  };
}

function setRangeProgress(control, value, min, max) {
  const progress = (Number(value) - min) / (max - min);
  control.style.setProperty("--range-progress", String(Math.min(1, Math.max(0, progress))));
}

function formatSpeedMultiplier(value) {
  return Number(value).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
}

function formatPx(value) {
  return `${Math.round(Number(value))}px`;
}
