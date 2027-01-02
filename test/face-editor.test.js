// test/face-editor.test.js
// In short: The Advanced Editor: the face itself, to size, hide, move
//
// The Advanced Editor (core/editor-page.js, /faces/:id/editor) shows the
// face as its theme draws it, in a frame, with every widget's list,
// settings and the hidden ones in panes around it, from the theme's
// editor.json. It saves their sizes, whether they're hidden, the theme's
// per-widget settings and their order.
//
//   - The page: its top pane, and the panes its script draws (the face's
//     frame, the list, every widget's Size with each size's shape and
//     Hidden, the theme's own settings drawn by the page, ids of their
//     own), each widget's pieces as placeholders (a module that doesn't
//     say what its pieces are shows as needing an update)
//   - Save: sizes, Hidden and per-widget settings tidied; the order kept
//     per theme, and /identity hands it to the theme
//   - The order is only kept when the theme lets widgets be rearranged
//   - A theme with no sizes: a Size slider, saved as a number
//   - A theme that lays itself out: the page says so and nothing is saved
//   - The theme page's copy of the face opens it (no button of its own);
//     a widget's page says where its size is set, and saving that page
//     leaves the theme's part alone
//   - The face opened for the editor is marked, and its client script
//     carries the line to the editor (window.omniEdit)
//   - The editor's marks: OmniCore draws them on top of the face, round
//     what the theme marked data-omni-widget; the theme is never told
//     which widget is picked, and picking doesn't draw the face again
//   - A per-widget setting that depends on another (showWhen) goes by
//     its own widget's answer, in every panel; a widget's page leaves
//     the ones that don't apply out of its line about the theme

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
const OLD_MODULE = "fe-old";

const EDITOR = {
	sizes: [
		{ name: "Small", percent: 25, shape: [1, 1] },
		{ name: "Medium", percent: 50, shape: [2, 2] },
		{ name: "Wide", percent: 100, shape: [4, 2] }
	],
	defaultSize: "Medium",
	hide: true,
	order: true,
	perWidget: [{ key: "glow", label: "Glow", type: "boolean", default: false }],
	answers: ["play", "pause", "try"]
};

function writeFixtures(editor) {
	const theme = path.join(themesDir, THEME);
	fs.rmSync(theme, { recursive: true, force: true });
	fs.mkdirSync(theme, { recursive: true });
	fs.writeFileSync(path.join(theme, "theme.json"), JSON.stringify({ name: "FE Theme" }));
	fs.writeFileSync(path.join(theme, "editor.json"), JSON.stringify(editor || EDITOR));
	fs.writeFileSync(path.join(theme, "index.html"), "<!DOCTYPE html><html><head><title>FE</title></head><body></body></html>");

	const plain = path.join(themesDir, PLAIN_THEME);
	fs.mkdirSync(plain, { recursive: true });
	fs.writeFileSync(path.join(plain, "theme.json"), JSON.stringify({ name: "Plain Theme" }));
	fs.writeFileSync(path.join(plain, "index.html"), "<!DOCTYPE html><title>Plain</title>");

	const module = path.join(modulesDir, MODULE);
	fs.mkdirSync(module, { recursive: true });
	fs.writeFileSync(path.join(module, "module.json"), JSON.stringify({ name: "FE Module" }));
	fs.writeFileSync(path.join(module, "settings.json"), JSON.stringify({ settings: [
		{ key: "city", label: "City", type: "text", default: "" },
		{ key: "fieldOrder", label: "Info order", type: "priority", options: [
			{ name: "Temperature", type: "pair" },
			{ name: "Wind", type: "pair" },
			{ name: "Icon", type: "image" },
			{ name: "Pressure", type: "pair" }
		] }
	] }));
	fs.writeFileSync(path.join(module, "index.js"), "module.exports = async (config, count) => ({ title: 'FE', content: [{ type: 'text', value: String(count) }] });");

	const old = path.join(modulesDir, OLD_MODULE);
	fs.mkdirSync(old, { recursive: true });
	fs.writeFileSync(path.join(old, "module.json"), JSON.stringify({ name: "Old Module" }));
	fs.writeFileSync(path.join(old, "index.js"), "module.exports = async () => ({ title: 'Old', content: [] });");
}

let face;
let plainFace;
let cookie;

test.before(async () => {
	resetState();
	writeFixtures();
	face = faceStore.createFace("Editor Face", "", THEME, [
		{ module: MODULE, label: "One", config: { fieldOrder: ["Wind", "Icon", "Temperature", "Pressure"] }, themeConfigs: { [THEME]: { size: "Small" } } },
		{ module: MODULE, label: "Two", config: {}, themeConfigs: { [THEME]: { size: "Wide" } } },
		{ module: OLD_MODULE, label: "Three", config: {}, themeConfigs: { [THEME]: { size: "Medium", hidden: true } } }
	]);
	plainFace = faceStore.createFace("Plain Face", "", PLAIN_THEME, [{ module: MODULE, config: {} }]);
	require("../core/admin-face")();
	await startFace(face);
	await waitForPort(ADMIN);
	await waitForPort(face.id);
	cookie = await signIn(ADMIN);
});

test.after(() => {
	for (const dir of [path.join(themesDir, THEME), path.join(themesDir, PLAIN_THEME), path.join(modulesDir, MODULE), path.join(modulesDir, OLD_MODULE)]) {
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

// The panes the editor's script draws from DATA (editor-page.js
// advancedEditorHtml), as the browser would get them
function panesOf(data) {
	const { EDITOR_SCRIPT } = require("../core/editor-page");
	return new Function(EDITOR_SCRIPT + "; return advancedEditorHtml;")()(data);
}

test("the page: the face's frame, the list, and each widget's settings", async () => {
	const page = await get(`/faces/${face.id}/editor`);
	assert.equal(page.status, 200);
	assert.ok(page.html.includes("editor-page"), "a page that doesn't scroll");
	assert.ok(page.html.includes('<div class="editor-shell" id="editor-shell">'));
	assert.ok(page.html.includes('<header class="segment editor-top">'), "the top pane");
	assert.ok(page.html.includes('id="save"') && page.html.includes('id="editor-undo"'));

	// The panes, drawn by the editor's script from what the page hands it
	const data = dataOf(page.html);
	assert.equal(data.port, face.id, "the face itself, drawn by its theme");
	const panes = panesOf(data);
	assert.ok(panes.includes('class="view-window editor-window"'), "the window");
	assert.ok(panes.includes('<iframe class="editor-frame" id="editor-frame"'), "the face, in a frame");
	assert.ok(panes.includes('id="editor-list"'), "the list of widgets");
	assert.ok(panes.includes('id="editor-player"'), "Play and Pause, since the theme answers them");
	assert.ok(panes.includes('id="editor-full"'), "Full screen");
	assert.ok(panes.includes('id="editor-tray"'), "a tray for the hidden ones, since the theme offers hiding");
	assert.ok(!panes.includes('class="mini" id="editor-undo"'), "Undo is in the top pane here");

	// One panel per widget: its Size and Hidden drawn by the editor, then
	// the theme's own settings drawn by the page, with ids of their own
	assert.equal((panes.match(/class="editor-panel" data-panel="/g) || []).length, 3);
	assert.equal((panes.match(/data-key="size"/g) || []).length, 3);
	assert.equal((panes.match(/data-key="hidden"/g) || []).length, 3);
	assert.equal((panes.match(/data-key="glow"/g) || []).length, 3, "the theme's per-widget setting");
	assert.equal((panes.match(/data-size="Wide" aria-pressed="(true|false)"><span class="editor-shape" style="--w: 4; --h: 2"/g) || []).length, 3, "each size's button shows its shape");
	const ids = [...(page.html.slice(page.html.indexOf("<body"), page.html.lastIndexOf("<script>")) + panes).matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
	assert.equal(new Set(ids).size, ids.length, "no two elements share an id");
	assert.ok(panes.includes("Move earlier") && panes.includes("Move later"), "the theme lets widgets be rearranged");

	assert.deepEqual(data.sizes, [
		{ name: "Small", percent: 25, shape: [1, 1] },
		{ name: "Medium", percent: 50, shape: [2, 2] },
		{ name: "Wide", percent: 100, shape: [4, 2] }
	], "each size's percentage and shape");
	assert.equal(data.widgets[0].values.size, "Small", "each widget's settings, as stored");
	assert.deepEqual(data.answers, ["play", "pause", "try"]);
	assert.deepEqual(data.widgets.map((widget) => widget.name), ["One", "Two", "Three"]);
	assert.deepEqual(data.widgets.map((widget) => widget.moduleId), [MODULE, MODULE, OLD_MODULE]);
	assert.equal(data.widgets[0].total, 4);
	assert.deepEqual(data.widgets[0].content.map((block) => block.type), ["pair", "image", "pair", "pair"], "its pieces as placeholders, in its own Info order");
	assert.equal(data.widgets[0].content[0].label, "Wind");
	assert.ok(!JSON.stringify(data.widgets[0].content).match(/"value":"-?\d/), "no real values, only placeholders");
	assert.ok(data.widgets[2].content.some((block) => block.value === "Needs updating for OmniCore 2.1"), "a module that doesn't say what its pieces are");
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
	assert.equal(dataOf(page.html).canOrder, false);
	assert.ok(!panesOf(dataOf(page.html)).includes("Move earlier"), "no moving when the theme doesn't allow it");
	writeFixtures();
});

test("a theme with no sizes: a Size slider, saved as a number", async () => {
	writeFixtures({ hide: true, order: true, defaultSize: 40 });
	const page = await get(`/faces/${face.id}/editor`);
	const markup = panesOf(dataOf(page.html));
	assert.equal((markup.match(/type="range"[^>]*data-key="size"|data-key="size"[^>]*type="range"/g) || []).length, 3, "a slider on each widget");
	assert.equal(dataOf(page.html).sizes, null, "the theme takes the percentage itself");

	const [one] = faceStore.findFace(face.id).instances;
	await post(`/faces/${face.id}/editor`, { widgets: { [one.id]: { size: "65", hidden: false } } });
	assert.deepEqual(faceStore.findFace(face.id).instances[0].themeConfigs[THEME].size, 65);
	writeFixtures();
	await post(`/faces/${face.id}/editor`, { widgets: { [one.id]: { size: "Wide", hidden: false, glow: true } } });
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

test("the face opened for the editor is marked, and carries the line to it", async () => {
	const edit = await (await fetch(`http://127.0.0.1:${face.id}/?omnicore-edit`)).text();
	assert.ok(edit.includes("<html data-omnicore-edit"), "a theme can tell it's in the editor before it draws anything");
	const wall = await (await fetch(`http://127.0.0.1:${face.id}/`)).text();
	assert.ok(!wall.includes("data-omnicore-edit"), "the face on the wall isn't");

	const { CLIENT_SCRIPT } = require("../core/face-events");
	for (const part of ["window.omniEdit", '"omnicore:edit"', '"picked"', "data-omni-widget", '"tried"', '"motion"']) {
		assert.ok(CLIENT_SCRIPT.includes(part), `the client script has ${part}`);
	}
});

test("the editor's marks: OmniCore draws them on top of the face, and the theme is never told which widget is picked", async () => {
	const { CLIENT_SCRIPT } = require("../core/face-events");
	const { EDITOR_SCRIPT } = require("../core/editor-page");
	const { EDITOR_MARKS_CSS, EDITOR_FACE_CSS } = require("../core/ui-theme");

	// In the face's page: a layer of OmniCore's own, in the top layer, in
	// a box no theme style reaches, with the central theme's look
	for (const part of ['createElement("omnicore-marks")', 'setAttribute("popover", "manual")', "showPopover()", 'attachShadow({ mode: "closed" })', 'message.type === "mark"', '"pointermove"', "getBoundingClientRect()", "borderTopLeftRadius", "requestAnimationFrame(frame)"]) {
		assert.ok(CLIENT_SCRIPT.includes(part), `the client script has ${part}`);
	}
	assert.ok(CLIENT_SCRIPT.includes(JSON.stringify(`<style>${EDITOR_MARKS_CSS}</style>`)), "the marks' look is the central theme's");
	assert.match(EDITOR_MARKS_CSS, /\.omni-mark \{[^}]*left: calc\(var\(--x\) - var\(--gap\)\);/, "placed by what the page measured");
	assert.match(EDITOR_MARKS_CSS, /:host \{[^}]*pointer-events: none !important;/, "clicks go through to the face");

	// The editor: the draw the theme gets has no picked; picking sends a
	// mark, and doesn't draw the face again
	const sendDraw = EDITOR_SCRIPT.slice(EDITOR_SCRIPT.indexOf("function sendDraw("), EDITOR_SCRIPT.indexOf("function sendMark("));
	assert.ok(!sendDraw.includes("picked"), "the theme is never told which widget is picked");
	const pick = EDITOR_SCRIPT.slice(EDITOR_SCRIPT.indexOf("function pick(id, bring)"), EDITOR_SCRIPT.indexOf("// ---- Changes in the picked widget's panel"));
	assert.ok(pick.includes("sendMark();") && !pick.includes("sendDraw") && !pick.includes(" draw();"), "picking only moves the marks");
	assert.ok(EDITOR_SCRIPT.includes('send({ type: "mark", id: picked });'));

	// A widget the theme marked looks like something to click, in the
	// editor only
	const edit = await (await fetch(`http://127.0.0.1:${face.id}/?omnicore-edit`)).text();
	const wall = await (await fetch(`http://127.0.0.1:${face.id}/`)).text();
	assert.ok(edit.includes(`<style>${EDITOR_FACE_CSS}</style></head>`), "in the editor");
	assert.ok(!wall.includes(EDITOR_FACE_CSS), "not on the wall");
});

test("a per-widget setting that depends on another goes by its own widget's answer", async () => {
	writeFixtures({
		...EDITOR,
		perWidget: [
			...EDITOR.perWidget,
			{ key: "glowColour", label: "Glow colour", type: "color", default: "#ff0000", showWhen: { key: "glow", equals: true } }
		]
	});

	// Every panel has it, marked with what it depends on
	const panes = panesOf(dataOf((await get(`/faces/${face.id}/editor`)).html));
	assert.equal((panes.match(/data-when-key="glow" data-when-is="true"/g) || []).length, 3, "in each widget's panel");

	// The editor shows or hides it by the setting in the same panel, never
	// another widget's (the same keys are in every panel). One that
	// follows a hidden setting is hidden too.
	const { EDITOR_SCRIPT } = require("../core/editor-page");
	const editorConditions = new Function("CSS", EDITOR_SCRIPT + "; return editorConditions;")({ escape: (text) => text });

	function panel(glowing) {
		const glow = { type: "checkbox", checked: glowing, value: "on", closest: () => ({ hidden: false }) };
		const colourField = { dataset: { whenKey: "glow", whenIs: "true" }, hidden: false };
		const colour = { type: "color", value: "#ff0000", closest: () => colourField };
		const strengthField = { dataset: { whenKey: "glowColour", whenIs: "#ff0000" }, hidden: false };
		const controls = { '[data-key="glow"]': glow, '[data-key="glowColour"]': colour };
		return {
			colourField,
			strengthField,
			querySelectorAll: (selector) => (selector === "[data-when-key]" ? [colourField, strengthField] : []),
			querySelector: (selector) => controls[selector] || null
		};
	}

	const on = panel(true);
	const off = panel(false);
	editorConditions(on, false);
	editorConditions(off, false);
	assert.equal(on.colourField.hidden, false, "shown where its widget glows");
	assert.equal(off.colourField.hidden, true, "hidden where its widget doesn't");
	assert.equal(on.strengthField.hidden, false);
	assert.equal(off.strengthField.hidden, true, "and what follows it, with it");

	// Create Dashboard's own conditions leave the panels to the editor
	const { WIDGET_FORM_SCRIPT } = require("../core/widget-form");
	assert.ok(WIDGET_FORM_SCRIPT.includes('if (field.closest("[data-panel]")) continue;'));

	// A widget's page: only what applies
	const one = faceStore.findFace(face.id).instances.find((i) => i.label === "One");
	await post(`/faces/${face.id}/editor`, { widgets: { [one.id]: { size: "Wide", hidden: false, glow: false, glowColour: "#00ff00" } } });
	let widget = await get(`/faces/${face.id}/modules/${encodeURIComponent(one.id)}`);
	assert.ok(widget.html.includes("Wide, Glow false. Its size"), "no colour while it doesn't glow");

	await post(`/faces/${face.id}/editor`, { widgets: { [one.id]: { size: "Wide", hidden: false, glow: true, glowColour: "#00ff00" } } });
	widget = await get(`/faces/${face.id}/modules/${encodeURIComponent(one.id)}`);
	assert.ok(widget.html.includes("Wide, Glow true, Glow colour #00ff00. Its size"));

	writeFixtures();
});
