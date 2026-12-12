// test/brightness-field.test.js
// In short: The brightness setting, as on the Appearance tab
//
// A module or theme setting declared as "type": "brightness" (unreleased,
// after 2.0.2). See core/brightness-field.js.
//
//   - What a settings file says is cleaned: a default from -50 to 50 or none
//   - The value is always a whole number from -50 to 50: held there on the
//     way in (saving) and the way out (defaults), and anything that isn't a
//     number counts as not set, so it's Original
//   - It's drawn like Picture brightness on Appearance, by the same function
//     in the admin face and the wizard: the name with its reading, then the
//     slider, and no second label above it
//   - The reading and what a screen reader says follow the knob
//   - Its range is the backdrop's own, so the two can't drift apart
//
// The module and the theme here are written by the test.

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const { resetState, waitForPort, signIn, modulesDir, themesDir } = helpers;
const faceStore = require("../core/face-store");
const moduleConfig = require("../core/module-config");
const themeLoader = require("../core/theme-loader");
const backdrop = require("../core/backdrop");
const { usableFields } = require("../core/schema-fields");
const bright = require("../core/brightness-field");
const { WIDGET_FORM_SCRIPT } = require("../core/widget-form");
const theme = require("../core/ui-theme");

const ADMIN = 3000;
const WIZARD = 3999;
const MODULE = "bf-module";
const THEME = "bf-theme";
let cookie;

function escape(text) {
	return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function writeFixtures() {
	const moduleDir = path.join(modulesDir, MODULE);
	fs.mkdirSync(moduleDir, { recursive: true });
	fs.writeFileSync(path.join(moduleDir, "module.json"), JSON.stringify({ name: "Bright", description: "Has a brightness" }));
	fs.writeFileSync(
		path.join(moduleDir, "settings.json"),
		JSON.stringify({ settings: [{ key: "glow", type: "brightness", label: "Glow", default: -10 }] })
	);
	fs.writeFileSync(path.join(moduleDir, "index.js"), "module.exports = async function () { return { content: [] }; };\n");

	const themeDir = path.join(themesDir, THEME);
	fs.mkdirSync(themeDir, { recursive: true });
	fs.writeFileSync(path.join(themeDir, "index.html"), "<html><body></body></html>");
	fs.writeFileSync(path.join(themeDir, "theme.json"), JSON.stringify({ name: "BF Theme" }));
	fs.writeFileSync(
		path.join(themeDir, "settings.json"),
		JSON.stringify({ settings: [{ key: "wallpaperBrightness", type: "brightness", label: "Wallpaper brightness" }] })
	);
}

test.after(() => {
	fs.rmSync(path.join(modulesDir, MODULE), { recursive: true, force: true });
	fs.rmSync(path.join(themesDir, THEME), { recursive: true, force: true });
});

async function get(port, address) {
	const response = await fetch(`http://127.0.0.1:${port}${address}`, { headers: { cookie } });
	return { status: response.status, html: await response.text() };
}

// --- What a file says, and the value -------------------------------------------

test("a settings file: a default from -50 to 50, or none", () => {
	const [kept, outside, wrong] = usableFields("Brightness test", [
		{ key: "a", type: "brightness", default: -20.4 },
		{ key: "b", type: "brightness", default: 90 },
		{ key: "c", type: "brightness", default: "dim" }
	]);

	assert.equal(kept.default, -20, "a whole number");
	assert.equal(outside.default, 50, "held to the brightest");
	assert.ok(!("default" in wrong), "not a number: no default, so Original");
});

test("the value: a whole number from -50 to 50, Original when there's nothing usable", () => {
	assert.equal(bright.brightnessNumber("-20"), -20);
	assert.equal(bright.brightnessNumber(-80), -50);
	assert.equal(bright.brightnessNumber(80), 50);
	assert.equal(bright.brightnessNumber(12.6), 13);
	for (const nothing of ["", null, undefined, "dim", NaN, false]) {
		assert.equal(bright.brightnessNumber(nothing), null, String(nothing));
	}

	assert.equal(bright.brightnessValue({}, undefined), 0, "Original");
	assert.equal(bright.brightnessValue({ default: -10 }, undefined), -10, "its default");
	assert.equal(bright.brightnessValue({ default: -10 }, "nonsense"), -10);
	assert.equal(bright.brightnessValue({}, 70), 50);
});

test("the reading: the Appearance tab's own words", () => {
	assert.equal(bright.brightnessWords(0), "Original");
	assert.equal(bright.brightnessWords(-20), "20% darker");
	assert.equal(bright.brightnessWords(15), "15% brighter");
});

test("the same range as the backdrop's Picture brightness", () => {
	assert.equal(backdrop.BRIGHTNESS_LEAST, bright.BRIGHTNESS_LEAST);
	assert.equal(backdrop.BRIGHTNESS_MOST, bright.BRIGHTNESS_MOST);
	assert.equal(bright.BRIGHTNESS_LEAST, -50);
	assert.equal(bright.BRIGHTNESS_MOST, 50);
});

// --- Saving and defaults ----------------------------------------------------------

test("a module and a theme: defaults and what a form sends become -50 to 50", () => {
	writeFixtures();

	assert.deepEqual(moduleConfig.applyDefaults(MODULE, {}), { glow: -10 });
	assert.deepEqual(moduleConfig.applyDefaults(MODULE, { glow: 300 }), { glow: 50 });
	assert.deepEqual(moduleConfig.cleanConfig(MODULE, { glow: "-35" }), { glow: -35 });
	assert.deepEqual(moduleConfig.cleanConfig(MODULE, { glow: "" }), {}, "nothing usable isn't kept");

	assert.deepEqual(themeLoader.applyDefaults(THEME, {}), { wallpaperBrightness: 0 });
	assert.deepEqual(themeLoader.applyDefaults(THEME, { wallpaperBrightness: "-25" }), { wallpaperBrightness: -25 });
	assert.deepEqual(themeLoader.cleanConfig(THEME, { wallpaperBrightness: "-99" }), { wallpaperBrightness: -50 });
	assert.deepEqual(themeLoader.cleanConfig(THEME, { wallpaperBrightness: "bright" }), {});
});

// --- How it's drawn ----------------------------------------------------------------

test("drawn like Picture brightness: the name with its reading, then the slider", () => {
	const html = bright.brightnessFieldHtml({ key: "wb", label: "Wallpaper brightness" }, -20, "theme", escape);

	assert.ok(html.startsWith('<div class="brightness-field"><div class="slider-head"><label>Wallpaper brightness <span class="muted brightness-reading">20% darker</span></label></div>'));
	assert.ok(html.includes('<input type="range" min="-50" max="50" step="1" data-key="wb" data-scope="theme" data-type="brightness" value="-20"'));
	assert.ok(html.includes('aria-valuetext="20% darker"'));
	assert.ok(html.includes("--fill:30%"), "the filled part up to the knob");

	assert.ok(bright.brightnessFieldHtml({ key: "x" }, undefined, "module", escape).includes(">Original</span>"));
	assert.ok(bright.brightnessFieldHtml({ key: "x", default: 10 }, "", "module", escape).includes('value="10"'));
});

test("drawn in the wizard by the same function, which works on its own there", () => {
	assert.ok(WIDGET_FORM_SCRIPT.includes(bright.brightnessFieldHtml.toString()), "the wizard gets its source");
	assert.ok(WIDGET_FORM_SCRIPT.includes('field.type === "brightness"'));

	const alone = vm.runInNewContext(`(${bright.brightnessFieldHtml.toString()})`);
	const field = { key: "wb", label: "Wallpaper brightness", default: -5 };
	for (const value of [-50, 0, 50, undefined, "7", 90]) {
		assert.equal(alone(field, value, "theme", escape), bright.brightnessFieldHtml(field, value, "theme", escape), String(value));
	}
});

test("the reading follows the knob, and a screen reader hears it", () => {
	const said = {};
	const reading = { textContent: "Original" };
	const range = {
		min: "-50",
		max: "50",
		value: "-30",
		dataset: { type: "brightness" },
		style: { setProperty() {} },
		setAttribute(name, value) { said[name] = value; },
		closest: () => ({ querySelector: () => reading })
	};
	const page = {
		document: { readyState: "complete", addEventListener() {}, querySelectorAll: () => [range] },
		window: {}
	};
	vm.createContext(page);
	vm.runInContext(theme.CONTROLS_SCRIPT, page);

	assert.equal(reading.textContent, "30% darker");
	assert.equal(said["aria-valuetext"], "30% darker");
	range.value = "0";
	page.window.omniFillRanges();
	assert.equal(reading.textContent, "Original");
	range.value = "45";
	page.window.omniFillRanges();
	assert.equal(said["aria-valuetext"], "45% brighter");
});

// --- On the real pages -----------------------------------------------------------------

test("the admin face draws it on a face's theme page and a widget's page, with no second label", async () => {
	resetState();
	writeFixtures();
	const face = faceStore.createFace("", "", THEME, [{ module: MODULE, label: "" }]);

	require("../core/admin-face")();
	require("../core/wizard-face")();
	await waitForPort(ADMIN);
	await waitForPort(WIZARD);
	cookie = await signIn(ADMIN);

	const themePage = await get(ADMIN, `/faces/${face.id}/theme`);
	assert.equal(themePage.status, 200);
	assert.match(themePage.html, /data-key="wallpaperBrightness" data-scope="[a-z]+" data-type="brightness" value="0"/);
	assert.ok(themePage.html.includes('<label>Wallpaper brightness <span class="muted brightness-reading">Original</span></label>'));
	assert.ok(!themePage.html.includes("<label>Wallpaper brightness</label>"), "no plain label above it");

	const instance = faceStore.findFace(face.id).instances[0];
	const widget = await get(ADMIN, `/faces/${face.id}/modules/${instance.id}`);
	assert.equal(widget.status, 200);
	assert.ok(widget.html.includes('data-key="glow" data-scope="module" data-type="brightness" value="-10"'));
	assert.ok(widget.html.includes(">10% darker</span>"));
});

test("the wizard has it to draw", async () => {
	const { status, html } = await get(WIZARD, "/create-dashboard");
	assert.equal(status, 200);
	assert.ok(html.includes("function brightnessFieldHtml("));
});
