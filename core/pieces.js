// core/pieces.js
// A module's pieces, and how much of them a widget gets (since 2.1.0).
//
// THE AGREEMENT
//
// Every module says what it can show, as pieces, in its Info order: a
// priority setting whose options are pieces, each with a name and a type
// (one of the block types, envelope.js BLOCK_TYPES):
//
//     { "key": "fieldOrder", "label": "Info order", "type": "priority",
//       "options": [
//         { "name": "Temperature", "type": "pair" },
//         { "name": "Condition", "type": "text" },
//         { "name": "Events", "type": "event", "upTo": "maxEvents" }
//       ] }
//
// A piece is one unit of what the module sends: a value, a picture, a
// clock, an event. A list (events, containers, clocks) is one piece that
// can be there several times: `upTo` says how many at most, as a whole
// number or as the key of one of the module's own number settings (the
// user picks). A module that doesn't say what its pieces are isn't
// supported by OmniCore 2.1: its widgets say it needs updating.
//
// The user puts the pieces in the order they care about. When the module
// has more than one Info order (one per source, say), the one that counts
// is the one shown for the widget's settings (its showWhen and widget
// type), as on its settings page.
//
// HOW MUCH A WIDGET GETS
//
// A widget's size, to OmniCore, is a percentage: how much of its module's
// pieces it shows, 1 to 100 (a theme with sizes of its own translates each
// one to a percentage in its editor.json, editor-file.js). OmniCore turns
// that into a count, one rule for every module:
//
//     count = the percentage of all its pieces, rounded up, at least 1
//
// so 30% of Weather's 10 pieces is 3, and 1% of anything is its first
// piece, the one that matters most. A list counts every time it can be
// there: Events up to 10 is 10 pieces. The module is called with that
// count (module-api.js) and the pieces it covers, in the user's order
// (`omni.pieces`), and sends those.
//
// FOR THE ADVANCED EDITOR
//
// The editor shows a theme every widget as it would be, without asking any
// module for anything: each piece as a placeholder block of its type, a
// name and "███" where a value goes (placeholders below). A theme draws
// them with the same code it draws real ones with.

const { readSchema, applyDefaults } = require("./module-config");
const widgetTypes = require("./widget-types");
const { toBlocks } = require("./envelope");
const { readSystemTime } = require("./time-service");

// The most one list piece can be, whatever its setting says
const MOST_IN_A_LIST = 500;

// The Info order that counts for a widget with these settings: the first
// one that says what its pieces are and is shown for its widget type and
// its showWhen, as on its settings page. Null when it has none.
function infoOrderField(schema, config) {
	const type = config[widgetTypes.KEY];

	return schema.find((field) => {
		if (field.type !== "priority" || !field.pieces) return false;
		const tag = field.widgets;
		if (tag && tag !== "all" && !(Array.isArray(tag) && tag.includes(type))) return false;
		const when = field.showWhen;
		return !when || [].concat(when.equals).includes(config[when.key]);
	}) || null;
}

// How many times a piece can be there: 1, or a list's upTo (a number, or
// the module's own setting of that name)
function timesOf(piece, config) {
	if (piece.upTo === undefined) return 1;
	const wanted = typeof piece.upTo === "number" ? piece.upTo : Math.floor(Number(config[piece.upTo]));
	if (!Number.isFinite(wanted) || wanted < 1) return 1;
	return Math.min(wanted, MOST_IN_A_LIST);
}

// A module's pieces for a widget, in the user's order, or null when the
// module doesn't say what its pieces are (not supported by 2.1).
//
//   moduleId  the widget's module
//   config    the widget's module settings, defaults filled in (module-
//             config.js applyDefaults), so its Info order is in order
//
// Returns { key, pieces: [{ name, type, kind, upTo, times }], total }: `key` is
// the Info order's setting, `total` every piece counting each list as
// many times as it can be there.
function declared(moduleId, config) {
	let schema;
	try {
		schema = readSchema(moduleId);
	} catch (error) {
		return null;
	}

	const field = infoOrderField(schema, config || {});
	if (!field) return null;

	const stored = Array.isArray(config[field.key]) ? config[field.key] : field.options;
	const pieces = stored
		.filter((name) => field.pieces[name])
		.map((name) => ({ name, ...field.pieces[name], times: timesOf(field.pieces[name], config) }));

	if (!pieces.length) return null;

	return { key: field.key, pieces, total: pieces.reduce((sum, piece) => sum + piece.times, 0) };
}

// The same for an instance on a face (its stored settings)
function declaredFor(instance) {
	return declared(instance.module, applyDefaults(instance.module, instance.config));
}

// The kinds of time a widget's pieces show ("clock", "timer"), each once,
// in the order its pieces give them: [] when it shows no time, or its
// module doesn't say what its pieces are. What the Advanced Editor offers
// a Clock face and 12 or 24 hours for (editor-file.js clockSettings).
function timeKinds(found) {
	const kinds = [];
	for (const piece of (found && found.pieces) || []) {
		if (piece.type === "time" && piece.kind && !kinds.includes(piece.kind)) kinds.push(piece.kind);
	}
	return kinds;
}

// The same for an instance on a face. A module that can't be read shows
// no time.
function timeKindsFor(instance) {
	try {
		return timeKinds(declaredFor(instance));
	} catch (error) {
		return [];
	}
}

// A percentage as OmniCore keeps it: a whole number from 1 to 100. Anything
// unusable is 100 (everything).
function percentOf(value) {
	if (value === undefined || value === null || value === "" || typeof value === "boolean") return 100;
	const number = Math.round(Number(value));
	if (!Number.isFinite(number)) return 100;
	return Math.max(1, Math.min(100, number));
}

// How many pieces a percentage of them is: rounded up, at least 1, never
// more than there are
function countFor(percent, found) {
	if (!found) return Infinity;
	const share = percentOf(percent) / 100;
	return Math.max(1, Math.min(found.total, Math.ceil(share * found.total)));
}

// The pieces a count covers, in order: each name, a list's as many times
// as it's there ("Events", "Events", "Events")
function wanted(found, count) {
	if (!found) return [];
	const names = [];
	for (const piece of found.pieces) {
		for (let time = 0; time < piece.times; time++) names.push(piece.name);
	}
	return names.slice(0, count);
}

// ---------------------------------------------------------------------
// Placeholders, for the Advanced Editor

const BAR = "███";

// A plain picture: a frame, a sun, two hills
const PICTURE = "data:image/svg+xml," + encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90">' +
	'<rect width="160" height="90" fill="#5b6478"/>' +
	'<circle cx="118" cy="28" r="11" fill="#c9cfdb"/>' +
	'<path d="M0 90 L52 40 L84 70 L104 54 L160 90 Z" fill="#8e97aa"/></svg>'
);

// One piece as a block of its type, with nothing real in it. `first` says
// it's the widget's first piece, the one shown biggest.
function placeholder(piece, first) {
	switch (piece.type) {
		case "text":
			return { type: "text", value: BAR, emphasis: first ? "primary" : "secondary" };
		case "quote":
			return { type: "quote", value: "████ ██ ██████ ████" };
		case "pair":
			return first ? { type: "pair", label: piece.name, value: BAR, emphasis: "primary" } : { type: "pair", label: piece.name, value: BAR };
		case "image":
			return { type: "image", url: PICTURE, alt: piece.name, fit: "cover" };
		case "background":
			return { type: "background", url: PICTURE };
		case "progress":
			return { type: "progress", value: 0.6, label: piece.name };
		case "qr":
			return { type: "qr", value: "omnicore", label: piece.name, fallback: piece.name };
		case "time":
			// A clock at OmniCore's own time, and a timer ten minutes long
			// with three to go, both running: a theme with clock faces
			// ticks them in the editor the way it would on the wall
			return piece.kind === "timer"
				? { type: "time", kind: "timer", timestamp: readSystemTime().timestamp, position: 180, counting: "down", running: true, duration: 600 }
				: { type: "time", kind: "clock", ...readSystemTime() };
		case "graphdata":
			return { type: "graphdata", points: [3, 5, 4, 7, 5, 8, 6, 9].map((y, x) => ({ x, y })), unit: "" };
		case "event":
			return { type: "event", start: "2026-01-01", end: "2026-01-01", summary: "████████" };
		default:
			return { type: "text", value: BAR };
	}
}

// Every piece a widget could show, as placeholder blocks, in order, each
// list as many times as it can be there. The editor shows the first
// `count` of them. With their plain text, as /api gives every block.
function placeholders(found) {
	if (!found) return [];
	const blocks = [];
	for (const piece of found.pieces) {
		for (let time = 0; time < piece.times; time++) blocks.push(placeholder(piece, blocks.length === 0));
	}
	return toBlocks({ content: blocks });
}

module.exports = {
	MOST_IN_A_LIST,
	infoOrderField,
	declared,
	declaredFor,
	timeKinds,
	timeKindsFor,
	percentOf,
	countFor,
	wanted,
	placeholders
};
