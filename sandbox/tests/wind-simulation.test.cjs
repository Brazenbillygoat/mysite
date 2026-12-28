const assert = require("node:assert/strict");
const {
  createWindSimulation,
  resetWindSimulation,
  resizeWindGlyphs,
  resizeWindSimulation,
  stepWindSimulation,
} = require("../src/wind.js");

const widths = Array.from("Just passing through.", (glyph) => (glyph === " " ? 6 : 10));

const runSteps = (state, count, options) => {
  for (let step = 0; step < count; step += 1) {
    stepWindSimulation(state, { elapsed: 1 / 60, ...options });
  }
};

const collisionState = createWindSimulation({
  glyphWidths: widths,
  width: 680,
  height: 360,
  baseline: 170,
  drift: 145,
});
collisionState.glyphs.forEach((glyph, index) => {
  glyph.x = 90 + index * 11;
  glyph.y = 170;
  glyph.vx = 145;
});
const peak = {
  type: "circle",
  x: 270,
  y: 177,
  radius: 42,
  snag: 0.72,
  curl: 38,
};
let maximumPeakDeflection = 0;
for (let frame = 0; frame < 150; frame += 1) {
  stepWindSimulation(collisionState, {
    elapsed: 1 / 60,
    baseline: 170,
    drift: 145,
    obstacles: [peak],
  });
  maximumPeakDeflection = Math.max(
    maximumPeakDeflection,
    ...collisionState.glyphs.map((glyph) => Math.abs(glyph.y - 170))
  );
}
assert.ok(collisionState.encounters > 0, "peak should catch at least one glyph");
assert.ok(maximumPeakDeflection > 15, "a caught glyph should visibly deflect");

const encountersAfterPeak = collisionState.encounters;
runSteps(collisionState, 240, { baseline: 170, drift: 145, obstacles: [] });
for (let index = 1; index < collisionState.glyphs.length; index += 1) {
  assert.ok(
    collisionState.glyphs[index].x > collisionState.glyphs[index - 1].x,
    "glyphs should recover in reading order"
  );
}
assert.equal(collisionState.encounters, encountersAfterPeak, "clear sky should add no collisions");
assert.ok(
  collisionState.glyphs.every((glyph) => Math.abs(glyph.y - 170) < 18),
  "glyphs should recover toward the clear-sky baseline"
);

const boundaryState = createWindSimulation({
  glyphWidths: widths,
  width: 520,
  height: 280,
  baseline: 130,
  drift: 180,
});
runSteps(boundaryState, 90, {
  baseline: 500,
  drift: 180,
  bounds: { top: 64, right: 520, bottom: 220, left: 0 },
});
assert.ok(
  boundaryState.glyphs.every((glyph) => glyph.y >= 64 && glyph.y <= 220),
  "glyphs should stay within visible sky bounds"
);

resizeWindSimulation(boundaryState, { width: 310, height: 190, baseline: 105 });
runSteps(boundaryState, 45, {
  baseline: 105,
  drift: 110,
  bounds: { top: 48, right: 310, bottom: 150, left: 0 },
});
assert.ok(
  boundaryState.glyphs.every((glyph) => glyph.y >= 48 && glyph.y <= 150),
  "resized glyphs should stay inside the smaller sky"
);

const phraseCenter = (state) => {
  const first = state.glyphs[0];
  const last = state.glyphs.at(-1);
  return (first.x - first.width / 2 + last.x + last.width / 2) / 2;
};
const centerBeforeGlyphResize = phraseCenter(boundaryState);
resizeWindGlyphs(boundaryState, Array(widths.length).fill(18), Array(widths.length).fill(24));
assert.ok(
  boundaryState.glyphs.every((glyph) => glyph.width === 18),
  "responsive glyph widths should update collision and spacing metrics"
);
assert.ok(
  boundaryState.glyphs.every((glyph) => glyph.height === 24),
  "responsive glyph heights should update collision metrics"
);
assert.ok(
  Math.abs(phraseCenter(boundaryState) - centerBeforeGlyphResize) < 0.001,
  "responsive glyph widths should keep the phrase centered"
);
runSteps(boundaryState, 120, {
  baseline: 105,
  drift: 110,
  bounds: { top: 48, right: 310, bottom: 150, left: 0 },
});
const resizedGlyphGaps = boundaryState.glyphs
  .slice(1)
  .map((glyph, index) => glyph.x - boundaryState.glyphs[index].x);
assert.ok(Math.min(...resizedGlyphGaps) > 16, "wider glyphs should recover without overlap");
assert.ok(Math.max(...resizedGlyphGaps) < 25, "wider glyphs should avoid excessive spacing");

resetWindSimulation(boundaryState, 105);
assert.ok(boundaryState.glyphs[0].x < 0, "reset should restart beyond the left sky edge");
assert.ok(
  boundaryState.glyphs.every(
    (glyph, index, glyphs) => index === 0 || glyph.x > glyphs[index - 1].x
  ),
  "reset should preserve phrase order"
);

const finiteSegmentState = createWindSimulation({
  glyphWidths: [10],
  width: 1200,
  height: 700,
  baseline: 95,
  drift: 100,
});
finiteSegmentState.glyphs[0].x = 1000;
finiteSegmentState.glyphs[0].y = 95;
stepWindSimulation(finiteSegmentState, {
  elapsed: 1 / 60,
  baseline: 95,
  drift: 100,
  obstacles: [
    {
      type: "segment",
      x1: 100,
      y1: 100,
      x2: 200,
      y2: 100,
      oneSided: "above",
      clearance: 2,
    },
  ],
  bounds: { top: 0, right: 1200, bottom: 700, left: 0 },
});
assert.equal(finiteSegmentState.encounters, 0, "a finite ridge should not snag distant glyphs");
assert.ok(
  Math.abs(finiteSegmentState.glyphs[0].y - 95) < 1,
  "a distant finite segment should not deflect a glyph"
);

const mountainArtworkWidth = 598;
const mountainArtworkHeight = 357;
const ridgeShape = [
  [0, 357],
  [7, 344],
  [9, 335],
  [47, 314],
  [83, 286],
  [100, 244],
  [122, 202],
  [139, 201],
  [168, 150],
  [170, 149],
  [185, 163],
  [194, 148],
  [220, 133],
  [242, 84],
  [269, 67],
  [294, 85],
  [313, 128],
  [315, 130],
  [343, 141],
  [352, 110],
  [370, 99],
  [389, 133],
  [418, 153],
  [441, 198],
  [462, 220],
  [475, 208],
  [494, 222],
  [503, 240],
  [508, 264],
  [535, 294],
  [561, 313],
  [575, 327],
  [583, 336],
  [597, 357],
];
const ridgeDisplayWidth = 700;
const ridgeDisplayHeight = (ridgeDisplayWidth * mountainArtworkHeight) / mountainArtworkWidth;
const ridgePoints = ridgeShape.map(([sourceX, sourceY]) => ({
  x: 250 + ridgeDisplayWidth * (sourceX / mountainArtworkWidth),
  y: 220 + ridgeDisplayHeight * (sourceY / mountainArtworkHeight),
}));
const ridgeObstacles = ridgePoints.slice(1).map((point, index) => ({
  type: "segment",
  x1: ridgePoints[index].x,
  y1: ridgePoints[index].y,
  x2: point.x,
  y2: point.y,
  oneSided: "above",
  clearance: 1,
  snag: index + 1 >= ridgeShape.length - 4 ? 0.7 : 0.42,
  curl: index + 1 >= ridgeShape.length - 4 ? 36 : 24,
}));
const runPaintedRidgeClearanceFixture = (displayWidth, glyphWidth, glyphHeight) => {
  const displayHeight = (displayWidth * mountainArtworkHeight) / mountainArtworkWidth;
  const points = ridgeShape.map(([sourceX, sourceY]) => ({
    x: 160 + displayWidth * (sourceX / mountainArtworkWidth),
    y: 180 + displayHeight * (sourceY / mountainArtworkHeight),
  }));
  const peakIndex = ridgeShape.findIndex(([sourceX, sourceY]) => sourceX === 269 && sourceY === 67);
  const first = points[peakIndex - 1];
  const second = points[peakIndex];
  const segmentX = second.x - first.x;
  const segmentY = second.y - first.y;
  const segmentLength = Math.hypot(segmentX, segmentY);
  const normalX = segmentY / segmentLength;
  const normalY = -segmentX / segmentLength;
  const paintRadius = Math.hypot(glyphWidth, glyphHeight) / 2;
  const clearance = 1;
  const initialDistance = paintRadius + clearance - 1;
  const state = createWindSimulation({
    glyphWidths: [glyphWidth],
    glyphHeights: [glyphHeight],
    width: displayWidth + 320,
    height: 900,
    baseline: 180,
    drift: 145,
  });
  const glyph = state.glyphs[0];
  glyph.x = (first.x + second.x) / 2 + normalX * initialDistance;
  glyph.y = (first.y + second.y) / 2 + normalY * initialDistance;
  const obstacle = {
    type: "segment",
    x1: first.x,
    y1: first.y,
    x2: second.x,
    y2: second.y,
    oneSided: "above",
    clearance,
    snag: 0.42,
    curl: 24,
  };

  assert.ok(
    initialDistance > Math.max(5, Math.min(14, glyphWidth * 0.48)) + clearance,
    `${displayWidth}px fixture should expose the old width-only collision gap`
  );
  stepWindSimulation(state, {
    elapsed: 0,
    baseline: glyph.y,
    drift: 145,
    obstacles: [obstacle],
    bounds: { top: 0, right: displayWidth + 320, bottom: 900, left: 0 },
  });

  const signedDistance = (glyph.x - first.x) * normalX + (glyph.y - first.y) * normalY;
  assert.ok(state.encounters > 0, `${displayWidth}px ridge should catch the painted glyph extent`);
  assert.ok(
    signedDistance - paintRadius >= clearance - 0.001,
    `${displayWidth}px ridge should keep the full painted glyph outside its silhouette`
  );
};

runPaintedRidgeClearanceFixture(700, 10, 28);
runPaintedRidgeClearanceFixture(980, 18, 32);

const cabinPeak =
  ridgePoints[ridgeShape.findIndex(([sourceX, sourceY]) => sourceX === 269 && sourceY === 67)];
const longRunState = createWindSimulation({
  glyphWidths: Array(21).fill(10),
  width: 1200,
  height: 1000,
  baseline: cabinPeak.y - 3,
  drift: 168,
});
let completedAt = null;
let maximumDeflection = 0;
for (let frame = 0; frame < 15 * 60; frame += 1) {
  stepWindSimulation(longRunState, {
    elapsed: 1 / 60,
    baseline: cabinPeak.y - 3,
    drift: 168,
    obstacles: ridgeObstacles,
    bounds: { top: 58, right: 1200, bottom: 702, left: 0 },
  });
  maximumDeflection = Math.max(
    maximumDeflection,
    ...longRunState.glyphs.map((glyph) => Math.abs(glyph.y - (cabinPeak.y - 3)))
  );
  if (longRunState.completed) {
    completedAt = frame / 60;
    break;
  }
}
const recoveredGaps = longRunState.glyphs
  .slice(1)
  .map((glyph, index) => glyph.x - longRunState.glyphs[index].x);
assert.ok(longRunState.encounters > 0, "the full ridge should catch the phrase");
assert.ok(longRunState.encounters < 100, "ridge catches should stay bounded rather than pile up");
assert.ok(maximumDeflection > 15, "ridge catches should visibly deflect glyphs");
assert.ok(completedAt !== null && completedAt < 14, "the phrase should clear the ridge and exit");
assert.ok(Math.min(...recoveredGaps) > 8, "the phrase should recover legible spacing");
assert.ok(Math.max(...recoveredGaps) < 18, "the phrase should recover without stretching apart");

const runMeasuredRidgeFixture = (width, viewportHeight) => {
  const mountainWidth = 0.98 * width;
  const mountainHeight = (mountainWidth * 357) / 598;
  const sceneHeight = Math.round(310 + mountainHeight);
  const scrollOffset = 0.4 * sceneHeight;
  const baseline = scrollOffset + 0.36 * viewportHeight;
  const drift = Math.min(width * 0.14, 210);
  const points = ridgeShape.map(([sourceX, sourceY]) => ({
    x: 0.01 * width + (sourceX / mountainArtworkWidth) * mountainWidth,
    y: sceneHeight - mountainHeight + (sourceY / mountainArtworkHeight) * mountainHeight,
  }));
  const obstacles = points.slice(1).map((point, index) => ({
    type: "segment",
    x1: points[index].x,
    y1: points[index].y,
    x2: point.x,
    y2: point.y,
    oneSided: "above",
    clearance: 1,
    snag: index + 1 >= ridgeShape.length - 4 ? 0.7 : 0.42,
    curl: index + 1 >= ridgeShape.length - 4 ? 36 : 24,
  }));
  const bounds = {
    left: 0,
    top: scrollOffset + 10,
    right: width,
    bottom: sceneHeight - 0.82 * 360 - 18,
  };
  const state = createWindSimulation({
    glyphWidths: Array(21).fill(10),
    width,
    height: sceneHeight,
    baseline,
    drift,
  });
  let completedAt = null;
  let maximumDeflection = 0;
  let maximumGap = 0;

  for (let frame = 0; frame < 60 * 60; frame += 1) {
    stepWindSimulation(state, {
      elapsed: 1 / 60,
      baseline,
      drift,
      obstacles,
      bounds,
    });
    maximumDeflection = Math.max(
      maximumDeflection,
      ...state.glyphs.map((glyph) => Math.abs(glyph.y - baseline))
    );
    maximumGap = Math.max(
      maximumGap,
      ...state.glyphs.slice(1).map((glyph, index) => glyph.x - state.glyphs[index].x)
    );
    if (state.completed) {
      completedAt = frame / 60;
      break;
    }
  }

  assert.ok(state.encounters > 0, `${width}px ridge should still produce physical catches`);
  assert.ok(state.encounters < 1000, `${width}px ridge encounters should remain bounded`);
  assert.ok(maximumDeflection > 20, `${width}px ridge catches should visibly deflect glyphs`);
  assert.ok(state.recoveryEvents > 0, `${width}px ridge should exercise trapped-phrase recovery`);
  assert.ok(completedAt !== null && completedAt < 20, `${width}px phrase should reliably move on`);
  assert.ok(maximumGap < 40, `${width}px phrase should never develop runaway separation`);

  runSteps(state, 180, { baseline, drift, obstacles: [], bounds });
  const gaps = state.glyphs.slice(1).map((glyph, index) => glyph.x - state.glyphs[index].x);
  assert.ok(Math.min(...gaps) > 8.5, `${width}px phrase should recover readable order`);
  assert.ok(Math.max(...gaps) < 18, `${width}px phrase should recover compact spacing`);
};

runMeasuredRidgeFixture(1920, 1080);
runMeasuredRidgeFixture(1366, 768);

const largeMoonState = createWindSimulation({
  glyphWidths: Array(21).fill(10),
  width: 1200,
  height: 800,
  baseline: 280,
  drift: 168,
});
const largeMoon = {
  type: "circle",
  x: 425,
  y: 280,
  radius: 110,
  snag: 0.36,
  curl: 28,
};
let largeMoonCompletedAt = null;
let largeMoonDeflection = 0;
let largeMoonSpan = 0;
let previousLargeMoonMean =
  largeMoonState.glyphs.reduce((total, glyph) => total + glyph.x, 0) / largeMoonState.glyphs.length;
let minimumLargeMoonMeanStep = Infinity;
let maximumLargeMoonMeanStep = -Infinity;
let maximumLargeMoonGlyphStep = 0;
let maximumEscapingGlyphs = 0;
let largeMoonOrderInversions = 0;
let minimumLargeMoonDistance = Infinity;
let maximumLargeMoonInside = 0;
let maximumLargeMoonVerticalGap = 0;
for (let frame = 0; frame < 30 * 60; frame += 1) {
  const previousGlyphXs = largeMoonState.glyphs.map((glyph) => glyph.x);
  stepWindSimulation(largeMoonState, {
    elapsed: 1 / 60,
    baseline: 280,
    drift: 168,
    obstacles: [largeMoon],
    bounds: { left: 0, top: 58, right: 1200, bottom: 782 },
  });
  const distances = largeMoonState.glyphs.map((glyph) =>
    Math.hypot(glyph.x - largeMoon.x, glyph.y - largeMoon.y)
  );
  minimumLargeMoonDistance = Math.min(minimumLargeMoonDistance, ...distances);
  maximumLargeMoonInside = Math.max(
    maximumLargeMoonInside,
    distances.filter((distance) => distance < largeMoon.radius).length
  );
  maximumLargeMoonVerticalGap = Math.max(
    maximumLargeMoonVerticalGap,
    ...largeMoonState.glyphs
      .slice(1)
      .map((glyph, index) => Math.abs(glyph.y - largeMoonState.glyphs[index].y))
  );
  largeMoonDeflection = Math.max(
    largeMoonDeflection,
    ...largeMoonState.glyphs.map((glyph) => Math.abs(glyph.y - 280))
  );
  largeMoonSpan = Math.max(
    largeMoonSpan,
    largeMoonState.glyphs.at(-1).x - largeMoonState.glyphs[0].x
  );
  const mean =
    largeMoonState.glyphs.reduce((total, glyph) => total + glyph.x, 0) /
    largeMoonState.glyphs.length;
  minimumLargeMoonMeanStep = Math.min(minimumLargeMoonMeanStep, mean - previousLargeMoonMean);
  maximumLargeMoonMeanStep = Math.max(maximumLargeMoonMeanStep, mean - previousLargeMoonMean);
  previousLargeMoonMean = mean;
  maximumLargeMoonGlyphStep = Math.max(
    maximumLargeMoonGlyphStep,
    ...largeMoonState.glyphs.map((glyph, index) => Math.abs(glyph.x - previousGlyphXs[index]))
  );
  maximumEscapingGlyphs = Math.max(
    maximumEscapingGlyphs,
    largeMoonState.glyphs.filter((glyph) => glyph.escapeRemaining > 0).length
  );
  if (
    largeMoonState.glyphs.some(
      (glyph, index, glyphs) => index > 0 && glyph.x <= glyphs[index - 1].x
    )
  ) {
    largeMoonOrderInversions += 1;
  }
  if (largeMoonState.completed) {
    largeMoonCompletedAt = frame / 60;
    break;
  }
}
assert.ok(largeMoonState.encounters > 0, "a large moon should still catch the phrase");
assert.ok(largeMoonDeflection > 20, "a large moon should visibly curl the phrase");
assert.ok(largeMoonState.recoveryEvents > 0, "a large moon should exercise recovery");
assert.ok(
  minimumLargeMoonDistance >= largeMoon.radius,
  "letter centers should steer around the opaque moon disk"
);
assert.equal(maximumLargeMoonInside, 0, "the moon should never hide letter centers");
assert.ok(
  maximumLargeMoonVerticalGap < 35,
  "adjacent letters should follow one coherent arc around the moon"
);
assert.ok(
  minimumLargeMoonMeanStep > 0,
  "the phrase should keep moving forward through a large moon"
);
assert.ok(maximumLargeMoonMeanStep < 6, "large-moon contact should not teleport the phrase");
assert.ok(maximumLargeMoonGlyphStep < 7, "individual contact corrections should stay local");
assert.equal(largeMoonOrderInversions, 0, "large-moon contact should preserve reading order");
assert.ok(
  maximumEscapingGlyphs < largeMoonState.glyphs.length,
  "large-moon recovery should stay individual rather than release the whole phrase"
);
assert.ok(
  largeMoonCompletedAt !== null && largeMoonCompletedAt < 18,
  "the whole phrase should clear a large moon"
);
assert.ok(largeMoonSpan < 400, "a large moon should not leave individual letters behind");

const movingMoonState = createWindSimulation({
  glyphWidths: Array(21).fill(10),
  width: 1200,
  height: 800,
  baseline: 278,
  drift: 168,
});
const movingMoon = {
  type: "circle",
  x: 425,
  y: 280,
  radius: 110,
  snag: 0.36,
  curl: 28,
};
let movingBounds = { left: 0, top: 58, right: 1200, bottom: 782 };
let movingMoonCompletedAt = null;
let movingMoonResized = false;
let movingMoonMinimumClearance = Infinity;
let movingMoonMaximumInside = 0;
let movingMoonMaximumVerticalGap = 0;
let movingMoonMaximumWrongSide = 0;
let movingMoonMinimumMeanStep = Infinity;
let movingMoonMinimumBaseline = Infinity;
let movingMoonMaximumBaseline = -Infinity;
let previousMovingMoonMean =
  movingMoonState.glyphs.reduce((total, glyph) => total + glyph.x, 0) /
  movingMoonState.glyphs.length;
const movingMoonSides = new Set();

for (let frame = 0; frame < 20 * 60; frame += 1) {
  let steeringReach = (movingMoon.radius + 5) / Math.sqrt(0.6);
  let leadingX = movingMoonState.glyphs.at(-1).x;
  let rampProgress = Math.min(
    Math.max((leadingX - (movingMoon.x - steeringReach)) / (steeringReach * 2), 0),
    1
  );
  let baseline = movingMoon.y - 2 + rampProgress * 4;

  if (!movingMoonResized && leadingX > movingMoon.x - steeringReach + 28) {
    assert.equal(movingMoonState.circleRoutes[0]?.side, -1, "scroll should choose the upper route");
    const widthRatio = 1240 / movingMoonState.width;
    resizeWindSimulation(movingMoonState, {
      width: 1240,
      height: 800,
      baseline,
    });
    movingMoon.x *= widthRatio;
    movingBounds = {
      ...movingBounds,
      right: 1240,
    };
    movingMoonResized = true;
    steeringReach = (movingMoon.radius + 5) / Math.sqrt(0.6);
    leadingX = movingMoonState.glyphs.at(-1).x;
    rampProgress = Math.min(
      Math.max((leadingX - (movingMoon.x - steeringReach)) / (steeringReach * 2), 0),
      1
    );
    baseline = movingMoon.y - 2 + rampProgress * 4;
  }
  movingMoonMinimumBaseline = Math.min(movingMoonMinimumBaseline, baseline);
  movingMoonMaximumBaseline = Math.max(movingMoonMaximumBaseline, baseline);

  stepWindSimulation(movingMoonState, {
    elapsed: 1 / 60,
    baseline,
    drift: 168,
    obstacles: [movingMoon],
    bounds: movingBounds,
  });
  const activeRoute = movingMoonState.circleRoutes[0];
  if (activeRoute) movingMoonSides.add(activeRoute.side);
  const distances = movingMoonState.glyphs.map((glyph) =>
    Math.hypot(glyph.x - movingMoon.x, glyph.y - movingMoon.y)
  );
  movingMoonMinimumClearance = Math.min(
    movingMoonMinimumClearance,
    ...distances.map((distance) => distance - movingMoon.radius)
  );
  movingMoonMaximumInside = Math.max(
    movingMoonMaximumInside,
    distances.filter((distance) => distance < movingMoon.radius).length
  );
  movingMoonMaximumVerticalGap = Math.max(
    movingMoonMaximumVerticalGap,
    ...movingMoonState.glyphs
      .slice(1)
      .map((glyph, index) => Math.abs(glyph.y - movingMoonState.glyphs[index].y))
  );
  movingMoonMaximumWrongSide = Math.max(
    movingMoonMaximumWrongSide,
    movingMoonState.glyphs.filter(
      (glyph) => Math.abs(glyph.x - movingMoon.x) < movingMoon.radius && glyph.y >= movingMoon.y
    ).length
  );
  const mean =
    movingMoonState.glyphs.reduce((total, glyph) => total + glyph.x, 0) /
    movingMoonState.glyphs.length;
  movingMoonMinimumMeanStep = Math.min(movingMoonMinimumMeanStep, mean - previousMovingMoonMean);
  previousMovingMoonMean = mean;
  if (movingMoonState.completed) {
    movingMoonCompletedAt = frame / 60;
    break;
  }
}

assert.equal(movingMoonResized, true, "the moving moon fixture should resize during approach");
assert.ok(
  movingMoonMinimumBaseline <= 278 && movingMoonMaximumBaseline >= 282,
  "the moving fixture should cross the moon center during its scroll ramp"
);
assert.deepEqual([...movingMoonSides], [-1], "scroll and resize should not flip the chosen route");
assert.ok(movingMoonMinimumClearance >= 0, "the moving phrase should stay outside the moon");
assert.equal(movingMoonMaximumInside, 0, "the moving moon should hide no letter centers");
assert.ok(movingMoonMaximumVerticalGap < 45, "the moving phrase should stay locally coherent");
assert.equal(movingMoonMaximumWrongSide, 0, "the phrase should remain on its chosen side");
assert.ok(movingMoonMinimumMeanStep > 0, "the moving phrase should keep making forward progress");
assert.ok(
  movingMoonCompletedAt !== null && movingMoonCompletedAt < 16,
  "the moving phrase should clear the resized moon"
);
assert.equal(
  movingMoonState.circleRoutes[0],
  null,
  "the route should release after the phrase clears"
);

const constrainedWidth = 1366;
const constrainedHeight = 768;
const constrainedScrollOffset = constrainedHeight * 0.25;
const constrainedBaseline = constrainedScrollOffset + 168;
const constrainedDrift = Math.min(constrainedWidth * 0.14, 210);
const constrainedBounds = {
  left: 0,
  top: constrainedScrollOffset + 33,
  right: constrainedWidth,
  bottom: 445,
};
const constrainedMoon = {
  type: "circle",
  x: 520,
  y: constrainedBaseline,
  radius: 92,
  snag: 0.36,
  curl: 28,
};
const constrainedMoonState = createWindSimulation({
  glyphWidths: Array(21).fill(10),
  width: constrainedWidth,
  height: constrainedHeight,
  baseline: constrainedBaseline,
  drift: constrainedDrift,
});
let constrainedCompletedAt = null;
let constrainedMinimumDistance = Infinity;
let constrainedMaximumInside = 0;
let constrainedMaximumVerticalGap = 0;
let constrainedMinimumMeanStep = Infinity;
let constrainedWrongSideFrames = 0;
let previousConstrainedMean =
  constrainedMoonState.glyphs.reduce((total, glyph) => total + glyph.x, 0) /
  constrainedMoonState.glyphs.length;

assert.ok(
  constrainedMoon.y - constrainedMoon.radius - 5 >= constrainedBounds.top + 5,
  "the constrained fixture should leave room above the moon"
);
assert.ok(
  constrainedMoon.y + constrainedMoon.radius + 5 > constrainedBounds.bottom - 5,
  "the constrained fixture should leave no route below the moon"
);

for (let frame = 0; frame < 20 * 60; frame += 1) {
  stepWindSimulation(constrainedMoonState, {
    elapsed: 1 / 60,
    baseline: constrainedBaseline,
    drift: constrainedDrift,
    obstacles: [constrainedMoon],
    bounds: constrainedBounds,
  });
  const distances = constrainedMoonState.glyphs.map((glyph) =>
    Math.hypot(glyph.x - constrainedMoon.x, glyph.y - constrainedMoon.y)
  );
  constrainedMinimumDistance = Math.min(constrainedMinimumDistance, ...distances);
  constrainedMaximumInside = Math.max(
    constrainedMaximumInside,
    distances.filter((distance) => distance < constrainedMoon.radius).length
  );
  constrainedMaximumVerticalGap = Math.max(
    constrainedMaximumVerticalGap,
    ...constrainedMoonState.glyphs
      .slice(1)
      .map((glyph, index) => Math.abs(glyph.y - constrainedMoonState.glyphs[index].y))
  );
  if (
    constrainedMoonState.glyphs.some(
      (glyph) =>
        Math.abs(glyph.x - constrainedMoon.x) < constrainedMoon.radius &&
        glyph.y >= constrainedMoon.y
    )
  ) {
    constrainedWrongSideFrames += 1;
  }
  const mean =
    constrainedMoonState.glyphs.reduce((total, glyph) => total + glyph.x, 0) /
    constrainedMoonState.glyphs.length;
  constrainedMinimumMeanStep = Math.min(constrainedMinimumMeanStep, mean - previousConstrainedMean);
  previousConstrainedMean = mean;
  if (constrainedMoonState.completed) {
    constrainedCompletedAt = frame / 60;
    break;
  }
}

assert.ok(
  constrainedMoonState.encounters > 0,
  "the constrained moon should retain physical catches"
);
assert.ok(
  constrainedMinimumDistance >= constrainedMoon.radius,
  "the constrained phrase should stay outside the opaque disk"
);
assert.equal(constrainedMaximumInside, 0, "the constrained moon should hide no letter centers");
assert.ok(
  constrainedMaximumVerticalGap < 35,
  "the constrained phrase should stay locally coherent"
);
assert.equal(constrainedWrongSideFrames, 0, "the phrase should keep to the open side of the moon");
assert.ok(constrainedMinimumMeanStep > 0, "the constrained phrase should keep moving forward");
assert.ok(
  constrainedCompletedAt !== null && constrainedCompletedAt < 16,
  "the constrained phrase should clear the moon without stalling"
);

const meanGlyphX = (state) =>
  state.glyphs.reduce((total, glyph) => total + glyph.x, 0) / state.glyphs.length;

const runChangingRouteFixture = ({ shouldTransition, applyTransition }) => {
  const state = createWindSimulation({
    glyphWidths: Array(21).fill(10),
    width: 1200,
    height: 800,
    baseline: 282,
    drift: 168,
  });
  const moon = {
    type: "circle",
    x: 425,
    y: 280,
    radius: 110,
    snag: 0.36,
    curl: 28,
  };
  let bounds = { left: 0, top: 58, right: 1200, bottom: 782 };
  let baseline = 282;
  let drift = 168;
  let transitioned = false;
  let committedAtTransition = null;
  let minimumDistance = Infinity;
  let maximumInside = 0;
  let maximumVerticalGap = 0;
  let minimumMeanStep = Infinity;
  let maximumMeanStep = -Infinity;
  let maximumGlyphStep = 0;
  let completedAt = null;
  let previousMean = null;
  const routeSides = [];

  for (let frame = 0; frame < 20 * 60; frame += 1) {
    const steeringReach = (moon.radius + 5) / Math.sqrt(0.6);
    const leadingX = state.glyphs.at(-1).x;

    if (!transitioned && shouldTransition({ state, moon, steeringReach, leadingX })) {
      committedAtTransition = state.circleRoutes[0]?.committed ?? false;
      ({ bounds, baseline, drift } = applyTransition({ state, moon, bounds }));
      transitioned = true;
      previousMean = meanGlyphX(state);
    }

    const previousXs = state.glyphs.map((glyph) => glyph.x);
    stepWindSimulation(state, {
      elapsed: 1 / 60,
      baseline,
      drift,
      obstacles: [moon],
      bounds,
    });
    const activeSide = state.circleRoutes[0]?.side;
    if (activeSide && routeSides.at(-1) !== activeSide) routeSides.push(activeSide);

    if (transitioned) {
      const distances = state.glyphs.map((glyph) => Math.hypot(glyph.x - moon.x, glyph.y - moon.y));
      minimumDistance = Math.min(minimumDistance, ...distances);
      maximumInside = Math.max(
        maximumInside,
        distances.filter((distance) => distance < moon.radius).length
      );
      maximumVerticalGap = Math.max(
        maximumVerticalGap,
        ...state.glyphs.slice(1).map((glyph, index) => Math.abs(glyph.y - state.glyphs[index].y))
      );
      maximumGlyphStep = Math.max(
        maximumGlyphStep,
        ...state.glyphs.map((glyph, index) => glyph.x - previousXs[index])
      );
      const mean = meanGlyphX(state);
      minimumMeanStep = Math.min(minimumMeanStep, mean - previousMean);
      maximumMeanStep = Math.max(maximumMeanStep, mean - previousMean);
      previousMean = mean;
    }

    if (state.completed) {
      completedAt = frame / 60;
      break;
    }
  }

  return {
    committedAtTransition,
    completedAt,
    maximumGlyphStep,
    maximumInside,
    maximumMeanStep,
    maximumVerticalGap,
    minimumDistance,
    minimumMeanStep,
    moonRadius: moon.radius,
    routeSides,
    transitioned,
  };
};

const earlyRouteChange = runChangingRouteFixture({
  shouldTransition: ({ state, moon, steeringReach, leadingX }) =>
    state.circleRoutes[0]?.side === 1 && leadingX > moon.x - steeringReach + 28,
  applyTransition: ({ state, moon }) => {
    resizeWindSimulation(state, {
      width: constrainedWidth,
      height: constrainedHeight,
      baseline: constrainedBaseline,
    });
    Object.assign(moon, constrainedMoon);
    return {
      bounds: constrainedBounds,
      baseline: constrainedBaseline,
      drift: constrainedDrift,
    };
  },
});

assert.equal(
  earlyRouteChange.transitioned,
  true,
  "the early fixture should change during approach"
);
assert.equal(
  earlyRouteChange.committedAtTransition,
  false,
  "the early fixture should change before rounding the moon"
);
assert.deepEqual(
  earlyRouteChange.routeSides,
  [1, -1],
  "an uncommitted lower route should switch once to the available upper route"
);
assert.ok(
  earlyRouteChange.minimumDistance >= earlyRouteChange.moonRadius,
  "the early reselection should keep letter centers outside the changed disk"
);
assert.equal(earlyRouteChange.maximumInside, 0, "the early change should hide no letter centers");
assert.ok(
  earlyRouteChange.maximumVerticalGap < 35,
  "the early reselection should keep adjacent letters coherent"
);
assert.ok(earlyRouteChange.minimumMeanStep > 0, "the early reselection should keep moving forward");
assert.ok(
  earlyRouteChange.completedAt !== null && earlyRouteChange.completedAt < 16,
  "the early reselection should clear the changed moon"
);

const midPassRouteChange = runChangingRouteFixture({
  shouldTransition: ({ state, moon, leadingX }) =>
    state.circleRoutes[0]?.side === 1 && leadingX >= moon.x,
  applyTransition: ({ bounds }) => ({
    bounds: { ...bounds, bottom: 390 },
    baseline: 282,
    drift: 168,
  }),
});

assert.equal(
  midPassRouteChange.transitioned,
  true,
  "the mid-pass fixture should tighten its bounds"
);
assert.equal(
  midPassRouteChange.committedAtTransition,
  true,
  "the lower route should be committed before its space closes"
);
assert.deepEqual(
  midPassRouteChange.routeSides,
  [1],
  "a committed lower route should remain stable through a mid-pass squeeze"
);
assert.ok(
  midPassRouteChange.minimumDistance >= midPassRouteChange.moonRadius - 5.1,
  "the squeezed route should limit unavoidable disk-edge occlusion"
);
assert.ok(midPassRouteChange.maximumInside <= 8, "the squeeze should not hide most of the phrase");
assert.ok(
  midPassRouteChange.maximumVerticalGap < 40,
  "the squeezed route should keep adjacent letters coherent"
);
assert.ok(midPassRouteChange.minimumMeanStep > 0, "the squeezed route should keep moving forward");
assert.ok(midPassRouteChange.maximumMeanStep < 6, "the squeezed route should not teleport forward");
assert.ok(midPassRouteChange.maximumGlyphStep < 7, "the squeeze should keep glyph steps local");
assert.ok(
  midPassRouteChange.completedAt !== null && midPassRouteChange.completedAt < 16,
  "the squeezed route should clear the moon without stalling"
);
