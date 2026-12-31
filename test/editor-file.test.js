// test/editor-file.test.js
// In short: A theme's editor.json, and each widget's settings from it
//
// Since 2.1.0 a theme says what can be changed about each widget in
// editor.json (core/editor-file.js), in place of instance-settings.json.
// A widget's size is a percentage: a theme either offers that as it is (a
// Size slider), or names sizes of its own and translates each to one.
//
//   - A good file is read and filled in; a missing one means not editable
//   - Each way a file can be wrong makes the theme not editable, with one
//     line in the log saying what's wrong; layout and tiles are retired
//   - Each widget's settings: its size (names, or a slider), Hidden when
//     the theme offers hiding, then the theme's per-widget settings
//   - A module that doesn't want a tile starts hidden; a size the theme no
//     longer has (or "Hidden" from before 2.1.0) becomes the default
//   - A widget's percentage: its size's, its own, or 100 when hidden
//   - /api hands the module the count for that percentage, and ignores a
//     `?percent=` from an editable theme
//   - instance-settings.json isn't read any more

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const faceStore = require("../core/face-store");
const themeLoader = require("../core/theme-loader");
const { readEditor, widgetFields, percentFor } = require("../core/editor-file");
const { startFace } = require("../core/face-loader");
const { resetState, waitForPort, modulesDir, themesDir } = helpers;

const THEME = "editor-theme";
const GOOD = {
	sizes: [
		{ name: "Small", percent: 10, shape: [1, 1] },
		{ name: "Medium", percent: 40, shape: [2, 2] },
		{ name: "Wide", percent: 100 }
	],
	defaultSize: "Medium",
	hide: true,
	order: true,
	perWidget: [{ key: "tileColour", label: "Tile colour", type: "color", default: "#0078d7" }],
	answers: ["play", "pause", "try", "try"]
};

// A theme of its own
function writeTheme(editor, extra) {
	const dir = path.join(themesDir, THEME);
	fs.rmSync(dir, { recursive: true, force: true });
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, "theme.json"), JSON.stringify({ name: "Editor Theme" }));
	fs.writeFileSync(path.join(dir, "index.html"), "<!DOCTYPE html><title>Editor Theme</title>");
	if (editor !== undefined) {
		fs.writeFileSync(path.join(dir, "editor.json"), typeof editor === "string" ? editor : JSON.stringify(editor));
	}
	for (const [name, text] of Object.entries(extra || {})) fs.writeFileSync(path.join(dir, name), text);
}

// What OmniCore logs while `fn` runs
function logged(fn) {
	const lines = [];
	const real = console.log;
	console.log = (...parts) => lines.push(parts.join(" "));
	try { fn(); } finally { console.log = real; }
	return lines.join("\n");
}

test.before(() => resetState());
test.after(() => fs.rmSync(path.join(themesDir, THEME), { recursive: true, force: true }));

test("a good editor.json is read and filled in; no file means not editable", () => {
	writeTheme(GOOD);
	const editor = readEditor(THEME);
	assert.deepEqual(editor.sizes, [
		{ name: "Small", percent: 10, shape: [1, 1] },
		{ name: "Medium", percent: 40, shape: [2, 2] },
		{ name: "Wide", percent: 100 }
	]);
	assert.equal(editor.defaultSize, "Medium");
	assert.equal(editor.hide, true);
	assert.equal(editor.order, true);
	assert.deepEqual(editor.answers, ["play", "pause", "try"], "each answer once");
	assert.deepEqual(editor.perWidget.map((field) => field.key), ["tileColour"]);

	writeTheme({ sizes: GOOD.sizes });
	const plain = readEditor(THEME);
	assert.equal(plain.defaultSize, "Small", "no defaultSize: the first size");
	assert.equal(plain.hide, false);
	assert.equal(plain.order, false);
	assert.deepEqual(plain.answers, []);
	assert.deepEqual(plain.perWidget, []);

	writeTheme({ order: true });
	const percent = readEditor(THEME);
	assert.deepEqual(percent.sizes, [], "no sizes: the size is a percentage");
	assert.equal(percent.defaultSize, 50, "starting at half");

	writeTheme({ defaultSize: 25 });
	assert.equal(readEditor(THEME).defaultSize, 25);

	writeTheme(undefined);
	assert.equal(readEditor(THEME), null);
	assert.deepEqual(themeLoader.readInstanceSchema(THEME), [], "nothing to set per widget");
});

test("each way a file can be wrong: not editable, and the log says why", () => {
	const wrong = [
		["{ not json", "can't be read"],
		[[1, 2], "it isn't an object"],
		[{ ...GOOD, sizes: [] }, "sizes is a list of sizes, or left out"],
		[{ ...GOOD, sizes: [{ percent: 10 }] }, "size 1 has no name"],
		[{ ...GOOD, sizes: [{ name: "A", percent: 10 }, { name: "A", percent: 20 }] }, 'two sizes are called "A"'],
		[{ ...GOOD, sizes: [{ name: "A" }] }, 'size "A" needs a percent'],
		[{ ...GOOD, sizes: [{ name: "B", percent: 120 }] }, 'size "B" needs a percent, a whole number from 1 to 100'],
		[{ ...GOOD, sizes: [{ name: "A", percent: 10, shape: [1] }] }, 'size "A": shape is two whole numbers'],
		[{ ...GOOD, defaultSize: "Huge" }, 'defaultSize "Huge" isn\'t one of its sizes'],
		[{ defaultSize: "Medium" }, "with no sizes, defaultSize is a percentage"],
		[{ ...GOOD, hide: "yes" }, "hide is true or false"],
		[{ ...GOOD, order: 1 }, "order is true or false"],
		[{ ...GOOD, answers: "play" }, "answers is a list"]
	];

	for (const [file, said] of wrong) {
		writeTheme(file);
		let editor;
		const log = logged(() => { editor = readEditor(THEME); });
		assert.equal(editor, null, `not editable: ${said}`);
		assert.ok(log.includes(said), `the log says: ${said}\n${log}`);
	}

	// What it doesn't know is said, and the rest still works
	writeTheme({ ...GOOD, layout: "tiles", tiles: {}, answers: ["dance", "show"] });
	let editor;
	const log = logged(() => { editor = readEditor(THEME); });
	assert.deepEqual(editor.answers, ["show"]);
	assert.ok(log.includes('"layout" isn\'t read since OmniCore 2.1.0'));
	assert.ok(log.includes('"tiles" isn\'t read since OmniCore 2.1.0'));
	assert.ok(log.includes('"dance" isn\'t something a theme answers'));
});

test("each widget's settings: size, Hidden when offered, then the theme's own", () => {
	writeTheme(GOOD);
	const fields = themeLoader.readInstanceSchema(THEME);
	assert.deepEqual(fields.map((field) => [field.key, field.type]), [["size", "select"], ["hidden", "boolean"], ["tileColour", "color"]]);
	assert.deepEqual(fields[0].options, ["Small", "Medium", "Wide"]);
	assert.equal(fields[0].default, "Medium");

	assert.deepEqual(widgetFields({ ...readEditor(THEME), hide: false }).map((field) => field.key), ["size", "tileColour"], "no hiding offered: no Hidden");

	writeTheme({ hide: true, defaultSize: 30 });
	const slider = themeLoader.readInstanceSchema(THEME);
	assert.deepEqual(slider.map((field) => [field.key, field.type]), [["size", "slider"], ["hidden", "boolean"]], "no sizes: a Size slider");
	assert.equal(slider[0].default, 30);

	writeTheme({ ...GOOD, perWidget: [{ key: "size", type: "text" }, { key: "hidden", type: "text" }, { key: "glow", type: "boolean" }] });
	let kept;
	const log = logged(() => { kept = themeLoader.readInstanceSchema(THEME).map((field) => field.key); });
	assert.deepEqual(kept, ["size", "hidden", "glow"], "a per-widget setting can't take a name OmniCore keeps");
	assert.ok(log.includes('can\'t be called "size"'));
});

test("a module that doesn't want a tile starts hidden; an old or unknown size becomes the default", () => {
	writeTheme(GOOD);
	assert.deepEqual(themeLoader.instanceDefaults(THEME, true), { size: "Medium", hidden: false, tileColour: "#0078d7" });
	assert.deepEqual(themeLoader.instanceDefaults(THEME, false), { size: "Medium", hidden: true, tileColour: "#0078d7" });

	assert.equal(themeLoader.applyInstanceDefaults(THEME, { size: "Hidden" }).size, "Medium", "Hidden isn't a size since 2.1.0");
	assert.equal(themeLoader.applyInstanceDefaults(THEME, { size: "Wide" }).size, "Wide");
	assert.deepEqual(themeLoader.cleanInstanceConfig(THEME, { size: "Wide", hidden: "true", stray: 1 }), { size: "Wide", hidden: true });
});

test("a widget's percentage: its size's, its own, everything when hidden", () => {
	writeTheme(GOOD);
	const editor = readEditor(THEME);
	assert.equal(percentFor(editor, { size: "Small" }), 10);
	assert.equal(percentFor(editor, { size: "Wide" }), 100);
	assert.equal(percentFor(editor, { size: "Gone" }), 40, "an unknown size counts as the default (Medium)");
	assert.equal(percentFor(editor, { size: "Small", hidden: true }), 100, "a hidden widget may still be used off screen");

	writeTheme({ defaultSize: 30 });
	const own = readEditor(THEME);
	assert.equal(percentFor(own, { size: 65 }), 65);
	assert.equal(percentFor(own, { size: 0 }), 1, "never less than 1%");
	assert.equal(percentFor(own, {}), 30, "none saved: the default");
});

test("/api hands the module the count for its widget's percentage", async () => {
	writeTheme(GOOD);
	const dir = path.join(modulesDir, "count-told");
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, "module.json"), JSON.stringify({ name: "Count Told" }));
	fs.writeFileSync(path.join(dir, "settings.json"), JSON.stringify({ settings: [{
		key: "order", label: "Info order", type: "priority",
		options: ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"].map((name) => ({ name, type: "text" }))
	}] }));
	fs.writeFileSync(path.join(dir, "index.js"), "module.exports = async (config, count) => ({ title: 'Count', content: [{ type: 'text', value: String(count) }] });");

	const face = faceStore.createFace("Editor Face", "", THEME, [
		{ module: "count-told", config: {}, themeConfigs: { [THEME]: { size: "Small" } } },
		{ module: "count-told", config: {}, themeConfigs: { [THEME]: { size: "Medium" } } },
		{ module: "count-told", config: {}, themeConfigs: { [THEME]: { size: "Small", hidden: true } } }
	]);
	await startFace(face);
	await waitForPort(face.id);

	const told = async (instance, query) =>
		(await (await fetch(`http://127.0.0.1:${face.id}/api/${instance.id}${query}`)).json()).content[0].value;

	assert.equal(await told(face.instances[0], ""), "1", "10% of 10 pieces");
	assert.equal(await told(face.instances[0], "?percent=100"), "1", "an editable theme's ?percent is ignored");
	assert.equal(await told(face.instances[1], ""), "4", "40% of 10");
	assert.equal(await told(face.instances[2], ""), "10", "hidden: everything");

	const identity = await (await fetch(`http://127.0.0.1:${face.id}/identity`)).json();
	assert.deepEqual(identity.instances.map((instance) => [instance.themeConfig.size, instance.themeConfig.hidden]), [["Small", false], ["Medium", false], ["Small", true]], "/identity hands the theme each widget's size and hidden");
});

test("instance-settings.json isn't read any more, and says so once", () => {
	writeTheme(undefined, { "instance-settings.json": JSON.stringify({ settings: [{ key: "size", type: "select", options: ["A"] }] }) });
	let fields;
	const log = logged(() => { fields = themeLoader.readInstanceSchema(THEME); });
	assert.deepEqual(fields, []);
	assert.ok(log.includes("instance-settings.json isn't read since OmniCore 2.1.0"));
});
