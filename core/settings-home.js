// core/settings-home.js
// The settings home (since v2): four tabs on one page, under a notch,
// picked with the island's wheel.
//
//   General      Setting up this machine: Location, Network and Security,
//                each a box opening a page of its own, Saved keys, and
//                Factory reset, glowing red (since 2.0.0's General tab;
//                Location Service and Place search were on it until then,
//                and are on the Location page now)
//   Appearance   Frosted glass, Background (with the Back button's
//                corner), Appearance Mode, Typography
//   Resources    What goes on the dashboards: Manage Faces, Installed
//                Resources, the Marketplace
//   About        OmniCore itself: its version and address, its updates
//                and release notes (System from 2.0.0's PIN step until
//                its General tab, with Network, Security and Factory reset
//                on it; /#system still arrives here)
//
// THE NOTCH AND THE ISLAND (since 2.0.0's test run)
//
// A black notch hangs from the top edge of the screen with "Settings" in
// it, shaped like a drop of water: its top corners curve outward into the
// edge, its bottom corners are round. It's the page's heading, so it reads
// the same over any background. Split the screen's width in three: the
// tip of the notch's right ear, where it meets the top edge, is on the
// first line, a third of the way across.
//
// Beside it, near the top right with some room above it, the island: two
// black pieces in a row.
//
//   the wheel           a pill with a ribbed drum turning inside it, like
//                       an old radio's tuning wheel, the four tab names
//                       printed round it. The one in the middle is the
//                       tab you're on. Where the pill's left end starts
//                       being straight is on the second line, two thirds
//                       of the way across.
//   the Wi-Fi circle    opens the Network page (a plain circle when
//                       OmniCore can't change the Wi-Fi here)
//
// The wheel and the strip of tabs below are one: turn the wheel (drag it,
// scroll on it, or Left and Right with it picked) and the strip moves with
// it; swipe the strip and the wheel turns. It clicks softly at each tab.
// It's drawn by the central theme (ui-theme.js, WHEEL_SCRIPT), like the PIN
// dial: its metal and light are its own, whatever the page's colours.
//
// The island is a tray of dark glass the two sit in (since 2.0.0's lit
// glass), lit by the same light as everything else on the page: the wheel
// sunk into a slot in it, the Wi-Fi circle a domed button.
//
// DEPTH (since 2.0.0's lit glass)
//
// With the Depth switch on (the Appearance tab; off to start with), the
// picture is far away, the boxes near and the island nearer still. Move
// the pointer across the screen, or tilt a phone, and they shift against
// each other, as if you were looking from another angle. As the wheel
// turns the strip, the boxes trail it a little and settle. Nothing moves
// with reduced motion.
//
// On a phone held upright (under 42em wide) the notch is in the middle of
// the top edge and the island floats at the bottom, above the home bar,
// where a thumb reaches it.
//
// THE MOVEMENT (sideways since the v2 test run)
//
// The four tabs lie side by side on one strip that scrolls sideways, never
// up and down. Each tab is at least a screen wide, and its boxes sit on a
// grid whose two rows fit the screen's height and whose columns go on to
// the right: a tab with more boxes than fit is wider, not taller. Only
// sideways movement moves the strip: a trackpad's sideways swipe, a tilt
// wheel, Shift and the wheel, a finger, and the Left and Right keys. The
// ordinary up and down wheel never changes tab: it scrolls whatever is
// under it (the release notes, a box with more in it than fits, a list)
// and stops there. (Until the v2 test run it turned sideways once that
// thing reached its end, and a box that ran out mid-scroll threw you into
// the next tab.) Scrolling on past a tab's end goes into the next one;
// the wheel turns to whichever
// tab is in the middle of the screen, and the address and the remembered
// tab follow. Let go between two tabs and the strip snaps: it glides on to
// the next tab the way it was going, or back if it was only nudged.
// Picking a tab on the wheel glides there (jumps, with reduced motion).
// The picture behind the page, when there is one, pans along, three
// quarters of a screen from one end of the strip to the other, so the
// glass crosses different parts of it and the blur shows.
//
// A box gets the height its row gives it. The two rows share the screen's
// height fairly: a row that needs less than half gets all it needs, so one
// tall box can't squeeze the other row to nothing. A box with more in it
// than fits (a short window, say) scrolls inside itself. A box with a
// search list open never cuts the list off.
//
// A phone held upright keeps one column of boxes up and down per tab,
// below the heading, and a sideways swipe changes tab, one whole tab at a
// time.
//
// The address follows the tab (/#appearance), and the last tab is
// remembered in this browser, so opening Settings again, or reloading it,
// starts on the same tab, without any movement.
//
// WITHOUT THE SCRIPT
//
// The four tabs are one long page, one after the other, each with its name
// above it, and the wheel is four plain links to them. Nothing is out of
// reach.

// The tabs, in the order they lie on the strip and round the wheel
//
// `centred`: the tab is only as tall as its boxes, in the middle of the
// screen, rather than filling the height (rows() below; the look is
// .pane-centred in ui-theme.js). Resources and About fill the screen on
// purpose: Resources' tiles in two even rows, About's release notes in
// what's left.
const TABS = [
	{ id: "general", label: "General", centred: true },
	{ id: "appearance", label: "Appearance", centred: true },
	{ id: "resources", label: "Resources" },
	{ id: "about", label: "About" }
];

// What the About tab was called from 2.0.0's PIN step until its General
// tab. An old link (/#system) or a browser that remembers it still
// arrives on About.
const OLD_TAB_IDS = { system: "about" };

// The icons for the boxes that open a page (General and Resources), the
// same way
const TILE_ICONS = {
	// A map pin
	location: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
	network:
		'<path d="M2.5 9a14 14 0 0 1 19 0"/><path d="M5.5 12.2a9.5 9.5 0 0 1 13 0"/><path d="M8.7 15.4a5 5 0 0 1 6.6 0"/>' +
		'<circle cx="12" cy="19" r="1.3" fill="currentColor" stroke="none"/>',
	faces: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
	marketplace: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
	installed: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
	security:
		'<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>' +
		'<circle cx="12" cy="15.5" r="1.3" fill="currentColor" stroke="none"/>',
	reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>'
};

function svg(paths, size) {
	return (
		`<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" ` +
		`stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`
	);
}

// The notch: the page's heading. page-motion.js looks for data-omni-notch
// to send it up before the page fades out.
function notchHtml() {
	return `
	<div class="notch" data-omni-notch><h1 class="notch-title">Settings</h1></div>`;
}

// The island: the wheel and the signal lamp, set into a board of walnut
// (since 2.0.0; a Wi-Fi circle in dark glass before). The wood is drawn on
// its .island-tray canvas by the central theme (TRAY_SCRIPT), and the lamp
// is the central theme's too (lampHtml).
//
// `status.network` is false when OmniCore can't change the Wi-Fi here:
// the lamp is then unlit, with an Ethernet port on it ("not supported"),
// and not a link to the Network page. Otherwise it starts unlit and the
// page asks how the Wi-Fi is (ISLAND_LAMP_SCRIPT), and the network
// stream changes it while the page is open (network-status.js).
//
// The wheel has two parts. Its drum (.wheel-drum) is drawn by the script,
// a slider for screen readers and the keyboard. Its links (.wheel-links)
// are for a browser without the script, which never sees the drum.
function islandHtml(status = {}) {
	const { lampHtml } = require("./ui-theme");
	const supported = status.network !== false;
	const resting = supported ? "unknown" : "not-supported";
	const lamp = lampHtml(resting).replace('<div class="omni-lamp"', `<div class="omni-lamp" data-resting="${resting}"`);
	const holder = supported
		? `<a class="island-lamp" href="/network" aria-label="Network">${lamp}</a>`
		: `<span class="island-lamp">${lamp}</span>`;
	return `
	<div class="island" data-omni-island>
		<canvas class="island-tray" aria-hidden="true"></canvas>
		<div class="island-wheel">
			<div class="wheel-drum" role="slider" tabindex="0" aria-label="Settings tab"
				aria-valuemin="0" aria-valuemax="${TABS.length - 1}" aria-valuenow="0" aria-valuetext="${TABS[0].label}"><canvas aria-hidden="true"></canvas></div>
			<nav class="wheel-links" aria-label="Settings sections">
				${TABS.map((tab) => `<a href="#${tab.id}" data-tab="${tab.id}">${tab.label}</a>`).join("")}
			</nav>
		</div>
		${holder}
	</div>`;
}

// The island's walnut and its lamp, once the page is open: the wood drawn
// (OmniTray), and the lamp set to how the Wi-Fi is now, from the Network
// page's own look at it (/network/now). That's what it goes back to after
// the network stream has shown something else for a while:
//
//   strong, medium, weak   the Wi-Fi's signal (its bars)
//   not-supported          OmniCore can't change the Wi-Fi here, or the
//                          server is on a cable with no Wi-Fi in use
//   no-internet            the internet's gone (the stream says so too)
const ISLAND_LAMP_SCRIPT = `
(function () {
	var island = document.querySelector("[data-omni-island]");
	if (!island) return;
	if (window.OmniTray) OmniTray.mount(island);
	var lamp = island.querySelector(".omni-lamp");
	if (!lamp || !window.OmniLamp || !window.fetch) return;
	if (lamp.getAttribute("data-resting") === "not-supported") return;

	fetch("/network/now", { credentials: "same-origin", cache: "no-store" })
		.then(function (response) { return response.ok ? response.json() : null; })
		.then(function (now) {
			if (!now) return;
			var card = now.card;
			var resting =
				!now.available || now.canChange === false ? "not-supported"
				: card && card.connected ? OmniLamp.fromBars(card.bars)
				: now.cable ? "not-supported"
				: "unknown";
			var was = lamp.getAttribute("data-resting");
			lamp.setAttribute("data-resting", resting);
			// Unless the stream is showing something else right now
			if (lamp.getAttribute("data-state") === was) OmniLamp.set(lamp, now.state === "no-internet" ? "no-internet" : resting);
		})
		.catch(function () {});
})();
`;

// A whole box on the Resources tab that is a link: its icon at the top,
// its name and a line under it at the foot. `attrs` is anything else the
// box needs (the Marketplace's has data-market-slides).
function tileHtml(href, icon, name, line, size, attrs) {
	return `
	<a class="segment clickable home-tile ${size}" href="${href}"${attrs ? " " + attrs : ""}>
		${svg(TILE_ICONS[icon], 30)}
		<span class="tile-text"><strong>${name}</strong><span>${line}</span></span>
	</a>`;
}

// The same box when it leads nowhere: a plain box, not a button, its line
// saying why (the Network box, when OmniCore can't change the Wi-Fi). The
// line is passed as plain text and escaped here.
function staticTileHtml(icon, name, line, size, attrs) {
	// "Wi-Fi" never broken across two lines
	const safe = String(line)
		.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]))
		.replace(/Wi-Fi/g, "Wi&#8209;Fi");
	return `
	<div class="segment home-tile home-tile-off ${size}"${attrs ? " " + attrs : ""}>
		${svg(TILE_ICONS[icon], 30)}
		<span class="tile-text"><strong>${name}</strong><span>${safe}</span></span>
	</div>`;
}

// The page: the notch and the island at the top, and the four tabs.
// `panes` holds each tab's boxes as HTML, by tab id; `status` is the
// island's (islandHtml above).
//
// The address (#appearance) points at a tab's heading, not the tab
// itself. With the script, those headings aren't shown, so the browser has
// nothing to jump to or focus, and the script picks the tab; without it,
// they're where the wheel's links jump to on the long page.
function homeHtml(panes, status) {
	return `
	<script>${STARTING_TAB_SCRIPT}</script>
	<header class="home-head">${notchHtml()}${islandHtml(status)}
	</header>
	<div class="home-panes"${status && status.depth ? ' data-depth="on"' : ""}>
		<div class="home-track">
			${TABS.map(
				(tab) => `
			<section class="home-pane${tab.centred ? " pane-centred" : ""}" data-pane="${tab.id}" aria-label="${tab.label}">
				<h2 class="pane-title" id="${tab.id}">${tab.label}</h2>
				<div class="home-bento">${panes[tab.id] || ""}</div>
			</section>`
			).join("")}
		</div>
	</div>`;
}

// Runs before the tabs are drawn, so the page opens on the right tab with
// no movement and no flash of the long page: which tab (the address, or
// the one remembered, or General), and the tabbed layout itself.
const STARTING_TAB_SCRIPT = `
(function () {
	var ids = ${JSON.stringify(TABS.map((tab) => tab.id))};
	var old = ${JSON.stringify(OLD_TAB_IDS)};
	var root = document.documentElement;
	var wanted = location.hash.slice(1);
	if (old[wanted]) {
		wanted = old[wanted];
		history.replaceState(null, "", "#" + wanted);
	}
	if (ids.indexOf(wanted) === -1) {
		try { wanted = localStorage.getItem("omnicore-settings-tab") || ""; } catch (error) { wanted = ""; }
		if (old[wanted]) wanted = old[wanted];
	}
	var index = Math.max(0, ids.indexOf(wanted));
	root.classList.add("home-tabs", "home-still");
	root.style.setProperty("--tab", index);
	root.setAttribute("data-tab", ids[index]);
})();
`;

// The tabs at work: the strip scrolling sideways (snapping, the wheel,
// the Left and Right keys, the tab in view), the address, the remembered
// tab, the picture panning, boxes that scroll inside themselves, and the
// notch and the island going up as the page fades out (page-motion.js says
// when). The wheel itself is drawn by the central theme (OmniWheel, in
// ui-theme.js's WHEEL_SCRIPT); this tells it where the strip is, and moves
// the strip when it's turned.
const HOME_SCRIPT = `
(function () {
	var ids = ${JSON.stringify(TABS.map((tab) => tab.id))};
	var OLD_TABS = ${JSON.stringify(OLD_TAB_IDS)};
	var labels = ${JSON.stringify(TABS.map((tab) => tab.label))};
	var root = document.documentElement;
	var strip = document.querySelector(".home-panes");
	var panes = Array.prototype.slice.call(document.querySelectorAll("[data-pane]"));
	var notch = document.querySelector(".notch");
	var island = document.querySelector(".island");
	var drum = document.querySelector(".wheel-drum");
	var wide = window.matchMedia("(min-width: 42.01em)");
	var still = window.matchMedia("(prefers-reduced-motion: reduce)");
	var current = null;
	var wheel = null;

	function paneOf(id) {
		return document.querySelector('[data-pane="' + id + '"]');
	}

	// The wheel, the address and the remembered tab follow the tab in view
	function mark(id) {
		if (id === current || ids.indexOf(id) === -1) return;
		current = id;
		root.setAttribute("data-tab", id);
		root.style.setProperty("--tab", ids.indexOf(id));
		if (drum) {
			drum.setAttribute("aria-valuenow", ids.indexOf(id));
			drum.setAttribute("aria-valuetext", labels[ids.indexOf(id)]);
		}
		try { localStorage.setItem("omnicore-settings-tab", id); } catch (error) {}
		if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
	}

	// Go to a tab: glide there, or jump (opening the page, reduced motion)
	function show(id, moving) {
		var pane = paneOf(id);
		if (!pane) return;
		gliding = moving && !still.matches;
		started = null;
		strip.scrollTo({ left: pane.offsetLeft, behavior: gliding ? "smooth" : "auto" });
		mark(id);
	}

	// SNAPPING (wide screens; a phone's own scroll snapping does it there).
	// The strip moves freely while a finger, a trackpad or a tilt wheel
	// pushes it sideways. Once it stops between two tabs, it glides on to the next
	// tab the way it was going, or back if it hardly moved (a nudge).
	var gliding = false;   // our own glide, not the person's
	var started = null;    // where the person's push began
	var heading = 0;       // which way they pushed: 1 right, -1 left
	var lastLeft = 0;
	var holding = false;   // a finger still on the screen
	var resting = null;
	var NUDGE = 48;

	// Where the strip can rest: the start of each tab, and its end too if
	// a tab is wider than the screen (anywhere in between is fine there)
	function stops() {
		var list = [];
		panes.forEach(function (pane) {
			var start = pane.offsetLeft;
			var end = Math.max(start, start + pane.offsetWidth - strip.clientWidth);
			list.push([start, end]);
		});
		return list;
	}

	function settle() {
		resting = null;
		if (!wide.matches || holding) return;
		var left = strip.scrollLeft;
		var points = [];
		var inside = stops().some(function (stop) {
			points.push(stop[0], stop[1]);
			return left >= stop[0] - 2 && left <= stop[1] + 2;
		});
		var from = started;
		started = null;
		gliding = false;
		if (inside) return;

		points.sort(function (a, b) { return a - b; });
		var target;
		if (from === null || Math.abs(left - from) < NUDGE) {
			// A nudge, or a glide that was cut short: the nearest place
			target = points.reduce(function (best, point) {
				return Math.abs(point - left) < Math.abs(best - left) ? point : best;
			}, points[0]);
		} else if (heading > 0) {
			target = points.filter(function (point) { return point > left; })[0];
			if (target === undefined) target = points[points.length - 1];
		} else {
			target = points.filter(function (point) { return point < left; }).pop();
			if (target === undefined) target = points[0];
		}

		gliding = !still.matches;
		strip.scrollTo({ left: target, behavior: gliding ? "smooth" : "auto" });
	}

	// Wait for the strip to be still for a moment before snapping
	function settleSoon() {
		clearTimeout(resting);
		resting = setTimeout(settle, 140);
	}

	// The person moved it (not our glide): remember where from and which
	// way
	function pushed(from, by) {
		// They took over in the middle of a glide: stop it where it is
		if (gliding) strip.scrollTo({ left: from, behavior: "instant" });
		gliding = false;
		if (started === null) started = from;
		if (by) heading = by > 0 ? 1 : -1;
	}

	strip.addEventListener("touchstart", function () { holding = true; gliding = false; }, { passive: true });
	["touchend", "touchcancel"].forEach(function (name) {
		strip.addEventListener(name, function () { holding = false; settleSoon(); }, { passive: true });
	});

	// The tab under the middle of the screen
	function inView() {
		var middle = strip.scrollLeft + strip.clientWidth / 2;
		var found = ids[0];
		panes.forEach(function (pane) {
			if (pane.offsetLeft <= middle) found = pane.getAttribute("data-pane");
		});
		return found;
	}

	// The picture pans along: 0 at the start of the strip, 1 at its end.
	// Set on the picture itself, the only thing that uses it, and never on
	// the page: this runs on every frame while the strip moves, and a
	// variable set on the page makes the browser work out the styles of
	// everything on it again each time (until 2.0.0's lit glass made that
	// heavy enough to feel, it was set on the page). The stylesheet
	// registers --pan as not passed down, for the same reason. Looked up
	// each time, as a new background replaces the picture.
	function pan() {
		var most = strip.scrollWidth - strip.clientWidth;
		var picture = document.querySelector(".omni-backdrop");
		if (picture) picture.style.setProperty("--pan", most > 0 ? (strip.scrollLeft / most).toFixed(4) : "0");
	}

	// The two rows of a tab share its height fairly. Each row is measured
	// at the height its boxes want. If both fit, the first gets what it
	// wants and the second the rest. If not, a row that wants less than
	// half gets all it wants, and the other row the rest; if both want
	// more than half, they get half each. So one tall box can't squeeze
	// the other row down to nothing. (Resources has its own even rows.)
	//
	// A tab with a third row (General had one, kept empty for later, until
	// 2.0.0's test run; About's release notes were one until its General
	// tab): the first two get what they want
	// and the third the rest, as long as that leaves it at least 4em.
	// When it doesn't, the third row's boxes step aside (hidden: they're
	// only room kept for later), a box three rows tall is two
	// (--tall-rows), and the first two share the height as above.
	function rows(bento) {
		var first = bento.querySelectorAll(":scope > .row1");
		var second = bento.querySelectorAll(":scope > .row2");
		var third = bento.querySelectorAll(":scope > .row3");
		// A tab of tiles keeps its own rows (Resources), unless it's a
		// centred one (General): that's measured like any other
		var tiles = bento.querySelector(".home-tile") && !bento.parentElement.classList.contains("pane-centred");
		if (!wide.matches || !first.length || !second.length || tiles) {
			if (bento.style.getPropertyValue("--rows")) bento.style.removeProperty("--rows");
			bento.style.removeProperty("--tall-rows");
			third.forEach(function (box) { box.hidden = false; });
			return;
		}

		// A centred tab (General, Appearance) is only as tall as its boxes
		var pane = bento.parentElement;
		var centred = pane.classList.contains("pane-centred");

		// Measure: for a moment, every box its own natural height
		bento.classList.add("measuring");
		if (centred) bento.classList.remove("home-fill");
		var want1 = 0;
		var want2 = 0;
		first.forEach(function (box) { want1 = Math.max(want1, box.offsetHeight); });
		second.forEach(function (box) { want2 = Math.max(want2, box.offsetHeight); });
		var whole = bento.offsetHeight;
		bento.classList.remove("measuring");

		var gap = parseFloat(getComputedStyle(bento).rowGap) || 0;

		// A centred tab that fits: each box as tall as what's in it, the
		// boxes of a row ending level with each other (the tallest decides),
		// and the whole tab in the middle of the screen. Only when it's
		// taller than the screen does it fill the height (home-fill), the
		// rows sharing it as below.
		if (centred) {
			var padding = getComputedStyle(pane);
			var space = pane.clientHeight - parseFloat(padding.paddingTop) - parseFloat(padding.paddingBottom);
			// While measuring there's a third, empty row: its gap isn't the tab's
			if (!third.length) whole -= gap;
			if (whole <= space) {
				if (bento.style.getPropertyValue("--rows")) bento.style.removeProperty("--rows");
				// In the middle of the screen, not just of the room the tab has:
				// there's more kept free above (the notch and the island) than
				// below, so it's lifted by half the difference, as far as its
				// room allows (--lift)
				var edges = pane.getBoundingClientRect();
				var above = edges.top + parseFloat(padding.paddingTop);
				var below = window.innerHeight - edges.bottom + parseFloat(padding.paddingBottom);
				var spare = (space - whole) / 2;
				var lift = Math.round(Math.max(-spare, Math.min(spare, (above - below) / 2)));
				if (pane.style.getPropertyValue("--lift") !== lift + "px") pane.style.setProperty("--lift", lift + "px");
				return;
			}
			pane.style.removeProperty("--lift");
			bento.classList.add("home-fill");
		}

		var value;
		if (third.length) {
			var least = 4 * (parseFloat(getComputedStyle(bento).fontSize) || 16);
			var fits = bento.clientHeight - 2 * gap - want1 - want2 >= least;
			third.forEach(function (box) { box.hidden = !fits; });
			if (fits) bento.style.removeProperty("--tall-rows");
			else bento.style.setProperty("--tall-rows", "2");
			if (fits) value = Math.floor(want1) + "px " + Math.floor(want2) + "px minmax(0, 1fr)";
		}

		if (!value) {
			var room = bento.clientHeight - gap;
			var half = room / 2;
			var top;
			if (want1 + want2 <= room || want1 <= half) top = want1;
			else if (want2 <= half) top = room - want2;
			else top = half;
			value = Math.max(0, Math.floor(top)) + "px minmax(0, 1fr)";
		}

		if (bento.style.getPropertyValue("--rows") !== value) bento.style.setProperty("--rows", value);
	}

	// Rows shared out, then a box with more in it than its place on the
	// grid has room for scrolls inside itself. A box with a search list
	// open is left alone: the list floats over the page, outside the box,
	// and isn't more for the box to hold. While the boxes are measured the
	// page is marked html.fitting, which takes the hidden explanation
	// bubbles (an info tip's, waiting under its icon) out of the page: the
	// browser counted one as more in the box, so a box with a tip near its
	// foot scrolled though nothing in it was cut off (until 2.0.0's
	// Appearance tab).
	function fit() {
		document.querySelectorAll(".home-bento").forEach(rows);
		root.classList.add("fitting");
		document.querySelectorAll(".home-bento > .segment").forEach(function (box) {
			if (box.classList.contains("float-open")) return;
			box.classList.remove("box-scroll");
			if (wide.matches && box.scrollHeight > box.clientHeight + 1) box.classList.add("box-scroll");
		});
		root.classList.remove("fitting");
	}

	var waiting = false;
	function soon(work) {
		if (waiting) return;
		waiting = true;
		requestAnimationFrame(function () {
			waiting = false;
			work();
		});
	}

	strip.addEventListener("scroll", function () {
		// A trackpad's sideways swipe or a finger moves the strip itself
		var left = strip.scrollLeft;
		if (!gliding && left !== lastLeft) pushed(lastLeft, left - lastLeft);
		lastLeft = left;
		settleSoon();

		soon(function () {
			pan();
			mark(inView());
		});
		// The wheel turns with the strip, frame by frame
		if (wheel) wheel.set(position());
	}, { passive: true });

	// The up and down wheel never changes tab: it scrolls whatever is under
	// it (the release notes, a box with more in it than fits) and stops
	// there. Only sideways movement moves the strip: a trackpad's sideways
	// swipe, a tilt wheel, Shift and the wheel (the browser turns that
	// sideways by itself), a finger. The scroll listener above sees it and
	// snapping finishes the move.

	// A sideways push in the middle of one of our glides takes over from it
	strip.addEventListener("wheel", function (event) {
		if (!gliding) return;
		if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey) {
			gliding = false;
			started = null;
			strip.scrollTo({ left: strip.scrollLeft, behavior: "instant" });
		}
	}, { passive: true });

	// Left and Right change tab, unless they're busy doing something else:
	// typing, a slider, a list, a pop-up, or with a modifier key held
	function busy(event) {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return true;
		var target = event.target;
		if (target && target.closest) {
			if (target.closest("input, textarea, select, [contenteditable], [role=slider], [role=listbox], [role=tablist]")) return true;
		}
		return !!document.querySelector(".modal-backdrop:not([hidden])");
	}

	document.addEventListener("keydown", function (event) {
		if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
		if (event.defaultPrevented || busy(event)) return;
		var next = ids.indexOf(current) + (event.key === "ArrowRight" ? 1 : -1);
		if (next < 0 || next >= ids.length) return;
		event.preventDefault();
		show(ids[next], true);
	});

	// A link to /#about from somewhere else on the page, or the browser's
	// own going back between tabs (an old /#system arrives on About)
	window.addEventListener("hashchange", function () {
		var id = location.hash.slice(1);
		if (OLD_TABS[id]) id = OLD_TABS[id];
		if (ids.indexOf(id) !== -1 && id !== current) show(id, true);
	});

	// A new window size: the tab in view stays in view, boxes are measured
	// again
	window.addEventListener("resize", function () {
		soon(function () {
			var id = current;
			current = null;
			show(id || ids[0], false);
			fit();
			pan();
		});
	});

	// Something in a box opened or closed (Set it myself, a warning, a
	// list): measure again
	new MutationObserver(function () { soon(fit); }).observe(strip, {
		subtree: true,
		childList: true,
		attributes: true,
		attributeFilter: ["hidden", "style"]
	});

	// Or something in a box changed size (the text size, a font that
	// arrived late, a longer line of text)
	if (window.ResizeObserver) {
		var sizes = new ResizeObserver(function () { soon(fit); });
		document.querySelectorAll(".home-bento > .segment").forEach(function (box) {
			sizes.observe(box);
			Array.prototype.forEach.call(box.children, function (part) { sizes.observe(part); });
		});
	}
	if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { soon(fit); });

	// Leaving: the notch and the island go up, then the page fades
	window.addEventListener("omnicore:leaving", function () {
		notch.classList.add("notch-up");
		if (island) island.classList.add("island-up");
	});
	window.addEventListener("omnicore:stayed", function () {
		notch.classList.remove("notch-up");
		if (island) island.classList.remove("island-up");
	});

	// THE WHEEL
	//
	// Where the strip is, in tabs: 0 at General's start, 1 at Appearance's,
	// and so on, with what's between them in between. A tab wider than the
	// screen takes longer to turn past.
	function position() {
		var left = strip.scrollLeft;
		var last = panes.length - 1;
		for (var i = 0; i < last; i++) {
			var from = panes[i].offsetLeft;
			var to = panes[i + 1].offsetLeft;
			if (left < to) return i + Math.max(0, (left - from) / Math.max(1, to - from));
		}
		return last;
	}

	// The other way: where the strip goes for a turn of the wheel
	function leftAt(at) {
		var last = panes.length - 1;
		at = Math.max(0, Math.min(last, at));
		var i = Math.min(last - 1, Math.floor(at));
		if (i < 0) return 0;
		var from = panes[i].offsetLeft;
		var to = panes[i + 1] ? panes[i + 1].offsetLeft : from;
		return from + (to - from) * (at - i);
	}

	var unturning = null;
	if (drum && window.OmniWheel) {
		wheel = OmniWheel.mount(drum, labels, {
			// Turned: the strip follows at once, with no snapping of its own
			// while the wheel is held (a phone's scroll snapping would pull
			// it back to a tab under the finger)
			turn: function (at) {
				gliding = false;
				holding = true;
				clearTimeout(resting);
				clearTimeout(unturning);
				root.classList.add("wheel-turning");
				strip.scrollTo({ left: leftAt(at), behavior: "instant" });
			},
			// Let go: on to the tab it was flicked towards, or the nearest
			release: function (at, flick) {
				holding = false;
				var to = Math.round(at + flick);
				show(ids[Math.max(0, Math.min(ids.length - 1, to))], true);
				// The strip's own snapping back once it's there
				unturning = setTimeout(function () { root.classList.remove("wheel-turning"); }, still.matches ? 0 : 700);
			},
			// Left, Right, Home and End with the wheel picked
			step: function (by) {
				var at = ids.indexOf(current);
				var to = by === "home" ? 0 : by === "end" ? ids.length - 1 : at + by;
				if (to >= 0 && to < ids.length && to !== at) show(ids[to], true);
			}
		});
	}

	// Without the drum (an old browser), its links still pick a tab
	document.querySelectorAll(".wheel-links [data-tab]").forEach(function (link) {
		link.addEventListener("click", function (event) {
			event.preventDefault();
			show(link.getAttribute("data-tab"), true);
		});
	});

	show(root.getAttribute("data-tab") || ids[0], false);
	fit();
	pan();
	if (wheel) wheel.set(position(), true);
	requestAnimationFrame(function () {
		requestAnimationFrame(function () {
			root.classList.remove("home-still");
		});
	});
})();

// DEPTH
//
// The picture far away, the glass near: look at the page from another
// angle and they shift against each other. Where you're looking from is
// the pointer's place on the screen, or, on a phone, how it's tilted. As
// the strip moves, the boxes trail it a little, then settle. Only while
// the Depth switch on the Appearance tab is on (the strip's data-depth
// when the page is drawn; window.omniDepth(true or false) as it's
// switched), and never with reduced motion.
//
// It's kept light: three things move (the picture, the strip of boxes
// and the island), each by its own --shift-x and --shift-y, which the
// stylesheet registers as not passed down (@property), so moving one
// never makes the browser work the rest of the page out again. The
// shadows stay where they are. Nothing runs once everything has settled.
// What it can't avoid is the glass blurring what's behind it again as it
// moves.
(function () {
	var root = document.documentElement;
	var strip = document.querySelector(".home-panes");
	var still = window.matchMedia("(prefers-reduced-motion: reduce)");
	if (!strip) return;
	var track = strip.querySelector(".home-track");
	var island = document.querySelector(".island");
	var picture = function () { return document.querySelector(".omni-backdrop"); };

	var on = false;
	var want = { x: 0, y: 0 };   // where we're looking from: -1 to 1 each way
	var now = { x: 0, y: 0 };    // where it's drawn, easing towards want
	var lag = 0;                 // how far the boxes trail the strip, in px
	var lastLeft = strip.scrollLeft;
	var frame = null;

	function place(element, x, y) {
		if (!element) return;
		element.style.setProperty("--shift-x", x.toFixed(2) + "px");
		element.style.setProperty("--shift-y", y.toFixed(2) + "px");
	}
	function draw() {
		frame = null;
		if (!on) return;
		// A little of the way there each frame, so it glides
		now.x += (want.x - now.x) * 0.08;
		now.y += (want.y - now.y) * 0.08;
		lag *= 0.86;
		place(picture(), now.x * 16, now.y * 12);
		place(track, now.x * -5 + lag, now.y * -4);
		place(island, now.x * -7, now.y * -5);
		if (Math.abs(want.x - now.x) > 0.002 || Math.abs(want.y - now.y) > 0.002 || Math.abs(lag) > 0.05) wake();
	}
	function wake() {
		if (on && !frame) frame = requestAnimationFrame(draw);
	}

	// Turned on or off (html.depth); off, everything back where it was
	function turn(wanted) {
		on = Boolean(wanted) && !still.matches;
		root.classList.toggle("depth", on);
		if (!on) {
			if (frame) cancelAnimationFrame(frame);
			frame = null;
			want.x = want.y = now.x = now.y = lag = 0;
			[picture(), track, island].forEach(function (element) {
				if (element) {
					element.style.removeProperty("--shift-x");
					element.style.removeProperty("--shift-y");
				}
			});
		}
	}
	window.omniDepth = turn;
	turn(strip.getAttribute("data-depth") === "on");

	// A mouse or a pen: its place on the screen. (A finger only taps and
	// swipes; it doesn't hover.)
	window.addEventListener("pointermove", function (event) {
		if (!on || event.pointerType === "touch") return;
		want.x = (event.clientX / window.innerWidth - 0.5) * 2;
		want.y = (event.clientY / window.innerHeight - 0.5) * 2;
		wake();
	}, { passive: true });
	document.documentElement.addEventListener("pointerleave", function () {
		want.x = want.y = 0;
		wake();
	});

	// A phone: how it's tilted, from however it was held to start with,
	// which slowly becomes the new "straight on" so holding it at another
	// angle for a while doesn't leave everything shifted
	var rest = null;
	window.addEventListener("deviceorientation", function (event) {
		if (!on || event.gamma === null || event.beta === null) return;
		if (!rest) rest = { x: event.gamma, y: event.beta };
		rest.x += (event.gamma - rest.x) * 0.01;
		rest.y += (event.beta - rest.y) * 0.01;
		want.x = Math.max(-1, Math.min(1, (event.gamma - rest.x) / 20));
		want.y = Math.max(-1, Math.min(1, (event.beta - rest.y) / 20));
		wake();
	});
	// An iPhone shares its tilt only once asked, and only asks after a
	// tap: the first time the wheel is touched with depth on
	var wheel = document.querySelector(".island-wheel");
	if (wheel && window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") {
		wheel.addEventListener("touchend", function ask() {
			if (!on) return;
			wheel.removeEventListener("touchend", ask);
			DeviceOrientationEvent.requestPermission().catch(function () {});
		});
	}

	// The strip moving (the wheel, a swipe): the boxes trail it by a
	// little of how far it went, never more than 18px
	strip.addEventListener("scroll", function () {
		var left = strip.scrollLeft;
		if (on) lag = Math.max(-18, Math.min(18, lag + (left - lastLeft) * 0.25));
		lastLeft = left;
		wake();
	}, { passive: true });
})();
`;

// The Marketplace tile's pictures: the banner of each registry OmniCore
// reads (the built-in one, then any added under Sources), one after the
// other, crossfading every six seconds behind the tile's name. One banner
// stays still; none, or none that load, and the tile is as it always was.
// Asked for once the page is open, so a slow registry never holds Settings
// up. With reduced motion only the first one shows, and nothing changes
// while the page isn't being looked at.
const MARKET_TILE_SCRIPT = `
(function () {
	var tile = document.querySelector("[data-market-slides]");
	if (!tile || !window.fetch) return;
	var still = window.matchMedia("(prefers-reduced-motion: reduce)");

	fetch("/marketplace/banners", { credentials: "same-origin" })
		.then(function (response) { return response.ok ? response.json() : []; })
		.then(function (banners) {
			if (!Array.isArray(banners) || !banners.length) return;

			var holder = document.createElement("span");
			holder.className = "tile-slides";
			holder.setAttribute("aria-hidden", "true");
			var pictures = [];

			banners.forEach(function (banner) {
				if (!banner || typeof banner.src !== "string" || banner.src.indexOf("/marketplace/") !== 0) return;
				var picture = new Image();
				picture.alt = "";
				picture.decoding = "async";
				picture.addEventListener("load", function () {
					// The first picture to arrive shows; the tile goes dark
					// behind its text only once there's a picture to see
					if (!holder.querySelector(".on")) picture.classList.add("on");
					tile.classList.add("has-slides");
				});
				picture.addEventListener("error", function () {
					var at = pictures.indexOf(picture);
					if (at !== -1) pictures.splice(at, 1);
					picture.remove();
					if (!pictures.length) tile.classList.remove("has-slides");
				});
				picture.src = banner.src;
				holder.appendChild(picture);
				pictures.push(picture);
			});

			tile.insertBefore(holder, tile.firstChild);

			setInterval(function () {
				if (still.matches || document.hidden) return;
				var ready = pictures.filter(function (picture) { return picture.complete && picture.naturalWidth; });
				if (ready.length < 2) return;
				var showing = holder.querySelector(".on");
				var next = ready[(ready.indexOf(showing) + 1) % ready.length];
				if (showing) showing.classList.remove("on");
				next.classList.add("on");
			}, 6000);
		})
		.catch(function () {});
})();
`;

// The look. Added to the admin face's own styles.

module.exports = {
	ISLAND_LAMP_SCRIPT,
	TABS,
	HOME_SCRIPT,
	STARTING_TAB_SCRIPT,
	notchHtml,
	islandHtml,
	tileHtml,
	staticTileHtml,
	MARKET_TILE_SCRIPT,
	homeHtml
};
