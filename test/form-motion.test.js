// test/form-motion.test.js
// In short: Glass drop-downs, and settings that grow in and out
//
// Two things every settings form got (unreleased, after 2.0.2). See
// core/ui-theme.js.
//
//   - A drop-down's list is drawn by the page, in the pop-ups' glass, only
//     where the browser allows it and only with a mouse; a touch screen
//     keeps the phone's own picker
//   - A setting shown or hidden by another (showWhen) grows in and shrinks
//     away (omniReveal): hidden is set at once, a leaving one stays drawn
//     until it's gone, and nothing moves on a page's first state or with
//     reduced motion
//   - Every form uses it: a widget's or theme's page, the wizard

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const theme = require("../core/ui-theme");
const { WIDGET_FORM_SCRIPT } = require("../core/widget-form");

const css = theme.uiStyles();
const adminSource = fs.readFileSync(path.join(helpers.root, "core", "admin-face.js"), "utf-8");

// --- Glass drop-downs --------------------------------------------------------------

test("a drop-down's own list only where the browser allows it, and only with a mouse", () => {
	const at = css.indexOf("@supports (appearance: base-select)");
	assert.ok(at > -1, "only where the browser can draw it the page's way");
	const block = css.slice(at, css.indexOf("@starting-style", at));

	assert.ok(block.includes("@media (pointer: fine)"), "a touch screen keeps the phone's picker");
	assert.match(block, /select,\s*select::picker\(select\)\s*\{\s*appearance: base-select;/);
	assert.ok(block.includes("select::picker(select) {"), "the list is styled");
	assert.ok(block.includes("var(--modal-shade)"), "the pop-ups' own glass");
	assert.ok(block.includes("select:open::picker-icon"), "the chevron turns over while it's open");

	assert.equal(css.split("appearance: base-select;").length - 1, 1, "turned on nowhere else");
	assert.ok(css.includes("select option::checkmark"), "a tick by the one picked");
});

// --- Settings that come and go ------------------------------------------------------

// One element, enough of it for omniReveal, and a page to run it in
function setUp(options) {
	const classes = new Set();
	const played = [];
	const element = {
		hidden: Boolean(options && options.hidden),
		isConnected: true,
		style: { setProperty() {}, removeProperty() {} },
		classList: {
			add: (name) => classes.add(name),
			remove: (name) => classes.delete(name),
			contains: (name) => classes.has(name)
		},
		getBoundingClientRect: () => ({ height: 40 }),
		animate(frames, timing) {
			const run = { frames, timing, onfinish: null, oncancel: null, cancel() { if (run.oncancel) run.oncancel(); } };
			played.push(run);
			return run;
		}
	};
	const page = {
		document: { readyState: "complete", addEventListener() {}, querySelectorAll: () => [] },
		window: { matchMedia: () => ({ matches: Boolean(options && options.reduced) }) },
		getComputedStyle: () => ({ display: "block", marginTop: "0px", marginBottom: "8px", paddingTop: "0px", paddingBottom: "0px" }),
		Promise
	};
	page.window.window = page.window;
	vm.createContext(page);
	// The script reads window.* and bare names alike
	vm.runInContext("var window = this.window; var matchMedia = window.matchMedia;", page);
	vm.runInContext(theme.CONTROLS_SCRIPT, page);
	return { reveal: page.window.omniReveal, element, classes, played };
}

test("first state: shown or hidden at once, with nothing moving", async () => {
	const { reveal, element, played } = setUp({ hidden: false });
	await reveal(element, false, false);
	assert.equal(element.hidden, true);
	assert.equal(played.length, 0);
});

test("hiding: hidden at once, drawn until it has shrunk away", async () => {
	const { reveal, element, classes, played } = setUp({ hidden: false });
	const done = reveal(element, false, true);

	assert.equal(element.hidden, true, "anything that checks [hidden] sees it gone straight away");
	assert.ok(classes.has("leaving"), "still drawn while it goes");
	assert.equal(played.length, 1);
	assert.equal(played[0].timing.duration, 180, "a little quicker going than coming");
	assert.equal(played[0].frames[0].height, "40px", "from its height");
	assert.equal(played[0].frames[1].height, "0px", "to nothing");
	assert.equal(played[0].frames[1].opacity, 0);

	played[0].onfinish();
	await done;
	assert.ok(!classes.has("leaving"), "gone for real once it's done");
});

test("showing: it grows from nothing to its own height, with a small drop", async () => {
	const { reveal, element, played } = setUp({ hidden: true });
	reveal(element, true, true);

	assert.equal(element.hidden, false);
	assert.equal(played[0].timing.duration, 240);
	assert.equal(played[0].frames[0].height, "0px");
	assert.equal(played[0].frames[0].transform, "translateY(-6px)");
	assert.equal(played[0].frames[1].height, "40px");
	assert.equal(played[0].frames[1].marginBottom, "8px", "its spacing opens up too");
});

test("with reduced motion, or no change, nothing moves", async () => {
	const still = setUp({ hidden: false, reduced: true });
	await still.reveal(still.element, false, true);
	assert.equal(still.element.hidden, true);
	assert.equal(still.played.length, 0);

	const same = setUp({ hidden: true });
	await same.reveal(same.element, false, true);
	assert.equal(same.played.length, 0, "already hidden");
});

test("a newer change stops the one still moving", () => {
	const { reveal, element, classes, played } = setUp({ hidden: false });
	reveal(element, false, true);
	reveal(element, true, true);

	assert.equal(element.hidden, false);
	assert.ok(!classes.has("leaving"));
	assert.equal(played.length, 2, "it grows back from where it is");
});

test("every form uses it: moving on a change, still on the first state", () => {
	assert.ok(adminSource.includes("omniReveal(field, allowed.indexOf(current) !== -1 && !(holder && holder.hidden), animate);"), "one following a hidden setting is hidden too");
	assert.ok(adminSource.includes('control.addEventListener("change", function () { applyFieldConditions(true); });'));
	assert.ok(adminSource.includes("applyFieldConditions(false);"));
	assert.ok(adminSource.includes("omniReveal(box, false, true, true)"), "a theme page's boxes fade");

	assert.ok(WIDGET_FORM_SCRIPT.includes("window.omniReveal(field, show, animate)"), "the wizard and widget forms");
	assert.ok(WIDGET_FORM_SCRIPT.includes("applyFieldConditions(root, true)"));

	assert.ok(css.includes("[hidden].leaving { display: var(--leaving-display, block) !important; pointer-events: none; }"));
});
