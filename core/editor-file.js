// core/editor-file.js
// A theme's editor.json (since 2.1.0): what a person may change about each
// widget on a face, and how the theme lays its widgets out.
//
// The theme says what can be edited; OmniCore draws every control for it,
// the same way in every theme (like a browser drawing a page). Until the
// face editor exists, the controls are the "In <theme>" part of a widget's
// settings; the same file will drive the editor itself.
//
//     {
//       "layout": "tiles",
//       "tiles": { "flow": "columns", "rows": { "fromSetting": "rows" } },
//       "sizes": [
//         { "name": "Small",  "span": [1, 1], "fits": 1 },
//         { "name": "Medium", "span": [2, 2], "fits": 3, "fetches": "all" }
//       ],
//       "defaultSize": "Medium",
//       "hide": true,
//       "order": true,
//       "perWidget": [ { "key": "tileColour", "label": "Tile colour", "type": "color" } ]
//     }
//
//   layout       which kind of layout OmniCore draws in the editor. Only
//                "tiles" so far: a grid, each size taking span[0] x span[1]
//                of its cells. More kinds come later as new values.
//   tiles.flow   which way tiles fill the grid: "columns" or "rows"
//   tiles.rows   how many rows tall the grid is: a whole number, or
//                { "fromSetting": "<key>" } naming one of the theme's own
//                settings (settings.json)
//   sizes        each size's name, its room in grid cells, how many pieces
//                show at once (fits) and how many to ask a module for
//                (fetches: a number or "all"; left out, the same as fits).
//                OmniCore asks each module for its widget's size's fetches.
//   defaultSize  the size a new widget starts at. Left out: the first.
//   hide         true when the theme offers a way to hide a widget (it keeps
//                running, off the screen). Without it the theme decides for
//                itself what to show.
//   order        true when people may rearrange the widgets
//   perWidget    settings the theme offers on every widget, declared like
//                any other settings (a colour, say)
//
// A theme with no editor.json isn't editable: it lays itself out, and asks
// modules for whatever count it likes (`?count=` on /api). A file that is
// there but wrong counts as no file at all, so a theme is never half
// editable, with a line in the log saying what's wrong. The theme's own
// page should read the same file for its spans and counts, so what the
// editor shows and what the face draws can't disagree.

const fs = require("fs");
const path = require("path");
const paths = require("./paths");
const { usableFields } = require("./schema-fields");

// The keys OmniCore keeps for itself in a widget's theme settings: a
// per-widget setting can't be called one of these
const RESERVED = ["size", "hidden"];

// Layout kinds OmniCore can draw
const LAYOUTS = ["tiles"];
const FLOWS = ["columns", "rows"];

// Each warning once, not on every request (the file is read often)
const warned = new Set();

function warnOnce(message) {
	if (warned.has(message)) return;
	warned.add(message);
	console.log(`  ${message}`);
}

function isWhole(value, least) {
	return Number.isInteger(value) && value >= least;
}

// What's wrong with one size, or "" when nothing is
function sizeProblem(size, index, names) {
	if (!size || typeof size !== "object" || Array.isArray(size)) return `size ${index + 1} isn't an object`;
	if (typeof size.name !== "string" || !size.name.trim()) return `size ${index + 1} has no name`;
	if (names.includes(size.name.trim())) return `two sizes are called "${size.name.trim()}"`;
	if (!Array.isArray(size.span) || size.span.length !== 2 || !size.span.every((cells) => isWhole(cells, 1))) {
		return `size "${size.name}" needs a span of two whole numbers, 1 or more`;
	}
	if (!isWhole(size.fits, 1)) return `size "${size.name}" needs fits, a whole number, 1 or more`;
	if (size.fetches !== undefined && size.fetches !== "all" && !isWhole(size.fetches, 1)) {
		return `size "${size.name}": fetches is a whole number, 1 or more, or "all"`;
	}
	return "";
}

// The theme's editor.json, checked and filled in, or null when the theme
// isn't editable (no file, or a wrong one). `settingKeys`: the keys of the
// theme's own settings, which tiles.rows may name.
function readEditor(themeId, settingKeys) {
	if (!themeId) return null;

	const dir = path.join(paths.themesDir(), themeId);
	const file = path.join(dir, "editor.json");
	const owner = `Theme "${themeId}" editor.json`;

	// The file before 2.1.0, still there: say once that it does nothing
	if (fs.existsSync(path.join(dir, "instance-settings.json"))) {
		warnOnce(`Theme "${themeId}": instance-settings.json isn't read since OmniCore 2.1.0. Its place is editor.json.`);
	}

	if (!fs.existsSync(file)) return null;

	let raw;
	try {
		raw = JSON.parse(fs.readFileSync(file, "utf-8"));
	} catch (error) {
		warnOnce(`${owner} can't be read (${error.message}), so the theme isn't editable`);
		return null;
	}

	const problem = (text) => {
		warnOnce(`${owner}: ${text}, so the theme isn't editable`);
		return null;
	};

	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return problem("it isn't an object");
	if (!LAYOUTS.includes(raw.layout)) return problem(`the layout "${raw.layout}" isn't one OmniCore knows (only "tiles")`);

	const tiles = raw.tiles;
	if (!tiles || typeof tiles !== "object") return problem('"tiles" is missing');
	if (!FLOWS.includes(tiles.flow)) return problem('tiles.flow is "columns" or "rows"');

	let rows;
	if (isWhole(tiles.rows, 1)) {
		rows = tiles.rows;
	} else if (tiles.rows && typeof tiles.rows === "object" && typeof tiles.rows.fromSetting === "string") {
		if (!(settingKeys || []).includes(tiles.rows.fromSetting)) {
			return problem(`tiles.rows names the setting "${tiles.rows.fromSetting}", which isn't in the theme's settings.json`);
		}
		rows = { fromSetting: tiles.rows.fromSetting };
	} else {
		return problem('tiles.rows is a whole number or { "fromSetting": "<a setting>" }');
	}

	if (!Array.isArray(raw.sizes) || raw.sizes.length === 0) return problem("it has no sizes");
	const sizes = [];
	for (const [index, size] of raw.sizes.entries()) {
		const wrong = sizeProblem(size, index, sizes.map((one) => one.name));
		if (wrong) return problem(wrong);
		sizes.push({
			name: size.name.trim(),
			span: [size.span[0], size.span[1]],
			fits: size.fits,
			fetches: size.fetches === undefined ? size.fits : size.fetches
		});
	}

	const names = sizes.map((size) => size.name);
	if (raw.defaultSize !== undefined && !names.includes(raw.defaultSize)) {
		return problem(`defaultSize "${raw.defaultSize}" isn't one of its sizes`);
	}

	for (const key of ["hide", "order"]) {
		if (raw[key] !== undefined && typeof raw[key] !== "boolean") return problem(`${key} is true or false`);
	}

	// Per-widget settings, cleaned like any settings; one that takes a
	// name OmniCore keeps is left out
	const perWidget = usableFields(owner + " perWidget", raw.perWidget).filter((field) => {
		if (!RESERVED.includes(field.key)) return true;
		warnOnce(`${owner}: a per-widget setting can't be called "${field.key}", so it's left out`);
		return false;
	});

	return {
		layout: raw.layout,
		tiles: { flow: tiles.flow, rows },
		sizes,
		defaultSize: raw.defaultSize === undefined ? names[0] : raw.defaultSize,
		hide: raw.hide === true,
		order: raw.order === true,
		perWidget
	};
}

// The settings each widget gets in this theme, as fields OmniCore's forms
// already draw: its size, whether it's hidden (when the theme offers
// hiding), then the theme's per-widget settings
function widgetFields(editor) {
	if (!editor) return [];

	const fields = [
		{
			key: "size",
			label: "Tile size",
			type: "select",
			options: editor.sizes.map((size) => size.name),
			default: editor.defaultSize
		}
	];

	if (editor.hide) {
		fields.push({
			key: "hidden",
			label: "Hidden",
			type: "boolean",
			default: false,
			help: "Keeps it running without putting it on screen."
		});
	}

	return fields.concat(editor.perWidget);
}

// How many pieces to ask a widget's module for: its size's fetches, as a
// count (Infinity for "all"). A hidden widget gets everything, since a
// theme may still use it off screen (a wallpaper, say). `themeConfig` is
// the widget's settings in this theme, defaults filled in.
function countFor(editor, themeConfig) {
	const config = themeConfig || {};
	if (config.hidden === true) return Infinity;

	const size = editor.sizes.find((one) => one.name === config.size) ||
		editor.sizes.find((one) => one.name === editor.defaultSize);

	return size.fetches === "all" ? Infinity : size.fetches;
}

module.exports = { readEditor, widgetFields, countFor, RESERVED };
