// test/module-count.test.js
// In short: A module is asked for a count of pieces, not a richness
//
// Since 2.1.0 a theme asks for a widget's content with `?count=N` (or
// `count=all`), and the module is called with that count: how many pieces
// the tile has room for. It sends its first `count`, most important first.
// The 1-100 richness, and the share() and visible() helpers that turned
// it into a count, are gone.
//
//   - countOf(): a whole number of 1 or more, or Infinity for "all",
//     missing or unreadable; fractions round down, nothing under 1
//   - /api hands the module exactly that count
//   - richness isn't read any more, and omni has no share() or visible()
//   - the module API is version 2

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const faceStore = require("../core/face-store");
const { startFace } = require("../core/face-loader");
const { countOf } = require("../core/priority");
const { API_VERSION } = require("../core/module-api");
const { resetState, waitForPort, modulesDir } = helpers;

// A module that says what it was asked for, and what it was handed
function writeCountModule() {
	const dir = path.join(modulesDir, "count-echo");
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, "module.json"), JSON.stringify({ name: "Count Echo", description: "Says its count" }));
	fs.writeFileSync(
		path.join(dir, "index.js"),
		`const PIECES = ["One", "Two", "Three", "Four", "Five"];
module.exports = async function (config, count, omni) {
	return {
		title: "Count Echo",
		content: [
			{ type: "pair", label: "count", value: String(count) },
			{ type: "pair", label: "helpers", value: [typeof omni.share, typeof omni.visible, omni.version].join(",") },
			...PIECES.slice(0, count).map((name) => ({ type: "text", value: name }))
		],
		updated: new Date().toISOString()
	};
};
`
	);
}

let face;

test.before(async () => {
	resetState();
	writeCountModule();
	face = faceStore.createFace("Count Face", "", "", [{ module: "count-echo", config: {} }]);
	await startFace(face);
	await waitForPort(face.id);
});

async function ask(query) {
	const response = await fetch(`http://127.0.0.1:${face.id}/api/${face.instances[0].id}${query}`);
	assert.strictEqual(response.status, 200);
	const body = await response.json();
	const value = (label) => body.content.find((block) => block.label === label).value;
	return {
		count: value("count"),
		helpers: value("helpers"),
		pieces: body.content.filter((block) => block.type === "text").map((block) => block.value)
	};
}

test("countOf: a whole number of 1 or more, or Infinity for all", () => {
	assert.strictEqual(countOf("3"), 3);
	assert.strictEqual(countOf(5), 5);
	assert.strictEqual(countOf("2.7"), 2, "fractions round down");
	assert.strictEqual(countOf("0"), 1, "nothing under 1: an empty tile is worse than a cramped one");
	assert.strictEqual(countOf("-4"), 1);
	assert.strictEqual(countOf("all"), Infinity);
	assert.strictEqual(countOf(undefined), Infinity, "not asked: everything");
	assert.strictEqual(countOf(""), Infinity);
	assert.strictEqual(countOf("lots"), Infinity, "unreadable: everything, never nothing");
});

test("/api hands the module the count the theme asked for", async () => {
	const three = await ask("?count=3");
	assert.strictEqual(three.count, "3");
	assert.deepStrictEqual(three.pieces, ["One", "Two", "Three"], "the first three, most important first");

	assert.deepStrictEqual((await ask("?count=1")).pieces, ["One"]);

	const all = await ask("?count=all");
	assert.strictEqual(all.count, "Infinity");
	assert.strictEqual(all.pieces.length, 5);

	assert.strictEqual((await ask("")).count, "Infinity", "no count: everything");
});

test("richness isn't read any more, and the module has no share() or visible()", async () => {
	const asked = await ask("?richness=10");
	assert.strictEqual(asked.count, "Infinity", "a richness is ignored, not turned into a count");
	assert.strictEqual(asked.helpers, `undefined,undefined,${API_VERSION}`);
	assert.strictEqual(API_VERSION, 2, "a count instead of richness is a change modules notice");
});

test("nothing in OmniCore's own code still hands a module a richness", () => {
	const core = path.join(helpers.root, "core");
	const offenders = [];
	const walk = (dir) => {
		for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				if (entry.name !== "ui-assets") walk(full);
			} else if (entry.name.endsWith(".js")) {
				const text = fs.readFileSync(full, "utf-8");
				if (/query\.richness|omni\.(share|visible)\b|function\s*\w*\(config,\s*richness/.test(text)) offenders.push(path.relative(helpers.root, full));
			}
		}
	};
	walk(core);
	assert.deepStrictEqual(offenders, []);
});
