/* global module */

(function (root, factory) {
  const journey = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = journey;
  } else {
    root.SandboxJourney = journey;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SUN_POKES_TO_FIRE = 5;
  const SUN_SHOT_COUNT = 15;
  const MOON_POKES_TO_FAIRIES = 5;

  const createJourneyState = () => ({
    skyMode: "day",
    nightEarned: false,
    sun: { awake: false, pokes: 0, volleyActive: false },
    moon: { awake: false, pokes: 0 },
    fairies: { mode: "idle", firefly: false },
    mine: { lift: "idle", cartLocked: false, salamander: false },
  });

  const cancelSunVolley = (state) => {
    state.sun.pokes = 0;
    state.sun.volleyActive = false;
  };

  const resetFairies = (state) => {
    state.moon.awake = false;
    state.moon.pokes = 0;
    state.fairies.mode = "idle";
    state.fairies.firefly = false;
  };

  const setSkyMode = (state, mode, { earned = false } = {}) => {
    const nextMode = mode === "night" ? "night" : "day";
    state.skyMode = nextMode;
    if (earned) state.nightEarned = true;
    if (nextMode === "night") cancelSunVolley(state);
    else resetFairies(state);
    return state.skyMode;
  };

  const pokeSun = (state) => {
    if (state.skyMode !== "day" || state.sun.volleyActive) return { accepted: false };
    state.sun.awake = true;
    state.sun.pokes += 1;
    if (state.sun.pokes < SUN_POKES_TO_FIRE) {
      return { accepted: true, action: "poke", pokes: state.sun.pokes };
    }

    state.sun.volleyActive = true;
    state.sun.pokes = 0;
    return { accepted: true, action: "volley", pokes: SUN_POKES_TO_FIRE };
  };

  const earnNight = (state) => setSkyMode(state, "night", { earned: true });

  const pokeMoon = (state, { staticPayoff = false } = {}) => {
    if (state.skyMode !== "night" || state.fairies.mode !== "idle") {
      return { accepted: false };
    }
    state.moon.awake = true;
    state.moon.pokes += 1;
    if (state.moon.pokes < MOON_POKES_TO_FAIRIES) {
      return { accepted: true, action: "poke", pokes: state.moon.pokes };
    }

    state.moon.pokes = 0;
    state.fairies.mode = staticPayoff ? "static" : "pursuit";
    return {
      accepted: true,
      action: state.fairies.mode,
      pokes: MOON_POKES_TO_FAIRIES,
    };
  };

  const captureFairies = (state) => {
    if (state.fairies.mode !== "pursuit") return false;
    state.fairies.mode = "companions";
    state.fairies.firefly = true;
    return true;
  };

  const beginMineLift = (state, cartMoving) => {
    if (cartMoving || state.mine.cartLocked || state.mine.lift === "descending") return false;
    state.mine.lift = "descending";
    state.mine.cartLocked = true;
    return true;
  };

  const turnMineLift = (state) => {
    if (state.mine.lift !== "descending") return false;
    state.mine.lift = "returning";
    state.mine.salamander = true;
    return true;
  };

  const finishMineLift = (state) => {
    if (state.mine.lift !== "returning") return false;
    state.mine.lift = "returned";
    state.mine.cartLocked = false;
    return true;
  };

  const cancelMineLift = (state) => {
    state.mine.lift = state.mine.salamander ? "returned" : "idle";
    state.mine.cartLocked = false;
  };

  return {
    MOON_POKES_TO_FAIRIES,
    SUN_POKES_TO_FIRE,
    SUN_SHOT_COUNT,
    beginMineLift,
    cancelMineLift,
    cancelSunVolley,
    captureFairies,
    createJourneyState,
    earnNight,
    finishMineLift,
    pokeMoon,
    pokeSun,
    resetFairies,
    setSkyMode,
    turnMineLift,
  };
});
