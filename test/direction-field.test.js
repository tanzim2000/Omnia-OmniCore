// test/direction-field.test.js
// In short: The direction setting: a dial for a gradient's way
//
// A module or theme setting declared as "type": "direction" (unreleased,
// after 2.0.2). See core/direction-field.js.
//
//   - What a settings file says is cleaned: a default in degrees, gone
//     round to 0..359, or none; "colours" only as two setting names
//   - The value is always whole degrees from 0 to 359, as CSS counts them:
//     going round on the way in and out, top to bottom (180) when there's
//     nothing usable
//   - Its words: the eight compass directions by name, degrees between
//   - It's drawn by the same function in the admin face and the wizard:
//     the name with its words, the dial, the hidden input; no second label
//   - The dial turns by drag and by the arrow keys, snapping to the eight
//     directions, and tells the form (input, then change)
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
const dir = require("../core/direction-field");
const { WIDGET_FORM_SCRIPT } = require("../core/widget-form");
const theme = require("../core/ui-theme");

const ADMIN = 3000;
const MODULE = "df-module";
const THEME = "df-theme";
let cookie;

function escape(text) {
	return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function writeFixtures() {
	const moduleDir = path.join(modulesDir, MODULE);
	fs.mkdirSync(moduleDir, { recursive: true });
	fs.writeFileSync(path.join(moduleDir, "module.json"), JSON.stringify({ name: "Way", description: "Has a direction" }));
	fs.writeFileSync(
		path.join(moduleDir, "settings.json"),
		JSON.stringify({ settings: [{ key: "way", type: "direction", label: "Way", default: 90 }] })
	);
	fs.writeFileSync(path.join(moduleDir, "index.js"), "module.exports = async function () { return { content: [] }; };\n");

	const themeDir = path.join(themesDir, THEME);
	fs.mkdirSync(themeDir, { recursive: true });
	fs.writeFileSync(path.join(themeDir, "index.html"), "<html><body></body></html>");
	fs.writeFileSync(path.join(themeDir, "theme.json"), JSON.stringify({ name: "DF Theme" }));
	fs.writeFileSync(
		path.join(themeDir, "settings.json"),
		JSON.stringify({
			settings: [
				{ key: "from", type: "color", label: "From", default: "#102030" },
				{ key: "to", type: "color", label: "To", default: "#405060" },
				{ key: "gradientDirection", type: "direction", label: "Direction", colours: ["from", "to"] }
			]
		})
	);
}

test.after(() => {
	fs.rmSync(path.join(modulesDir, MODULE), { recursive: true, force: true });
	fs.rmSync(path.join(themesDir, THEME), { recursive: true, force: true });
});

// --- What a file says, and the value -------------------------------------------

test("a settings file: a default gone round to 0..359, and colours as two names", () => {
	const [round, back, wrong, named, badColours] = usableFields("Direction test", [
		{ key: "a", type: "direction", default: 405.4 },
		{ key: "b", type: "direction", default: -45 },
		{ key: "c", type: "direction", default: "up" },
		{ key: "d", type: "direction", colours: [" from ", "to"] },
		{ key: "e", type: "direction", colours: ["only one"] }
	]);

	assert.equal(round.default, 45, "405 is 45, once round");
	assert.equal(back.default, 315, "-45 is 315");
	assert.ok(!("default" in wrong), "not a number: no default, so top to bottom");
	assert.deepEqual(named.colours, ["from", "to"], "trimmed");
	assert.ok(!("colours" in badColours), "not two names: taken off");
});

test("the value: whole degrees from 0 to 359, top to bottom when there's nothing usable", () => {
	assert.equal(dir.directionNumber("135"), 135);
	assert.equal(dir.directionNumber(360), 0);
	assert.equal(dir.directionNumber(-90), 270);
	assert.equal(dir.directionNumber(89.6), 90);
	for (const nothing of ["", null, undefined, "left", NaN, true]) {
		assert.equal(dir.directionNumber(nothing), null, String(nothing));
	}

	assert.equal(dir.directionValue({}, undefined), 180, "CSS's own default");
	assert.equal(dir.directionValue({ default: 135 }, ""), 135, "its default");
	assert.equal(dir.directionValue({}, 720), 0);
});

test("its words: the eight directions by name, the degrees between", () => {
	assert.equal(dir.directionWords(0), "Bottom to top");
	assert.equal(dir.directionWords(90), "Left to right");
	assert.equal(dir.directionWords(135), "Top left to bottom right");
	assert.equal(dir.directionWords(180), "Top to bottom");
	assert.equal(dir.directionWords(315), "Bottom right to top left");
	assert.equal(dir.directionWords(100), "100°");
	assert.equal(Object.keys(dir.DIRECTION_NAMES).length, 8);
});

test("a module and a theme: defaults and what a form sends become 0..359", () => {
	writeFixtures();

	assert.deepEqual(moduleConfig.applyDefaults(MODULE, {}), { way: 90 });
	assert.deepEqual(moduleConfig.cleanConfig(MODULE, { way: "-10" }), { way: 350 });
	assert.deepEqual(moduleConfig.cleanConfig(MODULE, { way: "sideways" }), {}, "nothing usable isn't kept");

	assert.equal(themeLoader.applyDefaults(THEME, {}).gradientDirection, 180);
	assert.equal(themeLoader.applyDefaults(THEME, { gradientDirection: "225" }).gradientDirection, 225);
	assert.deepEqual(themeLoader.cleanConfig(THEME, { gradientDirection: "370" }), { gradientDirection: 10 });
});

// --- How it's drawn ----------------------------------------------------------------

test("drawn as the name with its words, the dial, and the input the form reads", () => {
	const html = dir.directionFieldHtml({ key: "gd", label: "Direction", colours: ["from", "to"] }, 135, "theme", escape);

	assert.ok(html.startsWith('<div class="direction-field"><div class="slider-head"><label>Direction <span class="muted direction-reading">Top left to bottom right</span></label></div>'));
	assert.ok(html.includes('class="direction-dial" role="slider" tabindex="0"'));
	assert.ok(html.includes('aria-valuenow="135" aria-valuetext="Top left to bottom right"'));
	assert.ok(html.includes('data-colours="from|to"'), "the dial shows the real gradient");
	assert.ok(html.includes("--angle:135deg"));
	assert.ok(html.includes('<input type="hidden" data-key="gd" data-scope="theme" data-type="direction" value="135">'));

	assert.ok(dir.directionFieldHtml({ key: "x" }, undefined, "module", escape).includes(">Top to bottom</span>"));
	assert.ok(!dir.directionFieldHtml({ key: "x" }, 10, "module", escape).includes("data-colours"));
});

test("drawn in the wizard by the same function, which works on its own there", () => {
	assert.ok(WIDGET_FORM_SCRIPT.includes(dir.directionFieldHtml.toString()), "the wizard gets its source");
	assert.ok(WIDGET_FORM_SCRIPT.includes('field.type === "direction"'));

	const alone = vm.runInNewContext(`(${dir.directionFieldHtml.toString()})`);
	const field = { key: "gd", label: "Direction", default: 45, colours: ["a", "b"] };
	for (const value of [0, 135, 359, undefined, "200", -30]) {
		assert.equal(alone(field, value, "theme", escape), dir.directionFieldHtml(field, value, "theme", escape), String(value));
	}
});

// --- The dial ------------------------------------------------------------------------

// Just enough of a page for CONTROLS_SCRIPT's dial: one dial, its words
// and its input, and the page's listeners to send events through
function fakePage() {
	const listeners = {};
	const sent = [];
	const attributes = { "aria-valuenow": "135" };
	const style = {};
	const reading = { textContent: "Top left to bottom right" };
	const input = {
		value: "135",
		dispatchEvent(event) { sent.push(event.type + ":" + input.value); }
	};
	const dial = {
		getAttribute: (name) => (name in attributes ? attributes[name] : null),
		setAttribute(name, value) { attributes[name] = value; },
		style: { setProperty(name, value) { style[name] = value; } },
		classList: { add() {}, remove() {} },
		focus() {},
		addEventListener() {},
		removeEventListener() {},
		getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
		closest(selector) {
			if (selector === ".direction-dial") return dial;
			if (selector === ".direction-field") {
				return { querySelector: (what) => (what.includes("direction-reading") ? reading : input) };
			}
			return null;
		}
	};
	const page = {
		Event: function (type) { this.type = type; },
		CSS: { escape: (text) => text },
		requestAnimationFrame() {},
		document: {
			readyState: "complete",
			body: null,
			addEventListener(type, handler) { (listeners[type] = listeners[type] || []).push(handler); },
			querySelectorAll: () => []
		},
		window: {},
		Promise
	};
	vm.createContext(page);
	vm.runInContext(theme.CONTROLS_SCRIPT, page);

	function fire(type, event) {
		for (const handler of listeners[type] || []) handler({ target: dial, preventDefault() {}, ...event });
	}

	return { fire, input, reading, attributes, style, sent };
}

test("the dial: arrow keys step 45°, Shift 1°, and the words and input follow", () => {
	const page = fakePage();

	page.fire("keydown", { key: "ArrowRight" });
	assert.equal(page.input.value, "180");
	assert.equal(page.reading.textContent, "Top to bottom");
	assert.equal(page.attributes["aria-valuetext"], "Top to bottom");
	assert.deepEqual(page.sent, ["input:180", "change:180"], "the form hears it moving, then the change");

	page.fire("keydown", { key: "ArrowLeft", shiftKey: true });
	assert.equal(page.input.value, "179");
	assert.equal(page.reading.textContent, "179°");

	page.fire("keydown", { key: "ArrowRight" });
	assert.equal(page.input.value, "180", "from between two, to the next one that way");
	page.fire("keydown", { key: "ArrowLeft" });
	page.fire("keydown", { key: "ArrowLeft" });
	page.fire("keydown", { key: "ArrowLeft" });
	page.fire("keydown", { key: "ArrowLeft" });
	page.fire("keydown", { key: "ArrowLeft" });
	assert.equal(page.input.value, "315", "round past 0");
	assert.equal(page.style["--turn"], "-45deg", "the knob went the short way round, not back the whole circle");
});

test("the dial: a click or a drag points the knob there, snapping to a compass direction", () => {
	const page = fakePage();

	// The dial is 100 wide, its middle at 50, 50. Straight right of the
	// middle is 90 (left to right); a little off it still snaps.
	page.fire("pointerdown", { clientX: 95, clientY: 56, pointerId: 1, button: 0 });
	assert.equal(page.input.value, "90", "within 8° of a direction: snapped");
	page.fire("pointerdown", { clientX: 95, clientY: 70, pointerId: 1, button: 0 });
	assert.equal(page.input.value, "114", "further off: the degrees");
});

// --- On the real page -----------------------------------------------------------------

test("a face's theme page draws it with its colours, with no second label", async () => {
	resetState();
	writeFixtures();
	const face = faceStore.createFace("", "", THEME, []);

	require("../core/admin-face")();
	await waitForPort(ADMIN);
	cookie = await signIn(ADMIN);

	const html = await (await fetch(`http://127.0.0.1:${ADMIN}/faces/${face.id}/theme`, { headers: { cookie } })).text();
	const at = html.indexOf('data-type="direction"');
	assert.ok(at > -1, "on the page");
	const start = html.lastIndexOf('<div class="field', at);
	const field = html.slice(start, at);
	assert.ok(field.includes('class="direction-field"'));
	assert.ok(field.includes('data-colours="from|to"'));
	assert.ok(!/<label>Direction<\/label>/.test(field), "the name is in the control, not above it too");
});
