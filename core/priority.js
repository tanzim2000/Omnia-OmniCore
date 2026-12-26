// core/priority.js
// Support for `priority` settings (an "Info order"): a named list of the
// things a module can show, which the user reorders to say what matters to
// them, and the count a module is asked for.
//
// HOW CONTENT IS CUT, SINCE 2.1.0
//
// A module declares its pieces (a `priority` setting's options), sorts
// them by the user's order, and sends the first `count` of them. Position
// is importance: the first piece is the one worth reading from across a
// room, and it survives even the smallest tile. How many pieces a tile has
// room for is the theme's to know, so the theme says it, as a plain count
// of pieces. (Until 2.1.0 the theme sent a 1-100 "richness" and every
// module turned it into a count its own way, through share() and
// visible(); both are gone.)
//
// Two small jobs live here:
//
//   normalize()  keeps a stored order sane. Used by OmniCore when loading
//                and saving settings.
//   countOf()    reads the count a theme asked for. Used by OmniCore before
//                a module is called.

// A value coming back from a settings form is text, not an array — the
// browser has no notion of an array in an input. Accept either shape and
// always hand back a real array, so nothing downstream has to check.
function toArray(value) {
	if (Array.isArray(value)) {
		return value;
	}

	if (typeof value === "string" && value.trim() !== "") {
		try {
			const parsed = JSON.parse(value);
			return Array.isArray(parsed) ? parsed : [];
		} catch (error) {
			// Not JSON. Treat it as nothing rather than guessing — normalize
			// will rebuild the full list from the module's declared options.
			return [];
		}
	}

	return [];
}

// Reconcile a stored order against the list the module currently declares.
//
// Two things drift apart over time, and both are handled here rather than
// in every module:
//
//   - A module DROPS an item. The stored order still names it, so it is
//     left out rather than handed to a module that no longer knows what
//     that name means.
//   - A module ADDS an item. The stored order has never heard of it, so it
//     is appended at the end. The user's existing choices survive intact,
//     and the new item quietly shows up on larger tiles until they move it.
//
// This is the same instinct as a theme falling back to `block.text` for a
// block type it doesn't recognise: the list is allowed to change without
// breaking what somebody already configured.
function normalize(value, options) {
	const declared = Array.isArray(options) ? options : [];
	const stored = toArray(value);
	const kept = [];

	// Keep the user's order, dropping anything no longer declared. The
	// duplicate check matters because a hand-edited faces.json could name
	// the same item twice, and a module would then render it twice.
	for (const item of stored) {
		if (declared.includes(item) && !kept.includes(item)) {
			kept.push(item);
		}
	}

	// Anything declared but not mentioned goes on the end, in the order the
	// module declared it
	for (const item of declared) {
		if (!kept.includes(item)) {
			kept.push(item);
		}
	}

	return kept;
}

// The count a theme asked for (`?count=` on /api), as a module gets it:
//
//   a whole number of 1 or more   that many pieces ("3", or 3)
//   "all", missing or unreadable  Infinity: everything the module has
//
// Infinity rather than a big number, so `list.slice(0, count)` and
// `Math.min(total, count)` just work in a module, and a module that caps a
// long list itself ("the next 20 events") can tell "all" apart. Fractions
// round down; nothing under 1 asks for nothing, because an empty tile is
// worse than a cramped one.
function countOf(value) {
	if (value === undefined || value === null || value === "" || value === "all") {
		return Infinity;
	}

	const number = Math.floor(Number(value));

	if (!Number.isFinite(number)) {
		return Infinity;
	}

	return Math.max(1, number);
}

module.exports = { normalize, countOf };
