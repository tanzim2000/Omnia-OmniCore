// test/dev-import.test.js
// In short: a development build linking a resources repo in
//
// Getting Started's Resources step, on a development build, offers Import
// from a folder (core/dev-import.js): every module and theme in a folder
// laid out like Omnia-Essentials is linked into OmniCore, not copied.
//
//   - each module and theme becomes a link to its folder, so what's
//     changed there is what OmniCore runs; OmniCore lists them as its own
//   - something installed from the Marketplace under the same id is left
//     alone, and said so; an earlier link is replaced
//   - a folder that can't be used says why, in words
//   - only on a development build
//   - a factory reset removes the links and never what they point to

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const { resetState } = helpers;
const paths = require("../core/paths");
const devImport = require("../core/dev-import");

// A fresh start: resetState() leaves the modules and themes folders be
function fresh() {
	resetState();
	for (const folder of [paths.modulesDir(), paths.themesDir()]) {
		fs.rmSync(folder, { recursive: true, force: true });
		fs.mkdirSync(folder, { recursive: true });
	}
}

// A resources repo: two modules, one theme, and a folder that's neither
function makeRepo() {
	const repo = fs.mkdtempSync(path.join(os.tmpdir(), "omnia-resources-"));
	for (const id of ["clock", "weather"]) {
		fs.mkdirSync(path.join(repo, "modules", id), { recursive: true });
		fs.writeFileSync(path.join(repo, "modules", id, "module.json"), JSON.stringify({ name: id }));
	}
	fs.mkdirSync(path.join(repo, "modules", "notes"), { recursive: true });
	fs.mkdirSync(path.join(repo, "themes", "plain"), { recursive: true });
	fs.writeFileSync(path.join(repo, "themes", "plain", "theme.json"), JSON.stringify({ name: "Plain" }));
	return repo;
}

test("linked, not copied: OmniCore lists them as its own", () => {
	fresh();
	const repo = makeRepo();
	const result = devImport.importFolder(repo, { dev: true });
	assert.deepEqual(result, { modules: ["clock", "weather"], themes: ["plain"], skipped: [] });
	assert.equal(devImport.summary(result), "Linked 2 modules and 1 theme.");

	const link = path.join(paths.modulesDir(), "weather");
	assert.ok(fs.lstatSync(link).isSymbolicLink());
	assert.equal(fs.realpathSync(link), fs.realpathSync(path.join(repo, "modules", "weather")));
	assert.ok(fs.lstatSync(path.join(paths.themesDir(), "plain")).isSymbolicLink());
	assert.ok(!fs.existsSync(path.join(paths.modulesDir(), "notes")), "a folder without module.json isn't a module");

	assert.deepEqual(require("../core/module-loader").listModules().sort(), ["clock", "weather"]);
	assert.ok(require("../core/theme-loader").listThemes().some((theme) => theme.id === "plain"));

	// A change in the repo is what OmniCore sees
	fs.writeFileSync(path.join(repo, "modules", "clock", "index.js"), "module.exports = {};");
	assert.ok(fs.existsSync(path.join(paths.modulesDir(), "clock", "index.js")));
});

test("the Marketplace's own is left alone; an earlier link is replaced", () => {
	fresh();
	fs.mkdirSync(path.join(paths.modulesDir(), "weather"), { recursive: true });
	fs.writeFileSync(path.join(paths.modulesDir(), "weather", "module.json"), "{}");

	const first = makeRepo();
	devImport.importFolder(first, { dev: true });
	const second = makeRepo();
	const result = devImport.importFolder(second, { dev: true });
	assert.deepEqual(result.modules, ["clock"]);
	assert.deepEqual(result.skipped, [{ id: "weather", kind: "module", why: "already installed from the Marketplace" }]);
	assert.equal(fs.realpathSync(path.join(paths.modulesDir(), "clock")), fs.realpathSync(path.join(second, "modules", "clock")), "the newer link");
	assert.ok(!fs.lstatSync(path.join(paths.modulesDir(), "weather")).isSymbolicLink());
	assert.match(devImport.summary(result), /Left alone, as it's already installed from the Marketplace: weather\./);
});

test("a folder that can't be used says why; a release never links", () => {
	assert.throws(() => devImport.importFolder(makeRepo(), { dev: false }), /Only a development build/);
	assert.throws(() => devImport.importFolder("", { dev: true }), /Type the folder's path/);
	assert.throws(() => devImport.importFolder("some/where", { dev: true }), /whole path/);
	assert.throws(() => devImport.importFolder("/no/such/folder/anywhere", { dev: true }), /no folder there/);
	const empty = fs.mkdtempSync(path.join(os.tmpdir(), "omnia-empty-"));
	assert.throws(() => devImport.importFolder(empty, { dev: true }), /no modules or themes in it/);
	const file = path.join(empty, "a.txt");
	fs.writeFileSync(file, "");
	assert.throws(() => devImport.importFolder(file, { dev: true }), /a file, not a folder/);
});

test("a factory reset removes the links and never what they point to", () => {
	fresh();
	const repo = makeRepo();
	devImport.importFolder(repo, { dev: true });
	const factoryReset = require("../core/factory-reset");
	assert.deepEqual(factoryReset.whatCantBeErased ? factoryReset.whatCantBeErased() : [], []);
	assert.deepEqual(factoryReset.sweep(), []);
	assert.deepEqual(fs.readdirSync(paths.modulesDir()), []);
	assert.ok(fs.existsSync(path.join(repo, "modules", "weather", "module.json")), "the repo is untouched");
	assert.ok(fs.existsSync(path.join(repo, "themes", "plain", "theme.json")));
});
