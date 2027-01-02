// test/pieces.test.js
// In short: What a module says it can show, and how much of it fits
//
// Since 2.1.0 every module says what its pieces are, in its Info order: a
// priority setting whose options each have a name and a block type
// (core/schema-fields.js reads it, core/pieces.js uses it).
//
//   - typed options are read into names and pieces; anything wrong keeps
//     the names but drops the pieces, with a line in the log
//   - upTo is a whole number or the key of a number setting in the list
//   - a time piece says its kind, clock or timer, and a widget's kinds of
//     time come from its pieces
//   - the Info order that counts follows the widget type and showWhen
//   - a list counts as many times as it can be there, capped
//   - the count: the percentage of every piece, rounded up, at least 1
//   - the pieces wanted, in the user's order, lists repeated
//   - placeholders: a block of each piece's type, every one valid

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const { usableFields } = require("../core/schema-fields");
const { BLOCK_TYPES } = require("../core/envelope");
const pieces = require("../core/pieces");
const { resetState, modulesDir } = helpers;

// What OmniCore logs while `fn` runs
function logged(fn) {
	const lines = [];
	const real = console.log;
	console.log = (...parts) => lines.push(parts.join(" "));
	try { fn(); } finally { console.log = real; }
	return lines.join("\n");
}

// A module with these settings
function writeModule(id, settings, about) {
	const dir = path.join(modulesDir, id);
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, "module.json"), JSON.stringify({ name: id, ...about }));
	fs.writeFileSync(path.join(dir, "settings.json"), JSON.stringify({ settings }));
	fs.writeFileSync(path.join(dir, "index.js"), "module.exports = async () => ({ title: 'x', content: [] });");
}

const order = (options, extra) => ({ key: "order", label: "Info order", type: "priority", options, ...extra });

test.before(() => resetState());

test("typed options are read into names and pieces", () => {
	const [field] = usableFields("Pieces test", [order([
		{ name: "Temperature", type: "pair" },
		{ name: "Icon", type: "image" },
		{ name: "Days", type: "event", upTo: 7 }
	])]);
	assert.deepStrictEqual(field.options, ["Temperature", "Icon", "Days"], "the names, as any Info order has");
	assert.deepStrictEqual(field.pieces, {
		Temperature: { type: "pair" },
		Icon: { type: "image" },
		Days: { type: "event", upTo: 7 }
	});
});

test("anything wrong keeps the names but drops the pieces, and says why", () => {
	const wrong = [
		[[{ name: "A", type: "text" }, "B"], '"B" doesn\'t say what type of piece it is'],
		[[{ name: "A", type: "sparkle" }], 'has the type "sparkle", which isn\'t one there is'],
		[[{ type: "text" }], "piece 1 has no name"],
		[[{ name: "A", type: "text" }, { name: "A", type: "pair" }], 'two pieces are called "A"'],
		[[{ name: "A", type: "event", upTo: 0 }], "upTo is a whole number, 1 or more, or the key of a number setting"]
	];
	for (const [options, said] of wrong) {
		let field;
		const log = logged(() => { [field] = usableFields(`Pieces test ${said}`, [order(options)]); });
		assert.strictEqual(field.pieces, undefined, said);
		assert.ok(options.every((option) => !option.name || field.options.includes(option.name)), "its names are still an Info order");
		assert.ok(log.includes(said), `the log says: ${said}\n${log}`);
	}

	let field;
	const log = logged(() => {
		[field] = usableFields("Pieces upTo", [order([{ name: "Events", type: "event", upTo: "howMany" }]), { key: "howMany", type: "text" }]);
	});
	assert.strictEqual(field.pieces, undefined, "upTo has to name a number setting");
	assert.ok(log.includes('"howMany"'), log);
});

test("a time piece says its kind, clock or timer, and a widget's kinds of time come from its pieces", () => {
	let field;
	const log = logged(() => {
		[field] = usableFields("Module \"kinds\" settings.json", [order([{ name: "When", type: "time" }])]);
	});
	assert.deepStrictEqual(field.options, ["When"], "the names stay");
	assert.strictEqual(field.pieces, undefined, "a time piece with no kind doesn't say what it is");
	assert.ok(log.includes('"When" is a time piece, and says which kind of time it is: "kind" is "clock" or "timer"'), log);

	logged(() => {
		[field] = usableFields("Module \"kinds\" settings.json", [order([{ name: "When", type: "time", kind: "countdown" }])]);
	});
	assert.strictEqual(field.pieces, undefined, "countdown isn't a kind since 2.1.0: it's a timer counting down");

	[field] = usableFields("Module \"kinds\" settings.json", [order([
		{ name: "Now", type: "time", kind: "clock" },
		{ name: "Left", type: "time", kind: "timer" },
		{ name: "Where", type: "text", kind: "clock" }
	])]);
	assert.deepStrictEqual(field.pieces, {
		Now: { type: "time", kind: "clock" },
		Left: { type: "time", kind: "timer" },
		Where: { type: "text" }
	}, "only a time piece keeps a kind");

	writeModule("pieces-kinds", [order([{ name: "Left", type: "time", kind: "timer" }, { name: "Now", type: "time", kind: "clock" }, { name: "Also", type: "time", kind: "clock" }, { name: "Note", type: "text" }])]);
	assert.deepStrictEqual(pieces.timeKinds(pieces.declared("pieces-kinds", {})), ["timer", "clock"], "each once, in the pieces' order");
	assert.deepStrictEqual(pieces.timeKindsFor({ module: "pieces-kinds", config: {} }), ["timer", "clock"]);
	assert.deepStrictEqual(pieces.timeKindsFor({ module: "pieces-missing", config: {} }), [], "a module that can't be read shows no time");

	const [clock, timer] = pieces.placeholders({ pieces: [{ name: "Now", type: "time", kind: "clock", times: 1 }, { name: "Left", type: "time", kind: "timer", times: 1 }] });
	assert.strictEqual(clock.kind, "clock");
	assert.ok(Math.abs(Date.parse(clock.timestamp) - Date.now()) < 5000, "a clock at OmniCore's own time, to tick in the editor");
	assert.ok(clock.timezone, "in OmniCore's own zone");
	assert.deepStrictEqual([timer.kind, timer.position, timer.counting, timer.running, timer.duration], ["timer", 180, "down", true, 600]);
});

test("the Info order that counts follows the widget type and showWhen", () => {
	writeModule("pieces-sources", [
		{ key: "source", type: "select", options: ["a", "b"], default: "a" },
		order([{ name: "From A", type: "text" }], { key: "orderA", showWhen: { key: "source", equals: "a" } }),
		order([{ name: "From B", type: "pair" }, { name: "Also B", type: "text" }], { key: "orderB", showWhen: { key: "source", equals: "b" } })
	]);
	assert.deepStrictEqual(pieces.declared("pieces-sources", { source: "a" }).pieces.map((piece) => piece.name), ["From A"]);
	assert.deepStrictEqual(pieces.declared("pieces-sources", { source: "b" }).pieces.map((piece) => piece.name), ["From B", "Also B"]);

	writeModule("pieces-shapes", [
		order([{ name: "Clock", type: "time", kind: "clock" }], { key: "one", widgets: ["single"] }),
		order([{ name: "Clocks", type: "time", kind: "clock", upTo: 4 }], { key: "many", widgets: ["multi"] })
	], { widgets: [{ id: "single", name: "One clock" }, { id: "multi", name: "Four clocks" }] });
	assert.strictEqual(pieces.declared("pieces-shapes", { widgetType: "multi" }).total, 4);
	assert.strictEqual(pieces.declared("pieces-shapes", { widgetType: "single" }).total, 1);

	writeModule("pieces-none", [{ key: "colour", type: "text" }]);
	assert.strictEqual(pieces.declared("pieces-none", {}), null, "no Info order: not supported");
	writeModule("pieces-plain", [order(["One", "Two"])]);
	logged(() => assert.strictEqual(pieces.declared("pieces-plain", {}), null, "names with no types: not supported"));
	assert.strictEqual(pieces.declared("pieces-missing", {}), null, "no module at all");
});

test("a list counts as many times as it can be there, capped", () => {
	writeModule("pieces-list", [
		{ key: "maxEvents", type: "number", default: 5 },
		order([{ name: "Next", type: "text" }, { name: "Events", type: "event", upTo: "maxEvents" }])
	]);
	assert.strictEqual(pieces.declared("pieces-list", { maxEvents: 5 }).total, 6);
	assert.strictEqual(pieces.declared("pieces-list", { maxEvents: 12 }).total, 13, "the user picks how many");
	assert.strictEqual(pieces.declared("pieces-list", { maxEvents: 0 }).total, 2, "never less than once");
	assert.strictEqual(pieces.declared("pieces-list", { maxEvents: 99999 }).total, 1 + pieces.MOST_IN_A_LIST);
});

test("the count: the percentage of every piece, rounded up, at least 1", () => {
	const found = { total: 10 };
	assert.strictEqual(pieces.countFor(30, found), 3);
	assert.strictEqual(pieces.countFor(31, found), 4, "rounded up");
	assert.strictEqual(pieces.countFor(1, found), 1, "1% is the first piece");
	assert.strictEqual(pieces.countFor(100, found), 10);
	assert.strictEqual(pieces.countFor(undefined, found), 10, "none said: everything");
	assert.strictEqual(pieces.countFor(30, null), Infinity, "nothing declared: no limit to give");

	assert.strictEqual(pieces.percentOf("45"), 45);
	assert.strictEqual(pieces.percentOf("0"), 1);
	assert.strictEqual(pieces.percentOf(250), 100);
	assert.strictEqual(pieces.percentOf("most"), 100);
});

test("the pieces wanted, in the user's order, lists repeated", () => {
	const found = pieces.declared("pieces-list", { maxEvents: 3, order: ["Events", "Next"] });
	assert.deepStrictEqual(pieces.wanted(found, 2), ["Events", "Events"]);
	assert.deepStrictEqual(pieces.wanted(found, 10), ["Events", "Events", "Events", "Next"]);
	assert.deepStrictEqual(pieces.wanted(null, 3), []);
});

test("placeholders: a block of each piece's type, every one valid", () => {
	writeModule("pieces-every", [order(BLOCK_TYPES.map((type) => (type === "time" ? { name: `A ${type}`, type, kind: "clock" } : { name: `A ${type}`, type })))]);
	const found = pieces.declared("pieces-every", {});
	const blocks = pieces.placeholders(found);
	assert.strictEqual(blocks.length, BLOCK_TYPES.length, "nothing a theme would be handed is dropped as invalid");
	assert.deepStrictEqual(blocks.map((block) => block.type), BLOCK_TYPES);
	assert.strictEqual(blocks[0].emphasis, "primary", "the first piece shows as the biggest");
	assert.ok(blocks.every((block) => !block.url || block.url.startsWith("data:")), "nothing is fetched from anywhere");
});
