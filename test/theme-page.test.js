// test/theme-page.test.js
// In short: A face's theme page: the face beside its settings
//
// A face's theme page in Settings, laid out for a wide screen (unreleased,
// after 2.0.2). See the theme page in core/admin-face.js.
//
//   - A settings file can put each setting in a box ("group") and give a
//     select's choices colours ("swatches"); anything unusable is dropped
//   - The page: a copy of the face on the left, the settings in a box for
//     each group on the right, in columns, then Save
//   - The settings are compact: help behind an ⓘ, a switch at the end of
//     its name's line, a few short choices as buttons, swatches as colour
//     chips; a long list, or one that asks first, stays a dropdown
//   - Pressing a button picks it, for saving and for showWhen alike
//   - The page scrolls; the face, the theme's name and Save float in place
//   - The copy of the face shows the settings live, before Save: tidied by
//     OmniCore as Save would, saving nothing, and taken by the face only
//     from the Settings page holding it
//   - The copy of the face isn't a screen: it isn't counted, and gets no
//     notifications, though it reloads with the face; and its page is
//     marked, so the theme can draw a simpler version there
//
// The theme here is written by the test.

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const http = require("http");
const vm = require("vm");
const express = require("express");

const { resetState, waitForPort, signIn, themesDir } = helpers;
const faceStore = require("../core/face-store");
const { usableFields } = require("../core/schema-fields");
const faceEvents = require("../core/face-events");

const ADMIN = 3000;
const THEME = "tp-theme";
let cookie;
let face;

const SETTINGS = [
	{ key: "accent", label: "Accent colour", type: "select", group: " Tiles ", options: ["Blue", "Teal", "Plum"], swatches: { Blue: "#0078d7", Teal: "#00b294" }, default: "Blue", help: "The tiles' colour" },
	{ key: "rows", label: "Rows", type: "select", group: "Tiles", options: ["4", "5", "6"], default: "5" },
	{ key: "background", label: "Background", type: "select", group: "Background", options: ["Solid colour", "Gradient", "Wallpaper"], default: "Solid colour" },
	{ key: "colour2", label: "Gradient ends at", type: "color", group: "Background", default: "#3a3a3a", showWhen: { key: "background", equals: "Gradient" } },
	{ key: "glow", label: "Wallpaper brightness", type: "brightness", group: "Background", help: "Darken a busy wallpaper" },
	{ key: "gentle", label: "Gentle motion", type: "boolean", group: "Motion", default: true, help: "Tiles take their time" },
	{ key: "font", label: "Font", type: "select", options: ["Segoe UI", "Selawik", "Open Sans", "Noto Sans"], default: "Segoe UI" }
];

function writeTheme() {
	const dir = path.join(themesDir, THEME);
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, "index.html"), "<html><body></body></html>");
	fs.writeFileSync(path.join(dir, "theme.json"), JSON.stringify({ name: "TP Theme", description: "For the test" }));
	fs.writeFileSync(path.join(dir, "settings.json"), JSON.stringify({ settings: SETTINGS }));
}

test.after(() => {
	fs.rmSync(path.join(themesDir, THEME), { recursive: true, force: true });
});

async function get(address) {
	const response = await fetch(`http://127.0.0.1:${ADMIN}${address}`, { headers: { cookie } });
	return { status: response.status, html: await response.text() };
}

// The part of the page for one setting: from its .field to the next one
function fieldOf(html, key) {
	const at = html.indexOf(`data-key="${key}"`);
	assert.ok(at > -1, `${key} is on the page`);
	const start = html.lastIndexOf('<div class="field', at);
	const end = html.indexOf('<div class="field', at);
	return html.slice(start, end === -1 ? undefined : end);
}

// --- What a file says ------------------------------------------------------------

test("a settings file: a group is a name, swatches are colours for real choices", () => {
	const [grouped, blank, odd, coloured, wrongType] = usableFields("Theme page test", [
		{ key: "a", group: "  Tiles " },
		{ key: "b", group: "   " },
		{ key: "c", group: 7 },
		{ key: "d", type: "select", options: ["Blue", "Teal"], swatches: { Blue: "#0078d7", Teal: "teal", Pink: "#ff00ff" } },
		{ key: "e", type: "text", swatches: { Blue: "#0078d7" } }
	]);

	assert.equal(grouped.group, "Tiles", "trimmed");
	assert.ok(!("group" in blank) && !("group" in odd), "not a name: with the settings that have none");
	assert.deepEqual(coloured.swatches, { Blue: "#0078d7" }, "only a real choice with a colour like #0078d7");
	assert.ok(!("swatches" in wrongType), "only a select has choices to colour");
});

// --- The page ----------------------------------------------------------------------

test("the page: the face on the left, a box for each group on the right, then Save", async () => {
	resetState();
	writeTheme();
	face = faceStore.createFace("", "", THEME, []);

	require("../core/admin-face")();
	await waitForPort(ADMIN);
	cookie = await signIn(ADMIN);

	const { status, html } = await get(`/faces/${face.id}/theme`);
	assert.equal(status, 200);

	assert.ok(html.includes('<div class="theme-layout">'));
	assert.ok(html.indexOf('class="theme-side"') < html.indexOf('class="theme-main"'), "the face first");
	assert.ok(html.includes(`<div class="segment face-preview" id="preview" data-port="${face.id}">`));
	assert.ok(html.includes('<iframe aria-hidden="true" tabindex="-1"></iframe>'), "only to look at");
	assert.ok(html.includes('"/?omnicore-preview"'), "it says it's a preview");
	assert.ok(html.includes("<h1>TP Theme</h1>") && html.includes("Change theme"));

	// The boxes, in the order each group first appears, the ungrouped one
	// called Settings as there are others
	assert.ok(html.includes('<div class="masonry" data-masonry="44:2">'));
	const headings = [...html.matchAll(/<div class="segment" data-setting-group><h2>([^<]*)<\/h2>/g)].map((m) => m[1]);
	assert.deepEqual(headings, ["Tiles", "Background", "Motion", "Settings"]);
	assert.ok(html.indexOf('id="save"') > html.indexOf('data-key="font"'), "Save after the boxes");

	// The page scrolls as any page does; Save floats over it at the
	// bottom, the shared Save button
	assert.match(html, /<body class="settings-page( back-br)?">/);
	assert.ok(html.includes('<button type="button" class="glass floating-save" id="save">Save</button>'));
	assert.ok(html.includes(`}, { back: "/faces/${face.id}" });`), "saved, back to the face's page");
	assert.ok(!html.includes('id="status"'), "the button says it");
});

test("live preview: the settings as they'd be saved, without saving them", async () => {
	const before = JSON.stringify(faceStore.findFace(face.id).themeConfigs || {});

	const response = await fetch(`http://127.0.0.1:${ADMIN}/faces/${face.id}/theme/preview`, {
		method: "POST",
		headers: { cookie, "Content-Type": "application/json" },
		body: JSON.stringify({ accent: "Teal", rows: "9", glow: "-80", gentle: false, made: "up" })
	});
	assert.equal(response.status, 200);
	const preview = await response.json();

	assert.equal(preview.accent, "Teal");
	assert.equal(preview.glow, -50, "tidied as Save tidies it");
	assert.equal(preview.gentle, false);
	assert.equal(preview.rows, "9", "kept as Save would keep it");
	assert.equal(preview.background, "Solid colour", "the rest: the theme's defaults");
	assert.ok(!("made" in preview), "nothing the theme didn't declare");
	assert.equal(JSON.stringify(faceStore.findFace(face.id).themeConfigs || {}), before, "nothing saved");

	// The page sends every change there, then to the copy of the face
	const { html } = await get(`/faces/${face.id}/theme`);
	assert.ok(html.includes(`fetch("/faces/${face.id}/theme/preview"`));
	assert.ok(html.includes('{ type: "omnicore:preview-settings", themeConfig: themeConfig },'));
	assert.ok(html.includes("previewOrigin"), "only to the face's own address");

	const bare = faceStore.createFace("", "", null, []);
	const refused = await fetch(`http://127.0.0.1:${ADMIN}/faces/${bare.id}/theme/preview`, {
		method: "POST",
		headers: { cookie, "Content-Type": "application/json" },
		body: "{}"
	});
	assert.equal(refused.status, 409, "no theme, nothing to show");
});

test("live preview: the copy takes settings only from the page holding it, on its own machine", () => {
	const script = [...faceEvents.CLIENT_SCRIPT.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
	const helper = script.slice(script.indexOf("const sameMachine"), script.indexOf("// THE ADVANCED EDITOR'S LINE"));
	assert.ok(helper.length > 50, "the same-machine check");
	const block = helper + script.slice(script.indexOf("if (isPreview) {"), script.indexOf("let everConnected"));

	let listen = null;
	const heard = [];
	const parent = {};
	const page = {
		location: { hostname: "192.168.1.20" },
		parent,
		URL,
		CustomEvent: function (type, init) { this.type = type; this.detail = init.detail; },
		addEventListener: (name, run) => { if (name === "message") listen = run; },
		dispatchEvent: (event) => heard.push(event)
	};
	page.window = page;
	vm.createContext(page);
	vm.runInContext("const isPreview = true;\n" + block, page);
	assert.ok(listen, "it listens");

	const settings = { accent: "Teal" };
	const message = (origin, source, data) => listen({ origin, source, data });

	message("http://192.168.1.20:3000", parent, { type: "omnicore:preview-settings", themeConfig: settings });
	assert.equal(heard.length, 1);
	assert.equal(heard[0].type, "omnicore:preview-settings");
	assert.deepEqual(heard[0].detail, { themeConfig: settings });
	assert.equal(page.omniPreviewSettings, settings, "kept for a theme that starts late");

	message("http://evil.example:3000", parent, { type: "omnicore:preview-settings", themeConfig: {} });
	message("http://192.168.1.20:3000", {}, { type: "omnicore:preview-settings", themeConfig: {} });
	message("http://192.168.1.20:3000", parent, { type: "something-else", themeConfig: {} });
	message("http://192.168.1.20:3000", parent, { type: "omnicore:preview-settings", themeConfig: "nope" });
	assert.equal(heard.length, 1, "nothing from anywhere else, or anything else");

	// In a Codespace every port has a host of its own: the same Codespace
	// is the same machine, another one isn't
	const codespace = { ...page, location: { hostname: "omnia-x1-4001.app.github.dev" }, omniPreviewSettings: undefined };
	codespace.window = codespace;
	heard.length = 0;
	vm.createContext(codespace);
	vm.runInContext("const isPreview = true;\n" + block, codespace);
	message("https://omnia-x1-3000.app.github.dev", parent, { type: "omnicore:preview-settings", themeConfig: settings });
	assert.equal(heard.length, 1, "the Settings page from the same Codespace");
	message("https://someone-else-3000.app.github.dev", parent, { type: "omnicore:preview-settings", themeConfig: settings });
	message("https://omnia-x1-3000.app.github.dev.evil.example", parent, { type: "omnicore:preview-settings", themeConfig: settings });
	assert.equal(heard.length, 1, "nothing from another Codespace or a look-alike");
});

test("compact: help behind an ⓘ, a switch on its name's line, buttons for a few short choices", async () => {
	const { html } = await get(`/faces/${face.id}/theme`);

	assert.ok(!html.includes('<div class="help">'), "no help lines");

	// Swatches: chips, the one without a colour named
	const accent = fieldOf(html, "accent");
	assert.ok(accent.includes('<div class="setting-head"><label>Accent colour</label><span class="info-tip"'));
	assert.ok(accent.includes('<input type="hidden" data-key="accent" data-scope="module" data-type="select" value="Blue">'));
	assert.ok(accent.includes('class="tint-chip active" data-choice="Blue" aria-pressed="true" title="Blue" aria-label="Blue"><span class="tint-swatch" style="--colour:#0078d7"></span>'));
	assert.ok(accent.includes('data-choice="Plum" aria-pressed="false" title="Plum" aria-label="Plum"><span>Plum</span>'));

	// A few short choices: buttons
	const rows = fieldOf(html, "rows");
	assert.ok(rows.includes('<div class="tabs setting-choices" role="group" aria-label="Rows">'));
	assert.ok(rows.includes('<button type="button" class="tab-btn active" data-choice="5" aria-pressed="true">5</button>'));

	// Named like its box: the box's heading names it
	const background = fieldOf(html, "background");
	assert.ok(!background.includes("<label>Background</label>"));
	assert.ok(background.includes('aria-label="Background"'), "still named for a screen reader");

	// A switch at the end of its name's line
	assert.match(
		fieldOf(html, "gentle"),
		/<div class="field setting-line"[^>]*>\s*<label for="setting-gentle">Gentle motion<\/label><span class="info-tip"[\s\S]*<input id="setting-gentle" type="checkbox" role="switch" data-key="gentle"/
	);

	// Brightness: the ⓘ by its name, before its reading
	assert.match(fieldOf(html, "glow"), /<label>Wallpaper brightness <span class="info-tip"[\s\S]*<\/span> <span class="muted brightness-reading">Original<\/span>/);

	// Too long to sit side by side: still a dropdown
	assert.ok(fieldOf(html, "font").includes('<select data-key="font"'));
});

test("pressing a button picks it, and tells showWhen", async () => {
	const { html } = await get(`/faces/${face.id}/theme`);
	const script = html.match(/document\.addEventListener\("click", function \(event\) \{\s*const button = event\.target\.closest\("\[data-choice\]"\);[\s\S]*?\n\t\}\);/);
	assert.ok(script, "the page has the buttons' script");

	const heard = [];
	const store = { value: "Solid colour", dispatchEvent: (event) => heard.push(event.type) };
	const buttons = ["Solid colour", "Gradient", "Wallpaper"].map((choice) => ({
		dataset: { choice },
		classes: new Set(),
		pressed: null,
		classList: { toggle(name, on) { if (on) this.owner.classes.add(name); else this.owner.classes.delete(name); } },
		setAttribute(name, value) { this.pressed = value; }
	}));
	const group = { querySelectorAll: () => buttons };
	const field = { querySelector: () => store };
	for (const button of buttons) {
		button.classList.owner = button;
		button.parentElement = group;
		button.closest = () => field;
	}

	let click;
	const page = {
		document: { addEventListener: (name, run) => { click = run; } },
		Event: function (type) { this.type = type; }
	};
	vm.createContext(page);
	vm.runInContext(script[0], page);

	click({ target: { closest: () => buttons[1] } });
	assert.equal(store.value, "Gradient");
	assert.deepEqual(buttons.map((b) => b.pressed), ["false", "true", "false"]);
	assert.ok(buttons[1].classes.has("active") && !buttons[0].classes.has("active"));
	assert.deepEqual(heard, ["change"], "showWhen hears it");
});

test("the copy of the face is marked as one, so the theme can draw a simpler version", async () => {
	const { startFace } = require("../core/face-loader");
	await startFace(face);
	await waitForPort(face.id);

	const copy = await (await fetch(`http://127.0.0.1:${face.id}/?omnicore-preview`)).text();
	assert.match(copy, /<html data-omnicore-preview>/);

	const screen = await (await fetch(`http://127.0.0.1:${face.id}/`)).text();
	assert.ok(!screen.includes("data-omnicore-preview"), "a real screen isn't");
});

test("a face without a theme: no copy of it, and nothing to set", async () => {
	const bare = faceStore.createFace("", "", null, []);
	const { status, html } = await get(`/faces/${bare.id}/theme`);
	assert.equal(status, 200);
	assert.ok(!html.includes(`id="preview"`), "no copy of a face that has no theme");
	assert.ok(html.includes("Choose a theme"));
});

// --- The copy of the face isn't a screen ---------------------------------------------

test("the copy of the face isn't counted as a screen, and gets no notifications", async () => {
	// The page asks for the preview's connection by its address, and so
	// does the face in the Advanced Editor
	assert.ok(faceEvents.CLIENT_SCRIPT.includes('isPreview || isEdit ? "/events?client=preview"'));
	const check = faceEvents.CLIENT_SCRIPT.match(/const isPreview = (\/.*\/)\.test/)[1];
	const isPreview = vm.runInNewContext(check);
	assert.ok(isPreview.test("?omnicore-preview") && isPreview.test("?a=1&omnicore-preview=1"));
	assert.ok(!isPreview.test("?omnicore-previewing") && !isPreview.test(""));

	// A face's events, with a preview and a real screen connected
	const app = express();
	const port = 4321;
	faceEvents.attachEvents(app, { id: port });
	const server = app.listen(port);
	await waitForPort(port);

	const open = (query) =>
		new Promise((resolve) => {
			const request = http.get(`http://127.0.0.1:${port}/events${query}`, (response) => resolve({ request, response }));
		});

	const preview = await open("?client=preview");
	assert.equal(faceEvents.displayCount(port), 0, "a preview alone: no screens");

	const screen = await open("");
	assert.equal(faceEvents.displayCount(port), 1, "a screen: one");

	assert.equal(faceEvents.pushToFace(port, "notification", { title: "Hi" }), 1, "the notification goes to the screen only");
	assert.equal(faceEvents.pushToFace(port, "face-changed", {}), 2, "both reload with the face");

	preview.request.destroy();
	screen.request.destroy();
	faceEvents.closeFace(port);
	await new Promise((resolve) => server.close(resolve));
});
