const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const journey = require("../src/journey-state.js");

const sandboxRoot = path.resolve(path.dirname(require.resolve("../src/journey-state.js")), "..");
const html = fs.readFileSync(path.join(sandboxRoot, "index.html"), "utf8");
const css = fs.readFileSync(path.join(sandboxRoot, "css/style.css"), "utf8");
const app = fs.readFileSync(path.join(sandboxRoot, "src/app.js"), "utf8");

assert.equal(journey.SUN_POKES_TO_FIRE, 5);
assert.equal(journey.SUN_SHOT_COUNT, 15);
assert.equal(journey.MOON_POKES_TO_FAIRIES, 5);
assert.ok(html.indexOf('src="src/journey-state.js"') < html.indexOf('src="src/app.js"'));
assert.match(html, /class="nav-link sky-theme-toggle"[\s\S]*aria-pressed="false"/);
assert.match(html, /class="moon-fairy-field"[\s\S]*class="moon-firefly"/);
assert.match(app, /skyThemeToggle\?\.addEventListener\("click", \(\) => setNightMode/);
assert.match(app, /journey\.pokeMoon\(journeyState, \{ staticPayoff \}\)/);
assert.match(app, /journey\.captureFairies\(journeyState\)/);
assert.match(app, /pointerleave[\s\S]*cancelMoonFairies/);
assert.match(app, /visibilitychange[\s\S]*cancelMoonFairies/);
assert.match(app, /nextState === skierStates\.running\) cancelMoonFairies/);

assert.match(html, /class="profile-shaft"[\s\S]*id="profile-lift-status"/);
assert.match(html, /class="blue-salamander profile-lift-salamander"/);
assert.match(app, /journey\.beginMineLift\(journeyState, profileCartState\.isMoving\)/);
assert.match(app, /journey\.turnMineLift\(journeyState\)/);
assert.match(app, /journey\.finishMineLift\(journeyState\)/);
assert.match(app, /if \(journeyState\.mine\.cartLocked\)/);
assert.match(css, /\.profile-mine-cart \{[\s\S]*?z-index: 4;/);
assert.match(css, /\.profile-room \{[\s\S]*?z-index: 5;/);

assert.match(html, /class="aquifer-details"[\s\S]*class="blue-salamander aquifer-salamander"/);
assert.match(css, /\.aquifer-details \{[\s\S]*?pointer-events: none;/);
assert.match(css, /\.project \{[\s\S]*?z-index: 2;/);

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
