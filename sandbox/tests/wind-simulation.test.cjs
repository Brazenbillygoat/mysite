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
  boundaryState.glyphs.every((glyph, index, glyphs) => index === 0 || glyph.x > glyphs[index - 1].x),
  "reset should preserve phrase order"
);
