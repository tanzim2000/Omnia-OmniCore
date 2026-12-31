// core/priority.js
// Support for `priority` settings (an "Info order"): a named list of the
// things a module can show, which the user reorders to say what matters to
// them.
//
// HOW CONTENT IS CUT, SINCE 2.1.0
//
// A module's Info order is also where it says what its pieces are, each
// with a type (core/pieces.js), and the user's order is importance: the
// first piece is the one worth reading from across a room, and it survives
// even the smallest widget. A widget's size is a share of the pieces, a
// percentage; OmniCore turns it into a count and the module sends that
// many, in this order. (Until 2.1.0 the theme sent a 1-100 "richness" and
// every module turned it into a count its own way, through share() and
// visible(); both are gone, and the one rule is OmniCore's now.)
//
// The job here: normalize() keeps a stored order sane. Used by OmniCore
// when loading and saving settings.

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

module.exports = { normalize };
