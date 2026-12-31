// test/slider-field.test.js
// In short: The slider setting: words under it, no numbers shown
//
// A module or theme setting declared as "type": "slider" (unreleased,
// after 2.0.2). See core/slider-field.js.
//
//   - What a settings file says is cleaned: only words for labels, and a
//     default from 0 to 100 or none
//   - The value is always a whole number from 0 to 100: held there on the
//     way in (saving) and the way out (defaults), and anything that isn't
//     a number counts as not set
//   - It's drawn the same in the admin face and the wizard: the slider,
//     the words under it, and no number to read anywhere
//   - A screen reader is told the word nearest the knob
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
const { usableFields } = require("../core/schema-fields");
const slider = require("../core/slider-field");
const { WIDGET_FORM_SCRIPT } = require("../core/widget-form");
const theme = require("../core/ui-theme");

const ADMIN = 3000;
const WIZARD = 3999;
const MODULE = "sf-module";
const THEME = "sf-theme";
const WORDS = ["Slower", "Slow", "Fast"];
let cookie;
let face;

function escape(text) {
	return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function writeFixtures() {
	const moduleDir = path.join(modulesDir, MODULE);
	fs.mkdirSync(moduleDir, { recursive: true });
	fs.writeFileSync(path.join(moduleDir, "module.json"), JSON.stringify({ name: "Slides", description: "Has a slider" }));
	fs.writeFileSync(
		path.join(moduleDir, "settings.json"),
		JSON.stringify({
			settings: [
				{ key: "speed", type: "slider", label: "Scroll speed", labels: WORDS, default: 25 },
				{ key: "plain", type: "slider", label: "No words, no default" }
			]
		})
	);
	fs.writeFileSync(path.join(moduleDir, "index.js"), "module.exports = async function () { return { content: [] }; };\n");

	const themeDir = path.join(themesDir, THEME);
	fs.mkdirSync(themeDir, { recursive: true });
	fs.writeFileSync(path.join(themeDir, "index.html"), "<html><body></body></html>");
	fs.writeFileSync(path.join(themeDir, "theme.json"), JSON.stringify({ name: "SF Theme" }));
	fs.writeFileSync(
		path.join(themeDir, "settings.json"),
		JSON.stringify({ settings: [{ key: "speed", type: "slider", label: "Auto Scroll Speed", labels: WORDS }] })
	);
	fs.writeFileSync(
		path.join(themeDir, "editor.json"),
		JSON.stringify({
			sizes: [{ name: "One", percent: 100 }],
			perWidget: [{ key: "spin", type: "slider", label: "Spin", labels: ["Less", "More"], default: 80 }]
		})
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

// --- What a file says ----------------------------------------------------------

test("a settings file: only words for labels, a default from 0 to 100 or none", () => {
	const [kept, outside, wrong] = usableFields("Slider test", [
		{ key: "a", type: "slider", labels: ["Slower", 3, "", null, " Fast "], default: 40.6 },
		{ key: "b", type: "slider", labels: "Slow", default: 250 },
		{ key: "c", type: "slider", default: "lots" }
	]);

	assert.deepEqual(kept.labels, ["Slower", "Fast"], "words only, trimmed");
	assert.equal(kept.default, 41, "a whole number");
	assert.deepEqual(outside.labels, [], "labels that aren't a list are none");
	assert.equal(outside.default, 100, "held to the end of the track");
	assert.ok(!("default" in wrong), "not a number: no default, so the middle");
});

test("the value: a whole number from 0 to 100, and nothing else", () => {
	assert.equal(slider.sliderNumber("73"), 73);
	assert.equal(slider.sliderNumber(-5), 0);
	assert.equal(slider.sliderNumber(1000), 100);
	assert.equal(slider.sliderNumber(33.4), 33);
	for (const nothing of ["", null, undefined, "fast", NaN, true]) {
		assert.equal(slider.sliderNumber(nothing), null, String(nothing));
	}

	assert.equal(slider.sliderValue({ default: 25 }, undefined), 25, "its default");
	assert.equal(slider.sliderValue({}, undefined), 50, "no default: the middle");
	assert.equal(slider.sliderValue({ default: 25 }, "nonsense"), 25, "something unusable stored: the default");
	assert.equal(slider.sliderValue({}, 140), 100);
});

// --- Saving and defaults ----------------------------------------------------------

test("a module: its defaults, and what a form sends, become 0 to 100", () => {
	writeFixtures();

	assert.deepEqual(
		moduleConfig.applyDefaults(MODULE, {}),
		{ speed: 25, plain: 50 },
		"its own default, or the middle"
	);
	assert.deepEqual(moduleConfig.applyDefaults(MODULE, { speed: 999, plain: "x" }), { speed: 100, plain: 50 });

	assert.deepEqual(moduleConfig.cleanConfig(MODULE, { speed: "73", plain: "0" }), { speed: 73, plain: 0 });
	assert.deepEqual(moduleConfig.cleanConfig(MODULE, { speed: "fast", plain: "" }), {}, "nothing usable isn't kept");
});

test("a theme: the face's settings and each widget's, the same", () => {
	assert.deepEqual(themeLoader.applyDefaults(THEME, {}), { speed: 50 });
	assert.deepEqual(themeLoader.applyDefaults(THEME, { speed: "12" }), { speed: 12 });
	assert.deepEqual(themeLoader.cleanConfig(THEME, { speed: "101" }), { speed: 100 });
	assert.deepEqual(themeLoader.cleanConfig(THEME, { speed: "slow" }), {});

	assert.deepEqual(themeLoader.applyInstanceDefaults(THEME, {}), { size: "One", spin: 80 });
	assert.deepEqual(themeLoader.cleanInstanceConfig(THEME, { spin: "7" }), { spin: 7 });
});

// --- How it's drawn ----------------------------------------------------------------

test("drawn: the slider, the words under it, and no number to read", () => {
	const html = slider.sliderFieldHtml({ key: "speed", labels: WORDS }, 50, "theme", escape);

	assert.match(html, /^<div class="slider-field"><input type="range" min="0" max="100" step="1" data-key="speed" data-scope="theme" data-type="slider" value="50"/);
	assert.ok(html.includes('aria-valuetext="Slow"'), "a screen reader hears the word");
	assert.ok(html.includes('<div class="slider-words" aria-hidden="true">'));
	assert.ok(html.includes('<span style="--at:0%">Slower</span>'), "the first under the left end");
	assert.ok(html.includes('<span style="--at:50%">Slow</span>'), "the middle under the middle");
	assert.ok(html.includes('<span style="--at:100%">Fast</span>'), "the last under the right end");

	// The only numbers are in attributes, never in text a person reads
	const text = html.replace(/<[^>]*>/g, "");
	assert.equal(text, "SlowerSlowFast");

	// Nearest word, either side of the middle
	assert.ok(slider.sliderFieldHtml({ key: "s", labels: WORDS }, 80, "theme", escape).includes('aria-valuetext="Fast"'));
	assert.ok(slider.sliderFieldHtml({ key: "s", labels: WORDS }, 20, "theme", escape).includes('aria-valuetext="Slower"'));

	// No words: a plain slider; nothing usable: its default, then the middle
	const plain = slider.sliderFieldHtml({ key: "p" }, undefined, "module", escape);
	assert.ok(!plain.includes("slider-words") && plain.includes('value="50"'));
	assert.ok(slider.sliderFieldHtml({ key: "d", default: 25 }, "", "module", escape).includes('value="25"'));
});

test("drawn in the wizard by the same function, which works on its own there", () => {
	assert.ok(WIDGET_FORM_SCRIPT.includes(slider.sliderFieldHtml.toString()), "the wizard gets its source");
	assert.ok(WIDGET_FORM_SCRIPT.includes('field.type === "slider"'));

	// Sent alone, with nothing from its file around it, it draws the same
	const alone = vm.runInNewContext(`(${slider.sliderFieldHtml.toString()})`);
	const field = { key: "speed", labels: WORDS, default: 10 };
	for (const value of [0, 50, 100, undefined, "7"]) {
		assert.equal(alone(field, value, "theme", escape), slider.sliderFieldHtml(field, value, "theme", escape), String(value));
	}
});

test("a screen reader follows the knob: the nearest word as it moves", () => {
	const said = {};
	const range = {
		min: "0",
		max: "100",
		value: "90",
		dataset: { words: JSON.stringify(WORDS) },
		style: { setProperty() {} },
		setAttribute(name, value) { said[name] = value; }
	};
	const page = {
		document: {
			readyState: "complete",
			addEventListener() {},
			querySelectorAll: () => [range]
		},
		window: {}
	};
	vm.createContext(page);
	vm.runInContext(theme.CONTROLS_SCRIPT, page);

	assert.equal(said["aria-valuetext"], "Fast");
	range.value = "10";
	page.window.omniFillRanges();
	assert.equal(said["aria-valuetext"], "Slower");
});

test("the look is the central theme's", () => {
	const css = theme.uiStyles();
	assert.ok(css.includes(".slider-words span {"));
	assert.ok(css.includes("transform: translateX(calc(-1 * var(--at, 0%)));"), "each word pulled back by its own share");
});

// --- On the real pages -----------------------------------------------------------------

test("the admin face draws it on a widget's page and a face's theme page", async () => {
	resetState();
	writeFixtures();
	face = faceStore.createFace("", "", THEME, [{ module: MODULE, label: "" }]);

	require("../core/admin-face")();
	require("../core/wizard-face")();
	await waitForPort(ADMIN);
	await waitForPort(WIZARD);
	cookie = await signIn(ADMIN);

	const instance = faceStore.findFace(face.id).instances[0];
	const widget = await get(ADMIN, `/faces/${face.id}/modules/${instance.id}`);
	assert.equal(widget.status, 200);
	assert.ok(widget.html.includes('data-key="speed" data-scope="module" data-type="slider" value="25"'), "the module's, at its default");
	const editor = await get(ADMIN, `/faces/${face.id}/editor`);
	const data = JSON.parse(editor.html.match(/const DATA = (\{.*\});/)[1]);
	assert.ok(data.widgets[0].panel.includes('data-key="spin" data-scope="theme" data-type="slider" value="80"'), "and the theme's for the widget, in the Advanced Editor");
	assert.ok(widget.html.includes('<span style="--at:50%">Slow</span>'));

	const themePage = await get(ADMIN, `/faces/${face.id}/theme`);
	assert.equal(themePage.status, 200);
	// (this page's fields don't name their scope: it only has the theme's)
	assert.match(themePage.html, /data-key="speed" data-scope="[a-z]+" data-type="slider" value="50"/, "the face's, in the middle");
	assert.ok(themePage.html.includes('<span style="--at:100%">Fast</span>'));
});

test("the wizard has the theme's slider to draw", async () => {
	const { status, html } = await get(WIZARD, "/create-dashboard");
	assert.equal(status, 200);
	assert.ok(html.includes("function sliderFieldHtml("));
});
