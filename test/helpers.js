// test/helpers.js
// Shared machinery for the smoke suite.
//
// Every test here talks to a REAL running server over REAL HTTP, and
// that's deliberate rather than incidental. The bug that prompted this
// whole suite (Installed Resources crashing once a theme was installed)
// would not have been caught by a test that only checked each file
// require()s without throwing -- nothing threw until the route actually
// ran. See docs/planning/resilience-architecture.md.
//
// Everything the suite creates -- faces, installed modules, accounts --
// lives in its own throwaway directory, never in the real project's
// data/modules/themes folders. Without this, running npm test locally
// silently overwrote real local state more than once: a real face
// ("Smoke Test Face") and a real module ("Failing Module") both leaked
// into a genuine development environment, because the tests that
// created them had nowhere else to write.
//
// This is the actual fix, not a workaround around it: every core file
// now resolves its paths through core/paths.js, which checks the three
// environment variables set below before falling back to the real
// project folders. Setting them here, and only here, before anything
// else runs, is what makes a test run and a real npm start two
// genuinely separate things rather than one silently overwriting the
// other. A fresh, uniquely-named directory every run, rather than one
// fixed sandbox path reused each time, so a crashed previous run can
// never leave behind state the next run accidentally inherits.

const fs = require("fs");
const os = require("os");
const path = require("path");

const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "omnicore-test-"));

process.env.OMNICORE_DATA_DIR = path.join(sandbox, "data");
process.env.OMNICORE_MODULES_DIR = path.join(sandbox, "modules");
process.env.OMNICORE_THEMES_DIR = path.join(sandbox, "themes");
// Getting Started (core/getting-started.js) would put every page behind
// its connect screen on a fresh data folder. The tests are about
// everything else, so it's off; test/getting-started.test.js turns it on.
process.env.OMNICORE_GETTING_STARTED = "off";

const root = path.join(__dirname, "..");
const dataDir = process.env.OMNICORE_DATA_DIR;
const modulesDir = process.env.OMNICORE_MODULES_DIR;
const themesDir = process.env.OMNICORE_THEMES_DIR;

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(modulesDir, { recursive: true });
fs.mkdirSync(themesDir, { recursive: true });

// Anything OmniCore persists, wiped between runs. Safe to do this
// bluntly now -- this is the sandbox, never a real project folder, so
// there's nothing here a previous run left behind that matters.
function resetState() {
	for (const name of [
		"faces.json",
		"admin.json",
		"settings.json",
		"installed.json",
		"update-checks.json"
	]) {
		try {
			fs.unlinkSync(path.join(dataDir, name));
		} catch (error) {
			// Wasn't there. That's the desired state anyway.
		}
	}

	fs.rmSync(path.join(dataDir, "faces"), { recursive: true, force: true });

	// Appearance profiles (since 2.0.0) and their cache: with none, the
	// pages use settings.json as they did before profiles
	fs.rmSync(path.join(dataDir, "profiles"), { recursive: true, force: true });
	fs.rmSync(path.join(dataDir, "cache"), { recursive: true, force: true });

	// Getting Started's datasheet: a fresh install has been through nothing
	fs.rmSync(path.join(dataDir, "getting-started.json"), { force: true });
}

// Everything the registry install test downloaded, cleared from the
// sandbox between runs. No .gitkeep handling needed here the way the
// real modules/themes folders need it -- this directory isn't tracked
// by git at all.
function clearInstalled() {
	for (const dir of [modulesDir, themesDir]) {
		if (!fs.existsSync(dir)) {
			continue;
		}

		for (const entry of fs.readdirSync(dir)) {
			fs.rmSync(path.join(dir, entry), { recursive: true, force: true });
		}
	}
}

// A face's server is listening before its start function resolves, but
// the admin/control/wizard faces don't hand back a promise -- they just
// call app.listen. Poll until something answers rather than sleeping a
// fixed guess, which is either too slow or flaky depending on the
// machine.
async function waitForPort(port, timeoutMs) {
	const deadline = Date.now() + (timeoutMs || 8000);

	while (Date.now() < deadline) {
		try {
			await fetch(`http://127.0.0.1:${port}/`, {
				signal: AbortSignal.timeout(500)
			});
			return true;
		} catch (error) {
			await new Promise((resolve) => setTimeout(resolve, 100));
		}
	}

	throw new Error(`Nothing answered on port ${port} within the timeout`);
}

// The admin PIN the tests make, and its five recovery questions (the
// answer to each is "answer 1" to "answer 5")
const TEST_PIN = "2580";
const TEST_QUESTIONS = [1, 2, 3, 4, 5].map((n) => ({ question: `Test question ${n}?`, answer: `answer ${n}` }));

// Makes the admin PIN and returns a signed-in cookie. Almost every admin
// route is gated, so this is the prerequisite for testing any of them.
async function signIn(port) {
	const response = await fetch(`http://127.0.0.1:${port || 3000}/setup`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ pin: TEST_PIN, questions: TEST_QUESTIONS }),
		redirect: "manual"
	});

	const cookie = (response.headers.get("set-cookie") || "").split(";")[0];

	if (!cookie) {
		throw new Error("Setup did not return a session cookie");
	}

	return cookie;
}

// The Info order every module needs since 2.1.0, saying what its pieces
// are (core/pieces.js): one text piece, enough for a module in a test that
// only needs to run. A module without one isn't called: its widget says
// it needs updating.
const ONE_PIECE = { key: "pieces", label: "Info order", type: "priority", options: [{ name: "Text", type: "text" }] };

// Gives a module in the sandbox that one piece, keeping any settings its
// settings.json already has
function givePieces(dir) {
	const file = path.join(dir, "settings.json");
	let settings = [];
	try {
		settings = JSON.parse(fs.readFileSync(file, "utf-8")).settings || [];
	} catch (error) {
		settings = [];
	}
	if (!settings.some((field) => field && field.type === "priority")) settings.push(ONE_PIECE);
	fs.writeFileSync(file, JSON.stringify({ settings }));
	return dir;
}

// A module that throws on purpose. The registry-driven tests cover the
// happy path with real published modules; this covers what a real
// published module won't reliably give you -- confirmation that one
// module failing produces an error envelope rather than taking the
// whole face down. Lands in the sandbox's modules folder, same as
// everything else the suite creates.
function writeFailingModule(id) {
	const dir = path.join(modulesDir, id);

	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(
		path.join(dir, "module.json"),
		JSON.stringify({ name: "Failing Module", description: "Throws on purpose" })
	);
	fs.writeFileSync(
		path.join(dir, "index.js"),
		'module.exports = async function () {\n' +
			'\tthrow new Error("Deliberate failure, for the smoke suite");\n' +
			"};\n"
	);

	return givePieces(dir);
}

module.exports = {
	root,
	dataDir,
	modulesDir,
	themesDir,
	resetState,
	clearInstalled,
	waitForPort,
	signIn,
	TEST_PIN,
	TEST_QUESTIONS,
	writeFailingModule,
	ONE_PIECE,
	givePieces
};