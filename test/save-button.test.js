// test/save-button.test.js
// In short: The Save button every page shares
//
// omniSave (CONTROLS_SCRIPT in core/ui-theme.js), unreleased, after 2.0.2:
//
//   - Saving, it spins, and pressing it again does nothing
//   - Saved, it says so with a tick, then goes back when given somewhere
//     to go, or turns back into Save
//   - Failed, it says "Couldn't save" (or the error's own words) and turns
//     back into Save, never leaving the page
//   - A screen reader hears each step
//   - Every Save in OmniCore goes through it
//
// Run in a pretend browser here: a button, a page, and a clock moved by
// hand.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const { CONTROLS_SCRIPT } = require("../core/ui-theme");

// A button: its classes, its words, and its attributes
function fakeButton(words) {
	const classes = new Set();
	const attributes = {};
	const button = {
		dataset: {},
		textContent: words,
		html: "",
		classList: {
			add: (...names) => names.forEach((name) => classes.add(name)),
			remove: (...names) => names.forEach((name) => classes.delete(name)),
			contains: (name) => classes.has(name)
		},
		setAttribute: (name, value) => { attributes[name] = value; },
		querySelector: () => ({ set textContent(value) { button.words = value; } }),
		classes,
		attributes
	};
	Object.defineProperty(button, "innerHTML", {
		set(value) { button.html = value; },
		get() { return button.html; }
	});
	return button;
}

// The page around it, with a clock moved by hand
function fakePage() {
	const timers = [];
	const said = { textContent: "" };
	const went = [];
	const page = {
		now: 0,
		timers,
		went,
		said,
		document: {
			readyState: "complete",
			addEventListener() {},
			querySelectorAll: () => [],
			getElementById: (id) => (id === "omni-save-said" && said.made ? said : null),
			createElement: () => said,
			body: { appendChild: () => { said.made = true; } }
		},
		setTimeout: (run, ms) => timers.push({ run, at: page.now + ms }),
		Promise
	};
	said.setAttribute = () => {};
	page.window = page;
	page.omniGo = (to) => went.push(to);
	vm.createContext(page);
	vm.runInContext(CONTROLS_SCRIPT, page);

	page.wait = (ms) => {
		const until = page.now + ms;
		for (;;) {
			timers.sort((a, b) => a.at - b.at);
			if (!timers.length || timers[0].at > until) break;
			const next = timers.shift();
			page.now = next.at;
			next.run();
		}
		page.now = until;
	};
	return page;
}

test("saving: it spins, and pressing again does nothing", async () => {
	const page = fakePage();
	const button = fakeButton("Save");
	let calls = 0;
	let finish;

	const first = page.omniSave(button, () => { calls++; return new Promise((resolve) => { finish = resolve; }); });
	await new Promise(setImmediate);

	assert.ok(button.classes.has("save-button") && button.classes.has("saving"));
	assert.equal(button.attributes["aria-busy"], "true");
	assert.equal(page.said.textContent, "Saving");

	assert.equal(await page.omniSave(button, () => { calls++; }), false, "a second press is ignored");
	assert.equal(calls, 1);

	finish();
	assert.equal(await first, true);
});

test("saved: a tick and Saved, then back to where it was told", async () => {
	const page = fakePage();
	const button = fakeButton("Save");

	assert.equal(await page.omniSave(button, async () => {}, { back: "/faces/4001" }), true);
	assert.ok(button.classes.has("saved") && !button.classes.has("saving"));
	assert.equal(button.words, "Saved");
	assert.ok(button.html.includes('class="save-tick"'));
	assert.equal(page.said.textContent, "Saved");

	page.wait(899);
	assert.deepEqual(page.went, [], "long enough to see it");
	page.wait(1);
	assert.deepEqual(page.went, ["/faces/4001"], "with the page fade");
});

test("saved with nowhere to go: it turns back into Save", async () => {
	const page = fakePage();
	const button = fakeButton("Save");

	await page.omniSave(button, async () => true);
	page.wait(1800);
	assert.ok(!button.classes.has("saved"));
	assert.equal(button.words, "Save");
	assert.deepEqual(page.went, []);
});

test("failed: Couldn't save, or the error's own words, and it stays", async () => {
	const page = fakePage();
	const button = fakeButton("Save face");

	assert.equal(await page.omniSave(button, async () => { throw new Error("raw"); }, { back: "/faces" }), false);
	assert.ok(button.classes.has("failed"));
	assert.equal(button.words, "Couldn't save", "never the raw error");
	assert.match(page.said.textContent, /^Couldn't save\. Nothing you changed was lost\.$/);

	page.wait(2600);
	assert.equal(button.words, "Save face", "back to its own name");
	assert.deepEqual(page.went, [], "never leaves on a failure");

	const said = new Error("That isn't the PIN");
	said.say = "That isn't the PIN";
	await page.omniSave(button, async () => { throw said; });
	assert.equal(button.words, "That isn't the PIN");

	assert.equal(await page.omniSave(fakeButton("Save"), async () => false), false, "false counts as failed");
});

test("every Save in OmniCore goes through it", () => {
	const read = (file) => fs.readFileSync(path.join(__dirname, "..", "core", file), "utf8");
	const admin = read("admin-face.js");

	assert.ok(admin.includes('}, { back: "/faces/${face.id}" });'), "the theme page: back to the face");
	assert.ok(admin.includes('}, { back: "/faces" });'), "a face's name: back to the faces");
	assert.ok(admin.includes("}, { back: modulesPage });"), "a widget: back to the face's widgets");
	assert.ok(admin.includes("omniSave(saveButton, function () { return saveTab(true); });"), "Appearance: stays");
	assert.ok(read("security-page.js").includes("omniSave(questionsSave, async function () {"), "Security's questions: stays");
	// What a Save button's page used to say under it. (Place search saves
	// as soon as it's changed, with no button, so it still says so itself.)
	for (const words of ["Saved. The face has updated itself.", "Saved. Already in effect."]) {
		assert.ok(!admin.includes(words), `no page says "${words}" itself any more`);
	}
});
