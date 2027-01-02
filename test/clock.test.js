// test/clock.test.js
// In short: The time block, clock faces and OmniCore's clock engine
//
// Since 2.1.0 a `time` block is one of two kinds: a `clock` (what time it
// is somewhere) or a `timer` (how much time, counting up or down). A
// module's time pieces say which (pieces.js). A theme that draws time
// says how, in its editor.json's `clockFaces`, and OmniCore's clock
// engine (clock-engine.js), on every theme page, does the ticking.
//
//   - editor.json: clock faces, each with the kinds it draws; a wrong one
//     is left out, and a per-widget setting can't take a clock's key
//   - a widget's clock settings: a face that draws its kind (the picked
//     one, else the first), 24 or 12 hours for a clock, nothing for a
//     widget that shows no time
//   - /identity hands the theme each widget's, and /api's text stand-in
//     reads a clock the way its widget is set (24-hour unless 12)
//   - the text stand-in: a clock, a timer and where it's got to
//   - the engine is on every theme page, before the theme's own scripts
//   - the engine: a clock in its zone, in 24 or 12 hours, with its date;
//     a zone that isn't one still reads, in the browser's own
//   - the engine: a timer counts up or down while it runs, and stops at
//     its end
//   - the engine: ticks land on the second, and a newer block is the new
//     starting point
//   - the Advanced Editor: Clock face (where there's a choice) and Hours
//     on a widget that shows time, nothing on one that doesn't; Save
//     keeps a face and hours there are, and no others
//   - omni.location(): where OmniCore is, or null; a module's label
//     can ask it too

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const faceStore = require("../core/face-store");
const settingsStore = require("../core/settings-store");
const { startFace, refresh } = require("../core/face-loader");
const { toBlocks } = require("../core/envelope");
const { readEditor, clockSettings, RESERVED } = require("../core/editor-file");
const { CLOCK_SCRIPT } = require("../core/clock-engine");
const { omniCoreLocation } = require("../core/module-api");
const { suggestedLabel } = require("../core/instance-label");
const { resetState, waitForPort, signIn, modulesDir, themesDir } = helpers;

const ADMIN = 3000;
const THEME = "ck-theme";
const CLOCK = "ck-clock";
const TIMER = "ck-timer";
const PLAIN = "ck-plain";

const FACES = [
	{ name: "Digital", kinds: ["clock", "timer"] },
	{ name: "Analog", kinds: ["clock"] },
	{ name: "Ring", kinds: ["timer", "timer"] },
	{ name: "", kinds: ["clock"] },
	{ name: "Analog", kinds: ["timer"] },
	{ name: "Sundial", kinds: ["sun"] }
];

function write(folder, name, value) {
	fs.mkdirSync(folder, { recursive: true });
	fs.writeFileSync(path.join(folder, name), typeof value === "string" ? value : JSON.stringify(value));
}

function writeFixtures() {
	const theme = path.join(themesDir, THEME);
	write(theme, "theme.json", { name: "CK Theme" });
	write(theme, "editor.json", {
		sizes: [{ name: "Small", percent: 50 }, { name: "Large", percent: 100 }],
		defaultSize: "Large",
		perWidget: [{ key: "glow", label: "Glow", type: "boolean", default: false }, { key: "clockHours", label: "Mine", type: "text" }],
		clockFaces: FACES
	});
	write(theme, "index.html", "<!DOCTYPE html><html><head><title>CK</title></head><body><main></main><script>window.themeSawClock = Boolean(window.omniClock);</script></body></html>");

	// A clock, whose name asks where OmniCore is
	write(path.join(modulesDir, CLOCK), "module.json", { name: "CK Clock" });
	write(path.join(modulesDir, CLOCK), "settings.json", { settings: [
		{ key: "order", label: "Info order", type: "priority", options: [{ name: "Clock", type: "time", kind: "clock" }] }
	] });
	write(path.join(modulesDir, CLOCK), "index.js",
		"module.exports = async (config, count, omni) => ({ title: 'CK', content: [{ type: 'time', kind: 'clock', timestamp: '2027-01-02T02:36:00.000Z', timezone: 'America/Regina' }] });\n" +
		"module.exports.label = async (config, omni) => { const here = await omni.location(); return here ? 'Clock in ' + here.label : 'Clock nowhere'; };");

	write(path.join(modulesDir, TIMER), "module.json", { name: "CK Timer" });
	write(path.join(modulesDir, TIMER), "settings.json", { settings: [
		{ key: "order", label: "Info order", type: "priority", options: [{ name: "Left", type: "time", kind: "timer" }] }
	] });
	write(path.join(modulesDir, TIMER), "index.js", "module.exports = async () => ({ title: 'T', content: [{ type: 'time', kind: 'timer', timestamp: new Date().toISOString(), position: 180, counting: 'down', running: false, duration: 600 }] });");

	write(path.join(modulesDir, PLAIN), "module.json", { name: "CK Plain" });
	write(path.join(modulesDir, PLAIN), "settings.json", { settings: [
		{ key: "order", label: "Info order", type: "priority", options: [{ name: "Reading", type: "pair" }] }
	] });
	write(path.join(modulesDir, PLAIN), "index.js", "module.exports = async () => ({ title: 'P', content: [{ type: 'pair', label: 'A', value: '1' }] });");
}

let face;
let cookie;

test.before(async () => {
	resetState();
	writeFixtures();
	face = faceStore.createFace("Clock Face", "", THEME, [
		{ module: CLOCK, label: "Home", config: {}, themeConfigs: { [THEME]: { size: "Small", clockFace: "Analog", clockHours: "12-hour" } } },
		{ module: TIMER, label: "Tea", config: {}, themeConfigs: { [THEME]: { clockFace: "Analog", clockHours: "12-hour" } } },
		{ module: PLAIN, label: "Plain", config: {}, themeConfigs: { [THEME]: { clockFace: "Digital", clockHours: "12-hour" } } }
	]);
	require("../core/admin-face")();
	await startFace(face);
	await waitForPort(ADMIN);
	await waitForPort(face.id);
	cookie = await signIn(ADMIN);
});

test.after(() => {
	for (const dir of [path.join(themesDir, THEME), path.join(modulesDir, CLOCK), path.join(modulesDir, TIMER), path.join(modulesDir, PLAIN)]) {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

async function adminGet(address) {
	const response = await fetch(`http://127.0.0.1:${ADMIN}${address}`, { headers: { cookie } });
	return response.text();
}

async function faceJson(address) {
	return (await fetch(`http://127.0.0.1:${face.id}${address}`)).json();
}

function logged(fn) {
	const lines = [];
	const real = console.log;
	console.log = (...parts) => lines.push(parts.join(" "));
	try { return { result: fn(), log: lines.join("\n") }; } finally { console.log = real; }
}

// The engine, run in a page of its own: { omniClock, page } where the
// page's clocks can be moved by hand (performance.now, Date.now)
function enginePage() {
	const page = { steady: 1000, wall: Date.parse("2027-01-02T02:36:00.000Z"), timers: [] };
	const context = {
		window: {},
		performance: { now: () => page.steady },
		Date: class extends Date {
			static now() { return page.wall; }
		},
		setTimeout: (fn, ms) => { page.timers.push({ fn, ms }); return page.timers.length; },
		clearTimeout: () => {},
		Intl,
		WeakMap,
		Object,
		Number,
		String,
		Math,
		isFinite
	};
	context.Date.parse = Date.parse;
	context.Date.UTC = Date.UTC;
	vm.createContext(context);
	vm.runInContext(CLOCK_SCRIPT.replace(/^<script>/, "").replace(/<\/script>$/, ""), context);
	page.pass = (seconds) => { page.steady += seconds * 1000; page.wall += seconds * 1000; };
	return { omniClock: context.window.omniClock, page };
}

test("editor.json: clock faces, each with the kinds it draws; a wrong one is left out", () => {
	const { result: editor, log } = logged(() => readEditor(THEME));

	assert.deepStrictEqual(editor.clockFaces, [
		{ name: "Digital", kinds: ["clock", "timer"] },
		{ name: "Analog", kinds: ["clock"] },
		{ name: "Ring", kinds: ["timer"] }
	], "each once, with only kinds there are");
	assert.ok(log.includes("clock face 4 has no name"), log);
	assert.ok(log.includes('two clock faces are called "Analog"'), log);
	assert.ok(log.includes('clock face "Sundial" draws no kind of time there is (clock, timer)'), log);

	assert.ok(RESERVED.includes("clockFace") && RESERVED.includes("clockHours"));
	assert.deepStrictEqual(editor.perWidget.map((field) => field.key), ["glow"], "a per-widget setting can't take a clock's key");
	assert.ok(log.includes('a per-widget setting can\'t be called "clockHours"'), log);
});

test("a widget's clock settings: a face that draws its kind, hours for a clock, nothing without time", () => {
	const editor = logged(() => readEditor(THEME)).result;

	assert.deepStrictEqual(clockSettings(editor, ["clock"], { size: "Small", clockFace: "Analog", clockHours: "12-hour" }), { size: "Small", clockFace: "Analog", clockHours: "12-hour" });
	assert.deepStrictEqual(clockSettings(editor, ["clock"], {}), { clockFace: "Digital", clockHours: "24-hour" }, "the first face that draws it, and 24-hour, as a module sends time");
	assert.deepStrictEqual(clockSettings(editor, ["timer"], { clockFace: "Analog", clockHours: "12-hour" }), { clockFace: "Digital" }, "Analog draws no timer; a timer has no hours");
	assert.deepStrictEqual(clockSettings(editor, ["timer"], { clockFace: "Ring" }), { clockFace: "Ring" });
	assert.deepStrictEqual(clockSettings(editor, [], { glow: true, clockFace: "Digital", clockHours: "12-hour" }), { glow: true }, "a widget that shows no time has neither");
	assert.deepStrictEqual(clockSettings(editor, ["clock"], { clockHours: "13-hour" }).clockHours, "24-hour");
	assert.deepStrictEqual(clockSettings(null, ["clock"], {}), { clockHours: "24-hour" }, "no faces: the hours still set the text");
});

test("/identity hands the theme each widget's clock settings, and /api's text follows them", async () => {
	const identity = await faceJson("/identity");
	const [home, tea, plain] = identity.instances;

	assert.deepStrictEqual([home.themeConfig.clockFace, home.themeConfig.clockHours], ["Analog", "12-hour"]);
	assert.deepStrictEqual([tea.themeConfig.clockFace, tea.themeConfig.clockHours], ["Digital", undefined], "a timer: a face that draws timers, no hours");
	assert.ok(!("clockFace" in plain.themeConfig) && !("clockHours" in plain.themeConfig), "nothing for a widget that shows no time");

	const homeApi = await faceJson(`/api/${encodeURIComponent(home.id)}`);
	assert.strictEqual(homeApi.content[0].text, "8:36 PM", "12-hour, as the widget is set");

	faceStore.updateLayout(face.id, THEME, { [home.id]: { size: "Small", clockFace: "Analog" } }, null);
	refresh(face.id);
	const again = await faceJson(`/api/${encodeURIComponent(home.id)}`);
	assert.strictEqual(again.content[0].text, "20:36", "24-hour unless it's set to 12");
});

test("the text stand-in: a clock, a timer and where it's got to", () => {
	const clock = { type: "time", kind: "clock", timestamp: "2027-01-02T14:05:00.000Z", timezone: "Asia/Dhaka" };
	assert.strictEqual(toBlocks({ content: [clock] })[0].text, "20:05");
	assert.strictEqual(toBlocks({ content: [clock] }, { hour12: true })[0].text, "8:05 PM");
	assert.strictEqual(toBlocks({ content: [{ ...clock, timezone: "Nowhere/Here" }] })[0].text.length > 0, true, "a zone that isn't one still reads");

	const now = new Date().toISOString();
	assert.strictEqual(toBlocks({ content: [{ type: "time", kind: "timer", timestamp: now, position: 180, counting: "down", running: true, duration: 600 }] })[0].text, "3:00 / 10:00");
	assert.strictEqual(toBlocks({ content: [{ type: "time", kind: "timer", timestamp: now, position: 3725, counting: "up", running: false }] })[0].text, "1:02:05");
	assert.strictEqual(toBlocks({ content: [{ type: "time", kind: "timer", timestamp: now, position: 93600, counting: "down", running: false }] })[0].text, "1d 2h");
	const past = new Date(Date.now() - 10000).toISOString();
	assert.strictEqual(toBlocks({ content: [{ type: "time", kind: "timer", timestamp: past, position: 5, counting: "down", running: true }] })[0].text, "0:00", "stopped at its end");
});

test("the engine is on every theme page, before the theme's own scripts", async () => {
	const html = await (await fetch(`http://127.0.0.1:${face.id}/`)).text();
	const engine = html.indexOf("window.omniClock = { version: 1");
	const theme = html.indexOf("window.themeSawClock");

	assert.ok(engine !== -1, "the engine is there");
	assert.ok(engine < theme, "before the theme's script, so the theme can use it straight away");
	assert.strictEqual(html.split("window.omniClock = { version: 1").length, 2, "once");
});

test("the engine: a clock in its zone, in 24 or 12 hours, with its date", () => {
	const { omniClock } = enginePage();
	const block = { type: "time", kind: "clock", timestamp: "2027-01-02T02:36:07.000Z", timezone: "America/Regina" };

	const reading = omniClock.read(block, {});
	assert.deepStrictEqual(
		[reading.kind, reading.hours, reading.hour, reading.minutes, reading.seconds, reading.seconds2, reading.meridiem, reading.time, reading.text],
		["clock", 20, 20, 36, 7, "07", "", "20:36", "20:36"]
	);
	assert.deepStrictEqual([reading.year, reading.month, reading.day, reading.weekday, reading.weekdayName, reading.monthName], [2027, 1, 1, 5, "Friday", "January"], "the date where the clock is, not in UTC");

	const twelve = omniClock.read(block, { clockHours: "12-hour" });
	assert.deepStrictEqual([twelve.hour, twelve.meridiem, twelve.time, twelve.text, twelve.hour12], [8, "PM", "8:36", "8:36 PM", true]);
	assert.strictEqual(omniClock.read(block, true).text, "8:36 PM", "true is 12-hour too");
	assert.strictEqual(omniClock.read({ ...block, timestamp: "2027-01-02T06:05:00.000Z" }, { clockHours: "12-hour" }).text, "12:05 AM", "midnight's hour is 12");
	assert.strictEqual(omniClock.read({ ...block, timestamp: "2027-01-01T14:05:00.000Z", timezone: "UTC" }, {}).time, "14:05");
	assert.strictEqual(omniClock.read({ ...block, timestamp: "2027-01-01T08:05:00.000Z", timezone: "UTC" }, {}).time, "08:05", "24-hour has two digits");

	assert.ok(omniClock.read({ ...block, timezone: "Nowhere/Here" }, {}).text, "a zone that isn't one reads in the browser's own");
	assert.strictEqual(omniClock.read({ type: "pair", label: "A", value: "1" }, {}), null, "anything but time: nothing to read");
	assert.strictEqual(omniClock.read(null, {}), null);
});

test("the engine: a timer counts up or down while it runs, and stops at its end", () => {
	const { omniClock, page } = enginePage();
	const at = new Date(page.wall).toISOString();

	const tea = { type: "time", kind: "timer", timestamp: at, position: 180, counting: "down", running: true, duration: 600 };
	let reading = omniClock.read(tea);
	assert.deepStrictEqual([reading.text, reading.fraction, reading.done, reading.running, reading.counting], ["3:00", 0.3, false, true, "down"]);

	page.pass(61);
	reading = omniClock.read(tea);
	assert.deepStrictEqual([reading.text, reading.minutes, reading.seconds], ["1:59", 1, 59], "counting down");

	page.pass(500);
	reading = omniClock.read(tea);
	assert.deepStrictEqual([reading.text, reading.position, reading.done, reading.running], ["0:00", 0, true, false], "stopped at 0");

	const song = { type: "time", kind: "timer", timestamp: at, position: 200, counting: "up", running: true, duration: 225 };
	omniClock.read(song);
	page.pass(30);
	reading = omniClock.read(song);
	assert.deepStrictEqual([reading.text, reading.done, reading.fraction], ["3:45", true, 1], "stopped at its duration");

	const watch = { type: "time", kind: "timer", timestamp: at, position: 86390, counting: "up", running: true };
	omniClock.read(watch);
	page.pass(20);
	reading = omniClock.read(watch);
	assert.deepStrictEqual([reading.text, reading.duration, reading.fraction, reading.done], ["1d 0h", null, null, false], "no duration: it runs on");

	const paused = { type: "time", kind: "timer", timestamp: at, position: 90, counting: "down", running: false, duration: 600 };
	omniClock.read(paused);
	page.pass(45);
	assert.strictEqual(omniClock.read(paused).text, "1:30", "paused: it stays where it was");
});

test("the engine: ticks land on the second, and a newer block is the new starting point", () => {
	const { omniClock, page } = enginePage();
	const first = { type: "time", kind: "clock", timestamp: "2027-01-02T02:36:07.000Z", timezone: "UTC" };

	assert.strictEqual(omniClock.read(first, {}).seconds, 7);
	page.pass(2.5);
	assert.strictEqual(omniClock.read(first, {}).seconds, 9, "it counts on from the block, on the page");

	// A poll: the newest block sets the starting point again
	const newer = { type: "time", kind: "clock", timestamp: "2027-01-02T02:37:00.000Z", timezone: "UTC" };
	assert.deepStrictEqual([omniClock.read(newer, {}).minutes, omniClock.read(newer, {}).seconds], [37, 0]);

	// OmniCore's clock 250 ms ahead of the page's: the next second is
	// 750 ms away, and a minute's turn waits for the minute
	page.wall = Date.parse("2027-01-02T02:37:00.000Z") - 250;
	const later = { type: "time", kind: "clock", timestamp: "2027-01-02T02:37:00.000Z", timezone: "UTC" };
	omniClock.read(later, {});
	let ticked = 0;
	const stop = omniClock.tick(() => { ticked++; });
	assert.strictEqual(page.timers.at(-1).ms, 1000 + 5, "on OmniCore's second (and a hair after)");
	page.timers.at(-1).fn();
	assert.strictEqual(ticked, 1);
	stop();

	omniClock.tick(() => {}, { every: "minute" });
	assert.ok(page.timers.at(-1).ms > 1000, "every minute, for a face with no seconds");
});

test("the Advanced Editor: Clock face and Hours on a widget that shows time", async () => {
	const homeId = faceStore.findFace(face.id).instances[0].id;
	faceStore.updateLayout(face.id, THEME, { [homeId]: { size: "Small", clockFace: "Analog", clockHours: "12-hour" } }, null);
	refresh(face.id);
	const html = await adminGet(`/faces/${face.id}/editor`);
	const data = JSON.parse(html.match(/const DATA = (\{[\s\S]*?\});\n/)[1]);
	const { EDITOR_SCRIPT } = require("../core/editor-page");
	const panes = new Function(EDITOR_SCRIPT + "; return advancedEditorHtml;")()(data);
	const panelOf = (id) => {
		const start = panes.indexOf(`data-panel="${id}"`);
		const end = panes.indexOf("data-panel=", start + 1);
		return panes.slice(start, end === -1 ? undefined : end);
	};
	const [home, tea, plain] = data.widgets;

	assert.deepStrictEqual(data.clockFaces.map((one) => one.name), ["Digital", "Analog", "Ring"]);
	assert.deepStrictEqual([home.kinds, tea.kinds, plain.kinds], [["clock"], ["timer"], []]);

	const homePanel = panelOf(home.id);
	assert.ok(homePanel.includes('<input type="hidden" data-key="clockFace" data-scope="theme" data-type="select" value="Analog">'), "its face, picked");
	assert.ok(homePanel.includes('data-own-choice="Digital"') && homePanel.includes('data-own-choice="Analog"') && !homePanel.includes('data-own-choice="Ring"'), "only faces that draw a clock");
	assert.ok(homePanel.includes('<input type="hidden" data-key="clockHours" data-scope="theme" data-type="select" value="12-hour">'));
	assert.ok(homePanel.includes('data-own-choice="24-hour"') && homePanel.includes('data-own-choice="12-hour"'));

	const teaPanel = panelOf(tea.id);
	assert.ok(teaPanel.includes('data-own-choice="Digital"') && teaPanel.includes('data-own-choice="Ring"'), "faces that draw a timer");
	assert.ok(!teaPanel.includes("clockHours"), "a timer has no hours");

	const plainPanel = panelOf(plain.id);
	assert.ok(!plainPanel.includes("clockFace") && !plainPanel.includes("clockHours"), "nothing on a widget that shows no time");
});

test("Save keeps a Clock face and hours there are, and no others", async () => {
	const identity = await faceJson("/identity");
	const [home, tea] = identity.instances;

	await fetch(`http://127.0.0.1:${ADMIN}/faces/${face.id}/editor`, {
		method: "POST",
		headers: { cookie, "Content-Type": "application/json" },
		body: JSON.stringify({ widgets: {
			[home.id]: { size: "Large", clockFace: "Analog", clockHours: "12-hour" },
			[tea.id]: { size: "Large", clockFace: "Sundial", clockHours: "25-hour" }
		} })
	});

	const saved = faceStore.findFace(face.id).instances;
	assert.deepStrictEqual(saved[0].themeConfigs[THEME], { size: "Large", clockFace: "Analog", clockHours: "12-hour" });
	assert.deepStrictEqual(saved[1].themeConfigs[THEME], { size: "Large" }, "a face and hours that aren't ones there are aren't kept");
});

test("omni.location(): where OmniCore is, or null; a module's label can ask it too", async () => {
	settingsStore.writeSettings({ locationEnabled: true, locationMode: "manual", latitude: 50.45, longitude: -104.61, locationLabel: "Regina" });
	assert.deepStrictEqual(await omniCoreLocation(), { latitude: 50.45, longitude: -104.61, label: "Regina" });
	assert.strictEqual(await suggestedLabel({ module: CLOCK, config: {} }), "Clock in Regina");

	settingsStore.writeSettings({ locationEnabled: false });
	assert.strictEqual(await omniCoreLocation(), null);
	assert.strictEqual(await suggestedLabel({ module: CLOCK, config: {} }), "Clock nowhere");
});
