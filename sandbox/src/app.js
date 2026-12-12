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
const finalSkierRest = document.querySelector(".final-skier-rest");
const cabinCharacter = document.querySelector(".cabin-character");
const skier = document.querySelector(".mountain-skier");
const pathMarkersLayer = document.querySelector(".path-markers");
const suppliesCabin = document.querySelector(".supplies-cabin");
const cabinUnlocksLayer = document.querySelector(".cabin-unlocks");
const routeMarkers = [...document.querySelectorAll(".route-marker")];
const skiControls = document.querySelector(".ski-controls");
const skiStatus = document.querySelector(".ski-status");
const skiPrimary = document.querySelector(".ski-primary");
const skiSecondary = document.querySelector(".ski-secondary");
const liftTopTerminal = document.querySelector(".lift-terminal-top");
const liftCar = document.querySelector(".lift-car");
const liftCableSegments = [...document.querySelectorAll("[data-lift-cable-segment]")];
const liftBottomTerminal = document.querySelector(".lift-terminal-bottom");
const forestMist = document.querySelector(".forest-mist");
const forestLine = document.querySelector(".forest-line");
const profileCavern = document.querySelector(".profile-cavern");
const profileRooms = [...document.querySelectorAll(".profile-room[data-room]")];
const profileHelloRoom = document.querySelector(".profile-room-hello");
const profileGearBoard = document.querySelector(".profile-room-scene-hello");
const profileGearItems = [...document.querySelectorAll("[data-tidy-item]")];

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

const sunPokesToFire = 5;
const sunShotCount = 15;
const sunShotIntervalMs = 1000 / 1.5;
const sunWindupMs = 360;
const sunHitRadius = 12;

let skiWind = null;
let sunAwakened = false;
let sunPokes = 0;
let sunVolley = null;
let sunToastTimer = null;
let latestMousePosition = null;

let forestBack = null;
let forestMid = null;
let forestFront = null;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const compactMountainViewport = window.matchMedia("(max-width: 1000px)");

let parallaxTicking = false;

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

const moveProfileCartToRoom = async (roomId) => {
  const target = profileCartTargets[roomId];
  if (!profileCavern || !target) return;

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
  if (!sunAwakened) return;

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

const clearSunVolley = () => {
  if (!sunVolley) return;
  window.cancelAnimationFrame(sunVolley.frame);
  sunVolley.shots.forEach(({ element }) => element.remove());
  sunVolley = null;
  sunAimMarker.hidden = true;
  sunCharacter.classList.remove("is-angry", "is-firing");
  sunCharacter.removeAttribute("data-pokes");
  sunPokes = 0;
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
    parallaxScene.classList.add("is-sun-night");
    sunCharacter.setAttribute("aria-label", "Moon");
    sunCharacter.setAttribute("aria-disabled", "true");
    announceSun("You dodged them all. Night has fallen.");
    return;
  }

  volley.frame = window.requestAnimationFrame(tickSunVolley);
};

const pokeSun = (pointer) => {
  if (
    sunVolley ||
    sunToastTimer !== null ||
    parallaxScene.classList.contains("is-sun-night") ||
    progressionState.skierState === skierStates.running
  )
    return;

  sunPokes += 1;
  sunCharacter.dataset.pokes = sunPokes;
  if (!sunAwakened) {
    sunAwakened = true;
    sunCharacter.classList.add("is-awakened");
    sunCharacter.setAttribute("aria-label", "Poke the sun");
    updateSunPupils();
    scheduleSunBlink();
  }

  if (sunPokes < sunPokesToFire) return;
  if (!pointer || reduceMotion.matches) {
    const center = sunCenter();
    const scene = parallaxScene.getBoundingClientRect();
    showSunToast({ x: center.x, y: center.y + 32 }, scene, false);
    sunCharacter.removeAttribute("data-pokes");
    sunPokes = 0;
    return;
  }

  sunVolley = { pointer, shots: [], fired: 0, nextShot: 0, aim: null };
  sunCharacter.classList.add("is-angry");
  sunVolley.frame = window.requestAnimationFrame(tickSunVolley);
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
  pokeSun(isMouse ? pointer : null);
};

const handleSunKeydown = (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  if (!event.repeat) pokeSun(null);
};

const trackSunPointer = (event) => {
  if (event.pointerType !== "mouse") return;
  const pointer = pointerPosition(event);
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

// SKI WIND

const buildSkiWindTrack = (width, height) => {
  const base = height * 0.55;
  const radius = Math.min(76, width * 0.11, height * 0.12);
  const track = [{ x: -50, y: base, distance: 0 }];

  const add = (x, y) => {
    const last = track[track.length - 1];
    track.push({ x, y, distance: last.distance + Math.hypot(x - last.x, y - last.y) });
  };

  const coastTo = (x, lift) => {
    const start = track[track.length - 1].x;
    for (let i = 1; i <= 22; i++) {
      const t = i / 22;
      add(start + (x - start) * t, base - lift * Math.sin(Math.PI * t) ** 2);
    }
  };

  const loopAt = (x, size) => {
    for (let i = 1; i <= 48; i++) {
      const angle = (2 * Math.PI * i) / 48;
      add(x + size * Math.sin(angle), base - size * (1 - Math.cos(angle)));
    }
  };

  coastTo(width * 0.32, radius * 0.55);
  loopAt(width * 0.32, radius);
  coastTo(width * 0.68, radius * 0.75);
  loopAt(width * 0.68, radius * 0.78);
  coastTo(width + 50, radius * 0.45);
  return track;
};

const skiWindPoint = (track, distance) => {
  let first = 1;
  let last = track.length - 1;
  distance = Math.max(0, Math.min(distance, track[last].distance));

  while (first < last) {
    const middle = Math.floor((first + last) / 2);
    if (track[middle].distance < distance) first = middle + 1;
    else last = middle;
  }

  const start = track[first - 1];
  const end = track[first];
  const ratio = (distance - start.distance) / (end.distance - start.distance);
  return {
    x: start.x + (end.x - start.x) * ratio,
    y: start.y + (end.y - start.y) * ratio,
    angle: Math.atan2(end.y - start.y, end.x - start.x),
  };
};

const createSkiWind = () => {
  const layer = document.querySelector(".ski-wind-flight");
  const toggle = document.querySelector(".ski-wind-toggle");
  if (!layer || !toggle) return null;

  let hint = "";
  let paused = false;
  let frame = null;
  let lastTime = null;
  let rippleTime = 0;
  let lead = 0;
  let end = 0;
  let speed = 0;
  let track = [];
  let glyphs = [];

  const draw = () => {
    glyphs.forEach(({ element, offset, width }) => {
      const { x, y, angle } = skiWindPoint(track, lead - offset);
      // Phase shifts along the phrase so the ripple travels through the letters.
      const ripple = 5.5 * Math.sin(rippleTime / 510 + offset / 24);
      const left = x - width / 2 - Math.sin(angle) * ripple;
      const top = y + Math.cos(angle) * ripple;
      element.style.transform = `translate3d(${left}px, ${top}px, 0) rotate(${angle}rad)`;
    });
  };

  const advance = (now) => {
    if (lastTime !== null) {
      const elapsed = Math.min(now - lastTime, 50);
      lead = (lead + (elapsed * speed) / 1000) % end;
      rippleTime += elapsed;
    }
    lastTime = now;
    draw();
    frame = window.requestAnimationFrame(advance);
  };

  const stop = () => {
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
  };

  const restart = () => {
    if (layer.hidden || !hint) return;
    stop();

    const { clientWidth, clientHeight } = document.documentElement;
    track = buildSkiWindTrack(clientWidth, clientHeight);
    speed = Math.min(225, Math.max(115, clientWidth * 0.16));
    const letters = Array.from(hint, (letter) => {
      const element = document.createElement("span");
      element.textContent = letter;
      return element;
    });
    layer.replaceChildren(...letters);

    let offset = 0;
    // The last glyph leads so the phrase reads left to right on a straight stretch.
    glyphs = letters.reverse().map((element) => {
      const width = element.getBoundingClientRect().width;
      const glyph = { element, width, offset: offset + width / 2 };
      offset += width + 0.8;
      return glyph;
    });
    lead = 0;
    end = track[track.length - 1].distance + offset;
    lastTime = null;
    draw();
    frame = window.requestAnimationFrame(advance);
  };

  const sync = () => {
    const moving = !paused && !reduceMotion.matches;
    layer.hidden = !moving;
    document.body.classList.toggle("has-ski-wind", moving);
    toggle.hidden = reduceMotion.matches;
    toggle.textContent = moving ? "Pause wind" : "Resume wind";
    if (moving) restart();
    else stop();
  };

  toggle.addEventListener("click", () => {
    paused = !paused;
    sync();
  });
  reduceMotion.addEventListener("change", sync);
  window.addEventListener("resize", restart);
  sync();

  return {
    setHint(nextHint) {
      hint = nextHint;
      restart();
    },
  };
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
  if (skierState === skierStates.ready) {
    return ["Pick a trail.", "Easy trail"];
  }
  if (skierState === skierStates.running) {
    const trail = skierRun.routeId === "intermediateMountainRoute" ? "intermediate" : "easy";
    return ["On the " + trail + " trail.", "Skiing…"];
  }
  if (skiReturnIsAvailable()) {
    const result = skierState === skierStates.crashed ? "Wipeout!" : "Clean run!";
    return [result + " The lift will bring you back.", "Return to top"];
  }
  if (skierState === skierStates.complete) {
    return ["Every cabin upgrade is unlocked.", "Skiing complete"];
  }
  if (cabinState === "smoking") {
    return ["The chimney’s smoking.", "Light cabin"];
  }
  if (cabinState === "lit") {
    return ["The cabin lights are on.", "Get skier ready"];
  }
  return ["Wake the cabin to ski.", "Wake cabin"];
};

const renderSkiControls = () => {
  const canReturn = skiReturnIsAvailable();
  if (liftTopTerminal) liftTopTerminal.disabled = !canReturn;
  if (liftBottomTerminal) liftBottomTerminal.disabled = !canReturn;
  if (!skiControls) return;

  const [status, label] = getSkiPrompt();
  const { skierState } = progressionState;
  if (skiStatus.textContent !== status) {
    skiStatus.textContent = status;
    skiWind?.setHint(status);
  }
  skiPrimary.textContent = label;
  skiPrimary.setAttribute(
    "aria-disabled",
    String(skierState === skierStates.running || skierState === skierStates.complete)
  );
  if (skierState !== skierStates.ready && document.activeElement === skiSecondary) {
    skiPrimary.focus({ preventScroll: true });
  }
  skiSecondary.hidden = skierState !== skierStates.ready;
};

const syncSkiSceneTargets = () => {
  // Narrow scenes have a button row in place of the five-pixel trail signs.
  for (const control of [cabinCharacter, ...routeMarkers, liftTopTerminal, liftBottomTerminal]) {
    if (control) control.inert = compactMountainViewport.matches;
  }
};

const handleSkiPrimary = () => {
  if (progressionState.skierState === skierStates.hidden) advanceCabin();
  else if (progressionState.skierState === skierStates.ready) launchSkierRun();
  else if (skiReturnIsAvailable()) stageSkierAtRouteStart();
};

// Keep every route marker tied to the same skier state.
const setRouteMarkersEnabled = (isEnabled) => {
  routeMarkers.forEach((routeMarker) => {
    routeMarker.disabled = !isEnabled;
  });
};

const setSkierState = (nextState) => {
  if (!skier) return;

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
  renderSkiControls();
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
const applyCabinState = () => {
  if (!cabinCharacter) return;

  // Classes are cumulative: activated cabins keep the smoke and light treatment.
  const cabinStateIndex = getCabinStateIndex();

  cabinCharacter.classList.toggle("is-smoking", cabinStateIndex >= 1);
  cabinCharacter.classList.toggle("is-lit", cabinStateIndex >= 2);
  cabinCharacter.classList.toggle("is-activated", cabinStateIndex >= 3);
  renderSkiControls();
};

const disableCabinInteraction = () => {
  if (!cabinCharacter) return;

  // The cabin only wakes the first skier. After that, lift/route controls own the loop.
  cabinCharacter.removeEventListener("click", advanceCabin);
  cabinCharacter.removeEventListener("keydown", handleCabinKeydown);
  cabinCharacter.removeAttribute("role");
  cabinCharacter.removeAttribute("tabindex");
  cabinCharacter.classList.add("is-disabled");
};

const advanceCabin = () => {
  const cabinStateIndex = getCabinStateIndex();

  if (cabinStateIndex < cabinStates.length - 1) {
    // First clicks wake the cabin one visual state at a time.
    progressionState.cabinState = cabinStates[cabinStateIndex + 1];
    applyCabinState();

    // Activation unlocks the route marker; the player chooses when to launch the skier.
    if (progressionState.cabinState === "activated") {
      setRouteMarkersEnabled(true);
      stageSkierAtRouteStart();
      disableCabinInteraction();
    }

    return;
  }

  // After activation, cabin clicks no longer launch runs; route markers own that interaction.
  setRouteMarkersEnabled(true);
};

const handleCabinKeydown = (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;

  event.preventDefault();
  if (!event.repeat) advanceCabin();
};

const handleRouteClick = (event) => {
  const routeMarker = event.currentTarget;
  if (!routeMarker || routeMarker.disabled) return;

  // The clicked marker owns route selection; run/reset/lift behavior stays shared.
  launchSkierRun(routeMarker.dataset.routeId);
};

const handleLiftTerminalClick = () => {
  if (skiReturnIsAvailable()) stageSkierAtRouteStart();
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

  if (forestBack) {
    forestBack.style.transform = `translateY(${-progress * 12}px) scaleX(${1 + progress * 0.4}) scaleY(${1 + progress * 1.8})`;
  }

  if (forestMid) {
    forestMid.style.transform = `translateY(${-progress * 22}px) scaleX(${1 + progress * 0.6}) scaleY(${1 + progress * 2})`;
  }

  if (forestFront) {
    forestFront.style.transform = `translateY(${-progress * 36}px) scaleX(${1 + progress * 0.8}) scaleY(${1 + progress * 2.8})`;
  }

  if (forestMist) {
    forestMist.style.setProperty("--mist-opacity", Math.max((progress - 0.35) / 0.45, 1));
    forestMist.style.setProperty("--mist-y", `${60 - progress * 190}px`);
  }

  updateSunPupils();

  parallaxTicking = false;
};

createForest();
initProfileCart();
initProfileGearTidying();

const requestParallaxUpdate = () => {
  if (reduceMotion.matches || parallaxTicking) return;

  parallaxTicking = true;
  window.requestAnimationFrame(updateParallaxLayers);
};

if (parallaxScene && parallaxLayers.length) {
  // Set the correct positions on page load before the user scrolls.
  updateParallaxLayers();
  renderPathMarkers();
  renderCabinUnlocks();
  syncSkiSceneTargets();
  compactMountainViewport.addEventListener("change", syncSkiSceneTargets);

  if (skiControls && skier && cabinCharacter) {
    skiWind = createSkiWind();
    renderSkiControls();
    skiControls.hidden = false;
    skiPrimary.addEventListener("click", handleSkiPrimary);
    skiSecondary.addEventListener("click", () => launchSkierRun("intermediateMountainRoute"));
  }

  if (cabinCharacter) {
    // Cabin clicks progress the wake-up sequence; route markers launch skier runs after activation.
    cabinCharacter.addEventListener("click", advanceCabin);
    cabinCharacter.addEventListener("keydown", handleCabinKeydown);
  }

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
    parallaxScene.addEventListener("pointerleave", () => {
      clearSunVolley();
      if (parallaxScene.classList.contains("is-sun-toasted")) sunToast.hidden = true;
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearSunVolley();
        clearSunToast();
      }
    });
    reduceMotion.addEventListener("change", clearSunVolley);
    window.addEventListener("scroll", clearSunVolley, { passive: true });
    window.addEventListener("resize", clearSunVolley);
  }
  // Scroll drives the movement; resize updates the math when hero height changes.
  window.addEventListener("scroll", requestParallaxUpdate);
  window.addEventListener("resize", requestParallaxUpdate);
  window.addEventListener("mousemove", updateMousePosition);
}
