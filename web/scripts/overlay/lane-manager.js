import { calculateDanmakuSpeed } from "../shared/danmaku.js";

const TOP_SAFE_RATIO = 0.05;
const BOTTOM_SAFE_RATIO = 0.08;
const MIN_SAFE_MARGIN_PX = 24;
const MIN_LANE_GAP_PX = 6;
const LANE_GAP_RATIO = 0.18;
const MIN_COLLISION_GAP_PX = 8;
const COLLISION_GAP_RATIO = 0.35;
const TOP_BIAS_WEIGHT_FALLOFF = 0.72;
const MIN_LANE_SELECTION_WEIGHT = 0.08;

export function createDanmakuLaneManager(overlay) {
  let layout = createLayout(overlay, 0);
  let lanes = createLanes(layout.laneCount);

  return {
    refresh(commentHeight = layout.commentHeight) {
      syncLayout(commentHeight, performance.now());
    },

    place(comment) {
      const now = Number(comment.now) || performance.now();
      syncLayout(comment.height, now);
      pruneExpiredItems(now);

      const minGapPx = resolveCollisionGap(comment.height);
      const candidates = lanes.map((lane, laneIndex) => ({
        laneIndex,
        ...evaluateLane(lane, comment.speed, minGapPx, layout.stageWidth, now),
      }));
      const safeCandidates = candidates.filter((candidate) => candidate.safe);
      const laneIndex = safeCandidates.length > 0
        ? chooseWeightedLane(safeCandidates)
        : chooseEarliestReadyLane(candidates);

      lanes[laneIndex].items.push({
        width: comment.width,
        speed: comment.speed,
        spawnAt: now,
        endAt: now + comment.durationSeconds * 1000,
      });

      return {
        laneIndex,
        top: resolveLaneTop(layout, laneIndex, comment.height),
      };
    },
  };

  function syncLayout(commentHeight, now) {
    const nextLayout = createLayout(overlay, commentHeight || layout.commentHeight);
    const layoutChanged = hasLayoutChanged(layout, nextLayout);

    layout = nextLayout;
    if (layoutChanged) {
      rebuildLanesFromDom(now);
    }
  }

  function rebuildLanesFromDom(now) {
    lanes = createLanes(layout.laneCount);

    overlay.querySelectorAll('.danmaku[data-spawn-at]').forEach((node) => {
      const spawnAt = Number(node.dataset.spawnAt);
      const endAt = Number(node.dataset.endAt);
      const durationSeconds = Number(node.dataset.durationSeconds);
      const top = parseFloat(node.style.top);
      const width = node.offsetWidth;
      const speed = Number.isFinite(durationSeconds)
        ? calculateDanmakuSpeed(layout.stageWidth, width, durationSeconds)
        : Number(node.dataset.speed);

      if (
        !Number.isFinite(spawnAt) ||
        !Number.isFinite(endAt) ||
        !Number.isFinite(speed) ||
        endAt <= now
      ) {
        return;
      }

      const laneIndex = resolveLaneIndex(layout, top);
      lanes[laneIndex].items.push({ spawnAt, endAt, width, speed });
    });

    lanes.forEach((lane) => {
      lane.items.sort((left, right) => left.spawnAt - right.spawnAt);
    });
  }

  function pruneExpiredItems(now) {
    lanes.forEach((lane) => {
      lane.items = lane.items.filter((item) => item.endAt > now);
    });
  }
}

function evaluateLane(lane, nextSpeed, minGapPx, stageWidth, now) {
  const previous = lane.items[lane.items.length - 1];
  if (!previous) {
    return { safe: true, readyAt: now };
  }

  const spawnGapDelay = (previous.width + minGapPx) / previous.speed;
  const catchUpDelay =
    spawnGapDelay + Math.max(0, stageWidth / previous.speed - stageWidth / nextSpeed);
  const requiredDelay = Math.max(spawnGapDelay, catchUpDelay);
  const readyAt = previous.spawnAt + requiredDelay * 1000;

  return {
    safe: now >= readyAt,
    readyAt,
  };
}

function chooseEarliestReadyLane(candidates) {
  const earliestReadyAt = Math.min(...candidates.map((candidate) => candidate.readyAt));
  const nearestCandidates = candidates.filter((candidate) => candidate.readyAt === earliestReadyAt);
  return chooseWeightedLane(nearestCandidates);
}

function chooseWeightedLane(candidates) {
  const weightedCandidates = candidates.map((candidate) => ({
    laneIndex: candidate.laneIndex,
    weight: resolveLaneSelectionWeight(candidate.laneIndex),
  }));
  const totalWeight = weightedCandidates.reduce((sum, candidate) => sum + candidate.weight, 0);

  if (totalWeight <= 0) {
    return weightedCandidates[0]?.laneIndex ?? 0;
  }

  let threshold = Math.random() * totalWeight;
  for (const candidate of weightedCandidates) {
    threshold -= candidate.weight;
    if (threshold <= 0) {
      return candidate.laneIndex;
    }
  }

  return weightedCandidates[weightedCandidates.length - 1]?.laneIndex ?? 0;
}

function resolveLaneSelectionWeight(laneIndex) {
  return Math.max(MIN_LANE_SELECTION_WEIGHT, Math.pow(TOP_BIAS_WEIGHT_FALLOFF, laneIndex));
}

function createLayout(overlay, commentHeight) {
  const stageWidth = overlay.clientWidth || window.innerWidth || 1280;
  const stageHeight = overlay.clientHeight || window.innerHeight || 720;
  const normalizedCommentHeight = Math.max(1, Math.round(Number(commentHeight) || stageHeight * 0.05));
  const safeTop = Math.max(MIN_SAFE_MARGIN_PX, Math.round(stageHeight * TOP_SAFE_RATIO));
  const safeBottom = Math.max(MIN_SAFE_MARGIN_PX, Math.round(stageHeight * BOTTOM_SAFE_RATIO));
  const laneGap = Math.max(MIN_LANE_GAP_PX, Math.round(normalizedCommentHeight * LANE_GAP_RATIO));
  const laneStride = normalizedCommentHeight + laneGap;
  const usableHeight = Math.max(normalizedCommentHeight, stageHeight - safeTop - safeBottom);
  const laneCount = Math.max(1, Math.floor((usableHeight + laneGap) / laneStride));

  return {
    stageWidth,
    stageHeight,
    safeTop,
    safeBottom,
    commentHeight: normalizedCommentHeight,
    laneGap,
    laneStride,
    laneCount,
  };
}

function createLanes(count) {
  return Array.from({ length: Math.max(1, count) }, () => ({ items: [] }));
}

function resolveLaneTop(layout, laneIndex, commentHeight) {
  const laneBaseTop = layout.safeTop + laneIndex * layout.laneStride;
  const offsetWithinLane = Math.max(0, (layout.commentHeight - commentHeight) / 2);
  return Math.round(laneBaseTop + offsetWithinLane);
}

function resolveLaneIndex(layout, top) {
  if (!Number.isFinite(top)) {
    return 0;
  }

  const index = Math.round((top - layout.safeTop) / layout.laneStride);
  return Math.min(layout.laneCount - 1, Math.max(0, index));
}

function resolveCollisionGap(commentHeight) {
  return Math.max(MIN_COLLISION_GAP_PX, Math.round(commentHeight * COLLISION_GAP_RATIO));
}

function hasLayoutChanged(current, next) {
  return (
    current.stageWidth !== next.stageWidth ||
    current.stageHeight !== next.stageHeight ||
    current.commentHeight !== next.commentHeight ||
    current.laneGap !== next.laneGap ||
    current.laneCount !== next.laneCount ||
    current.safeTop !== next.safeTop ||
    current.safeBottom !== next.safeBottom
  );
}