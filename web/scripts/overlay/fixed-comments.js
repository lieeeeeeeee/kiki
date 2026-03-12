import {
  DEFAULT_FIXED_COMMENT_DURATION_SECONDS,
  normalizeFixedCommentDurationSeconds,
} from "../shared/app-settings.js";

const FIXED_COMMENT_TOP_LIMIT_RATIO = 0.3;
const FIXED_COMMENT_GAP_RATIO = 0.18;
const MIN_FIXED_COMMENT_GAP_PX = 6;
const MIN_FIXED_COMMENT_FONT_SIZE_PX = 12;
const FIXED_COMMENT_BOTTOM_PADDING_PX = 50;

export function createFixedCommentManager(overlay, { getFixedCommentFontSize, getTextShadow }) {
  let commentHeight = 1;
  let durationSeconds = DEFAULT_FIXED_COMMENT_DURATION_SECONDS;
  const entries = [];

  return {
    setCommentHeight(nextCommentHeight) {
      const parsedHeight = Number(nextCommentHeight);
      if (Number.isFinite(parsedHeight) && parsedHeight > 0) {
        commentHeight = parsedHeight;
      }
      relayoutVisibleEntries();
    },

    setDurationSeconds(nextDurationSeconds) {
      durationSeconds = normalizeFixedCommentDurationSeconds(nextDurationSeconds);
    },

    syncAppearance() {
      relayoutVisibleEntries(true);
    },

    spawn({ text, color }) {
      pruneRemovedEntries();

      const node = document.createElement("div");
      node.className = "fixed-comment";
      node.textContent = String(text ?? "").trim();
      node.dataset.color = color || "#FFFFFF";
      node.style.visibility = "hidden";
      overlay.appendChild(node);

      applyNodeAppearance(node);
      fitNodeWidth(node);

      const laneIndex = allocateLane(node.offsetHeight);
      if (laneIndex === null) {
        node.remove();
        return false;
      }

      const entry = {
        laneIndex,
        node,
        timeoutId: null,
      };
      positionNode(node, laneIndex);
      node.style.visibility = "visible";
      entry.timeoutId = window.setTimeout(() => removeEntry(entry), durationSeconds * 1000);
      entries.push(entry);
      return true;
    },
  };

  function relayoutVisibleEntries(resetFontSize = false) {
    pruneRemovedEntries();
    entries.forEach((entry) => {
      if (!entry.node.isConnected) {
        return;
      }

      if (resetFontSize) {
        applyNodeAppearance(entry.node);
        fitNodeWidth(entry.node);
      }
      positionNode(entry.node, entry.laneIndex);
    });
  }

  function applyNodeAppearance(node) {
    node.style.color = node.dataset.color || "#FFFFFF";
    node.style.textShadow = getTextShadow();
    node.style.fontSize = `${resolveBaseFontSize()}px`;
  }

  function fitNodeWidth(node) {
    const maxWidth = resolveStageWidth() * 0.9;
    let fittedFontSize = resolveBaseFontSize();
    node.style.fontSize = `${fittedFontSize}px`;

    while (node.offsetWidth > maxWidth && fittedFontSize > MIN_FIXED_COMMENT_FONT_SIZE_PX) {
      fittedFontSize -= 1;
      node.style.fontSize = `${fittedFontSize}px`;
    }
  }

  function allocateLane(nodeHeight) {
    const occupiedLaneIndexes = new Set(entries.map((entry) => entry.laneIndex));

    for (let laneIndex = 0; laneIndex < Number.MAX_SAFE_INTEGER; laneIndex += 1) {
      if (!isLaneVisible(laneIndex, nodeHeight)) {
        return null;
      }

      if (!occupiedLaneIndexes.has(laneIndex)) {
        return laneIndex;
      }
    }

    return null;
  }

  function positionNode(node, laneIndex) {
    node.style.top = `${resolveLaneTop(laneIndex, node.offsetHeight)}px`;
  }

  function isLaneVisible(laneIndex, nodeHeight) {
    return resolveLaneTop(laneIndex, nodeHeight) >= resolveTopLimit(nodeHeight);
  }

  function resolveLaneTop(laneIndex, nodeHeight) {
    return (
      resolveStageHeight() -
      nodeHeight -
      FIXED_COMMENT_BOTTOM_PADDING_PX -
      laneIndex * resolveLaneStride()
    );
  }

  function resolveTopLimit(nodeHeight) {
    return resolveStageHeight() * FIXED_COMMENT_TOP_LIMIT_RATIO - nodeHeight / 2;
  }

  function resolveLaneStride() {
    return commentHeight + Math.max(MIN_FIXED_COMMENT_GAP_PX, commentHeight * FIXED_COMMENT_GAP_RATIO);
  }

  function resolveBaseFontSize() {
    return Math.max(
      MIN_FIXED_COMMENT_FONT_SIZE_PX,
      Math.round(Number(getFixedCommentFontSize()) || MIN_FIXED_COMMENT_FONT_SIZE_PX),
    );
  }

  function resolveStageHeight() {
    return overlay.clientHeight || window.innerHeight || 720;
  }

  function resolveStageWidth() {
    return overlay.clientWidth || window.innerWidth || 1280;
  }

  function removeEntry(entry) {
    if (entry.timeoutId !== null) {
      window.clearTimeout(entry.timeoutId);
    }
    entry.node.remove();
    const index = entries.indexOf(entry);
    if (index >= 0) {
      entries.splice(index, 1);
    }
  }

  function pruneRemovedEntries() {
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      if (entries[index].node.isConnected) {
        continue;
      }

      if (entries[index].timeoutId !== null) {
        window.clearTimeout(entries[index].timeoutId);
      }
      entries.splice(index, 1);
    }
  }
}
