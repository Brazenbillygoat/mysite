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

  get offsetHeight() {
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
    const source = typeof this._rect === "function" ? this._rect() : this._rect || {};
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
const skyThemeToggle = createElement(".sky-theme-toggle", {
  tagName: "button",
  className: "sky-theme-toggle",
});
skyThemeToggle.setAttribute("aria-pressed", "false");
const moonFairyField = createElement(".moon-fairy-field", {
  className: "moon-fairy-field",
});
moonFairyField.hidden = true;
const moonFirefly = createElement(".moon-firefly", { className: "moon-firefly" });
moonFirefly.hidden = true;
const sunCharacter = createElement(".sun-character", {
  className: "scene-layer sun-character",
  dataset: {
    xStart: "0",
    xEnd: "20rem",
    yStart: "0",
    yEnd: "100rem",
    scaleStart: "1",
    scaleEnd: "5",
  },
  rect: scrollingRect(150, 130, 100, 100),
});
sunCharacter.setAttribute("role", "button");
const leftPupil = new MockElement(document, { className: "sun-pupil" });
const rightPupil = new MockElement(document, { className: "sun-pupil" });
sunCharacter.append(leftPupil, rightPupil);
const sunEffects = createElement(".sun-effects", { className: "sun-effects" });
const sunAim = createElement(".sun-aim", { className: "sun-aim" });
sunAim.hidden = true;
const sunToast = createElement(".sun-toast", { className: "sun-toast" });
sunToast.hidden = true;
const sunStatus = createElement(".sun-status", { className: "sun-status" });
const cabinCharacter = createElement(".cabin-character", { className: "cabin-character" });
const skier = createElement(".mountain-skier", { className: "mountain-skier" });
const skiStatus = createElement(".ski-status", { className: "ski-status" });
const mountainStage = createElement(".mountain-stage", {
  className: "mountain-stage",
  rect: scrollingRect(250, 220, 700, 500),
});
const forestLine = createElement(".forest-line", {
  className: "forest-line",
  rect: scrollingRect(0, 675, 1200, 325),
});
const profileCavern = createElement(".profile-cavern", { className: "profile-cavern" });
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
const aquiferLeft = new MockElement(document, {
  className: "aquifer-details aquifer-details-left",
});
const aquiferRight = new MockElement(document, {
  className: "aquifer-details aquifer-details-right",
});

scene.append(
  windLayer,
  windToggle,
  skyThemeToggle,
  moonFairyField,
  moonFirefly,
  sunCharacter,
  sunEffects,
  sunAim,
  sunToast,
  sunStatus,
  cabinCharacter,
  skier,
  skiStatus,
  mountainStage,
  forestLine
);
profileCavern.append(profileLift, profileLiftStatus, helloRoom, recentRoom);
document.setSelector(".scene-layer[data-x-start]", [sunCharacter]);
document.setSelector(".sun-pupil", [leftPupil, rightPupil]);
document.setSelector(".route-marker", []);
document.setSelector("[data-lift-cable-segment]", []);
document.setSelector(".profile-room[data-room]", [helloRoom, recentRoom]);
document.setSelector(".profile-room-hello", helloRoom);
document.setSelector("[data-tidy-item]", []);
document.setSelector(".aquifer-details", [aquiferLeft, aquiferRight]);

const observedWind = { state: null, resizeWidths: [] };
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
};
window.window = window;
window.document = document;

const jquery = (target) =>
  target === document ? { ready: (callback) => callback() } : { magnificPopup: () => undefined };
const context = vm.createContext({
  $: jquery,
  document,
  getComputedStyle: () => ({ fontSize: "16px" }),
  Math,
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
const clickMoon = () =>
  scene.dispatch("click", {
    target: sunCharacter,
    clientX: 200,
    clientY: 180,
    pointerType: "mouse",
    detail: 1,
  });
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
  assert.equal(observedWind.state.width, 1200, "wind should start at the scene width");
  scheduler.runFrame();
  scrollTo(410);
  scrollTo(810);
  assert.equal(windLayer.hidden, true, "wind should hide when the visible sky runs out");
  scrollTo(0);
  assert.equal(observedWind.state.width, 1200, "wind should measure the scene while re-entering");
  scrollTo(0);
  assert.ok(
    Math.max(...observedWind.state.glyphs.map((glyph) => Math.abs(glyph.x))) < 5000,
    "wind re-entry should not magnify glyph positions"
  );
  windToggle.dispatch("click");
  assert.equal(windLayer.hidden, true, "pausing should hide and stop the wind");
  scrollTo(410);
  scrollTo(0);
  windToggle.dispatch("click");
  scheduler.runFrame();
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

  assert.equal(skyThemeToggle.getAttribute("aria-pressed"), "false");
  skyThemeToggle.dispatch("click");
  assert.equal(skyThemeToggle.getAttribute("aria-pressed"), "true");
  assert.equal(scene.classList.contains("is-sun-night"), true);
  for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) clickMoon();
  assert.equal(moonFairyField.hidden, false, "five moon pokes should launch pursuit");
  assert.equal(moonFairyField.children.length, 13);
  const firstFairy = moonFairyField.children[0];
  clickMoon();
  assert.equal(
    moonFairyField.children[0],
    firstFairy,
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
  scene.dispatch("pointerleave");
  assert.equal(
    scene.classList.contains("is-firefly-cursor"),
    false,
    "leaving should restore the cursor"
  );
  assert.equal(moonFairyField.hidden, true);
  assert.equal(moonFairyField.children.length, 0);

  for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) clickMoon();
  assert.equal(moonFairyField.children.length, 13, "fairy pursuit should replay after reset");
  skyThemeToggle.dispatch("click");
  assert.equal(skyThemeToggle.getAttribute("aria-pressed"), "false");
  assert.equal(moonFairyField.hidden, true, "day switching should cancel pursuit");
  skyThemeToggle.dispatch("click");
  for (let poke = 0; poke < journey.MOON_POKES_TO_FAIRIES; poke += 1) clickMoon();
  document.hidden = true;
  document.dispatch("visibilitychange");
  assert.equal(moonFairyField.hidden, true, "tab hiding should cancel pursuit");
  assert.equal(scene.classList.contains("is-firefly-cursor"), false);
  document.hidden = false;
  document.dispatch("visibilitychange");

  const reduceMotion = mediaQueries.get("(prefers-reduced-motion: reduce)");
  reduceMotion.setMatches(true);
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
