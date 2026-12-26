// test/editor-file.test.js
// In short: A theme's editor.json, and each widget's settings from it
//
// Since 2.1.0 a theme says what can be changed about each widget, and how
// it lays them out, in editor.json (core/editor-file.js), in place of
// instance-settings.json. OmniCore draws the controls from it and asks each
// module for its widget's size's count.
//
//   - A good file is read and filled in; a missing one means not editable
//   - Each way a file can be wrong makes the theme not editable, with one
//     line in the log saying what's wrong
//   - Each widget's settings: its size, Hidden when the theme offers
//     hiding, then the theme's per-widget settings
//   - A module that doesn't want a tile starts hidden; a size the theme no
//     longer has (or "Hidden" from before 2.1.0) becomes the default
//   - /api asks the module for the size's `fetches`, everything for a
//     hidden widget, and ignores a `?count=` from an editable theme
//   - instance-settings.json isn't read any more

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const faceStore = require("../core/face-store");
const themeLoader = require("../core/theme-loader");
const { readEditor, widgetFields, countFor } = require("../core/editor-file");
const { startFace } = require("../core/face-loader");
const { resetState, waitForPort, modulesDir, themesDir } = helpers;

const THEME = "editor-theme";
const GOOD = {
	layout: "tiles",
	tiles: { flow: "columns", rows: { fromSetting: "rows" } },
	sizes: [
		{ name: "Small", span: [1, 1], fits: 1 },
		{ name: "Medium", span: [2, 2], fits: 3, fetches: "all" },
		{ name: "Wide", span: [4, 2], fits: 5, fetches: 8 }
	],
	defaultSize: "Medium",
	hide: true,
	order: true,
	perWidget: [{ key: "tileColour", label: "Tile colour", type: "color", default: "#0078d7" }]
};

// A theme of its own, with a Rows setting for tiles.rows to name
function writeTheme(editor, extra) {
	const dir = path.join(themesDir, THEME);
	fs.rmSync(dir, { recursive: true, force: true });
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, "theme.json"), JSON.stringify({ name: "Editor Theme" }));
	fs.writeFileSync(path.join(dir, "settings.json"), JSON.stringify({ settings: [{ key: "rows", label: "Rows", type: "number", default: 5 }] }));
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

const keys = ["rows"];

test.before(() => resetState());
test.after(() => fs.rmSync(path.join(themesDir, THEME), { recursive: true, force: true }));

test("a good editor.json is read and filled in; no file means not editable", () => {
	writeTheme(GOOD);
	const editor = readEditor(THEME, keys);
	assert.equal(editor.layout, "tiles");
	assert.deepEqual(editor.tiles, { flow: "columns", rows: { fromSetting: "rows" } });
	assert.deepEqual(editor.sizes.map((size) => [size.name, size.fetches]), [["Small", 1], ["Medium", "all"], ["Wide", 8]], "fetches left out is the same as fits");
	assert.equal(editor.defaultSize, "Medium");
	assert.equal(editor.hide, true);
	assert.equal(editor.order, true);
	assert.deepEqual(editor.perWidget.map((field) => field.key), ["tileColour"]);

	const { defaultSize, hide, order, perWidget, ...rest } = GOOD;
	writeTheme({ ...rest, tiles: { flow: "rows", rows: 3 } });
	const plain = readEditor(THEME, keys);
	assert.equal(plain.defaultSize, "Small", "no defaultSize: the first size");
	assert.equal(plain.hide, false);
	assert.equal(plain.order, false);
	assert.deepEqual(plain.perWidget, []);

	writeTheme(undefined);
	assert.equal(readEditor(THEME, keys), null);
	assert.deepEqual(themeLoader.readInstanceSchema(THEME), [], "nothing to set per widget");
});

test("each way a file can be wrong: not editable, and the log says why", () => {
	const wrong = [
		["{ not json", "can't be read"],
		[[1, 2], "it isn't an object"],
		[{ ...GOOD, layout: "pages" }, 'the layout "pages" isn\'t one OmniCore knows'],
		[{ ...GOOD, tiles: undefined }, '"tiles" is missing'],
		[{ ...GOOD, tiles: { flow: "diagonal", rows: 4 } }, 'tiles.flow is "columns" or "rows"'],
		[{ ...GOOD, tiles: { flow: "columns", rows: 0 } }, "tiles.rows is a whole number"],
		[{ ...GOOD, tiles: { flow: "columns", rows: { fromSetting: "height" } } }, 'names the setting "height", which isn\'t in the theme\'s settings.json'],
		[{ ...GOOD, sizes: [] }, "it has no sizes"],
		[{ ...GOOD, sizes: [{ span: [1, 1], fits: 1 }] }, "size 1 has no name"],
		[{ ...GOOD, sizes: [{ name: "A", span: [1, 1], fits: 1 }, { name: "A", span: [2, 2], fits: 2 }] }, 'two sizes are called "A"'],
		[{ ...GOOD, sizes: [{ name: "A", span: [1], fits: 1 }] }, 'size "A" needs a span of two whole numbers'],
		[{ ...GOOD, sizes: [{ name: "A", span: [1, 1], fits: 0 }] }, 'size "A" needs fits'],
		[{ ...GOOD, sizes: [{ name: "A", span: [1, 1], fits: 1, fetches: "lots" }] }, 'size "A": fetches is'],
		[{ ...GOOD, defaultSize: "Huge" }, 'defaultSize "Huge" isn\'t one of its sizes'],
		[{ ...GOOD, hide: "yes" }, "hide is true or false"]
	];

	for (const [file, said] of wrong) {
		writeTheme(file);
		let editor;
		const log = logged(() => { editor = readEditor(THEME, keys); });
		assert.equal(editor, null, `not editable: ${said}`);
		assert.ok(log.includes(said), `the log says: ${said}\n${log}`);
	}
});

test("each widget's settings: size, Hidden when offered, then the theme's own", () => {
	writeTheme(GOOD);
	const fields = themeLoader.readInstanceSchema(THEME);
	assert.deepEqual(fields.map((field) => [field.key, field.type]), [["size", "select"], ["hidden", "boolean"], ["tileColour", "color"]]);
	assert.deepEqual(fields[0].options, ["Small", "Medium", "Wide"]);
	assert.equal(fields[0].default, "Medium");

	assert.deepEqual(widgetFields({ ...readEditor(THEME, keys), hide: false }).map((field) => field.key), ["size", "tileColour"], "no hiding offered: no Hidden");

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

test("the count: the size's fetches, everything when hidden", () => {
	writeTheme(GOOD);
	const editor = readEditor(THEME, keys);
	assert.equal(countFor(editor, { size: "Small" }), 1);
	assert.equal(countFor(editor, { size: "Medium" }), Infinity, '"all"');
	assert.equal(countFor(editor, { size: "Wide" }), 8);
	assert.equal(countFor(editor, { size: "Gone" }), Infinity, "an unknown size counts as the default (Medium)");
	assert.equal(countFor(editor, { size: "Small", hidden: true }), Infinity, "a hidden widget may still be used off screen");
});

test("/api asks the module for its widget's count, and ignores the theme's own", async () => {
	writeTheme(GOOD);
	const dir = path.join(modulesDir, "count-told");
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, "module.json"), JSON.stringify({ name: "Count Told" }));
	fs.writeFileSync(path.join(dir, "index.js"), "module.exports = async (config, count) => ({ title: 'Count', content: [{ type: 'text', value: String(count) }] });");

	const face = faceStore.createFace("Editor Face", "", THEME, [
		{ module: "count-told", config: {}, themeConfigs: { [THEME]: { size: "Small" } } },
		{ module: "count-told", config: {}, themeConfigs: { [THEME]: { size: "Wide" } } },
		{ module: "count-told", config: {}, themeConfigs: { [THEME]: { size: "Small", hidden: true } } }
	]);
	await startFace(face);
	await waitForPort(face.id);

	const told = async (instance, query) =>
		(await (await fetch(`http://127.0.0.1:${face.id}/api/${instance.id}${query}`)).json()).content[0].value;

	assert.equal(await told(face.instances[0], ""), "1");
	assert.equal(await told(face.instances[0], "?count=all"), "1", "an editable theme's ?count is ignored");
	assert.equal(await told(face.instances[1], ""), "8");
	assert.equal(await told(face.instances[2], ""), "Infinity", "hidden: everything");

	const identity = await (await fetch(`http://127.0.0.1:${face.id}/identity`)).json();
	assert.deepEqual(identity.instances.map((instance) => [instance.themeConfig.size, instance.themeConfig.hidden]), [["Small", false], ["Wide", false], ["Small", true]], "/identity hands the theme each widget's size and hidden");
});

test("instance-settings.json isn't read any more, and says so once", () => {
	writeTheme(undefined, { "instance-settings.json": JSON.stringify({ settings: [{ key: "size", type: "select", options: ["A"] }] }) });
	let fields;
	const log = logged(() => { fields = themeLoader.readInstanceSchema(THEME); });
	assert.deepEqual(fields, []);
	assert.ok(log.includes("instance-settings.json isn't read since OmniCore 2.1.0"));
});
