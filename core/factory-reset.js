// core/factory-reset.js
// Factory reset: erases everything on this OmniCore and starts it again
// as new. From the Factory reset box on Settings' General tab
// (/factory-reset), behind the sign-in, and after the admin PIN again.
//
// WHAT'S ERASED
//
// Everything OmniCore keeps: the PIN and the recovery questions, every
// dashboard and what's on it, the installed modules and themes, the
// appearance profiles, the location, the saved keys, every setting, the
// saved Wi-Fi passwords, and what Getting Started has recorded. That's
// everything in the data folder and in the modules and themes folders
// (only what's in them: in Docker they're volumes, which stay). Nothing is
// kept and no copy is made: keeping one is up to whoever erases it.
//
// ALL OR NOTHING
//
// A factory reset erases everything, or, if it can't, nothing. Before
// anything is touched, every folder in those three is checked: deleting
// what's in a folder takes permission to change that folder, and one
// OmniCore can't change (a file copied in by hand as another user, say)
// stops the reset there, with nothing erased, and the page says which. So
// the erase itself can't be refused. It's still made sure of: each pass
// tries again on anything that doesn't go at once, the folders are checked
// empty afterwards (and swept again, in case something running wrote in
// the meantime), and swept one last time just before OmniCore stops.
//
// THE WI-FI
//
// When OmniCore looks after the server's Wi-Fi (network-page.js), the
// page asks first:
//
//   Keep     the network the server is on now stays, with its saved
//            password; every other network it knows is forgotten. The
//            server comes back on the same network, so it can be set up
//            again from the same device.
//   Forget   every network is forgotten, the one it's on too (last). The
//            server drops off the network: it's set up again from its own
//            screen (the Wi-Fi takeover), as when it's new.
//
// When OmniCore doesn't look after the Wi-Fi (no Docker), there's nothing
// to ask: the server's Wi-Fi stays as it is.
//
// EVERY SCREEN
//
// Before anything changes, every page OmniCore has open anywhere is told
// (network-status.js's stream, which every page of every kind of face
// carries): each tears itself down, everything on it gone, and says
// "OmniCore is being reset". Once OmniCore answers again as new, each opens
// the welcome address, which is the screen before Getting Started.
//
// AFTERWARDS
//
// OmniCore stops, asking to be started again (RESTART_CODE), and
// start.OmniCore's watcher starts it straight away, as new, however it was
// started (Docker or "npm start"): Getting Started asks for everything, a
// PIN first. The screen before it says "OmniCore was reset" (reset-note.js,
// the one file a reset leaves, gone once somebody starts the setup).

const fs = require("fs");
const path = require("path");
const auth = require("./admin-auth");
const paths = require("./paths");
const resetNote = require("./reset-note");

const PAGE_PATH = "/factory-reset";

// How OmniCore stops after a reset: "start me again". start.OmniCore's
// watcher starts a fresh OmniCore when it sees this (75 is the usual code
// for "try again").
const RESTART_CODE = 75;
const CHECK_PATH = "/factory-reset/check";

// The folders a reset empties
function folders() {
	return [paths.dataDir(), paths.modulesDir(), paths.themesDir()];
}

// Under way: a second press changes nothing
let erasing = false;

// --- The Wi-Fi ------------------------------------------------------------------------

// What the page can ask about the Wi-Fi: { canChange, ssid }. `ssid` is
// the network the server is on now, or null (on a cable, say).
async function wifiChoice(deps = {}) {
	const networkPage = deps.networkPage || require("./network-page");
	try {
		const quick = networkPage.ability();
		if (quick && quick.canChange === false) return { canChange: false, ssid: null };
		const current = await networkPage.now();
		if (!current.canChange) return { canChange: false, ssid: null };
		return { canChange: true, ssid: current.card && current.card.connected ? current.card.ssid : null };
	} catch (error) {
		return { canChange: false, ssid: null };
	}
}

// Forget the networks: every one but the current when keeping it, all of
// them (the current one last) when not. Returns { kept, left, managed }:
// the current network's saved password to put back after the data is
// erased (or null), how many networks couldn't be forgotten, and whether
// OmniCore looks after the Wi-Fi at all. A network that can't be forgotten
// is logged and counted: the reset carries on.
async function forgetNetworks(keep, deps = {}) {
	const networkPage = deps.networkPage || require("./network-page");
	const passwords = deps.passwords || require("./network-passwords");
	const choice = await wifiChoice(deps);
	if (!choice.canChange) return { kept: null, left: 0, managed: false };

	let list = [];
	try {
		const known = await networkPage.known();
		list = known.available ? known.networks.map((network) => network.ssid) : [];
	} catch (error) {
		console.log(`  Factory reset: couldn't list the Wi-Fi networks: ${error.message}`);
	}

	const current = choice.ssid;
	let kept = null;
	if (keep && current) {
		try {
			kept = passwords.reveal(current);
		} catch (error) {
			kept = null;
		}
	}

	let left = 0;
	for (const ssid of list) {
		if (ssid === current) continue;
		try {
			await networkPage.forget(ssid);
		} catch (error) {
			left++;
			console.log(`  Factory reset: couldn't forget a Wi-Fi network: ${error.message}`);
		}
	}

	if (!keep && current) {
		try {
			await networkPage.forget(current, {}, { evenCurrent: true });
		} catch (error) {
			left++;
			console.log(`  Factory reset: couldn't forget the network it's on: ${error.message}`);
		}
	}

	return { kept, left, managed: true };
}

// --- Checking first --------------------------------------------------------------------

// Every folder in the three that OmniCore couldn't empty, as paths a person
// can find (at most `limit` of them), or [] when everything can go.
// Deleting something takes permission to change the folder it's in, and
// to look inside the folders under it; a file's own permissions don't
// matter. A folder that can't be read is one OmniCore can't see into, so
// it's counted too.
function whatCantBeErased(limit = 10) {
	const found = [];
	function check(folder, shown) {
		if (found.length >= limit) return;
		try {
			fs.accessSync(folder, fs.constants.R_OK | fs.constants.W_OK | fs.constants.X_OK);
		} catch (error) {
			found.push(shown);
			return;
		}
		let entries;
		try {
			entries = fs.readdirSync(folder, { withFileTypes: true });
		} catch (error) {
			found.push(shown);
			return;
		}
		for (const entry of entries) {
			// A link is deleted as a link: where it points is never looked at
			if (entry.isDirectory() && !entry.isSymbolicLink()) check(path.join(folder, entry.name), `${shown}/${entry.name}`);
			if (found.length >= limit) return;
		}
	}
	for (const folder of folders()) {
		if (fs.existsSync(folder)) check(folder, path.basename(folder));
	}
	return found;
}

// --- Erasing ----------------------------------------------------------------------------

// Empty a folder: everything in it goes, the folder itself stays (in
// Docker it's a volume, which OmniCore can't remove anyway). `keep` is
// names to leave. Returns the names still there afterwards.
//
// A clone's .gitkeep always stays: it's what keeps the empty modules and
// themes folders in git, and erasing it would show up as a change to
// commit.
function emptyFolder(folder, given = []) {
	const keep = given.concat(".gitkeep");
	let names;
	try {
		names = fs.readdirSync(folder);
	} catch (error) {
		return [];
	}
	for (const name of names) {
		if (keep.includes(name)) continue;
		try {
			// Tried again a few times, for a file something still had open
			fs.rmSync(path.join(folder, name), { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
		} catch (error) {
			// Counted below
		}
	}
	try {
		return fs.readdirSync(folder).filter((name) => !keep.includes(name));
	} catch (error) {
		return [];
	}
}

// Every folder empty: swept until it is (something running can write a
// file between two sweeps). Returns what's still there, as paths.
function sweep(keep = {}) {
	let left = [];
	for (let pass = 0; pass < 5; pass++) {
		left = [];
		for (const folder of folders()) {
			for (const name of emptyFolder(folder, keep[folder] || [])) left.push(`${path.basename(folder)}/${name}`);
		}
		if (!left.length) break;
	}
	return left;
}

// The whole reset, once the PIN has been checked and nothing stands in its
// way (whatCantBeErased). `keepWifi` keeps the network the server is on
// now. `deps` is for the tests (`exit` stands in for stopping OmniCore).
async function erase({ keepWifi }, deps = {}) {
	const passwords = deps.passwords || require("./network-passwords");
	const networkStatus = deps.networkStatus || require("./network-status");

	// Every page, everywhere, first: it tears itself down and waits for
	// OmniCore to come back as new
	try {
		networkStatus.broadcastReset(!keepWifi);
		const faceEvents = require("./face-events");
		for (const face of require("./face-store").readFaces()) {
			faceEvents.pushToFace(face.id, "omnicore-reset", {});
		}
	} catch (error) {
		// The screens find out when OmniCore comes back anyway
	}

	// The Wi-Fi, while OmniCore still has everything it needs to change it
	const wifi = await forgetNetworks(Boolean(keepWifi), deps);

	// Everything OmniCore keeps
	const left = sweep();

	// What's left on purpose: the network it stays on keeps its saved
	// password (so a guest's Wi-Fi code can be made again without typing
	// it), and the note that says the reset happened
	if (wifi.kept) {
		try {
			passwords.save(wifi.kept.ssid, wifi.kept.password, wifi.kept.auth);
		} catch (error) {
			// The server is still on the network; only the saved copy is lost
		}
	}
	resetNote.write({
		at: Date.now(),
		wifi: !wifi.managed ? "untouched" : keepWifi ? "kept" : "forgot",
		wifiLeft: wifi.left
	});
	const leaveInData = [path.basename(resetNote.notePath()), ...(wifi.kept ? ["network-passwords.json", "network-passwords.key"] : [])];

	if (left.length) console.log(`  Factory reset: these wouldn't go: ${left.join(", ")}`);
	console.log(`  Factory reset: everything erased${keepWifi ? "" : ", every Wi-Fi network forgotten"}. Starting again as new.`);

	// A moment for the pages' messages to go out, one last sweep for
	// anything written meanwhile, then stop: Docker starts OmniCore again,
	// as new
	const exit =
		deps.exit ||
		(() =>
			setTimeout(() => {
				sweep({ [paths.dataDir()]: leaveInData });
				process.exit(RESTART_CODE);
			}, 300));
	exit(() => sweep({ [paths.dataDir()]: leaveInData }));
}

// --- The page --------------------------------------------------------------------------
//
// First the PIN, on the dial, in a narrow box. Then what's erased beside
// the Wi-Fi question, the warning and the buttons: side by side on a
// screen wider than it is tall, one under the other on one held upright.

const PAGE_BODY = `
	<div class="bento narrow" id="reset-bento">
		<div class="segment" id="reset-head">
			<h1>Factory reset</h1>
			<p class="lede">Erases everything on this OmniCore and starts it again as new, as on the day it was installed.</p>
			<div id="reset-pin">
				<p class="hint">Type the admin PIN to go on.</p>
				<div class="pin-dial" id="reset-dial"></div>
			</div>
			<div class="update-progress working" id="reset-progress" hidden aria-live="polite">
				<span class="update-progress-dot"></span>
				<div>
					<strong>Erasing OmniCore</strong>
					<span class="hint">Every screen shows it, then opens the setup once OmniCore is back as new.</span>
				</div>
			</div>
		</div>

		<div class="bento-row two top" id="reset-choose" hidden>
			<div class="segment" id="reset-what">
				<h2>What's erased</h2>
				<ul>
					<li>Your PIN and recovery questions</li>
					<li>Every dashboard, and what's on it</li>
					<li>The modules and themes you installed</li>
					<li>Your appearance profiles: backgrounds, glass and fonts</li>
					<li>Your location, saved keys and every setting</li>
					<li>Saved Wi&#8209;Fi passwords</li>
				</ul>
			</div>
			<div class="segment" id="reset-confirm">
				<div id="reset-wifi" hidden>
					<h2>The Wi&#8209;Fi</h2>
					<div class="tabs" role="radiogroup" aria-label="The Wi-Fi">
						<button type="button" class="tab-btn active" role="radio" aria-checked="true" data-wifi="keep" id="wifi-keep">Keep it</button>
						<button type="button" class="tab-btn" role="radio" aria-checked="false" data-wifi="forget" id="wifi-forget">Forget it</button>
					</div>
					<p class="hint" id="wifi-words"></p>
				</div>
				<div id="wifi-none" hidden>
					<h2>The Wi&#8209;Fi</h2>
					<p class="hint" id="wifi-none-words"></p>
				</div>
				<div class="segment-actions">
					<p class="place-warning">Nothing is kept, and there's no undo. If you want a copy of anything, make one before you go on.</p>
					<div class="buttons">
						<a class="glass" href="/" id="reset-cancel">Cancel</a>
						<button type="button" class="glass glass-danger" id="reset-go">Erase OmniCore</button>
					</div>
					<p class="status" id="reset-status" role="status"></p>
				</div>
			</div>
		</div>
	</div>`;

const PAGE_SCRIPT = `
	(function () {
		var pin = null;
		var wifi = "keep";
		var network = null;

		async function postJson(address, body) {
			var response = await fetch(address, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(body || {})
			});
			var answer = await response.json().catch(function () { return {}; });
			return { ok: response.ok, answer: answer };
		}

		function wifiWords() {
			document.getElementById("wifi-words").textContent = wifi === "keep"
				? "The server stays on " + network + ", so you can set it up again from this device. Every other network it knows is forgotten."
				: "Every network is forgotten, " + network + " too. Use this before giving the server away. It drops off the network, so set it up again from its own screen.";
		}

		// The PIN first
		OmniPin.mount(document.getElementById("reset-dial"), {
			forgot: true,
			onPin: async function (typed) {
				var reply = await postJson(${JSON.stringify(CHECK_PATH)}, { pin: typed });
				if (!reply.ok) return reply.answer.error || "That isn't the PIN.";
				pin = typed;
				setTimeout(function () { choose(reply.answer); }, 400);
				return null;
			}
		}).focus();

		// What's erased, and the Wi-Fi, in a wider box
		function choose(found) {
			document.getElementById("reset-pin").hidden = true;
			document.getElementById("reset-bento").classList.remove("narrow");
			document.getElementById("reset-choose").hidden = false;
			if (found.canChange && found.ssid) {
				network = found.ssid;
				document.getElementById("wifi-keep").textContent = "Keep " + network;
				document.getElementById("reset-wifi").hidden = false;
				wifiWords();
			} else {
				document.getElementById("wifi-none-words").textContent = found.canChange
					? "The server isn't on Wi\\u2011Fi now, so every Wi\\u2011Fi network it knows is forgotten."
					: "OmniCore doesn't look after this server's Wi\\u2011Fi, so the Wi\\u2011Fi stays as it is.";
				document.getElementById("wifi-none").hidden = false;
			}
		}

		document.querySelectorAll("[data-wifi]").forEach(function (button) {
			button.addEventListener("click", function () {
				wifi = button.getAttribute("data-wifi");
				document.querySelectorAll("[data-wifi]").forEach(function (other) {
					var on = other === button;
					other.classList.toggle("active", on);
					other.setAttribute("aria-checked", on ? "true" : "false");
				});
				wifiWords();
			});
		});

		// Erase. Asked first whether everything can go: if not, nothing
		// is erased and the page says why. Then this page, like every
		// other, is taken over by "OmniCore is being reset" (the network
		// status client) and follows OmniCore through its restart.
		var go = document.getElementById("reset-go");
		go.addEventListener("click", async function () {
			go.disabled = true;
			var status = document.getElementById("reset-status");
			status.textContent = "";
			try {
				var reply = await postJson(${JSON.stringify(PAGE_PATH)}, { pin: pin, wifi: wifi });
				if (!reply.ok) throw new Error(reply.answer.error || "That didn't work.");
			} catch (error) {
				status.textContent = error.message;
				status.className = "status bad";
				go.disabled = false;
				return;
			}
			document.getElementById("reset-choose").hidden = true;
			document.getElementById("reset-bento").classList.add("narrow");
			document.getElementById("reset-progress").hidden = false;
		});
	})();`;

// The routes, on the admin face after sign-in. `page` is the admin face's
// page(), so the page looks like the rest of Settings.
function attach(app, { page }, deps = {}) {
	app.get(PAGE_PATH, (req, res) => {
		// In the middle of the screen, like Security's
		res.send(page("Factory reset", PAGE_BODY, PAGE_SCRIPT, "centered", "/"));
	});

	// The PIN, then what the Wi-Fi question can offer
	app.post(CHECK_PATH, async (req, res) => {
		if (!auth.verify((req.body || {}).pin)) {
			res.status(401).json({ error: "That isn't the PIN." });
			return;
		}
		res.setHeader("Cache-Control", "no-store");
		res.json(await wifiChoice(deps));
	});

	// Erase: checked, answered at once, then done, then OmniCore stops
	app.post(PAGE_PATH, (req, res) => {
		const body = req.body || {};
		// Already under way: the PIN may be erased already, so this is
		// asked first
		if (erasing) {
			res.status(409).json({ error: "OmniCore is already being erased." });
			return;
		}
		if (!auth.verify(body.pin)) {
			res.status(401).json({ error: "That isn't the PIN." });
			return;
		}

		// All or nothing: anything OmniCore couldn't erase stops it here,
		// before anything has changed
		const stuck = (deps.whatCantBeErased || whatCantBeErased)();
		if (stuck.length) {
			res.status(409).json({
				error:
					"Nothing was erased: OmniCore can't change " +
					(stuck.length === 1 ? "this folder" : "these folders") +
					`, so it couldn't erase everything: ${stuck.join(", ")}. ` +
					"Give OmniCore permission to change " +
					(stuck.length === 1 ? "it" : "them") +
					" (or delete " +
					(stuck.length === 1 ? "it" : "them") +
					" on the host), then try again."
			});
			return;
		}

		erasing = true;
		res.status(202).json({ ok: true });
		setImmediate(() => {
			erase({ keepWifi: body.wifi !== "forget" }, deps).catch((error) => {
				erasing = false;
				console.log(`  Factory reset failed: ${error.message}`);
			});
		});
	});
}

// For the tests: ready for another
function resetForTests() {
	erasing = false;
}

module.exports = {
	attach,
	erase,
	wifiChoice,
	forgetNetworks,
	whatCantBeErased,
	emptyFolder,
	sweep,
	PAGE_PATH,
	CHECK_PATH,
	PAGE_BODY,
	PAGE_SCRIPT,
	RESTART_CODE,
	resetForTests
};
