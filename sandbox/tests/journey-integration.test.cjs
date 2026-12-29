const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const journey = require("../src/journey-state.js");
const wind = require("../src/wind.js");

class MockEventTarget {
  constructor() {
    this.listeners = new Map();
  }

  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) || [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type, listener) {
    const listeners = this.listeners.get(type) || [];
    this.listeners.set(
      type,
      listeners.filter((candidate) => candidate !== listener)
    );
  }

  dispatch(type, details = {}) {
    const event = {
      ...details,
      type,
      target: details.target || this,
      currentTarget: this,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    };

    return (this.listeners.get(type) || []).map((listener) => listener.call(this, event));
  }
}

class MockClassList {
  constructor(value = "") {
    this.tokens = new Set(value.split(/\s+/).filter(Boolean));
  }

  add(...tokens) {
    tokens.forEach((token) => this.tokens.add(token));
  }

  remove(...tokens) {
    tokens.forEach((token) => this.tokens.delete(token));
  }

  contains(token) {
    return this.tokens.has(token);
  }

  toggle(token, force) {
    const shouldAdd = force === undefined ? !this.contains(token) : Boolean(force);
    if (shouldAdd) this.add(token);
    else this.remove(token);
    return shouldAdd;
  }

  toString() {
    return [...this.tokens].join(" ");
  }
}

class MockStyle {
  setProperty(name, value) {
    this[name] = String(value);
  }

  getPropertyValue(name) {
    return this[name] || "";
  }
}

class MockElement extends MockEventTarget {
  constructor(
    ownerDocument,
    {
      tagName = "div",
      className = "",
      id = "",
      dataset = {},
      rect = null,
      clientWidth = null,
      clientHeight = null,
      collapseWhenHidden = false,
    } = {}
  ) {
    super();
    this.ownerDocument = ownerDocument;
    this.tagName = tagName.toUpperCase();
    this.classList = new MockClassList(className);
    this.id = id;
    this.dataset = { ...dataset };
    this.style = new MockStyle();
    this.attributes = new Map();
    this.children = [];
    this.parentElement = null;
    this.hidden = false;
    this.disabled = false;
    this.tabIndex = -1;
    this._rect = rect;
    this._clientWidth = clientWidth;
    this._clientHeight = clientHeight;
    this.collapseWhenHidden = collapseWhenHidden;
    this._textContent = "";
    this.innerHTML = "";
    ownerDocument.track(this);
  }

  get className() {
    return this.classList.toString();
  }

  set className(value) {
    this.classList = new MockClassList(value);
  }

  get textContent() {
    return this._textContent;
  }

  set textContent(value) {
    this._textContent = String(value);
    if (value === "") this.replaceChildren();
  }

  get innerText() {
    return this.textContent;
  }

  set innerText(value) {
    this.textContent = value;
  }

  get clientWidth() {
    if (this.hidden && this.collapseWhenHidden) return 0;
    return this._clientWidth ?? this.getBoundingClientRect().width;
  }

  get clientHeight() {
    if (this.hidden && this.collapseWhenHidden) return 0;
    return this._clientHeight ?? this.getBoundingClientRect().height;
  }

  get offsetWidth() {
    if (!this._rect && "glyph" in this.dataset) {
      return this.hidden && this.collapseWhenHidden ? 0 : this.ownerDocument.glyphWidth;
    }
    return this.clientWidth;
  }

  get offsetHeight() {
    if (!this._rect && "glyph" in this.dataset) {
      return this.hidden && this.collapseWhenHidden ? 0 : this.ownerDocument.glyphHeight;
    }
    return this.clientHeight;
  }

  append(...children) {
    children.forEach((child) => this.appendChild(child));
  }

  appendChild(child) {
    if (child.parentElement) {
      child.parentElement.children = child.parentElement.children.filter(
        (candidate) => candidate !== child
      );
    }
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  replaceChildren(...children) {
    this.children.forEach((child) => {
      child.parentElement = null;
    });
    this.children = [];
    this.append(...children);
  }

  remove() {
    if (!this.parentElement) return;
    this.parentElement.children = this.parentElement.children.filter((child) => child !== this);
    this.parentElement = null;
  }

  setAttribute(name, value) {
    const stringValue = String(value);
    this.attributes.set(name, stringValue);
    if (name === "class") this.className = stringValue;
    if (name === "id") this.id = stringValue;
  }

  getAttribute(name) {
    if (name === "class") return this.className;
    if (name === "id") return this.id;
    return this.attributes.get(name) ?? null;
  }

  removeAttribute(name) {
    this.attributes.delete(name);
    if (name.startsWith("data-")) {
      const property = name.slice(5).replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase());
      delete this.dataset[property];
    }
  }

  contains(candidate) {
    let current = candidate;
    while (current) {
      if (current === this) return true;
      current = current.parentElement;
    }
    return false;
  }

  matches(selector) {
    if (selector.startsWith(".")) return this.classList.contains(selector.slice(1));
    if (selector === "[role='button']" || selector === '[role="button"]') {
      return this.getAttribute("role") === "button";
    }
    if (selector === "[data-tidy-item]") return "tidyItem" in this.dataset;
    return this.tagName.toLowerCase() === selector.toLowerCase();
  }

  closest(selectors) {
    const selectorList = selectors.split(",").map((selector) => selector.trim());
    let current = this;
    while (current) {
      if (selectorList.some((selector) => current.matches(selector))) return current;
      current = current.parentElement;
    }
    return null;
  }

  querySelectorAll(selector) {
    const matches = [];
    const visit = (element) => {
      element.children.forEach((child) => {
        if (child.matches(selector)) matches.push(child);
        visit(child);
      });
    };
    visit(this);
    return matches;
  }

  getBoundingClientRect() {
    if (this.hidden && this.collapseWhenHidden) {
      return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
    }
    let source = typeof this._rect === "function" ? this._rect() : this._rect || {};
    if (!this._rect && "glyph" in this.dataset) {
      const angle = this.ownerDocument.transformGlyphBounds
        ? Number((this.style.transform || "").match(/rotate\((-?[\d.]+)rad\)/)?.[1] || 0)
        : 0;
      const cosine = Math.abs(Math.cos(angle));
      const sine = Math.abs(Math.sin(angle));
      source = {
        width: this.ownerDocument.glyphWidth * cosine + this.ownerDocument.glyphHeight * sine,
        height: this.ownerDocument.glyphWidth * sine + this.ownerDocument.glyphHeight * cosine,
      };
    }
    if (!this._rect && this.parentElement?.classList.contains("forest-line")) {
      const parent = this.parentElement.getBoundingClientRect();
      const heightRatio = this.classList.contains("forest-layer-back")
        ? 0.52
        : this.classList.contains("forest-layer-mid")
          ? 0.68
          : 0.88;
      const transform = this.style.transform || "";
      const translateY = Number(transform.match(/translateY\((-?[\d.]+)px\)/)?.[1] || 0);
      const scaleX = Number(transform.match(/scaleX\(([\d.]+)\)/)?.[1] || 1);
      const scaleY = Number(transform.match(/scaleY\(([\d.]+)\)/)?.[1] || 1);
      const width = parent.width * scaleX;
      const height = parent.height * heightRatio * scaleY;
      const bottom = parent.bottom + translateY;
      source = {
        left: parent.left + (parent.width - width) / 2,
        top: bottom - height,
        width,
        height,
      };
    }
    const left = source.left || 0;
    const top = source.top || 0;
    const width = source.width || 0;
    const height = source.height || 0;
    return {
      left,
      top,
      width,
      height,
      right: source.right ?? left + width,
      bottom: source.bottom ?? top + height,
    };
  }

  focus() {
    this.ownerDocument.activeElement = this;
    this.dispatch("focus");
  }
}

class MockDocument extends MockEventTarget {
  constructor() {
    super();
    this.elements = [];
    this.selectorMap = new Map();
    this.hidden = false;
    this.activeElement = null;
    this.glyphWidth = 10;
    this.glyphHeight = 28;
    this.transformGlyphBounds = false;
    this.documentElement = new MockElement(this, {
      tagName: "html",
      clientWidth: 1200,
      clientHeight: 720,
    });
  }

  track(element) {
    this.elements.push(element);
  }

  setSelector(selector, elements) {
    this.selectorMap.set(selector, Array.isArray(elements) ? elements : [elements]);
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  querySelectorAll(selector) {
    if (this.selectorMap.has(selector)) return [...this.selectorMap.get(selector)];
    if (selector.startsWith(".")) {
      return this.elements.filter((element) => element.classList.contains(selector.slice(1)));
    }
    return [];
  }

  getElementById(id) {
    return this.elements.find((element) => element.id === id) || null;
  }

  createElement(tagName) {
    return new MockElement(this, { tagName });
  }

  createElementNS(_namespace, tagName) {
    return this.createElement(tagName);
  }
}

class Scheduler {
  constructor() {
    this.now = 0;
    this.nextId = 1;
    this.frames = new Map();
    this.timers = new Map();
  }

  requestAnimationFrame(callback) {
    const id = this.nextId;
    this.nextId += 1;
    this.frames.set(id, callback);
    return id;
  }

  cancelAnimationFrame(id) {
    this.frames.delete(id);
  }

  setTimeout(callback, delay = 0) {
    const id = this.nextId;
    this.nextId += 1;
    this.timers.set(id, { callback, due: this.now + Number(delay) });
    return id;
  }

  clearTimeout(id) {
    this.timers.delete(id);
  }

  runDueTimers() {
    let ranTimer = true;
    while (ranTimer) {
      ranTimer = false;
      const dueTimers = [...this.timers.entries()]
        .filter(([, timer]) => timer.due <= this.now)
        .sort((first, second) => first[1].due - second[1].due);
      dueTimers.forEach(([id, timer]) => {
        if (!this.timers.has(id)) return;
        this.timers.delete(id);
        timer.callback();
        ranTimer = true;
      });
    }
  }

  runFrame(duration = 1000 / 60) {
    this.now += duration;
    this.runDueTimers();
    const callbacks = [...this.frames.values()];
    this.frames.clear();
    callbacks.forEach((callback) => callback(this.now));
    this.runDueTimers();
  }

  runNextTimer() {
    if (!this.timers.size) return false;
    this.now = Math.max(this.now, Math.min(...[...this.timers.values()].map((timer) => timer.due)));
    this.runDueTimers();
    return true;
  }
}

class MockMediaQuery extends MockEventTarget {
  constructor(matches) {
    super();
    this.matches = matches;
  }

  setMatches(matches) {
    this.matches = matches;
    this.dispatch("change", { matches });
  }
}

const sandboxRoot = path.resolve(path.dirname(require.resolve("../src/journey-state.js")), "..");
const html = fs.readFileSync(path.join(sandboxRoot, "index.html"), "utf8");
const css = fs.readFileSync(path.join(sandboxRoot, "css/style.css"), "utf8");
const appSource = fs.readFileSync(path.join(sandboxRoot, "src/app.js"), "utf8");
const scheduler = new Scheduler();
const document = new MockDocument();
const window = new MockEventTarget();
const mediaQueries = new Map();

Object.assign(window, {
  innerWidth: 1200,
  innerHeight: 720,
  scrollY: 0,
  performance: { now: () => scheduler.now },
  requestAnimationFrame: (callback) => scheduler.requestAnimationFrame(callback),
  cancelAnimationFrame: (id) => scheduler.cancelAnimationFrame(id),
  setTimeout: (callback, delay) => scheduler.setTimeout(callback, delay),
  clearTimeout: (id) => scheduler.clearTimeout(id),
  matchMedia(query) {
    if (!mediaQueries.has(query)) {
      mediaQueries.set(query, new MockMediaQuery(query === "(any-hover: hover)"));
    }
    return mediaQueries.get(query);
  },
});

const rect = (left, top, width, height) => ({ left, top, width, height });
const scrollingRect = (left, top, width, height) => () =>
  rect(left, top - window.scrollY, width, height);
const transformedRect = (baseRect, element) => {
  const base = baseRect();
  const transform = element.style.transform || "";
  const translate = transform.match(
    /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px,\s*0\)\s*scale\(([\d.]+)\)/
  );
  const x = Number(translate?.[1] || 0);
  const y = Number(translate?.[2] || 0);
  const scale = Number(translate?.[3] || 1);
  const width = base.width * scale;
  const height = base.height * scale;
  return rect(
    base.left + x - (width - base.width) / 2,
    base.top + y - (height - base.height) / 2,
    width,
    height
  );
};
const createElement = (selector, options = {}) => {
  const element = new MockElement(document, options);
  document.setSelector(selector, element);
  return element;
};

const subTitle = new MockElement(document, { id: "sub-title" });
const scene = createElement(".top-container", {
  className: "top-container",
  rect: scrollingRect(0, 0, 1200, 1000),
  clientWidth: 1200,
  clientHeight: 1000,
});
const windLayer = createElement(".ski-wind-flight", {
  className: "ski-wind-flight",
  rect: scrollingRect(0, 0, 1200, 1000),
  clientWidth: 1200,
  clientHeight: 1000,
  collapseWhenHidden: true,
});
windLayer.hidden = true;
const windToggle = createElement(".ski-wind-toggle", {
  tagName: "button",
  className: "ski-wind-toggle",
});
windToggle.hidden = true;
windToggle.setAttribute("aria-label", "Wind motion");
windToggle.setAttribute("aria-pressed", "true");
const skyThemeToggle = createElement(".sky-theme-toggle", {
  tagName: "button",
  className: "sky-theme-toggle",
});
skyThemeToggle.setAttribute("aria-label", "Night mode");
skyThemeToggle.setAttribute("aria-pressed", "false");
const moonFairyField = createElement(".moon-fairy-field", {
  className: "moon-fairy-field",
});
moonFairyField.hidden = true;
const moonAurora = createElement(".moon-aurora", {
  className: "moon-aurora",
});
moonAurora.hidden = true;
const moonFirefly = createElement(".moon-firefly", {
  className: "moon-firefly",
});
moonFirefly.hidden = true;
const sunBaseRect = scrollingRect(150, 130, 100, 100);
let sunCharacter;
sunCharacter = createElement(".sun-character", {
  className: "scene-layer sun-character",
  dataset: {
    xStart: "0",
    xEnd: "20rem",
    yStart: "0",
    yEnd: "100rem",
    scaleStart: "1",
    scaleEnd: "5",
  },
  rect: () => transformedRect(sunBaseRect, sunCharacter),
});
sunCharacter.setAttribute("role", "button");
const topCloudBaseRect = scrollingRect(360, 90, 260, 90);
let topCloud;
topCloud = createElement(".top-cloud", {
  className: "scene-layer top-cloud",
  dataset: {
    xStart: "0",
    xEnd: "-8rem",
    yStart: "0",
    yEnd: "12rem",
    scaleStart: "1",
    scaleEnd: "1.4",
  },
  rect: () => transformedRect(topCloudBaseRect, topCloud),
});
const bottomCloudBaseRect = scrollingRect(720, 250, 300, 110);
let bottomCloud;
bottomCloud = createElement(".bottom-cloud", {
  className: "scene-layer bottom-cloud",
  dataset: {
    xStart: "0",
    xEnd: "10rem",
    yStart: "0",
    yEnd: "18rem",
    scaleStart: "1",
    scaleEnd: "1.25",
  },
  rect: () => transformedRect(bottomCloudBaseRect, bottomCloud),
});
const leftPupil = new MockElement(document, { className: "sun-pupil" });
const rightPupil = new MockElement(document, { className: "sun-pupil" });
sunCharacter.append(leftPupil, rightPupil);
const sunEffects = createElement(".sun-effects", { className: "sun-effects" });
const sunAim = createElement(".sun-aim", { className: "sun-aim" });
sunAim.hidden = true;
const sunToast = createElement(".sun-toast", { className: "sun-toast" });
sunToast.hidden = true;
const sunStatus = createElement(".sun-status", { className: "sun-status" });
const cabinCharacter = createElement(".cabin-character", {
  className: "cabin-character",
});
const skier = createElement(".mountain-skier", { className: "mountain-skier" });
const skiStatus = createElement(".ski-status", { className: "ski-status" });
let mountainDisplayLeft = 250;
let mountainDisplayWidth = 700;
const mountainRect = () =>
  rect(
    mountainDisplayLeft,
    220 - window.scrollY,
    mountainDisplayWidth,
    (mountainDisplayWidth * 357) / 598
  );
const mountainStage = createElement(".mountain-stage", {
  className: "mountain-stage",
  rect: mountainRect,
});
const mountainImage = createElement(".mountain-img", {
  tagName: "img",
  className: "mountain-img",
  rect: mountainRect,
});
mountainStage.append(mountainImage);
const routeMarker = new MockElement(document, {
  tagName: "button",
  className: "route-marker",
  dataset: { routeId: "easyMountainRoute" },
});
const forestLine = createElement(".forest-line", {
  className: "forest-line",
  rect: scrollingRect(0, 675, 1200, 325),
});
const profileCavern = createElement(".profile-cavern", {
  className: "profile-cavern",
});
const profileLift = createElement(".profile-shaft", {
  tagName: "button",
  className: "profile-shaft",
});
const profileLiftStatus = createElement("#profile-lift-status", {
  id: "profile-lift-status",
});
const helloRoom = new MockElement(document, {
  className: "profile-room profile-room-hello",
  dataset: { room: "hello" },
});
const recentRoom = new MockElement(document, {
  className: "profile-room profile-room-recent",
  dataset: { room: "recent" },
});
let aquiferTop = 410;
const aquiferLeft = new MockElement(document, {
  className: "aquifer-details aquifer-details-left",
  rect: () => rect(170, aquiferTop, 220, 170),
});
const aquiferRight = new MockElement(document, {
  className: "aquifer-details aquifer-details-right",
  rect: () => rect(810, aquiferTop, 220, 170),
});
const createMockFish = (school, className, left, top, width, height) => {
  let fish;
  fish = new MockElement(document, {
    className: `aquifer-cavefish ${className}`,
    rect: () => {
      fish.boundsReadCount += 1;
      const schoolBounds = school.getBoundingClientRect();
      const shiftX = Number(fish.style.getPropertyValue("--fish-shift-x").replace("px", "")) || 0;
      const shiftY = Number(fish.style.getPropertyValue("--fish-shift-y").replace("px", "")) || 0;
      return rect(
        schoolBounds.left + schoolBounds.width * left + shiftX,
        schoolBounds.top + schoolBounds.height * top + shiftY,
        width,
        height
      );
    },
  });
  fish.boundsReadCount = 0;
  fish.offsetWriteCount = 0;
  const setProperty = fish.style.setProperty.bind(fish.style);
  fish.style.setProperty = (name, value) => {
    if (name === "--fish-shift-x" || name === "--fish-shift-y") {
      fish.offsetWriteCount += 1;
    }
    setProperty(name, value);
  };
  school.append(fish);
  return fish;
};
const leftFish = [
  createMockFish(aquiferLeft, "aquifer-fish-one", 0.09, 0.32, 20, 7),
  createMockFish(aquiferLeft, "aquifer-cavefish-left aquifer-fish-two", 0.48, 0.58, 15, 5),
  createMockFish(aquiferLeft, "aquifer-fish-three", 0.64, 0.24, 18, 6),
  createMockFish(aquiferLeft, "aquifer-cavefish-left aquifer-fish-four", 0.25, 0.67, 13, 4),
];
const rightFish = [
  createMockFish(aquiferRight, "aquifer-cavefish-left aquifer-fish-five", 0.08, 0.26, 17, 6),
  createMockFish(aquiferRight, "aquifer-fish-six", 0.43, 0.65, 14, 5),
  createMockFish(aquiferRight, "aquifer-cavefish-left aquifer-fish-seven", 0.58, 0.34, 12, 4),
];
const allFish = [...leftFish, ...rightFish];

scene.append(
  windLayer,
  windToggle,
  skyThemeToggle,
  moonFairyField,
  moonAurora,
  moonFirefly,
  sunCharacter,
  topCloud,
  bottomCloud,
  sunEffects,
  sunAim,
  sunToast,
  sunStatus,
  cabinCharacter,
  skier,
  skiStatus,
  mountainStage,
  routeMarker,
  forestLine
);
profileCavern.append(profileLift, profileLiftStatus, helloRoom, recentRoom);
document.setSelector(".scene-layer[data-x-start]", [sunCharacter, topCloud, bottomCloud]);
document.setSelector(".sun-pupil", [leftPupil, rightPupil]);
document.setSelector(".route-marker", [routeMarker]);
document.setSelector("[data-lift-cable-segment]", []);
document.setSelector(".profile-room[data-room]", [helloRoom, recentRoom]);
document.setSelector(".profile-room-hello", helloRoom);
document.setSelector("[data-tidy-item]", []);
document.setSelector(".aquifer-details", [aquiferLeft, aquiferRight]);

const observedWind = {
  state: null,
  resizeWidths: [],
  glyphWidths: [],
  glyphHeights: [],
  lastStep: null,
};
window.SandboxJourney = journey;
window.SandboxWind = {
  ...wind,
  createWindSimulation(options) {
    observedWind.state = wind.createWindSimulation(options);
    return observedWind.state;
  },
  resizeWindSimulation(state, options) {
    observedWind.resizeWidths.push(options.width);
    return wind.resizeWindSimulation(state, options);
  },
  resizeWindGlyphs(state, widths, heights) {
    observedWind.glyphWidths.push([...widths]);
    observedWind.glyphHeights.push([...(heights || [])]);
    return wind.resizeWindGlyphs(state, widths, heights);
  },
  stepWindSimulation(state, options) {
    observedWind.lastStep = {
      baseline: options.baseline,
      bounds: { ...options.bounds },
      obstacles: options.obstacles.map((obstacle) => ({ ...obstacle })),
    };
    return wind.stepWindSimulation(state, options);
  },
};
window.window = window;
window.document = document;

const jquery = (target) =>
  target === document ? { ready: (callback) => callback() } : { magnificPopup: () => undefined };
const context = vm.createContext({
  $: jquery,
  document,
  getComputedStyle: () => ({ fontSize: "16px" }),
  Math: Object.assign(Object.create(Math), { random: () => 0.99 }),
  performance: window.performance,
  setInterval: () => 0,
  clearInterval: () => undefined,
  setTimeout: window.setTimeout,
  clearTimeout: window.clearTimeout,
  window,
});

vm.runInContext(appSource, context, { filename: "sandbox/src/app.js" });

const scrollTo = (position) => {
  window.scrollY = position;
  window.dispatch("scroll");
  scheduler.runFrame();
};
const clickSkyCharacter = () =>
  scene.dispatch("click", {
    target: sunCharacter,
    clientX: 200,
    clientY: 180,
    pointerType: "mouse",
    detail: 1,
  });
const touchSkyCharacter = () =>
  scene.dispatch("click", {
    target: sunCharacter,
    clientX: 200,
    clientY: 180,
    pointerType: "touch",
    detail: 1,
  });
const translatedPoint = (element) => {
  const match = (element.style.transform || "").match(
    /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px,\s*0\)/
  );
  return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
};
const fishShift = (fish) => ({
  x: Number(fish.style.getPropertyValue("--fish-shift-x").replace("px", "")) || 0,
  y: Number(fish.style.getPropertyValue("--fish-shift-y").replace("px", "")) || 0,
});
const fishCenter = (fish) => {
  const bounds = fish.getBoundingClientRect();
  return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
};
const fishShiftDistance = (fish) => {
  const shift = fishShift(fish);
  return Math.hypot(shift.x, shift.y);
};
const minimumFishDistance = (fish) => {
  const centers = fish.map(fishCenter);
  return Math.min(
    ...centers.flatMap((center, index) =>
      centers.slice(index + 1).map((other) => Math.hypot(center.x - other.x, center.y - other.y))
    )
  );
};
const leaveDocument = () => document.dispatch("pointerout", { relatedTarget: null });
const assertWindRidgePoint = (sourceX, sourceY, label) => {
  const sceneBounds = scene.getBoundingClientRect();
  const mountainBounds = mountainImage.getBoundingClientRect();
  const expectedX = mountainBounds.left - sceneBounds.left + mountainBounds.width * (sourceX / 598);
  const expectedY = mountainBounds.top - sceneBounds.top + mountainBounds.height * (sourceY / 357);
  const segments = observedWind.lastStep.obstacles.filter(
    (obstacle) => obstacle.type === "segment"
  );
  const matched = segments.some(
    (segment) =>
      (Math.abs(segment.x1 - expectedX) < 0.01 && Math.abs(segment.y1 - expectedY) < 0.01) ||
      (Math.abs(segment.x2 - expectedX) < 0.01 && Math.abs(segment.y2 - expectedY) < 0.01)
  );
  assert.equal(matched, true, `${label} should follow the rendered mountain outline`);
};
const drainTimers = async () => {
  let idlePasses = 0;
  for (let pass = 0; pass < 40 && idlePasses < 3; pass += 1) {
    const ranTimer = scheduler.runNextTimer();
    await Promise.resolve();
    await Promise.resolve();
    idlePasses = ranTimer || scheduler.timers.size ? 0 : idlePasses + 1;
  }
};

const run = async () => {
  const reduceMotion = mediaQueries.get("(prefers-reduced-motion: reduce)");
  assert.equal(observedWind.state.width, 1200, "wind should start at the scene width");
  assert.match(
    html,
    /class="nav-link ski-wind-toggle"[\s\S]*?aria-label="Wind motion"[\s\S]*?aria-pressed="true"/
  );
  assert.match(
    html,
    /class="nav-link sky-theme-toggle"[\s\S]*?aria-label="Night mode"[\s\S]*?aria-pressed="false"/
  );
  assert.equal(windToggle.getAttribute("aria-label"), "Wind motion");
  assert.equal(windToggle.getAttribute("aria-pressed"), "true");
  assert.equal(skyThemeToggle.getAttribute("aria-label"), "Night mode");
  scheduler.runFrame();
  assert.ok(
    observedWind.state.glyphs.every((glyph) => glyph.height === 28),
    "wind collision metrics should include rendered glyph heights"
  );
  const firstWindGlyph = observedWind.state.glyphs[0];
  const firstWindTranslation = translatedPoint(windLayer.children[0]);
  assert.ok(
    Math.abs(firstWindTranslation.x - (firstWindGlyph.x - firstWindGlyph.width / 2)) < 0.01 &&
      Math.abs(firstWindTranslation.y - (firstWindGlyph.y - firstWindGlyph.height / 2)) < 0.01,
    "wind rendering should center each measured glyph on its collision point"
  );

  for (let frame = 0; frame < 90; frame += 1) scheduler.runFrame();
  const windTimeBeforeContinuousScroll = observedWind.state.time;
  const windMeanBeforeContinuousScroll =
    observedWind.state.glyphs.reduce((total, glyph) => total + glyph.x, 0) /
    observedWind.state.glyphs.length;
  for (let tick = 1; tick <= 60; tick += 1) {
    scrollTo(tick * 2);
    assert.equal(scheduler.frames.size, 1, "continuous scroll should keep one wind loop queued");
  }
  const windScrollDuration = observedWind.state.time - windTimeBeforeContinuousScroll;
  const windMeanAfterContinuousScroll =
    observedWind.state.glyphs.reduce((total, glyph) => total + glyph.x, 0) /
    observedWind.state.glyphs.length;
  assert.ok(
    windScrollDuration > 0.95 && windScrollDuration < 1.05,
    `continuous scroll should advance wind time once per frame (${windScrollDuration})`
  );
  assert.ok(
    windMeanAfterContinuousScroll - windMeanBeforeContinuousScroll > 30,
    "visible wind should keep moving while parallax consumes scroll updates"
  );
  assert.ok(
    windLayer.children.every((glyph) => glyph.style.opacity === "1.000"),
    "obstacle recovery should not fade the whole phrase"
  );

  const ridgeSegments = observedWind.lastStep.obstacles.filter(
    (obstacle) => obstacle.type === "segment"
  );
  assert.equal(ridgeSegments.length, 33, "wind should use every supplied mountain outline segment");
  assert.ok(
    ridgeSegments.every((segment) => segment.clearance === 1),
    "the mountain outline should keep only a small one-pixel clearance"
  );
  assertWindRidgePoint(100, 244, "left slope");
  assertWindRidgePoint(269, 67, "cabin summit");
  assertWindRidgePoint(352, 110, "right summit");
  assertWindRidgePoint(494, 222, "lower right slope");

  mountainDisplayLeft = 100;
  mountainDisplayWidth = 980;
  window.dispatch("resize");
  scheduler.runFrame();
  assertWindRidgePoint(100, 244, "resized left slope");
  assertWindRidgePoint(269, 67, "resized cabin summit");
  assertWindRidgePoint(352, 110, "resized right summit");
  mountainDisplayLeft = 250;
  mountainDisplayWidth = 700;
  window.dispatch("resize");
  scheduler.runFrame();

  scrollTo(120);
  scheduler.runFrame();
  const sceneBoundsAtSpeed = scene.getBoundingClientRect();
  const sunBoundsAtSpeed = sunCharacter.getBoundingClientRect();
  const sunObstacle = observedWind.lastStep.obstacles.find((obstacle) => obstacle.snag === 0.36);
  assert.ok(sunObstacle, "wind should include the transformed sun");
  const expectedSunX = sunBoundsAtSpeed.left - sceneBoundsAtSpeed.left + sunBoundsAtSpeed.width / 2;
  assert.ok(
    Math.abs(sunObstacle.x - expectedSunX) < 0.01,
    `wind geometry should refresh after high-speed parallax updates (${sunObstacle.x}, ${expectedSunX})`
  );
  const forestFront = document.querySelector(".forest-layer-front");
  const forestFrontBounds = forestFront.getBoundingClientRect();
  const frontTreeObstacle = observedWind.lastStep.obstacles.find(
    (obstacle) => obstacle.snag === 0.78
  );
  assert.ok(frontTreeObstacle, "wind should include transformed front treetops");
  assert.ok(
    Math.abs(
      frontTreeObstacle.y -
        (forestFrontBounds.top -
          sceneBoundsAtSpeed.top +
          forestFrontBounds.height * (0.1 + 0.025 + 0.07))
    ) < 0.01,
    "tree collisions should follow the rendered forest transform"
  );

  scrollTo(810);
  scheduler.runFrame();
  assert.equal(windLayer.hidden, true, "wind should hide when the visible sky runs out");
  scrollTo(0);
  scheduler.runFrame();
  assert.equal(observedWind.state.width, 1200, "wind should measure the scene while re-entering");
  scrollTo(0);
  assert.ok(
    Math.max(...observedWind.state.glyphs.map((glyph) => Math.abs(glyph.x))) < 5000,
    "wind re-entry should not magnify glyph positions"
  );
  windToggle.dispatch("click");
  assert.equal(windLayer.hidden, true, "pausing should hide and stop the wind");
  assert.equal(windToggle.getAttribute("aria-label"), "Wind motion");
  assert.equal(windToggle.getAttribute("aria-pressed"), "false");
  scrollTo(410);
  scrollTo(0);
  windToggle.dispatch("click");
  scheduler.runFrame();
  assert.equal(windToggle.getAttribute("aria-label"), "Wind motion");
  assert.equal(windToggle.getAttribute("aria-pressed"), "true");
  assert.equal(observedWind.state.width, 1200, "resuming should keep real scene dimensions");
  document.hidden = true;
  document.dispatch("visibilitychange");
  assert.equal(windLayer.hidden, true, "hidden tabs should stop the wind");
  document.hidden = false;
  document.dispatch("visibilitychange");
  scheduler.runFrame();
  assert.equal(
    observedWind.state.width,
    1200,
    "visible tabs should resume without a collapsed size"
  );

  document.glyphWidth = 18;
  document.glyphHeight = 32;
  window.dispatch("resize");
  scheduler.runFrame();
  scheduler.runFrame();
  assert.ok(observedWind.glyphWidths.length > 0, "resize should remeasure rendered glyphs");
  assert.ok(
    observedWind.glyphWidths.at(-1).every((width) => width === 18),
    "responsive font widths should reach the simulation"
  );
  assert.ok(
    observedWind.glyphHeights.at(-1).every((height) => height === 32),
    "responsive font heights should reach the simulation"
  );
  assert.ok(
    observedWind.state.glyphs.every((glyph) => glyph.width === 18 && glyph.height === 32),
    "responsive collision radii should use current glyph dimensions"
  );
  document.transformGlyphBounds = true;
  const windTimeBeforeRotatedResizes = observedWind.state.time;
  const windPositionsBeforeRotatedResizes = observedWind.state.glyphs.map((glyph) => glyph.x);
  for (let resize = 0; resize < 3; resize += 1) {
    windLayer.children.forEach((glyph) => {
      glyph.style.transform = "translate3d(0px, 0px, 0) rotate(0.8rad)";
    });
    assert.ok(
      windLayer.children[0].getBoundingClientRect().width > document.glyphWidth + 10,
      "the resize fixture should expose a misleading rotated bounding box"
    );
    window.dispatch("resize");
    scheduler.runFrame();
    assert.ok(
      observedWind.glyphWidths.at(-1).every((width) => width === document.glyphWidth) &&
        observedWind.glyphHeights.at(-1).every((height) => height === document.glyphHeight),
      "rotated resizes should retain intrinsic glyph dimensions"
    );
  }
  assert.ok(
    observedWind.state.time > windTimeBeforeRotatedResizes &&
      observedWind.state.glyphs.some(
        (glyph, index) => glyph.x !== windPositionsBeforeRotatedResizes[index]
      ),
    "wind should keep moving through repeated rotated resizes"
  );
  assert.ok(
    observedWind.state.glyphs.every((glyph) => glyph.width === 18 && glyph.height === 32),
    "repeated rotated resizes should not stretch spacing or ridge clearance"
  );
  document.transformGlyphBounds = false;

  for (let poke = 0; poke < journey.SUN_POKES_TO_FIRE - 1; poke += 1) clickSkyCharacter();
  assert.equal(String(sunCharacter.dataset.pokes), "4");
  scene.dispatch("pointerleave");
  scrollTo(0);
  window.dispatch("resize");
  document.hidden = true;
  document.dispatch("visibilitychange");
  document.hidden = false;
  document.dispatch("visibilitychange");
  reduceMotion.setMatches(true);
  reduceMotion.setMatches(false);
  cabinCharacter.dispatch("click");
  cabinCharacter.dispatch("click");
  cabinCharacter.dispatch("click");
  routeMarker.dispatch("click");
  assert.equal(skier.classList.contains("is-skiing"), true, "the ski run should start");
  assert.equal(
    String(sunCharacter.dataset.pokes),
    "4",
    "non-volley interruption paths should preserve partial sun reactions"
  );
  for (let frame = 0; frame < 180 && skier.classList.contains("is-skiing"); frame += 1) {
    scheduler.runFrame();
  }
  assert.equal(skier.classList.contains("is-skiing"), false, "the ski run should finish");

  clickSkyCharacter();
  for (let frame = 0; frame < 80 && sunToast.hidden; frame += 1) scheduler.runFrame();
  assert.equal(sunToast.hidden, false, "the preserved fifth poke should launch a live volley");
  assert.equal(scene.classList.contains("is-sun-toasted"), true);
  assert.equal(sunStatus.textContent, "You got toasted!");
  document.hidden = true;
  document.dispatch("visibilitychange");
  document.hidden = false;
  document.dispatch("visibilitychange");
  assert.equal(sunToast.hidden, true, "visibility cancellation should clear the toast");

  const fireballsBeforeEarnedNight = document.querySelectorAll(".sun-fireball").length;
  for (let poke = 0; poke < journey.SUN_POKES_TO_FIRE; poke += 1) clickSkyCharacter();
  for (let frame = 0; frame < 1200 && !scene.classList.contains("is-sun-night"); frame += 1) {
    scene.dispatch("pointermove", {
      target: scene,
      clientX: 700 + Math.cos(frame * 0.17) * 350,
      clientY: 360 + Math.sin(frame * 0.13) * 250,
      pointerType: "mouse",
    });
    scheduler.runFrame();
  }
  assert.equal(
    scene.classList.contains("is-sun-night"),
    true,
    "dodging 15 shots should earn night"
  );
  assert.equal(
    document.querySelectorAll(".sun-fireball").length - fireballsBeforeEarnedNight,
    journey.SUN_SHOT_COUNT,
    "the earned-night path should fire all 15 shots"
  );
  assert.equal(sunStatus.textContent, "You dodged them all. Night has fallen.");
  assert.equal(sunEffects.children.length, 0, "earned night should clean up every shot");

  assert.equal(skyThemeToggle.getAttribute("aria-label"), "Night mode");
  assert.equal(skyThemeToggle.getAttribute("aria-pressed"), "true");
  skyThemeToggle.dispatch("click");
  assert.equal(skyThemeToggle.getAttribute("aria-label"), "Night mode");
  assert.equal(skyThemeToggle.getAttribute("aria-pressed"), "false");
  skyThemeToggle.dispatch("click");
  assert.equal(skyThemeToggle.getAttribute("aria-label"), "Night mode");
  assert.equal(skyThemeToggle.getAttribute("aria-pressed"), "true");
  assert.equal(scene.classList.contains("is-sun-night"), true);
  for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) clickSkyCharacter();
  assert.equal(moonFairyField.hidden, false, "five moon pokes should launch pursuit");
  scrollTo(500);
  assert.ok(scene.getBoundingClientRect().bottom > 0, "the top container should still be onscreen");
  assert.equal(moonFairyField.hidden, true, "pursuit should stop when visible sky scrolls away");
  assert.equal(scene.classList.contains("is-firefly-cursor"), false);
  assert.equal(moonAurora.hidden, true, "early departure should not earn an aurora");
  scrollTo(0);
  scheduler.runFrame();

  for (const frameRate of [30, 60, 120]) {
    for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) clickSkyCharacter();
    scene.dispatch("pointermove", {
      target: scene,
      clientX: 1050,
      clientY: 310,
      pointerType: "mouse",
    });
    const stationaryTrialStartedAt = scheduler.now;
    for (let frame = 0; frame < frameRate * 2 - 1; frame += 1) {
      scheduler.runFrame(1000 / frameRate);
    }
    assert.equal(
      scene.classList.contains("is-firefly-cursor"),
      false,
      `${frameRate}fps pursuit should not capture during the opening wander`
    );
    const trailElapsed = scheduler.now - stationaryTrialStartedAt;
    const trailProgress = Math.min(Math.max((trailElapsed - 900) / (12000 - 2800), 0), 1);
    const trailEase = trailProgress * trailProgress * (3 - 2 * trailProgress);
    assert.equal(
      moonFairyField.children[0].style.getPropertyValue("--trail-opacity"),
      (0.12 + trailEase * 0.58).toFixed(3),
      `${frameRate}fps opening wander should preserve the original trail easing`
    );
    for (
      let frame = 0;
      frame < frameRate * 6 && !scene.classList.contains("is-firefly-cursor");
      frame += 1
    ) {
      scheduler.runFrame(1000 / frameRate);
    }
    assert.equal(
      scene.classList.contains("is-firefly-cursor"),
      true,
      `${frameRate}fps stationary far pointer should be caught`
    );
    const stationaryCaptureMs = scheduler.now - stationaryTrialStartedAt;
    assert.ok(
      stationaryCaptureMs >= 5000 && stationaryCaptureMs <= 7000,
      `${frameRate}fps stationary pursuit should catch in five to seven seconds (${stationaryCaptureMs})`
    );
    assert.equal(moonAurora.hidden, true, "stationary pursuit should not earn an aurora");
    scene.dispatch("pointerleave");
    assert.equal(scene.classList.contains("is-firefly-cursor"), false);
    assert.equal(moonFairyField.hidden, true);
  }

  for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) clickSkyCharacter();
  const movingTrialStartedAt = scheduler.now;
  let movingNearestDistance = 0;
  let movingDistanceFrames = 0;
  for (let frame = 0; frame < 540 && !scene.classList.contains("is-firefly-cursor"); frame += 1) {
    const elapsedSeconds = (scheduler.now - movingTrialStartedAt) / 1000;
    const angle = (Math.PI * 2 * elapsedSeconds) / 6.8;
    const pointer = {
      x: 860 + Math.cos(angle) * 132,
      y: 340 + Math.sin(angle) * 128,
    };
    scene.dispatch("pointermove", {
      target: scene,
      clientX: pointer.x,
      clientY: pointer.y,
      pointerType: "mouse",
    });
    scheduler.runFrame();
    if (elapsedSeconds >= 4) {
      const nearest = Math.min(
        ...moonFairyField.children.map((fairy) => {
          const point = translatedPoint(fairy);
          return Math.hypot(point.x - pointer.x, point.y - pointer.y);
        })
      );
      movingNearestDistance += nearest;
      movingDistanceFrames += 1;
    }
  }
  assert.equal(
    scene.classList.contains("is-firefly-cursor"),
    true,
    "the active chase should catch a moderately moving pointer"
  );
  assert.ok(
    movingNearestDistance / movingDistanceFrames < 70,
    "the active chase should stay close to a moderately moving pointer"
  );
  scene.dispatch("pointerleave");
  assert.equal(moonFairyField.hidden, true);

  for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) clickSkyCharacter();
  const dodgeStartedAt = scheduler.now;
  assert.equal(moonFairyField.hidden, false, "five moon pokes should launch pursuit");
  assert.equal(moonFairyField.children.length, 13);
  const firstFairy = moonFairyField.children[0];
  assert.equal(firstFairy.children[0].classList.contains("moon-fairy-trail"), true);
  assert.equal(
    sunCharacter.classList.contains("is-moon-angry"),
    true,
    "the moon should stay angry when pursuit begins"
  );
  clickSkyCharacter();
  assert.equal(
    moonFairyField.children[0],
    firstFairy,
    "active pursuit should ignore repeated launch"
  );
  scene.dispatch("pointerleave", { relatedTarget: windToggle });
  windToggle.dispatch("click");
  scheduler.runFrame();
  assert.equal(
    moonFairyField.hidden,
    false,
    "leaving for the wind control should preserve pursuit"
  );
  assert.equal(moonFairyField.children[0], firstFairy);
  assert.equal(
    sunCharacter.classList.contains("is-moon-angry"),
    true,
    "pointer exit plus pausing wind should not interrupt the moon chase"
  );
  windToggle.dispatch("click");
  let previousFairyPoint = null;
  let earlyFairyDistance = 0;
  let earlyFairyFrames = 0;
  let lateFairyDistance = 0;
  let lateFairyFrames = 0;
  for (let frame = 0; frame < 760 && moonAurora.hidden; frame += 1) {
    const elapsedSeconds = (scheduler.now - dodgeStartedAt) / 1000;
    const angle = (Math.PI * 2 * elapsedSeconds) / 2.1;
    const target = {
      x: 865 + Math.cos(angle) * 260,
      y: 335 + Math.sin(angle) * 225,
    };
    scene.dispatch("pointermove", {
      target: scene,
      clientX: target.x,
      clientY: target.y,
      pointerType: "mouse",
    });
    scheduler.runFrame();
    const point = translatedPoint(firstFairy);
    if (point && previousFairyPoint) {
      const distance = Math.hypot(point.x - previousFairyPoint.x, point.y - previousFairyPoint.y);
      if (frame >= 30 && frame < 90) {
        earlyFairyDistance += distance;
        earlyFairyFrames += 1;
      }
      if (frame >= 540 && frame < 600) {
        lateFairyDistance += distance;
        lateFairyFrames += 1;
      }
    }
    previousFairyPoint = point;
    if (frame === 600) {
      assert.equal(
        sunCharacter.classList.contains("is-moon-angry"),
        true,
        "the moon should remain angry late in an active chase"
      );
    }
    if (frame === 690) {
      assert.equal(moonAurora.hidden, true, "the aurora should wait for the full pursuit");
    }
  }
  assert.ok(
    lateFairyDistance / lateFairyFrames > (earlyFairyDistance / earlyFairyFrames) * 1.35,
    "fairies should accelerate as they home"
  );
  assert.equal(moonAurora.hidden, false, "a full dodge should reveal the aurora");
  assert.ok(
    scheduler.now - dodgeStartedAt >= 12000,
    "the reward should follow two seconds of wandering and ten seconds of pursuit"
  );
  assert.equal(moonAurora.classList.contains("is-visible"), true);
  assert.equal(moonFairyField.classList.contains("is-aurora-departure"), true);
  assert.equal(sunCharacter.classList.contains("is-moon-angry"), false);
  assert.equal(
    scene.classList.contains("is-sun-night"),
    true,
    "the aurora should leave night active"
  );
  assert.equal(scene.classList.contains("is-firefly-cursor"), false);
  assert.equal(
    sunStatus.textContent,
    "You slipped away. The moon fairies paint an aurora before drifting home."
  );
  const rewardingFairyCount = moonFairyField.children.length;
  const rewardingFairy = moonFairyField.children[0];
  scene.dispatch("pointerleave");
  assert.equal(moonAurora.hidden, false, "pointer departure should preserve an earned aurora");
  assert.equal(
    moonFairyField.classList.contains("is-aurora-departure"),
    true,
    "pointer departure should preserve the earned fairy departure"
  );
  assert.equal(moonFairyField.children.length, rewardingFairyCount);
  assert.equal(moonFairyField.children[0], rewardingFairy);
  for (let frame = 0; frame < 240; frame += 1) scheduler.runFrame();
  assert.equal(moonAurora.hidden, true, "the aurora should clean itself up");
  assert.equal(moonFairyField.hidden, true, "rewarding fairies should finish their departure");

  for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) clickSkyCharacter();
  assert.equal(moonFairyField.hidden, false, "pursuit should replay after an aurora");
  assert.equal(moonFairyField.children.length, 13);
  const captureFairy = moonFairyField.children[0];
  clickSkyCharacter();
  assert.equal(
    moonFairyField.children[0],
    captureFairy,
    "active pursuit should ignore repeated launch"
  );
  const pursuitStartedAt = scheduler.now;
  for (let frame = 0; frame < 180; frame += 1) {
    scene.dispatch("pointermove", {
      target: scene,
      clientX: frame % 2 ? 1080 : 860,
      clientY: frame % 4 < 2 ? 110 : 640,
      pointerType: "mouse",
    });
    scheduler.runFrame();
  }
  assert.equal(
    scene.classList.contains("is-firefly-cursor"),
    false,
    "a moving pointer should be able to dodge pursuit"
  );
  scene.dispatch("pointermove", {
    target: scene,
    clientX: 600,
    clientY: 313,
    pointerType: "mouse",
  });
  for (let frame = 0; frame < 540 && !scene.classList.contains("is-firefly-cursor"); frame += 1) {
    scheduler.runFrame();
  }
  assert.equal(
    scene.classList.contains("is-firefly-cursor"),
    true,
    "stationary pointer should be caught"
  );
  assert.ok(
    scheduler.now - pursuitStartedAt < 12000,
    "fairies should converge before pursuit expires"
  );
  assert.equal(moonFirefly.hidden, false);
  assert.equal(moonFairyField.classList.contains("is-companions"), true);
  assert.equal(sunCharacter.classList.contains("is-moon-angry"), false);
  assert.equal(moonAurora.hidden, true, "capture should not earn an aurora");
  scrollTo(500);
  assert.equal(
    scene.classList.contains("is-firefly-cursor"),
    false,
    "scrolling companions out of the visible sky should restore the cursor"
  );
  assert.equal(moonFairyField.hidden, true);
  assert.equal(moonFairyField.children.length, 0);
  assert.equal(moonAurora.hidden, true);
  scrollTo(0);
  scheduler.runFrame();

  for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) clickSkyCharacter();
  assert.equal(moonFairyField.children.length, 13, "fairy pursuit should replay after reset");
  skyThemeToggle.dispatch("click");
  assert.equal(skyThemeToggle.getAttribute("aria-pressed"), "false");
  assert.equal(moonFairyField.hidden, true, "day switching should cancel pursuit");
  assert.equal(moonAurora.hidden, true, "switching should not reward a cancelled pursuit");
  skyThemeToggle.dispatch("click");
  for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) clickSkyCharacter();
  document.hidden = true;
  document.dispatch("visibilitychange");
  assert.equal(moonFairyField.hidden, true, "tab hiding should cancel pursuit");
  assert.equal(scene.classList.contains("is-firefly-cursor"), false);
  assert.equal(moonAurora.hidden, true, "tab hiding should not reward a cancelled pursuit");
  document.hidden = false;
  document.dispatch("visibilitychange");

  for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) clickSkyCharacter();
  scene.dispatch("pointerleave");
  assert.equal(moonFairyField.hidden, true, "pointer departure should cancel pursuit");
  assert.equal(moonAurora.hidden, true, "interruption should not earn an aurora");

  for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) touchSkyCharacter();
  assert.equal(moonFairyField.classList.contains("is-static"), true);
  assert.equal(
    moonAurora.hidden,
    true,
    "touch payoff should stay static rather than award an aurora"
  );
  scrollTo(810);
  assert.equal(moonFairyField.hidden, true);
  scrollTo(0);

  reduceMotion.setMatches(true);
  for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) {
    sunCharacter.dispatch("keydown", { key: "Enter", repeat: false });
  }
  assert.equal(moonFairyField.classList.contains("is-static"), true);
  scrollTo(810);
  assert.equal(moonFairyField.hidden, true, "static fairies should stop with the visible sky");
  assert.equal(moonFairyField.children.length, 0);
  scrollTo(0);
  helloRoom.dispatch("focus");
  assert.equal(helloRoom.classList.contains("is-active"), true);
  profileLift.dispatch("click");
  assert.equal(profileLift.getAttribute("aria-disabled"), "true");
  recentRoom.dispatch("focus");
  await drainTimers();
  assert.equal(profileLift.getAttribute("aria-disabled"), "false");
  assert.equal(profileCavern.classList.contains("has-profile-salamander"), true);
  assert.equal(
    recentRoom.classList.contains("is-active"),
    true,
    "queued cart move should finish after lift"
  );
  assert.equal(profileCavern.style.getPropertyValue("--cart-x"), "76%");
  profileLift.dispatch("click");
  profileLift.dispatch("click");
  await drainTimers();
  assert.equal(
    profileLift.getAttribute("aria-disabled"),
    "false",
    "repeated lift use should recover"
  );
  profileLift.dispatch("click");
  helloRoom.dispatch("focus");
  window.dispatch("resize");
  await drainTimers();
  assert.equal(
    profileLift.getAttribute("aria-disabled"),
    "false",
    "resize should cancel and unlock lift"
  );
  assert.equal(helloRoom.classList.contains("is-active"), true);
  reduceMotion.setMatches(false);
  recentRoom.dispatch("focus");
  profileLift.dispatch("click");
  assert.equal(
    profileLiftStatus.textContent,
    "The mine lift is waiting for the cart to clear.",
    "lift should defer while the cart is moving"
  );
  await drainTimers();
  assert.equal(recentRoom.classList.contains("is-active"), true);

  assert.equal(aquiferLeft.classList.contains("is-visible"), true);
  assert.equal(aquiferRight.classList.contains("is-visible"), true);
  assert.doesNotMatch(html, /aquifer-scene/);
  assert.equal(
    [...html.matchAll(/<div class="project">\s*<div class="aquifer-details/g)].length,
    2,
    "aquifer details should be direct children of project panels"
  );
  assert.equal([...html.matchAll(/class="aquifer-details/g)].length, 2);
  assert.match(css, /\.aquifer-details \{[\s\S]*?width: 22%;/);
  assert.match(css, /\.aquifer-details \{[\s\S]*?pointer-events: none;/);
  assert.equal([...html.matchAll(/class="aquifer-cavefish\b/g)].length, 7);
  assert.equal([...html.matchAll(/class="aquifer-rock-shelf"/g)].length, 0);
  assert.equal([...html.matchAll(/class="aquifer-plant\b/g)].length, 0);
  assert.doesNotMatch(css, /aquifer-rock-shelf|aquifer-plant|aquifer-fish-drift/);
  assert.match(
    css,
    /\.aquifer-cavefish \{[\s\S]*?transform: translate3d\(var\(--fish-shift-x\), var\(--fish-shift-y\), 0\)[\s\S]*?scale\(var\(--fish-scale\)\);/
  );
  assert.equal([...html.matchAll(/class="blue-salamander(?:\s|")/g)].length, 2);
  assert.equal([...html.matchAll(/class="blue-salamander-leg(?:\s|")/g)].length, 8);
  assert.equal([...html.matchAll(/class="blue-salamander-spots"/g)].length, 2);
  const aquiferMarkup = [
    ...html.matchAll(/<div class="aquifer-details[^"]*" aria-hidden="true">([\s\S]*?)<\/div>/g),
  ];
  assert.equal(aquiferMarkup.length, 2);
  aquiferMarkup.forEach((detail) => {
    assert.doesNotMatch(detail[1], /<(?:a|p|h[1-6])\b/);
  });
  assert.match(
    css,
    /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.aquifer-details\.is-visible \.aquifer-bubble \{[\s\S]*?animation: none;/
  );

  assert.ok(allFish.every((fish) => fishShiftDistance(fish) === 0));
  const idleFrameCount = scheduler.frames.size;
  const totalFishBoundsReads = () =>
    allFish.reduce((total, fish) => total + fish.boundsReadCount, 0);
  const totalFishOffsetWrites = () =>
    allFish.reduce((total, fish) => total + fish.offsetWriteCount, 0);

  const distantBoundsReads = totalFishBoundsReads();
  const distantOffsetWrites = totalFishOffsetWrites();
  window.dispatch("pointermove", { clientX: 600, clientY: 120, pointerType: "mouse" });
  assert.equal(
    totalFishBoundsReads(),
    distantBoundsReads,
    "a distant pointer should not measure either fish school"
  );
  assert.equal(
    totalFishOffsetWrites(),
    distantOffsetWrites,
    "a distant pointer should not write fish offsets"
  );
  assert.equal(
    scheduler.frames.size,
    idleFrameCount,
    "a distant pointer should not schedule fish animation"
  );
  leaveDocument();

  aquiferTop = window.innerHeight + 100;
  const offscreenBoundsReads = totalFishBoundsReads();
  const offscreenOffsetWrites = totalFishOffsetWrites();
  window.dispatch("pointermove", { clientX: 210, clientY: 480, pointerType: "mouse" });
  assert.equal(
    totalFishBoundsReads(),
    offscreenBoundsReads,
    "offscreen schools should not measure individual fish"
  );
  assert.equal(
    totalFishOffsetWrites(),
    offscreenOffsetWrites,
    "offscreen schools should not write fish offsets"
  );
  assert.equal(
    scheduler.frames.size,
    idleFrameCount,
    "offscreen schools should not schedule fish animation"
  );
  aquiferTop = 410;
  leaveDocument();

  const rapidBoundsReads = totalFishBoundsReads();
  window.dispatch("pointermove", { clientX: 210, clientY: 480, pointerType: "mouse" });
  assert.equal(
    totalFishBoundsReads() - rapidBoundsReads,
    leftFish.length,
    "a nearby pointer should measure only its visible school"
  );
  scheduler.runFrame(8);
  const secondRapidBoundsReads = totalFishBoundsReads();
  window.dispatch("pointermove", { clientX: 215, clientY: 480, pointerType: "mouse" });
  assert.equal(
    totalFishBoundsReads() - secondRapidBoundsReads,
    leftFish.length,
    "sub-16ms movement should still measure only the nearby school"
  );
  for (let frame = 0; frame < 12; frame += 1) scheduler.runFrame(8);
  assert.ok(
    Math.max(...leftFish.map(fishShiftDistance)) > 8,
    "sub-16ms pointer movement should trigger visible scatter"
  );
  assert.ok(
    rightFish.every((fish) => fish.offsetWriteCount === 0),
    "a nearby left-school pointer should not animate the right school"
  );
  leaveDocument();
  for (let frame = 0; frame < 180; frame += 1) scheduler.runFrame(8);
  assert.ok(allFish.every((fish) => fishShiftDistance(fish) < 0.1));
  assert.equal(scheduler.frames.size, idleFrameCount);

  const leftHomes = leftFish.map(fishCenter);
  const rightHomes = rightFish.map(fishCenter);
  window.dispatch("pointermove", { clientX: 210, clientY: 480, pointerType: "mouse" });
  scheduler.runFrame(16);
  const leftPointer = { x: 330, y: 480 };
  window.dispatch("pointermove", {
    clientX: leftPointer.x,
    clientY: leftPointer.y,
    pointerType: "mouse",
  });
  for (let frame = 0; frame < 12; frame += 1) scheduler.runFrame(16);
  assert.ok(
    Math.max(...leftFish.map(fishShiftDistance)) > 10,
    "quick nearby movement should visibly scatter the left school"
  );
  assert.ok(
    leftFish.filter((fish, index) => {
      const shift = fishShift(fish);
      return (
        shift.x * (leftHomes[index].x - leftPointer.x) +
          shift.y * (leftHomes[index].y - leftPointer.y) >
        0
      );
    }).length >= 3,
    "left-school fish should scatter away from the moving pointer"
  );
  assert.ok(
    rightFish.every((fish) => fishShiftDistance(fish) < 0.1),
    "left-school movement should stay local"
  );

  for (let frame = 0; frame < 60; frame += 1) scheduler.runFrame(16);
  assert.ok(
    leftFish.filter((fish, index) => {
      const shift = fishShift(fish);
      return (
        shift.x * (leftPointer.x - leftHomes[index].x) +
          shift.y * (leftPointer.y - leftHomes[index].y) >
        0
      );
    }).length >= 3,
    "a still pointer should draw the left school closer"
  );
  assert.ok(minimumFishDistance(leftFish) > 12, "the approaching left school should not pile up");

  const rightPointer = { x: 900, y: 480 };
  window.dispatch("pointermove", {
    clientX: rightPointer.x,
    clientY: rightPointer.y,
    pointerType: "mouse",
  });
  for (let frame = 0; frame < 12; frame += 1) scheduler.runFrame(16);
  assert.ok(
    Math.max(...rightFish.map(fishShiftDistance)) > 10,
    "quick nearby movement should visibly scatter the right school"
  );
  assert.ok(
    rightFish.filter((fish, index) => {
      const shift = fishShift(fish);
      return (
        shift.x * (rightHomes[index].x - rightPointer.x) +
          shift.y * (rightHomes[index].y - rightPointer.y) >
        0
      );
    }).length >= 2,
    "right-school fish should scatter away from the moving pointer"
  );

  for (let frame = 0; frame < 60; frame += 1) scheduler.runFrame(16);
  assert.ok(
    rightFish.filter((fish, index) => {
      const shift = fishShift(fish);
      return (
        shift.x * (rightPointer.x - rightHomes[index].x) +
          shift.y * (rightPointer.y - rightHomes[index].y) >
        0
      );
    }).length >= 2,
    "a still pointer should draw the right school closer"
  );
  assert.ok(minimumFishDistance(rightFish) > 12, "the approaching right school should not pile up");

  document.dispatch("pointerout", { relatedTarget: aquiferRight });
  scheduler.runFrame(16);
  assert.ok(
    Math.max(...rightFish.map(fishShiftDistance)) > 5,
    "moving between document elements should not regroup the fish"
  );
  leaveDocument();
  for (let frame = 0; frame < 90; frame += 1) scheduler.runFrame(16);
  assert.ok(
    allFish.every((fish) => fishShiftDistance(fish) < 0.1),
    "pointer departure should smoothly regroup both schools"
  );
  assert.equal(
    scheduler.frames.size,
    idleFrameCount,
    "settled fish should release their animation frame"
  );

  reduceMotion.setMatches(true);
  window.dispatch("pointermove", { clientX: 210, clientY: 480, pointerType: "mouse" });
  scheduler.runFrame(16);
  window.dispatch("pointermove", { clientX: 330, clientY: 480, pointerType: "mouse" });
  for (let frame = 0; frame < 12; frame += 1) scheduler.runFrame(16);
  assert.ok(
    allFish.every((fish) => fishShiftDistance(fish) === 0),
    "reduced motion should keep fish at rest"
  );
  reduceMotion.setMatches(false);

  window.innerWidth = 700;
  window.dispatch("resize");
  window.dispatch("pointermove", { clientX: 210, clientY: 480, pointerType: "mouse" });
  scheduler.runFrame(16);
  window.dispatch("pointermove", { clientX: 330, clientY: 480, pointerType: "mouse" });
  for (let frame = 0; frame < 12; frame += 1) scheduler.runFrame(16);
  assert.ok(
    allFish.every((fish) => fishShiftDistance(fish) === 0),
    "compact screens should keep hidden fish at rest"
  );
  window.innerWidth = 1200;
  window.dispatch("resize");

  window.dispatch("pointermove", { clientX: 210, clientY: 480, pointerType: "mouse" });
  scheduler.runFrame(16);
  window.dispatch("pointermove", { clientX: 330, clientY: 480, pointerType: "mouse" });
  for (let frame = 0; frame < 12; frame += 1) scheduler.runFrame(16);
  assert.ok(Math.max(...leftFish.map(fishShiftDistance)) > 10);
  window.dispatch("scroll");
  assert.ok(
    allFish.every((fish) => fishShiftDistance(fish) === 0),
    "scrolling away should stop and reset fish motion"
  );

  const localReferences = [...html.matchAll(/(?:href|src)="([^"]+)"/g)]
    .map((match) => match[1])
    .filter(
      (reference) =>
        !reference.startsWith("http") &&
        !reference.startsWith("mailto:") &&
        !reference.startsWith("#")
    );

  localReferences.forEach((reference) => {
    const cleanReference = reference.split("#")[0].split("?")[0];
    assert.ok(
      fs.existsSync(path.resolve(sandboxRoot, cleanReference)),
      `missing local reference: ${reference}`
    );
  });

  const cssReferences = [...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)]
    .map((match) => match[1])
    .filter((reference) => !reference.startsWith("data:") && !reference.startsWith("http"));

  cssReferences.forEach((reference) => {
    assert.ok(
      fs.existsSync(path.resolve(sandboxRoot, "css", reference)),
      `missing CSS reference: ${reference}`
    );
  });

  assert.equal(subTitle.textContent, "");
};

run();
