// test/factory-reset.test.js
// In short: Factory reset, and the General tab it's on
//
// Factory reset (core/factory-reset.js) erases everything OmniCore keeps
// and starts it again as new. It's a box on Settings' General tab, behind
// the sign-in, and asks for the PIN again.
//
//   - everything in the data, modules and themes folders goes, the
//     folders themselves stay (in Docker they're volumes); only the
//     reset's own note is left, to say it happened
//   - all or nothing: a folder OmniCore couldn't empty stops the reset
//     before anything changes, and the page says which
//   - the Wi-Fi: Keep leaves the network the server is on, with its saved
//     password, and forgets every other one; Forget forgets them all, the
//     one it's on last; without Wi-Fi management, nothing is touched
//   - the PIN is asked for, then erasing is answered at once and OmniCore
//     stops (here, a stand-in)
//   - every page, of every kind of face, is torn down and waits for
//     OmniCore to come back as new, then opens the welcome address

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const express = require("express");

const { resetState, waitForPort, signIn, TEST_PIN, TEST_QUESTIONS } = helpers;
const paths = require("../core/paths");
const auth = require("../core/admin-auth");
const factoryReset = require("../core/factory-reset");
const resetNote = require("../core/reset-note");

// Only the reset's note left in the data folder
function onlyTheNote() {
	assert.deepEqual(fs.readdirSync(paths.dataDir()), ["reset-note.json"]);
}

// A stand-in for the Network page's Wi-Fi: the server on `current`,
// knowing `known`. Records what it was asked to forget, in order.
function fakeNetwork({ canChange = true, current = "Home", known = ["Home", "Cottage", "Office"] } = {}) {
	const forgotten = [];
	return {
		forgotten,
		networkPage: {
			ability: () => (canChange ? { canChange: true } : { canChange: false, message: "No Docker." }),
			now: async () => ({ canChange, card: current ? { connected: true, ssid: current } : { connected: false } }),
			known: async () => ({ available: true, networks: known.map((ssid) => ({ ssid })) }),
			forget: async (ssid, deps, options) => {
				if (ssid === current && !(options && options.evenCurrent)) throw new Error("The server is on this network.");
				forgotten.push(ssid + (options && options.evenCurrent ? " (even current)" : ""));
				return { forgotten: true };
			}
		}
	};
}

function fakePasswords() {
	const saved = [];
	return {
		saved,
		reveal: (ssid) => ({ ssid, auth: "psk", password: `password for ${ssid}` }),
		save: (ssid, password, authKind) => saved.push({ ssid, password, auth: authKind })
	};
}

// Something in every folder the reset empties
function fillFolders() {
	resetState();
	auth.createAdmin(TEST_PIN, TEST_QUESTIONS);
	fs.writeFileSync(path.join(paths.dataDir(), "settings.json"), "{}");
	fs.mkdirSync(path.join(paths.dataDir(), "cache", "ocap"), { recursive: true });
	fs.writeFileSync(path.join(paths.dataDir(), "cache", "ocap", "x"), "x");
	fs.mkdirSync(path.join(paths.modulesDir(), "weather"), { recursive: true });
	fs.writeFileSync(path.join(paths.modulesDir(), "weather", "module.json"), "{}");
	fs.mkdirSync(path.join(paths.themesDir(), "slate"), { recursive: true });
}

// --- Erasing --------------------------------------------------------------------------

test("erase: everything in the data, modules and themes folders, the folders themselves kept", async () => {
	fillFolders();
	const wifi = fakeNetwork();
	let stopped = 0;
	await factoryReset.erase({ keepWifi: true }, { ...wifi, passwords: fakePasswords(), exit: () => stopped++ });

	for (const folder of [paths.modulesDir(), paths.themesDir()]) {
		assert.ok(fs.existsSync(folder), `${folder} itself stays`);
		assert.deepEqual(fs.readdirSync(folder), [], `${folder} is empty`);
	}
	onlyTheNote();
	assert.equal(auth.isSetUp(), false, "no PIN: Getting Started asks for one");
	assert.equal(stopped, 1, "then OmniCore stops, to start again as new");
	const note = resetNote.read();
	assert.equal(note.wifi, "kept");
	assert.equal(note.wifiLeft, 0);
	assert.ok(Date.now() - note.at < 10000);
});

test("erase: Keep leaves the network it's on, with its password, and forgets every other one", async () => {
	fillFolders();
	const wifi = fakeNetwork();
	const passwords = fakePasswords();
	await factoryReset.erase({ keepWifi: true }, { ...wifi, passwords, exit: () => {} });

	assert.deepEqual(wifi.forgotten, ["Cottage", "Office"]);
	assert.deepEqual(passwords.saved, [{ ssid: "Home", password: "password for Home", auth: "psk" }], "put back after the erase");
});

test("erase: Forget forgets every network, the one it's on last", async () => {
	fillFolders();
	const wifi = fakeNetwork();
	const passwords = fakePasswords();
	await factoryReset.erase({ keepWifi: false }, { ...wifi, passwords, exit: () => {} });

	assert.deepEqual(wifi.forgotten, ["Cottage", "Office", "Home (even current)"]);
	assert.deepEqual(passwords.saved, [], "no password kept");
	assert.equal(resetNote.read().wifi, "forgot");
});

test("erase: on a cable, every Wi-Fi network is forgotten; without Wi-Fi management, none is touched", async () => {
	fillFolders();
	const cable = fakeNetwork({ current: null });
	await factoryReset.erase({ keepWifi: true }, { ...cable, passwords: fakePasswords(), exit: () => {} });
	assert.deepEqual(cable.forgotten, ["Home", "Cottage", "Office"]);

	fillFolders();
	const none = fakeNetwork({ canChange: false });
	await factoryReset.erase({ keepWifi: false }, { ...none, passwords: fakePasswords(), exit: () => {} });
	assert.deepEqual(none.forgotten, []);
	onlyTheNote();
	assert.equal(resetNote.read().wifi, "untouched");
});

test("erase: a network that can't be forgotten doesn't stop the reset", async () => {
	fillFolders();
	const wifi = fakeNetwork();
	wifi.networkPage.forget = async () => {
		throw new Error("The helper didn't answer.");
	};
	let stopped = false;
	await factoryReset.erase({ keepWifi: true }, { ...wifi, passwords: fakePasswords(), exit: () => (stopped = true) });
	assert.equal(stopped, true);
	onlyTheNote();
	assert.equal(resetNote.read().wifiLeft, 2, "counted, for the setup screen to say");
});

test("erase: something written while it's erasing is swept up before OmniCore stops", async () => {
	fillFolders();
	let lastSweep = null;
	await factoryReset.erase({ keepWifi: true }, { ...fakeNetwork(), passwords: fakePasswords(), exit: (finalSweep) => (lastSweep = finalSweep) });
	// Something running writes after the erase
	fs.writeFileSync(path.join(paths.dataDir(), "settings.json"), "{}");
	fs.mkdirSync(path.join(paths.modulesDir(), "late"), { recursive: true });
	lastSweep();
	onlyTheNote();
	assert.deepEqual(fs.readdirSync(paths.modulesDir()), []);
});

test("all or nothing: a folder OmniCore can't change is found before anything is erased", () => {
	fillFolders();
	assert.deepEqual(factoryReset.whatCantBeErased(), [], "nothing in the way");

	// A folder it isn't allowed to change (made so here by standing in for
	// the system's answer: the tests may run as root, who's allowed anything)
	const locked = path.join(paths.modulesDir(), "weather");
	const realAccess = fs.accessSync;
	fs.accessSync = (folder, mode) => {
		if (folder === locked) throw Object.assign(new Error("EACCES"), { code: "EACCES" });
		return realAccess(folder, mode);
	};
	try {
		assert.deepEqual(factoryReset.whatCantBeErased(), [`${path.basename(paths.modulesDir())}/weather`]);
	} finally {
		fs.accessSync = realAccess;
	}
});

test("the Wi-Fi question: what it can offer", async () => {
	assert.deepEqual(await factoryReset.wifiChoice(fakeNetwork()), { canChange: true, ssid: "Home" });
	assert.deepEqual(await factoryReset.wifiChoice(fakeNetwork({ current: null })), { canChange: true, ssid: null });
	assert.deepEqual(await factoryReset.wifiChoice(fakeNetwork({ canChange: false })), { canChange: false, ssid: null });
});

// --- Over HTTP, with a stand-in for stopping ------------------------------------------------

const PORT = 3870;
let stops = 0;

test("the routes: the PIN first, then erasing is answered at once", async () => {
	fillFolders();
	factoryReset.resetForTests();
	const app = express();
	app.use(express.json());
	const wifi = fakeNetwork();
	let stuck = ["modules/weather"];
	factoryReset.attach(app, { page: (title, body, script) => `<title>${title}</title>${body}<script>${script}</script>` }, {
		...wifi,
		passwords: fakePasswords(),
		whatCantBeErased: () => stuck,
		exit: () => stops++
	});
	await new Promise((resolve) => app.listen(PORT, resolve));

	const post = async (address, body) => {
		const response = await fetch(`http://127.0.0.1:${PORT}${address}`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(body)
		});
		return { status: response.status, body: await response.json() };
	};

	assert.equal((await post(factoryReset.CHECK_PATH, { pin: "0000" })).status, 401);
	const check = await post(factoryReset.CHECK_PATH, { pin: TEST_PIN });
	assert.deepEqual(check.body, { canChange: true, ssid: "Home" });

	assert.equal((await post(factoryReset.PAGE_PATH, { pin: "0000", wifi: "keep" })).status, 401);
	assert.equal(fs.existsSync(path.join(paths.dataDir(), "settings.json")), true, "a wrong PIN erases nothing");

	// Something it couldn't erase: nothing is, and the page is told what
	const refused = await post(factoryReset.PAGE_PATH, { pin: TEST_PIN, wifi: "forget" });
	assert.equal(refused.status, 409);
	assert.match(refused.body.error, /^Nothing was erased: OmniCore can't change this folder, so it couldn't erase everything: modules\/weather\./);
	assert.equal(fs.existsSync(path.join(paths.dataDir(), "settings.json")), true);
	assert.deepEqual(wifi.forgotten, [], "the Wi-Fi untouched too");
	stuck = [];

	const erased = await post(factoryReset.PAGE_PATH, { pin: TEST_PIN, wifi: "forget" });
	assert.equal(erased.status, 202);
	assert.equal((await post(factoryReset.PAGE_PATH, { pin: TEST_PIN, wifi: "forget" })).status, 409, "once");
	for (let i = 0; i < 50 && !stops; i++) await new Promise((resolve) => setTimeout(resolve, 20));
	assert.equal(stops, 1);
	assert.deepEqual(wifi.forgotten, ["Cottage", "Office", "Home (even current)"]);
	onlyTheNote();
});

// --- The page and the General tab ---------------------------------------------------------

test("the page: the PIN, then what's erased beside the Wi-Fi and the buttons", () => {
	const body = factoryReset.PAGE_BODY;
	assert.ok(body.includes('<div class="pin-dial" id="reset-dial"></div>'));
	for (const thing of ["Your PIN and recovery questions", "Every dashboard", "modules and themes", "appearance profiles", "saved keys", "Saved Wi&#8209;Fi passwords"]) {
		assert.ok(body.includes(thing), thing);
	}
	assert.ok(body.includes('data-wifi="keep"') && body.includes('data-wifi="forget"'));
	assert.match(body, /Nothing is kept, and there's no undo\./);
	assert.ok(body.includes('class="glass glass-danger" id="reset-go">Erase OmniCore</button>'));
	assert.ok(!/—/.test(body + factoryReset.PAGE_SCRIPT), "no em dashes");

	// Narrow for the PIN; then what's erased beside the rest, side by side
	// on a landscape screen (.bento-row.two), one under the other upright
	assert.ok(body.includes('<div class="bento narrow" id="reset-bento">'));
	assert.ok(body.includes('<div class="bento-row two top" id="reset-choose" hidden>'));
	const choose = body.slice(body.indexOf('id="reset-choose"'));
	assert.ok(choose.indexOf('id="reset-what"') < choose.indexOf('id="reset-confirm"'));
	assert.ok(choose.indexOf('id="reset-confirm"') < choose.indexOf('id="reset-go"'));
	assert.match(factoryReset.PAGE_SCRIPT, /getElementById\("reset-bento"\)\.classList\.remove\("narrow"\)/);
	new Function(factoryReset.PAGE_SCRIPT);
});

test("boots the admin face", async () => {
	resetState();
	require("../core/admin-face")();
	await waitForPort(3000);
});

test("General tab: the Factory reset box, glowing red, opens its page, behind the sign-in", async () => {
	const cookie = await signIn(3000);
	const home = await (await fetch("http://127.0.0.1:3000/", { headers: { cookie } })).text();
	assert.ok(home.includes('<a class="segment clickable home-tile c2 row2 tile-danger" href="/factory-reset" data-tile="factory-reset">'));
	const general = home.slice(home.indexOf('data-pane="general"'), home.indexOf('data-pane="appearance"'));
	assert.ok(general.includes('data-tile="factory-reset"'), "on General");
	assert.ok(home.includes("Erase everything and start again as new"));

	const page = await (await fetch("http://127.0.0.1:3000/factory-reset", { headers: { cookie } })).text();
	assert.ok(page.includes("<h1>Factory reset</h1>"));
	assert.ok(page.includes("window.OmniPin"), "the dial's script");

	const signedOut = await (await fetch("http://127.0.0.1:3000/factory-reset")).text();
	assert.ok(signedOut.includes("sign-in-dial"), "signed out: the sign-in");

	// The old Updates page arrives on About
	const old = await fetch("http://127.0.0.1:3000/updates", { headers: { cookie }, redirect: "manual" });
	assert.equal(old.headers.get("location"), "/#about");
});

test("every page: torn down by a reset, then the setup once OmniCore is back as new", () => {
	const networkStatus = require("../core/network-status");
	const script = networkStatus.CLIENT_SCRIPT;
	assert.ok(script.includes('source.addEventListener("omnicore-reset"'));
	assert.ok(script.includes("document.body.replaceChildren();"), "everything on the page goes");
	assert.ok(script.includes("clearTimeout(id); clearInterval(id);"), "its timers too");
	assert.ok(script.includes('screen.className = "omni-net-takeover omni-reset on";'));
	assert.ok(script.includes("<h1>OmniCore is being reset</h1>"));
	assert.ok(script.includes('fetch(welcome + "/omnicore-boot"'), "asks for the boot id");
	assert.ok(script.includes("answer.boot !== before"), "a new one means back as new");
	assert.ok(script.includes('location.replace(welcome + "/")'));
	assert.equal(typeof networkStatus.broadcastReset, "function");

	// Dashboards' own stream just closes, so it doesn't reload a face
	// that's gone
	const { CLIENT_SCRIPT } = require("../core/face-events");
	assert.match(CLIENT_SCRIPT, /events\.addEventListener\("omnicore-reset", function \(\) \{\s*events\.close\(\);\s*\}\);/);

	// The page that tears itself down keeps one style: the overlay's
	assert.ok(require("../core/ui-theme").STATUS_CSS.includes(".omni-net-takeover.omni-reset { background: #000; }"));
});

test("the boot id: on every port, readable from any page, new each time OmniCore starts", async () => {
	for (const port of [3000]) {
		const response = await fetch(`http://127.0.0.1:${port}/omnicore-boot`);
		assert.equal(response.headers.get("access-control-allow-origin"), "*");
		assert.deepEqual(await response.json(), { boot: resetNote.BOOT_ID });
	}
	assert.match(resetNote.BOOT_ID, /^[0-9a-f]{16}$/);
});

test("the setup screen after a reset: says it was reset, until somebody starts the setup", async () => {
	const gettingStarted = require("../core/getting-started");
	resetNote.write({ at: Date.now(), wifi: "forgot", wifiLeft: 1 });
	const html = gettingStarted.connectPage("free");
	assert.ok(html.includes("<h1>OmniCore was reset</h1>"));
	assert.ok(html.includes("Everything on it was erased. It forgot every Wi\u2011Fi network."));
	assert.ok(html.includes("One Wi\u2011Fi network couldn't be forgotten: forget it on the Network page."));

	resetNote.write({ at: Date.now(), wifi: "kept", wifiLeft: 0 });
	assert.ok(gettingStarted.connectPage("free").includes("It stayed on the Wi\u2011Fi network it was on."));

	// Okay: somebody is setting it up, and the note goes
	resetState();
	resetNote.write({ at: Date.now(), wifi: "kept", wifiLeft: 0 });
	gettingStarted.claim("");
	assert.equal(resetNote.read(), null);
	assert.ok(!gettingStarted.connectPage("free").includes("OmniCore was reset"));
});

test("starting again as new: OmniCore restarts itself after a reset, under npm start too", async () => {
	assert.equal(factoryReset.RESTART_CODE, 75);
	const source = fs.readFileSync(path.join(__dirname, "..", "start.OmniCore"), "utf-8");
	assert.ok(source.includes("process.env.OMNICORE_RUNNING"), "a watcher, with OmniCore as its child");
	assert.ok(source.includes("code === RESTART_CODE"), "started again on the reset's code");

	// The watcher, for real: a child that exits with the code is started
	// again; one that exits with any other code ends the watcher with it
	const { spawn } = require("child_process");
	const os = require("os");
	const folder = fs.mkdtempSync(path.join(os.tmpdir(), "omnia-watcher-"));
	const counter = path.join(folder, "count");
	const watcherOnly = source.slice(0, source.indexOf("\treturn;\n}") + "\treturn;\n}".length).replace('require("./core/factory-reset")', `{ RESTART_CODE: 75 }`);
	const script = path.join(folder, "start.js");
	fs.writeFileSync(
		script,
		`(function () {\n${watcherOnly}\nconst fs = require("fs");\nconst n = Number(fs.existsSync(${JSON.stringify(counter)}) ? fs.readFileSync(${JSON.stringify(counter)}, "utf-8") : 0) + 1;\nfs.writeFileSync(${JSON.stringify(counter)}, String(n));\nprocess.exit(n < 3 ? 75 : 4);\n})();`
	);
	const env = { ...process.env };
	delete env.OMNICORE_RUNNING;
	const code = await new Promise((resolve) => spawn(process.execPath, [script], { env, stdio: "ignore" }).on("exit", resolve));
	assert.equal(fs.readFileSync(counter, "utf-8"), "3", "started three times: twice again after the reset's code");
	assert.equal(code, 4, "any other code is passed on");
});

test("a torn-down page never waits on a check that hangs", () => {
	const source = fs.readFileSync(path.join(__dirname, "..", "core", "network-status.js"), "utf-8");
	assert.ok(source.includes("var giveUp = setTimeout(function () { stop.abort(); }, 5000);"), "each check is given 5 seconds");
});

test("a clone's .gitkeep stays, so a reset never shows up as a change to commit", () => {
	resetState();
	fs.mkdirSync(paths.modulesDir(), { recursive: true });
	fs.writeFileSync(path.join(paths.modulesDir(), ".gitkeep"), "");
	fs.mkdirSync(path.join(paths.modulesDir(), "weather"), { recursive: true });
	assert.deepEqual(factoryReset.sweep(), []);
	assert.deepEqual(fs.readdirSync(paths.modulesDir()), [".gitkeep"]);
});
