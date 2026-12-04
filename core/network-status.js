// core/network-status.js
// What every face shows about the network (since 2.0.0): the signal
// lamp and the takeover.
//
// THE TWO THINGS ON SCREEN
//
//   The signal lamp (since 2.0.0, in place of the status drawer): the
//   central theme's lamp (ui-theme.js), popping into the top-right corner.
//   It has no buttons and lets every touch through; when it's not wanted
//   it's out of sight. It shows
//
//     - red, the Wi-Fi mark with "!", on EVERY face (Settings, About,
//       Inports, dashboards, all of them), for as long as the Wi-Fi is
//       connected but the internet isn't there
//     - green for a few seconds when the internet comes back after that
//     - the Wi-Fi's signal (green, or amber when it's weak) for a few
//       seconds on DASHBOARD faces (port 4000 and up) only, when the Wi-Fi
//       comes back after being disconnected
//
//   A page with the Settings home's island already has the lamp, in the
//   island: there, it changes that lamp instead, and it goes back to the
//   Wi-Fi's own signal afterwards. While a network is being joined (the
//   Network page, Manual Setup), the island's lamp flashes amber.
//
//   The takeover: when the Wi-Fi is disconnected, the core's core takes
//   over every face, pauses it, and says so: "Wi-Fi disconnected". No
//   lamp then. Under that, Manual Setup (network-setup.js), in a frame
//   from the admin face's port so that a theme's page can't read what's
//   typed into it.
//
//   A factory reset (factory-reset.js) uses the same stream to reach every
//   page too: "omnicore-reset" tears the page down (everything on it, its
//   timers, its styles) and shows "OmniCore is being reset" in its place.
//   When OmniCore is back as new (its boot id, /omnicore-boot, has
//   changed), the screen opens the welcome address, which is the screen
//   before Getting Started.
//
// HOW IT GETS THERE
//
// Every face's server, whatever kind of face, gets one small stream,
// /omnicore-network/events (attach()), and every page OmniCore draws gets
// the same client (CLIENT_HTML): page-motion.js's pageStart() for OmniCore's
// own pages, face-events.js's clientBundle() for a theme's. The server
// knows what kind of face each stream is for and sends the dashboard-only
// signal only to dashboards, so the client never has to know.
//
// What goes down the stream is only the state and, for those few seconds,
// the signal's bars: never a network's name. It's open to everyone
// who can reach the face (Settings' sign-in page too: that's a face to
// take over as well), so it holds nothing to look up.
//
// The one exception is the admin face's own stream (kind "admin"): how
// joining a network is going ("setup" events, with the network's name)
// and which view the setup page shows ("setup-mode") go only there, for
// the setup page and the Network page, which are both served by it. A
// theme's page is on another port, so it can't open that stream.
//
// A THEME
//
// Hears about it: <html> carries data-omnicore-network="online",
// "no-internet" or "disconnected", and the window gets an
// "omnicore:network" event with { state } whenever it changes. A theme
// that wants to show it its own way can hide Core's lamp
// (.omni-net-lamp { display: none }); the takeover can't be hidden.

const EVENTS_PATH = "/omnicore-network/events";

// Manual Setup's page, on the admin face (network-setup.js has the same
// path; written out here too, as requiring that file here would go round
// in a circle)
const SETUP_PATH = "/omnicore-network/setup";
const { ADMIN_PORT, WELCOME_PORT } = require("./face-links");
const resetNote = require("./reset-note");

// How long the lamp stays in the corner when the Wi-Fi comes back, or
// the internet does (3 to 5 seconds)
const RECONNECT_SHOWN_MS = 4000;

// Every open stream: its response and what kind of face it's on
const clients = new Set();

// What's true now, for anyone who connects later
let current = { state: "starting" };
let reconnect = null; // { until, bars } for those few seconds

let keepAlive = null;

function send(client, event, data) {
	try {
		client.res.write(`event: ${event}\ndata: ${JSON.stringify(data || {})}\n\n`);
	} catch (error) {
		clients.delete(client);
	}
}

function broadcast(event, data, onlyKind) {
	for (const client of clients) {
		if (onlyKind && client.kind !== onlyKind) continue;
		send(client, event, data);
	}
}

// Give a face's server the stream. `kind` is "dashboard" for a dashboard
// face (port 4000 and up), "admin" for the admin face (port 3000), and
// "other" for everything else.
function attach(app, kind) {
	app.get(EVENTS_PATH, (req, res) => {
		res.setHeader("Content-Type", "text/event-stream");
		res.setHeader("Cache-Control", "no-store");
		res.setHeader("Connection", "keep-alive");
		res.flushHeaders();

		const client = { res, kind: ["dashboard", "admin"].includes(kind) ? kind : "other" };
		clients.add(client);

		// What's true now, so a page opened during an outage shows it
		send(client, "state", current);
		if (client.kind === "dashboard" && reconnect && reconnect.until > Date.now()) {
			send(client, "reconnected", { bars: reconnect.bars, ms: reconnect.until - Date.now() });
		}

		// A comment now and then, so nothing between here and the screen
		// decides the quiet stream is dead
		if (!keepAlive) {
			keepAlive = setInterval(() => {
				for (const open of clients) {
					try {
						open.res.write(":\n\n");
					} catch (error) {
						clients.delete(open);
					}
				}
			}, 25000);
			keepAlive.unref();
		}

		req.on("close", () => clients.delete(client));
	});
}

// --- What the watcher (network-watcher.js) tells it ---------------------

// Who else wants to know when the state changes (network-hotspot.js)
const stateListeners = [];

function onState(listener) {
	stateListeners.push(listener);
}

// "online", "no-internet" or "disconnected"
function setState(state) {
	if (current.state === state) return;
	current = { state };
	if (state !== "online") reconnect = null;
	broadcast("state", current);
	for (const listener of stateListeners) {
		try {
			listener(state);
		} catch (error) {
			console.log(`A network listener failed: ${error.message}`);
		}
	}
}

// The Wi-Fi is back after being disconnected: the lamp on dashboards,
// with its signal, for a few seconds
function showReconnected(bars) {
	reconnect = { until: Date.now() + RECONNECT_SHOWN_MS, bars: Number(bars) || 0 };
	broadcast("reconnected", { bars: reconnect.bars, ms: RECONNECT_SHOWN_MS }, "dashboard");
}

function state() {
	return current.state;
}

// How joining a network is going (network-setup.js), for the setup page
// and the Network page: { phase, ssid, message }. The admin face only: it
// has the network's name.
function broadcastSetup(step) {
	broadcast("setup", step || {}, "admin");
}

// A factory reset is under way (factory-reset.js): every page, every kind
// of face, tears itself down and waits for OmniCore to come back as new
// `forgetsWifi`: every Wi-Fi network is being forgotten too, so a screen
// on the Wi-Fi may never hear from this server again (it's set up again
// from its own screen)
function broadcastReset(forgetsWifi) {
	broadcast("omnicore-reset", { boot: resetNote.BOOT_ID, forgetsWifi: Boolean(forgetsWifi) });
}

// What the setup page should show now (network-hotspot.js): "omnisync",
// "starting", "resting", "joining", "manual" or "off". The page asks for
// the QR code itself; it isn't sent to every screen.
function broadcastMode(mode) {
	broadcast("setup-mode", { mode }, "admin");
}

// ---------------------------------------------------------------------
// The client, the same on every page: the central theme's lamp and
// takeover (ui-theme.js, LAMP_SCRIPT and STATUS_CSS) and one <script> that
// moves them

// The Wi-Fi logo, for the takeover: a dot and three arcs, with whatever
// else it needs drawn over it (a line through it)
function wifiSvg(extra) {
	return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
		<path d="M2.5 9a14 14 0 0 1 19 0"/>
		<path d="M5.5 12.2a9.5 9.5 0 0 1 13 0"/>
		<path d="M8.7 15.4a5 5 0 0 1 6.6 0"/>
		<circle cx="12" cy="19" r="1.3" fill="currentColor" stroke="none"/>
		${extra || ""}
	</svg>`;
}

// The lamp's and the takeover's look: the central theme's overlay bundle
// (ui-theme.js), sent with this script onto every page, a theme's too
const CLIENT_CSS = require("./ui-theme").STATUS_CSS;

const CLIENT_SCRIPT = require("./ui-theme").LAMP_SCRIPT + `
(function () {
	// Once per page, and only where a browser can listen
	if (window.__omniNetworkStatus || !window.EventSource || !document.body) return;
	window.__omniNetworkStatus = true;

	var still = window.matchMedia("(prefers-reduced-motion: reduce)");
	var root = document.documentElement;

	// --- The lamp -------------------------------------------------------
	// The island's own (the Settings home), or one in the corner, made
	// the first time it's wanted. The island is looked for each time:
	// this script runs before the rest of the page is there.
	function island() { return document.querySelector("[data-omni-island] .omni-lamp"); }
	var corner = null;
	var showing = null;    // "no-internet", "briefly" or null
	var closing = null;
	var leaving = null;

	function cornerLamp() {
		if (!corner) {
			corner = document.createElement("div");
			corner.className = "omni-net-lamp";
			corner.setAttribute("role", "status");
			corner.hidden = true;
			corner.innerHTML = OmniLamp.html("unknown");
			document.body.appendChild(corner);
		}
		return corner;
	}

	// What the island's lamp goes back to: the Wi-Fi's own signal, which
	// the Settings home works out (data-resting)
	function rest() {
		var islandLamp = island();
		if (islandLamp) OmniLamp.set(islandLamp, islandLamp.getAttribute("data-resting") || "unknown");
	}

	// Show a state: for \`ms\` and then gone (or back to the island's own),
	// or with no \`ms\` until something else is said
	function showLamp(state, ms) {
		clearTimeout(closing);
		var islandLamp = island();
		if (islandLamp) {
			OmniLamp.set(islandLamp, state);
		} else {
			var box = cornerLamp();
			OmniLamp.set(box.querySelector(".omni-lamp"), state);
			clearTimeout(leaving);
			box.classList.remove("going");
			if (box.hidden) {
				box.hidden = false;
				// The next frame, so it pops in rather than appearing
				requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add("on"); }); });
			} else {
				box.classList.add("on");
			}
		}
		if (ms) closing = setTimeout(hideLamp, ms);
	}

	function hideLamp() {
		clearTimeout(closing);
		showing = null;
		if (island()) { rest(); return; }
		if (!corner || corner.hidden) return;
		corner.classList.remove("on");
		corner.classList.add("going");
		leaving = setTimeout(function () {
			corner.hidden = true;
			corner.classList.remove("going");
		}, still.matches ? 200 : 320);
	}

	function showNoInternet() {
		showing = "no-internet";
		showLamp("no-internet");
	}

	function showConnected(bars, ms) {
		// After the takeover has finished leaving, never under it
		var wait = takeoverGoneAt - Date.now();
		if (wait > 0) {
			setTimeout(function () { showConnected(bars, ms - wait); }, wait + 30);
			return;
		}
		showing = "briefly";
		showLamp(OmniLamp.fromBars(bars), ms || ${RECONNECT_SHOWN_MS});
	}

	// Joining a network (the admin face's stream only): the island's lamp
	// flashes while it's under way
	function setupStep(step) {
		var islandLamp = island();
		if (!islandLamp || !step) return;
		if (step.phase === "connecting" || step.phase === "joined") {
			OmniLamp.set(islandLamp, "connecting");
		} else if (showing !== "no-internet") {
			rest();
		}
	}

	// --- The takeover -----------------------------------------------------
	var takeover = null;
	var takeoverWanted = false;
	var takeoverGoneAt = 0;
	function setTakeover(on) {
		takeoverWanted = on;
		if (on) {
			if (!takeover) {
				takeover = document.createElement("div");
				takeover.className = "omni-net-takeover";
				takeover.setAttribute("role", "alertdialog");
				takeover.setAttribute("aria-live", "assertive");
				takeover.innerHTML = '<div class="omni-net-takeover-card">' +
					${JSON.stringify(wifiSvg('<path d="M3 3l18 18" stroke-width="2.2"/>'))} +
					'<h1>Wi-Fi disconnected</h1>' +
					"<p>OmniCore lost its Wi-Fi and has paused everything until it's back. It keeps trying to reconnect on its own.</p>" +
					'</div>';
				document.body.appendChild(takeover);
			}
			// Manual Setup, from the admin face's port: a different origin,
			// so a theme's script on this page can't read the password
			// typed into it. Fresh each time the takeover comes up.
			if (!takeover.querySelector("iframe")) {
				var frame = document.createElement("iframe");
				frame.className = "omni-net-setup";
				frame.title = "Manual Setup";
				frame.src = location.protocol + "//" + location.hostname + ":${ADMIN_PORT}${SETUP_PATH}";
				takeover.querySelector(".omni-net-takeover-card").appendChild(frame);
			}
			takeover.hidden = false;
			// The next frame, so it fades in rather than appearing; and
			// only if it's still wanted by then (the Wi-Fi can come back
			// within the same moment)
			requestAnimationFrame(function () {
				requestAnimationFrame(function () { if (takeoverWanted) takeover.classList.add("on"); });
			});
		} else if (takeover && !takeover.hidden) {
			takeover.classList.remove("on");
			var fade = still.matches ? 0 : 400;
			takeoverGoneAt = Date.now() + fade;
			setTimeout(function () {
				if (takeoverWanted) return;
				takeover.hidden = true;
				var frame = takeover.querySelector("iframe");
				if (frame) frame.remove();
			}, fade);
		}
	}

	// --- Listening ----------------------------------------------------------
	function announce(state) {
		if (root.getAttribute("data-omnicore-network") === state) return;
		root.setAttribute("data-omnicore-network", state);
		try {
			window.dispatchEvent(new CustomEvent("omnicore:network", { detail: { state: state } }));
		} catch (error) {}
	}

	var source = new EventSource(${JSON.stringify(EVENTS_PATH)});
	function read(event) {
		try { return JSON.parse(event.data); } catch (error) { return {}; }
	}

	source.addEventListener("state", function (event) {
		var state = read(event).state;
		if (state === "starting") state = "online";
		announce(state);
		if (state === "disconnected") {
			// No lamp then: the takeover says it
			if (showing) hideLamp();
			setTakeover(true);
		} else if (state === "no-internet") {
			setTakeover(false);
			showNoInternet();
		} else {
			setTakeover(false);
			// The internet is back: green, for a few seconds
			if (showing === "no-internet") {
				showing = "briefly";
				showLamp("online", ${RECONNECT_SHOWN_MS});
			}
		}
	});

	source.addEventListener("setup", function (event) {
		setupStep(read(event));
	});

	source.addEventListener("reconnected", function (event) {
		var data = read(event);
		showConnected(Number(data.bars) || 0, Number(data.ms) || ${RECONNECT_SHOWN_MS});
	});

	// --- A factory reset ------------------------------------------------------
	// Everything on the page goes: its timers, what's in it, its styles
	// (only the overlay's own stay), so nothing of the OmniCore being
	// erased is left on the screen. Then it waits for OmniCore to answer
	// with a new boot id, and opens the welcome address: the screen before
	// Getting Started.
	source.addEventListener("omnicore-reset", function (event) {
		var told = read(event);
		var before = told.boot;
		source.close();
		window.__omniReset = true;

		// Every timer the page set, whoever set it
		var last = setTimeout(function () {}, 0);
		for (var id = 0; id <= last; id++) { clearTimeout(id); clearInterval(id); }

		// The overlay's own look, kept; every other style goes. Found by a
		// rule only the overlay's bundle has (a page's own stylesheet can
		// mention the overlay in a comment, which isn't the look itself).
		var ours = null;
		document.querySelectorAll("style").forEach(function (style) {
			if (style.textContent.indexOf(".omni-net-takeover.omni-reset {") > -1) ours = style;
		});
		document.querySelectorAll("style, link[rel~=stylesheet]").forEach(function (style) {
			if (style !== ours) style.remove();
		});
		document.body.replaceChildren();
		document.body.removeAttribute("class");
		if (ours) document.head.appendChild(ours);

		var screen = document.createElement("div");
		screen.className = "omni-net-takeover omni-reset on";
		screen.setAttribute("role", "alertdialog");
		screen.setAttribute("aria-live", "assertive");
		screen.innerHTML = '<div class="omni-net-takeover-card">' +
			'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/></svg>' +
			"<h1>OmniCore is being reset</h1>" +
			"<p>" + (told.forgetsWifi
				? "Everything on it is being erased, and it forgets its Wi\\u2011Fi. Set it up again from the server's own screen."
				: "Everything on it is being erased. This screen opens the setup once OmniCore is back.") + "</p>" +
			"</div>";
		document.body.appendChild(screen);
		document.title = "OmniCore is being reset";

		var welcome = faceUrlForReset(${WELCOME_PORT});
		var started = Date.now();
		// Each check given up after 5 seconds: a port that's gone can leave
		// a request hanging (a Codespace's forwarding does), and a hanging
		// one would stop the checks, and the message below, for good
		function look() {
			var stop = new AbortController();
			var giveUp = setTimeout(function () { stop.abort(); }, 5000);
			fetch(welcome + ${JSON.stringify(resetNote.BOOT_PATH)}, { cache: "no-store", signal: stop.signal })
				.then(function (response) { clearTimeout(giveUp); return response.json(); })
				.then(function (answer) {
					if (answer && answer.boot && answer.boot !== before) {
						location.replace(welcome + "/");
						return;
					}
					again();
				})
				.catch(function () { clearTimeout(giveUp); again(); });
		}
		function again() {
			if (Date.now() - started > 90000) {
				var words = screen.querySelector("p");
				if (words) words.textContent = "OmniCore hasn't come back yet. If it was started by hand, start it again.";
			}
			setTimeout(look, 2000);
		}
		setTimeout(look, 3000);
	});

	// The welcome face's address, from any page (a theme's page may not
	// carry faceUrl)
	function faceUrlForReset(port) {
		var host = location.hostname;
		var codespace = host.match(/^(.*)-\\d+(\\.app\\.github\\.dev)$/);
		if (codespace) return location.protocol + "//" + codespace[1] + "-" + port + codespace[2];
		return location.protocol + "//" + host + ":" + port;
	}

})();
`;

const CLIENT_HTML = `${require("./ui-theme").styleTag(CLIENT_CSS)}<script>${CLIENT_SCRIPT}</script>`;

// For the tests: forget everything
function reset() {
	for (const client of clients) {
		try {
			client.res.end();
		} catch (error) {
			// Already gone
		}
	}
	clients.clear();
	stateListeners.length = 0;
	current = { state: "starting" };
	reconnect = null;
}

module.exports = {
	EVENTS_PATH,
	RECONNECT_SHOWN_MS,
	attach,
	setState,
	showReconnected,
	state,
	broadcastSetup,
	broadcastMode,
	broadcastReset,
	onState,
	CLIENT_HTML,
	CLIENT_CSS,
	CLIENT_SCRIPT,
	reset
};
