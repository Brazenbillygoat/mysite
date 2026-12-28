const assert = require("node:assert/strict");
const {
  createWindSimulation,
  resetWindSimulation,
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
runSteps(collisionState, 150, { baseline: 170, drift: 145, obstacles: [peak] });
assert.ok(collisionState.encounters > 0, "peak should catch at least one glyph");
assert.ok(
  collisionState.glyphs.some((glyph) => Math.abs(glyph.y - 170) > 15),
  "a caught glyph should visibly deflect"
);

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

const ridgeShape = [
  [0, 0.96],
  [0.13, 0.77],
  [0.2, 0.55],
  [0.23, 0.54],
  [0.28, 0.38],
  [0.31, 0.44],
  [0.36, 0.35],
  [0.4, 0.15],
  [0.45, 0.08],
  [0.49, 0.14],
  [0.54, 0.36],
  [0.58, 0.39],
  [0.59, 0.23],
  [0.63, 0.17],
  [0.66, 0.35],
  [0.71, 0.42],
  [0.78, 0.68],
  [0.8, 0.64],
  [0.84, 0.7],
  [0.89, 0.86],
  [0.95, 0.91],
  [1, 1],
];
const ridgePoints = ridgeShape.map(([xProgress, yProgress]) => ({
  x: 250 + 700 * xProgress,
  y: 220 + 500 * yProgress,
}));
const ridgeObstacles = ridgePoints.slice(1).map((point, index) => ({
  type: "segment",
  x1: ridgePoints[index].x,
  y1: ridgePoints[index].y,
  x2: point.x,
  y2: point.y,
  oneSided: "above",
  clearance: 3,
  snag: index + 1 > 17 ? 0.7 : 0.42,
  curl: index + 1 > 17 ? 36 : 24,
}));
const longRunState = createWindSimulation({
  glyphWidths: Array(21).fill(10),
  width: 1200,
  height: 1000,
  baseline: 259.2,
  drift: 168,
});
let completedAt = null;
let maximumDeflection = 0;
for (let frame = 0; frame < 15 * 60; frame += 1) {
  stepWindSimulation(longRunState, {
    elapsed: 1 / 60,
    baseline: 259.2,
    drift: 168,
    obstacles: ridgeObstacles,
    bounds: { top: 58, right: 1200, bottom: 702, left: 0 },
  });
  maximumDeflection = Math.max(
    maximumDeflection,
    ...longRunState.glyphs.map((glyph) => Math.abs(glyph.y - 259.2))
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
assert.ok(maximumDeflection > 20, "ridge catches should visibly deflect glyphs");
assert.ok(completedAt !== null && completedAt < 12, "the phrase should clear the ridge and exit");
assert.ok(Math.min(...recoveredGaps) > 8, "the phrase should recover legible spacing");
assert.ok(Math.max(...recoveredGaps) < 18, "the phrase should recover without stretching apart");
