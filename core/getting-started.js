// core/getting-started.js
// Getting Started: which of its steps are still to do, and the one device
// that gets to do them.
//
// Getting Started is the first-time wizard (3999/getting-started; its
// pages are in getting-started-page.js). It runs on a new install, and
// once after an upgrade that brings steps the install hasn't been
// through. This file is the part every port shares:
//
// --- The datasheet ------------------------------------------------------------
//
// data/getting-started.json says which steps were done, each by its id,
// with the version of the step that was done:
//
//   { "steps": { "location": { "version": 1, "at": "2026-…" }, … },
//     "holder": { "token": "<sha256 of the cookie>", "seen": 1764… } }
//
// Every time a page is asked for, OmniCore checks it: a step with no
// record, or with an older version's, is still to do. So a later version
// that reworks a step (version 2) shows it once more to everyone, filled
// in with what's already set, to confirm or change. Nothing is ever wiped.
// A step about something OmniCore can check for itself (the admin
// PIN exists) is checked for real, rather than trusted to the record.
// Having an .ocap doesn't count as having done the appearance step: only
// its record does.
//
// --- One device at a time ---------------------------------------------------
//
// While there's a step to do, every page on every port shows only the
// screen before Getting Started: "Please connect to your OmniCore with a
// browser or via OmniSync to get started", and Okay. Okay makes that
// browser the one doing the setup (a token in a cookie, its fingerprint
// in the datasheet, so it survives a restart for an update), and every
// other screen shows "OmniCore is being set up on another device" with
// Use this screen instead. Once the admin PIN exists, both ask for it,
// on the PIN dial. The browser that was doing the setup notices within a
// few seconds (the wizard asks every few seconds whether it still is) and
// shows "Another device took over setting up OmniCore", with the same
// Use this screen instead. If the browser doing the setup goes quiet for
// IDLE_MS (closed, asleep, its battery gone), the setup is let go, so it
// can never lock OmniCore for good; nothing is lost, the datasheet says
// where it was.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const paths = require("./paths");
const auth = require("./admin-auth");
const pinRecovery = require("./pin-recovery");
const setupPairing = require("./setup-pairing");
const resetNote = require("./reset-note");

// The steps, in order. `version` goes up when a step is reworked enough
// that everyone should see it again. `check`, for a step about something
// OmniCore can look at for itself: done when it says so, whatever the
// record. `frame`: Welcome and Done, shown whenever the wizard runs, but
// never a reason on their own to run it. `skippable`: the one step that
// can be skipped (Resources' Skip, Skip creating dashboard), where
// skipping counts as done.
//
// Steps join this list as they're built. (The terms join it once they're
// written, after Updates: adding a step is all it takes for every install
// to be shown it once.)
//
// "admin-pin" took the place of 2.0.0's first "admin-password" step: the
// PIN and the recovery questions, made together. An install that had a
// password loses it (admin-auth.js), so it's asked for a PIN here too.
const STEPS = [
	{ id: "welcome", version: 1, frame: true },
	{ id: "admin-pin", version: 1, check: () => auth.isSetUp() },
	{ id: "wifi", version: 1 },
	{ id: "location", version: 1 },
	{ id: "updates", version: 1 },
	{ id: "look", version: 1 },
	{ id: "modules", version: 1, skippable: true },
	{ id: "first-dashboard", version: 1, skippable: true },
	{ id: "done", version: 1, frame: true }
];

const COOKIE = "omnicore_setup";

// How long the browser doing the setup can go quiet before it's let go:
// long enough for a phone to sleep through a slow step, short enough
// that a forgotten tab doesn't keep everyone else out for long
const IDLE_MS = 15 * 60 * 1000;

function datasheetPath() {
	return path.join(paths.dataDir(), "getting-started.json");
}

function readDatasheet() {
	try {
		const saved = JSON.parse(fs.readFileSync(datasheetPath(), "utf-8"));
		return {
			steps: saved && typeof saved.steps === "object" && saved.steps ? saved.steps : {},
			holder: saved && saved.holder && typeof saved.holder === "object" ? saved.holder : null
		};
	} catch (error) {
		return { steps: {}, holder: null };
	}
}

function writeDatasheet(sheet) {
	fs.mkdirSync(path.dirname(datasheetPath()), { recursive: true });
	const temporary = `${datasheetPath()}.new`;
	fs.writeFileSync(temporary, JSON.stringify(sheet, null, "\t"));
	fs.renameSync(temporary, datasheetPath());
}

function stepById(id) {
	return STEPS.find((step) => step.id === id) || null;
}

// Whether one step is done: by checking, for a step that can be checked,
// otherwise by its record being this step's version or later
function isDone(step, sheet) {
	if (step.check) return Boolean(step.check());
	const record = (sheet || readDatasheet()).steps[step.id];
	return Boolean(record) && Number(record.version) >= step.version;
}

// The steps still to do, in order (frame steps included, so the wizard
// knows to show them)
function toDo() {
	const sheet = readDatasheet();
	return STEPS.filter((step) => !isDone(step, sheet));
}

// Whether Getting Started has anything to show: a step to do that isn't
// only Welcome or Done
function needed() {
	return toDo().some((step) => !step.frame);
}

// What the wizard runs through now: Welcome, then the steps to do, then
// Done. Ids only. Welcome is left out when the wizard is carrying on from
// where it was (after OmniCore restarted for an update, say): it's
// recorded once seen, and that record is cleared at Done, so the next
// time the wizard runs it says Welcome again.
function plan() {
	if (!needed()) return [];
	const left = new Set(toDo().map((step) => step.id));
	return STEPS.filter((step) => step.id === "done" || left.has(step.id)).map((step) => step.id);
}

// A step done (or skipped, for the one that can be). The record keeps the
// version done, so a later version can ask again.
function record(id, options) {
	const step = stepById(id);
	if (!step) throw new Error(`There's no step called ${id}.`);
	if (options && options.skipped && !step.skippable) throw new Error("This step can't be skipped.");

	const sheet = readDatasheet();
	sheet.steps[id] = {
		version: step.version,
		at: new Date().toISOString(),
		...(options && options.skipped ? { skipped: true } : {})
	};
	// Done is the end: whoever was doing the setup is let go, and Welcome
	// is said again the next time the wizard runs
	if (id === "done") {
		sheet.holder = null;
		delete sheet.steps.welcome;
	}
	writeDatasheet(sheet);
}

// --- Who's doing the setup ------------------------------------------------------

function fingerprintOf(token) {
	return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function readCookie(req, name) {
	const header = (req.headers && req.headers.cookie) || "";
	for (const part of header.split(";")) {
		const at = part.indexOf("=");
		if (at > -1 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
	}
	return "";
}

// "holder": this browser is doing the setup. "taken": another one is,
// and hasn't gone quiet. "free": nobody is.
function holderState(req) {
	const holder = readDatasheet().holder;
	if (!holder || !holder.token || Date.now() - Number(holder.seen || 0) > IDLE_MS) return "free";
	const token = readCookie(req, COOKIE);
	if (token && fingerprintOf(token) === holder.token) return "holder";
	return "taken";
}

// Whether this browser was doing the setup until another one took it
// over: it still has the cookie, but it isn't the holder's any more
function wasTakenOver(req) {
	return holderState(req) === "taken" && Boolean(readCookie(req, COOKIE));
}

// The browser doing the setup is still there: every request it makes,
// and the wizard's own heartbeat, say so. Written at most every 30
// seconds, not on every request.
function touch(req) {
	const sheet = readDatasheet();
	if (!sheet.holder) return;
	const token = readCookie(req, COOKIE);
	if (!token || fingerprintOf(token) !== sheet.holder.token) return;
	if (Date.now() - Number(sheet.holder.seen || 0) < 30 * 1000) return;
	sheet.holder.seen = Date.now();
	writeDatasheet(sheet);
}

// Makes this browser the one doing the setup (Okay, or Use this screen
// instead). Once the admin PIN exists, only with it. Whoever was doing it
// before is let go: their cookie no longer matches. Returns the cookie to
// send, or { error }.
function claim(pin) {
	if (auth.isSetUp() && !auth.verify(pin)) {
		return { error: "That isn't the PIN." };
	}

	// Somebody is setting OmniCore up: a factory reset's note has said
	// what it had to say
	resetNote.clear();
	const token = crypto.randomBytes(32).toString("hex");
	const sheet = readDatasheet();
	sheet.holder = { token: fingerprintOf(token), seen: Date.now() };
	writeDatasheet(sheet);
	const cookie = `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400`;
	return {
		ok: true,
		token,
		cookie,
		// With the PIN, the device is signed in to Settings too, as it
		// would be after typing it there: the Marketplace inside the
		// wizard is Settings' own page
		cookies: auth.isSetUp() ? [cookie, auth.sessionCookie(auth.createSession())] : [cookie]
	};
}

// --- Every port ---------------------------------------------------------------------

// What every page needs even while the setup is going on: the Wi-Fi
// takeover's own routes (whoever is in front of the screen has to be able
// to get it online), the picture and the font a page draws with. (Forgot
// PIN?'s requests are answered even before this: see gate.)
const ALWAYS_OPEN = ["/omnicore-network/", "/backdrop/", "/ui-font.woff2"];

// Never held back by the setup, on any port, whoever asks. Each is an
// exact address, not a start: nothing else gets through by beginning with
// the same letters. All three are things an UPDATE leans on, and an
// update is exactly when Getting Started comes up: a new version starts
// it for its own new steps.
//
//   /health   Docker's health check (the Dockerfile's HEALTHCHECK asks
//             port 4000). The update decides by it whether the new
//             version came up. In 2.0.0 it was turned away, the new
//             version was called unhealthy, and every upgrade from 1.x
//             was rolled back (fixed in 2.0.1). Says "ok" and a count of
//             faces.
//   /version  Settings' update page (on 3000) asks it every few seconds
//             while OmniCore restarts, to see the new version come up.
//             1.x's page is still open in someone's browser when 2.x
//             answers, and took a 423 for "still down" until it gave up.
//             Says the version, a name for this start, and the health.
//   /events   A face's live updates (on a dashboard's port). A screen
//             reloads itself when this reconnects after a restart: that's
//             how a wall display comes back by itself. A browser never
//             tries again after a refused connection, so a 423 here left
//             1.x's dashboards on the old page for good, with nothing to
//             say OmniCore 2 wanted setting up. Reconnected, the page
//             reloads into the screen before Getting Started.
// (Since 2.0.2 for the last two.) Nothing private in any of them, and
// each is only there on the port that has it: anywhere else it's a 404.
const OPEN_EXACT = ["/health", "/version", "/events"];

const CLAIM_PATH = "/getting-started/claim";

// OMNICORE_GETTING_STARTED=off turns it off: for the test suite, whose
// tests are about everything else (test/helpers.js sets it; the tests
// for Getting Started turn it back on).
//
// Express middleware, on every port's app before its own routes. While
// Getting Started has a step to do:
//   - the browser doing it goes to 3999/getting-started from any page
//     (its requests for anything else are let through: the wizard uses
//     them)
//   - every other page shows the screen before Getting Started
//   - anything else from anyone else is refused (423, Locked)
//
// Forgot PIN?'s requests (pin-recovery.js) are answered here first, on
// every port, whether or not Getting Started is on: the gate is the one
// thing every port runs before its own routes.
//
// So is the boot id (reset-note.js), which screens torn down by a factory
// reset ask for to know OmniCore is back as new, and the setup screen's
// address and OmniSync code (setup-pairing.js).
//
// And what an update leans on, before anything else (see OPEN_EXACT).
function gate(req, res, next) {
	if (OPEN_EXACT.includes(req.path)) return next();
	if (req.path === resetNote.BOOT_PATH) return resetNote.bootRoute(req, res, next);
	if (req.path.startsWith(pinRecovery.PATH)) return pinRecovery.handle(req, res, next);
	if (req.path.startsWith(setupPairing.PATH)) return setupPairing.handle(req, res, next);
	if (process.env.OMNICORE_GETTING_STARTED === "off" || !needed()) return next();
	if (ALWAYS_OPEN.some((open) => req.path.startsWith(open))) return next();

	if (req.method === "POST" && req.path === CLAIM_PATH) {
		pinRecovery.readBody(req, (body) => {
			const result = claim(body.pin);
			if (result.error) {
				res.status(403).json({ error: result.error });
				return;
			}
			res.setHeader("Set-Cookie", result.cookies);
			res.json({ ok: true });
		});
		return;
	}

	const state = holderState(req);
	const page = req.method === "GET" && String(req.headers.accept || "").includes("text/html");

	if (state === "holder") {
		touch(req);
		// The wizard itself (on 3999), and what it asks for, go through,
		// and Settings' Marketplace (on 3000), which the wizard opens
		// inside itself
		if (!page) return next();
		if (req.socket.localPort === 3999 && req.path.startsWith("/getting-started")) return next();
		if (req.socket.localPort === 3000 && (req.path === "/marketplace" || req.path.startsWith("/marketplace/"))) return next();
		res.send(goToWizardPage());
		return;
	}

	if (!page) {
		res.status(423).json({ error: "OmniCore is being set up. Try again once that's finished." });
		return;
	}
	res.status(423).send(connectPage(state, { takenOver: wasTakenOver(req) }));
}

// --- The screens -------------------------------------------------------------------

function escapeHtml(text) {
	return String(text).replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);
}

// A page in the central theme with the Default background, following
// the device's own dark or light setting: there's no appearance profile
// of the user's own yet. It carries the PIN dial's script.
function plainPage(title, body, script) {
	const { uiStyles, styleTag, PIN_SCRIPT } = require("./ui-theme");
	const { pageStart } = require("./page-motion");
	const { ICON_LINK } = require("./icon");
	const { portLinkScript } = require("./face-links");
	return `<!DOCTYPE html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<meta name="color-scheme" content="dark light">
	<title>${escapeHtml(title)}</title>
	${ICON_LINK}
	${styleTag(uiStyles({ device: true }))}
</head>
<body class="centred-page">
${pageStart({ plain: true })}
	${body}
	<script>${portLinkScript}${PIN_SCRIPT}${script || ""}</script>
</body>
</html>`;
}

// The screen before Getting Started. "free": nobody is setting OmniCore
// up, Okay starts it here. "taken": another device is, Use this screen
// instead moves it here; `takenOver` when it's this browser that was
// doing it until then. Once there's an admin PIN, the button brings up
// the PIN dial, and the PIN's last digit is what moves the setup here.
//
// "free" also shows where to point another device's browser (the
// server's address) and the code OmniSync scans (setup-pairing.js),
// asked for again every few seconds: a new code once it's used or old,
// the address once the server has one, and the page itself again once
// somebody has started the setup. On no network at all, it says so
// instead, and changes by itself once there is one.
function connectPage(state, options) {
	const { pinDial } = require("./ui-theme");
	const asks = auth.isSetUp();
	const taken = state === "taken";
	const takenOver = taken && Boolean(options && options.takenOver);
	const text = takenOver
		? "Another device took over setting up OmniCore."
		: taken
		? "OmniCore is being set up on another device."
		: "Please connect to your OmniCore with a browser to get started.";
	const button = taken ? "Use this screen instead" : "Okay";

	// Just after a factory reset (reset-note.js): said once, on every
	// screen, until somebody starts setting it up
	const note = resetNote.read();
	let resetWords = "";
	if (note) {
		const wifi =
			note.wifi === "kept"
				? "It stayed on the Wi\u2011Fi network it was on."
				: note.wifi === "forgot"
				? "It forgot every Wi\u2011Fi network."
				: "";
		const left =
			Number(note.wifiLeft) > 0
				? ` ${Number(note.wifiLeft) === 1 ? "One Wi\u2011Fi network" : `${Number(note.wifiLeft)} Wi\u2011Fi networks`} couldn't be forgotten: forget ${Number(note.wifiLeft) === 1 ? "it" : "them"} on the Network page.`
				: "";
		resetWords = `
		<h1>OmniCore was reset</h1>
		<p class="hint">Everything on it was erased. ${wifi}${left}</p>`;
	}

	const body = `
	<div class="form-stack centred connect-stack" id="connect">${resetWords}
		<p class="lede" id="connect-words">${text}</p>${taken ? "" : `
		<p class="connect-address" id="connect-address" hidden></p>
		<div class="qr-box" id="connect-qr" hidden></div>
		<p class="hint" id="connect-qr-words" hidden>Or scan this with OmniSync.</p>`}
		<button type="button" class="glass big" id="go">${button}</button>
		${asks ? `<div id="connect-pin" hidden>${pinDial("connect-dial")}</div>` : ""}
		<p class="status" id="status" aria-live="polite"></p>
	</div>`;

	const script = `
	(function () {
		const go = document.getElementById("go");
		const status = document.getElementById("status");
		const pinBox = document.getElementById("connect-pin");

		// Asks for the setup; the PIN once there is one. The words for
		// why not, or nothing when it worked (and the wizard opens).
		async function claim(pin) {
			try {
				const response = await fetch(${JSON.stringify(CLAIM_PATH)}, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ pin: pin || "" })
				});
				const answer = await response.json().catch(function () { return {}; });
				if (!response.ok) return answer.error || "That didn't work.";
				location.replace(faceUrl(3999) + "/getting-started");
				return null;
			} catch (error) {
				return "Couldn't reach OmniCore.";
			}
		}

		// Where OmniCore is, and OmniSync's code ("free" only)
		const words = document.getElementById("connect-words");
		const address = document.getElementById("connect-address");
		const qr = document.getElementById("connect-qr");
		const qrWords = document.getElementById("connect-qr-words");
		const WORDS = words.textContent;
		const OFFLINE = "This server isn't on a network yet. Connect it to Wi\u2011Fi or a cable, and this screen updates by itself.";
		let lastQr = "";

		async function where() {
			try {
				const response = await fetch(${JSON.stringify(setupPairing.CODE_PATH)} + "?host=" + encodeURIComponent(location.hostname), { cache: "no-store" });
				// Set up already: this screen changes
				if (response.status === 404) { location.reload(); return; }
				const answer = await response.json();
				// Somebody started the setup: so does this screen
				if (answer.state && answer.state !== "free") { location.reload(); return; }
				words.textContent = answer.offline ? OFFLINE : WORDS;
				const shown = answer.address || (answer.qr ? location.hostname : "");
				address.textContent = shown ? "http://" + shown + ":" + ${JSON.stringify(String(require("./face-links").WELCOME_PORT))} : "";
				address.hidden = !shown || answer.offline;
				if (answer.qr && answer.qr !== lastQr) {
					qr.innerHTML = answer.qr;
					lastQr = answer.qr;
				}
				qr.hidden = qrWords.hidden = !answer.qr || answer.offline;
			} catch (error) {
				// OmniCore is restarting, or busy: next time
			}
		}
		if (address) {
			where();
			setInterval(where, 5000);
		}

		go.addEventListener("click", async function () {
			// With a PIN: the dial, in place of the button
			if (pinBox) {
				go.hidden = true;
				pinBox.hidden = false;
				const dial = OmniPin.mount(document.getElementById("connect-dial"), { forgot: true, onPin: claim });
				dial.focus();
				return;
			}
			go.disabled = true;
			status.textContent = "";
			const problem = await claim("");
			if (problem) {
				status.textContent = problem;
				status.className = "status bad";
				go.disabled = false;
			}
		});
	})();`;

	return plainPage("Getting Started", body, script);
}

// For the browser doing the setup, asking for any other page: back to
// the wizard, on 3999, whatever address this page was opened on
function goToWizardPage() {
	return plainPage(
		"Getting Started",
		'<p class="lede">Taking you back to Getting Started…</p>',
		'location.replace(faceUrl(3999) + "/getting-started");'
	);
}

module.exports = {
	STEPS,
	COOKIE,
	IDLE_MS,
	CLAIM_PATH,
	datasheetPath,
	readDatasheet,
	stepById,
	isDone,
	toDo,
	needed,
	plan,
	record,
	holderState,
	touch,
	claim,
	gate,
	plainPage,
	connectPage
};
