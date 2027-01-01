// test/review.test.js
// In short: Create Dashboard's review, in its three boxes
//
// The last step of Create Dashboard says what's about to be made, before
// Finish makes it (wizard-face.js, renderReviewStep). Since 2.1.0 it's
// three boxes (.wizard-review): this face, the theme's settings, and the
// widgets.
//
//   - This face: its name, title, theme and ID, and whether it gets an
//     Inport (and for which widgets: the ones whose module takes input)
//   - The theme's settings: in the theme's own groups, only the ones that
//     apply with these answers (a setting that follows one that doesn't
//     apply doesn't either), each said the way a person would say it: a
//     colour as its swatch and name, a direction in words, a slider as its
//     nearest word, a picture as "Your own picture"; no box for a theme
//     with no settings
//   - The widgets: in the order they'll be in, each with its size in the
//     theme (a size's name, or a share), or Hidden; no sizes for a theme
//     that lays its widgets out itself
//
// The page's own script is run here, with a stand-in for the browser's
// document, and its review drawn for faces set up by hand.

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const { formModules } = require("../core/widget-form");
const { uiStyles } = require("../core/ui-theme");
const { resetState, waitForPort, modulesDir, themesDir } = helpers;

const WIZARD = 3999;

const THEME = "rv-theme";
const SLIDER_THEME = "rv-slider";
const PLAIN_THEME = "rv-plain";
const INPUT_MODULE = "rv-input";
const PLAIN_MODULE = "rv-module";

const FOLDERS = [
	path.join(themesDir, THEME),
	path.join(themesDir, SLIDER_THEME),
	path.join(themesDir, PLAIN_THEME),
	path.join(modulesDir, INPUT_MODULE),
	path.join(modulesDir, PLAIN_MODULE)
];

function write(folder, name, value) {
	fs.mkdirSync(folder, { recursive: true });
	fs.writeFileSync(path.join(folder, name), typeof value === "string" ? value : JSON.stringify(value));
}

function writeFixtures() {
	// A theme shaped like Tessera: grouped settings, some only for some
	// answers, with sizes by name, Hidden and an order
	const theme = path.join(themesDir, THEME);
	write(theme, "theme.json", { name: "RV Theme" });
	write(theme, "index.html", "<!DOCTYPE html><title>RV</title>");
	write(theme, "settings.json", { settings: [
		{ key: "tileColour", label: "Tile colour", type: "select", options: ["Blue", "Custom"], default: "Blue", swatches: { Blue: "#1e6fd9" }, group: "Tiles" },
		{ key: "tileCustom", label: "Custom colour", type: "color", default: "#ff8800", swatches: { Amber: "#ff8800" }, showWhen: { key: "tileColour", equals: "Custom" }, group: "Tiles" },
		{ key: "rows", label: "Rows", type: "select", options: ["4", "5"], default: "5", group: "Rows" },
		{ key: "background", label: "Background", type: "select", options: ["None", "Solid", "Gradient", "Wallpaper"], default: "None", group: "Background" },
		{ key: "backgroundColor", label: "Colour", type: "color", default: "#112233", showWhen: { key: "background", equals: ["Solid", "Gradient"] }, group: "Background" },
		{ key: "gradientDirection", label: "Direction", type: "direction", default: 135, showWhen: { key: "background", equals: "Gradient" }, group: "Background" },
		{ key: "wallpaper", label: "Wallpaper", type: "instance", picture: "wallpaperPicture", showWhen: { key: "background", equals: "Wallpaper" }, group: "Background" },
		{ key: "wallpaperPicture", label: "Picture", type: "picture", showWhen: { key: "wallpaper", equals: "picture" }, group: "Background" },
		{ key: "wallpaperBrightness", label: "Brightness", type: "brightness", default: 0, showWhen: { key: "background", equals: "Wallpaper" }, group: "Background" },
		{ key: "speed", label: "Scroll speed", type: "slider", labels: ["Slow", "Medium", "Fast"], default: 50, group: "Motion" },
		{ key: "clock", label: "Show the clock", type: "boolean", default: true }
	] });
	write(theme, "editor.json", {
		sizes: [{ name: "Small", percent: 25 }, { name: "Wide", percent: 100 }],
		defaultSize: "Small",
		hide: true,
		order: true
	});

	// A theme that takes a share itself (a Size slider), with no settings
	const slider = path.join(themesDir, SLIDER_THEME);
	write(slider, "theme.json", { name: "RV Slider" });
	write(slider, "index.html", "<!DOCTYPE html><title>RV Slider</title>");
	write(slider, "editor.json", { defaultSize: 40 });

	// A theme that lays its widgets out itself: no editor.json
	const plain = path.join(themesDir, PLAIN_THEME);
	write(plain, "theme.json", { name: "RV Plain" });
	write(plain, "index.html", "<!DOCTYPE html><title>RV Plain</title>");
	write(plain, "settings.json", { settings: [{ key: "accent", label: "Accent", type: "text", default: "teal" }] });

	// A module that takes input (an input.json), and one that doesn't
	const input = path.join(modulesDir, INPUT_MODULE);
	write(input, "module.json", { name: "RV Input" });
	write(input, "input.json", { controls: [{ key: "tap", type: "button", label: "Tap" }] });
	write(input, "index.js", "module.exports = async () => ({ title: 'RV Input', content: [] });");

	const module = path.join(modulesDir, PLAIN_MODULE);
	write(module, "module.json", { name: "RV Module" });
	write(module, "index.js", "module.exports = async () => ({ title: 'RV Module', content: [] });");
}

let page;

// The wizard's own script, run once: everything from its data to the
// review, with a document that has nothing in it
async function loadWizard() {
	const html = await (await fetch(`http://127.0.0.1:${WIZARD}/create-dashboard`)).text();
	const script = html.split("<script>").map((part) => part.split("</script>")[0])
		.find((part) => part.includes("// ---- the review ----"));

	assert.ok(script, "the page has the review's script");

	const start = script.indexOf("const MODULES =");
	const end = script.indexOf("// ---- moving between steps ----");
	assert.ok(start !== -1 && end > start, "the script's data and its review are where they should be");

	const noop = () => {};
	page = {
		document: { addEventListener: noop, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null },
		window: { addEventListener: noop },
		console
	};
	vm.createContext(page);
	vm.runInContext(script.slice(start, end), page);
}

// The review for a face the wizard holds, as HTML
function review(face) {
	page.given = face;
	return vm.runInContext(`
		face.name = given.name || "";
		face.title = given.title || "";
		face.theme = given.theme || null;
		face.instances = given.instances || [];
		face.themeConfig = given.themeConfig || {};
		face.order = given.order || null;
		renderReviewStep();
	`, page);
}

// A box of the review, by its class, with its lines as [what, set to]
function box(html, name) {
	const at = html.indexOf(`class="segment ${name}"`);
	if (at === -1) return null;

	const next = html.indexOf('class="segment ', at + 1);
	const part = html.slice(at, next === -1 ? html.length : next);
	const rows = [...part.matchAll(/<div class="review-row"><strong>(.*?)<\/strong><span>(.*?)<\/span><\/div>/g)]
		.map((match) => [match[1], match[2]]);

	return { html: part, rows, value: (what) => (rows.find((row) => row[0] === what) || [])[1] };
}

function instance(module, label, themeConfig) {
	return { module, label: label || "", config: {}, themeConfig: themeConfig || {} };
}

test.before(async () => {
	resetState();
	writeFixtures();
	require("../core/wizard-face")();
	await waitForPort(WIZARD);
	await loadWizard();
});

test.after(() => {
	for (const folder of FOLDERS) fs.rmSync(folder, { recursive: true, force: true });
});

test("the wizard knows which modules take input", () => {
	const modules = formModules();

	assert.strictEqual(modules.find((module) => module.id === INPUT_MODULE).input, true);
	assert.strictEqual(modules.find((module) => module.id === PLAIN_MODULE).input, false);
});

test("three boxes: this face, the theme's settings, the widgets", () => {
	const html = review({
		name: "Kitchen",
		title: "Good morning",
		theme: THEME,
		instances: [instance(INPUT_MODULE, "Buttons"), instance(PLAIN_MODULE)]
	});

	assert.ok(html.startsWith('<div class="wizard-review">'), "its own layout");

	const face = box(html, "review-face");
	assert.ok(face.html.includes("<h2>This face</h2>"));
	assert.deepStrictEqual(face.rows.map((row) => row[0]), ["Name", "Title", "Theme", "ID", "Inport"]);
	assert.strictEqual(face.value("Name"), "Kitchen");
	assert.strictEqual(face.value("Title"), "Good morning");
	assert.strictEqual(face.value("Theme"), "RV Theme");
	assert.match(face.value("ID"), /^\d+$/, "the number the face will get");
	assert.strictEqual(face.value("Inport"), "Yes, for Buttons", "only the widget whose module takes input");

	assert.ok(box(html, "review-theme").html.includes("<h2>RV Theme</h2>"), "the theme's settings under its name");
	assert.ok(box(html, "review-modules").html.includes("<h2>Modules</h2>"));
});

test("a face with nothing that takes input gets no Inport; blanks say so", () => {
	const html = review({ theme: null, instances: [instance(PLAIN_MODULE)] });
	const face = box(html, "review-face");

	assert.strictEqual(face.value("Inport"), "No");
	assert.strictEqual(face.value("Title"), "None");
	assert.strictEqual(face.value("Theme"), "None");
	assert.ok(face.value("Name").length > 0, "the name it will be given");
	assert.strictEqual(box(html, "review-theme"), null, "no theme, no theme box");
	assert.deepStrictEqual(box(html, "review-modules").rows, [["RV Module", "RV Module"]], "and no size");
});

test("the theme's settings: in its groups, only those that apply", () => {
	const html = review({
		theme: THEME,
		instances: [instance(PLAIN_MODULE)],
		// Solid: a colour, but no direction and nothing about a wallpaper,
		// even the picture left from an earlier answer
		themeConfig: { tileColour: "Blue", background: "Solid", backgroundColor: "#112233", wallpaper: "picture", speed: 90, clock: false }
	});
	const theme = box(html, "review-theme");

	const groups = [...theme.html.matchAll(/<h3 class="review-group">(.*?)<\/h3>/g)].map((match) => match[1]);
	assert.deepStrictEqual(groups, ["Tiles", "Background", "Motion"], "in the order the theme gives them; none for the ungrouped, or for one line that says it already");

	assert.deepStrictEqual(theme.rows.map((row) => row[0]), ["Tile colour", "Rows", "Background", "Colour", "Scroll speed", "Show the clock"]);
	assert.ok(theme.html.includes("segment-scroll"), "it scrolls when it's long");
});

test("each answer as a person would say it", () => {
	const gradient = box(review({
		theme: THEME,
		instances: [instance(PLAIN_MODULE)],
		themeConfig: { tileColour: "Custom", tileCustom: "#FF8800", background: "Gradient", backgroundColor: "#abcdef", gradientDirection: 90, speed: 10, clock: true }
	}), "review-theme");

	assert.strictEqual(gradient.value("Tile colour"), "Custom");
	assert.strictEqual(gradient.value("Custom colour"), '<span class="tint-swatch" style="--colour: #FF8800"></span>Amber', "a swatch's own name");
	assert.strictEqual(gradient.value("Colour"), '<span class="tint-swatch" style="--colour: #abcdef"></span>#ABCDEF', "or its code");
	assert.strictEqual(gradient.value("Direction"), "Left to right");
	assert.strictEqual(gradient.value("Scroll speed"), "Slow", "the slider's nearest word");
	assert.strictEqual(gradient.value("Show the clock"), "On");

	const blue = box(review({ theme: THEME, instances: [], themeConfig: { tileColour: "Blue" } }), "review-theme");
	assert.strictEqual(blue.value("Tile colour"), '<span class="tint-swatch" style="--colour: #1e6fd9"></span>Blue', "a choice with a colour of its own");
	assert.strictEqual(blue.value("Scroll speed"), "Medium", "unanswered: the theme's default");

	const wallpaper = box(review({
		theme: THEME,
		instances: [instance(PLAIN_MODULE, "Photos")],
		themeConfig: { background: "Wallpaper", wallpaper: "picture", wallpaperBrightness: -20 }
	}), "review-theme");

	assert.strictEqual(wallpaper.value("Wallpaper"), "Your own picture");
	assert.strictEqual(wallpaper.value("Picture"), "Set on the theme page, once the face is made");
	assert.strictEqual(wallpaper.value("Brightness"), "20% darker");

	const widget = box(review({
		theme: THEME,
		instances: [instance(PLAIN_MODULE, "Photos")],
		themeConfig: { background: "Wallpaper", wallpaper: "wizard-instance-0" }
	}), "review-theme");

	assert.strictEqual(widget.value("Wallpaper"), "Photos", "a widget, by what it's called here");
	assert.strictEqual(widget.value("Picture"), undefined, "no picture to pick for it");
	assert.strictEqual(widget.value("Brightness"), "Original");
});

test("the widgets: in the arranged order, each with its size or Hidden", () => {
	const html = review({
		theme: THEME,
		instances: [
			instance(PLAIN_MODULE, "Big one", { size: "Wide", hidden: false }),
			instance(INPUT_MODULE, "", { size: "Small", hidden: true }),
			instance(PLAIN_MODULE, "", { size: "Huge" })
		],
		order: [1, 2, 0]
	});

	assert.deepStrictEqual(box(html, "review-modules").rows, [
		["RV Input", "RV Input · Hidden"],
		["RV Module 2", "RV Module · Small"],
		["Big one", "RV Module · Wide"]
	], "a size the theme doesn't have reads as its default");
});

test("a share for a theme that takes one; none for one that lays itself out", () => {
	const slider = review({
		theme: SLIDER_THEME,
		instances: [instance(PLAIN_MODULE, "", { size: 65, hidden: true }), instance(PLAIN_MODULE, "", {})]
	});

	assert.deepStrictEqual(box(slider, "review-modules").rows, [
		["RV Module 1", "RV Module · 65%"],
		["RV Module 2", "RV Module · 40%"]
	], "Hidden only where the theme offers it; unset, its default");
	assert.strictEqual(box(slider, "review-theme"), null, "a theme with no settings gets no box for them");

	const plain = review({
		theme: PLAIN_THEME,
		instances: [instance(PLAIN_MODULE, "", { size: "Wide" })],
		themeConfig: { accent: "plum" }
	});

	assert.deepStrictEqual(box(plain, "review-modules").rows, [["RV Module", "RV Module"]]);
	assert.deepStrictEqual(box(plain, "review-theme").rows, [["Accent", "plum"]]);
	assert.ok(!box(plain, "review-theme").html.includes("review-group"), "no group, no heading");
});

test("names typed by the person can't become markup", () => {
	const html = review({ name: "<b>x</b>", theme: null, instances: [instance(PLAIN_MODULE, "<i>y</i>")] });

	assert.ok(!html.includes("<b>x</b>") && html.includes("&lt;b&gt;x&lt;/b&gt;"));
	assert.ok(!html.includes("<i>y</i>"));
});

test("the layout: three areas side by side, stacked on a tall screen", () => {
	const css = uiStyles();

	assert.match(css, /\.wizard-review \{[^}]*grid-template-rows: auto minmax\(0, 1fr\) minmax\(0, 1fr\);\s*grid-template-areas: "face" "theme" "modules";/, "this face as tall as its lines, the rest shared");
	assert.match(css, /@media \(orientation: landscape\) \{\s*\.wizard-review \{[^}]*grid-template-areas: "face modules" "theme modules";/);
	assert.match(css, /\.wizard-review:not\(:has\(\.review-theme\)\) \{[^}]*grid-template-areas: "face modules";/, "no theme box, no gap for one");
	assert.match(css, /\.review-theme \{ grid-area: theme; \}/);
	assert.match(css, /\.review-row \.tint-swatch \{/, "a colour's swatch in a line");
});
