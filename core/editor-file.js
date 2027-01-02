// core/editor-file.js
// A theme's editor.json (since 2.1.0): what a person may change about each
// widget on a face, and what the theme answers in the Advanced Editor.
//
// The theme draws itself in the Advanced Editor (editor-page.js), the way
// it draws itself on the wall; OmniCore holds the list, the controls and
// Save around it, and never needs to know how the theme lays anything out.
// This file says what those controls are.
//
//     {
//       "sizes": [
//         { "name": "Small",  "percent": 10, "shape": [1, 1] },
//         { "name": "Medium", "percent": 30, "shape": [2, 2] }
//       ],
//       "defaultSize": "Medium",
//       "hide": true,
//       "order": true,
//       "perWidget": [ { "key": "tileColour", "label": "Tile colour", "type": "color" } ],
//       "clockFaces": [
//         { "name": "Digital", "kinds": ["clock", "timer"] },
//         { "name": "Analog", "kinds": ["clock"] }
//       ],
//       "answers": ["play", "pause", "show", "try"]
//     }
//
//   sizes        optional. A widget's size, to OmniCore, is a percentage:
//                how much of its module's pieces it shows (pieces.js). A
//                theme with no sizes offers exactly that, a Size from 1 to
//                100. A theme with sizes of its own translates each to a
//                percentage here; people pick by name, and the module is
//                asked for that percentage. `shape` (two whole numbers,
//                wide and tall) only draws the size's little picture on
//                its button.
//   defaultSize  where a new widget starts: one of the sizes by name, or,
//                with no sizes, a percentage. Left out: the first size, or
//                50%.
//   hide         true when the theme offers a way to hide a widget (it keeps
//                running, off the screen). Without it the theme decides for
//                itself what to show.
//   order        true when people may rearrange the widgets
//   perWidget    settings the theme offers on every widget, declared like
//                any other settings (a colour, say)
//   clockFaces   the ways the theme draws a `time` block (since 2.1.0),
//                each with the kinds of time it draws ("clock", "timer").
//                A widget whose pieces show time gets a Clock face, from
//                the faces that draw its kind; the first such face is
//                where it starts. A widget with a clock also gets 24 or 12
//                hours, whatever the faces: OmniCore's clock engine turns
//                the time into that (clock-engine.js), so every face draws
//                both. A theme with no faces for a kind shows the block's
//                text there.
//   answers      what the theme answers in the Advanced Editor besides
//                drawing itself: "play" and "pause" (its motion), "show"
//                (bring one widget into view), "try" (say whether it would
//                take an order, before it's made). OmniCore only offers
//                what the theme answers. See docs/Building theme.md.
//
// A theme with no editor.json isn't editable: it lays itself out, and asks
// modules for whatever share it likes (`?percent=` on /api). A file that is
// there but wrong counts as no file at all, so a theme is never half
// editable, with a line in the log saying what's wrong.

const fs = require("fs");
const path = require("path");
const paths = require("./paths");
const { usableFields } = require("./schema-fields");

// The keys OmniCore keeps for itself in a widget's theme settings: a
// per-widget setting can't be called one of these
const RESERVED = ["size", "hidden", "clockFace", "clockHours"];

// The kinds of time there are (envelope.js), and how a clock's hours can
// be read, the first where every clock starts: as a module sends them
const { TIME_KINDS } = require("./envelope");
const HOURS = ["24-hour", "12-hour"];

// What a theme can say it answers
const ANSWERS = ["play", "pause", "show", "try"];

// Keys editor.json had before it was settled, which mean nothing now
const RETIRED = ["layout", "tiles"];

// Where a theme with no sizes starts a new widget, when it doesn't say
const STANDARD_PERCENT = 50;

// Each warning once, not on every request (the file is read often)
const warned = new Set();

function warnOnce(message) {
	if (warned.has(message)) return;
	warned.add(message);
	console.log(`  ${message}`);
}

function isWhole(value, least, most) {
	return Number.isInteger(value) && value >= least && (most === undefined || value <= most);
}

// What's wrong with one size, or "" when nothing is
function sizeProblem(size, index, names) {
	if (!size || typeof size !== "object" || Array.isArray(size)) return `size ${index + 1} isn't an object`;
	if (typeof size.name !== "string" || !size.name.trim()) return `size ${index + 1} has no name`;
	if (names.includes(size.name.trim())) return `two sizes are called "${size.name.trim()}"`;
	if (!isWhole(size.percent, 1, 100)) return `size "${size.name}" needs a percent, a whole number from 1 to 100`;
	if (size.shape !== undefined && !(Array.isArray(size.shape) && size.shape.length === 2 && size.shape.every((cells) => isWhole(cells, 1, 12)))) {
		return `size "${size.name}": shape is two whole numbers from 1 to 12`;
	}
	return "";
}

// The theme's editor.json, checked and filled in, or null when the theme
// isn't editable (no file, or a wrong one)
function readEditor(themeId) {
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

	for (const key of RETIRED) {
		if (key in raw) warnOnce(`${owner}: "${key}" isn't read since OmniCore 2.1.0 (the theme draws itself in the editor)`);
	}

	// Sizes of its own, translated to percentages, or none
	const sizes = [];
	if (raw.sizes !== undefined) {
		if (!Array.isArray(raw.sizes) || raw.sizes.length === 0) return problem("sizes is a list of sizes, or left out");
		for (const [index, size] of raw.sizes.entries()) {
			const wrong = sizeProblem(size, index, sizes.map((one) => one.name));
			if (wrong) return problem(wrong);
			const kept = { name: size.name.trim(), percent: size.percent };
			if (size.shape) kept.shape = [size.shape[0], size.shape[1]];
			sizes.push(kept);
		}
	}

	let defaultSize;
	if (sizes.length) {
		const names = sizes.map((size) => size.name);
		if (raw.defaultSize !== undefined && !names.includes(raw.defaultSize)) {
			return problem(`defaultSize "${raw.defaultSize}" isn't one of its sizes`);
		}
		defaultSize = raw.defaultSize === undefined ? names[0] : raw.defaultSize;
	} else {
		if (raw.defaultSize !== undefined && !isWhole(raw.defaultSize, 1, 100)) {
			return problem("with no sizes, defaultSize is a percentage, a whole number from 1 to 100");
		}
		defaultSize = raw.defaultSize === undefined ? STANDARD_PERCENT : raw.defaultSize;
	}

	for (const key of ["hide", "order"]) {
		if (raw[key] !== undefined && typeof raw[key] !== "boolean") return problem(`${key} is true or false`);
	}

	// What it answers: only what there is, each once
	let answers = [];
	if (raw.answers !== undefined) {
		if (!Array.isArray(raw.answers)) return problem("answers is a list");
		for (const answer of raw.answers) {
			if (!ANSWERS.includes(answer)) {
				warnOnce(`${owner}: "${answer}" isn't something a theme answers (${ANSWERS.join(", ")}), so it's left out`);
			} else if (!answers.includes(answer)) {
				answers.push(answer);
			}
		}
	}

	// Its clock faces: each with a name of its own and the kinds of time
	// it draws. One that isn't right is left out, with a line saying why,
	// rather than the whole file (a theme still works without it: the
	// widget shows the block's text)
	const clockFaces = [];
	if (raw.clockFaces !== undefined) {
		if (!Array.isArray(raw.clockFaces)) {
			warnOnce(`${owner}: clockFaces is a list of faces, so it's left out`);
		} else {
			for (const [index, face] of raw.clockFaces.entries()) {
				const name = face && typeof face.name === "string" ? face.name.trim() : "";
				const kinds = face && Array.isArray(face.kinds) ? face.kinds.filter((kind, at) => TIME_KINDS.includes(kind) && face.kinds.indexOf(kind) === at) : [];
				if (!name) {
					warnOnce(`${owner}: clock face ${index + 1} has no name, so it's left out`);
				} else if (clockFaces.some((one) => one.name === name)) {
					warnOnce(`${owner}: two clock faces are called "${name}", so the second is left out`);
				} else if (!kinds.length) {
					warnOnce(`${owner}: clock face "${name}" draws no kind of time there is (${TIME_KINDS.join(", ")}), so it's left out`);
				} else {
					clockFaces.push({ name, kinds });
				}
			}
		}
	}

	// Per-widget settings, cleaned like any settings; one that takes a
	// name OmniCore keeps is left out
	const perWidget = usableFields(owner + " perWidget", raw.perWidget).filter((field) => {
		if (!RESERVED.includes(field.key)) return true;
		warnOnce(`${owner}: a per-widget setting can't be called "${field.key}", so it's left out`);
		return false;
	});

	return {
		sizes,
		defaultSize,
		hide: raw.hide === true,
		order: raw.order === true,
		perWidget,
		clockFaces,
		answers
	};
}

// A widget's clock settings in a theme, as the theme is handed them, for
// the kinds of time its pieces show (pieces.js timeKinds):
//
//   clockFace   which of the theme's faces draws it: the one picked, when
//               it draws one of the widget's kinds, else the first face
//               that does. Not there when no face does (or no theme).
//   clockHours  "24-hour" or "12-hour", for a widget with a clock
//
// Neither is there for a widget that shows no time. `config` is the
// widget's settings in the theme; the rest of it is kept as it is.
function clockSettings(editor, kinds, config) {
	const { clockFace, clockHours, ...rest } = config || {};
	const shows = Array.isArray(kinds) ? kinds : [];
	if (!shows.length) return rest;

	if (shows.includes("clock")) rest.clockHours = HOURS.includes(clockHours) ? clockHours : HOURS[0];

	const faces = ((editor && editor.clockFaces) || []).filter((face) => face.kinds.some((kind) => shows.includes(kind)));
	if (faces.length) rest.clockFace = faces.some((face) => face.name === clockFace) ? clockFace : faces[0].name;

	return rest;
}

// What Hidden says it does, wherever it's drawn
const HIDDEN_HELP = "Keeps it running without putting it on screen.";

// The settings each widget gets in this theme, as fields OmniCore's forms
// already draw: its size (its sizes by name, or a Size slider for a
// percentage), whether it's hidden (when the theme offers hiding), then
// the theme's per-widget settings
function widgetFields(editor) {
	if (!editor) return [];

	const fields = [
		editor.sizes.length
			? { key: "size", label: "Size", type: "select", options: editor.sizes.map((size) => size.name), default: editor.defaultSize }
			: { key: "size", label: "Size", type: "slider", labels: ["Least", "Half", "All"], default: editor.defaultSize }
	];

	if (editor.hide) {
		fields.push({
			key: "hidden",
			label: "Hidden",
			type: "boolean",
			default: false,
			help: HIDDEN_HELP
		});
	}

	return fields.concat(editor.perWidget);
}

// A widget's size as a percentage (pieces.js): its size's, or its own.
// A hidden widget gets everything, since a theme may still use it off
// screen (a wallpaper, say). `themeConfig` is the widget's settings in this
// theme, defaults filled in.
function percentFor(editor, themeConfig) {
	const config = themeConfig || {};
	if (config.hidden === true) return 100;

	if (editor.sizes.length) {
		const size = editor.sizes.find((one) => one.name === config.size) ||
			editor.sizes.find((one) => one.name === editor.defaultSize);
		return size.percent;
	}

	const own = Math.round(Number(config.size));
	return Number.isFinite(own) ? Math.max(1, Math.min(100, own)) : editor.defaultSize;
}

module.exports = { readEditor, widgetFields, percentFor, clockSettings, RESERVED, ANSWERS, HOURS, HIDDEN_HELP };
