// core/dev-import.js
// A development build's way in for resources that aren't in the
// Marketplace yet: a folder of your own, linked into OmniCore.
//
// Getting Started's Resources step asks for it on a development build
// (version.js, isDevBuild): Import from a folder. The folder is a
// resources repo laid out like Omnia-Essentials:
//
//   <folder>/modules/<id>/module.json   a module
//   <folder>/themes/<id>/theme.json     a theme
//
// Each one is LINKED, not copied: modules/<id> in OmniCore's own folders
// becomes a symbolic link to it, so what you change in your repo is what
// OmniCore runs (a module after its next start, or Restart on its page).
// module-loader.js and theme-loader.js already follow links; a factory
// reset removes the link and never what it points to (factory-reset.js).
//
// Something already installed from the Marketplace under the same id is
// left alone and said so; an earlier link of the same id is replaced.
//
// Only on a development build: a release never links anything.

const fs = require("fs");
const path = require("path");
const paths = require("./paths");

const ID = /^[a-z0-9][a-z0-9-]*$/;

// Where the Resources step suggests looking first: Omnia-Essentials beside
// this OmniCore's own folder (as in a Codespace with both checked out), or
// "" when there's nothing there
function suggestedFolder() {
	const beside = path.resolve(__dirname, "..", "..", "Omnia-Essentials");
	return fs.existsSync(path.join(beside, "modules")) || fs.existsSync(path.join(beside, "themes")) ? beside : "";
}

// The resources of one kind in a folder: [{ id, source }]
function found(folder, kind) {
	const holder = path.join(folder, kind === "theme" ? "themes" : "modules");
	const manifest = kind === "theme" ? "theme.json" : "module.json";
	let names = [];
	try {
		names = fs.readdirSync(holder, { withFileTypes: true });
	} catch (error) {
		return [];
	}
	return names
		.filter((entry) => entry.isDirectory() && ID.test(entry.name) && fs.existsSync(path.join(holder, entry.name, manifest)))
		.map((entry) => ({ id: entry.name, source: fs.realpathSync(path.join(holder, entry.name)) }))
		.sort((a, b) => a.id.localeCompare(b.id));
}

// Links one resource in. "linked", or why it wasn't.
function linkOne(target, source) {
	let there = null;
	try {
		there = fs.lstatSync(target);
	} catch (error) {
		there = null;
	}
	if (there && !there.isSymbolicLink()) return "already installed from the Marketplace";
	if (there) fs.unlinkSync(target);
	fs.symlinkSync(source, target, "dir");
	return "linked";
}

// Links every module and theme in `folder`.
// → { modules: [ids], themes: [ids], skipped: [{ id, kind, why }] }
// Throws, in words, when the folder can't be used.
function importFolder(folder, options = {}) {
	const dev = options.dev !== undefined ? options.dev : require("./version").isDevBuild();
	if (!dev) throw new Error("Only a development build links folders in.");

	const given = String(folder || "").trim();
	if (!given) throw new Error("Type the folder's path.");
	if (!path.isAbsolute(given)) throw new Error("Type the whole path, starting with /.");

	let real;
	try {
		real = fs.realpathSync(given);
	} catch (error) {
		throw new Error("There's no folder there.");
	}
	if (!fs.statSync(real).isDirectory()) throw new Error("That's a file, not a folder.");

	const modules = found(real, "module");
	const themes = found(real, "theme");
	if (!modules.length && !themes.length) {
		throw new Error("There are no modules or themes in it: it needs a modules or a themes folder, each resource in a folder of its own.");
	}

	const result = { modules: [], themes: [], skipped: [] };
	for (const [kind, list, into] of [
		["module", modules, paths.modulesDir()],
		["theme", themes, paths.themesDir()]
	]) {
		fs.mkdirSync(into, { recursive: true });
		for (const each of list) {
			const what = linkOne(path.join(into, each.id), each.source);
			if (what === "linked") result[kind === "theme" ? "themes" : "modules"].push(each.id);
			else result.skipped.push({ id: each.id, kind, why: what });
		}
	}

	// A module linked in place of an earlier link starts again from the
	// new files, the way an update does
	for (const id of result.modules) {
		try {
			require("./module-loader").forgetModule(id);
			require("./background")
				.restartModule(id)
				.catch(() => {});
		} catch (error) {
			// It starts with its face, then
		}
	}
	return result;
}

// "Linked 9 modules and 1 theme." and what wasn't
function summary(result) {
	const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
	const parts = [];
	if (result.modules.length) parts.push(count(result.modules.length, "module", "modules"));
	if (result.themes.length) parts.push(count(result.themes.length, "theme", "themes"));
	let text = parts.length ? `Linked ${parts.join(" and ")}.` : "Nothing new was linked.";
	if (result.skipped.length) {
		text += ` Left alone, ${result.skipped.length === 1 ? "as it's" : "as they're"} already installed from the Marketplace: ${result.skipped.map((each) => each.id).join(", ")}.`;
	}
	return text;
}

module.exports = { importFolder, summary, suggestedFolder };
