// test/admin-face.test.js
// In short: Every Settings page opens without an error
//
// Every admin screen, hit over real HTTP against a real running server.
//
// The point of walking every route rather than a representative few:
// the crash that prompted this suite was a page that rendered fine
// until a theme happened to be installed, and only threw once the
// route actually ran. A route that is never requested is a route
// nobody has actually tested.

const test = require("node:test");
const assert = require("node:assert");


const { resetState, waitForPort, signIn } = require("./helpers");

const PORT = 3000;
let cookie;

test("admin face: boots and serves the setup screen", async () => {
	// State is reset, but NOT what the marketplace suite installed --
	// the installed-resources test below is only meaningful with a real
	// theme on disk, since that is the exact condition the crash it
	// guards against needed.
	resetState();

	require("../core/admin-face")();
	await waitForPort(PORT);

	const response = await fetch(`http://127.0.0.1:${PORT}/`);
	const html = await response.text();

	assert.equal(response.status, 200);
	// With no account yet, every route should land on setup rather than
	// letting anything through
	assert.ok(html.includes("Set up OmniCore"), "expected the setup screen");
});

test("admin face: creating the account signs you in", async () => {
	cookie = await signIn(PORT);
	assert.ok(cookie.startsWith("omnicore"), `unexpected cookie: ${cookie}`);
});

test("admin face: settings home renders every section", async () => {
	const html = await (
		await fetch(`http://127.0.0.1:${PORT}/`, { headers: { cookie } })
	).text();

	// Since v2, four tabs on one page: every box is on it
	for (const name of [
		'href="/location" data-tile="location"',
		"Background",
		"Saved keys",
		"Frosted glass",
		"<h2>Typography</h2>",
		"Manage Faces",
		"Marketplace",
		"Installed Resources",
		"Updates"
	]) {
		assert.ok(html.includes(name), `missing ${name}`);
	}

	// The About tab links to the About face, for system info
	assert.ok(html.includes('id="about-link"'), "missing the About link");

	// The font picker ships with the page rather than being fetched
	// when opened, so its absence would mean a dead button. Setting the
	// location is on the Location page since 2.0.0's General tab.
	assert.ok(html.includes('id="font-modal"'), "font picker modal missing");
	assert.ok(!html.includes('id="location-manual"'), "not on the settings home any more");
	const locationPage = await (await fetch(`http://127.0.0.1:${PORT}/location`, { headers: { cookie } })).text();
	// Since after 2.0.2: Where OmniCore is, the globe, and Place search
	// with Change place under it (test/location-page.test.js)
	for (const name of ["<h1>Location</h1>", "<h2>Where OmniCore is</h2>", "<h2>Place search</h2>", 'class="globe-window"', "Try a city search"]) {
		assert.ok(locationPage.includes(name), `the Location page is missing ${name}`);
	}
	assert.ok(locationPage.indexOf('id="location-service"') < locationPage.indexOf('class="globe-window"'), "Where OmniCore is, then the globe");
	assert.ok(locationPage.indexOf('class="globe-window"') < locationPage.indexOf('id="place-search"'), "then Place search");
	assert.ok(locationPage.indexOf('id="place-search"') < locationPage.indexOf('id="try-open"'), "the search to try opened from inside Place search");
	assert.ok(locationPage.includes("&#8592;") && locationPage.includes("'/#general'"), "Back goes to General");
	assert.ok(!locationPage.includes('id="saved-keys"'), "Saved keys stays on General");
	assert.ok(!html.includes('id="location-modal"'));

	// The current location: one line, its coordinates apart in a quieter
	// colour, never with a long dash between
	const location = locationPage.slice(locationPage.indexOf('id="place-card"'), locationPage.indexOf('id="place-card"') + 600);
	assert.ok(!location.includes("—"), "no long dash");

	// Frosted glass: the colours on their own row, the sliders two to a row
	assert.match(html, /\.glass-fields \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
});

// The regression this whole suite exists for. It rendered fine with
// modules installed and crashed the moment a theme was, because
// listThemes() already returns manifests where listModules() returns
// ids. Both are installed by the registry test before this runs.
test("admin face: installed resources renders", async () => {
	const response = await fetch(`http://127.0.0.1:${PORT}/installed`, {
		headers: { cookie }
	});

	assert.equal(response.status, 200, "installed resources should not error");

	const html = await response.text();
	assert.ok(html.includes("Installed Resources"), "missing heading");
});

test("admin face: every remaining page renders", async () => {
	// Walked as a list rather than one test each: what matters is that
	// none of them throw, and naming them here makes it obvious when a
	// new page has been added without being covered.
	const paths = ["/faces", "/marketplace", "/marketplace/sources"];

	for (const path of paths) {
		const response = await fetch(`http://127.0.0.1:${PORT}${path}`, {
			headers: { cookie }
		});

		assert.equal(response.status, 200, `${path} returned ${response.status}`);
	}
});

test("admin face: light or dark comes from this browser's cookie, not a setting", async () => {
	// Since v1.19.2 /appearance no longer takes uiMode at all: asking it
	// to go light changes nothing for anyone
	const save = await fetch(`http://127.0.0.1:${PORT}/appearance`, {
		method: "POST",
		headers: { "Content-Type": "application/json", cookie },
		body: JSON.stringify({ uiMode: "light" })
	});

	assert.equal(save.status, 400, "nothing there it recognises");

	// The browser's own cookie is what turns a page light
	const light = await (
		await fetch(`http://127.0.0.1:${PORT}/`, {
			headers: { cookie: cookie + "; omnicore_ui_mode=light" }
		})
	).text();

	assert.ok(light.includes("--bg: #eedec5"), "light mode did not take effect");
	// In the stylesheet: a page's script may still ask the device (the
	// glass preview on the settings home does)
	const lightStyles = light.slice(light.indexOf("<style>"), light.indexOf("</style>"));
	assert.ok(!lightStyles.includes("prefers-color-scheme"), "only the chosen palette");
});

test("admin face: an absurd text size is clamped, not stored", async () => {
	// This value goes straight into a CSS declaration. Left unclamped, a
	// bad number makes the admin UI unusable to fix itself with.
	const response = await fetch(`http://127.0.0.1:${PORT}/appearance`, {
		method: "POST",
		headers: { "Content-Type": "application/json", cookie },
		body: JSON.stringify({ uiFontSize: 9999 })
	});

	const body = await response.json();
	assert.equal(body.uiFontSize, 24, "expected clamping to the maximum");
});

test("admin face: Depth is off to start with, a switch under the Back button, kept only as true or false", async () => {
	const page = await (await fetch(`http://127.0.0.1:${PORT}/`, { headers: { cookie } })).text();
	assert.match(page, /<div class="field depth-switch">/);
	assert.match(page, /data-value="off"\s+aria-pressed="true">Off</, "off to start with");
	assert.ok(page.includes('<div class="home-panes">'), "so the strip has no depth");

	const send = (value) =>
		fetch(`http://127.0.0.1:${PORT}/appearance`, {
			method: "POST",
			headers: { "Content-Type": "application/json", cookie },
			body: JSON.stringify({ uiDepth: value })
		}).then((response) => response.json());
	assert.equal((await send("yes")).uiDepth, undefined, "not a true or false: ignored");
	assert.equal((await send(true)).uiDepth, true);
	const on = await (await fetch(`http://127.0.0.1:${PORT}/`, { headers: { cookie } })).text();
	assert.ok(on.includes('<div class="home-panes" data-depth="on">'), "the strip starts with depth");
	assert.match(on, /data-value="on"\s+aria-pressed="true">On</);
	assert.equal((await send(false)).uiDepth, false);
});
// The Updates page is about a release, so these tests say they're
// running one. With no OMNICORE_VERSION the tests themselves are a
// development build, which has a page of its own (see dev-build.test.js).
async function asRelease(version, run) {
	const original = process.env.OMNICORE_VERSION;
	process.env.OMNICORE_VERSION = version;

	try {
		await run();
	} finally {
		// Assigning undefined to an environment variable stores the TEXT
		// "undefined", so a variable that wasn't set has to be deleted
		if (original === undefined) {
			delete process.env.OMNICORE_VERSION;
		} else {
			process.env.OMNICORE_VERSION = original;
		}
	}
}

test("updates: the About tab reports never having checked", async () => {
	await asRelease("v1.0.0", async () => {
		// The Updates page is on the settings home's About tab since v2,
		// and its old address opens the tab
		const old = await fetch(`http://127.0.0.1:${PORT}/updates`, { headers: { cookie }, redirect: "manual" });
		assert.equal(old.status, 302);
		assert.equal(old.headers.get("location"), "/#about");

		const response = await fetch(`http://127.0.0.1:${PORT}/`, {
			headers: { cookie }
		});

		assert.equal(response.status, 200);

		const html = await response.text();
		assert.ok(html.includes("Updates"), "missing heading");
		assert.ok(html.includes("Last checked:"), "should say when it last checked");
		assert.ok(html.includes('id="check"'), "should offer a manual check");
	});
});

test("updates: a failed check is reported, not hidden", async () => {
	const updateStore = require("../core/update-store");

	// The dangerous failure here is a check that couldn't reach GitHub
	// looking identical to one that found nothing -- that would read as
	// "you're up to date" when nobody actually knows.
	updateStore.recordCheck({ error: "simulated network failure" });

	await asRelease("v1.0.0", async () => {
		const html = await (
			await fetch(`http://127.0.0.1:${PORT}/`, { headers: { cookie } })
		).text();

		assert.ok(html.includes("Last check failed"), "a failure must be visible");
		assert.ok(
			!html.includes("This is the newest version"),
			"a failed check must never claim the install is up to date"
		);
	});
});

test("updates: an available version is announced with its notes", async () => {
	const updateStore = require("../core/update-store");
	const originalVersion = process.env.OMNICORE_VERSION;

	// A dev build never claims an update is available, by design — this
	// scenario needs a real running version to be realistic at all.
	process.env.OMNICORE_VERSION = "v1.0.0";
	updateStore.recordCheck({ latestVersion: "99.0.0", updateAvailable: true });

	try {
		const html = await (
			await fetch(`http://127.0.0.1:${PORT}/`, { headers: { cookie } })
		).text();

		assert.ok(html.includes("Version 99.0.0 is available"));

		// The notes come after the page is up, from their own address
		const notes = await (
			await fetch(`http://127.0.0.1:${PORT}/updates/notes`, { headers: { cookie } })
		).json();
		assert.ok(
			notes.sections.some((section) => section.heading === "What&#39;s new in 99.0.0" || section.heading === "What's new in 99.0.0"),
			"should offer the upcoming version's notes section"
		);
	} finally {
		if (originalVersion === undefined) {
			delete process.env.OMNICORE_VERSION;
		} else {
			process.env.OMNICORE_VERSION = originalVersion;
		}
	}
});

test("updates: changelog rendering neutralises hostile markup", async () => {
	// Release notes are fetched over the network, so this content is
	// not ours and must never be trusted as markup.
	const updateStore = require("../core/update-store");
	updateStore.recordCheck({ updateAvailable: false });

	const html = await (
		await fetch(`http://127.0.0.1:${PORT}/updates/notes`, { headers: { cookie } })
	).text();

	assert.ok(!html.includes("<script>alert"), "no injected script survived");
});