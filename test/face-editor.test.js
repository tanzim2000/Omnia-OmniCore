// test/face-editor.test.js
// In short: The Advanced Editor: a plan of the face, to size, hide, move
//
// The Advanced Editor (core/editor-page.js, /faces/:id/editor) draws a face's
// widgets on a plan of the face, from the theme's editor.json, and saves
// their sizes, whether they're hidden, the theme's per-widget settings and
// their order.
//
//   - The page: the window, the grid (its rows from the theme's setting),
//     every widget's settings drawn by OmniCore with ids of its own, and
//     the pieces each box would show (its Info order)
//   - Save: sizes, Hidden and per-widget settings tidied; the order kept
//     per theme, and /identity hands it to the theme
//   - The order is only kept when the theme lets widgets be rearranged
//   - A theme that lays itself out: the page says so and nothing is saved
//   - The theme page's copy of the face opens it (no button of its own);
//     a widget's page says where its size is set, and saving that page
//     leaves the theme's part alone

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const faceStore = require("../core/face-store");
const { startFace } = require("../core/face-loader");
const { resetState, waitForPort, signIn, modulesDir, themesDir } = helpers;

const ADMIN = 3000;
const THEME = "fe-theme";
const PLAIN_THEME = "fe-plain";
const MODULE = "fe-module";

const EDITOR = {
	layout: "tiles",
	tiles: { flow: "columns", rows: { fromSetting: "rows" } },
	sizes: [
		{ name: "Small", span: [1, 1], fits: 1 },
		{ name: "Medium", span: [2, 2], fits: 3, fetches: "all" },
		{ name: "Wide", span: [4, 2], fits: 5, fetches: "all" }
	],
	defaultSize: "Medium",
	hide: true,
	order: true,
	perWidget: [{ key: "glow", label: "Glow", type: "boolean", default: false }]
};

function writeFixtures(editor) {
	const theme = path.join(themesDir, THEME);
	fs.rmSync(theme, { recursive: true, force: true });
	fs.mkdirSync(theme, { recursive: true });
	fs.writeFileSync(path.join(theme, "theme.json"), JSON.stringify({ name: "FE Theme" }));
	fs.writeFileSync(path.join(theme, "settings.json"), JSON.stringify({ settings: [{ key: "rows", label: "Rows", type: "number", default: 6 }] }));
	fs.writeFileSync(path.join(theme, "editor.json"), JSON.stringify(editor || EDITOR));
	fs.writeFileSync(path.join(theme, "index.html"), "<!DOCTYPE html><title>FE</title>");

	const plain = path.join(themesDir, PLAIN_THEME);
	fs.mkdirSync(plain, { recursive: true });
	fs.writeFileSync(path.join(plain, "theme.json"), JSON.stringify({ name: "Plain Theme" }));
	fs.writeFileSync(path.join(plain, "index.html"), "<!DOCTYPE html><title>Plain</title>");

	const module = path.join(modulesDir, MODULE);
	fs.mkdirSync(module, { recursive: true });
	fs.writeFileSync(path.join(module, "module.json"), JSON.stringify({ name: "FE Module" }));
	fs.writeFileSync(path.join(module, "settings.json"), JSON.stringify({ settings: [
		{ key: "city", label: "City", type: "text", default: "" },
		{ key: "fieldOrder", label: "Info order", type: "priority", options: ["Temperature", "Wind", "Humidity", "Pressure"] }
	] }));
	fs.writeFileSync(path.join(module, "index.js"), "module.exports = async (config, count) => ({ title: 'FE', content: [{ type: 'text', value: String(count) }] });");
}

let face;
let plainFace;
let cookie;

test.before(async () => {
	resetState();
	writeFixtures();
	face = faceStore.createFace("Editor Face", "", THEME, [
		{ module: MODULE, label: "One", config: { fieldOrder: ["Wind", "Temperature", "Humidity", "Pressure"] }, themeConfigs: { [THEME]: { size: "Small" } } },
		{ module: MODULE, label: "Two", config: {}, themeConfigs: { [THEME]: { size: "Wide" } } },
		{ module: MODULE, label: "Three", config: {}, themeConfigs: { [THEME]: { size: "Medium", hidden: true } } }
	]);
	plainFace = faceStore.createFace("Plain Face", "", PLAIN_THEME, [{ module: MODULE, config: {} }]);
	require("../core/admin-face")();
	await startFace(face);
	await waitForPort(ADMIN);
	await waitForPort(face.id);
	cookie = await signIn(ADMIN);
});

test.after(() => {
	for (const dir of [path.join(themesDir, THEME), path.join(themesDir, PLAIN_THEME), path.join(modulesDir, MODULE)]) {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

async function get(address) {
	const response = await fetch(`http://127.0.0.1:${ADMIN}${address}`, { headers: { cookie } });
	return { status: response.status, html: await response.text() };
}

async function post(address, body) {
	return fetch(`http://127.0.0.1:${ADMIN}${address}`, {
		method: "POST",
		headers: { cookie, "Content-Type": "application/json" },
		body: JSON.stringify(body)
	});
}

// The JSON the page's script starts from
function dataOf(html) {
	const match = html.match(/const DATA = (\{[\s\S]*?\});\n/);
	assert.ok(match, "the page hands its script its data");
	return JSON.parse(match[1]);
}

test("the page: the window, the grid from the theme's Rows, and each widget's settings", async () => {
	const page = await get(`/faces/${face.id}/editor`);
	assert.equal(page.status, 200);
	assert.ok(page.html.includes('class="view-window editor-window"'), "the window");
	assert.ok(page.html.includes('class="editor-grid flow-columns" id="editor-grid" style="--rows: 6"'), "six rows: the face's own Rows setting");
	assert.ok(page.html.includes('id="editor-full"'), "Full screen");
	assert.ok(page.html.includes('id="editor-tray"'), "a tray for the hidden ones, since the theme offers hiding");
	assert.ok(page.html.includes('id="save"'));

	// One panel per widget, each with OmniCore's fields and ids of its own
	// (only the page's markup, not its script)
	const markup = page.html.slice(page.html.indexOf("<body"), page.html.lastIndexOf("<script>"));
	assert.equal((markup.match(/class="editor-panel" data-panel="/g) || []).length, 3);
	assert.equal((markup.match(/data-key="size"/g) || []).length, 3);
	assert.equal((markup.match(/data-key="hidden"/g) || []).length, 3);
	assert.equal((markup.match(/data-key="glow"/g) || []).length, 3, "the theme's per-widget setting");
	const ids = [...markup.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
	assert.equal(new Set(ids).size, ids.length, "no two elements share an id");
	assert.ok(page.html.includes("Move earlier") && page.html.includes("Move later"), "the theme lets widgets be rearranged");

	const data = dataOf(page.html);
	assert.deepEqual(data.sizes, { Small: { w: 1, h: 1, fits: 1 }, Medium: { w: 2, h: 2, fits: 3 }, Wide: { w: 4, h: 2, fits: 5 } });
	assert.deepEqual(data.widgets.map((widget) => widget.name), ["One", "Two", "Three"]);
	assert.deepEqual(data.widgets[0].pieces, ["Wind", "Temperature", "Humidity", "Pressure"], "its own Info order, as set");
	assert.equal(data.canOrder, true);

	// Its script is a working program
	const scripts = [...page.html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
	assert.ok(scripts.some((script) => script.includes("const DATA = ")));
	for (const script of scripts) assert.doesNotThrow(() => new Function(script));
});

test("Save: sizes, Hidden and the theme's own settings, tidied; the order kept for this theme", async () => {
	const [one, two, three] = faceStore.findFace(face.id).instances;
	const response = await post(`/faces/${face.id}/editor`, {
		order: [three.id, "not-a-widget", one.id, two.id, one.id],
		widgets: {
			[one.id]: { size: "Wide", hidden: false, glow: "true", stray: "x" },
			[two.id]: { size: "Small", hidden: true, glow: false },
			[three.id]: { size: "Medium", hidden: false, glow: false },
			"not-a-widget": { size: "Wide" }
		}
	});
	assert.equal(response.status, 200);

	const saved = faceStore.findFace(face.id);
	assert.deepEqual(saved.instances.find((i) => i.id === one.id).themeConfigs[THEME], { size: "Wide", hidden: false, glow: true });
	assert.deepEqual(saved.instances.find((i) => i.id === two.id).themeConfigs[THEME], { size: "Small", hidden: true, glow: false });
	assert.deepEqual(saved.orders[THEME], [three.id, one.id, two.id], "only this face's widgets, each once");

	const identity = await (await fetch(`http://127.0.0.1:${face.id}/identity`)).json();
	assert.deepEqual(identity.instances.map((i) => i.id), [three.id, one.id, two.id], "the theme gets them in that order");
	assert.ok(!("orders" in identity), "the stored orders stay OmniCore's");
	assert.deepEqual(identity.instances.map((i) => i.themeConfig.size), ["Medium", "Wide", "Small"]);

	const page = dataOf((await get(`/faces/${face.id}/editor`)).html);
	assert.deepEqual(page.order, [three.id, one.id, two.id], "the editor opens in the saved order");
});

test("the order is only kept when the theme lets widgets be rearranged", async () => {
	writeFixtures({ ...EDITOR, order: false });
	const before = faceStore.findFace(face.id).orders[THEME];
	const [one, two, three] = faceStore.findFace(face.id).instances;
	await post(`/faces/${face.id}/editor`, { order: [one.id, two.id, three.id], widgets: {} });
	assert.deepEqual(faceStore.findFace(face.id).orders[THEME], before);

	const page = await get(`/faces/${face.id}/editor`);
	assert.ok(!page.html.includes("Move earlier"), "no moving when the theme doesn't allow it");
	assert.equal(dataOf(page.html).canOrder, false);
	writeFixtures();
});

test("a theme that lays itself out: the page says so, and nothing is saved", async () => {
	const page = await get(`/faces/${plainFace.id}/editor`);
	assert.equal(page.status, 200);
	assert.ok(page.html.includes("Plain Theme lays its widgets out itself"));
	assert.ok(page.html.includes("<h1>Advanced Editor</h1>"));
	assert.ok(!page.html.includes('id="save"'));
	assert.equal((await post(`/faces/${plainFace.id}/editor`, { widgets: {} })).status, 409);
	const plainTheme = (await get(`/faces/${plainFace.id}/theme`)).html;
	assert.ok(!plainTheme.includes(`href="/faces/${plainFace.id}/editor"`), "and the theme page doesn't offer it");
	assert.ok(plainTheme.includes(`<div class="segment face-preview" id="preview" data-port="${plainFace.id}">`), "its copy of the face is just a picture");
});

test("the theme page goes to it; a widget's page says where its size is set and leaves it alone", async () => {
	const themePage = (await get(`/faces/${face.id}/theme`)).html;
	assert.ok(themePage.includes(`<a class="segment face-preview editable" id="preview" data-port="${face.id}" href="/faces/${face.id}/editor" aria-label="Advanced Editor">`), "the copy of the face opens the Advanced Editor");
	assert.ok(themePage.includes('<span class="change-label" aria-hidden="true">Advanced Editor</span>'), "and says so on hover");
	assert.ok(!themePage.includes("Arrange the face"), "no button of its own");

	const one = faceStore.findFace(face.id).instances.find((i) => i.label === "One");
	const widget = await get(`/faces/${face.id}/modules/${encodeURIComponent(one.id)}`);
	assert.ok(widget.html.includes("In FE Theme"));
	assert.ok(widget.html.includes("Wide, Glow true. Its size and its place on the face are set in the Advanced Editor"), "what it is now, in a line");
	assert.ok(widget.html.includes("Open the Advanced Editor"));
	assert.ok(widget.html.includes(`href="/faces/${face.id}/editor"`));
	assert.ok(!widget.html.includes('data-scope="theme"'), "no theme fields here");

	const before = faceStore.findFace(face.id).instances.find((i) => i.id === one.id).themeConfigs[THEME];
	const response = await post(`/faces/${face.id}/modules/${encodeURIComponent(one.id)}`, { label: "One", config: { city: "Regina" }, themeConfig: {} });
	assert.equal(response.status, 200);
	const after = faceStore.findFace(face.id).instances.find((i) => i.id === one.id);
	assert.equal(after.config.city, "Regina");
	assert.deepEqual(after.themeConfigs[THEME], before, "saving the widget's page keeps its size");
});
