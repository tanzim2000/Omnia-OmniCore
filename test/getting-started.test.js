// test/getting-started.test.js
// In short: Face:3999's wizards, the admin PIN, and Getting Started
//
// Phase C of 2.0.0: the wizards live on Face:3999, each at its own
// address, and OmniCore has an admin PIN rather than an account.
//
//   - 3999/create-dashboard is Create Dashboard (the face wizard); its old
//     address still arrives there; 3999/ on its own says it's nothing
//   - Settings' sign-in is the PIN dial; there's no username
//   - Getting Started: its datasheet, the one device doing it (and the
//     one before being told it was taken over), its steps
//
// The PIN itself, its recovery questions and Forgot PIN? are tested in
// test/admin-pin.test.js.

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const { resetState, waitForPort, TEST_QUESTIONS } = helpers;
const paths = require("../core/paths");
const auth = require("../core/admin-auth");

async function get(port, address, options) {
	const response = await fetch(`http://127.0.0.1:${port}${address}`, { redirect: "manual", ...(options || {}) });
	return { status: response.status, location: response.headers.get("location"), html: await response.text() };
}

async function post(port, address, body) {
	const response = await fetch(`http://127.0.0.1:${port}${address}`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body || {})
	});
	return { status: response.status, body: await response.json().catch(() => ({})), cookie: response.headers.get("set-cookie") };
}

test("boots the admin face, the welcome face and the wizards", async () => {
	resetState();
	require("../core/admin-face")();
	require("../core/control-face")();
	require("../core/wizard-face")();
	await waitForPort(3000);
	await waitForPort(3999);
	await waitForPort(4000);
});

// --- Face:3999's addresses ----------------------------------------------------

test("3999: Create Dashboard at its own address, the old one arriving there", async () => {
	const wizard = await get(3999, "/create-dashboard");
	assert.equal(wizard.status, 200);
	assert.ok(wizard.html.includes('class="wizard-page"'));

	const old = await get(3999, "/faces/new");
	assert.equal(old.status, 302);
	assert.equal(old.location, "/create-dashboard");
});

test("3999: the port on its own isn't an address, and says so", async () => {
	const nothing = await get(3999, "/");
	assert.equal(nothing.status, 404);
	assert.ok(nothing.html.includes("There's nothing at this address"));
	assert.ok(nothing.html.includes("that's a bug"));
	assert.ok(nothing.html.includes("function faceUrl(port)"), "its button can reach the dashboards");
});

test("3999: nothing in OmniCore sends anyone to the port on its own", () => {
	for (const file of ["admin-face.js", "control-face.js", "wizard-face.js"]) {
		const source = fs.readFileSync(path.join(__dirname, "..", "core", file), "utf-8");
		assert.doesNotMatch(source, /faceUrl\(\$\{WIZARD_PORT\}\)(?! \+ "\/(create-dashboard|getting-started))/, file);
		assert.ok(!source.includes('faceUrl(${WIZARD_PORT}) + "/faces/new"'), file);
	}
});

// --- Settings' sign-in -----------------------------------------------------------------

test("sign-in: the PIN, made once with its questions, with no username", async () => {
	const page = await get(3000, "/");
	assert.ok(page.html.includes("Make the admin PIN"));
	assert.ok(!page.html.includes('id="username"'), "no username");
	assert.ok(!page.html.includes('<input type="password"'), "no password box");

	assert.equal((await post(3000, "/setup", { pin: "12345", questions: TEST_QUESTIONS })).status, 400, "4 digits");
	assert.equal((await post(3000, "/setup", { pin: "1234" })).status, 400, "with its questions");
	const made = await post(3000, "/setup", { pin: "1234", questions: TEST_QUESTIONS });
	assert.equal(made.status, 200);
	assert.match(made.cookie, /^omnicore_session=/);
	assert.equal((await post(3000, "/setup", { pin: "9999", questions: TEST_QUESTIONS })).status, 400, "only once");

	assert.equal((await post(3000, "/login", { pin: "4321" })).status, 401);
	assert.equal((await post(3000, "/login", { password: "1234" })).status, 401, "a password is nothing now");
	assert.equal((await post(3000, "/login", { pin: "1234" })).status, 200);

	const signIn = await get(3000, "/");
	assert.ok(signIn.html.includes('<div class="pin-dial" id="sign-in-dial"></div>'));
	assert.ok(signIn.html.includes("window.OmniPin"), "the dial's script");
	assert.ok(!signIn.html.includes('id="username"'));
});

// --- The datasheet ---------------------------------------------------------------

const gettingStarted = require("../core/getting-started");
const { wifiWords } = require("../core/getting-started-page");
const theme = require("../core/ui-theme");

function sheetFile() {
	return gettingStarted.datasheetPath();
}

function writeSheet(sheet) {
	fs.writeFileSync(sheetFile(), JSON.stringify(sheet));
}

test("datasheet: every step to do on a fresh install, Welcome first and Done last", () => {
	fs.rmSync(path.join(paths.dataDir(), "admin.json"), { force: true });
	fs.rmSync(sheetFile(), { force: true });

	assert.equal(gettingStarted.needed(), true);
	assert.deepEqual(gettingStarted.plan(), ["welcome", "admin-pin", "wifi", "location", "updates", "look", "modules", "first-dashboard", "done"]);
});

test("datasheet: a step is done by its record at its version, or by checking for itself", () => {
	writeSheet({ steps: { welcome: { version: 1 }, wifi: { version: 1 }, location: { version: 0 } } });
	// Welcome seen (the wizard carrying on), Wi-Fi done, Location's record an older version's
	assert.deepEqual(gettingStarted.plan(), ["admin-pin", "location", "updates", "look", "modules", "first-dashboard", "done"]);

	// The admin PIN is checked for real, whatever the record says (and the
	// old password step's record means nothing)
	writeSheet({ steps: { "admin-pin": { version: 1 }, "admin-password": { version: 1 } } });
	assert.ok(gettingStarted.plan().includes("admin-pin"));
	auth.createAdmin("1234", TEST_QUESTIONS);
	assert.ok(!gettingStarted.plan().includes("admin-pin"));

	// Only the step that can be skipped can be
	assert.throws(() => gettingStarted.record("wifi", { skipped: true }), /can't be skipped/);
	assert.throws(() => gettingStarted.record("nonsense"), /no step/);
});

test("datasheet: Done lets the device go and says Welcome again next time", () => {
	writeSheet({ steps: { welcome: { version: 1 } }, holder: { token: "x", seen: Date.now() } });
	for (const id of ["wifi", "location", "updates", "look", "first-dashboard"]) gettingStarted.record(id);
	assert.equal(gettingStarted.needed(), true, "Modules is still to do");
	gettingStarted.record("modules", { skipped: true });
	assert.equal(gettingStarted.readDatasheet().steps.modules.skipped, true, "skipping counts as done");
	assert.equal(gettingStarted.needed(), false, "Welcome and Done alone are never a reason to run");
	gettingStarted.record("done");

	const sheet = gettingStarted.readDatasheet();
	assert.equal(sheet.holder, null);
	assert.equal(sheet.steps.welcome, undefined);
	assert.equal(sheet.steps.done.version, 1);
	assert.deepEqual(gettingStarted.plan(), []);
});

// --- One device at a time ----------------------------------------------------------

function cookieOf(response) {
	return (response.headers.get("set-cookie") || "").split(",").map((one) => one.split(";")[0].trim()).filter(Boolean).join("; ");
}

async function page(port, address, cookie) {
	const response = await fetch(`http://127.0.0.1:${port}${address}`, { headers: { accept: "text/html", cookie: cookie || "" }, redirect: "manual" });
	return { status: response.status, html: await response.text() };
}

async function claim(port, pin, cookie) {
	return fetch(`http://127.0.0.1:${port}/getting-started/claim`, {
		method: "POST",
		headers: { "Content-Type": "application/json", cookie: cookie || "" },
		body: JSON.stringify({ pin })
	});
}

async function alive(cookie) {
	return fetch("http://127.0.0.1:3999/getting-started/alive", { method: "POST", headers: { cookie: cookie || "" } });
}

let holder = "";

test("gate: on a fresh install, every page asks to connect, and nothing else gets through", async () => {
	process.env.OMNICORE_GETTING_STARTED = "on";
	fs.rmSync(path.join(paths.dataDir(), "admin.json"), { force: true });
	fs.rmSync(sheetFile(), { force: true });

	for (const port of [3000, 3999, 4000]) {
		const { status, html } = await page(port, "/");
		assert.equal(status, 423, `port ${port}`);
		assert.ok(html.includes("Please connect to your OmniCore with a browser to get started."));
		assert.ok(html.includes('class="form-stack centred connect-stack"'), "wide enough for it on one line");
		assert.ok(!html.includes("via OmniSync"), "no hotspot yet, so not OmniSync this way");
		assert.ok(html.includes('id="connect-address"') && html.includes('id="connect-qr"'), "room for the address and OmniSync's code");
		assert.ok(html.includes(">Okay</button>"));
		assert.ok(!html.includes('class="pin-dial"'), "no PIN to ask for yet");
		assert.ok(html.includes("prefers-color-scheme: light"), "following the device's own setting");
	}

	const api = await fetch("http://127.0.0.1:3000/faces", { headers: { accept: "application/json" } });
	assert.equal(api.status, 423);
	assert.equal((await fetch("http://127.0.0.1:3000/ui-font.woff2")).status, 404, "what a page draws with stays open");
});

// 2.0.0's upgrade bug: an upgrade from 1.x starts Getting Started for the
// new steps, the gate turned Docker's health check away, the new version
// was called unhealthy and the update put the old one back. Every time.
test("gate: Docker's health check is answered while the setup is going on", async () => {
	process.env.OMNICORE_GETTING_STARTED = "on";
	fs.rmSync(path.join(paths.dataDir(), "admin.json"), { force: true });
	fs.rmSync(sheetFile(), { force: true });

	// Asked the way the Dockerfile's HEALTHCHECK asks: no cookie, no browser
	const health = await fetch("http://127.0.0.1:4000/health");
	assert.equal(health.status, 200, "an update rolls back without this");
	assert.equal((await health.json()).status, "ok");

	// Only that address: nothing else gets through by starting the same way
	assert.equal((await fetch("http://127.0.0.1:4000/healthz")).status, 423);
	assert.equal((await fetch("http://127.0.0.1:4000/health/more")).status, 423);
});

// 2.0.1's upgrade worked, but what 1.x had open then waited forever: its
// Updates page asks /version to see the new version come up, and its
// dashboards reload when /events reconnects. The gate refused both, so
// the wall display stayed on 1.x's page with nothing saying OmniCore 2
// wanted setting up.
test("gate: what 1.x's open pages wait on after an upgrade gets through", async () => {
	process.env.OMNICORE_GETTING_STARTED = "on";
	fs.rmSync(path.join(paths.dataDir(), "admin.json"), { force: true });
	fs.rmSync(sheetFile(), { force: true });

	// Settings' update page, asked as 1.x's page asks: signed out by the
	// restart, no cookie
	const version = await fetch("http://127.0.0.1:3000/version");
	assert.equal(version.status, 200, "1.x's Updates page would wait five minutes and give up");
	const said = await version.json();
	assert.ok("version" in said && "bootId" in said && "health" in said);

	// A dashboard's live updates. The test starts no dashboard, so the
	// gate is asked directly, as a dashboard's port runs it: what matters
	// is that it hands the request on to the face rather than answering
	const { gate } = require("../core/getting-started");
	const asks = (address) => {
		let handedOn = false;
		let refusedWith = null;
		const res = {
			status(code) { refusedWith = code; return res; },
			json() { return res; },
			send() { return res; },
			setHeader() {}
		};
		gate({ path: address, method: "GET", headers: { accept: "text/event-stream" }, socket: { localPort: 4001 } }, res, () => { handedOn = true; });
		return { handedOn, refusedWith };
	};

	assert.deepEqual(asks("/events"), { handedOn: true, refusedWith: null }, "a browser never reconnects after a refusal");

	// Only those addresses
	assert.equal(asks("/events-more").refusedWith, 423);
	assert.equal(asks("/eventsource").refusedWith, 423);
	assert.equal((await fetch("http://127.0.0.1:3000/versions")).status, 423);
	assert.equal((await fetch("http://127.0.0.1:3000/version/old")).status, 423);
});

test("setup screen: the server's address, and a code only OmniSync reads", async () => {
	const omnisync = require("../core/omnisync");
	const serverAddress = require("../core/server-address");
	const setupPairing = require("../core/setup-pairing");
	process.env.OMNICORE_ADDRESS = "http://192.168.1.50:4000/";
	serverAddress.forget();
	setupPairing.forget();
	try {
		const code = await fetch("http://127.0.0.1:4000/omnicore-pair/code?host=localhost");
		assert.equal(code.status, 200);
		assert.equal(code.headers.get("cache-control"), "no-store");
		const answer = await code.json();
		assert.equal(answer.state, "free");
		assert.equal(answer.address, "192.168.1.50", "from the compose file, made plain");
		assert.equal(answer.offline, false);
		assert.ok(answer.qr.startsWith("<svg"));

		// Inside: where the server is, and a one-time code, sealed for
		// OmniSync (an ordinary camera finds nothing but the prefix)
		const now = setupPairing.pairing();
		const text = omnisync.setupQrText(now, "192.168.1.50", 4000);
		assert.ok(text.startsWith("OMNISYNC:1:"));
		assert.ok(!text.includes(now.code) && !text.includes("192.168"));
		const inside = omnisync.readQr(text);
		assert.deepEqual(inside, { v: 1, kind: "setup", host: "192.168.1.50", port: 4000, session: now.session, code: now.code });
		assert.equal(omnisync.readQr(omnisync.qrText(omnisync.createSession())).kind, "wifi", "the hotspot's code says which it is");

		// A wrong code doesn't start anything
		const wrong = await post(4000, "/omnicore-pair/claim", { session: now.session, code: "nope" });
		assert.equal(wrong.status, 403);
		assert.equal(gettingStarted.holderState({ headers: {} }), "free");

		// The right one does what Okay does, once
		const paired = await post(4000, "/omnicore-pair/claim", { session: now.session, code: now.code });
		assert.equal(paired.status, 200);
		assert.equal(paired.body.ok, true);
		assert.match(paired.body.token, /^[0-9a-f]{64}$/);
		assert.equal(paired.body.wizard, "http://127.0.0.1:3999/getting-started");
		assert.match(paired.cookie, /^omnicore_setup=[0-9a-f]{64};/);
		assert.equal(gettingStarted.holderState({ headers: {} }), "taken", "the phone is doing the setup now");
		const again = await post(4000, "/omnicore-pair/claim", { session: now.session, code: now.code });
		assert.equal(again.status, 403, "used: the screen has a new one");
		assert.notEqual(setupPairing.pairing().code, now.code);

		// The screen, asking again, hears somebody started it
		const after = await (await fetch("http://127.0.0.1:4000/omnicore-pair/code")).json();
		assert.equal(after.state, "taken");
	} finally {
		delete process.env.OMNICORE_ADDRESS;
		serverAddress.forget();
	}
});

test("setup screen: no address it can name, no code; no network at all, it says so", async () => {
	const serverAddress = require("../core/server-address");
	const setupPairing = require("../core/setup-pairing");
	const networkPage = { ability: () => ({ canChange: false }) };

	assert.deepEqual(await serverAddress.find({ fresh: true, given: null, networkPage, inContainer: true }), { address: null, offline: false }, "in Docker, it can't tell");
	assert.deepEqual(await serverAddress.find({ fresh: true, given: null, networkPage, inContainer: false, ownAddresses: () => [] }), { address: null, offline: true });
	assert.deepEqual(await serverAddress.find({ fresh: true, given: null, networkPage, inContainer: false, ownAddresses: () => ["10.0.0.7"] }), { address: "10.0.0.7", offline: false });

	// The page's own host, when another device could use it
	assert.equal(setupPairing.usableHost("omnia.local"), "omnia.local");
	assert.equal(setupPairing.usableHost("192.168.1.50"), "192.168.1.50");
	assert.equal(setupPairing.usableHost("localhost"), null);
	assert.equal(setupPairing.usableHost("127.0.0.1"), null);
	assert.equal(setupPairing.usableHost("<script>"), null);

	const { connectPage } = gettingStarted;
	const html = connectPage("free");
	assert.ok(html.includes("This server isn\'t on a network yet. Connect it to Wi\u2011Fi or a cable, and this screen updates by itself."));
	assert.ok(html.includes("setInterval(where, 5000)"), "and changes by itself");
	assert.ok(!connectPage("taken").includes('id="connect-qr"'), "only while nobody is setting it up");
	serverAddress.forget();
});

test("gate: Okay makes this browser the one, and other screens are told", async () => {
	const okay = await claim(4000);
	assert.equal(okay.status, 200);
	holder = cookieOf(okay);
	assert.match(holder, /^omnicore_setup=[0-9a-f]{64}$/);
	assert.match(okay.headers.get("set-cookie"), /HttpOnly; SameSite=Lax; Path=\//);

	// The holder: from any page, back to the wizard; the wizard itself
	const elsewhere = await page(3000, "/", holder);
	assert.ok(elsewhere.html.includes('location.replace(faceUrl(3999) + "/getting-started")'));
	const wizard = await page(3999, "/getting-started", holder);
	assert.equal(wizard.status, 200);
	assert.ok(wizard.html.includes('<body class="getting-started">'));
	assert.ok(wizard.html.includes('data-step="welcome"') && wizard.html.includes('data-step="admin-pin"'));
	assert.ok(wizard.html.includes('<div class="pin-dial" id="gs-pin"></div>'), "the PIN on the dial");
	assert.ok(wizard.html.includes('id="gs-questions"'), "then the recovery questions");
	assert.match(wizard.html, /rows: 2,\s*labels: \["PIN", "Again"\]/, "two rows of lights: the PIN, then the same again");
	assert.equal((await alive(holder)).status, 200, "the wizard's check: still the one");
	assert.ok(!wizard.html.includes("<div class=\"omni-backdrop\""), "nothing behind it");

	// Anyone else
	const other = await page(4000, "/");
	assert.ok(other.html.includes("OmniCore is being set up on another device."));
	assert.ok(other.html.includes(">Use this screen instead</button>"));
	const wizardForOther = await page(3999, "/getting-started");
	assert.equal(wizardForOther.status, 423);
});

test("gate: once the PIN exists, taking over asks for it, and the first device is told", async () => {
	const made = await fetch("http://127.0.0.1:3999/getting-started/pin", {
		method: "POST",
		headers: { "Content-Type": "application/json", cookie: holder },
		body: JSON.stringify({ pin: "1234", questions: TEST_QUESTIONS })
	});
	assert.equal(made.status, 200);
	assert.match(made.headers.get("set-cookie"), /omnicore_session=/, "and the device making it is signed in");

	const other = await page(4000, "/");
	assert.ok(other.html.includes('<div class="pin-dial" id="connect-dial"></div>'), "the PIN dial");
	assert.match(other.html, /forgot: true/, "with Forgot PIN?");
	assert.equal((await claim(4000, "4321")).status, 403);

	const taken = await claim(4000, "1234");
	assert.equal(taken.status, 200);
	assert.match(taken.headers.get("set-cookie"), /omnicore_session=/, "with the PIN, signed in to Settings too (the Marketplace in the wizard is Settings')");
	const before = holder;
	holder = cookieOf(taken);

	// The first device's wizard asks every few seconds whether it still
	// is the one: now it isn't, and it comes back as the screen saying so
	const { ALIVE_MS } = require("../core/getting-started-page");
	assert.ok(ALIVE_MS <= 5000, "within a few seconds");
	assert.equal((await alive(before)).status, 423);
	const told = await page(3999, "/getting-started", before);
	assert.equal(told.status, 423);
	assert.ok(told.html.includes("Another device took over setting up OmniCore."));
	assert.ok(told.html.includes(">Use this screen instead</button>"));
	// Somebody who never was doing it is told the usual
	assert.ok((await page(4000, "/")).html.includes("OmniCore is being set up on another device."));

	assert.equal((await page(3999, "/getting-started", holder)).status, 200);
	assert.equal((await alive(holder)).status, 200);

	// And back again: the first device takes it over in turn
	const back = await claim(4000, "1234", before);
	const second = holder;
	holder = cookieOf(back);
	assert.equal((await alive(second)).status, 423, "the second is told now");
	assert.equal((await alive(holder)).status, 200);
});

test("gate: a device that goes quiet lets go", () => {
	const sheet = gettingStarted.readDatasheet();
	sheet.holder.seen = Date.now() - gettingStarted.IDLE_MS - 1000;
	writeSheet(sheet);
	assert.equal(gettingStarted.holderState({ headers: { cookie: holder } }), "free");
	sheet.holder.seen = Date.now();
	writeSheet(sheet);
	assert.equal(gettingStarted.holderState({ headers: { cookie: holder } }), "holder");
});

test("gate: the device doing the setup can open Settings' Marketplace, and nothing else of Settings", () => {
	const through = (port, address, cookie) => {
		let passed = false;
		let sent = "";
		const req = { path: address, method: "GET", headers: { accept: "text/html", cookie: cookie || "" }, socket: { localPort: port } };
		const res = { status() { return res; }, send(html) { sent = html; }, json() {}, setHeader() {} };
		gettingStarted.gate(req, res, () => { passed = true; });
		return passed ? "through" : sent;
	};
	assert.equal(through(3000, "/marketplace", holder), "through");
	assert.equal(through(3000, "/marketplace/themes/windows8", holder), "through");
	assert.match(through(3000, "/", holder), /getting-started/, "Settings itself: back to the wizard");
	assert.match(through(3000, "/marketplacey", holder), /getting-started/);
	assert.match(through(4000, "/marketplace", holder), /getting-started/, "only on Settings' port");
	assert.match(through(3000, "/marketplace"), /being set up on another device/, "nobody else");
});

// --- The steps --------------------------------------------------------------------------

async function step(body) {
	const response = await fetch("http://127.0.0.1:3999/getting-started/step", {
		method: "POST",
		headers: { "Content-Type": "application/json", cookie: holder },
		body: JSON.stringify(body)
	});
	return response.status;
}

test("steps: recorded one at a time, and the wizard carries on from there", async () => {
	assert.equal(await step({ id: "welcome" }), 200);
	assert.equal(await step({ id: "wifi", skipped: true }), 400, "not the one that can be skipped");
	assert.equal(await step({ id: "wifi" }), 200);

	const location = await fetch("http://127.0.0.1:3999/getting-started/location", {
		method: "POST",
		headers: { "Content-Type": "application/json", cookie: holder },
		body: JSON.stringify({ locationEnabled: true, locationMode: "manual", locationLabel: "Regina", latitude: "50.45", longitude: "-104.61" })
	});
	assert.equal(location.status, 200);
	const { readSettings } = require("../core/settings-store");
	assert.equal(readSettings().latitude, 50.45);
	assert.equal(await step({ id: "location" }), 200);

	// A reload: on at Updates, without Welcome
	const wizard = await page(3999, "/getting-started", holder);
	assert.ok(!wizard.html.includes('data-step="welcome"'));
	assert.ok(!wizard.html.includes('data-step="location"'));
	assert.match(wizard.html, /var PLAN = \["updates","look","modules","first-dashboard","done"\]/);

	// A development build's Updates step says hello instead, with Okay
	assert.ok(wizard.html.includes("<h1>Are you a developer?</h1>"));
	assert.ok(wizard.html.includes("Or is it the OG, 1303!"));
	assert.ok(wizard.html.includes('<button type="button" class="glass" data-next>Okay</button>'));
	assert.ok(!wizard.html.includes('id="gs-updates-line"'), "nothing to check");
	const { SHEETS } = require("../core/getting-started-page");
	assert.ok(SHEETS.updates.toString().includes("isDevBuild"));

	// A page reloaded halfway through a step carries on at that page
	assert.ok(wizard.html.includes('if ("#" + each.page === location.hash && each.step === PAGES[0].step) at = i;'));
	assert.ok(wizard.html.includes("omniGo(location.pathname + location.search)"), "into the look's own page from the top, not the page it's on");
});

test("steps: Updates, then Done opens OmniCore again", async () => {
	const checked = await fetch("http://127.0.0.1:3999/getting-started/updates/check", { method: "POST", headers: { cookie: holder } });
	assert.equal(checked.status, 200);
	assert.match((await checked.json()).line, /development build/);

	assert.equal(await step({ id: "updates" }), 200);

	// Your look: the Appearance tab itself, its routes under
	// /getting-started, for this device only
	const look = await page(3999, "/getting-started", holder);
	// Three pages, one box each: Background, Frosted glass, Typography
	const pages = ["look", "look-glass", "look-type"].map((id) => look.html.indexOf(`<section class="gs-sheet gs-stack" data-step="${id}"`));
	assert.ok(pages.every((at, i) => at !== -1 && (i === 0 || at > pages[i - 1])), "in that order");
	const between = (from, to) => look.html.slice(pages[from], to === undefined ? look.html.indexOf("</main>") : pages[to]);
	assert.ok(between(0, 1).includes('id="background"') && !between(0, 1).includes('id="glass"'), "the Background, without the glass");
	// The switches apart, each in a box like the Appearance tab's: the
	// Back button's under Background (its preview shows the corner),
	// Depth's under Frosted glass (the glass is what it moves)
	const switchBox = '<div class="segment page-switches">';
	assert.ok(between(0, 1).indexOf('id="background"') < between(0, 1).indexOf(switchBox), "a switches box under Background");
	assert.ok(between(0, 1).includes('id="corner-tabs"') && !between(0, 1).includes('id="depth-tabs"'), "with the Back button alone");
	assert.ok(between(1, 2).indexOf('id="glass"') < between(1, 2).indexOf(switchBox), "a switches box under Frosted glass");
	assert.ok(between(1, 2).includes('id="depth-tabs"') && !between(1, 2).includes('id="corner-tabs"'), "with Depth alone");
	assert.ok(!look.html.includes('id="page-switches"'), "not the Appearance tab's box with both");
	assert.ok(between(1, 2).includes('id="glass"') && between(1, 2).includes('id="glass-warning"'), "the Frosted glass, with its warning");
	assert.ok(!between(1, 2).includes("Everything on this tab is saved"), "Next saves: no saving box");
	assert.ok(between(2).includes('id="size"'), "the Typography");
	assert.equal((look.html.match(/<div class="home-bento gs-one">/g) || []).length, 3);
	assert.ok(look.html.includes('var SUBPAGES = { look: ["look","look-glass","look-type"], '), "recorded once, after the last");

	// Back, from a step's second page on, never into a step already done
	const sheetOf = (id) => look.html.slice(look.html.indexOf(`data-step="${id}"`), look.html.indexOf("</section>", look.html.indexOf(`data-step="${id}"`)));
	assert.ok(!sheetOf("look").includes("data-back"), "not on the first page");
	for (const id of ["look-glass", "look-type", "dash-theme", "dash-widgets", "dash-review"]) {
		assert.ok(sheetOf(id).includes('<button type="button" class="glass" data-back>Back</button>'), `Back on ${id}`);
	}
	assert.ok(!sheetOf("first-dashboard").includes("data-back"));
	assert.ok(look.html.includes("if (moving || at === 0 || PAGES[at - 1].step !== PAGES[at].step) return;"), "only within the step");
	assert.ok(look.html.includes('var leaving = backwards ? "leaving-back" : "leaving";'), "the slide the other way");
	assert.ok(look.html.includes('id="glass"') && look.html.includes('id="background"') && look.html.includes('id="size"'));
	assert.ok(look.html.includes('const BASE = "/getting-started";'));
	assert.ok(look.html.includes('id="background-modal"') && look.html.includes('id="font-modal"'), "its pop-ups");
	assert.ok(!look.html.includes('id="open-profiles"'), "no profile strip: this is the first");
	assert.ok(look.html.includes("window.omniAppearanceSave"), "Next saves what Save would");

	// Resources: no Next, Go to Marketplace and Skip (and, on this
	// development build, Import from a folder first)
	const resources = look.html.slice(look.html.indexOf('data-step="modules"'), look.html.indexOf('data-step="first-dashboard"'));
	assert.ok(!resources.includes("data-next"), "no Next");
	assert.ok(resources.includes(">Go to Marketplace</button>") && resources.includes(">Skip</button>"));
	assert.ok(resources.includes(">Import from a folder</button>"), "a development build can link a folder in");
	const { modulesSheet } = require("../core/getting-started-page");
	const release = modulesSheet(false);
	assert.ok(release.includes("OmniCore is an empty shell without resources so let's get you some!"));
	assert.ok(!release.includes("Import from a folder") && !release.includes("data-next"));
	assert.ok(modulesSheet(true).includes('id="gs-import-folder"'));

	// The Marketplace opens inside the wizard, with the way back
	assert.ok(look.html.includes('<iframe class="gs-market-frame" id="gs-market-frame" title="Marketplace"></iframe>'));
	assert.ok(look.html.includes('/marketplace?in=getting-started'));
	assert.ok(look.html.includes('event.data.omnicore !== "market-back"'), "the Marketplace's own Back button closes it");
	assert.ok(!look.html.includes("gs-market-bar"), "no bar of its own");

	// The first dashboard: its pages, recorded once, after the last (the
	// review). The page for each widget, and the theme's settings, are
	// made as it goes, from Create Dashboard's own form
	const dash = ["first-dashboard", "dash-theme", "dash-widgets", "dash-review"].map((id) => look.html.indexOf(`data-step="${id}"`));
	assert.ok(dash.every((at, i) => at !== -1 && (i === 0 || at > dash[i - 1])), "in that order");
	assert.ok(look.html.includes('"first-dashboard": ["first-dashboard","dash-theme","dash-widgets","dash-review"]'));
	assert.ok(look.html.includes("function widgetForm(context)"), "Create Dashboard's form, the same code");
	assert.ok(look.html.includes("function setUpAskFirst"), "with its choices that ask first");
	assert.ok(look.html.includes('"dash-widget-" + index') && look.html.includes('"dash-theme-settings"'), "a page per widget, then the theme's");
	assert.ok(look.html.includes("<h1>Review your dashboard</h1>") && look.html.includes(">Create dashboard</button>"), "a review, which makes it");
	// Landscape: the review is two boxes side by side, its buttons under
	// them, outside the boxes; a theme's settings are two columns
	const reviewSheet = look.html.slice(look.html.indexOf('data-step="dash-review"'), look.html.indexOf("</section>", look.html.indexOf('data-step="dash-review"')));
	assert.ok(look.html.includes('<section class="gs-sheet gs-stack gs-full" data-step="dash-review" hidden>'));
	assert.ok(reviewSheet.indexOf('<div class="wizard-split">') < reviewSheet.indexOf('class="buttons to-end"'));
	assert.match(reviewSheet, /<\/div>\s*<\/div>\s*<div class="buttons to-end">/, "the buttons after both boxes, not in one");
	assert.ok(look.html.includes(`'<div class="form-columns">' + form.themeHtml(themeConfig)`), "the theme's settings in columns");
	const css = require("../core/ui-theme").uiStyles();
	assert.ok(/@media \(orientation: landscape\) \{\s*\.form-columns \{ column-count: 2;/.test(css), "two columns on a landscape screen");
	assert.ok(!look.html.includes("Each widget's settings are in Settings, Manage Faces."), "set up here now");
	assert.ok(look.html.includes("<h1>Name your first dashboard</h1>") && look.html.includes(">Skip creating dashboard</button>"));
	assert.ok(look.html.includes('title: "Skip creating a dashboard?"'), "asked first");
	assert.ok(look.html.includes("<h1>Pick a theme</h1>") && look.html.includes(">Get themes from the Marketplace</button>"));
	assert.ok(look.html.includes("<h1>Add widgets to your dashboard</h1>"));
	assert.ok(look.html.includes('<section class="gs-sheet gs-stack gs-full" data-step="dash-widgets" hidden>'), "the whole screen");
	assert.ok(look.html.includes('<div class="wizard-split">') && look.html.includes("<h2>On your dashboard</h2>"), "Create Dashboard's two boxes");
	assert.ok(look.html.includes("A module is something you install"), "modules and widgets, told apart");

	const colour = await fetch("http://127.0.0.1:3999/getting-started/background/colour", {
		method: "POST",
		headers: { "Content-Type": "application/json", cookie: holder },
		body: JSON.stringify({ color: "#3d5a99" })
	});
	assert.equal(colour.status, 200);
	const { readSettings } = require("../core/settings-store");
	assert.equal(readSettings().backgroundColor, "#3d5a99");
	const stranger = await fetch("http://127.0.0.1:3999/getting-started/background/colour", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ color: "#ff0000" })
	});
	assert.equal(stranger.status, 423, "nobody else");
	assert.equal(await step({ id: "look" }), 200);

	// Resources can be skipped
	assert.equal(await step({ id: "modules", skipped: true }), 200);

	// A folder linked in only on a development build, and only a real one
	const link = await fetch("http://127.0.0.1:3999/getting-started/modules/link", {
		method: "POST",
		headers: { "Content-Type": "application/json", cookie: holder },
		body: JSON.stringify({ folder: "relative/path" })
	});
	assert.equal(link.status, 400);
	assert.match((await link.json()).error, /whole path/);

	// First dashboard: what it can be made of, and making it. Nothing is
	// installed on a first run: no themes, no modules
	const parts = await (await fetch("http://127.0.0.1:3999/getting-started/dashboard", { headers: { cookie: holder } })).json();
	assert.equal(typeof parts.existing, "number");
	assert.ok(Array.isArray(parts.themes) && Array.isArray(parts.modules));
	const badTheme = await fetch("http://127.0.0.1:3999/getting-started/dashboard", {
		method: "POST",
		headers: { "Content-Type": "application/json", cookie: holder },
		body: JSON.stringify({ name: "Hallway", theme: "no-such-theme", modules: [] })
	});
	assert.equal(badTheme.status, 400);

	// Made with each widget as it was set up on its own page: a module with
	// settings and a theme, written here for the test
	{
		const helpers = require("./helpers");
		const fsx = require("fs");
		const pathx = require("path");
		const moduleDir = pathx.join(helpers.modulesDir, "gs-clock");
		fsx.mkdirSync(moduleDir, { recursive: true });
		fsx.writeFileSync(pathx.join(moduleDir, "module.json"), JSON.stringify({ name: "Clock" }));
		fsx.writeFileSync(pathx.join(moduleDir, "settings.json"), JSON.stringify({ settings: [{ key: "zone", label: "Time zone", type: "text", default: "UTC" }] }));
		fsx.writeFileSync(pathx.join(moduleDir, "index.js"), "module.exports = async () => ({ title: 'Clock', content: [] });\n");
		const themeDir = pathx.join(helpers.themesDir, "gs-plain");
		fsx.mkdirSync(themeDir, { recursive: true });
		fsx.writeFileSync(pathx.join(themeDir, "theme.json"), JSON.stringify({ name: "Plain" }));
		fsx.writeFileSync(pathx.join(themeDir, "index.html"), "<!DOCTYPE html><html><head><title>t</title></head><body></body></html>");

		const offered = await (await fetch("http://127.0.0.1:3999/getting-started/dashboard", { headers: { cookie: holder } })).json();
		const clock = offered.modules.find((each) => each.id === "gs-clock");
		assert.ok(clock && Array.isArray(clock.schema) && clock.defaults.zone === "UTC", "each module with its settings, for its page");
		assert.ok(offered.themes.some((each) => each.id === "gs-plain" && Array.isArray(each.schema)), "each theme with its own");

		const faceStore = require("../core/face-store");
		const made = await fetch("http://127.0.0.1:3999/getting-started/dashboard", {
			method: "POST",
			headers: { "Content-Type": "application/json", cookie: holder },
			body: JSON.stringify({
				name: "Kitchen",
				theme: "gs-plain",
				instances: [
					{ module: "gs-clock", label: "Home time", config: { zone: "America/Regina" }, themeConfig: {} },
					{ module: "not-installed", label: "x", config: {} }
				],
				themeConfig: {}
			})
		});
		assert.equal(made.status, 200);
		const kitchen = faceStore.readFaces().find((each) => each.name === "Kitchen");
		assert.ok(kitchen, "made");
		assert.equal(kitchen.instances.length, 1, "only what's installed");
		assert.equal(kitchen.instances[0].label, "Home time", "its label as typed");
		assert.equal(kitchen.instances[0].config.zone, "America/Regina", "its settings as set, not the defaults");
		faceStore.deleteFace ? faceStore.deleteFace(kitchen.id) : null;
	}

	if (parts.themes.length) {
		const faceStore = require("../core/face-store");
		const before = faceStore.readFaces().length;
		const made = await fetch("http://127.0.0.1:3999/getting-started/dashboard", {
			method: "POST",
			headers: { "Content-Type": "application/json", cookie: holder },
			body: JSON.stringify({ name: "Hallway", theme: parts.themes[0].id, modules: parts.modules.map((each) => each.id).concat("not-installed") })
		});
		assert.equal(made.status, 200);
		const faces = faceStore.readFaces();
		assert.equal(faces.length, before + 1);
		assert.equal(faces[faces.length - 1].name, "Hallway");
		assert.ok(!faces[faces.length - 1].instances.some((each) => each.module === "not-installed"), "only what's installed");
	}
	assert.equal(await step({ id: "first-dashboard" }), 200);

	assert.equal(await step({ id: "done" }), 200);
	assert.equal(gettingStarted.needed(), false);

	const open = await page(4000, "/");
	assert.equal(open.status, 200, "every page open again");
	const after = await page(3999, "/getting-started");
	assert.ok(after.html.includes("OmniCore is set up. Taking you to Settings"));
	assert.equal(await step({ id: "wifi" }), 409, "and the wizard's routes refuse");
	process.env.OMNICORE_GETTING_STARTED = "off";
});

// --- Pieces -----------------------------------------------------------------------------

test("pieces: from the Look step on, the page is in the profile's own look", () => {
	const { ownLook } = require("../core/getting-started-page");
	assert.equal(ownLook(["look", "modules", "done"]), true);
	assert.equal(ownLook(["first-dashboard", "done"]), true);
	assert.equal(ownLook(["updates", "look", "done"]), false, "the device's own until then");
	assert.equal(ownLook(["welcome", "admin-pin", "done"]), false);
});

test("pieces: the Wi-Fi step's words", () => {
	assert.equal(wifiWords({ available: true, card: { connected: true, ssid: "Home", bars: 4 } }).line, "Connected to Home, with a strong signal.");
	assert.equal(wifiWords({ available: true, card: { connected: true, ssid: "Home", bars: 1 } }).line, "Connected to Home, with a weak signal.");
	assert.equal(wifiWords({ available: true, cable: true, card: null }).line, "Connected by cable.");
	assert.match(wifiWords({ available: false, message: "No Wi-Fi tools." }).note, /^No Wi-Fi tools\. Its network is looked after/);
	assert.equal(wifiWords(null).line, "OmniCore is online.");
});

test("pieces: the device's own dark or light, with nothing behind the page", () => {
	const css = theme.uiStyles({ device: true });
	assert.ok(css.includes("@media (prefers-color-scheme: light)"));
	assert.ok(css.includes(theme.DEFAULT_LIGHT));
	assert.ok(!theme.uiStyles().includes("@media (prefers-color-scheme: light) {\n\t\t:root"), "only for these pages");
	const start = require("../core/page-motion").pageStart({ plain: true });
	assert.ok(!start.includes("<div class=\"omni-backdrop\""));
});

// --- How it looks ------------------------------------------------------------------

test("looks: Welcome to Omnia as written and large, sheets pushed together, the PIN's words beside Next", () => {
	const theme = require("../core/ui-theme");
	const css = theme.uiStyles({ device: true });
	// The welcome isn't lowercased like a page's title, and is larger
	assert.match(css, /h1:not\([^)]*\.gs-welcome \*\)/);
	assert.match(css, /\.gs-welcome h1 \{ margin: 0; font-size: 3\.6em;/);
	// Both sheets the same distance at the same pace, so the new one
	// pushes the old
	const arrive = css.match(/\.gs-sheet\.arriving \{ animation: gs-arrive ([^;]+);/)[1];
	const leave = css.match(/\.gs-sheet\.leaving \{ animation: gs-leave ([^;]+);/)[1];
	assert.equal(arrive.replace(" both", ""), leave.replace(" both", ""));
	assert.ok(css.includes("@keyframes gs-arrive { from { transform: translateX(100vw); } to { transform: none; } }"));
	assert.ok(css.includes("@keyframes gs-leave { from { transform: none; } to { transform: translateX(-100vw); } }"));
	assert.ok(css.includes(".gs-sheet { grid-area: 1 / 1; align-self: center;"), "each in the middle: no jump");
	// What a step says: bottom left, level with its buttons
	assert.ok(css.includes(".gs-sheet .buttons.to-end > .status:first-child { margin-right: auto; align-self: center; }"));
	// The dial can say it elsewhere, and the PIN step has it do so
	assert.ok(theme.PIN_SCRIPT.includes("var status = options.status || element(\"p\", \"status\");"));
	const { SHEETS } = require("../core/getting-started-page");
	assert.ok(SHEETS["admin-pin"]().includes('<span class="status" id="gs-pin-status" aria-live="polite"></span>'));
	// The questions: a row each on a landscape screen
	assert.ok(css.includes("@media (orientation: landscape) {\n\t\t.recovery-questions.recovery-grid { gap: 0.8em; }"));
});
