// test/settings-home.test.js
// In short: Settings' home page, its tabs and the page fades
//
// The settings home with its notch, its island and four tabs, and the
// page fades (v2).
//
//   - Which clicks fade the page out, and which arrivals fade it in.
//   - Every page OmniCore draws starts with the curtain; a face too, right
//     after <body>, unless its theme says "coreFade": false, when only the
//     signal is sent. A theme that says "curtainWaits": true holds the
//     curtain down until it calls omniReady(), 3 seconds at most.
//   - Page changes from a script go through omniGo, so they fade too.
//   - The settings home: four tabs on one page, the notch, the island
//     with its wheel and Wi-Fi circle, the address
//     pointing at a tab's heading, the remembered tab, no version pill,
//     every box on its tab, the location set right in its box.
//
// What a browser does with all of it (the movement, the curtain's timing,
// the back button) was checked in a real browser while it was built; here
// is what can be checked without one.

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const { resetState, waitForPort, signIn, themesDir } = helpers;
const pageMotion = require("../core/page-motion");
const theme = require("../core/ui-theme");
const settingsHome = require("../core/settings-home");
const faceStore = require("../core/face-store");

const HERE = { href: "http://box:3000/faces", origin: "http://box:3000", pathname: "/faces", search: "" };

// A link as the browser gives it to the click handler
function link(href, attributes) {
	const all = { href, ...(attributes || {}) };
	return {
		getAttribute: (name) => (name in all ? all[name] : null),
		hasAttribute: (name) => name in all
	};
}

const click = (extra) => ({ button: 0, defaultPrevented: false, ...(extra || {}) });

// --- Which clicks fade -----------------------------------------------------------

test("fades out: an ordinary link to another page, here or on another port", () => {
	assert.equal(pageMotion.leavingTarget(link("/marketplace"), click(), HERE), "http://box:3000/marketplace");
	assert.equal(pageMotion.leavingTarget(link("http://box:4001/"), click(), HERE), "http://box:4001/");
	assert.equal(pageMotion.leavingTarget(link("/#appearance"), click(), HERE), "http://box:3000/#appearance", "another page's tab");
	assert.equal(pageMotion.leavingTarget(link("?from=about"), click(), HERE), "http://box:3000/faces?from=about");
});

test("doesn't fade: a new tab, a download, the same page, a page that handled it, not a page at all", () => {
	const none = [
		[link("/marketplace"), click({ ctrlKey: true })],
		[link("/marketplace"), click({ metaKey: true })],
		[link("/marketplace"), click({ shiftKey: true })],
		[link("/marketplace"), click({ altKey: true })],
		[link("/marketplace"), click({ button: 1 })],
		[link("/marketplace"), click({ defaultPrevented: true })],
		[link("/marketplace", { target: "_blank" }), click()],
		[link("/marketplace", { download: "" }), click()],
		[link("/marketplace", { "data-no-fade": "" }), click()],
		[link("#general"), click()],
		[link("/faces#top"), click()],
		[link("mailto:someone@example.com"), click()],
		[link("javascript:void(0)"), click()],
		[link(""), click()],
		[null, click()]
	];
	for (const [target, event] of none) {
		assert.equal(pageMotion.leavingTarget(target, event, HERE), null, JSON.stringify(event) + " " + (target && target.getAttribute("href")));
	}
	assert.equal(pageMotion.leavingTarget(link("/x", { target: "_self" }), click(), HERE), "http://box:3000/x", "_self is this tab");
});

test("fades in: arriving by a link, an address or first opening; never a reload or back", () => {
	assert.equal(pageMotion.fadesIn("navigate"), true);
	assert.equal(pageMotion.fadesIn(undefined), true, "a browser that doesn't say");
	assert.equal(pageMotion.fadesIn("reload"), false, "a reload, which is how a face refreshes");
	assert.equal(pageMotion.fadesIn("back_forward"), false);
	assert.equal(pageMotion.fadesIn("prerender"), false);
});

test("the curtain's script parses, with and without the fade in", () => {
	for (const fadeIn of [true, false]) {
		const html = pageMotion.curtainHtml({ fadeIn, styles: true });
		const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
		assert.doesNotThrow(() => new vm.Script(script));
		assert.ok(script.includes(`if (${fadeIn} && !still && fadesIn(arrival))`));
		assert.ok(!html.includes("prefers-color-scheme"), "the device never decides");
	}
	// Its colour follows the font colour: Beige Cream with black text on
	// the Default background, black otherwise
	const { writeSettings } = require("../core/settings-store");
	assert.match(pageMotion.curtainHtml({ styles: true }), /--curtain: #000000;/);
	writeSettings({ fontColour: "black" });
	assert.match(pageMotion.curtainHtml({ styles: true }), /--curtain: #eedec5;/);
	writeSettings({ fontColour: "white" });
	assert.ok(!pageMotion.curtainHtml().includes("<style>"), "OmniCore's own pages have it in uiStyles");
	assert.equal(pageMotion.goScript("'/x'"), "(window.omniGo || function (a) { location.href = a; })('/x')");
});

// The curtain's script in a pretend browser: its classes, its timers and
// the signal, with the clock moved by hand
function runCurtain(options) {
	const classes = new Set();
	const timers = [];
	const heard = [];
	const page = {
		performance: { getEntriesByType: () => [{ type: "navigate" }] },
		matchMedia: () => ({ matches: false }),
		document: {
			readyState: "complete",
			documentElement: {
				classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) },
				setAttribute() {}
			},
			addEventListener() {},
			querySelector: () => null
		},
		addEventListener() {},
		dispatchEvent: (event) => heard.push(event.type),
		setTimeout: (run, ms) => timers.push({ run, at: page.now + (ms || 0) }),
		clearTimeout() {},
		Event: function (type) { this.type = type; },
		URL,
		now: 0
	};
	page.window = page;
	const script = pageMotion.curtainHtml(options).match(/<script>([\s\S]*?)<\/script>/)[1];
	vm.createContext(page);
	vm.runInContext(script, page);

	// Move the clock on, running whatever falls due
	function wait(ms) {
		const until = page.now + ms;
		for (;;) {
			timers.sort((a, b) => a.at - b.at);
			if (!timers.length || timers[0].at > until) break;
			const next = timers.shift();
			page.now = next.at;
			next.run();
		}
		page.now = until;
	}

	return { page, classes, heard, wait };
}

test("a theme that waits: the curtain stays down until omniReady(), then lifts as usual", () => {
	const { page, classes, heard, wait } = runCurtain({ fadeIn: true, waits: true, styles: true });
	assert.ok(classes.has("omni-holding") && !classes.has("omni-arriving"), "down, waiting");

	wait(1000);
	assert.ok(classes.has("omni-holding"), "still waiting");
	assert.deepEqual(heard, [], "no signal yet");

	page.omniReady();
	assert.ok(!classes.has("omni-holding") && classes.has("omni-arriving"), "lifting");
	wait(pageMotion.IN_MS);
	assert.deepEqual(heard, ["omnicore:revealed"], "the signal once it's up");

	page.omniReady();
	wait(5000);
	assert.deepEqual(heard, ["omnicore:revealed"], "a second call, or the time running out, does nothing more");
});

test("a theme that waits but never says so is shown after 3 seconds", () => {
	assert.equal(pageMotion.READY_MAX_MS, 3000);
	const { classes, heard, wait } = runCurtain({ fadeIn: true, waits: true, styles: true });
	wait(pageMotion.READY_MAX_MS - 1);
	assert.ok(classes.has("omni-holding"));
	wait(1);
	assert.ok(classes.has("omni-arriving"), "lifts by itself");
	wait(pageMotion.IN_MS);
	assert.deepEqual(heard, ["omnicore:revealed"]);
});

test("a theme that doesn't wait: lifts straight away, and omniReady() is there and harmless", () => {
	for (const options of [{ fadeIn: true, styles: true }, { fadeIn: false, waits: true, styles: true }]) {
		const { page, classes, heard, wait } = runCurtain(options);
		assert.ok(!classes.has("omni-holding"), "never held");
		assert.equal(typeof page.omniReady, "function");
		page.omniReady();
		wait(pageMotion.IN_MS);
		assert.deepEqual(heard, ["omnicore:revealed"]);
	}
});

test("the stylesheet has the curtain, in the page's base colour", () => {
	const { uiStyles } = require("../core/ui-theme");
	assert.ok(uiStyles({ forceSet: "dark" }).includes("--curtain: #000000;"));
	assert.ok(uiStyles({ forceSet: "light" }).includes("--curtain: #eedec5;"));
	assert.ok(uiStyles().includes(".omni-curtain {"));
	assert.ok(uiStyles().includes("html.omni-leaving .omni-curtain"));
	assert.ok(uiStyles().includes("html.omni-holding .omni-curtain"), "a curtain can be held down");
});

test("no page changes by setting location.href any more, only through omniGo", () => {
	const core = path.join(__dirname, "..", "core");
	for (const file of fs.readdirSync(core).filter((name) => name.endsWith(".js"))) {
		if (file === "page-motion.js") continue;
		const text = fs.readFileSync(path.join(core, file), "utf8");
		const plain = text.match(/(^|[^a])location\.href\s*=\s*[^=]/gm) || [];
		// face-events.js may be on a theme's page before page-motion's
		// script, so it brings its own fallback, like goScript
		const allowed = (text.match(/function \(a\) \{ location\.href = a; \}/g) || []).length;
		assert.equal(plain.length, allowed, `${file} changes page without the fade`);
	}
});

// --- The settings home, without a server ----------------------------------------

test("the notch: the page's heading, and nothing else", () => {
	const notch = settingsHome.notchHtml();
	assert.ok(notch.includes("data-omni-notch"), "page-motion slides it up when leaving");
	assert.ok(notch.includes('<h1 class="notch-title">Settings</h1>'));
	assert.ok(!notch.includes("<a "), "no tabs in it any more: they're on the wheel");
	assert.ok(!notch.includes("<svg"));
});

test("the island: the wheel and the signal lamp, set into walnut, nothing else", () => {
	const island = settingsHome.islandHtml({ network: true });
	assert.ok(island.indexOf("island-tray") < island.indexOf("island-wheel") && island.indexOf("island-wheel") < island.indexOf("island-lamp"), "the wood, then the wheel, then the lamp");
	assert.ok(island.includes('<canvas class="island-tray" aria-hidden="true"></canvas>'), "the wood is drawn, not a picture");
	assert.ok(!island.includes("health") && !island.includes("island-wifi"), "no health circle, no Wi-Fi circle");
	assert.ok(island.includes('<a class="island-lamp" href="/network" aria-label="Network"><div class="omni-lamp" data-resting="unknown" data-state="unknown"'), "the lamp opens the Network page, unlit until the page asks");
	assert.match(island, /<div class="wheel-drum" role="slider" tabindex="0" aria-label="Settings tab"\s+aria-valuemin="0" aria-valuemax="3"/, "a slider for the keyboard and screen readers");
	for (const [id, label] of [["general", "General"], ["appearance", "Appearance"], ["resources", "Resources"], ["about", "About"]]) {
		assert.ok(island.includes(`<a href="#${id}" data-tab="${id}">${label}</a>`), `${id}, a plain link without the script`);
	}
	assert.ok(!island.includes("http"), "nothing from the internet");

	// No Network page to open: the lamp unlit with an Ethernet port, and not a link
	const plain = settingsHome.islandHtml({ network: false });
	assert.ok(plain.includes('<span class="island-lamp"><div class="omni-lamp" data-resting="not-supported" data-state="not-supported"'));
	assert.ok(!plain.includes('href="/network"'));
	assert.ok(settingsHome.islandHtml().includes('<a class="island-lamp" href="/network"'));

	// Once the page is open: the wood drawn, and the lamp set from how the Wi-Fi is
	assert.ok(settingsHome.ISLAND_LAMP_SCRIPT.includes("OmniTray.mount(island)"));
	assert.ok(settingsHome.ISLAND_LAMP_SCRIPT.includes('fetch("/network/now"'));
	assert.ok(settingsHome.ISLAND_LAMP_SCRIPT.includes("OmniLamp.fromBars(card.bars)"));
	new Function(settingsHome.ISLAND_LAMP_SCRIPT);
});

test("the wheel: drawn by the central theme, turning with the strip", () => {
	const wheel = theme.WHEEL_SCRIPT;
	assert.doesNotThrow(() => new vm.Script(wheel));
	assert.ok(wheel.includes("window.OmniWheel = { mount: mount };"));
	assert.ok(wheel.includes("if (detent !== null && now !== detent) click();"), "a click at each tab");
	assert.ok(wheel.includes("if ((own < 0 && by < 0) || (own > last && by > 0)) by *= 0.3;"), "stiff past either end");
	assert.ok(wheel.includes("getComputedStyle(host).fontFamily"), "the names in the page's font");
	assert.ok(wheel.includes('{ passive: false }'), "scrolling on the wheel turns it, and not the page");

	const script = settingsHome.HOME_SCRIPT;
	assert.ok(script.includes("OmniWheel.mount(drum, labels, {"));
	assert.ok(script.includes("if (wheel) wheel.set(position());"), "the strip turns the wheel");
	assert.ok(script.includes('strip.scrollTo({ left: leftAt(at), behavior: "instant" });'), "the wheel moves the strip");
	assert.ok(script.includes("show(ids[Math.max(0, Math.min(ids.length - 1, to))], true);"), "let go: on to a tab");
	assert.ok(script.includes('root.classList.add("wheel-turning");'), "a phone's snapping waits while it's held");
	assert.ok(theme.SETTINGS_HOME_CSS.includes("html.wheel-turning .home-panes { scroll-snap-type: none; }"));
	assert.ok(script.includes('island.classList.add("island-up");'), "the island goes up with the notch");
	assert.ok(script.includes('drum.setAttribute("aria-valuetext", labels[ids.indexOf(id)]);'), "a screen reader hears the tab");
});

test("the tabs: one page, the address points at each tab's heading, the scripts parse", () => {
	const html = settingsHome.homeHtml({ general: "G", appearance: "A", resources: "R", about: "S" }, { network: true });
	assert.ok(html.indexOf("data-omni-notch") < html.indexOf("data-omni-island") && html.indexOf("data-omni-island") < html.indexOf("home-panes"), "the notch and the island at the top");
	for (const id of ["general", "appearance", "resources", "about"]) {
		const centred = id === "general" || id === "appearance" ? " pane-centred" : "";
		assert.match(html, new RegExp(`<section class="home-pane${centred}" data-pane="${id}"[^>]*>\\s*<h2 class="pane-title" id="${id}">`));
	}
	assert.ok(!/<section[^>]* id="/.test(html), "not the tab itself: the browser would focus it and scroll the strip");
	assert.ok(html.indexOf("home-still") < html.indexOf("home-track"), "the starting tab is picked before the tabs are drawn");
	assert.doesNotThrow(() => new vm.Script(settingsHome.STARTING_TAB_SCRIPT));
	assert.ok(settingsHome.STARTING_TAB_SCRIPT.includes('var old = {"system":"about"};'), "an old /#system, or a remembered System, arrives on About");
	assert.ok(settingsHome.HOME_SCRIPT.includes('var OLD_TABS = {"system":"about"};') && settingsHome.HOME_SCRIPT.includes("if (OLD_TABS[id]) id = OLD_TABS[id];"), "and a link to it once the page is open");
	assert.doesNotThrow(() => new vm.Script(settingsHome.HOME_SCRIPT));
	assert.ok(settingsHome.HOME_SCRIPT.includes('localStorage.setItem("omnicore-settings-tab"'), "remembered");
	assert.ok(settingsHome.HOME_SCRIPT.includes("strip.scrollTo({ left: pane.offsetLeft"), "picking a tab glides the strip there");
	assert.ok(!settingsHome.HOME_SCRIPT.includes("{ passive: false }"), "the up and down wheel is never taken over: it never changes tab");
	assert.ok(!settingsHome.HOME_SCRIPT.includes("scrollsItself"), "not even once what's under it reaches its end");
	assert.ok(settingsHome.HOME_SCRIPT.includes('if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;\n\t\tif (event.defaultPrevented || busy(event)) return;'), "Left and Right change tab");
	assert.ok(settingsHome.HOME_SCRIPT.includes('target.closest("input, textarea, select, [contenteditable], [role=slider], [role=listbox], [role=tablist]")'), "but not while typing, on a slider (the wheel is one, with its own keys) or a list");
	assert.ok(settingsHome.HOME_SCRIPT.includes('document.querySelector(".modal-backdrop:not([hidden])")'), "or with a pop-up open");
	assert.ok(settingsHome.HOME_SCRIPT.includes("if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return true;"), "or with a modifier key");
	assert.ok(settingsHome.HOME_SCRIPT.includes("mark(inView())"), "the wheel follows the tab in view");
	assert.ok(settingsHome.HOME_SCRIPT.includes("history.replaceState"), "the address follows the tab");

	// Depth: only with the switch on, and kept light
	assert.ok(!html.includes("data-depth"), "off unless the switch is on");
	assert.ok(settingsHome.homeHtml({}, { network: true, depth: true }).includes('<div class="home-panes" data-depth="on">'));
	const script = settingsHome.HOME_SCRIPT;
	assert.ok(script.includes("window.omniDepth = turn;"), "the Appearance tab turns it on and off at once");
	assert.ok(script.includes('on = Boolean(wanted) && !still.matches;'), "never with reduced motion");
	assert.ok(!/root\.style\.setProperty/.test(script.slice(script.indexOf("// DEPTH"))), "never through a variable the whole page works out again");
	assert.ok(script.includes('element.style.setProperty("--shift-x"'), "each thing that moves has its own");
	assert.ok(script.includes("place(track, now.x * -5 + lag, now.y * -4);"), "the strip of boxes moves as one");
});

test("the movement: one strip scrolling sideways, a grid that grows to the right, the picture panning along", () => {
	const css = theme.SETTINGS_HOME_CSS;
	assert.match(css, /html\.home-tabs \.home-panes \{[^}]*overflow-x: auto;[^}]*overflow-y: hidden;/, "sideways, never up and down");
	assert.match(css, /grid-auto-flow: column dense;/, "more boxes make a tab wider, not taller");
	assert.match(css, /grid-template-rows: var\(--rows, minmax\(0, auto\) minmax\(min\(10em, 45%\), 1fr\)\);/, "two rows that fit the screen, until the script shares them out");
	assert.match(css, /\.home-bento > \.segment\.box-scroll \{[^}]*overflow-y: auto;/, "a box with more in it scrolls inside itself");
	assert.ok(css.includes("width: 175vw;") && css.includes("transform: translateX(calc(var(--pan, 0) * -75vw));"), "the picture pans along");
	// Set on the picture, never the page, and not passed down: on every
	// frame while the strip moves, a variable on the page has the browser
	// work out every box's styles again
	assert.ok(css.includes('@property --pan { syntax: "<number>"; inherits: false; initial-value: 0; }'));
	assert.ok(settingsHome.HOME_SCRIPT.includes('if (picture) picture.style.setProperty("--pan",'));
	assert.ok(!settingsHome.HOME_SCRIPT.includes('root.style.setProperty("--pan"'));
	assert.match(css, /@media \(max-width: 42em\) \{[\s\S]*?scroll-snap-type: x mandatory;/, "a phone: a swipe moves a whole tab");
	assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?transition: none;/);
	assert.match(css, /html:not\(\.home-tabs\) body\.settings-home \{ height: auto; overflow: visible; \}/, "one long page without the script");
	assert.match(css, /grid-template-columns: repeat\(6, minmax\(0, 1fr\)\)/, "six columns");
	assert.match(css, /@media \(max-width: 42em\) \{[\s\S]*?\.home-panes \{[^}]*margin-top: 0;/, "a phone: the tabs start under the heading, so boxes never slide over it");
});

test("the rows share the height fairly, and a box never cuts off its search list", () => {
	const css = theme.SETTINGS_HOME_CSS;
	const script = settingsHome.HOME_SCRIPT;
	assert.ok(script.includes('bento.classList.add("measuring")'), "each row is measured at the height its boxes want");
	assert.match(css, /\.home-bento\.measuring > \.segment \{[^}]*max-height: none;/, "measured at full height");
	assert.ok(script.includes("if (want1 + want2 <= room || want1 <= half) top = want1;"), "a row that needs less than half gets all it needs");
	assert.ok(script.includes("else if (want2 <= half) top = room - want2;"), "so the other row can't take it");
	assert.ok(script.includes("else top = half;"), "both too big: half each");
	assert.ok(script.includes('bento.style.getPropertyValue("--rows") !== value'), "set only when it changes, or it would measure itself forever");
	assert.ok(script.includes('if (box.classList.contains("float-open")) return;'), "an open list doesn't make its box scroll");
	assert.match(css, /\.home-bento > \.segment\.float-open \{ overflow: visible; \}/, "and the box never cuts it off");
	assert.ok(script.includes("new ResizeObserver"), "measured again when something in a box changes size");
});

test("General and Appearance: as tall as their boxes, a row ending level, in the middle of the screen", () => {
	const css = theme.SETTINGS_HOME_CSS;
	const script = settingsHome.HOME_SCRIPT;
	assert.deepEqual(settingsHome.TABS.filter((tab) => tab.centred).map((tab) => tab.id), ["general", "appearance"], "Resources and System fill the screen, as before");
	assert.ok(css.includes("html.home-tabs .home-pane.pane-centred { display: flex; flex-direction: column; justify-content: center; }"), "in the middle");
	assert.match(css, /\.home-pane\.pane-centred > \.home-bento:not\(\.home-fill\) \{[^}]*height: auto;[^}]*grid-template-rows: auto auto;/, "rows as tall as their tallest box, not stretched to the bottom");
	assert.match(css, /html\.home-tabs \.home-bento \.row2 \{ grid-row: 2; align-self: stretch; \}/, "a row's boxes end level with each other");
	assert.ok(script.includes("if (whole <= space) {"), "only when it fits");
	assert.ok(script.includes('bento.classList.add("home-fill");'), "taller than the screen: it fills it and the rows share it, as before");
	assert.ok(script.includes("(above - below) / 2"), "in the middle of the screen itself, not just of the room under the island");
	assert.match(css, /transform: translateY\(calc\(-1 \* var\(--lift, 0px\)\)\);/);
});

test("snapping: let go between two tabs and it goes on to the next, or back after a nudge", () => {
	const script = settingsHome.HOME_SCRIPT;
	assert.ok(script.includes("resting = setTimeout(settle, 140);"), "once the strip has been still a moment");
	assert.ok(script.includes("if (!wide.matches || holding) return;"), "not on a phone (its own snapping does it), not with a finger still down");
	assert.ok(script.includes("Math.abs(left - from) < NUDGE"), "a nudge goes back");
	assert.ok(script.includes("} else if (heading > 0) {"), "otherwise on the way it was going");
	assert.ok(script.includes('if (gliding) strip.scrollTo({ left: from, behavior: "instant" });'), "pushing it mid-glide takes over");
	assert.ok(script.includes("if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey) {"), "a sideways swipe or Shift and the wheel, too");
	assert.ok(script.includes("var end = Math.max(start, start + pane.offsetWidth - strip.clientWidth);"), "a tab wider than the screen can rest anywhere inside it");
});

// --- With a server --------------------------------------------------------------

let cookie;
let face;
let plainFace;
let waitingFace;

async function get(port, address) {
	const response = await fetch(`http://127.0.0.1:${port}${address}`, { headers: { cookie } });
	return { status: response.status, text: await response.text() };
}

test("pages: boots signed in, with a face whose theme does its own entrance", async () => {
	resetState();

	// Two themes: one says nothing, one does its own entrance
	for (const [id, manifest] of [["sh-quiet", { name: "Quiet" }], ["sh-own", { name: "Own entrance", coreFade: false }], ["sh-waits", { name: "Waits", curtainWaits: true }]]) {
		const dir = path.join(themesDir, id);
		fs.mkdirSync(dir, { recursive: true });
		fs.writeFileSync(path.join(dir, "theme.json"), JSON.stringify(manifest));
		fs.writeFileSync(path.join(dir, "index.html"), '<!DOCTYPE html><html><head><title>t</title></head><body class="theme"><main>tiles</main></body></html>');
	}

	face = faceStore.createFace("", "", "sh-own", []);
	plainFace = faceStore.createFace("", "", "sh-quiet", []);
	waitingFace = faceStore.createFace("", "", "sh-waits", []);

	require("../core/admin-face")();
	require("../core/wizard-face")();
	require("../core/about-face")();
	require("../core/control-face")();
	const { startFace } = require("../core/face-loader");
	await startFace(face);
	await startFace(plainFace);
	await startFace(waitingFace);
	for (const port of [3000, 3999, 1303, 4000, face.id, plainFace.id, waitingFace.id]) await waitForPort(port);
	cookie = await signIn(3000);
});

test.after(() => {
	for (const id of ["sh-quiet", "sh-own", "sh-waits"]) fs.rmSync(path.join(themesDir, id), { recursive: true, force: true });
});

test("pages: every page OmniCore draws starts with the curtain", async () => {
	for (const [port, address] of [[3000, "/"], [3000, "/faces"], [3999, "/create-dashboard"], [1303, "/"], [4000, "/"]]) {
		const { text } = await get(port, address);
		const body = text.slice(text.indexOf("<body", text.indexOf("</head>")));
		const first = body.slice(body.indexOf(">") + 1).trim();
		assert.ok(first.startsWith('<div class="omni-curtain" aria-hidden="true"></div><script>'), `${port}${address}`);
		assert.ok(text.includes("window.omniGo = go;"));
	}
});

test("pages: a face fades in right after <body>, unless its theme does its own entrance", async () => {
	const quiet = (await get(plainFace.id, "/")).text;
	assert.match(quiet, /<body class="theme"><style>[\s\S]*?\.omni-curtain[\s\S]*?<\/style><div class="omni-curtain" aria-hidden="true"><\/div><script>/);
	assert.ok(quiet.includes("if (true && !still && fadesIn(arrival))"));
	assert.ok(quiet.indexOf("omni-curtain") < quiet.indexOf("<main>tiles</main>"), "before the theme");

	const own = (await get(face.id, "/")).text;
	assert.ok(own.includes("if (false && !still && fadesIn(arrival))"), "no fade in: only the signal");
	assert.ok(own.includes('window.dispatchEvent(new Event("omnicore:revealed"))'));

	// A theme that says "curtainWaits": true gets a curtain that waits;
	// one that says nothing doesn't
	assert.ok((await get(waitingFace.id, "/")).text.includes("var WAITS = true;"), "waits for omniReady()");
	assert.ok(quiet.includes("var WAITS = false;"));

	// The curtain's colour follows the font colour, not an old cookie
	const { writeSettings } = require("../core/settings-store");
	const oldCookie = await (await fetch(`http://127.0.0.1:${plainFace.id}/`, { headers: { cookie: "omnicore_ui_mode=light" } })).text();
	assert.ok(oldCookie.includes(":root { --curtain: #000000; }"));
	writeSettings({ fontColour: "black" });
	const lightPage = await (await fetch(`http://127.0.0.1:${plainFace.id}/`)).text();
	assert.ok(lightPage.includes(":root { --curtain: #eedec5; }"));
	writeSettings({ fontColour: "white" });
});

test("pages: the settings home has four tabs, and no version pill", async () => {
	const { status, text } = await get(3000, "/");
	assert.equal(status, 200);
	assert.ok(text.includes('<body class="settings-page settings-home">'));
	assert.ok(text.includes("data-omni-notch"));
	assert.ok(text.includes("data-omni-island"));
	assert.ok(text.includes("window.OmniWheel"), "the wheel's script is on the page");
	assert.ok(!text.includes("island-health"), "no health circle");
	assert.ok(!text.includes("version-pill"), "the About tab has the version");

	// Each box on its own tab
	const pane = (id) => {
		const start = text.indexOf(`data-pane="${id}"`);
		const next = text.indexOf('data-pane="', start + 10);
		return text.slice(start, next === -1 ? text.indexOf('id="font-modal"') : next);
	};
	for (const [id, boxes] of [
		["general", ["Location", "Network", "Security", "Saved keys", "Factory reset"]],
		["appearance", ["Frosted glass", "Background", 'id="appearance-actions"', "<h2>Typography</h2>"]],
		["resources", ["Manage Faces", "Marketplace", "Installed Resources"]],
		["about", ["OmniCore 2.0.", "Address", "Updates", "Release notes"]]
	]) {
		for (const box of boxes) assert.ok(pane(id).includes(box), `${box} on ${id}`);
	}

	// Gone since the test run of v2: boxes that were too much for what
	// they held
	assert.ok(!pane("general").includes("Place search keys"), "keys are asked for when a service is picked");
	assert.ok(!pane("general").includes("The services"), "each service is described in its key question");
	assert.ok(!pane("appearance").includes("Back Button Position"), "the corner is picked in Background");

	// Different widths and heights, each box on its row of the sideways
	// grid: Frosted glass and a narrower Background on the first row,
	// Place search two rows tall beside Location Service, Saved keys and
	// the search box, the Marketplace beside the other two
	assert.match(pane("appearance"), /class="segment c4 row1" id="glass"/);
	assert.match(pane("appearance"), /class="segment c2 row1" id="background"/);
	// The second row (since 2.0.0's Appearance tab): the saving box (two
	// sixths), Typography (three) and the switches (one, no title: the
	// Back button's and Depth's, which made Background and Frosted glass
	// too tall for their row). The Typography box has the note on the
	// left, the stepper on the right, and Font colour and the font
	// underneath, in a row
	assert.match(pane("appearance"), /class="segment c2 row2 tab-actions"/);
	assert.match(pane("appearance"), /class="segment c3 row2 lends-room">\s*<div class="type-head">/, "Typography lends the switches a little room");
	const switches = pane("appearance").slice(pane("appearance").indexOf('id="page-switches"'));
	assert.match(pane("appearance"), /<div class="segment c1 row2 borrows-room page-switches" id="page-switches">/);
	assert.ok(!switches.slice(0, switches.indexOf("depth-tabs")).includes("<h2"), "no title");
	assert.ok(switches.indexOf('id="corner-tabs"') < switches.indexOf('id="depth-tabs"'), "the Back button, then Depth");
	const rowTwo = ['id="appearance-actions"', 'class="type-head"', 'id="page-switches"'].map((bit) => pane("appearance").indexOf(bit));
	assert.ok(rowTwo[0] < rowTwo[1] && rowTwo[1] < rowTwo[2], "on a phone in that order, the switches last");
	// Background and Frosted glass keep neither switch: each box runs to
	// where the next box starts
	for (const id of ["glass", "background"]) {
		const box = pane("appearance").slice(pane("appearance").indexOf(`id="${id}"`));
		const own = box.slice(0, box.indexOf('<div class="segment', 1));
		assert.ok(!own.includes("corner-tabs") && !own.includes("depth-tabs"), `no switch left in ${id}`);
	}
	assert.match(theme.SETTINGS_HOME_CSS, /\.home-bento \.c1 \{ grid-column: span 1; \}/);
	const typeHead = pane("appearance").slice(pane("appearance").indexOf('class="type-head"'));
	assert.ok(typeHead.indexOf("type-head-text") < typeHead.indexOf('class="stepper"'), "the note, then the stepper");
	assert.ok(typeHead.indexOf('class="stepper"') < typeHead.indexOf('class="type-row"'), "the row under both");
	assert.ok(typeHead.indexOf("COLOUR") < typeHead.indexOf("FONT"), "Font colour's strip, then the font's");
	assert.ok(
		typeHead.slice(typeHead.indexOf("type-head-text"), typeHead.indexOf('class="stepper"')).includes("Dashboards are unaffected."),
		"the note sits in the left part, beside the stepper"
	);
	for (const id of ["size-down", "size", "size-up", "change-font"]) {
		assert.equal(pane("appearance").split(`id="${id}"`).length - 1, 1, `${id} once`);
	}
	// The same amount on both sides, so the gap between them stays the
	// same whatever their widths
	assert.match(theme.SETTINGS_HOME_CSS, /\.home-bento > \.lends-room \{ width: calc\(100% - 5em\); \}/);
	assert.match(theme.SETTINGS_HOME_CSS, /\.home-bento > \.borrows-room \{ margin-left: -5em; \}/);
	// General (since 2.0.0's General tab): setting up this machine.
	// Location, Network and Security on the first row; Saved keys wide and
	// Factory reset, glowing red, on the second; on a phone in that order.
	// Location Service and Place search are on the Location page.
	const generalOrder = ["location", "network", "security", "saved-keys", "factory-reset"].map((tile) => pane("general").indexOf(`data-tile="${tile}"`));
	assert.ok(generalOrder.every((at, i) => at !== -1 && (i === 0 || at > generalOrder[i - 1])), "the order a phone stacks them in");
	assert.match(pane("general"), /<a class="segment clickable home-tile c2 row1" href="\/location" data-tile="location">/);
	assert.match(pane("general"), /<a class="segment clickable home-tile c2 row1" href="\/security" data-tile="security">/);
	assert.match(pane("general"), /<a class="segment clickable home-tile c2 row2 tile-danger" href="\/factory-reset" data-tile="factory-reset">/);
	for (const [tile, place] of [
		["location", "grid-column: 1 / span 2; grid-row: 1;"],
		["network", "grid-column: 3 / span 2; grid-row: 1;"],
		["security", "grid-column: 5 / span 2; grid-row: 1;"],
		["saved-keys", "grid-column: 1 / span 4; grid-row: 2;"],
		["factory-reset", "grid-column: 5 / span 2; grid-row: 2;"]
	]) {
		assert.ok(theme.SETTINGS_HOME_CSS.includes(`[data-tile=${tile}] { ${place} }`), `${tile}'s place`);
	}
	assert.match(theme.SETTINGS_HOME_CSS, /html \.segment\.clickable\.tile-danger \{[^}]*color-mix\(in srgb, var\(--danger\) 28%, transparent\)/, "red all the time");
	assert.match(theme.SETTINGS_HOME_CSS, /html \.segment\.clickable\.tile-danger:hover,[^{]*\{[^}]*var\(--danger\) 55%/, "redder pointed at");
	assert.ok(settingsHome.HOME_SCRIPT.includes('var tiles = bento.querySelector(".home-tile") && !bento.parentElement.classList.contains("pane-centred");'), "General is measured, tiles and all");
	for (const gone of ["Location Service", 'id="place-search"', 'id="place-try"', "row3"]) {
		assert.ok(!pane("general").includes(gone), `${gone} isn't on General`);
	}
	assert.match(theme.SETTINGS_HOME_CSS, /\.home-bento:has\(> \.row3\) \{ grid-template-rows: var\(--rows, minmax\(0, auto\) minmax\(0, auto\) minmax\(0, 1fr\)\); \}/);
	// Every tab ends level: the second row's boxes reach the bottom
	assert.match(theme.SETTINGS_HOME_CSS, /\.home-bento \.row2 \{ grid-row: 2; align-self: stretch; \}/);
	assert.match(pane("general"), /class="segment c4 row2" id="saved-keys" data-tile="saved-keys"/);
	assert.match(pane("resources"), /class="segment clickable home-tile c2 r2" href="\/marketplace"/);

	// Resources: what goes on the dashboards. On a phone held upright,
	// Manage Faces, Installed Resources and the Marketplace; wider, each
	// box in its own place (Manage Faces wide on top, Installed Resources
	// under it, the Marketplace tall on the right)
	const order = ["faces", "installed", "marketplace"].map((tile) => pane("resources").indexOf(`data-tile="${tile}"`));
	assert.ok(order.every((at, i) => at !== -1 && (i === 0 || at > order[i - 1])), "the order a phone stacks them in");
	assert.ok(!pane("resources").includes('data-tile="network"'), "Network is on General now");
	for (const [tile, place] of [
		["faces", "grid-column: 1 / span 4; grid-row: 1;"],
		["installed", "grid-column: 1 / span 4; grid-row: 2;"],
		["marketplace", "grid-column: 5 / span 2; grid-row: 1 / span 2;"]
	]) {
		assert.ok(pane("resources").includes(`data-tile="${tile}"`), tile);
		assert.ok(theme.SETTINGS_HOME_CSS.includes(`[data-tile=${tile}] { ${place} }`), `${tile}'s place`);
	}

	// About: OmniCore itself. OmniCore and Updates on the first row, the
	// release notes in what's left; on a phone in that order
	const aboutOrder = ['id="about-link"', "<h2>Updates</h2>", 'id="release-notes"'].map((bit) => pane("about").indexOf(bit));
	assert.ok(aboutOrder.every((at, i) => at !== -1 && (i === 0 || at > aboutOrder[i - 1])), "the order a phone stacks them in");
	for (const gone of ["network", "security", "factory-reset"]) {
		assert.ok(!pane("about").includes(`data-tile="${gone}"`), `${gone} is on General now`);
	}
	assert.ok(!text.includes('id="location-modal"'));

	for (const source of [...text.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1])) {
		assert.doesNotThrow(() => new vm.Script(source));
	}
});

test("pages: a development build's Updates box says it doesn't check", async () => {
	const { text } = await get(3000, "/");
	assert.ok(text.includes("A development build doesn't check for updates."));
	assert.ok(!text.includes('id="check"'), "nothing to check");
	assert.ok(!text.includes('id="apply"'), "nothing to install");
	assert.ok(text.includes('<div class="segment c6 row2 release-notes" id="release-notes">'), "its notes instead");
});

test("the notch: a dewdrop at the first third, its heading white over anything", () => {
	const css = theme.SETTINGS_HOME_CSS;
	assert.ok(css.includes(".notch::before") && css.includes(".notch::after"), "the two ears that curve the top corners outward");
	assert.ok(css.includes("right: calc(100vw * 2 / 3 + var(--ear));"), "the right ear's tip on the first third");
	assert.match(css, /\.notch > h1\.notch-title \{[^}]*color: #fff;/, "white on the black, whatever the font colour");
	assert.ok(css.includes(".notch.notch-up { transform: translateY(-125%);"), "up out of sight as the page fades out");
});

test("the island: the wheel's straight edge on the second third, room above it, and on a phone at the bottom", () => {
	const css = theme.SETTINGS_HOME_CSS;
	assert.ok(css.includes("calc(100vw * 2 / 3 - var(--island) / 2)"), "half the wheel's height before the second third");
	assert.ok(css.includes("calc(100vw - var(--wheel-w) - var(--island-gap) - var(--island) - 1.25em)"), "never past the right edge");
	assert.match(css, /\.island \{[^}]*top: 1\.75em;/, "some room above it");
	assert.ok(!css.includes("island-health"), "no health circle");
	assert.ok(css.includes("html.home-tabs .wheel-links { display: none; }") && css.includes("html:not(.home-tabs) .wheel-drum { display: none; }"), "links without the script, the drum with it");
	const phone = css.slice(css.indexOf("A phone held upright: the notch in the middle of the top edge"));
	assert.ok(phone.includes("@media (max-width: 42em)"), "only a phone held upright");
	assert.ok(phone.includes("bottom: calc(0.9em + env(safe-area-inset-bottom, 0px));"), "above the home bar");
	assert.ok(phone.includes(".notch { right: auto; left: 50%; transform: translateX(-50%); }"), "the notch in the middle");
	assert.ok(css.includes("body.settings-home > .floating.bottom-right { bottom: auto; top: 1.25em;"), "the sign-out button goes to the top");
	assert.ok(css.includes("html.omni-arriving .notch, html.omni-arriving .island > :not(.island-tray) { animation: none; }"), "still with reduced motion");
	assert.ok(!settingsHome.TABS.some((tab) => tab.label.includes("\u2014")));
});
