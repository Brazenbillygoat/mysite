// POPUP VIDEOS
$(document).ready(function () {
  $(".popup").magnificPopup({
    type: "iframe",
  });
});

// SUBTITLE
let subTitle = document.getElementById("sub-title");

let messageNum = 0;
const changeSubTitle = () => {
  let subTitles = ["passionate.", "systems thinker.", "integration builder.", "software engineer."];
  setTimeout(() => {
    subTitle.style.opacity = 1;
    subTitle.innerText = subTitles[messageNum];
  }, 1000);
  messageNum++;
  if (messageNum > subTitles.length - 1) {
    messageNum = 0;
  }
};

setInterval(() => {
  subTitle.style.opacity = 0;
  changeSubTitle();
}, 4000);

// DOM REFERENCES

const parallaxScene = document.querySelector(".top-container");
const parallaxLayers = document.querySelectorAll(".scene-layer[data-x-start]");
const sunCharacter = document.querySelector(".sun-character");
const sunPupils = document.querySelectorAll(".sun-pupil");
const sunEffects = document.querySelector(".sun-effects");
const sunAimMarker = document.querySelector(".sun-aim");
const sunToast = document.querySelector(".sun-toast");
const sunStatus = document.querySelector(".sun-status");
const skyThemeToggle = document.querySelector(".sky-theme-toggle");
const moonFairyField = document.querySelector(".moon-fairy-field");
const moonAurora = document.querySelector(".moon-aurora");
const moonFirefly = document.querySelector(".moon-firefly");
const aquiferDetails = [...document.querySelectorAll(".aquifer-details")];
const finalSkierRest = document.querySelector(".final-skier-rest");
const cabinCharacter = document.querySelector(".cabin-character");
const skier = document.querySelector(".mountain-skier");
const pathMarkersLayer = document.querySelector(".path-markers");
const suppliesCabin = document.querySelector(".supplies-cabin");
const cabinUnlocksLayer = document.querySelector(".cabin-unlocks");
const routeMarkers = [...document.querySelectorAll(".route-marker")];
const skiStatus = document.querySelector(".ski-status");
const liftTopTerminal = document.querySelector(".lift-terminal-top");
const liftCar = document.querySelector(".lift-car");
const liftCableSegments = [...document.querySelectorAll("[data-lift-cable-segment]")];
const liftBottomTerminal = document.querySelector(".lift-terminal-bottom");
const forestMist = document.querySelector(".forest-mist");
const forestLine = document.querySelector(".forest-line");
const profileCavern = document.querySelector(".profile-cavern");
const profileLiftControl = document.querySelector(".profile-shaft");
const profileLiftStatus = document.querySelector("#profile-lift-status");
const profileRooms = [...document.querySelectorAll(".profile-room[data-room]")];
const profileHelloRoom = document.querySelector(".profile-room-hello");
const profileGearBoard = document.querySelector(".profile-room-scene-hello");
const profileGearItems = [...document.querySelectorAll("[data-tidy-item]")];
const skiWindLayer = document.querySelector(".ski-wind-flight");
const skiWindToggle = document.querySelector(".ski-wind-toggle");

// STATE AND CONSTANTS

const sunGazeRadius = 220;
const pupilMaxOffset = 3;

const skierStates = {
  hidden: "hidden",
  ready: "ready",
  running: "running",
  crashed: "crashed",
  finished: "finished",
  complete: "complete",
};

const progressionState = {
  cabinState: "sleeping",
  cabinLevel: 0,
  skierState: skierStates.hidden,
};

const cabinStates = ["sleeping", "smoking", "lit", "activated"];

// Time-based route duration keeps skier control separate from scenery scroll.
const skierRunDuration = 1800;
const defaultCrashChance = 0.22;

let skierRun = {
  animationFrameId: null,
  startedAt: 0,
  progress: 0,
  hasCrash: false,
  crashProgress: null,
  routeId: "easyMountainRoute",
};

const liftReturnDelay = 2200;
const liftReturnDuration = 4000;

let liftReturn = {
  timeoutId: null,
  animationFrameId: null,
  startedAt: 0,
};

const journey = window.SandboxJourney;
const journeyState = journey.createJourneyState();
const sunShotCount = journey.SUN_SHOT_COUNT;
const sunShotIntervalMs = 1000 / 1.5;
const sunWindupMs = 360;
const sunHitRadius = 12;

let sunAwakened = false;
let sunVolley = null;
let sunToastTimer = null;
let latestMousePosition = null;
let moonAuroraTimer = null;
let moonFairyTimer = null;
let moonFairyFrame = null;
let moonFairyStartedAt = 0;
let moonFairyLastTime = null;
let moonFairyPointer = null;
let moonFairies = [];
let moonFairySceneBounds = null;

let forestBack = null;
let forestMid = null;
let forestFront = null;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const compactMountainViewport = window.matchMedia("(max-width: 1000px)");

let parallaxTicking = false;
let parallaxFrame = null;
let consumePendingParallax = null;
let refreshSkiWindGeometry = null;

const profileCartTargets = {
  hello: {
    row: "top",
    side: "left",
    x: "25%",
    y: "30%",
    // Room-specific parking stops happen after the normal rail arrival.
    // They reverse before leaving, so each room can tuck the cart into its own scene.
    parkedStops: [{ x: "25%", y: "22%" }],
  },
  recent: { row: "top", side: "right", x: "76%", y: "30%" },
  story: { row: "bottom", side: "left", x: "24%", y: "72%", hideCartWhenParked: true },
  work: { row: "bottom", side: "right", x: "76%", y: "72%", hideCartWhenParked: true },
};

const profileLiftRows = {
  top: "38%",
  bottom: "80%",
};

const profileCartShaftX = "50%";
const profileCartMoveDelay = 850;

let profileCartState = {
  room: null,
  row: "top",
  side: "center",
  isMoving: false,
  pendingRoom: null,
};
let profileLiftRunId = 0;
let profileLiftWetTimer = null;

// SHARED HELPERS

const getScrollProgress = () => {
  if (!parallaxScene) return 0;

  // Use the hero height as the full parallax range.
  // At top of page: progress is 0.
  // After scrolling one hero-height: progress is 1.
  const sceneHeight = parallaxScene.offsetHeight;
  const progress = window.scrollY / sceneHeight;

  // Clamp progress so layer movement stays between its intended start/end values.
  return Math.min(Math.max(progress, 0), 1);
};

// Convert simple CSS length values from data attributes into pixels for transform math.
// Supports rem for readable scene-scale movement, px for exact offsets, and plain numbers as pixels.
const getCssLength = (value, fallback = "0rem") => {
  const rawValue = value || fallback;

  if (rawValue.endsWith("rem")) {
    const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return parseFloat(rawValue) * rootFontSize;
  }

  if (rawValue.endsWith("px")) {
    return parseFloat(rawValue);
  }

  return Number(rawValue || 0);
};

// Means Linear interpolation: returns a value between start and end based on progress from 0 to 1.
const lerp = (start, end, progress) => start + (end - start) * progress;

const lerpColor = (startColor, endColor, progress) => {
  // Calculate each RGB channel separately, then round to whole numbers for CSS.
  return startColor.map((channel, index) => Math.round(lerp(channel, endColor[index], progress)));
};

// Convert an RGB array into a CSS color string.
const rgb = (color) => `rgb(${color[0]}, ${color[1]}, ${color[2]})`;

const wait = (duration) =>
  new Promise((resolve) => {
    window.setTimeout(resolve, duration);
  });

const setActiveProfileRoom = (roomId) => {
  if (profileCavern) {
    profileCavern.classList.toggle("has-active-room", Boolean(roomId));
  }

  profileRooms.forEach((room) => {
    room.classList.toggle("is-active", room.dataset.room === roomId);
  });
};

const setProfileCartPosition = (target) => {
  if (!profileCavern || !target) return;

  profileCavern.style.setProperty("--cart-x", target.x);
  profileCavern.style.setProperty("--cart-y", target.y);
};

const setProfileCartDirection = (side) => {
  if (!profileCavern) return;

  profileCavern.style.setProperty("--cart-direction", side === "left" ? -1 : 1);
};

const setProfileLiftRow = (row) => {
  if (!profileCavern || !profileLiftRows[row]) return;

  profileCavern.style.setProperty("--profile-lift-y", profileLiftRows[row]);
};

const setProfileCartHidden = (isHidden) => {
  if (!profileCavern) return;

  profileCavern.classList.toggle("is-profile-cart-hidden", isHidden);
};

const moveProfileCartThroughStops = async (stops, delay = profileCartMoveDelay * 0.55) => {
  for (const stop of stops) {
    setProfileCartPosition(stop);
    await wait(delay);
  }
};

const getProfileCartParkedStops = (roomId) => profileCartTargets[roomId]?.parkedStops || [];
const getProfileCartFinalStop = (roomId) => {
  const parkedStops = getProfileCartParkedStops(roomId);

  return parkedStops[parkedStops.length - 1] || profileCartTargets[roomId];
};

const exitProfileCartParking = async () => {
  if (!profileCartState.room) return;

  const currentTarget = profileCartTargets[profileCartState.room];
  const parkedStops = getProfileCartParkedStops(profileCartState.room);
  if (!currentTarget || !parkedStops.length) return;

  // The cart is sitting at the last parked stop. Walk backward through any intermediate
  // parking stops, then return to the room's rail stop before heading for the shaft.
  await moveProfileCartThroughStops([...parkedStops].slice(0, -1).reverse());
  setProfileCartPosition(currentTarget);
  await wait(profileCartMoveDelay * 0.55);
};

const revealHelloRoom = () => {
  // One-way reveal: once the cart has entered Hello, only a page refresh resets it.
  if (!profileHelloRoom) return;

  profileHelloRoom.classList.add("has-entered-hello");
  setProfileGearTidyingEnabled(true);
};

const setProfileGearTidyingEnabled = (isEnabled) => {
  profileGearItems.forEach((item) => {
    if (item.classList.contains("is-tidied")) return;

    item.tabIndex = isEnabled ? 0 : -1;
    item.setAttribute("aria-disabled", isEnabled ? "false" : "true");
  });
};

const tidyProfileGearItem = (item) => {
  if (!item || item.classList.contains("is-tidied")) return;

  // The CSS already knows the final transform for each item. JS only flips the state,
  // which keeps this interaction cheap and easy to tune from the stylesheet.
  item.classList.add("is-tidied");
  item.tabIndex = -1;
  item.setAttribute("aria-disabled", "true");
};

const handleProfileGearClick = (event) => {
  tidyProfileGearItem(event.target.closest("[data-tidy-item]"));
};

const handleProfileGearKeydown = (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;

  const item = event.target.closest("[data-tidy-item]");
  if (!item) return;

  event.preventDefault();
  tidyProfileGearItem(item);
};

const initProfileGearTidying = () => {
  if (!profileGearBoard || !profileGearItems.length) return;

  // The gear starts as scenery behind the portrait. It only joins the tab order
  // once the room reveal makes the board visible enough to interact with.
  setProfileGearTidyingEnabled(false);
  profileGearBoard.addEventListener("click", handleProfileGearClick);
  profileGearBoard.addEventListener("keydown", handleProfileGearKeydown);
};

const announceProfileLift = (message) => {
  if (profileLiftStatus) profileLiftStatus.textContent = message;
};

const restoreProfileCartVisibility = () => {
  const target = profileCartState.room ? profileCartTargets[profileCartState.room] : null;
  setProfileCartHidden(Boolean(target?.hideCartWhenParked));
};

const finishPendingProfileCartMove = () => {
  if (!profileCartState.pendingRoom) return;
  const pendingRoom = profileCartState.pendingRoom;
  profileCartState.pendingRoom = null;
  moveProfileCartToRoom(pendingRoom);
};

const cancelProfileLiftDiscovery = () => {
  if (!profileCavern || !profileLiftControl) return;
  if (!journeyState.mine.cartLocked) return;
  profileLiftRunId += 1;
  if (profileLiftWetTimer !== null) window.clearTimeout(profileLiftWetTimer);
  profileLiftWetTimer = null;
  journey.cancelMineLift(journeyState);
  profileCavern.classList.remove(
    "is-profile-lift-descending",
    "is-profile-lift-returning",
    "is-profile-lift-wet"
  );
  profileCavern.classList.toggle("has-profile-salamander", journeyState.mine.salamander);
  profileLiftControl.setAttribute("aria-disabled", "false");
  profileLiftControl.setAttribute(
    "aria-label",
    journeyState.mine.salamander
      ? "Lower the salamander lift again"
      : "Lower the mine lift into darkness"
  );
  restoreProfileCartVisibility();
  finishPendingProfileCartMove();
};

const runProfileLiftDiscovery = async () => {
  if (!profileCavern || !profileLiftControl) return;
  if (!journey.beginMineLift(journeyState, profileCartState.isMoving)) {
    announceProfileLift("The mine lift is waiting for the cart to clear.");
    return;
  }

  const runId = profileLiftRunId + 1;
  profileLiftRunId = runId;
  if (profileLiftWetTimer !== null) window.clearTimeout(profileLiftWetTimer);
  profileLiftWetTimer = null;
  profileLiftControl.setAttribute("aria-disabled", "true");
  setProfileCartHidden(true);
  profileCavern.classList.remove("is-profile-lift-returning", "is-profile-lift-wet");
  profileCavern.classList.add("is-profile-lift-descending");
  announceProfileLift("The mine lift descends into darkness.");

  await wait(reduceMotion.matches ? 0 : 1320);
  if (runId !== profileLiftRunId || !journey.turnMineLift(journeyState)) return;

  profileCavern.classList.remove("is-profile-lift-descending");
  profileCavern.classList.add(
    "is-profile-lift-returning",
    "has-profile-salamander",
    "is-profile-lift-wet"
  );
  announceProfileLift("The lift returns dripping, with a little blue salamander riding on top.");

  await wait(reduceMotion.matches ? 0 : 1480);
  if (runId !== profileLiftRunId || !journey.finishMineLift(journeyState)) return;

  profileCavern.classList.remove("is-profile-lift-returning");
  profileLiftControl.setAttribute("aria-disabled", "false");
  profileLiftControl.setAttribute("aria-label", "Lower the salamander lift again");
  restoreProfileCartVisibility();
  finishPendingProfileCartMove();
  profileLiftWetTimer = window.setTimeout(() => {
    profileLiftWetTimer = null;
    profileCavern.classList.remove("is-profile-lift-wet");
  }, 3800);
};

const initProfileLiftDiscovery = () => {
  if (!profileLiftControl) return;
  profileLiftControl.setAttribute("aria-disabled", "false");
  profileLiftControl.addEventListener("click", runProfileLiftDiscovery);
};

const initAquiferDetails = () => {
  if (!aquiferDetails.length) return;
  if (reduceMotion.matches || !("IntersectionObserver" in window)) {
    aquiferDetails.forEach((details) => details.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -12%", threshold: 0.08 }
  );
  aquiferDetails.forEach((details) => observer.observe(details));
};

const initAquiferFish = () => {
  const hoverPointer = window.matchMedia("(any-hover: hover)");
  const schools = aquiferDetails
    .map((details) => ({
      active: false,
      bounds: null,
      details,
      fish: [...details.querySelectorAll(".aquifer-cavefish")].map((element, index) => ({
        element,
        height: 0,
        homeX: 0,
        homeY: 0,
        index,
        targetX: 0,
        targetY: 0,
        width: 0,
        x: 0,
        y: 0,
      })),
      mode: "home",
      nearPointer: false,
      scatterUntil: 0,
    }))
    .filter((school) => school.fish.length);

  if (!schools.length) return;

  const pointer = {
    active: false,
    lastMoveAt: 0,
    speed: 0,
    x: 0,
    y: 0,
  };
  let frame = null;
  let lastFrameTime = null;

  const clamp = (value, minimum, maximum) => Math.min(Math.max(value, minimum), maximum);
  const canMove = () =>
    hoverPointer.matches && !reduceMotion.matches && window.innerWidth > 760 && !document.hidden;
  const schoolIsVisible = (bounds) =>
    bounds.right > 0 &&
    bounds.left < window.innerWidth &&
    bounds.bottom > 0 &&
    bounds.top < window.innerHeight;
  const distanceToBounds = (x, y, bounds) =>
    Math.hypot(
      Math.max(bounds.left - x, 0, x - bounds.right),
      Math.max(bounds.top - y, 0, y - bounds.bottom)
    );
  const writeFishOffset = (fish) => {
    fish.element.style.setProperty("--fish-shift-x", `${fish.x.toFixed(2)}px`);
    fish.element.style.setProperty("--fish-shift-y", `${fish.y.toFixed(2)}px`);
  };
  const measureSchoolBounds = (school) => {
    school.bounds = school.details.getBoundingClientRect();
  };
  const measureSchoolFish = (school) => {
    school.fish.forEach((fish) => {
      const bounds = fish.element.getBoundingClientRect();
      fish.width = bounds.width;
      fish.height = bounds.height;
      fish.homeX = bounds.left + bounds.width / 2 - fish.x;
      fish.homeY = bounds.top + bounds.height / 2 - fish.y;
    });
  };
  const schoolHasOffset = (school) =>
    school.fish.some((fish) => Math.abs(fish.x) > 0.001 || Math.abs(fish.y) > 0.001);
  const setFishTarget = (school, fish, x, y) => {
    const minimumX = school.bounds.left + fish.width / 2 + 4;
    const maximumX = school.bounds.right - fish.width / 2 - 4;
    const minimumY = school.bounds.top + fish.height / 2 + 4;
    const maximumY = school.bounds.bottom - fish.height / 2 - 4;
    const centerX = clamp(fish.homeX + x, minimumX, maximumX);
    const centerY = clamp(fish.homeY + y, minimumY, maximumY);
    fish.targetX = centerX - fish.homeX;
    fish.targetY = centerY - fish.homeY;
  };
  const setHomeTargets = (school) => {
    school.mode = "home";
    school.scatterUntil = 0;
    school.fish.forEach((fish) => {
      fish.targetX = 0;
      fish.targetY = 0;
    });
  };
  const setScatterTargets = (school, now) => {
    school.mode = "scatter";
    school.scatterUntil = now + 360;
    const speedStrength = clamp((pointer.speed - 420) / 900, 0, 1);

    school.fish.forEach((fish) => {
      let deltaX = fish.homeX + fish.x - pointer.x;
      let deltaY = fish.homeY + fish.y - pointer.y;
      let distance = Math.hypot(deltaX, deltaY);
      if (distance < 1) {
        const angle = (fish.index / school.fish.length) * Math.PI * 2;
        deltaX = Math.cos(angle);
        deltaY = Math.sin(angle);
        distance = 1;
      }
      const normalX = deltaX / distance;
      const normalY = deltaY / distance;
      const push = 22 + speedStrength * 18 + (fish.index % 2) * 3;
      const spread = (fish.index - (school.fish.length - 1) / 2) * 2.2;
      setFishTarget(
        school,
        fish,
        normalX * push - normalY * spread,
        normalY * push + normalX * spread
      );
    });
  };
  const setApproachTargets = (school) => {
    school.mode = "approach";
    school.fish.forEach((fish) => {
      const deltaX = pointer.x - fish.homeX;
      const deltaY = pointer.y - fish.homeY;
      const distance = Math.hypot(deltaX, deltaY) || 1;
      const normalX = deltaX / distance;
      const normalY = deltaY / distance;
      const stoppingDistance = 24 + (fish.index % 3) * 7;
      const travel = Math.min(30, Math.max(0, distance - stoppingDistance) * 0.28);
      const lane = (fish.index - (school.fish.length - 1) / 2) * 1.8;
      setFishTarget(
        school,
        fish,
        normalX * travel - normalY * lane,
        normalY * travel + normalX * lane
      );
    });
  };
  const stop = () => {
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
    lastFrameTime = null;
  };
  const resetSchool = (school) => {
    const hadOffset = schoolHasOffset(school);
    school.active = false;
    school.nearPointer = false;
    setHomeTargets(school);
    school.fish.forEach((fish) => {
      fish.x = 0;
      fish.y = 0;
      if (hadOffset) writeFishOffset(fish);
    });
  };
  const reset = () => {
    pointer.active = false;
    stop();
    schools.forEach(resetSchool);
  };
  const updateTargets = (school, now) => {
    if (!pointer.active || !school.nearPointer) {
      if (school.mode !== "home") setHomeTargets(school);
      return false;
    }
    if (now < school.scatterUntil) return true;
    if (now - pointer.lastMoveAt < 180) {
      school.mode = "waiting";
      return true;
    }
    if (school.mode !== "approach") setApproachTargets(school);
    return false;
  };
  const animate = (now) => {
    frame = null;
    if (!canMove()) {
      reset();
      return;
    }

    const elapsed = Math.min((now - (lastFrameTime ?? now - 1000 / 60)) / 1000, 0.05);
    lastFrameTime = now;
    let keepMoving = false;

    schools.forEach((school) => {
      if (!school.active) return;
      let schoolMoving = updateTargets(school, now);
      const response = school.mode === "scatter" ? 11 : school.mode === "approach" ? 3.4 : 5.8;
      const progress = 1 - Math.exp(-response * elapsed);

      school.fish.forEach((fish) => {
        const deltaX = fish.targetX - fish.x;
        const deltaY = fish.targetY - fish.y;
        if (Math.abs(deltaX) < 0.05 && Math.abs(deltaY) < 0.05) {
          fish.x = fish.targetX;
          fish.y = fish.targetY;
        } else {
          fish.x += deltaX * progress;
          fish.y += deltaY * progress;
          schoolMoving = true;
        }
        writeFishOffset(fish);
      });

      if (school.mode === "home" && !schoolMoving) school.active = false;
      keepMoving = schoolMoving || keepMoving;
    });

    if (keepMoving) frame = window.requestAnimationFrame(animate);
    else lastFrameTime = null;
  };
  const ensureRunning = () => {
    if (frame === null) frame = window.requestAnimationFrame(animate);
  };
  const regroup = () => {
    pointer.active = false;
    let needsFrame = false;
    schools.forEach((school) => {
      school.nearPointer = false;
      setHomeTargets(school);
      school.active = schoolHasOffset(school);
      needsFrame = school.active || needsFrame;
    });
    if (needsFrame) ensureRunning();
  };
  const handlePointerMove = (event) => {
    if (event.pointerType && event.pointerType !== "mouse") return;
    if (!canMove()) {
      reset();
      return;
    }

    const now = performance.now();
    const elapsed = Math.max(1, now - pointer.lastMoveAt);
    pointer.speed = pointer.active
      ? (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) / elapsed) * 1000
      : 0;
    pointer.active = true;
    pointer.lastMoveAt = now;
    pointer.x = event.clientX;
    pointer.y = event.clientY;

    let needsFrame = false;
    schools.forEach((school) => {
      measureSchoolBounds(school);
      const visible = schoolIsVisible(school.bounds);
      school.nearPointer = visible && distanceToBounds(pointer.x, pointer.y, school.bounds) <= 72;

      if (school.nearPointer) {
        measureSchoolFish(school);
        school.active = true;
        if (pointer.speed >= 420) setScatterTargets(school, now);
        else school.mode = "waiting";
        needsFrame = true;
      } else if (!visible) {
        resetSchool(school);
      } else if (schoolHasOffset(school)) {
        school.active = true;
        setHomeTargets(school);
        needsFrame = true;
      } else {
        school.active = false;
        setHomeTargets(school);
      }
    });
    if (needsFrame) ensureRunning();
  };

  window.addEventListener("pointermove", handlePointerMove, { passive: true });
  document.addEventListener("pointerout", (event) => {
    if (event.relatedTarget === null) regroup();
  });
  window.addEventListener("blur", reset);
  window.addEventListener("scroll", reset, { passive: true });
  window.addEventListener("resize", reset);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) reset();
  });
  reduceMotion.addEventListener("change", reset);
  hoverPointer.addEventListener("change", reset);
};

const moveProfileCartToRoom = async (roomId) => {
  const target = profileCartTargets[roomId];
  if (!profileCavern || !target) return;

  if (journeyState.mine.cartLocked) {
    profileCartState.pendingRoom = roomId;
    return;
  }

  if (profileCartState.isMoving) {
    profileCartState.pendingRoom = roomId;
    return;
  }

  if (profileCartState.room === roomId) {
    setActiveProfileRoom(roomId);
    return;
  }

  profileCartState.isMoving = true;
  setProfileCartHidden(false);
  profileCavern.classList.add("is-profile-cart-moving");
  setActiveProfileRoom(null);

  if (reduceMotion.matches) {
    setProfileCartDirection(target.side);
    setProfileLiftRow(target.row);
    setProfileCartPosition(getProfileCartFinalStop(roomId));
  } else {
    await exitProfileCartParking();

    // Phase 1: move horizontally from the current room into the central shaft.
    // If the cart starts in the shaft, there is no room-to-shaft move yet.
    if (profileCartState.room) {
      setProfileLiftRow(profileCartState.row);
      setProfileCartDirection(profileCartState.side === "left" ? "right" : "left");
      setProfileCartPosition({
        x: profileCartShaftX,
        y: profileCartTargets[profileCartState.room].y,
      });
      await wait(profileCartMoveDelay);
    }

    // Phase 2: ride the lift between rail rows when the destination is on another row.
    if (profileCartState.row !== target.row) {
      setProfileLiftRow(target.row);
      setProfileCartPosition({ x: profileCartShaftX, y: target.y });
      await wait(profileCartMoveDelay);
    }

    // Phase 3: leave the shaft and roll toward the destination room.
    setProfileCartDirection(target.side);
    setProfileCartPosition(target);
    await wait(profileCartMoveDelay);
    await moveProfileCartThroughStops(getProfileCartParkedStops(roomId));
  }

  profileCartState = {
    ...profileCartState,
    room: roomId,
    row: target.row,
    side: target.side,
    isMoving: false,
  };

  profileCavern.classList.remove("is-profile-cart-moving");
  setActiveProfileRoom(roomId);
  setProfileCartHidden(Boolean(target.hideCartWhenParked));

  if (roomId === "hello") {
    revealHelloRoom();
  }

  if (profileCartState.pendingRoom && profileCartState.pendingRoom !== roomId) {
    const pendingRoom = profileCartState.pendingRoom;
    profileCartState.pendingRoom = null;
    moveProfileCartToRoom(pendingRoom);
  } else {
    profileCartState.pendingRoom = null;
  }
};

const initProfileCart = () => {
  if (!profileCavern || !profileRooms.length) return;

  // Start parked in the shaft. Later this can become the forest-floor entry/lift drop.
  setProfileCartDirection("right");
  setProfileLiftRow(profileCartState.row);
  setProfileCartPosition({ x: profileCartShaftX, y: profileCartTargets.hello.y });
  setActiveProfileRoom(null);

  profileRooms.forEach((room) => {
    const roomId = room.dataset.room;

    room.addEventListener("mouseenter", () => moveProfileCartToRoom(roomId));
    room.addEventListener("focus", () => moveProfileCartToRoom(roomId));
  });
};

// Converts path progress into a position and facing angle.
const getPathPoint = (path, progress) => {
  const clampedProgress = Math.min(Math.max(progress, 0), 1);
  const segmentCount = path.length - 1;
  const rawSegment = clampedProgress * segmentCount;
  const segmentIndex = Math.min(Math.floor(rawSegment), segmentCount - 1);
  const segmentProgress = rawSegment - segmentIndex;

  const start = path[segmentIndex];
  const end = path[segmentIndex + 1];
  const xDiff = end.x - start.x;
  const yDiff = end.y - start.y;

  const direction = xDiff >= 0 ? 1 : -1;

  return {
    x: lerp(start.x, end.x, segmentProgress),
    y: lerp(start.y, end.y, segmentProgress),
    angle: Math.min(Math.abs(yDiff / xDiff) * 45, 90) * direction,
  };
};

const getActiveSkierRoute = () => skierRoutes[skierRun.routeId] || skierRoutes.easyMountainRoute;

const getRouteJumpOffset = (route, progress) => {
  if (!route.jump) return 0;

  const { start, end, height } = route.jump;
  if (progress < start || progress > end) return 0;

  const jumpProgress = (progress - start) / (end - start);

  // Keep the skier moving along the route while this visual arc lifts them above it.
  return -height * Math.sin(jumpProgress * Math.PI);
};

const setSkierPathPosition = (pathPoint, jumpOffset = 0) => {
  if (!skier) return;

  skier.style.left = `${pathPoint.x}%`;
  skier.style.top = `${pathPoint.y}%`;
  skier.style.transform = `translateY(${jumpOffset}px) rotate(${pathPoint.angle}deg)`;
};

// Lift animation samples the drawn SVG cable instead of duplicating cable coordinates in JS.
const getLiftCablePoint = (progress) => {
  if (!liftCableSegments.length) return null;

  // The SVG cable is authored top-to-bottom, but the return lift travels bottom-to-top.
  const reversedSegments = [...liftCableSegments].reverse();

  // Let the browser measure the real curved SVG paths so JS does not duplicate cable geometry.
  const segmentLengths = reversedSegments.map((segment) => segment.getTotalLength());
  const totalLength = segmentLengths.reduce((total, length) => total + length, 0);

  // Progress is a 0-1 value across the whole multi-segment cable.
  const clampedProgress = Math.min(Math.max(progress, 0), 1);
  const targetLength = totalLength * clampedProgress;

  let lengthSoFar = 0;

  for (let index = 0; index < reversedSegments.length; index += 1) {
    const segment = reversedSegments[index];
    const segmentLength = segmentLengths[index];

    if (targetLength <= lengthSoFar + segmentLength) {
      const localLength = targetLength - lengthSoFar;

      // Each individual path still runs top-to-bottom, so sample backward within it.
      return segment.getPointAtLength(segmentLength - localLength);
    }

    lengthSoFar += segmentLength;
  }

  // Fallback to the top of the final segment if rounding slips past the loop.
  return reversedSegments[reversedSegments.length - 1].getPointAtLength(0);
};

// The sampled SVG point becomes the wheel anchor; CSS draws the chair below it.
const updateLiftCarPosition = (progress) => {
  if (!liftCar) return;

  const point = getLiftCablePoint(progress);
  if (!point) return;

  liftCar.style.left = `${point.x}%`;
  liftCar.style.top = `${point.y}%`;
};

const getCabinStateIndex = () => cabinStates.indexOf(progressionState.cabinState);

// SUN / SKY

const getSkyColors = (progress) => {
  /*
  These color stops create the day-to-dusk story across the hero scroll.
  Each stop owns a progress point, then we interpolate between neighboring stops.
  */
  const stops = [
    {
      progress: 0,
      top: [101, 217, 240],
      middle: [15, 182, 204],
      bottom: [183, 238, 247],
    },
    {
      progress: 0.12,
      top: [125, 224, 235],
      middle: [77, 199, 210],
      bottom: [255, 219, 177],
    },
    {
      progress: 0.25,
      top: [255, 194, 150],
      middle: [246, 145, 91],
      bottom: [255, 216, 159],
    },
    {
      progress: 0.48,
      top: [241, 134, 87],
      middle: [222, 98, 73],
      bottom: [181, 132, 156],
    },
    {
      progress: 0.6,
      top: [121, 123, 171],
      middle: [184, 111, 133],
      bottom: [238, 163, 123],
    },
  ];

  // Find the first color stop at or after the current scroll progress.
  const endStop = stops.find((stop) => stop.progress >= progress) || stops[stops.length - 1];
  // Use the stop immediately before it as the start of this blend segment. If we are already at the first stop, start and end are the same.
  const startStop = stops[Math.max(stops.indexOf(endStop) - 1, 0)];
  // Calculate how far we are between the start and end stops, as a 0-1 progress value.
  const stopRange = endStop.progress - startStop.progress || 1;
  // This value drives the interpolation between the two stops for each color channel.
  const stopProgress = (progress - startStop.progress) / stopRange;

  return {
    top: lerpColor(startStop.top, endStop.top, stopProgress),
    middle: lerpColor(startStop.middle, endStop.middle, stopProgress),
    bottom: lerpColor(startStop.bottom, endStop.bottom, stopProgress),
  };
};

const updateSky = (progress) => {
  if (!parallaxScene) return;

  const skyColors = getSkyColors(progress);

  parallaxScene.style.setProperty("--sky-top", rgb(skyColors.top));
  parallaxScene.style.setProperty("--sky-middle", rgb(skyColors.middle));
  parallaxScene.style.setProperty("--sky-bottom", rgb(skyColors.bottom));
};

const isNightMode = () => journeyState.skyMode === "night";

const renderSkyMode = () => {
  const isNight = isNightMode();
  parallaxScene.classList.toggle("is-sun-night", isNight);

  if (skyThemeToggle) {
    skyThemeToggle.textContent = isNight ? "Daybreak" : "Nightfall";
    skyThemeToggle.setAttribute("aria-pressed", String(isNight));
  }

  if (!sunCharacter) return;
  sunCharacter.setAttribute(
    "aria-label",
    isNight ? "Awaken the moon" : sunAwakened ? "Poke the sun" : "Awaken the sun"
  );
  sunCharacter.setAttribute("aria-disabled", "false");
};

const setNightMode = (isNight, { earned = false, announce = true } = {}) => {
  if (isNight) {
    clearSunVolley();
    clearSunToast();
    journey.setSkyMode(journeyState, "night", { earned });
    sunCharacter?.classList.remove("is-angry", "is-firing", "is-oof");
    sunCharacter?.removeAttribute("data-pokes");
  } else {
    cancelMoonFairies();
    journey.setSkyMode(journeyState, "day");
    sunCharacter?.classList.remove("is-moon-awakened", "is-moon-angry");
    sunCharacter?.removeAttribute("data-moon-pokes");
  }

  renderSkyMode();
  if (announce) {
    announceSun(
      isNight
        ? earned
          ? "You dodged them all. Night has fallen."
          : "Night settles over the mountain."
        : "Daylight returns to the mountain."
    );
  }
};

const setSunPupilTarget = (target) => {
  if (!sunCharacter || !sunPupils.length) return;

  const sunBounds = sunCharacter.getBoundingClientRect();
  const sunCenterX = sunBounds.left + sunBounds.width / 2;
  const sunCenterY = sunBounds.top + sunBounds.height / 2;

  // Null target means neutral forward-looking eyes.
  const xProgress = target ? (target.x - sunCenterX) / sunBounds.width : 0;
  const yProgress = target ? (target.y - sunCenterY) / sunBounds.height : 0;

  const pupilX = Math.max(Math.min(xProgress * pupilMaxOffset, pupilMaxOffset), -pupilMaxOffset);
  const pupilY = Math.max(Math.min(yProgress * pupilMaxOffset, pupilMaxOffset), -pupilMaxOffset);

  sunPupils.forEach((pupil) => {
    pupil.style.setProperty("--pupil-x", `${pupilX}px`);
    pupil.style.setProperty("--pupil-y", `${pupilY}px`);
  });
};

const getSkierGazeTarget = () => {
  // The sun only tracks the skier while a run is active or crashed on-screen.
  if (
    !skier ||
    progressionState.skierState === skierStates.hidden ||
    progressionState.skierState === skierStates.complete
  ) {
    return null;
  }

  const skierBounds = skier.getBoundingClientRect();

  return {
    x: skierBounds.left + skierBounds.width / 2,
    y: skierBounds.top + skierBounds.height / 2,
  };
};

const getSunGazeTarget = () => {
  if (!sunCharacter || !latestMousePosition) return getSkierGazeTarget();

  const sunBounds = sunCharacter.getBoundingClientRect();
  const sunCenterX = sunBounds.left + sunBounds.width / 2;
  const sunCenterY = sunBounds.top + sunBounds.height / 2;
  const xDistance = latestMousePosition.x - sunCenterX;
  const yDistance = latestMousePosition.y - sunCenterY;
  const mouseDistance = Math.sqrt(xDistance * xDistance + yDistance * yDistance);
  const skierTarget = getSkierGazeTarget();

  // Skier motion is the main scene cue; mouse gaze only wins when there is no visible skier target.
  if (skierTarget) return skierTarget;

  // Without a skier target, nearby mouse movement keeps the awakened sun interactive.
  return mouseDistance <= sunGazeRadius ? latestMousePosition : getSkierGazeTarget();
};

const updateSunPupils = () => {
  if (!sunAwakened && !journeyState.moon.awake) return;

  setSunPupilTarget(getSunGazeTarget());
};

const scheduleSunBlink = () => {
  if (!sunAwakened || !sunCharacter) return;

  // Randomized delay keeps the blink from feeling mechanical.
  const blinkDelay = 2200 + Math.random() * 4200;

  // Assign this timeout to an id if we need to cancel blinking later.
  window.setTimeout(() => {
    sunCharacter.classList.add("is-blinking");

    window.setTimeout(() => {
      sunCharacter.classList.remove("is-blinking");
      scheduleSunBlink();
    }, 130);
  }, blinkDelay);
};

const pointInBounds = (point, bounds, margin = 0) =>
  point.x >= bounds.left - margin &&
  point.x <= bounds.right + margin &&
  point.y >= bounds.top - margin &&
  point.y <= bounds.bottom + margin;

const pointerPosition = (event) => ({ x: event.clientX, y: event.clientY });

const placeSunEffect = (element, point, scene) => {
  element.style.transform =
    "translate(" + (point.x - scene.left) + "px, " + (point.y - scene.top) + "px)";
};

const announceSun = (message) => {
  sunStatus.textContent = message;
};

const clearSunVolley = ({ resetProgress = false } = {}) => {
  const hadActiveVolley = Boolean(sunVolley || journeyState.sun.volleyActive);
  if (sunVolley) {
    window.cancelAnimationFrame(sunVolley.frame);
    sunVolley.shots.forEach(({ element }) => element.remove());
    sunVolley = null;
  }
  if (hadActiveVolley || resetProgress) journey.cancelSunVolley(journeyState);
  if (sunAimMarker) sunAimMarker.hidden = true;
  sunCharacter?.classList.remove("is-angry", "is-firing");
  if (hadActiveVolley || resetProgress) sunCharacter?.removeAttribute("data-pokes");
};

const clearSunToast = () => {
  if (sunToastTimer === null) return;
  window.clearTimeout(sunToastTimer);
  sunToastTimer = null;
  sunToast.hidden = true;
  parallaxScene.classList.remove("is-sun-toasted");
};

const showSunToast = (point, scene, followCursor) => {
  placeSunEffect(sunToast, point, scene);
  sunToast.hidden = false;
  parallaxScene.classList.toggle("is-sun-toasted", followCursor);
  announceSun(followCursor ? "You got toasted!" : "The sun made toast!");
  sunToastTimer = window.setTimeout(clearSunToast, followCursor ? 10000 : 2500);
};

const sunCenter = () => {
  const sun = sunCharacter.getBoundingClientRect();
  return { x: sun.left + sun.width / 2, y: sun.top + sun.height / 2 };
};

const fireSunShot = (volley, now, view) => {
  const center = sunCenter();
  const origin = {
    x: Math.min(view.right, Math.max(view.left, center.x)),
    y: Math.min(view.bottom, Math.max(view.top, center.y)),
  };
  const angle = Math.atan2(volley.aim.y - origin.y, volley.aim.x - origin.x);
  const speed = Math.min(
    650,
    Math.max(390, 0.72 * Math.min(window.innerWidth, window.innerHeight))
  );
  const element = document.createElement("span");
  element.className = "sun-fireball";
  sunEffects.append(element);
  volley.shots.push({
    element,
    origin,
    previous: origin,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    firedAt: now,
  });
  volley.fired += 1;
  volley.nextShot = now + sunShotIntervalMs;
  volley.aim = null;
  sunAimMarker.hidden = true;
  sunCharacter.classList.remove("is-firing");
};

const sunShotHitsPointer = (from, to, pointer) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  const fraction = lengthSquared
    ? Math.min(
        1,
        Math.max(0, ((pointer.x - from.x) * dx + (pointer.y - from.y) * dy) / lengthSquared)
      )
    : 0;
  return (
    Math.hypot(pointer.x - (from.x + dx * fraction), pointer.y - (from.y + dy * fraction)) <=
    sunHitRadius
  );
};

const tickSunVolley = (now) => {
  const volley = sunVolley;
  const scene = parallaxScene.getBoundingClientRect();
  const view = {
    left: Math.max(0, scene.left),
    right: Math.min(window.innerWidth, scene.right),
    top: Math.max(0, scene.top),
    bottom: Math.min(window.innerHeight, scene.bottom),
  };
  if (!pointInBounds(volley.pointer, view)) {
    clearSunVolley();
    return;
  }

  if (volley.aim && now >= volley.nextShot) {
    fireSunShot(volley, now, view);
  } else if (!volley.aim && volley.fired < sunShotCount && now >= volley.nextShot - sunWindupMs) {
    volley.aim = volley.pointer;
    volley.nextShot = now + sunWindupMs;
    sunAimMarker.hidden = false;
    sunCharacter.classList.add("is-firing");
  }

  if (volley.aim) placeSunEffect(sunAimMarker, volley.aim, scene);

  for (const shot of volley.shots) {
    const age = (now - shot.firedAt) / 1000;
    const point = { x: shot.origin.x + shot.vx * age, y: shot.origin.y + shot.vy * age };
    if (sunShotHitsPointer(shot.previous, point, volley.pointer)) {
      clearSunVolley();
      showSunToast(volley.pointer, scene, true);
      return;
    }
    shot.previous = point;
    placeSunEffect(shot.element, point, scene);
  }

  volley.shots = volley.shots.filter((shot) => {
    if (pointInBounds(shot.previous, view, sunHitRadius)) return true;
    shot.element.remove();
    return false;
  });

  if (volley.fired === sunShotCount && !volley.shots.length) {
    clearSunVolley();
    journey.earnNight(journeyState);
    setNightMode(true, { earned: true });
    return;
  }

  volley.frame = window.requestAnimationFrame(tickSunVolley);
};

const pokeSun = (pointer) => {
  if (
    sunVolley ||
    sunToastTimer !== null ||
    isNightMode() ||
    progressionState.skierState === skierStates.running
  )
    return;

  const result = journey.pokeSun(journeyState);
  if (!result.accepted) return;
  sunCharacter.dataset.pokes = result.pokes;
  if (!sunAwakened) {
    sunAwakened = true;
    sunCharacter.classList.add("is-awakened");
    sunCharacter.setAttribute("aria-label", "Poke the sun");
    updateSunPupils();
    scheduleSunBlink();
  }

  if (result.action !== "volley") return;
  if (!pointer || reduceMotion.matches) {
    const center = sunCenter();
    const scene = parallaxScene.getBoundingClientRect();
    showSunToast({ x: center.x, y: center.y + 32 }, scene, false);
    sunCharacter.removeAttribute("data-pokes");
    journey.cancelSunVolley(journeyState);
    return;
  }

  sunVolley = { pointer, shots: [], fired: 0, nextShot: 0, aim: null };
  sunCharacter.classList.add("is-angry");
  sunVolley.frame = window.requestAnimationFrame(tickSunVolley);
};

const moonFairyCount = 13;
const moonFairyWanderMs = 2000;
const moonFairyPursuitMs = 12000;
const moonFairyCompanionMs = 4800;

const getMoonScenePoint = (point) => {
  const scene = moonFairySceneBounds || parallaxScene.getBoundingClientRect();
  return { x: point.x - scene.left, y: point.y - scene.top };
};

const setMoonFireflyPosition = (point) => {
  if (!moonFirefly) return;
  moonFirefly.style.left = `${point.x}px`;
  moonFirefly.style.top = `${point.y}px`;
};

const getMoonCenterInScene = () => getMoonScenePoint(sunCenter());

const getForestCanopyLayers = () =>
  [
    {
      element: forestBack,
      canopy: 0.5,
      positions: [0.14, 0.46, 0.78],
      snag: 0.46,
      radiusScale: 0.018,
    },
    {
      element: forestMid,
      canopy: 0.32,
      positions: [0.08, 0.34, 0.62, 0.88],
      snag: 0.62,
      radiusScale: 0.022,
    },
    {
      element: forestFront,
      canopy: 0.1,
      positions: [0.18, 0.5, 0.74, 0.94],
      snag: 0.78,
      radiusScale: 0.026,
    },
  ]
    .map((layer) => ({ ...layer, bounds: layer.element?.getBoundingClientRect() }))
    .filter(({ bounds }) => bounds?.width > 0 && bounds.height > 0);

const getVisibleMountainSky = () => {
  const scene = parallaxScene.getBoundingClientRect();
  const forest = forestLine?.getBoundingClientRect();
  const canopyLayers = getForestCanopyLayers();
  const canopyEdge = canopyLayers.length
    ? Math.min(...canopyLayers.map(({ bounds, canopy }) => bounds.top + bounds.height * canopy))
    : forest
      ? forest.top + forest.height * 0.18
      : scene.top + scene.height * 0.82;
  const skyBottom = Math.min(scene.bottom, canopyEdge);
  const visibleTop = Math.max(0, scene.top);
  const visibleBottom = Math.min(window.innerHeight, skyBottom);

  return {
    scene,
    skyBottom,
    hasSky: visibleBottom > visibleTop,
  };
};

const cancelMoonFairiesOutsideSky = () => {
  if (journeyState.fairies.mode === "idle") return;
  const visibleSky = getVisibleMountainSky();
  moonFairySceneBounds = visibleSky.scene;
  if (!visibleSky.hasSky) cancelMoonFairies();
};

const createMoonFairies = () => {
  if (!moonFairyField) return;
  moonFairySceneBounds = parallaxScene.getBoundingClientRect();
  const moon = getMoonCenterInScene();
  const elements = Array.from({ length: moonFairyCount }, () => {
    const element = document.createElement("span");
    const trail = document.createElement("span");
    element.className = "moon-fairy";
    trail.className = "moon-fairy-trail";
    element.append(trail);
    return element;
  });
  moonFairyField.replaceChildren(...elements);
  moonFairies = elements.map((element, index) => {
    const angle = (Math.PI * 2 * index) / moonFairyCount;
    const radius = 42 + (index % 4) * 14;
    return {
      element,
      x: moon.x + Math.cos(angle) * radius,
      y: moon.y + Math.sin(angle) * radius * 0.68,
      vx: 0,
      vy: 0,
      phase: angle,
      speed: 0.72 + (index % 5) * 0.11,
      radius,
    };
  });
  moonFairies.forEach((fairy, index) => {
    fairy.element.style.setProperty("--fairy-hue", `${168 + (index % 5) * 24}`);
  });
};

const clearMoonAurora = () => {
  if (moonAuroraTimer !== null) window.clearTimeout(moonAuroraTimer);
  moonAuroraTimer = null;
  if (!moonAurora) return;
  moonAurora.hidden = true;
  moonAurora.classList.remove("is-visible");
};

const showMoonAurora = () => {
  if (!moonAurora) return;
  clearMoonAurora();
  moonAurora.hidden = false;
  moonAurora.classList.add("is-visible");
  moonAuroraTimer = window.setTimeout(clearMoonAurora, 3600);
};

const clearMoonFairyTimers = () => {
  if (moonFairyFrame !== null) window.cancelAnimationFrame(moonFairyFrame);
  if (moonFairyTimer !== null) window.clearTimeout(moonFairyTimer);
  moonFairyFrame = null;
  moonFairyTimer = null;
};

const cancelMoonFairies = ({ announce = false } = {}) => {
  const hadFairies = journeyState.fairies.mode !== "idle";
  clearMoonFairyTimers();
  clearMoonAurora();
  journey.resetFairies(journeyState);
  moonFairyLastTime = null;
  moonFairyPointer = null;
  moonFairies = [];
  moonFairySceneBounds = null;
  moonFairyField?.replaceChildren();
  if (moonFairyField) {
    moonFairyField.hidden = true;
    moonFairyField.classList.remove("is-static", "is-companions", "is-aurora-departure");
  }
  if (moonFirefly) moonFirefly.hidden = true;
  parallaxScene.classList.remove("is-firefly-cursor");
  sunCharacter?.classList.remove("is-moon-awakened", "is-moon-angry");
  sunCharacter?.removeAttribute("data-moon-pokes");
  if (announce && hadFairies) announceSun("The moon fairies drift home. Poke the moon to replay.");
};

const renderStaticMoonFairies = () => {
  if (!moonFairyField || !moonFirefly) return;
  createMoonFairies();
  const moon = getMoonCenterInScene();
  moonFairyField.hidden = false;
  moonFairyField.classList.add("is-static");
  moonFairies.forEach((fairy, index) => {
    const angle = fairy.phase + Math.PI * 0.18;
    const radius = 48 + (index % 4) * 16;
    fairy.x = moon.x + Math.cos(angle) * radius;
    fairy.y = moon.y + 34 + Math.sin(angle) * radius * 0.5;
    fairy.element.style.transform = `translate3d(${fairy.x}px, ${fairy.y}px, 0)`;
  });
  setMoonFireflyPosition({ x: moon.x, y: moon.y + 42 });
  moonFirefly.hidden = false;
  announceSun("The moon fairies gather around a tiny firefly.");
  moonFairyTimer = window.setTimeout(() => cancelMoonFairies({ announce: true }), 4200);
};

const completeMoonFairyAvoidance = () => {
  clearMoonFairyTimers();
  journey.resetFairies(journeyState);
  moonFairyLastTime = null;
  moonFairyPointer = null;
  if (moonFirefly) moonFirefly.hidden = true;
  parallaxScene.classList.remove("is-firefly-cursor");
  sunCharacter?.classList.remove("is-moon-awakened", "is-moon-angry");
  sunCharacter?.removeAttribute("data-moon-pokes");
  if (moonFairyField) {
    moonFairyField.classList.remove("is-static", "is-companions");
    moonFairyField.classList.add("is-aurora-departure");
  }
  showMoonAurora();
  announceSun("You slipped away. The moon fairies paint an aurora before drifting home.");
  moonFairyTimer = window.setTimeout(() => {
    moonFairyTimer = null;
    moonFairies = [];
    moonFairySceneBounds = null;
    moonFairyField?.replaceChildren();
    if (moonFairyField) {
      moonFairyField.hidden = true;
      moonFairyField.classList.remove("is-aurora-departure");
    }
  }, 900);
};

const captureMoonFairies = (point, now) => {
  if (!journey.captureFairies(journeyState)) return;
  moonFairyStartedAt = now;
  moonFairyField?.classList.add("is-companions");
  if (moonFirefly) moonFirefly.hidden = false;
  parallaxScene.classList.add("is-firefly-cursor");
  sunCharacter?.classList.remove("is-moon-angry");
  setMoonFireflyPosition(point);
  announceSun("The cursor is a firefly. The moon fairies are following.");
};

const tickMoonFairies = (now) => {
  moonFairyFrame = null;
  const mode = journeyState.fairies.mode;
  if ((mode !== "pursuit" && mode !== "companions") || !isNightMode() || document.hidden) {
    cancelMoonFairies();
    return;
  }

  const visibleSky = getVisibleMountainSky();
  if (!visibleSky.hasSky) {
    cancelMoonFairies();
    return;
  }
  moonFairySceneBounds = visibleSky.scene;

  const elapsed = now - moonFairyStartedAt;
  if (mode === "pursuit" && elapsed >= moonFairyPursuitMs) {
    completeMoonFairyAvoidance();
    return;
  }
  if (mode === "companions" && elapsed >= moonFairyCompanionMs) {
    cancelMoonFairies({ announce: true });
    return;
  }

  const delta = moonFairyLastTime === null ? 0 : Math.min((now - moonFairyLastTime) / 1000, 0.05);
  moonFairyLastTime = now;
  const scenePoint = moonFairyPointer ? getMoonScenePoint(moonFairyPointer) : null;
  const moon = getMoonCenterInScene();
  const skyBottom = Math.min(
    moonFairySceneBounds.height - 16,
    visibleSky.skyBottom - moonFairySceneBounds.top
  );
  if (skyBottom <= 72) {
    cancelMoonFairies();
    return;
  }
  let captured = false;
  const chaseElapsed = Math.max(0, elapsed - moonFairyWanderMs);
  const chaseProgress = Math.min(chaseElapsed / (moonFairyPursuitMs - moonFairyWanderMs), 1);
  const trailProgress = Math.min(Math.max((elapsed - 900) / (moonFairyPursuitMs - 2800), 0), 1);
  const trailEase = trailProgress * trailProgress * (3 - 2 * trailProgress);
  const homeProgress = Math.min(chaseElapsed / 1000, 1);
  const homeEase = homeProgress * homeProgress * (3 - 2 * homeProgress);

  if (mode === "companions" && scenePoint) setMoonFireflyPosition(scenePoint);

  moonFairies.forEach((fairy, index) => {
    const wanderAngle = fairy.phase + (now / 1000) * fairy.speed;
    const wander = {
      x: moon.x + Math.cos(wanderAngle * 0.82) * fairy.radius * 1.45,
      y: moon.y + 38 + Math.sin(wanderAngle * 1.17) * fairy.radius * 0.78,
    };
    let target = wander;

    if (scenePoint && mode === "pursuit" && chaseElapsed > 0) {
      const approachAngle = fairy.phase + now / 720;
      const approachRadius = 3 + (index % 4) * 2;
      const approach = {
        x: scenePoint.x + Math.cos(approachAngle) * approachRadius,
        y: scenePoint.y + Math.sin(approachAngle) * approachRadius * 0.72,
      };
      target = {
        x: lerp(wander.x, approach.x, homeEase),
        y: lerp(wander.y, approach.y, homeEase),
      };
    } else if (scenePoint && mode === "companions") {
      const orbit = fairy.phase + now / 1150;
      target = {
        x: scenePoint.x + Math.cos(orbit) * (18 + (index % 5) * 5),
        y: scenePoint.y + Math.sin(orbit) * (12 + (index % 4) * 4),
      };
    }

    const pull =
      mode === "companions"
        ? 5.2
        : chaseElapsed > 0
          ? 20 + chaseProgress * 79 + (index % 3) * 1.5
          : 1.45;
    fairy.vx += (target.x - fairy.x) * delta * pull;
    fairy.vy += (target.y - fairy.y) * delta * pull;
    const damping = Math.pow(0.86, delta * 60);
    fairy.vx *= damping;
    fairy.vy *= damping;
    const speed = Math.hypot(fairy.vx, fairy.vy);
    const maxSpeed =
      mode === "companions"
        ? 105
        : chaseElapsed > 0
          ? 174 + (index % 4) * 7 + chaseProgress * 251
          : 54 + (index % 4) * 5;
    if (speed > maxSpeed) {
      fairy.vx = (fairy.vx / speed) * maxSpeed;
      fairy.vy = (fairy.vy / speed) * maxSpeed;
    }
    fairy.x = Math.min(Math.max(fairy.x + fairy.vx * delta, 10), moonFairySceneBounds.width - 10);
    fairy.y = Math.min(Math.max(fairy.y + fairy.vy * delta, 64), skyBottom - 8);
    const angle = Math.atan2(fairy.vy, fairy.vx);
    fairy.element.style.setProperty(
      "--trail-opacity",
      mode === "companions" ? "0.36" : (0.12 + trailEase * 0.58).toFixed(3)
    );
    fairy.element.style.transform = `translate3d(${fairy.x}px, ${fairy.y}px, 0) rotate(${angle}rad)`;

    if (
      mode === "pursuit" &&
      scenePoint &&
      elapsed >= moonFairyWanderMs &&
      Math.hypot(fairy.x - scenePoint.x, fairy.y - scenePoint.y) < 14
    ) {
      captured = true;
    }
  });

  if (captured && scenePoint) captureMoonFairies(scenePoint, now);
  moonFairyFrame = window.requestAnimationFrame(tickMoonFairies);
};

const launchMoonFairies = (pointer, staticPayoff) => {
  if (!moonFairyField) return;
  clearMoonFairyTimers();
  clearMoonAurora();
  moonFairyField.classList.remove("is-aurora-departure");
  if (staticPayoff) {
    renderStaticMoonFairies();
    return;
  }

  createMoonFairies();
  moonFairyPointer = pointer;
  moonFairyField.hidden = false;
  moonFairyField.classList.remove("is-static", "is-companions");
  moonFairyStartedAt = performance.now();
  moonFairyLastTime = null;
  moonFairyFrame = window.requestAnimationFrame(tickMoonFairies);
  announceSun("Tiny moon fairies wake and wander toward you.");
};

const pokeMoon = (pointer) => {
  if (!isNightMode() || progressionState.skierState === skierStates.running) return;
  const staticPayoff = !pointer || reduceMotion.matches;
  const result = journey.pokeMoon(journeyState, { staticPayoff });
  if (!result.accepted) return;

  sunCharacter.classList.add("is-moon-awakened");
  sunCharacter.dataset.moonPokes = result.pokes;
  updateSunPupils();
  if (result.action === "poke") return;

  sunCharacter.classList.add("is-moon-angry");
  launchMoonFairies(pointer, staticPayoff);
};

const handleSunSceneClick = (event) => {
  const pointer = pointerPosition(event);
  if (!pointInBounds(pointer, sunCharacter.getBoundingClientRect())) return;
  if (
    !sunCharacter.contains(event.target) &&
    event.target.closest("a, button, input, [role='button']")
  ) {
    return;
  }

  const isMouse =
    event.pointerType === "mouse" ||
    (!event.pointerType && event.detail > 0 && window.matchMedia("(any-hover: hover)").matches);
  if (isNightMode()) pokeMoon(isMouse ? pointer : null);
  else pokeSun(isMouse ? pointer : null);
};

const handleSunKeydown = (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  if (event.repeat) return;
  if (isNightMode()) pokeMoon(null);
  else pokeSun(null);
};

const trackSunPointer = (event) => {
  if (event.pointerType !== "mouse") return;
  const pointer = pointerPosition(event);
  if (
    journeyState.fairies.mode !== "idle" &&
    event.target.closest("a, button, input, [role='button']") &&
    !sunCharacter.contains(event.target)
  ) {
    cancelMoonFairies({ announce: true });
    return;
  }
  if (journeyState.fairies.mode === "pursuit" || journeyState.fairies.mode === "companions") {
    moonFairyPointer = pointer;
  }
  if (sunVolley) sunVolley.pointer = pointer;
  if (parallaxScene.classList.contains("is-sun-toasted")) {
    placeSunEffect(sunToast, pointer, parallaxScene.getBoundingClientRect());
    sunToast.hidden = false;
  }
};

const updateMousePosition = (event) => {
  latestMousePosition = {
    x: event.clientX,
    y: event.clientY,
  };

  updateSunPupils();
};

// MOUNTAIN DATA

const skierRoutes = {
  easyMountainRoute: {
    crashChance: 0.12,
    path: [
      { x: 42, y: 24 },
      { x: 52, y: 37 },
      { x: 44, y: 43 },
      { x: 56, y: 48 },
      { x: 69, y: 55 },
      { x: 76, y: 65 },
    ],
    jump: { start: 0.52, end: 0.68, height: 30 },
  },
  intermediateMountainRoute: {
    crashChance: defaultCrashChance,
    path: [
      { x: 45, y: 24 },
      { x: 39, y: 34 },
      { x: 45, y: 44 },
      { x: 57, y: 49 },
      { x: 65, y: 42 },
      { x: 73, y: 56 },
      { x: 79, y: 65 },
    ],
    // Visual-only jump: path progress continues while the skier briefly pops above it.
    jump: { start: 0.42, end: 0.68, height: 170 },
  },
};

const cabinUnlocks = [
  {
    level: 1,
    name: "Campfire",
    className: "cabin-unlock-campfire",
    cabin: { x: 41, y: 25 },
    supply: { x: 80, y: 65 },
    svg: `
      <svg viewBox="0 0 40 36" aria-hidden="true">
        <path d="M8 30 L32 30" stroke="#3f2414" stroke-width="4" stroke-linecap="round" />
        <path d="M13 31 L28 23" stroke="#5b351c" stroke-width="4" stroke-linecap="round" />
        <path d="M27 31 L12 23" stroke="#5b351c" stroke-width="4" stroke-linecap="round" />
        <path d="M20 7 C14 15 17 20 20 24 C24 19 27 15 20 7 Z" fill="#e94b24" />
        <path d="M21 14 C18 18 19 22 21 25 C24 21 25 18 21 14 Z" fill="#ffd36f" />
      </svg>
    `,
  },
  {
    level: 2,
    name: "Clothesline",
    className: "cabin-unlock-clothesline",
    cabin: { x: 43, y: 23 },
    supply: { x: 80, y: 60 },
    svg: `
      <svg viewBox="0 0 80 40" aria-hidden="true">
        <path d="M8 8 V36 M72 8 V36" stroke="#4b2c16" stroke-width="4" stroke-linecap="round" />
        <path d="M10 12 C28 18 52 18 70 12" stroke="#2b1a10" stroke-width="2" fill="none" />
        <path d="M24 15 H38 V30 H24 Z" fill="#d94935" />
        <path d="M44 16 H57 V29 H44 Z" fill="#f1d58a" />
      </svg>
    `,
  },
  {
    level: 3,
    name: "Fish Drying Rack",
    className: "cabin-unlock-fish-rack",
    cabin: { x: 41, y: 24 },
    supply: { x: 80, y: 64 },
    svg: `
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M10 40 L24 8 L38 40 M15 22 H33" stroke="#4b2c16" stroke-width="4" fill="none" stroke-linecap="round" />
        <path d="M18 25 C23 20 30 21 34 25 C30 29 23 30 18 25 Z" fill="#9aa6a1" />
        <path d="M16 25 L11 21 L11 29 Z" fill="#78847f" />
      </svg>
    `,
  },
  {
    level: 4,
    name: "Wood Pile",
    className: "cabin-unlock-wood-pile",
    cabin: { x: 48, y: 26 },
    supply: { x: 81, y: 62 },
    svg: `
      <svg viewBox="0 0 56 28" aria-hidden="true">
        <path d="M8 20 H34 M16 13 H46 M25 21 H50" stroke="#6f3f20" stroke-width="8" stroke-linecap="round" />
        <circle cx="8" cy="20" r="4" fill="#c89554" />
        <circle cx="16" cy="13" r="4" fill="#c89554" />
        <circle cx="25" cy="21" r="4" fill="#c89554" />
      </svg>
    `,
  },
  {
    level: 5,
    name: "Hot Spring",
    className: "cabin-unlock-hot-spring",
    cabin: { x: 41, y: 28 },
    supply: { x: 79, y: 60 },
    svg: `
      <svg viewBox="0 0 64 44" aria-hidden="true">
        <ellipse cx="32" cy="28" rx="24" ry="10" fill="#6fb6bd" />
        <ellipse cx="32" cy="27" rx="18" ry="6" fill="#b9edf0" />
        <path d="M23 15 C18 10 28 8 23 3 M34 15 C29 10 39 8 34 3 M45 15 C40 10 50 8 45 3" stroke="#dbe7df" stroke-width="3" fill="none" stroke-linecap="round" />
      </svg>
    `,
  },
  {
    level: 6,
    name: "Sauna",
    className: "cabin-unlock-sauna",
    cabin: { x: 44, y: 21 },
    supply: { x: 79.5, y: 60 },
    svg: `
      <svg viewBox="0 0 60 54" aria-hidden="true">
        <path d="M10 24 L30 8 L50 24 V46 H10 Z" fill="#7a4828" />
        <path d="M10 24 L30 8 L50 24" fill="none" stroke="#3f2414" stroke-width="5" stroke-linejoin="round" />
        <path d="M25 32 H36 V46 H25 Z" fill="#2b1a10" />
      </svg>
    `,
  },
  {
    level: 7,
    name: "Guest Cabin",
    className: "cabin-unlock-guest-cabin",
    cabin: { x: 61.5, y: 28 },
    supply: { x: 79.5, y: 60 },
    svg: `
      <svg viewBox="0 0 70 56" aria-hidden="true">
        <path d="M8 25 L35 7 L62 25 Z" fill="#3f2414" />
        <path d="M16 24 H54 V48 H16 Z" fill="#6f3f20" />
        <path d="M31 34 H40 V48 H31 Z" fill="#2b1a10" />
        <path d="M20 31 H29 V39 H20 Z M43 31 H52 V39 H43 Z" fill="#ffd36f" />
      </svg>
    `,
  },
];

const maxCabinLevel = Math.max(...cabinUnlocks.map((unlock) => unlock.level));

// MOUNTAIN RENDERING

const pathMarkerDedupeDistance = 2;

const getPointDistance = (firstPoint, secondPoint) => {
  const xDistance = firstPoint.x - secondPoint.x;
  const yDistance = firstPoint.y - secondPoint.y;

  return Math.sqrt(xDistance * xDistance + yDistance * yDistance);
};

const renderPathMarkers = () => {
  if (!pathMarkersLayer) return;

  pathMarkersLayer.textContent = "";

  const markerNodes = [];

  Object.entries(skierRoutes).forEach(([routeId, route]) => {
    route.path.forEach((node, index) => {
      if (index === 0) return;

      const existingMarker = markerNodes.find((markerNode) => {
        // Only dedupe across different routes; same-route points stay explicit.
        return (
          !markerNode.routeIds.includes(routeId) &&
          getPointDistance(markerNode, node) < pathMarkerDedupeDistance
        );
      });

      if (existingMarker) {
        existingMarker.routeIds.push(routeId);
        existingMarker.element.dataset.routeIds = existingMarker.routeIds.join(" ");
        return;
      }

      const marker = document.createElement("span");
      marker.className = "path-marker";
      marker.dataset.routeIds = routeId;
      marker.innerHTML = `<span class="path-marker-cap"></span>`;
      marker.style.left = `${node.x}%`;
      marker.style.top = `${node.y}%`;

      markerNodes.push({
        ...node,
        routeIds: [routeId],
        element: marker,
      });

      pathMarkersLayer.append(marker);
    });
  });
};

const setActivePathMarkers = (routeId) => {
  if (!pathMarkersLayer) return;

  pathMarkersLayer.querySelectorAll(".path-marker").forEach((marker) => {
    const routeIds = marker.dataset.routeIds?.split(" ") || [];

    // Shared deduped markers light up for either route they belong to.
    marker.classList.toggle("is-active-route", routeIds.includes(routeId));
  });
};

const renderCabinUnlocks = () => {
  if (!cabinUnlocksLayer) return;

  cabinUnlocksLayer.textContent = "";

  cabinUnlocks.forEach((unlock) => {
    const isUnlocked = unlock.level <= progressionState.cabinLevel;
    const slot = isUnlocked ? unlock.cabin : unlock.supply;

    const item = document.createElement("span");
    item.className = `cabin-unlock ${unlock.className}`;
    item.classList.toggle("is-supply", !isUnlocked);
    item.style.left = `${slot.x}%`;
    item.style.top = `${slot.y}%`;
    item.innerHTML = unlock.svg.trim();

    cabinUnlocksLayer.append(item);
  });
};

const setCabinLevel = (nextLevel) => {
  progressionState.cabinLevel = Math.max(0, nextLevel);
  renderCabinUnlocks();
};

const completeCabinProgression = () => {
  setSkierState(skierStates.complete);

  if (finalSkierRest) {
    const campfireUnlock = cabinUnlocks.find((unlock) => unlock.level === 1);

    if (campfireUnlock) {
      finalSkierRest.style.left = `${campfireUnlock.cabin.x + 1.2}%`;
      finalSkierRest.style.top = `${campfireUnlock.cabin.y}%`;
    }

    finalSkierRest.classList.add("is-visible");
  }
};

const startSkiWind = (phrase) => {
  if (!skiWindLayer || !skiWindToggle || !window.SandboxWind || !parallaxScene) return;

  const mountainImage = document.querySelector(".mountain-img");
  const topCloud = document.querySelector(".top-cloud");
  const bottomCloud = document.querySelector(".bottom-cloud");
  const mountainArtworkWidth = 598;
  const mountainArtworkHeight = 357;
  const ridge = [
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
  let paused = false;
  let frame = null;
  let lastTime = null;
  let restartTimer = null;
  let simulation = null;
  let glyphs = [];
  let metrics = null;
  let metricsDirty = true;
  let glyphMetricsDirty = true;
  let sceneVisible = true;

  const toLayerCircle = (element, layerBounds, scale = 0.4, snag = 0.32) => {
    if (!element) return null;
    const bounds = element.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return null;
    return {
      type: "circle",
      x: bounds.left - layerBounds.left + bounds.width / 2,
      y: bounds.top - layerBounds.top + bounds.height / 2,
      radius: Math.min(bounds.width, bounds.height) * scale,
      snag,
      curl: 28,
    };
  };

  const addCloudObstacles = (obstacles, element, layerBounds) => {
    if (!element) return;
    const bounds = element.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;
    [0.28, 0.5, 0.72].forEach((progress, index) => {
      obstacles.push({
        type: "circle",
        x: bounds.left - layerBounds.left + bounds.width * progress,
        y: bounds.top - layerBounds.top + bounds.height * (index === 1 ? 0.46 : 0.58),
        radius: Math.min(bounds.height * 0.35, bounds.width * 0.16),
        snag: 0.18,
        curl: 20,
      });
    });
  };

  const measure = () => {
    const sceneBounds = parallaxScene.getBoundingClientRect();
    const sceneWidth = Math.max(1, parallaxScene.clientWidth || sceneBounds.width);
    const sceneHeight = Math.max(1, parallaxScene.clientHeight || sceneBounds.height);
    const layerBounds = {
      left: sceneBounds.left,
      top: sceneBounds.top,
      width: sceneWidth,
      height: sceneHeight,
    };
    const forestBounds = forestLine?.getBoundingClientRect();
    const forestCanopies = getForestCanopyLayers();
    const visibleTop = Math.max(0, -sceneBounds.top);
    const visibleBottom = Math.min(sceneHeight, visibleTop + window.innerHeight);
    const skyEnd = forestCanopies.length
      ? Math.min(
          ...forestCanopies.map(
            ({ bounds, canopy }) => bounds.top - layerBounds.top + bounds.height * canopy
          )
        )
      : forestBounds
        ? forestBounds.top - layerBounds.top + forestBounds.height * 0.18
        : sceneHeight * 0.82;
    const openSkyBottom = Math.max(96, Math.min(skyEnd - 18, visibleBottom - 18));
    const baseline = Math.max(
      78,
      Math.min(openSkyBottom - 18, visibleTop + window.innerHeight * 0.36)
    );
    const obstacles = [];
    const mountainBounds = mountainImage?.getBoundingClientRect();

    if (mountainBounds?.width && mountainBounds.height) {
      const points = ridge.map(([sourceX, sourceY]) => ({
        x:
          mountainBounds.left -
          layerBounds.left +
          mountainBounds.width * (sourceX / mountainArtworkWidth),
        y:
          mountainBounds.top -
          layerBounds.top +
          mountainBounds.height * (sourceY / mountainArtworkHeight),
      }));
      for (let index = 1; index < points.length; index += 1) {
        obstacles.push({
          type: "segment",
          x1: points[index - 1].x,
          y1: points[index - 1].y,
          x2: points[index].x,
          y2: points[index].y,
          oneSided: "above",
          clearance: 1,
          snag: index >= ridge.length - 4 ? 0.7 : 0.42,
          curl: index >= ridge.length - 4 ? 36 : 24,
        });
      }
    }

    const sunObstacle = toLayerCircle(sunCharacter, layerBounds, 0.4, 0.36);
    if (sunObstacle) obstacles.push(sunObstacle);
    addCloudObstacles(obstacles, topCloud, layerBounds);
    addCloudObstacles(obstacles, bottomCloud, layerBounds);

    if (forestCanopies.length) {
      forestCanopies.forEach(({ bounds, canopy, positions, snag, radiusScale }, layerIndex) => {
        positions.forEach((progress, index) => {
          obstacles.push({
            type: "circle",
            x: bounds.left - layerBounds.left + bounds.width * progress,
            y:
              bounds.top -
              layerBounds.top +
              bounds.height * (canopy + 0.025 + ((index + layerIndex) % 3) * 0.035),
            radius: Math.max(14, Math.min(44, bounds.width * radiusScale)),
            snag,
            curl: 30 + layerIndex * 3,
          });
        });
      });
    } else if (forestBounds?.width && forestBounds.height) {
      [0.08, 0.2, 0.34, 0.48, 0.62, 0.76, 0.9].forEach((progress, index) => {
        obstacles.push({
          type: "circle",
          x: forestBounds.left - layerBounds.left + forestBounds.width * progress,
          y:
            forestBounds.top -
            layerBounds.top +
            forestBounds.height * (0.16 + ((index * 7) % 4) * 0.055),
          radius: Math.max(16, Math.min(46, forestBounds.width * 0.028)),
          snag: 0.82,
          curl: 34,
        });
      });
    }

    metrics = {
      width: sceneWidth,
      height: sceneHeight,
      baseline,
      obstacles,
      bounds: {
        top: Math.max(58, visibleTop + 10),
        right: sceneWidth,
        bottom: openSkyBottom,
        left: 0,
      },
      hasSky:
        sceneBounds.bottom > 72 &&
        sceneBounds.top < window.innerHeight &&
        openSkyBottom > visibleTop + 72,
      exitProgress: Math.min(
        Math.max((visibleTop - skyEnd * 0.58) / Math.max(1, skyEnd * 0.3), 0),
        1
      ),
    };
    metricsDirty = false;

    if (!simulation) return;
    if (simulation.width !== metrics.width || simulation.height !== metrics.height) {
      window.SandboxWind.resizeWindSimulation(simulation, metrics);
    }
  };

  const readGlyphMetrics = () =>
    glyphs.map((element) => ({
      width: element.offsetWidth,
      height: element.offsetHeight,
    }));

  const measureGlyphMetrics = () => {
    if (!simulation || !glyphMetricsDirty) return;
    const glyphMetrics = readGlyphMetrics();
    if (glyphMetrics.some(({ width, height }) => width <= 0 || height <= 0)) return;
    window.SandboxWind.resizeWindGlyphs(
      simulation,
      glyphMetrics.map(({ width }) => width),
      glyphMetrics.map(({ height }) => height)
    );
    glyphMetricsDirty = false;
  };

  const draw = () => {
    if (!simulation || !metrics) return;
    simulation.glyphs.forEach((glyph, index) => {
      const nextGlyph = simulation.glyphs[index + 1];
      const previousGlyph = simulation.glyphs[index - 1];
      const angle = nextGlyph
        ? Math.atan2(nextGlyph.y - glyph.y, nextGlyph.x - glyph.x)
        : previousGlyph
          ? Math.atan2(glyph.y - previousGlyph.y, glyph.x - previousGlyph.x)
          : 0;
      const fadeDelay = index / Math.max(1, simulation.glyphs.length - 1);
      const opacity = Math.min(
        1,
        Math.max(0, 1 - metrics.exitProgress * (1.18 - fadeDelay * 0.18))
      );
      glyphs[index].style.opacity = opacity.toFixed(3);
      glyphs[index].style.transform =
        `translate3d(${glyph.x - glyph.width / 2}px, ${glyph.y - glyph.height / 2}px, 0) ` +
        `rotate(${angle}rad)`;
    });
  };

  const advance = (now) => {
    if (parallaxTicking) consumePendingParallax?.();
    frame = null;
    if (metricsDirty || !metrics) measure();
    const moving =
      !paused && !reduceMotion.matches && !document.hidden && sceneVisible && metrics?.hasSky;
    skiWindLayer.hidden = !moving;
    if (!moving) {
      lastTime = null;
      return;
    }
    measureGlyphMetrics();

    const elapsed = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, 0.06);
    lastTime = now;
    const drift =
      Math.min(210, Math.max(105, metrics.width * 0.14)) * (1 - metrics.exitProgress * 0.34);
    window.SandboxWind.stepWindSimulation(simulation, {
      elapsed,
      baseline: metrics.baseline + metrics.exitProgress * 18,
      drift,
      obstacles: metrics.obstacles,
      bounds: metrics.bounds,
    });
    draw();

    if (simulation.completed && restartTimer === null) {
      restartTimer = window.setTimeout(() => {
        restartTimer = null;
        window.SandboxWind.resetWindSimulation(simulation, metrics.baseline);
      }, 1100);
    }
    frame = window.requestAnimationFrame(advance);
  };

  const stop = () => {
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
    if (restartTimer !== null) window.clearTimeout(restartTimer);
    restartTimer = null;
    lastTime = null;
  };

  const ensureRunning = () => {
    if (frame !== null || paused || reduceMotion.matches || document.hidden || !sceneVisible)
      return;
    frame = window.requestAnimationFrame(advance);
  };

  const start = () => {
    const letters = Array.from(phrase, (letter, index) => {
      const element = document.createElement("span");
      element.textContent = letter;
      element.dataset.glyph = index;
      return element;
    });
    skiWindLayer.hidden = false;
    skiWindLayer.replaceChildren(...letters);
    glyphs = letters;
    measure();
    const glyphMetrics = readGlyphMetrics();
    simulation = window.SandboxWind.createWindSimulation({
      glyphWidths: glyphMetrics.map(({ width }) => width),
      glyphHeights: glyphMetrics.map(({ height }) => height),
      width: metrics.width,
      height: metrics.height,
      baseline: metrics.baseline,
    });
    glyphMetricsDirty = false;
    draw();
  };

  const sync = () => {
    const moving = !paused && !reduceMotion.matches;
    skiWindToggle.hidden = reduceMotion.matches;
    skiWindToggle.textContent = moving ? "Pause wind" : "Resume wind";
    skiWindToggle.setAttribute("aria-pressed", String(moving));
    if (moving) {
      metricsDirty = true;
      ensureRunning();
    } else {
      skiWindLayer.hidden = true;
      stop();
    }
  };

  skiWindToggle.addEventListener("click", () => {
    paused = !paused;
    sync();
  });
  reduceMotion.addEventListener("change", sync);
  refreshSkiWindGeometry = ({ glyphsChanged = false } = {}) => {
    metricsDirty = true;
    if (glyphsChanged) glyphMetricsDirty = true;
    ensureRunning();
  };
  window.addEventListener(
    "scroll",
    () => {
      ensureRunning();
    },
    { passive: true }
  );
  window.addEventListener("resize", () => {
    metricsDirty = true;
    glyphMetricsDirty = true;
    ensureRunning();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      skiWindLayer.hidden = true;
      stop();
    } else {
      metricsDirty = true;
      ensureRunning();
    }
  });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      sceneVisible = entry.isIntersecting;
      metricsDirty = true;
      if (sceneVisible) ensureRunning();
      else stop();
    });
    observer.observe(parallaxScene);
  }

  start();
  sync();
};

// SKIER RUN STATE

// Stop any in-progress skier animation before starting, resetting, crashing, or finishing a run.
const cancelSkierAnimation = () => {
  if (!skierRun.animationFrameId) return;

  window.cancelAnimationFrame(skierRun.animationFrameId);
  skierRun.animationFrameId = null;
};

const cancelLiftReturn = () => {
  if (liftReturn.timeoutId) {
    window.clearTimeout(liftReturn.timeoutId);
    liftReturn.timeoutId = null;
  }

  if (liftReturn.animationFrameId) {
    window.cancelAnimationFrame(liftReturn.animationFrameId);
    liftReturn.animationFrameId = null;
  }

  if (liftCar) {
    liftCar.classList.remove("is-visible");
  }
};

const updateLiftReturn = (frameTime = performance.now()) => {
  if (!liftCar) return;

  const elapsed = frameTime - liftReturn.startedAt;
  const progress = Math.min(elapsed / liftReturnDuration, 1);

  updateLiftCarPosition(progress);

  if (progress >= 1) {
    liftReturn.animationFrameId = null;
    liftCar.classList.remove("is-visible");
    stageSkierAtRouteStart();
    return;
  }

  liftReturn.animationFrameId = window.requestAnimationFrame(updateLiftReturn);
};

const hideSkierForLift = () => {
  if (!skier) return;

  skier.classList.add("is-hidden");
  skier.setAttribute("aria-hidden", "true");
};

// Crash recovery cue stays on only during the short wait before the lift picks up the skier.
const setRecoveryCueVisible = (isVisible) => {
  if (!suppliesCabin) return;

  suppliesCabin.classList.toggle("is-recovery-needed", isVisible);
};

const scheduleLiftReturn = () => {
  if (!liftCar || !liftCableSegments.length) return;

  cancelLiftReturn();

  liftReturn.timeoutId = window.setTimeout(() => {
    liftReturn.timeoutId = null;
    liftReturn.startedAt = performance.now();

    updateLiftCarPosition(0);
    setRecoveryCueVisible(false);
    hideSkierForLift();
    liftCar.classList.add("is-visible");
    updateLiftReturn(liftReturn.startedAt);
  }, liftReturnDelay);
};

const skiReturnIsAvailable = () =>
  progressionState.skierState === skierStates.finished ||
  progressionState.skierState === skierStates.crashed;

const getSkiPrompt = () => {
  const { cabinState, skierState } = progressionState;
  if (skierState === skierStates.ready) return "Pick a trail sign.";
  if (skierState === skierStates.running) {
    const trail = skierRun.routeId === "intermediateMountainRoute" ? "intermediate" : "easy";
    return "On the " + trail + " trail.";
  }
  if (skiReturnIsAvailable()) {
    const result = skierState === skierStates.crashed ? "Wipeout!" : "Clean run!";
    return result + " The lift will bring you back.";
  }
  if (skierState === skierStates.complete) return "Every cabin upgrade is unlocked.";
  if (cabinState === "smoking") return "The chimney’s smoking. Light the cabin.";
  if (cabinState === "lit") return "Lights on. Use the cabin to ready the skier.";
  return "Wake the cabin to ski.";
};

const renderSkiState = () => {
  const canReturn = skiReturnIsAvailable();
  if (liftTopTerminal) liftTopTerminal.disabled = !canReturn;
  if (liftBottomTerminal) liftBottomTerminal.disabled = !canReturn;
  if (!skiStatus) return;

  const status = getSkiPrompt();
  if (skiStatus.textContent !== status) skiStatus.textContent = status;
};

// Keep every route marker tied to the same skier state.
const setRouteMarkersEnabled = (isEnabled) => {
  routeMarkers.forEach((routeMarker) => {
    routeMarker.disabled = !isEnabled;
  });
};

const setSkierState = (nextState) => {
  if (!skier) return;

  if (nextState === skierStates.running) cancelMoonFairies();
  progressionState.skierState = nextState;

  skier.classList.toggle(
    "is-hidden",
    nextState === skierStates.hidden || nextState === skierStates.complete
  );
  skier.classList.toggle("is-skiing", nextState === skierStates.running);
  skier.classList.toggle("is-fallen", nextState === skierStates.crashed);

  // Ready and finished are different game states, but both look like an idle skier.
  skier.classList.toggle(
    "is-resting",
    nextState === skierStates.ready || nextState === skierStates.finished
  );

  skier.setAttribute(
    "aria-hidden",
    nextState === skierStates.hidden || nextState === skierStates.complete ? "true" : "false"
  );
  renderSkiState();
};

const stageSkierAtRouteStart = () => {
  if (!skier) return;
  if (progressionState.skierState === skierStates.running) return;
  cancelLiftReturn();
  setRecoveryCueVisible(false);

  // Reset all run/lift animation state before placing the skier back at the route start.
  skierRun = {
    animationFrameId: null,
    startedAt: 0,
    progress: 0,
    hasCrash: false,
    crashProgress: null,
    routeId: "easyMountainRoute",
  };

  // Activation reveals the skier at the first route point without starting the run.
  const startPoint = getPathPoint(skierRoutes.easyMountainRoute.path, 0);

  setActivePathMarkers(null);
  setSkierPathPosition(startPoint);
  setSkierState(skierStates.ready);
  setRouteMarkersEnabled(true);
};

const launchSkierRun = (routeId = "easyMountainRoute") => {
  if (!skier) return;
  // The run only starts when the skier is already staged at the top.
  if (progressionState.skierState !== skierStates.ready) return;

  const route = skierRoutes[routeId] || skierRoutes.easyMountainRoute;

  // The skier takes priority over the toy and the previous crash reaction.
  clearSunVolley();
  clearSunToast();
  cancelMoonFairies();
  if (sunCharacter) sunCharacter.classList.remove("is-oof");

  // Light up the active path
  setActivePathMarkers(routeId);
  cancelSkierAnimation();
  // All route choices are unavailable while the skier is already on one.
  setRouteMarkersEnabled(false);

  const routeCrashChance = route.crashChance ?? defaultCrashChance;

  skierRun = {
    animationFrameId: null,
    startedAt: performance.now(),
    progress: 0,
    hasCrash: Math.random() < routeCrashChance,
    crashProgress: null,
    routeId,
  };

  // Crash is decided once per run so animation stays deterministic.
  if (skierRun.hasCrash) {
    skierRun.crashProgress = 0.35 + Math.random() * 0.45;
  }

  setSkierState(skierStates.running);
  setSkierPathPosition(getPathPoint(route.path, 0));
  updateSkierRun(skierRun.startedAt);
};

const finishSkierRun = () => {
  // Successful runs grow the cabin area one level at a time.
  setCabinLevel(progressionState.cabinLevel + 1);

  if (progressionState.cabinLevel >= maxCabinLevel) {
    completeCabinProgression();
    return;
  }

  const finishPoint = getPathPoint(getActiveSkierRoute().path, 1);

  setSkierPathPosition(finishPoint);
  skier.style.transform = "rotate(0deg)";
  setSkierState(skierStates.finished);
  scheduleLiftReturn();
};

const crashSkierRun = () => {
  // Crashes cost one cabin level instead of wiping all progression.
  setCabinLevel(progressionState.cabinLevel - 1);
  setSkierState(skierStates.crashed);
  setRecoveryCueVisible(true);
  scheduleLiftReturn();

  if (sunCharacter) {
    sunCharacter.classList.add("is-oof");

    window.setTimeout(() => {
      sunCharacter.classList.remove("is-oof");
    }, 10000);
  }
};

const updateSkierRun = (frameTime = performance.now()) => {
  if (!skier || progressionState.skierState !== skierStates.running) return;

  // Progress is based on elapsed animation time, not page scroll.
  const elapsed = frameTime - skierRun.startedAt;
  const runProgress = Math.min(elapsed / skierRunDuration, 1);

  // If this run has a crash, lock the skier at that point.
  if (skierRun.hasCrash && skierRun.crashProgress && runProgress >= skierRun.crashProgress) {
    skierRun.progress = skierRun.crashProgress;
    const activeRoute = getActiveSkierRoute();
    const crashPoint = getPathPoint(activeRoute.path, skierRun.progress);
    const jumpOffset = getRouteJumpOffset(activeRoute, skierRun.progress);

    setSkierPathPosition(crashPoint, jumpOffset);

    crashSkierRun();
    return;
  }

  skierRun.progress = runProgress;
  const activeRoute = getActiveSkierRoute();
  const pathPoint = getPathPoint(activeRoute.path, skierRun.progress);
  const jumpOffset = getRouteJumpOffset(activeRoute, skierRun.progress);

  setSkierPathPosition(pathPoint, jumpOffset);

  if (skierRun.progress >= 1) {
    finishSkierRun();
    return;
  }

  // Continue the run on the browser's next paint frame.
  skierRun.animationFrameId = window.requestAnimationFrame(updateSkierRun);
};

// CABIN INTERACTIONS
const advanceCabin = () => {
  const next = getCabinStateIndex() + 1;
  const state = cabinStates[next];
  if (!state) return;

  progressionState.cabinState = state;
  cabinCharacter.classList.toggle("is-smoking", next >= 1);
  cabinCharacter.classList.toggle("is-lit", next >= 2);
  cabinCharacter.classList.toggle("is-activated", next >= 3);
  cabinCharacter.setAttribute(
    "aria-label",
    ["", "Light the cabin", "Ready the skier", "Cabin ready"][next]
  );

  if (state === "activated") {
    const transferFocus = document.activeElement === cabinCharacter;
    cabinCharacter.disabled = true;
    stageSkierAtRouteStart();
    if (transferFocus) routeMarkers[0]?.focus({ preventScroll: true });
  } else {
    renderSkiState();
  }
};

const handleRouteClick = (event) => {
  const routeMarker = event.currentTarget;
  if (!routeMarker || routeMarker.disabled) return;

  // The clicked marker owns route selection; run/reset/lift behavior stays shared.
  launchSkierRun(routeMarker.dataset.routeId);
};

const handleLiftTerminalClick = (event) => {
  if (!skiReturnIsAvailable()) return;
  const transferFocus = document.activeElement === event.currentTarget;
  stageSkierAtRouteStart();
  if (transferFocus) routeMarkers[0]?.focus({ preventScroll: true });
};

// FOREST GENERATION

const seededRandom = (seed) => {
  let value = seed;

  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
};

const createTreePath = (x, groundY, width, height, lean) => {
  const trunkWidth = width * 0.16;
  const topX = x + lean;
  const left = x - width / 2;
  const right = x + width / 2;

  return `
  M ${x - trunkWidth / 2} ${groundY}
  L ${x + trunkWidth / 2} ${groundY}
  L ${x + trunkWidth / 2} ${groundY - height * 0.2}
    L ${right} ${groundY - height * 0.28}
    L ${x + width * 0.26} ${groundY - height * 0.38}
    L ${right * 0.98 + x * 0.02} ${groundY - height * 0.48}
    L ${x + width * 0.2} ${groundY - height * 0.6}
    L ${x + width * 0.34} ${groundY - height * 0.72}
    L ${topX} ${groundY - height}
    L ${x - width * 0.34} ${groundY - height * 0.72}
    L ${x - width * 0.2} ${groundY - height * 0.6}
    L ${left} ${groundY - height * 0.48}
    L ${x - width * 0.26} ${groundY - height * 0.38}
    L ${left} ${groundY - height * 0.28}
    L ${x - trunkWidth / 2} ${groundY - height * 0.2}
    Z
    `;
};

const createForestLayer = ({
  className,
  color,
  seed,
  minHeight,
  maxHeight,
  minWidth,
  maxWidth,
  spacing,
}) => {
  if (!forestLine) return;

  const random = seededRandom(seed);
  const layer = document.createElement("div");
  layer.className = `forest-layer ${className}`;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 1200 320");
  svg.setAttribute("preserveAspectRatio", "none");

  const groundY = 320;
  let x = -40;

  while (x < 1240) {
    const width = minWidth + random() * (maxWidth - minWidth);
    const height = minHeight + random() * (maxHeight - minHeight);
    const lean = (random() - 0.5) * width * 0.25;

    const tree = document.createElementNS("http://www.w3.org/2000/svg", "path");
    tree.setAttribute("d", createTreePath(x, groundY, width, height, lean));
    tree.setAttribute("fill", color);
    svg.appendChild(tree);

    x += spacing * (0.65 + random() * 0.8);
  }

  const ground = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  ground.setAttribute("x", "0");
  ground.setAttribute("y", "285");
  ground.setAttribute("width", "1200");
  ground.setAttribute("height", "40");
  ground.setAttribute("fill", color);
  svg.appendChild(ground);

  layer.appendChild(svg);
  forestLine.appendChild(layer);
};

const createForest = () => {
  createForestLayer({
    className: "forest-layer-back",
    color: "#315f3f",
    seed: 11,
    minHeight: 70,
    maxHeight: 150,
    minWidth: 34,
    maxWidth: 70,
    spacing: 38,
  });

  createForestLayer({
    className: "forest-layer-mid",
    color: "#173f2a",
    seed: 29,
    minHeight: 95,
    maxHeight: 210,
    minWidth: 42,
    maxWidth: 92,
    spacing: 46,
  });

  createForestLayer({
    className: "forest-layer-front",
    color: "#082717",
    seed: 47,
    minHeight: 130,
    maxHeight: 285,
    minWidth: 54,
    maxWidth: 118,
    spacing: 58,
  });

  forestBack = document.querySelector(".forest-layer-back");
  forestMid = document.querySelector(".forest-layer-mid");
  forestFront = document.querySelector(".forest-layer-front");
};

// PARALLAX BOOTSTRAP

const updateParallaxLayers = () => {
  const progress = getScrollProgress();
  updateSky(progress);

  parallaxLayers.forEach((layer) => {
    const xStart = getCssLength(layer.dataset.xStart);
    const xEnd = getCssLength(layer.dataset.xEnd);
    const yStart = getCssLength(layer.dataset.yStart);
    const yEnd = getCssLength(layer.dataset.yEnd);
    const scaleStart = Number(layer.dataset.scaleStart || 1);
    const scaleEnd = Number(layer.dataset.scaleEnd || 1);

    const xOffset = xStart + (xEnd - xStart) * progress;
    const yOffset = yStart + (yEnd - yStart) * progress;
    const scale = scaleStart + (scaleEnd - scaleStart) * progress;

    layer.style.transform = `translate3d(${xOffset}px, ${yOffset}px, 0) scale(${scale})`;
  });

  // Leave the cabin, trail signs and lower lift clear of the forest on compact screens.
  const forestProgress = compactMountainViewport.matches ? progress * 0.22 : progress;
  if (forestBack) {
    forestBack.style.transform = `translateY(${-forestProgress * 12}px) scaleX(${1 + forestProgress * 0.4}) scaleY(${1 + forestProgress * 1.8})`;
  }

  if (forestMid) {
    forestMid.style.transform = `translateY(${-forestProgress * 22}px) scaleX(${1 + forestProgress * 0.6}) scaleY(${1 + forestProgress * 2})`;
  }

  if (forestFront) {
    forestFront.style.transform = `translateY(${-forestProgress * 36}px) scaleX(${1 + forestProgress * 0.8}) scaleY(${1 + forestProgress * 2.8})`;
  }

  if (forestMist) {
    forestMist.style.setProperty("--mist-opacity", Math.max((progress - 0.35) / 0.45, 1));
    forestMist.style.setProperty("--mist-y", `${60 - progress * 190}px`);
  }

  updateSunPupils();
  refreshSkiWindGeometry?.();
  cancelMoonFairiesOutsideSky();

  parallaxTicking = false;
};

const runParallaxUpdate = () => {
  parallaxFrame = null;
  if (!parallaxTicking) return;
  updateParallaxLayers();
};

consumePendingParallax = () => {
  if (!parallaxTicking) return;
  if (parallaxFrame !== null) window.cancelAnimationFrame(parallaxFrame);
  parallaxFrame = null;
  updateParallaxLayers();
};

createForest();
initProfileCart();
initProfileGearTidying();
initProfileLiftDiscovery();
initAquiferDetails();
initAquiferFish();

const requestParallaxUpdate = () => {
  if (reduceMotion.matches || parallaxTicking) return;

  parallaxTicking = true;
  parallaxFrame = window.requestAnimationFrame(runParallaxUpdate);
};

if (parallaxScene && parallaxLayers.length) {
  // Set the correct positions on page load before the user scrolls.
  updateParallaxLayers();
  renderSkyMode();
  renderPathMarkers();
  renderCabinUnlocks();

  if (skiStatus && skier && cabinCharacter) {
    renderSkiState();
    skiStatus.hidden = false;
    startSkiWind("Just passing through.");
  }

  if (cabinCharacter) cabinCharacter.addEventListener("click", advanceCabin);

  routeMarkers.forEach((routeMarker) => {
    routeMarker.addEventListener("click", handleRouteClick);
  });

  if (liftTopTerminal) {
    liftTopTerminal.addEventListener("click", handleLiftTerminalClick);
  }

  if (liftBottomTerminal) {
    liftBottomTerminal.addEventListener("click", handleLiftTerminalClick);
  }

  if (sunCharacter) {
    parallaxScene.addEventListener("click", handleSunSceneClick);
    sunCharacter.addEventListener("keydown", handleSunKeydown);
    parallaxScene.addEventListener("pointermove", trackSunPointer);
    parallaxScene.addEventListener("pointerleave", (event) => {
      clearSunVolley();
      if (journeyState.fairies.mode !== "idle" && !skiWindToggle?.contains(event.relatedTarget)) {
        cancelMoonFairies({ announce: true });
      }
      if (parallaxScene.classList.contains("is-sun-toasted")) sunToast.hidden = true;
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearSunVolley();
        clearSunToast();
        cancelMoonFairies();
        cancelProfileLiftDiscovery();
      }
    });
    reduceMotion.addEventListener("change", () => {
      clearSunVolley();
      cancelMoonFairies();
    });
    window.addEventListener("scroll", clearSunVolley, { passive: true });
    window.addEventListener("scroll", cancelMoonFairiesOutsideSky, { passive: true });
    window.addEventListener("resize", () => {
      clearSunVolley();
      cancelMoonFairies();
      cancelProfileLiftDiscovery();
    });
  }
  skyThemeToggle?.addEventListener("click", () => setNightMode(!isNightMode()));
  // Scroll drives the movement; resize updates the math when hero height changes.
  window.addEventListener("scroll", requestParallaxUpdate);
  window.addEventListener("resize", requestParallaxUpdate);
  window.addEventListener("mousemove", updateMousePosition);
}
