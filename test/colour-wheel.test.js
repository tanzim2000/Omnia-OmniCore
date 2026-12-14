// test/colour-wheel.test.js
// In short: Every colour box opens OmniCore's colour wheel
//
// pickColour and the colour boxes (DIALOG_SCRIPT in core/ui-theme.js),
// unreleased, after 2.0.2:
//
//   - Its colour sums: a colour as hue, strength and brightness and back,
//     and a hex code read or refused
//   - A click, Enter or Space on any colour box opens the wheel instead of
//     the browser's own picker; anything else is left alone
//   - A colour setting's quick picks ("swatches") reach its colour box,
//     on Settings' pages and in the wizard alike
//   - Every page with a colour box carries it
//
// Run in a pretend browser here; the wheel itself is drawn by the browser.

const test = require("node:test");
const assert = require("node:assert");
const vm = require("vm");

const { DIALOG_SCRIPT } = require("../core/ui-theme");
const { usableFields } = require("../core/schema-fields");

// DIALOG_SCRIPT on a page that only notes what's listened for
function loadScript() {
	const listeners = {};
	const page = {
		document: {
			addEventListener: (name, run, capture) => {
				listeners[name] = { run, capture };
			}
		},
		window: {}
	};
	vm.createContext(page);
	vm.runInContext(DIALOG_SCRIPT, page);
	return { page, listeners };
}

test("colour sums: hue, strength and brightness, and back, exactly", () => {
	const { page } = loadScript();

	for (const hex of ["#0078d7", "#00b294", "#e81123", "#515c6b", "#000000", "#ffffff", "#ffe066"]) {
		const rgb = page.colourRgb(hex);
		const hsv = page.colourRgbToHsv(rgb[0], rgb[1], rgb[2]);
		assert.equal(page.colourHex(page.colourHsvToRgb(hsv.h, hsv.s, hsv.v)), hex, hex);
	}

	assert.deepEqual(Array.from(page.colourRgb("1E2A44")), [30, 42, 68], "with or without the #");
	assert.equal(page.colourRgb("teal"), null);
	assert.equal(page.colourRgb("#12345"), null);
	assert.deepEqual(Array.from(page.colourHsvToRgb(0, 1, 1)), [255, 0, 0]);
	assert.deepEqual(Array.from(page.colourHsvToRgb(240, 1, 1)), [0, 0, 255]);
});

test("a colour box opens the wheel, not the browser's picker; anything else is left alone", () => {
	const { page, listeners } = loadScript();
	assert.ok(listeners.click && listeners.click.capture, "caught before the browser opens its own");
	assert.ok(listeners.keydown && listeners.keydown.capture);

	// The listeners call the page's own openColourBox: count its calls
	vm.runInContext("openColourBox = function (input) { window.__opened = (window.__opened || 0) + 1; };", page);

	const box = { type: "color", disabled: false };
	let stopped = 0;
	const click = (target) => listeners.click.run({ target, preventDefault: () => { stopped++; } });

	click({ closest: (selector) => (selector === 'input[type="color"]' ? box : null) });
	assert.equal(stopped, 1);
	assert.equal(page.window.__opened, 1);

	click({ closest: () => null });
	click({ closest: () => ({ type: "color", disabled: true }) });
	assert.equal(stopped, 1, "a click anywhere else, or on a colour box that's off, does nothing");

	const press = (key, target) => listeners.keydown.run({ key, target, preventDefault: () => { stopped++; } });
	press("Enter", box);
	press(" ", box);
	press("a", box);
	press("Enter", { type: "text" });
	assert.equal(page.window.__opened, 3, "Enter and Space on a colour box, and nothing else");
});

test("a colour setting's quick picks: cleaned, then on its colour box", () => {
	const [kept] = usableFields("Colour wheel test", [
		{ key: "tile", type: "color", swatches: { Blue: "#0078d7", Teal: "#00b294", Nope: "teal" } }
	]);
	assert.deepEqual(kept.swatches, { Blue: "#0078d7", Teal: "#00b294" });

	const { WIDGET_FORM_SCRIPT } = require("../core/widget-form");
	assert.ok(WIDGET_FORM_SCRIPT.includes("' data-swatches=\"' + escapeHtml(JSON.stringify(field.swatches))"), "the wizard");

	const admin = require("fs").readFileSync(require("path").join(__dirname, "..", "core", "admin-face.js"), "utf8");
	assert.ok(admin.includes('data-swatches="${escapeHtml(JSON.stringify(field.swatches))}"'), "Settings' pages");
});

test("the pop-up is the same wheel as Appearance's Background, with Done and Cancel", () => {
	for (const piece of ['row.className = "wheel-row"', 'class="wheel"', 'class="wheel-knob"', 'class="wheel-side"', 'swatches.className = "swatches"', '"Done"', '"Cancel"']) {
		assert.ok(DIALOG_SCRIPT.includes(piece), piece);
	}

	// Cancel puts the colour box back, Done tells whatever listens
	assert.ok(DIALOG_SCRIPT.includes("input.value = before;"));
	assert.ok(DIALOG_SCRIPT.includes('tell("change");'));
});
