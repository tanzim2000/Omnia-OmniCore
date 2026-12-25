// test/docs-resource-names.test.js
// In short: The docs only name themes and modules that exist
//
// The guides (docs/*.md), the UI elements page (docs/ui-elements.js) and
// the README describe things in general: "a weather widget", "a theme
// with four tile sizes". Where one needs a real example, it names a theme
// or module that exists today, in the Omnia-Essentials repo. A resource
// that has been renamed or retired (the old `windows8` theme, now Tessera)
// must not be left behind as an example.
//
//   - Every theme or module named by its id (themes/<id>, modules/<id>,
//     "theme": "<id>", "module": "<id>", a themeConfigs key) is a real one,
//     or one of the made-up examples the guides build step by step
//   - No retired name is left anywhere in them
//
// ESSENTIALS lists what Omnia-Essentials has now. When it gains a theme or
// module and a doc uses it as an example, add it here; when it loses one,
// take it out, and this test finds every doc still leaning on it.
// CHANGELOG.md and BACKLOG.md are history and plans, so they're not read.

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ROOT = helpers.root;

// What Omnia-Essentials has, by id
const ESSENTIALS = {
	themes: ["mindoms8"],
	modules: ["bing-wallpaper", "calendar", "disk-space", "docker-status", "ntfy", "prayer-times", "system-stats", "weather", "world-clock"]
};

// The made-up ones the guides write out as examples
const MADE_UP = {
	themes: ["my-theme", "minimal"],
	modules: ["my-module", "countdown"]
};

// Names that once were real and aren't any more
const RETIRED = [/\bwindows8\b/i, /\bWindows 8\b/];

function docs() {
	const folder = path.join(ROOT, "docs");
	const files = fs.readdirSync(folder)
		.filter((name) => name.endsWith(".md") || name === "ui-elements.js")
		.map((name) => path.join("docs", name));
	return [...files, "README.md"].map((file) => ({ file, text: fs.readFileSync(path.join(ROOT, file), "utf-8") }));
}

// Every theme and module id a doc names, with where
function namedIn(text) {
	const found = [];
	const add = (kind, id, at) => found.push({ kind, id, line: text.slice(0, at).split("\n").length });

	// themes/<id> and modules/<id> as folders: not part of an address
	// (/getting-started/modules/link is a route, not a module)
	for (const match of text.matchAll(/(^|[^/\w])(themes|modules)\/([a-z0-9][a-z0-9-]*)/g)) {
		add(match[2], match[3], match.index);
	}
	for (const match of text.matchAll(/"(theme|module)":\s*"([a-z0-9][a-z0-9-]*)"/g)) {
		add(match[1] + "s", match[2], match.index);
	}
	for (const match of text.matchAll(/"themeConfigs":\s*\{\s*"([a-z0-9][a-z0-9-]*)"/g)) {
		add("themes", match[1], match.index);
	}
	return found;
}

test("every theme or module a doc names by its id exists, or is a made-up example", () => {
	const problems = [];
	for (const { file, text } of docs()) {
		for (const { kind, id, line } of namedIn(text)) {
			if (!ESSENTIALS[kind].includes(id) && !MADE_UP[kind].includes(id)) {
				problems.push(`${file}:${line} names ${kind.slice(0, -1)} "${id}", which doesn't exist`);
			}
		}
	}
	assert.deepEqual(problems, [], "\n" + problems.join("\n"));
});

test("no retired theme or module name is left in the docs", () => {
	const problems = [];
	for (const { file, text } of docs()) {
		text.split("\n").forEach((line, index) => {
			// README's "Windows:" is the operating system, not a theme
			if (RETIRED.some((name) => name.test(line))) problems.push(`${file}:${index + 1}: ${line.trim().slice(0, 80)}`);
		});
	}
	assert.deepEqual(problems, [], "\n" + problems.join("\n"));
});

test("the check itself catches a retired example", () => {
	const named = namedIn('"themeConfigs": { "windows8": { "size": "Wide" } } and themes/windows8 but not /x/modules/link');
	assert.deepEqual(named.map((one) => one.kind + ":" + one.id), ["themes:windows8", "themes:windows8"]);
});
