// test/compatibility.test.js
// In short: Which modules and themes this OmniCore accepts
//
// Which modules and themes an OmniCore will install: a registry entry's
// `minOmniCore` against the running version (v2). Until v2 it meant "the
// same major version", so on OmniCore 2.0.0 every module made for 1.x
// would have been refused, though nothing they use had changed. Now: this
// OmniCore must be at least that version, and that version no older than
// the oldest OmniCore whose resources this one still runs: 2.1.0, where
// modules started saying what their pieces are and themes what can be
// changed about each widget (editor.json).

const test = require("node:test");
const assert = require("node:assert");

const marketplace = require("../core/marketplace");

// Runs `check` as if OmniCore were `version` (unset: a development build)
function as(version, check) {
	const original = process.env.OMNICORE_VERSION;
	if (version === undefined) delete process.env.OMNICORE_VERSION;
	else process.env.OMNICORE_VERSION = version;
	try {
		return check();
	} finally {
		if (original === undefined) delete process.env.OMNICORE_VERSION;
		else process.env.OMNICORE_VERSION = original;
	}
}

const fits = (minOmniCore) => marketplace.checkCompatibility({ id: "thing", minOmniCore }).compatible;

test("only resources made for 2.1.0 or later install", () => {
	assert.equal(marketplace.OLDEST_RESOURCES, "2.1.0", "pieces and editor.json changed what a resource relies on");
	as("2.1.0", () => {
		for (const made of ["2.1.0", "v2.1.0"]) assert.equal(fits(made), true, made);
		for (const made of ["1.0.0", "1.19.8", "2.0.0", "2.0.2"]) assert.equal(fits(made), false, made);
		assert.equal(
			marketplace.checkCompatibility({ id: "thing", minOmniCore: "2.0.0" }).reason,
			"thing was made for OmniCore 2.0.0, and this one runs resources made for 2.1.0 or later"
		);
	});
	as("2.3.0", () => assert.equal(fits("2.1.0"), true, "and keep installing on every later one"));
});

test("one needing a newer OmniCore than this is still refused, and says why", () => {
	as("2.1.0", () => {
		assert.equal(fits("2.2.0"), false);
		assert.equal(fits("3.0.0"), false);
		assert.equal(
			marketplace.checkCompatibility({ id: "thing", minOmniCore: "2.2.0" }).reason,
			"thing needs OmniCore 2.2.0 or later. This install is running 2.1.0"
		);
	});
});

test("one made for an OmniCore older than that is refused, even on a development build", () => {
	for (const version of ["2.1.0", undefined]) {
		as(version, () => {
			assert.equal(fits("0.9.0"), false);
			assert.match(
				marketplace.checkCompatibility({ id: "thing", minOmniCore: "1.19.8" }).reason,
				/made for OmniCore 1\.19\.8, and this one runs resources made for 2\.1\.0 or later/
			);
		});
	}
});

test("no minOmniCore, or a development build: nothing to check against", () => {
	as("2.1.0", () => assert.equal(marketplace.checkCompatibility({ id: "thing" }).compatible, true));
	as(undefined, () => assert.equal(fits("9.0.0"), true, "a development build has no version of its own to be too old"));
	as("2.1.0", () => assert.equal(fits("not a version"), false, "a field that isn't a version is refused"));
});
