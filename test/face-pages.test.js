// test/face-pages.test.js
// In short: A face's page, the faces list and the About pill
//
// The v1.19.5 page changes: a face's page, the faces list, the Updates
// page's layout, and the About page's pill.
//
//   - A face with no theme opens its page instead of crashing it
//   - A face's page lists its facts: its number, its Outport, how many
//     screens are showing it, its Inport and that Inport's branches
//   - "Showing on" really counts the screens connected to the face
//   - The faces list has no segment around its heading or its button
//   - A development build's Updates page is one column; a release's isn't
//   - A development build's About page says so where "All systems
//     healthy" would be, and its version card shows only the number

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const { resetState, waitForPort, signIn, modulesDir } = helpers;
const faceStore = require("../core/face-store");
const { startFace } = require("../core/face-loader");
const sourceVersion = require("../package.json").version;

const ADMIN = 3000;
const ABOUT = 1303;
const WELCOME = 4000;
let cookie;

// Runs with OMNICORE_VERSION set to `version`, or unset for undefined
// (a development build), and puts it back afterwards
async function withVersion(version, run) {
	const original = process.env.OMNICORE_VERSION;

	if (version === undefined) {
		delete process.env.OMNICORE_VERSION;
	} else {
		process.env.OMNICORE_VERSION = version;
	}

	try {
		await run();
	} finally {
		if (original === undefined) {
			delete process.env.OMNICORE_VERSION;
		} else {
			process.env.OMNICORE_VERSION = original;
		}
	}
}

async function get(port, address) {
	const response = await fetch(`http://127.0.0.1:${port}${address}`, {
		headers: { cookie }
	});

	return { status: response.status, html: await response.text() };
}

// A module that takes input (it has an input.json), so a face holding it
// has an Inport. Nothing published declares one yet, so it's written here.
function writeInputModule() {
	const dir = path.join(modulesDir, "face-pages-input");

	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, "module.json"), JSON.stringify({ name: "Input", description: "Has a button" }));
	fs.writeFileSync(
		path.join(dir, "input.json"),
		JSON.stringify({ controls: [{ key: "tap", type: "button", label: "Tap" }] })
	);
	fs.writeFileSync(
		path.join(dir, "index.js"),
		'module.exports = async function () { return { title: "Input", content: [] }; };\n'
	);
}

test("boots signed in, with a face that has no theme and one that takes input", async () => {
	resetState();
	writeInputModule();

	// 4001: no theme at all, the face that used to crash its page
	faceStore.createFace("", "", null, []);

	// 4002: two instances that take input, so its Inport has two branches
	faceStore.createFace("", "", null, [
		{ module: "face-pages-input", config: {} },
		{ module: "face-pages-input", config: {} }
	]);

	require("../core/admin-face")();
	require("../core/about-face")();
	require("../core/control-face")();
	await waitForPort(ADMIN);
	await waitForPort(ABOUT);
	await waitForPort(WELCOME);
	cookie = await signIn(ADMIN);
});

// --- A face with no theme ---------------------------------------------------

test("no theme: the face's page opens and says there's no theme", async () => {
	const { status, html } = await get(ADMIN, "/faces/4001");

	assert.equal(status, 200, "the page opens rather than crashing");
	assert.ok(html.includes("<h1>Face 001</h1>"));
	assert.match(html, /<strong>Theme<\/strong>\s*<span>No theme<\/span>/);
});

test("no theme: its theme page offers to choose one, and saving theme settings is refused", async () => {
	const page = await get(ADMIN, "/faces/4001/theme");
	assert.equal(page.status, 200);
	assert.ok(page.html.includes("Choose a theme"));
	assert.ok(page.html.includes("hasn't been given a theme yet"));

	const save = await fetch(`http://127.0.0.1:${ADMIN}/faces/4001/theme`, {
		method: "POST",
		headers: { cookie, "Content-Type": "application/json" },
		body: "{}"
	});
	assert.equal(save.status, 409);

	// Nothing was stored under a theme called "null"
	assert.deepEqual(faceStore.findFace(4001).themeConfigs, {});
});

// --- A face's facts ---------------------------------------------------------

// The label and value of each fact on a face's page, in order
function factsOf(html) {
	return [...html.matchAll(/<span class="fact-label">([^<]*)<\/span>\s*<span class="fact-value"[^>]*>([^<]*)<\/span>/g)].map(
		(match) => [match[1], match[2]]
	);
}

test("facts: a face with nothing taking input has no Inport", async () => {
	const { html } = await get(ADMIN, "/faces/4001");

	assert.deepEqual(factsOf(html), [
		["Face ID", "001"],
		["Outport", "4001"],
		["Showing on", "No screens right now"],
		["Inport", "None"]
	]);
});

test("facts: a face with two modules taking input has an Inport with two branches", async () => {
	const { html } = await get(ADMIN, "/faces/4002");

	assert.deepEqual(factsOf(html), [
		["Face ID", "002"],
		["Outport", "4002"],
		["Showing on", "No screens right now"],
		["Inport", "2002"],
		["Inport branches", "2"]
	]);
});

test("facts: the facts and the Widgets / Theme links are two segments", async () => {
	const { html } = await get(ADMIN, "/faces/4001");

	// One column holding both, beside the name form
	assert.match(html, /<div class="bento-column">\s*<div class="segment">\s*<h1>Face 001<\/h1>\s*<div class="facts">/);
	// The links come straight after the facts, in the pair they share with
	// This face (since v1.19.8)
	assert.match(
		html,
		/<\/div>\s*<\/div>\s*<div class="resource-pair">\s*<div class="segment resources">\s*<h2>Manage resources<\/h2>\s*<p class="lede">[^<]*<\/p>\s*<a class="row glass" href="\/faces\/4001\/modules">/
	);
});

test("showing on: counts the screens that have the face open, live", async () => {
	const face = faceStore.findFace(4001);
	await startFace(face);
	await waitForPort(4001);

	const count = async () =>
		(await (await fetch(`http://127.0.0.1:${ADMIN}/faces/4001/displays`, { headers: { cookie } })).json()).count;

	assert.equal(await count(), 0);

	// A screen showing the face holds its /events stream open. Two of them:
	const screens = [new AbortController(), new AbortController()];
	for (const screen of screens) {
		await fetch("http://127.0.0.1:4001/events", { signal: screen.signal });
	}

	assert.equal(await count(), 2);

	const page = await get(ADMIN, "/faces/4001");
	assert.ok(factsOf(page.html).some(([label, value]) => label === "Showing on" && value === "2 screens"));

	// A screen going away drops out of the count
	screens[0].abort();
	await new Promise((resolve) => setTimeout(resolve, 200));
	assert.equal(await count(), 1);

	screens[1].abort();
	await new Promise((resolve) => setTimeout(resolve, 200));
	assert.equal(await count(), 0);
});

test("showing on: the no-theme screen connects too, so it's counted", async () => {
	// What a display on 4001 shows right now, with no theme
	const html = await (await fetch("http://127.0.0.1:4001/")).text();

	assert.ok(html.includes("Please select a theme") || html.includes("No Theme available."));
	assert.ok(html.includes('new EventSource('), "the screen opens the live connection");
});

// --- The faces list ---------------------------------------------------------

test("faces list: the title in a box, the list in a box, and the button where the capsule goes", async () => {
	const { html } = await get(ADMIN, "/faces");

	// Since 2.0.0 every part is in a box, like the rest of Settings
	assert.match(html, /<div class="bento">\s*<div class="segment">\s*<h1>Faces<\/h1>\s*<p class="lede">/);
	assert.match(html, /<\/div>\s*<div class="segment">\s*<div class="list">/);
	assert.match(html, /<div class="page-dock">\s*<button class="glass dock-button" onclick="goToWizard\(\)">\s*Create a new face/);
	assert.ok(!html.includes('<div class="settings-head">'), "no heading standing on the page");

	// The same on the other pages that had one: Installed Resources and
	// Network (and the class is gone from the theme)
	for (const [path, title] of [["/installed", "Installed Resources"], ["/network", "Network"]]) {
		const other = (await get(ADMIN, path)).html;
		assert.match(other, new RegExp(`<div class="bento">\\s*<div class="segment">\\s*<h1>${title}</h1>\\s*<p class="lede">`), title);
		assert.ok(!other.includes("settings-head"), title);
	}
});

// --- Updates, on the About tab ---------------------------------------------

test("updates: the About tab has the version, the updates, and a box for the notes", async () => {
	const { html } = await get(ADMIN, "/");
	const about = html.slice(html.indexOf('data-pane="about"'));
	assert.match(about, /<div class="segment c4 row1">\s*<h2>Updates<\/h2>/);
	assert.match(about, /<div class="segment c6 row2 release-notes" id="release-notes">/);
	assert.ok(html.includes('fetch("/updates/notes"'), "the notes come after the page is up");
});

test("updates: the OmniCore box is the way to System info, with the address, not the port", async () => {
	const { html } = await get(ADMIN, "/");
	const about = html.slice(html.indexOf('data-pane="about"'));
	const box = about.slice(about.indexOf('<a class="segment clickable c2 row1 about-box"'), about.indexOf("</a>"));

	assert.ok(box.includes('id="about-link"'), "the whole box is the link");
	assert.match(box, /<h2>OmniCore<\/h2>/);
	assert.match(box, /<span>Version<\/span>/);
	assert.match(box, /<span>Address<\/span><span id="home-address" data-set="">/, "filled in by the page");
	assert.ok(!box.includes("<span>Port</span>"), "no port on its own");
	assert.ok(!box.includes("System info</a>"), "no System info button");
	assert.ok(html.includes("aboutLink.href = faceUrl(1303)"), "a real address, so it opens in a new tab too");
});

test("updates: OMNICORE_ADDRESS is shown as it is, with the port; anything else is ignored", async () => {
	const before = process.env.OMNICORE_ADDRESS;
	try {
		process.env.OMNICORE_ADDRESS = "192.168.1.50";
		let { html } = await get(ADMIN, "/");
		assert.ok(html.includes('<span id="home-address" data-set="yes">192.168.1.50:3000</span>'));

		process.env.OMNICORE_ADDRESS = "http://omnia.local:3000/";
		({ html } = await get(ADMIN, "/"));
		assert.ok(html.includes('data-set="yes">omnia.local:3000</span>'), "the scheme, port and path are dropped");

		process.env.OMNICORE_ADDRESS = '"><script>';
		({ html } = await get(ADMIN, "/"));
		assert.ok(html.includes('<span id="home-address" data-set="">'), "not an address: ignored");
		assert.ok(!html.includes('"><script>'));
	} finally {
		if (before === undefined) delete process.env.OMNICORE_ADDRESS;
		else process.env.OMNICORE_ADDRESS = before;
	}
});

test("updates: the notes scroll inside their box, which fits the screen", async () => {
	const { html } = await get(ADMIN, "/");
	const rule = html.match(/\n\t\.changelog \{([^}]*)\}/);

	assert.ok(rule, "the notes have a rule of their own");
	assert.match(rule[1], /overflow-y: auto/);
	assert.match(rule[1], /max-height:/);

	// On the About tab (not a phone held upright) the box takes the room
	// that's left, and each part scrolls in it, so the tab doesn't
	assert.match(html, /html\.home-tabs \.release-notes \{[^}]*align-self: stretch;/, "the second row of the sideways grid, filled");
	assert.match(html, /html\.home-tabs \.notes-part \.changelog \{ flex: 1; min-height: 0; max-height: none; \}/);
});

// --- The About page ---------------------------------------------------------

test("about: a development build says so in place of All systems healthy", () =>
	withVersion(undefined, async () => {
		const { html } = await get(ABOUT, "/");

		assert.ok(html.includes("Development build"));
		assert.ok(!html.includes("All systems healthy"));

		// The version card: the number alone, the dev mark already said above
		assert.ok(html.includes(`<div class="card-value">${sourceVersion}</div>`));
		assert.ok(!html.includes('<span class="badge">dev</span>'));
	}));

test("about: a release still says All systems healthy", () =>
	withVersion("v1.19.3", async () => {
		const { html } = await get(ABOUT, "/");

		assert.ok(html.includes("All systems healthy"));
		assert.ok(!html.includes("Development build"));
		assert.ok(html.includes('<div class="card-value">1.19.3</div>'));
	}));

// --- The Welcome page's face list (v1.19.6) --------------------------------

// The page's own CSS rule for one selector, comments taken out. The last
// one on the page: the shared stylesheet comes first and has its own
// `body` rule, which isn't the one being tested.
function ruleFor(html, selector) {
	const css = html.replace(/\/\*[\s\S]*?\*\//g, "");
	const at = css.lastIndexOf(selector + " {");
	return at === -1 ? null : css.slice(at, css.indexOf("}", at));
}

test("welcome: the face list never cuts off its first face when it's full", async () => {
	// Enough faces to overflow the list's box
	for (let i = 0; i < 8; i++) faceStore.createFace("", "", null, []);

	const { html } = await get(WELCOME, "/");
	// The list's own rule, not .segment.face-list's padding
	const list = ruleFor(html, "\t.face-list");

	// Centring a scrolling column with justify-content: center pushes
	// the overflow out of the top too, where scrolling can't reach it.
	// The list is centred with auto margins instead, which give way to
	// zero when there's no room left.
	assert.ok(list, "the list has its rule");
	assert.match(list, /overflow-y: auto/);
	assert.doesNotMatch(list, /justify-content:\s*center/);
	assert.match(html, /\.face-list > :first-child \{ margin-top: auto; \}/);
	assert.match(html, /\.face-list > :last-child \{ margin-bottom: auto; \}/);
});

test("welcome: the title in a header box, the faces in a pane, Create under them (2.0.0)", async () => {
	const { html } = await get(WELCOME, "/");

	// The title and the line under it in a box of glass, so they read
	// against the glass over any background, like a widget's page
	assert.match(html, /<div class="segment">\s*<h1>Welcome!<\/h1>\s*<p class="lede">Choose your dashboard\.<\/p>\s*<\/div>/);
	assert.ok(html.includes('<div class="segment face-list">'), "the faces in a pane of glass");
	assert.ok(!html.includes('class="panel"'), "the old narrow panel is gone");
	assert.ok(html.indexOf("face-list") < html.indexOf("Create a new face"), "Create under the pane");

	// The header box and the pane are the same width, and the list has
	// no frame of its own any more: the pane is its edge
	assert.match(html, /body:where\(\.welcome-page\) > \.segment \{ width: 100%; max-width: 640px; \}/);
	assert.doesNotMatch(ruleFor(html, "\t.face-list"), /border:/);
	assert.match(html, /\.segment\.face-list \{ padding: 2em 3em; \}/);
});

test("pick-a-theme screen: grows with its themes instead of cutting them off", async () => {
	const html = require("../core/fallback-page")(
		Array.from({ length: 30 }, (_, i) => ({ id: "t" + i, name: "Theme " + i })),
		{ id: 4001 }
	);
	// The centred page's body (ui-theme.js), which this screen is
	const body = ruleFor(html, "body:where(.centred-page)");

	assert.match(body, /min-height: 100vh/);
	assert.doesNotMatch(body, /(^|[^-])height: 100vh/);
});

// --- A face's page, laid out in two level columns (v1.19.7) ----------------

test("face page: the modules button says Widgets, and counts them", async () => {
	const none = await get(ADMIN, "/faces/4001");
	assert.match(none.html, /<strong>Widgets<\/strong>\s*<span>None added yet<\/span>/);

	const two = await get(ADMIN, "/faces/4002");
	assert.match(two.html, /<strong>Widgets<\/strong>\s*<span>2 widgets<\/span>/);
	assert.ok(!two.html.includes("<strong>Modules</strong>"));

	// Still the same page behind it
	assert.ok(two.html.includes('href="/faces/4002/modules"'));
});

test("face page: Notifications sits under the name form, in the right column", async () => {
	const { html } = await get(ADMIN, "/faces/4001");

	// Not side by side with a whole row under it any more, and not
	// aligned to the top: both columns stretch to the same height
	assert.ok(html.includes('<div class="bento-row two face-columns">'));
	assert.ok(!html.includes('<div class="bento-row two top">'));

	// The right column: the name form, then Notifications
	assert.match(
		html,
		/<div class="bento-column">\s*<div class="segment">\s*<div class="field">\s*<label for="name">[\s\S]*?<p class="status" id="status"><\/p>\s*<\/div>\s*<div class="segment note-segment">\s*<h2>Notifications<\/h2>/
	);
});

test("face page: the columns end level, and the Dark / Light buttons fill their box", async () => {
	const { html } = await get(ADMIN, "/faces/4001");
	const css = html.replace(/\/\*[\s\S]*?\*\//g, "");

	// The last box in each column takes the spare height
	assert.match(css, /\.face-columns > \.bento-column > :last-child \{ flex: 1; \}/);

	// The previews grow to the box's height, keep their usual width
	// (narrow-previews) and sit in the middle of it
	assert.match(css, /\.note-segment \{ display: flex; flex-direction: column; \}/);
	assert.match(css, /\.note-segment \.mode-previews \{ flex: 1; width: 100%; margin: 0 auto; \}/);
	assert.match(css, /\.note-segment \.mode-screen \{ flex: 1; height: auto; min-height: 64px; \}/);
	assert.ok(html.includes('<div class="mode-previews narrow-previews">'));

	// The Widgets and Theme buttons are taller than an ordinary row
	assert.match(css, /\.resources a\.row \{ padding-top: 1\.4em; padding-bottom: 1\.4em; \}/);
});
