// test/arrange.test.js
// In short: Create Dashboard's Arrange step, on a draft of the face
//
// Since 2.1.0 a face's widgets are sized, hidden and put in order in the
// Advanced Editor, and in Create Dashboard that's its Arrange step
// (wizard-face.js). The theme draws the face being made from a draft of
// it (face-drafts.js): held only in memory, served on the port the face
// will get, with nothing run and nothing written until Finish.
//
//   - A draft: on the next face's port, held from other faces meanwhile;
//     its widgets as placeholders; the theme marked for the editor and
//     given the face (its widgets named by their places in the wizard)
//   - Nothing runs and nothing is written for it: /api says the face
//     isn't made yet, without calling the module
//   - Asked again with its token, the same draft changes, on the same port
//   - Finish closes it first: the face takes its port, in the arranged
//     order and with the arranged sizes
//   - Cancel closes it, and so does being left alone; only a few at once
//   - The wizard: Arrange after the theme's settings, the editor's script
//     on the page, no theme fields on a widget's own step

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const faceStore = require("../core/face-store");
const faceDrafts = require("../core/face-drafts");
const { formThemes } = require("../core/widget-form");
const { resetState, waitForPort, modulesDir, themesDir } = helpers;

const WIZARD = 3999;
const THEME = "ar-theme";
const PLAIN_THEME = "ar-plain";
const MODULE = "ar-module";
const OLD_MODULE = "ar-old";
const CALLED = path.join(os.tmpdir(), `omnia-arrange-called-${process.pid}`);

function writeFixtures() {
	const theme = path.join(themesDir, THEME);
	fs.mkdirSync(theme, { recursive: true });
	fs.writeFileSync(path.join(theme, "theme.json"), JSON.stringify({ name: "AR Theme" }));
	fs.writeFileSync(path.join(theme, "settings.json"), JSON.stringify({ settings: [{ key: "accent", type: "text", label: "Accent", default: "blue" }] }));
	fs.writeFileSync(path.join(theme, "editor.json"), JSON.stringify({
		sizes: [{ name: "Small", percent: 25, shape: [1, 1] }, { name: "Wide", percent: 100, shape: [4, 2] }],
		defaultSize: "Small",
		hide: true,
		order: true,
		perWidget: [{ key: "glow", label: "Glow", type: "boolean", default: false }],
		answers: ["try"]
	}));
	fs.writeFileSync(path.join(theme, "index.html"), "<!DOCTYPE html><html><head><title>AR</title></head><body></body></html>");

	const plain = path.join(themesDir, PLAIN_THEME);
	fs.mkdirSync(plain, { recursive: true });
	fs.writeFileSync(path.join(plain, "theme.json"), JSON.stringify({ name: "AR Plain" }));
	fs.writeFileSync(path.join(plain, "index.html"), "<!DOCTYPE html><title>Plain</title>");

	// A module that leaves a mark if it's ever called
	const module = path.join(modulesDir, MODULE);
	fs.mkdirSync(module, { recursive: true });
	fs.writeFileSync(path.join(module, "module.json"), JSON.stringify({ name: "AR Module" }));
	fs.writeFileSync(path.join(module, "settings.json"), JSON.stringify({ settings: [
		{ key: "pieceOrder", label: "Info order", type: "priority", options: [{ name: "Big", type: "text" }, { name: "Small print", type: "pair" }] }
	] }));
	fs.writeFileSync(path.join(module, "index.js"), `module.exports = async () => { require("fs").writeFileSync(${JSON.stringify(CALLED)}, "yes"); return { title: "AR", content: [] }; };`);

	const old = path.join(modulesDir, OLD_MODULE);
	fs.mkdirSync(old, { recursive: true });
	fs.writeFileSync(path.join(old, "module.json"), JSON.stringify({ name: "AR Old" }));
	fs.writeFileSync(path.join(old, "index.js"), "module.exports = async () => ({ title: 'Old', content: [] });");
}

// What the wizard holds by the time it gets to Arrange
function wizardFace(extra) {
	return {
		name: "Arranged",
		title: "",
		theme: THEME,
		themeConfig: { accent: "teal" },
		instances: [
			{ module: MODULE, label: "First", config: {}, themeConfig: { size: "Small", hidden: false } },
			{ module: OLD_MODULE, label: "", config: {}, themeConfig: { size: "Wide", hidden: false } }
		],
		...extra
	};
}

async function post(address, body) {
	const response = await fetch(`http://127.0.0.1:${WIZARD}${address}`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body || {})
	});
	return { status: response.status, body: await response.json() };
}

async function answers(port) {
	try {
		await fetch(`http://127.0.0.1:${port}/identity`);
		return true;
	} catch (error) {
		return false;
	}
}

test.before(async () => {
	resetState();
	writeFixtures();
	fs.rmSync(CALLED, { force: true });
	require("../core/wizard-face")();
	await waitForPort(WIZARD);
});

test.after(() => {
	for (const dir of [path.join(themesDir, THEME), path.join(themesDir, PLAIN_THEME), path.join(modulesDir, MODULE), path.join(modulesDir, OLD_MODULE)]) {
		fs.rmSync(dir, { recursive: true, force: true });
	}
	fs.rmSync(CALLED, { force: true });
});

let first;

test("a draft: on the next face's port, held meanwhile, its widgets as placeholders", async () => {
	const next = faceStore.nextDashboardPort();
	const { status, body } = await post("/drafts", wizardFace());
	assert.equal(status, 200);
	first = body;

	assert.equal(first.port, next, "the port the face will get");
	assert.match(first.token, /^[0-9a-f]{24}$/);
	assert.notEqual(faceStore.nextDashboardPort(), first.port, "no other face is given it meanwhile");

	assert.equal(first.widgets.length, 2, "one per widget, in the wizard's order");
	assert.equal(first.widgets[0].total, 2);
	assert.deepEqual(first.widgets[0].content.map((block) => block.type), ["text", "pair"]);
	assert.ok(first.widgets[1].content.some((block) => block.value === "Needs updating for OmniCore 2.1"));

	const identity = await (await fetch(`http://127.0.0.1:${first.port}/identity`)).json();
	assert.deepEqual(identity.instances.map((instance) => instance.id), ["wizard-instance-0", "wizard-instance-1"], "named by their places in the wizard");
	assert.equal(identity.themeConfig.accent, "teal", "the theme's settings from the wizard");
	assert.deepEqual(identity.instances.map((instance) => instance.themeConfig.size), ["Small", "Wide"]);

	const page = await (await fetch(`http://127.0.0.1:${first.port}/?omnicore-edit`)).text();
	assert.ok(page.includes("<html data-omnicore-edit>"), "the theme draws itself for the editor");
	assert.ok(page.includes("window.omniEdit"), "with the line to it");
});

test("nothing runs and nothing is written for a draft", async () => {
	const response = await fetch(`http://127.0.0.1:${first.port}/api/wizard-instance-0`);
	assert.equal(response.status, 200);
	const envelope = await response.json();
	assert.ok(envelope.content.some((block) => block.value === "Shows once the face is made"));
	assert.ok(!fs.existsSync(CALLED), "the module isn't called");
	assert.deepEqual(faceStore.readFaces(), [], "no face is written");
	assert.equal((await fetch(`http://127.0.0.1:${first.port}/select-theme`, { method: "POST" })).status, 404);
});

test("asked again with its token: the same draft changes, on the same port", async () => {
	const changed = wizardFace({ token: first.token });
	changed.instances[0].label = "Renamed";
	changed.instances.push({ module: MODULE, label: "Third", config: {}, themeConfig: {} });

	const { body } = await post("/drafts", changed);
	assert.equal(body.token, first.token);
	assert.equal(body.port, first.port);
	assert.equal(body.widgets.length, 3);

	const identity = await (await fetch(`http://127.0.0.1:${first.port}/identity`)).json();
	assert.deepEqual(identity.instances.map((instance) => instance.label), ["Renamed", "", "Third"]);

	assert.equal((await post("/drafts", { theme: "no-such-theme" })).status, 400, "a theme is needed");
});

test("Finish closes it first: the face takes its port, arranged", async () => {
	const made = wizardFace({
		draft: first.token,
		order: ["wizard-instance-1", "wizard-instance-0"],
		instances: [
			{ module: MODULE, label: "First", config: {}, themeConfig: { size: "Wide", hidden: false, glow: "true" } },
			{ module: OLD_MODULE, label: "", config: {}, themeConfig: { size: "Small", hidden: true } }
		]
	});

	const { status, body } = await post("/faces", made);
	assert.equal(status, 200);
	assert.equal(body.id, first.port, "the port it was shown on");

	const face = faceStore.findFace(body.id);
	assert.deepEqual(face.orders[THEME], [face.instances[1].id, face.instances[0].id], "in the order it was arranged in");
	assert.deepEqual(face.instances[0].themeConfigs[THEME], { size: "Wide", hidden: false, glow: true });
	assert.deepEqual(face.instances[1].themeConfigs[THEME], { size: "Small", hidden: true });

	const identity = await (await fetch(`http://127.0.0.1:${body.id}/identity`)).json();
	assert.deepEqual(identity.instances.map((instance) => instance.module), [OLD_MODULE, MODULE], "the theme gets them in that order");
	assert.ok(!identity.instances[0].id.startsWith("wizard-instance-"), "a real face now");
});

test("Cancel closes it, so does being left alone, and only a few are open at once", async () => {
	const { body: one } = await post("/drafts", wizardFace());
	assert.ok(await answers(one.port));
	assert.deepEqual((await post(`/drafts/${one.token}/close`)).body, { closed: true });
	assert.equal(await answers(one.port), false, "the port is free again");
	assert.equal(faceStore.nextDashboardPort(), one.port);

	const { body: two } = await post("/drafts", wizardFace());
	await faceDrafts.sweep(Date.now() + faceDrafts.IDLE_MS / 2);
	assert.ok(await answers(two.port), "still in use");
	await faceDrafts.sweep(Date.now() + faceDrafts.IDLE_MS + 1000);
	assert.equal(await answers(two.port), false, "left alone too long");

	const open = [];
	for (let n = 0; n < faceDrafts.MOST; n++) open.push((await post("/drafts", wizardFace())).body);
	assert.equal(new Set(open.map((draft) => draft.port)).size, open.length, "each on a port of its own");
	const more = (await post("/drafts", wizardFace())).body;
	assert.equal(await faceDrafts.closeDraft(open[0].token), false, "the oldest went, to make room");
	assert.equal(more.port, open[0].port, "and the new one has its port");
	for (const draft of open.slice(1).concat(more)) assert.equal(await faceDrafts.closeDraft(draft.token), true);
});

test("the wizard: Arrange after the theme's settings, and no theme fields on a widget's step", async () => {
	const html = await (await fetch(`http://127.0.0.1:${WIZARD}/create-dashboard`)).text();
	assert.ok(html.includes("function advancedEditor(DATA, hooks)"), "the Advanced Editor's own script");
	assert.ok(html.includes('return ["Arrange", "Size, hide and arrange the widgets, on the face itself."];'));
	assert.ok(html.includes("return themeStep() + (hasThemeStep() ? 1 : 0);"), "after the theme's settings");
	assert.ok(html.includes("Boolean(theme && theme.editor && face.instances.length)"), "only for a theme that can be edited, with widgets");
	assert.ok(!html.includes(`'<h2 class="part">In '`), "a widget's own step has no theme part");
	assert.ok(html.includes('window.addEventListener("pagehide", function () { closeDraft(true); });'), "the tab going closes the draft");

	const themes = formThemes();
	const editable = themes.find((theme) => theme.id === THEME);
	assert.deepEqual(editable.editor.sizes.map((size) => size.name), ["Small", "Wide"]);
	assert.deepEqual(editable.editor.answers, ["try"]);
	assert.equal(themes.find((theme) => theme.id === PLAIN_THEME).editor, null, "a theme that lays itself out has no Arrange");
});
