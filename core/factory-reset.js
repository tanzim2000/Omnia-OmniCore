// core/factory-reset.js
// Factory reset: erases everything on this OmniCore and starts it again
// as new. From the Factory reset box on Settings' System tab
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
// AFTERWARDS
//
// Every screen showing a dashboard is told first ("omnicore-reset",
// face-events.js): it waits for OmniCore to come back and opens the
// welcome address, which shows the screen before Getting Started. Then
// OmniCore stops. In Docker (restart: unless-stopped) it starts again on
// its own, as new: Getting Started asks for everything, a PIN first. A
// development build started by hand has to be started again.

const fs = require("fs");
const path = require("path");
const auth = require("./admin-auth");
const paths = require("./paths");

const PAGE_PATH = "/factory-reset";
const CHECK_PATH = "/factory-reset/check";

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
// them (the current one last) when not. Returns the current network's
// saved password to put back after the data is erased, or null. A network
// that can't be forgotten is logged and left: the reset carries on.
async function forgetNetworks(keep, deps = {}) {
	const networkPage = deps.networkPage || require("./network-page");
	const passwords = deps.passwords || require("./network-passwords");
	const choice = await wifiChoice(deps);
	if (!choice.canChange) return null;

	let list = [];
	try {
		const known = await networkPage.known();
		list = known.available ? known.networks.map((network) => network.ssid) : [];
	} catch (error) {
		console.log(`  Factory reset: couldn't list the Wi-Fi networks: ${error.message}`);
	}

	const current = choice.ssid;
	const kept = keep && current ? passwords.reveal(current) : null;

	for (const ssid of list) {
		if (ssid === current) continue;
		try {
			await networkPage.forget(ssid);
		} catch (error) {
			console.log(`  Factory reset: couldn't forget a Wi-Fi network: ${error.message}`);
		}
	}

	if (!keep && current) {
		try {
			await networkPage.forget(current, {}, { evenCurrent: true });
		} catch (error) {
			console.log(`  Factory reset: couldn't forget the network it's on: ${error.message}`);
		}
	}

	return kept;
}

// --- Erasing ----------------------------------------------------------------------------

// Empty a folder: everything in it goes, the folder itself stays (in
// Docker it's a volume, which OmniCore can't remove anyway)
function emptyFolder(folder) {
	let names;
	try {
		names = fs.readdirSync(folder);
	} catch (error) {
		return;
	}
	for (const name of names) {
		fs.rmSync(path.join(folder, name), { recursive: true, force: true });
	}
}

// The whole reset, once the PIN has been checked. `keepWifi` keeps the
// network the server is on now. `deps` is for the tests (`exit` stands in
// for stopping OmniCore).
async function erase({ keepWifi }, deps = {}) {
	const passwords = deps.passwords || require("./network-passwords");

	// The Wi-Fi first, while OmniCore still has everything it needs to
	// change it
	const kept = await forgetNetworks(Boolean(keepWifi), deps);

	// Every screen showing a dashboard: OmniCore is going, and coming back
	// as new
	try {
		const faceEvents = require("./face-events");
		for (const face of require("./face-store").readFaces()) {
			faceEvents.pushToFace(face.id, "omnicore-reset", {});
		}
	} catch (error) {
		// The screens find out when OmniCore comes back anyway
	}

	// Everything OmniCore keeps
	for (const folder of [paths.dataDir(), paths.modulesDir(), paths.themesDir()]) {
		emptyFolder(folder);
	}

	// The network it stays on keeps its saved password, so a guest's
	// Wi-Fi code can be made again without typing it
	if (kept) {
		try {
			passwords.save(kept.ssid, kept.password, kept.auth);
		} catch (error) {
			// The server is still on the network; only the saved copy is lost
		}
	}

	console.log(`  Factory reset: everything erased${keepWifi ? "" : ", every Wi-Fi network forgotten"}. Starting again as new.`);

	// A moment for the screens' messages to go out, then stop: Docker
	// starts OmniCore again, as new
	const exit = deps.exit || (() => setTimeout(() => process.exit(0), 300));
	exit();
}

// --- The page --------------------------------------------------------------------------

const PAGE_BODY = `
	<div class="bento narrow">
		<div class="segment" id="reset-box">
			<h1>Factory reset</h1>
			<p class="lede">Erases everything on this OmniCore and starts it again as new, as on the day it was installed.</p>

			<div id="reset-pin">
				<p class="hint">Type the admin PIN to go on.</p>
				<div class="pin-dial" id="reset-dial"></div>
			</div>

			<div id="reset-choose" hidden>
				<h2>What's erased</h2>
				<ul>
					<li>Your PIN and recovery questions</li>
					<li>Every dashboard, and what's on it</li>
					<li>The modules and themes you installed</li>
					<li>Your appearance profiles: backgrounds, glass and fonts</li>
					<li>Your location, saved keys and every setting</li>
					<li>Saved Wi&#8209;Fi passwords</li>
				</ul>

				<div id="reset-wifi" hidden>
					<h2>The Wi&#8209;Fi</h2>
					<div class="tabs" role="radiogroup" aria-label="The Wi-Fi">
						<button type="button" class="tab-btn active" role="radio" aria-checked="true" data-wifi="keep" id="wifi-keep">Keep it</button>
						<button type="button" class="tab-btn" role="radio" aria-checked="false" data-wifi="forget" id="wifi-forget">Forget it</button>
					</div>
					<p class="hint" id="wifi-words"></p>
				</div>
				<p class="hint" id="wifi-none" hidden></p>

				<div class="segment-actions">
					<p class="place-warning">Nothing is kept, and there's no undo. If you want a copy of anything, make one before you go on.</p>
					<div class="buttons">
						<a class="glass" href="/" id="reset-cancel">Cancel</a>
						<button type="button" class="glass glass-danger" id="reset-go">Erase OmniCore</button>
					</div>
					<p class="status" id="reset-status" role="status"></p>
				</div>
			</div>

			<div class="update-progress working" id="reset-progress" hidden aria-live="polite">
				<span class="update-progress-dot"></span>
				<div>
					<strong id="reset-progress-text">Erasing OmniCore</strong>
					<span class="hint" id="reset-progress-hint">It starts again as new in a moment.</span>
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

		// What's erased, and the Wi-Fi
		function choose(found) {
			document.getElementById("reset-pin").hidden = true;
			document.getElementById("reset-choose").hidden = false;
			var none = document.getElementById("wifi-none");
			if (found.canChange && found.ssid) {
				network = found.ssid;
				document.getElementById("wifi-keep").textContent = "Keep " + network;
				document.getElementById("reset-wifi").hidden = false;
				wifiWords();
			} else if (found.canChange) {
				none.textContent = "The server isn't on Wi\\u2011Fi now, so every Wi\\u2011Fi network it knows is forgotten.";
				none.hidden = false;
			} else {
				none.textContent = "OmniCore doesn't look after this server's Wi\\u2011Fi, so the Wi\\u2011Fi stays as it is.";
				none.hidden = false;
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

		// Erase, then follow OmniCore through its restart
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
			document.getElementById("reset-progress").hidden = false;
			var hint = document.getElementById("reset-progress-hint");
			if (wifi === "forget" && network) {
				hint.textContent = "The server forgets its Wi\\u2011Fi too, so this device may not reach it any more. Set it up again from the server's own screen.";
			}
			wait();
		});

		// Back as new: everything locked for Getting Started (423, the
		// screen before it), or gone once and answering again. Then the
		// screen before Getting Started is waiting.
		function wait() {
			var started = Date.now();
			var gone = false;
			async function look() {
				try {
					var response = await fetch("/", { cache: "no-store" });
					if (response.status === 423 || gone || Date.now() - started > 30000) {
						location.replace("/");
						return;
					}
				} catch (error) {
					gone = true;
				}
				if (Date.now() - started > 90000) {
					document.getElementById("reset-progress-hint").textContent =
						"OmniCore hasn't come back yet. If you started it yourself (npm start), start it again.";
				}
				setTimeout(look, 2000);
			}
			setTimeout(look, 3000);
		}
	})();`;

// The routes, on the admin face after sign-in. `page` is the admin face's
// page(), so the page looks like the rest of Settings.
function attach(app, { page }, deps = {}) {
	app.get(PAGE_PATH, (req, res) => {
		res.send(page("Factory reset", PAGE_BODY, PAGE_SCRIPT, "", "/"));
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

	// Erase: answered at once, then done, then OmniCore stops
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

module.exports = { attach, erase, wifiChoice, forgetNetworks, emptyFolder, PAGE_PATH, CHECK_PATH, PAGE_BODY, PAGE_SCRIPT, resetForTests };
