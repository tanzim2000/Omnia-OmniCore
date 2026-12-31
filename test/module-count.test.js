// test/module-count.test.js
// In short: A module is asked for a share of its pieces
//
// Since 2.1.0 a widget's size is a percentage of its module's pieces
// (core/pieces.js). OmniCore turns it into a count, and calls the module
// with that count and the pieces it covers (`omni.pieces`), in the user's
// order. A theme that isn't editable asks with `?percent=N`.
//
//   - /api hands the module the count for the percentage, and the names
//   - no percentage, or an unreadable one: everything
//   - the user's order decides which pieces come first
//   - a module that doesn't say what its pieces are isn't called: its
//     widget says it needs updating, and the log says so once
//   - richness and ?count= aren't read any more, omni has no share() or
//     visible(), and the module API is version 2

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const faceStore = require("../core/face-store");
const { startFace } = require("../core/face-loader");
const { API_VERSION } = require("../core/module-api");
const { resetState, waitForPort, modulesDir } = helpers;

const PIECES = ["One", "Two", "Three", "Four", "Five"];

// A module that says what it was asked for, and what it was handed
function writeCountModule(id, declare) {
	const dir = path.join(modulesDir, id);
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, "module.json"), JSON.stringify({ name: "Count Echo", description: "Says its count" }));
	fs.writeFileSync(path.join(dir, "settings.json"), JSON.stringify({ settings: [{
		key: "order",
		label: "Info order",
		type: "priority",
		options: declare ? PIECES.map((name) => ({ name, type: "text" })) : PIECES
	}] }));
	fs.writeFileSync(
		path.join(dir, "index.js"),
		`module.exports = async function (config, count, omni) {
	return {
		title: "Count Echo",
		content: [
			{ type: "pair", label: "count", value: String(count) },
			{ type: "pair", label: "helpers", value: [typeof omni.share, typeof omni.visible, omni.version].join(",") },
			...omni.pieces.map((name) => ({ type: "text", value: name }))
		],
		updated: new Date().toISOString()
	};
};
`
	);
}

let face;
let log = [];

test.before(async () => {
	resetState();
	writeCountModule("count-echo", true);
	writeCountModule("count-old", false);
	const real = console.log;
	console.log = (...parts) => { log.push(parts.join(" ")); real(...parts); };
	face = faceStore.createFace("Count Face", "", "", [
		{ module: "count-echo", config: {} },
		{ module: "count-echo", config: { order: ["Four", "One", "Five", "Two", "Three"] } },
		{ module: "count-old", config: {} }
	]);
	await startFace(face);
	await waitForPort(face.id);
});

async function ask(query, index = 0) {
	const response = await fetch(`http://127.0.0.1:${face.id}/api/${face.instances[index].id}${query}`);
	assert.strictEqual(response.status, 200);
	const body = await response.json();
	const value = (label) => (body.content.find((block) => block.label === label) || {}).value;
	return {
		body,
		count: value("count"),
		helpers: value("helpers"),
		pieces: body.content.filter((block) => block.type === "text").map((block) => block.value)
	};
}

test("/api hands the module the count for the percentage, and the pieces", async () => {
	const some = await ask("?percent=60");
	assert.strictEqual(some.count, "3", "60% of 5, rounded up");
	assert.deepStrictEqual(some.pieces, ["One", "Two", "Three"], "the first three, most important first");

	assert.deepStrictEqual((await ask("?percent=1")).pieces, ["One"], "1% is the piece that matters most");
	assert.deepStrictEqual((await ask("?percent=21")).pieces, ["One", "Two"], "rounded up, never down");

	const all = await ask("?percent=100");
	assert.strictEqual(all.count, "5");
	assert.strictEqual(all.pieces.length, 5);
});

test("no percentage, or one that can't be read: everything", async () => {
	assert.strictEqual((await ask("")).count, "5");
	assert.strictEqual((await ask("?percent=lots")).count, "5");
	assert.strictEqual((await ask("?percent=0")).count, "1", "nothing under 1%");
	assert.strictEqual((await ask("?percent=400")).count, "5", "nothing over 100%");
});

test("the user's order decides which pieces come first", async () => {
	assert.deepStrictEqual((await ask("?percent=40", 1)).pieces, ["Four", "One"]);
});

test("a module that doesn't say what its pieces are needs updating", async () => {
	const old = await ask("?percent=100", 2);
	assert.strictEqual(old.count, undefined, "it isn't called");
	assert.ok(old.body.content.some((block) => block.value === "Needs updating for OmniCore 2.1"));
	await ask("", 2);
	const said = log.filter((line) => line.includes('Module "count-old" doesn\'t say what its pieces are'));
	assert.strictEqual(said.length, 1, "said once, not on every request");
});

test("richness and ?count= aren't read any more, and there's no share() or visible()", async () => {
	assert.strictEqual((await ask("?richness=10")).count, "5", "a richness is ignored");
	assert.strictEqual((await ask("?count=1")).count, "5", "so is a count: the share is the theme's to ask for");
	const asked = await ask("");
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
				if (/query\.richness|query\.count|omni\.(share|visible)\b|function\s*\w*\(config,\s*richness/.test(text)) offenders.push(path.relative(helpers.root, full));
			}
		}
	};
	walk(core);
	assert.deepStrictEqual(offenders, []);
});
