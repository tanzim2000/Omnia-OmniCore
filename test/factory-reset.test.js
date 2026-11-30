// test/factory-reset.test.js
// In short: Factory reset, and the System tab it's on
//
// Factory reset (core/factory-reset.js) erases everything OmniCore keeps
// and starts it again as new. It's a box on Settings' System tab, behind
// the sign-in, and asks for the PIN again.
//
//   - everything in the data, modules and themes folders goes, the
//     folders themselves stay (in Docker they're volumes)
//   - the Wi-Fi: Keep leaves the network the server is on, with its saved
//     password, and forgets every other one; Forget forgets them all, the
//     one it's on last; without Wi-Fi management, nothing is touched
//   - the PIN is asked for, then erasing is answered at once and OmniCore
//     stops (here, a stand-in)
//   - screens showing a dashboard wait for OmniCore to come back, then
//     open the welcome address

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

	for (const folder of [paths.dataDir(), paths.modulesDir(), paths.themesDir()]) {
		assert.ok(fs.existsSync(folder), `${folder} itself stays`);
		assert.deepEqual(fs.readdirSync(folder), [], `${folder} is empty`);
	}
	assert.equal(auth.isSetUp(), false, "no PIN: Getting Started asks for one");
	assert.equal(stopped, 1, "then OmniCore stops, to start again as new");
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
	assert.deepEqual(fs.readdirSync(paths.dataDir()), [], "everything else still erased");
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
	assert.deepEqual(fs.readdirSync(paths.dataDir()), []);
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
	factoryReset.attach(app, { page: (title, body, script) => `<title>${title}</title>${body}<script>${script}</script>` }, {
		...wifi,
		passwords: fakePasswords(),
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

	const erased = await post(factoryReset.PAGE_PATH, { pin: TEST_PIN, wifi: "forget" });
	assert.equal(erased.status, 202);
	assert.equal((await post(factoryReset.PAGE_PATH, { pin: TEST_PIN, wifi: "forget" })).status, 409, "once");
	for (let i = 0; i < 50 && !stops; i++) await new Promise((resolve) => setTimeout(resolve, 20));
	assert.equal(stops, 1);
	assert.deepEqual(wifi.forgotten, ["Cottage", "Office", "Home (even current)"]);
	assert.deepEqual(fs.readdirSync(paths.dataDir()), []);
});

// --- The page and the System tab ---------------------------------------------------------

test("the page: the PIN, then what's erased, the Wi-Fi, and no copy kept", () => {
	const body = factoryReset.PAGE_BODY;
	assert.ok(body.includes('<div class="pin-dial" id="reset-dial"></div>'));
	for (const thing of ["Your PIN and recovery questions", "Every dashboard", "modules and themes", "appearance profiles", "saved keys", "Saved Wi&#8209;Fi passwords"]) {
		assert.ok(body.includes(thing), thing);
	}
	assert.ok(body.includes('data-wifi="keep"') && body.includes('data-wifi="forget"'));
	assert.match(body, /Nothing is kept, and there's no undo\./);
	assert.ok(body.includes('class="glass glass-danger" id="reset-go">Erase OmniCore</button>'));
	assert.ok(!/—/.test(body + factoryReset.PAGE_SCRIPT), "no em dashes");
	new Function(factoryReset.PAGE_SCRIPT);
});

test("boots the admin face", async () => {
	resetState();
	require("../core/admin-face")();
	await waitForPort(3000);
});

test("System tab: the Factory reset box opens its page, behind the sign-in", async () => {
	const cookie = await signIn(3000);
	const home = await (await fetch("http://127.0.0.1:3000/", { headers: { cookie } })).text();
	assert.ok(home.includes('href="/factory-reset" data-tile="factory-reset"'));
	assert.ok(home.includes("Erase everything and start again as new"));

	const page = await (await fetch("http://127.0.0.1:3000/factory-reset", { headers: { cookie } })).text();
	assert.ok(page.includes("<h1>Factory reset</h1>"));
	assert.ok(page.includes("window.OmniPin"), "the dial's script");

	const signedOut = await (await fetch("http://127.0.0.1:3000/factory-reset")).text();
	assert.ok(signedOut.includes("sign-in-dial"), "signed out: the sign-in");

	// An old link to the About tab arrives on System
	const old = await fetch("http://127.0.0.1:3000/updates", { headers: { cookie }, redirect: "manual" });
	assert.equal(old.headers.get("location"), "/#system");
});

test("screens: told about a reset, they wait for OmniCore, then open the welcome address", () => {
	const { CLIENT_SCRIPT } = require("../core/face-events");
	assert.ok(CLIENT_SCRIPT.includes('events.addEventListener("omnicore-reset"'));
	assert.ok(CLIENT_SCRIPT.includes('fetch(welcome, { mode: "no-cors", cache: "no-store" })'));
});
