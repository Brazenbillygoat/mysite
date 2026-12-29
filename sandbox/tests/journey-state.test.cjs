const assert = require("node:assert/strict");
const journey = require("../src/journey-state.js");

const state = journey.createJourneyState();
for (let poke = 1; poke < journey.SUN_POKES_TO_FIRE; poke += 1) {
  const result = journey.pokeSun(state);
  assert.equal(result.action, "poke");
  assert.equal(result.pokes, poke);
}
assert.equal(journey.pokeSun(state).action, "volley");
assert.equal(state.sun.volleyActive, true);
journey.cancelSunVolley(state);
assert.equal(state.sun.volleyActive, false);
assert.equal(state.sun.pokes, 0);

journey.earnNight(state);
assert.equal(state.skyMode, "night");
assert.equal(state.nightEarned, true);
for (let poke = 1; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) {
  assert.equal(journey.pokeMoon(state).pokes, poke);
}
assert.equal(journey.pokeMoon(state).action, "pursuit");
assert.equal(journey.captureFairies(state), true);
assert.deepEqual(state.fairies, { mode: "companions", firefly: true });
journey.resetFairies(state);
assert.deepEqual(state.fairies, { mode: "idle", firefly: false });

for (let poke = 1; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) {
  journey.pokeMoon(state, { staticPayoff: true });
}
assert.equal(journey.pokeMoon(state, { staticPayoff: true }).action, "static");
journey.setSkyMode(state, "day");
assert.equal(state.skyMode, "day");
assert.deepEqual(state.fairies, { mode: "idle", firefly: false });

assert.equal(journey.beginMineLift(state, true), false);
assert.equal(journey.beginMineLift(state, false), true);
assert.equal(state.mine.cartLocked, true);
assert.equal(journey.turnMineLift(state), true);
assert.equal(state.mine.salamander, true);
assert.equal(journey.finishMineLift(state), true);
assert.equal(state.mine.cartLocked, false);
assert.equal(state.mine.lift, "returned");
