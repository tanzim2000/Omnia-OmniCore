// test/location-page.test.js
// In short: The Location page: three columns round a globe
//
// The Location page (unreleased, after 2.0.2). See core/location-page.js,
// GLOBE_SCRIPT in core/ui-theme.js and nameAt in core/place-search.js.
//
//   - Three columns: Where OmniCore is, the window onto the globe, and
//     Place search with Change place under it, shut until it's asked for;
//     Enter coordinates under the globe, shut too
//   - The place's card says whether it was set by hand (with Rename and
//     Change place) or worked out (with Look again); off, there's none
//   - Place search says its two services in short, for when it's folded,
//     and Try a city search opens the same box, to try them out
//   - The globe is drawn from OmniCore's own map and code, both served by
//     it, and where they come from is written down
//   - Typed coordinates are named by Nominatim, sent only the two numbers;
//     nothing usable sent, or no answer, is no name (the page then uses
//     its map), and an answer is kept
//   - Nothing on the page reloads it: Look again, Automatically and the
//     switch change it in place, and Look again really asks again

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const { resetState, waitForPort, signIn } = helpers;
const { writeSettings } = require("../core/settings-store");
const placeSearch = require("../core/place-search");
const theme = require("../core/ui-theme");

const ADMIN = 3000;
const ASSETS = path.join(__dirname, "..", "core", "ui-assets");
let cookie;

async function get(address) {
	const response = await fetch(`http://127.0.0.1:${ADMIN}${address}`, { headers: { cookie } });
	return { status: response.status, response, text: await response.text() };
}

// Every inline script on a page, run through the parser
function assertScriptsParse(html) {
	for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
		assert.doesNotThrow(() => new Function(match[1]), "a script on the page doesn't parse");
	}
}

test.before(async () => {
	resetState();
	require("../core/admin-face")();
	await waitForPort(ADMIN);
	cookie = await signIn(ADMIN);
});

test.after(() => placeSearch.setRequestForTests(null));

// --- The page -------------------------------------------------------------------

test("three columns: Where OmniCore is, the globe, and Place search", async () => {
	writeSettings({ locationEnabled: true, locationMode: "manual", locationLabel: "Regina, Saskatchewan, Canada", latitude: 50.4452, longitude: -104.6189 });
	const { status, text } = await get("/location");
	assert.equal(status, 200);

	assert.match(text, /<body class="settings-page location-page">/, "one screen, nothing to scroll");
	const where = text.indexOf('class="segment location-where"');
	const globe = text.indexOf('class="globe-window"');
	const search = text.indexOf('id="place-search"');
	assert.ok(where > -1 && where < globe && globe < search, "in that order");

	assert.ok(text.includes('<script src="/omni-ui/globe-lib.js"></script>'), "the globe's code, from OmniCore");
	assert.ok(text.includes(theme.GLOBE_SCRIPT), "the globe element");
	assert.ok(text.includes('<canvas class="globe-canvas" aria-hidden="true"></canvas>'));
	assert.ok(text.includes('<div class="globe-tag" aria-live="polite">'), "its name is said when it changes");

	// The boxes that slide in are shut, and out of reach, until asked for
	assert.ok(text.includes('<div class="segment globe-coords slide-in" id="coords-box" inert>'));
	assert.ok(text.includes('<div class="segment place-change slide-in" id="place-change" inert>'));
	assert.ok(text.includes('<button type="button" class="glass glass-block" id="enter-coords" aria-pressed="false">Enter coordinates</button>'), "a button, not a link");
	assert.ok(!text.includes('id="label"'), "no box for a place name: it's named for you");

	assertScriptsParse(text);
	assert.ok(text.includes("omniSave(useButton"), "Use this place is a Save button");
});

test("the place's card: set by hand, worked out, or none", async () => {
	writeSettings({ locationEnabled: true, locationMode: "manual", locationLabel: "Regina, Saskatchewan, Canada", latitude: 50.4452, longitude: -104.6189 });
	let text = (await get("/location")).text;
	assert.ok(text.includes('<div class="inset-label" id="place-kind">SET BY YOU</div>'));
	assert.ok(text.includes('<span id="place-name">Regina, Saskatchewan, Canada</span><span class="coords" id="place-coords">50.445, -104.619</span>'));
	assert.ok(text.includes('<button type="button" class="glass" id="rename-place">Rename</button>'), "a place set by hand can be renamed");
	assert.ok(text.includes('id="change-place">Change place</button>'));
	assert.ok(text.includes('id="look-again" hidden>'));

	// Worked out (and here, with no network, not found)
	writeSettings({ locationMode: "auto" });
	text = (await get("/location")).text;
	assert.ok(text.includes('id="place-kind">WORKED OUT</div>'));
	assert.ok(text.includes('id="rename-place" hidden>'), "nothing to rename");
	assert.ok(text.includes('id="change-place" hidden>'));
	assert.ok(text.includes('id="look-again">Look again</button>'));
	assert.ok(text.includes('"manual":{"name":"Regina, Saskatchewan, Canada"'), "the place set by hand is kept for Set it myself");

	// Off: no choice and no card
	writeSettings({ locationEnabled: false });
	text = (await get("/location")).text;
	assert.ok(text.includes('<div class="tabs" id="location-mode-tabs" hidden>'));
	assert.ok(text.includes('<div class="inset" id="place-card" hidden>'));
	assert.ok(!text.includes(' checked>\n\t\t\t\t\t<span>Let OmniCore know'), "the switch is off");
});

test("Place search: its services in short for when it's folded, and a search to try", async () => {
	writeSettings({ placeSearchPrimary: "open-meteo", placeSearchSecondary: "nominatim" });
	const text = (await get("/location")).text;
	assert.ok(text.includes('<p class="place-search-summary" id="place-summary" aria-hidden="true">Open-Meteo, then Nominatim</p>'), "no (OpenStreetMap)");
	assert.ok(text.indexOf('class="place-search-full"') < text.indexOf('id="try-open"'));
	assert.ok(text.includes('if (tryOpen) tryOpen.addEventListener("click", function () { open(true); });'), "the same box, to try");
});

// --- The globe's map and code ------------------------------------------------------

test("the globe: OmniCore's own map and code, served by it, with where they're from", async () => {
	const map = await get("/omni-ui/world-110m.json");
	assert.equal(map.status, 200);
	const world = JSON.parse(map.text);
	assert.equal(world.objects.countries.geometries.length, 177, "Natural Earth's countries");
	assert.ok(!world.objects.land, "only the countries");

	const code = await get("/omni-ui/globe-lib.js");
	assert.equal(code.status, 200);
	assert.match(code.response.headers.get("content-type"), /javascript/);
	assert.ok(code.text.includes("Permission to use, copy, modify, and/or distribute this software"), "the ISC notice kept");
	assert.ok(code.text.includes("OmniGlobeLib"));

	const sources = fs.readFileSync(path.join(ASSETS, "SOURCES.md"), "utf-8");
	assert.match(sources, /naturalearthdata\.com/);
	assert.match(sources, /github\.com\/d3\/d3-geo/);
	assert.match(sources, /github\.com\/topojson\/topojson-client/);

	// The element fetches the map from OmniCore, and from nowhere else
	assert.ok(theme.GLOBE_SCRIPT.includes('fetch("/omni-ui/world-110m.json")'));
	assert.ok(!/https?:\/\//.test(theme.GLOBE_SCRIPT), "no address outside OmniCore");
	for (const part of ["show: show", "squeeze: squeeze", "countryAt: function", "ready: ready"]) {
		assert.ok(theme.GLOBE_SCRIPT.includes(part), part);
	}
});

// --- Naming typed coordinates ------------------------------------------------------

test("typed coordinates: Nominatim is sent only the two numbers, and names the town", async () => {
	const asked = [];
	placeSearch.setRequestForTests(async (url) => {
		asked.push(url);
		return { status: 200, data: { name: "Regina", address: { city: "Regina", state: "Saskatchewan", country: "Canada" } } };
	});

	const { text } = await get("/location/name?latitude=50.44521&longitude=-104.61891");
	assert.deepEqual(JSON.parse(text), {
		name: "Regina",
		country: "Canada",
		credit: { text: "Search by Nominatim", url: "https://nominatim.org/", osm: { text: "© OpenStreetMap contributors", url: "https://www.openstreetmap.org/copyright" } }
	});
	assert.equal(asked.length, 1);
	const sent = new URL(asked[0]);
	assert.equal(sent.origin + sent.pathname, "https://nominatim.openstreetmap.org/reverse");
	assert.equal(sent.searchParams.get("lat"), "50.4452");
	assert.equal(sent.searchParams.get("lon"), "-104.6189");
	assert.deepEqual([...sent.searchParams.keys()].sort(), ["accept-language", "format", "lat", "lon", "zoom"], "nothing else about OmniCore");

	// The same point again: the answer kept, nothing sent
	await get("/location/name?latitude=50.44521&longitude=-104.61891");
	assert.equal(asked.length, 1);
});

test("typed coordinates: nothing usable, nothing there, or no answer is no name", async () => {
	const asked = [];
	placeSearch.setRequestForTests(async (url) => {
		asked.push(url);
		if (url.includes("lat=-15.0000")) return { status: 200, data: { error: "Unable to geocode" } };
		throw new Error("unreachable");
	});

	for (const bad of ["latitude=95&longitude=0", "latitude=&longitude=10", "latitude=north&longitude=10", "latitude=10&longitude=200"]) {
		assert.deepEqual(JSON.parse((await get("/location/name?" + bad)).text), { name: null }, bad);
	}
	assert.equal(asked.length, 0, "nothing usable: nothing sent");

	assert.deepEqual(await placeSearch.nameAt(-15, -30), { name: null }, "out at sea");
	assert.deepEqual(await placeSearch.nameAt(10, 10), { name: null }, "Nominatim couldn't be reached");
	assert.equal(asked.length, 2);

	// The page then names it from its own map
	const page = (await get("/location")).text;
	assert.ok(page.includes('"Somewhere in " + country : "Out at sea"'));
});

// --- Nothing reloads the page ------------------------------------------------

// The page's own script, as it's sent
async function pageScript() {
	const text = (await get("/location")).text;
	const scripts = [...text.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
	return scripts.find((script) => script.includes("look-again")) || "";
}

test("Look again, Automatically and the switch change the page in place, never reloading it", async () => {
	writeSettings({ locationEnabled: true, locationMode: "auto" });
	const script = await pageScript();
	assert.ok(script, "the page has its script");
	assert.ok(!/location\.reload|location\.href\s*=|location\.assign|location\.replace/.test(script), "nothing on the Location page reloads it");
	assert.ok(script.includes('fetch("/location/worked-out"'), "the worked-out place is asked for instead");
	assert.ok(script.includes('"Same place"'), "Look again says when nothing changed");
	assert.ok(script.includes('omniReveal(element, show, animate)'), "the box folds away and grows back");
});

test("POST /location/worked-out: fresh asks the lookup service again, and it's never asked while off or set by hand", async () => {
	// The lookup service, faked: a different city each time it's asked
	const real = globalThis.fetch;
	let asked = 0;
	globalThis.fetch = (url, options) => {
		if (String(url).startsWith("https://ipwho.is/")) {
			asked++;
			const body = asked === 1
				? { success: true, latitude: 47.234, longitude: -119.853, city: "Quincy", region: "Washington" }
				: { success: true, latitude: 50.445, longitude: -104.619, city: "Regina", region: "Saskatchewan" };
			return Promise.resolve(new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } }));
		}
		return real(url, options);
	};

	const post = async (body) => {
		const response = await real(`http://127.0.0.1:${ADMIN}/location/worked-out`, {
			method: "POST",
			headers: { cookie, "Content-Type": "application/json" },
			body: JSON.stringify(body)
		});
		assert.strictEqual(response.status, 200);
		return response.json();
	};

	try {
		writeSettings({ locationEnabled: false, locationMode: "auto" });
		assert.deepStrictEqual(await post({ fresh: true }), { place: null }, "off: nothing is looked up");
		writeSettings({ locationEnabled: true, locationMode: "manual", latitude: 45.411, longitude: -75.698 });
		assert.deepStrictEqual(await post({ fresh: true }), { place: null }, "set by hand: nothing is looked up");
		assert.strictEqual(asked, 0, "the lookup service wasn't asked");

		writeSettings({ locationEnabled: true, locationMode: "auto" });
		const first = await post({ fresh: true });
		assert.deepStrictEqual(first.place, { name: "Quincy, Washington", latitude: 47.234, longitude: -119.853 });

		// Not fresh: the answer from a moment ago
		const kept = await post({});
		assert.strictEqual(kept.place.name, "Quincy, Washington");
		assert.strictEqual(asked, 1, "a kept answer doesn't ask again");

		// Fresh: asked again, and the new answer is kept for the rest
		const again = await post({ fresh: true });
		assert.strictEqual(again.place.name, "Regina, Saskatchewan");
		assert.strictEqual(asked, 2);
		assert.strictEqual((await post({})).place.name, "Regina, Saskatchewan");
	} finally {
		globalThis.fetch = real;
	}
});
