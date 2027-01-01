// test/marketplace-pages.test.js
// In short: What the Marketplace pages show
//
// The Marketplace pages, drawn in the Default UI (v1.19.2).
//
// marketplace.test.js covers the registry itself -- fetching it, and
// installing from it -- against the real thing. This file is only about
// what the pages show, so the registry is replaced with a small fixed
// one: two modules (one already installed) and one theme. That keeps
// these tests fast, means they never touch the network, and lets them
// make the registry fail on purpose to see the error page.

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");

const { resetState, waitForPort, signIn } = helpers;
const marketplace = require("../core/marketplace");

const PORT = 3000;
let cookie;

// The stand-in registry
const REGISTRY = {
	modules: [
		{
			id: "weather",
			name: "Weather",
			author: "tanzim2000",
			description: "Current conditions from Open-Meteo",
			emits: ["pair", "text"],
			repo: "https://github.com/tanzim2000/Omnia-Essentials",
			ref: "fab9118965abcdef",
			license: "0BSD",
			minOmniCore: "2.1.0",
			installed: true
		},
		{
			id: "world-clock",
			name: "World Clock",
			author: "tanzim2000",
			description: "The current time, here or somewhere else",
			// Not true of the real world-clock: here to see each fact drawn.
			// notifies is "yes", not true, so it must NOT count.
			background: true,
			inport: true,
			notifies: "yes",
			minOmniCore: "2.1.5",
			installed: false
		}
	],
	themes: [
		{
			id: "windows8",
			name: "Windows 8",
			author: "tanzim2000",
			description: "Asymmetric tile grid",
			// An older entry: no licence of its own
			repo: "https://github.com/tanzim2000/omnia-themes",
			// A theme doesn't run in the background; the field is ignored
			background: true,
			minOmniCore: "2.1.0",
			installed: false
		}
	],
	sourceFailures: []
};

const realListAvailable = marketplace.listAvailable;
const realFetchDetailExtras = marketplace.fetchDetailExtras;

// Swapped in for the whole file, and back afterwards. `failing` makes the
// registry unreachable for one test.
let failing = false;

marketplace.listAvailable = async () => {
	if (failing) {
		throw new Error("Connection timed out");
	}

	return JSON.parse(JSON.stringify(REGISTRY));
};

marketplace.fetchDetailExtras = async () => ({
	completeDescription: "First paragraph.\n\nSecond paragraph.",
	screenshots: []
});

test.after(() => {
	marketplace.listAvailable = realListAvailable;
	marketplace.fetchDetailExtras = realFetchDetailExtras;
});

async function get(path) {
	const response = await fetch(`http://127.0.0.1:${PORT}${path}`, {
		headers: { Cookie: cookie }
	});

	return { status: response.status, html: await response.text() };
}

test("marketplace pages: boots signed in", async () => {
	resetState();
	require("../core/admin-face")();
	await waitForPort(PORT);
	cookie = await signIn(PORT);
});

test("marketplace home: header, pinned toolbar, and one card per listing", async () => {
	const { status, html } = await get("/marketplace");
	assert.equal(status, 200);

	// The header, with Sources as a glass button
	assert.ok(html.includes('class="segment market-head"'), "the header segment");
	assert.ok(html.includes('<a class="glass market-action" href="/marketplace/sources">Sources</a>'));

	// Search and the shared Modules / Themes switch in the shared toolbar
	// row, and no count any more
	assert.ok(html.includes('class="segment toolbar market-toolbar"'), "the toolbar");
	assert.ok(html.includes('class="tabs"'), "the shared switch");
	assert.ok(html.includes("data-market-search"), "the search box");
	assert.ok(!html.includes("items available") && !html.includes("data-market-count"), "no count");

	// A card per listing, in a masonry of three columns, or two, or rows
	assert.ok(html.includes('class="masonry market-masonry" data-masonry="54:3,34:2"'), "the masonry");
	assert.ok(html.includes("window.OmniMasonry"), "and the central theme's script that lays it out");
	assert.equal((html.match(/class="segment clickable market-card"/g) || []).length, 3);
	assert.ok(html.includes('<div class="market-by">by tanzim2000</div>'), "the author line");

	// Installed is a quiet label, not a button; Install stands out
	assert.ok(html.includes('<span class="market-action is-installed">&#10003; Installed</span>'), "Installed");
	assert.ok(
		html.includes('<button type="button" class="market-action is-install" data-install="world-clock" data-kind="module">Install</button>'),
		"Install"
	);

	// The licence is on the listing's own page, not on the card
	assert.ok(!/class="market-card"[^]*0BSD[^]*market-masonry/.test(html.split("data-no-match")[0]), "no licence on a card");

	// The old grid that scrolled inside itself is gone, and so are the rows
	assert.doesNotMatch(html, /market-grid|market-wide|class="btn"|market-item|market-tags/);
});

test("marketplace home: an unreachable registry says so, with a way to retry", async () => {
	failing = true;

	try {
		const { status, html } = await get("/marketplace");
		assert.equal(status, 200, "the page itself still loads");
		assert.ok(html.includes('class="segment market-error"'));
		assert.ok(html.includes("Can't reach the registry"));
		assert.ok(html.includes("Connection timed out"));
		assert.ok(html.includes('onclick="location.reload()">Retry</button>'));
		assert.ok(!html.includes('class="segment toolbar market-toolbar"'), "nothing to search");
	} finally {
		failing = false;
	}
});

test("marketplace: a listing's own page has no inline back link, and its button works", async () => {
	const { status, html } = await get("/marketplace/modules/weather");
	assert.equal(status, 200);

	assert.ok(!html.includes("&larr; Marketplace"), "the floating back button is enough");
	assert.ok(html.includes('class="floating'), "and it's there");
	assert.ok(html.includes('class="market reading"'));
	assert.ok(html.includes("<h1>Weather</h1>"));
	assert.ok(html.includes('href="/marketplace/authors/tanzim2000"'), "the author links to their page");
	assert.ok(html.includes('class="segment market-about"'));
	assert.ok(html.includes("<p>First paragraph.</p><p>Second paragraph.</p>"));
	assert.ok(html.includes("<h2>Emits</h2>") && html.includes("<h2>Source</h2>"));
	assert.ok(html.includes('class="bento-row two top"'), "Emits and Source side by side");
	assert.ok(html.includes("btn-glossy-green market-action"), "Installed");

	const theme = await get("/marketplace/themes/windows8");
	assert.equal(theme.status, 200);
	assert.ok(theme.html.includes('data-install="windows8" data-kind="theme"'));
	assert.ok(theme.html.includes('"/marketplace/install"'), "its Install button is wired up");
	assert.ok(!theme.html.includes("<h2>Emits</h2>"), "a theme emits nothing");

	// The licence its author gave it, under Source; or that there's none
	assert.ok(html.includes('<p class="lede market-licence">Licence: <code>0BSD</code></p>'));
	assert.ok(theme.html.includes('<p class="lede market-licence">No licence stated</p>'), "an older entry still shows, and still installs");
});

test("marketplace: an author's page groups their listings, and Install works there too", async () => {
	const { status, html } = await get("/marketplace/authors/tanzim2000");
	assert.equal(status, 200);

	assert.ok(html.includes("<h1>tanzim2000</h1>"));
	assert.ok(html.includes("3 listed"));
	assert.ok(html.includes('<h2 class="market-section">Modules</h2>'));
	assert.ok(html.includes('<h2 class="market-section">Themes</h2>'));

	// Before v1.19.2 this page sent no script, so its Install buttons
	// did nothing when clicked
	assert.ok(html.includes('"/marketplace/install"'), "the install script is on the page");

	const nobody = await get("/marketplace/authors/nobody");
	assert.equal(nobody.status, 200);
	assert.ok(nobody.html.includes("Nothing listed by nobody."));
	assert.ok(!nobody.html.includes('class="market-section"'), "no empty headings");
});

test("marketplace: pages that need the registry show the retry box when it's down", async () => {
	failing = true;

	try {
		for (const path of ["/marketplace/modules/weather", "/marketplace/authors/tanzim2000"]) {
			const { status, html } = await get(path);
			assert.equal(status, 502, path);
			assert.ok(html.includes('class="segment market-error"'), path);
			assert.ok(html.includes(">Retry</button>"), path);
		}
	} finally {
		failing = false;
	}
});

test("marketplace sources: segments, the shared toolbar row, and the warning", async () => {
	const { status, html } = await get("/marketplace/sources");
	assert.equal(status, 200);

	assert.ok(html.includes('class="market reading"'));
	assert.ok(html.includes('class="market-source"'), "one line per registry");
	assert.ok(html.includes('<div class="toolbar">'), "the address box and its button share a row");
	assert.ok(html.includes('class="glass market-action" data-reveal-warning'));
	assert.ok(html.includes('class="market-warning" data-warning hidden'));
	assert.ok(html.includes('class="btn-glossy btn-glossy-green" data-warning-cancel'));
	assert.ok(html.includes('class="market-warning-actions"'));
	assert.doesNotMatch(html, /class="btn"|market-wide|style="display: flex/);
});
// --- What a listing does, and the OmniCore it needs (v1.19.6) ---------------

// Runs with OMNICORE_VERSION set to `version`, or unset for undefined (a
// development build, which every minOmniCore fits), and puts it back
async function withVersion(version, run) {
	const original = process.env.OMNICORE_VERSION;

	if (version === undefined) delete process.env.OMNICORE_VERSION;
	else process.env.OMNICORE_VERSION = version;

	try {
		await run();
	} finally {
		if (original === undefined) delete process.env.OMNICORE_VERSION;
		else process.env.OMNICORE_VERSION = original;
	}
}

// One card on the Marketplace home: its chips (what it does), and what
// its footer says it needs ("!" in front when it's drawn as a warning)
function cardOf(html, id) {
	const card = html.split('class="segment clickable market-card"').find((part) => part.includes(`/${id}"`)) || "";
	const chips = [...((card.split('class="market-chips">')[1] || "").split("</div>")[0]).matchAll(/<span class="market-chip"><svg[^]*?<\/svg>([^<]*)<\/span>/g)].map((m) => m[1]);
	const needs = (card.match(/<span class="market-needs( warn)?">([^<]*)<\/span>/) || []);
	return { chips, needs: needs[2] ? (needs[1] ? "!" : "") + needs[2] : "", card };
}

test("marketplace traits: a card shows what a module does, and the OmniCore it needs in its footer", () =>
	withVersion("v2.1.5", async () => {
		const { html } = await get("/marketplace");

		const clock = cardOf(html, "world-clock");
		assert.deepEqual(clock.chips, ["Runs in the background", "Takes input"], "notifies: \"yes\" isn't true, so no Sends notifications");
		assert.equal(clock.needs, "OmniCore 2.1.5+");

		assert.deepEqual(cardOf(html, "weather").chips, [], "nothing it does beyond its tile: no chips at all");
		assert.equal(cardOf(html, "weather").needs, "OmniCore 2.1.0+");
		assert.deepEqual(cardOf(html, "windows8").chips, [], "a theme never runs in the background");

		// Search matches its name and its author only (since 2.0.0's
		// General tab): not what it says about itself, not its chips
		assert.match(html, /data-search="world clock( [^"]*)?"/);
		for (const [, text] of html.matchAll(/data-search="([^"]*)"/g)) {
			assert.ok(!text.includes("runs in the background"), "no chips in " + text);
		}
		assert.ok(html.includes('placeholder="Search by name or author"'));
		assert.ok(!html.includes("or description"));
	}));

test("marketplace traits: a listing's own page says the same, one sentence each", () =>
	withVersion("v2.1.5", async () => {
		const { html } = await get("/marketplace/modules/world-clock");

		assert.ok(html.includes("<h2>Good to know</h2>"));
		assert.ok(html.includes("Keeps running the whole time OmniCore is on"));
		assert.ok(html.includes("through its face&#39;s Inport") || html.includes("through its face's Inport"));
		assert.ok(html.includes("Works on OmniCore 2.1.5 or newer."));
		assert.ok(!html.includes("Can pop up notifications"));
	}));

test("marketplace traits: a module this OmniCore is too old for says so, in red", () =>
	withVersion("v2.1.0", async () => {
		const home = await get("/marketplace");
		const clock = cardOf(home.html, "world-clock");
		assert.deepEqual(clock.chips, ["Runs in the background", "Takes input"]);
		assert.equal(clock.needs, "!Needs OmniCore 2.1.5");
		// Its card's Install can't be pressed either
		assert.ok(clock.card.includes('<button type="button" class="glass market-action" disabled>Install</button>'));

		const page = await get("/marketplace/modules/world-clock");
		assert.ok(page.html.includes('<li class="warn">Needs OmniCore 2.1.5 or newer. This one is 2.1.0, so it can'));

		// Its Install button can't be pressed: installing would be refused
		assert.ok(page.html.includes('<button type="button" class="glass market-action" disabled>Install</button>'));
		assert.ok(!page.html.includes('data-install="world-clock"'));
	}));

test("marketplace cards: an installed module with a newer reviewed version offers Update", () =>
	withVersion("v2.1.5", async () => {
		const realList = marketplace.listAvailable;
		marketplace.listAvailable = async () => ({
			modules: [
				{ id: "fresh", name: "Fresh", minOmniCore: "2.1.0", installed: true, updateAvailable: true, updateCompatible: true },
				{ id: "stuck", name: "Stuck", minOmniCore: "2.2.0", installed: true, updateAvailable: true, updateCompatible: false }
			],
			themes: [],
			sourceFailures: []
		});

		try {
			const { html } = await get("/marketplace");

			// Update is the same install, told it's an update
			const fresh = cardOf(html, "fresh");
			assert.ok(fresh.card.includes('<button type="button" class="market-action is-update" data-install="fresh" data-kind="module" data-update="1">Update</button>'));
			assert.equal(fresh.needs, "OmniCore 2.1.0+");
			assert.ok(html.includes("update: updating"), "the button's script sends update: true");

			// An update this OmniCore is too old for can't be pressed, and the
			// footer says why
			const stuck = cardOf(html, "stuck");
			assert.ok(stuck.card.includes('<button type="button" class="glass market-action" disabled>Update</button>'));
			assert.equal(stuck.needs, "!Update needs OmniCore 2.2.0");
		} finally {
			marketplace.listAvailable = realList;
		}
	}));

test("marketplace traits: one made for an older OmniCore says so, and asks its author, not you", () =>
	withVersion("v2.1.0", async () => {
		const realList = marketplace.listAvailable;
		const older = [
			{ id: "dated", name: "Dated", description: "Made before pieces", repo: "https://github.com/x/dated", ref: "abc", minOmniCore: "2.0.0", installed: false },
			{ id: "kept", name: "Kept", description: "Installed back then", repo: "https://github.com/x/kept", ref: "def", minOmniCore: "1.19.0", installed: true }
		];
		marketplace.listAvailable = async () => ({ modules: older, themes: [], sourceFailures: [] });

		try {
			const { html } = await get("/marketplace");

			const dated = cardOf(html, "dated");
			assert.equal(dated.needs, "!Made for OmniCore 2.0.0", "not Needs: it needs an older OmniCore, not a newer one");
			assert.ok(dated.card.includes('<button type="button" class="glass market-action" disabled>Install</button>'));
			assert.equal(cardOf(html, "kept").needs, "!Made for OmniCore 1.19.0", "installed, and still won't work here");

			const page = await get("/marketplace/modules/dated");
			assert.ok(page.html.includes("Made for OmniCore 2.0.0. This OmniCore runs modules made for 2.1.0 or newer, so it can&#39;t be installed until its author updates it.") ||
				page.html.includes("Made for OmniCore 2.0.0. This OmniCore runs modules made for 2.1.0 or newer, so it can't be installed until its author updates it."));
			assert.ok(!page.html.includes("until OmniCore is updated"), "updating OmniCore wouldn't help");
		} finally {
			marketplace.listAvailable = realList;
		}
	}));

test("marketplace traits: a listing with none of it has no tags and no Good to know", async () => {
	const realList = marketplace.listAvailable;
	marketplace.listAvailable = async () => ({
		modules: [{ id: "plain", name: "Plain", description: "Nothing special", repo: "https://github.com/x/y", ref: "abc", installed: false }],
		themes: [],
		sourceFailures: []
	});

	try {
		const home = await get("/marketplace");
		assert.ok(!home.html.includes('class="market-chips"'));

		const page = await get("/marketplace/modules/plain");
		assert.ok(!page.html.includes("Good to know"));

		// The source line has no long dash in it
		assert.ok(page.html.includes('github.com/x/y</a>, pinned at <code>abc</code>'));
		assert.ok(!page.html.includes("\u2014 pinned"));
	} finally {
		marketplace.listAvailable = realList;
	}
});
