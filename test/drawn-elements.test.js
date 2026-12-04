// test/drawn-elements.test.js
// In short: The timer, the signal lamp, the masonry and their pictures
//
// Since 2.0.0 the central theme (core/ui-theme.js) has elements drawn by
// a script rather than by CSS alone:
//
//   the timer      OmniTimer: a moon (the default) or a kitchen timer,
//                  counting down in a corner. The kitchen timer's dial
//                  goes to 300 seconds, so anything longer is the moon,
//                  whatever the profile says.
//   the lamp       OmniLamp: the signal lamp, in the island and in the
//                  corner when the Wi-Fi changes
//   the masonry    OmniMasonry: the Marketplace's columns
//   the tray       OmniTray: the island's walnut
//
// The moon and the walnut are drawn from pictures OmniCore serves itself,
// at /omni-ui/<name> (core/ui-assets.js). Only the pictures it names are
// served: never anything else in that folder, and never a path out of it.
//
// The scripts run in a browser. Here, each is checked to be a script that
// parses, and the timer's choice of look is run in a small stand-in for a
// page (no real drawing happens: only which look it picked is checked).

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const http = require("http");
const vm = require("vm");
const express = require("express");

const theme = require("../core/ui-theme");
const profiles = require("../core/profiles");
const { UI_ASSETS, attachUiAssetsRoute } = require("../core/ui-assets");

test.before(() => helpers.resetState());

// ---- The scripts parse ----------------------------------------------

test("scripts: the timer, lamp, masonry and tray scripts are all valid JavaScript", () => {
	for (const name of ["TIMER_SCRIPT", "LAMP_SCRIPT", "MASONRY_SCRIPT", "TRAY_SCRIPT"]) {
		assert.equal(typeof theme[name], "string", `${name} is exported`);
		assert.doesNotThrow(() => new vm.Script(theme[name]), `${name} parses`);
	}
});

// ---- The timer ------------------------------------------------------

test("timer: its markup, with the label made safe and the corner as a class", () => {
	assert.equal(
		theme.timerHtml({ id: "timer", corner: true, label: 'Opening "Hall" <now>' }),
		'<div class="omni-timer in-corner" id="timer" role="timer" aria-label="Opening &quot;Hall&quot; &lt;now&gt;" title="Opening &quot;Hall&quot; &lt;now&gt;"></div>'
	);
	assert.match(theme.timerHtml(), /^<div class="omni-timer" role="timer" aria-label="Time left"/);
	// An id can't carry anything but a name
	assert.match(theme.timerHtml({ id: 'x" onclick="y' }), / id="xonclicky"/);
});

test("timer: a profile's look reaches the page as --omni-timer-style, the moon unless it's the kitchen timer", () => {
	assert.equal(theme.timerStyleVariable({}), "--omni-timer-style: moon;");
	assert.equal(theme.timerStyleVariable(undefined), "--omni-timer-style: moon;");
	assert.equal(theme.timerStyleVariable({ timerStyle: "kitchen" }), "--omni-timer-style: kitchen;");
	assert.equal(theme.timerStyleVariable({ timerStyle: "</style>" }), "--omni-timer-style: moon;");

	assert.ok(theme.uiStyles().includes("--omni-timer-style: moon;"), "OmniCore's own pages carry it");
	assert.ok(theme.uiStyles().includes(".omni-timer"), "and the timer's look");
});

test("timer: a notification's timer is told whether its layer is light or dark", () => {
	const dark = theme.notificationStyles("dark");
	const light = theme.notificationStyles("light");
	assert.ok(dark.includes("--omni-timer-surface: dark"));
	assert.ok(light.includes("--omni-timer-surface: light"));
	assert.ok(dark.includes("--omni-timer-style: moon;"));
	assert.ok(dark.includes(".omni-timer"), "the timer's look comes with the layer, on a theme's page too");
});

test("timer: a profile keeps moon or kitchen, and nothing else", () => {
	assert.equal(profiles.cleanValues({ timerStyle: "kitchen" }, {}).timerStyle, "kitchen");
	assert.equal(profiles.cleanValues({ timerStyle: "moon" }, {}).timerStyle, "moon");
	assert.equal(profiles.cleanValues({ timerStyle: "beer" }, {}).timerStyle, undefined);
});

// A stand-in for a page, just enough for OmniTimer.mount to pick its look
function mountTimer(style, total) {
	const classes = new Set(["omni-timer"]);
	const host = {
		innerHTML: "",
		isConnected: true,
		classList: {
			add: (...names) => names.forEach((n) => classes.add(n)),
			remove: (...names) => names.forEach((n) => classes.delete(n))
		},
		// Told outright, so it doesn't look at the background
		getAttribute: (name) => (name === "data-surface" ? "dark" : null),
		appendChild() {},
		getBoundingClientRect: () => ({ width: 51 })
	};
	const canvas = () => ({ getContext: () => null, getBoundingClientRect: () => ({ width: 0 }) });
	const page = {
		performance,
		// The moon's pictures never arrive here, which is fine: only the look is checked
		Image: function () {},
		getComputedStyle: () => ({
			getPropertyValue: (name) => (name === "--omni-timer-style" ? style : "")
		}),
		requestAnimationFrame: () => 1,
		cancelAnimationFrame() {},
		setInterval: () => 1,
		clearInterval() {},
		addEventListener() {},
		removeEventListener() {},
		document: {
			hidden: false,
			createElement: canvas,
			querySelector: () => null,
			addEventListener() {},
			removeEventListener() {}
		}
	};
	page.window = page;
	vm.createContext(page);
	vm.runInContext(theme.TIMER_SCRIPT, page);
	const timer = page.window.OmniTimer.mount(host, { total });
	timer.stop();
	return { classes, html: host.innerHTML, most: page.window.OmniTimer.KITCHEN_MOST };
}

test("timer: the kitchen timer up to 300 seconds, the moon past that, and the moon unless asked", () => {
	const short = mountTimer("kitchen", 30);
	assert.equal(short.most, 300);
	assert.ok(short.classes.has("omni-timer-kitchen"), "30 s, kitchen: the kitchen timer");
	assert.ok(short.classes.has("on-dark"));
	assert.match(short.html, /<svg/, "its dial is drawn");

	assert.ok(mountTimer("kitchen", 300).classes.has("omni-timer-kitchen"), "300 s exactly is still the kitchen timer");

	const long = mountTimer("kitchen", 301);
	assert.ok(long.classes.has("omni-timer-moon"), "301 s: the moon, though the profile says kitchen");
	assert.ok(!long.classes.has("omni-timer-kitchen"));

	assert.ok(mountTimer("moon", 30).classes.has("omni-timer-moon"));
	assert.ok(mountTimer("", 30).classes.has("omni-timer-moon"), "nothing said: the moon");
});

// ---- The signal lamp ------------------------------------------------

test("lamp: every state draws, and anything else is unknown", () => {
	for (const state of theme.LAMP_STATES) {
		const html = theme.lampHtml(state);
		assert.match(html, new RegExp(`^<div class="omni-lamp" data-state="${state}" role="img" aria-label="[^"]+">`));
	}
	assert.match(theme.lampHtml("<b>"), /data-state="unknown"/);
	for (const state of ["strong", "medium", "weak", "connecting", "no-internet", "not-supported"]) {
		assert.ok(theme.LAMP_STATES.includes(state), state);
	}
});

test("lamp: the browser's OmniLamp draws the same markup, and turns bars into a state", () => {
	const page = {};
	page.window = page;
	vm.createContext(page);
	vm.runInContext(theme.LAMP_SCRIPT, page);
	const lamp = page.window.OmniLamp;
	assert.equal(lamp.html("weak"), theme.lampHtml("weak"));
	assert.equal(lamp.html("nonsense"), theme.lampHtml("unknown"));
	assert.equal(lamp.fromBars(4), "strong");
	assert.equal(lamp.fromBars(3), "strong");
	assert.equal(lamp.fromBars(2), "medium");
	assert.equal(lamp.fromBars(1), "weak");
	assert.equal(lamp.fromBars(undefined), "weak");
});

// ---- The masonry ----------------------------------------------------

test("masonry: its look is in the stylesheet", () => {
	const css = theme.uiStyles();
	for (const name of [".masonry", ".masonry-column", ".is-columns", ".is-rows"]) {
		assert.ok(css.includes(name), name);
	}
});

// ---- The pictures ---------------------------------------------------

function serve() {
	const app = express();
	attachUiAssetsRoute(app);
	app.use((req, res) => res.status(404).send("nothing"));
	return new Promise((resolve) => {
		const server = app.listen(0, "127.0.0.1", () => resolve(server));
	});
}

function get(server, address) {
	return new Promise((resolve, reject) => {
		http.get({ host: "127.0.0.1", port: server.address().port, path: address }, (res) => {
			const chunks = [];
			res.on("data", (c) => chunks.push(c));
			res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
		}).on("error", reject);
	});
}

test("pictures: each one the moon and the walnut need is served, and kept a week", async () => {
	const server = await serve();
	try {
		const folder = path.join(__dirname, "..", "core", "ui-assets");
		const expected = {
			"moon-albedo.jpg": "image/jpeg",
			"moon-normal.png": "image/png",
			"moon-horizon.png": "image/png",
			"wood-color.jpg": "image/jpeg",
			"wood-normal.jpg": "image/jpeg",
			"wood-rough.jpg": "image/jpeg"
		};
		for (const [name, type] of Object.entries(expected)) {
			const res = await get(server, UI_ASSETS + name);
			assert.equal(res.status, 200, name);
			assert.match(res.headers["content-type"], new RegExp(type), name);
			assert.match(res.headers["cache-control"], /max-age=604800/, name);
			assert.ok(res.body.equals(fs.readFileSync(path.join(folder, name))), `${name} is the file itself`);
		}
		// And every picture in the folder is one of them (a picture added
		// there but not to ui-assets.js would never be served)
		const pictures = fs.readdirSync(folder).filter((name) => /\.(jpg|png)$/.test(name)).sort();
		assert.deepEqual(pictures, Object.keys(expected).sort());
	} finally {
		server.close();
	}
});

test("pictures: nothing else in the folder, and nothing outside it", async () => {
	const server = await serve();
	try {
		for (const address of [
			"SOURCES.md",
			"..%2Fui-theme.js",
			"..%2F..%2Fpackage.json",
			"moon-albedo.jpg%00.md",
			"MOON-ALBEDO.JPG"
		]) {
			const res = await get(server, UI_ASSETS + address);
			assert.equal(res.status, 404, address);
		}
	} finally {
		server.close();
	}
});

test("pictures: every server that draws OmniCore's own pages serves them", () => {
	const core = path.join(__dirname, "..", "core");
	for (const file of ["admin-face.js", "control-face.js", "input-face-loader.js", "wizard-face.js", "face-loader.js"]) {
		const source = fs.readFileSync(path.join(core, file), "utf-8");
		assert.match(source, /attachUiAssetsRoute\(app\)/, file);
	}
});

test("pictures: where they come from is written down", () => {
	const sources = fs.readFileSync(path.join(__dirname, "..", "core", "ui-assets", "SOURCES.md"), "utf-8");
	assert.match(sources, /svs\.gsfc\.nasa\.gov\/4720/);
	assert.match(sources, /ambientcg\.com\/a\/Wood067/);
	assert.match(sources, /CC0/);
});
