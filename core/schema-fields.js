// core/schema-fields.js
// Makes a list of fields read from somebody else's JSON file safe to use.
//
// Modules and themes describe their settings as a list of fields:
//
//     "settings": [
//         { "key": "topic", "type": "text", "label": "Topic" },
//         { "key": "units", "type": "select", "options": ["metric", "imperial"] }
//     ]
//
// Everything in OmniCore that draws a form or fills in defaults walks that
// list and reads `field.key`, `field.options` and so on. One bad entry --
// a stray `null` left behind by a hand edit, a number, a field with no
// key -- used to make that walk throw, and the settings page for the
// whole face would fail to open.
//
// So every list is cleaned once, here, the moment it's read from disk, and
// nothing further along has to be careful. Same spirit as everything else
// OmniCore reads from a module: what's broken is dropped with a line in
// the log, never thrown, and the rest of the module keeps working.
//
// Used for settings.json and input.json (modules), and settings.json and
// instance-settings.json (themes).

// Each warning is logged once rather than on every request. These files
// are re-read every time a display asks for a tile, so without this one
// bad entry would fill the log every few seconds.
const warned = new Set();

const { cleanAsk } = require("./ask-first");
const { sliderNumber } = require("./slider-field");
const { brightnessNumber } = require("./brightness-field");
const { directionNumber } = require("./direction-field");

function warnOnce(message) {
	if (warned.has(message)) {
		return;
	}

	warned.add(message);
	console.log(`  ${message}`);
}

// Is this something a list of choices can hold? Plain text or a number.
// A null, an object or a list in there would show up as "null" or
// "[object Object]" in the form, or throw.
function isChoice(value) {
	return typeof value === "string" || (typeof value === "number" && Number.isFinite(value));
}

// The usable fields out of a list read from a file.
//
// `owner` is only for the log line, e.g. 'Module "ntfy" settings.json'.
// `fields` is whatever the file had. Anything that isn't a list at all
// counts as an empty one.
//
// A field is kept when it's an object with a name (`key`) that is
// non-empty text. Two parts of a kept field are tidied as well, because
// they're read without checking:
//
//   options    choices for a select or priority field: anything that
//              isn't text or a number is taken out of the list
//   showWhen   "only show me when another field has this value": must be
//              an object naming that field and the value (`equals`), or
//              it's taken off and the field is simply always shown
//   ask        a select's options that ask before they're taken (see
//              ask-first.js): only entries for real options, each with a
//              question, and `into` only when it names another setting
//              in this same list
//   labels     a slider's words under its track (see slider-field.js):
//              only non-empty text is kept
//   colours    a direction's two colour settings, shown on its dial (see
//              direction-field.js): two names, or it's taken off
//   default    a slider's starting point: a number from 0 to 100, or it's
//              taken off and the slider starts in the middle
//   group      which box the setting goes in on a face's theme page
//              (unreleased, after 2.0.2): non-empty text, trimmed, or it's
//              taken off and the setting goes in the box for the rest
//   swatches   colours by name (unreleased, after 2.0.2). On a select,
//              its options drawn as colour chips on a face's theme page:
//              only entries for real options. On a color, quick picks in
//              the colour wheel. Each a colour like #0078d7.
//   picture    on an instance setting (unreleased, after 2.0.2): the name
//              of a picture setting in the same list. The list then offers
//              "Your own picture" after the widgets, and no None. Taken off
//              when it doesn't name one.
//
// A picture setting (picture-field.js) is only kept where `options` says
// pictures are allowed ({ pictures: true }): a theme's own settings, for
// now. Anywhere else it's skipped, with a line in the log.
function usableFields(owner, fields, options) {
	const allowPictures = Boolean(options && options.pictures);

	if (!Array.isArray(fields)) {
		return [];
	}

	const kept = [];

	for (let index = 0; index < fields.length; index++) {
		const field = fields[index];

		// A field is an object. Not null, not a list, not a number.
		if (!field || typeof field !== "object" || Array.isArray(field)) {
			warnOnce(
				`${owner}: entry ${index + 1} isn't a setting (found ${JSON.stringify(field)}), so it was skipped.`
			);
			continue;
		}

		// Without a name there's nowhere to store its value
		if (typeof field.key !== "string" || !field.key.trim()) {
			warnOnce(`${owner}: entry ${index + 1} has no "key", so it was skipped.`);
			continue;
		}

		if (field.type === "picture" && !allowPictures) {
			warnOnce(`${owner}: setting "${field.key}" is a picture, which only a theme's own settings can have for now, so it was skipped.`);
			continue;
		}

		let clean = field;

		if ("options" in field) {
			const options = Array.isArray(field.options) ? field.options : [];
			const choices = options.filter(isChoice);

			if (!Array.isArray(field.options) || choices.length !== options.length) {
				warnOnce(
					`${owner}: setting "${field.key}" had choices that aren't text or numbers; those were skipped.`
				);
				clean = { ...clean, options: choices };
			}
		}

		if ("showWhen" in field) {
			const when = field.showWhen;

			// A showWhen with nothing to compare against would hide its
			// field for good, with no way to bring it back
			if (
				!when ||
				typeof when !== "object" ||
				typeof when.key !== "string" ||
				when.equals === undefined ||
				when.equals === null
			) {
				warnOnce(
					`${owner}: setting "${field.key}" has a "showWhen" without a "key" and an "equals", so it's always shown.`
				);

				const { showWhen, ...rest } = clean;
				clean = rest;
			}
		}

		if (field.type === "slider") {
			const labels = Array.isArray(field.labels) ? field.labels : [];
			const words = labels.filter((word) => typeof word === "string" && word.trim());

			if ("labels" in field && (!Array.isArray(field.labels) || words.length !== labels.length)) {
				warnOnce(`${owner}: setting "${field.key}" had slider labels that aren't words; those were skipped.`);
			}

			clean = { ...clean, labels: words.map((word) => word.trim()) };

			if ("default" in field && sliderNumber(field.default) === null) {
				warnOnce(`${owner}: setting "${field.key}" has a slider default that isn't a number from 0 to 100, so it starts in the middle.`);
				const { default: dropped, ...rest } = clean;
				clean = rest;
			} else if ("default" in field) {
				clean = { ...clean, default: sliderNumber(field.default) };
			}
		}

		// A brightness setting (brightness-field.js): a default from -50
		// to 50, or none, and it starts at Original
		if (field.type === "brightness" && "default" in field) {
			if (brightnessNumber(field.default) === null) {
				warnOnce(`${owner}: setting "${field.key}" has a brightness default that isn't a number from -50 to 50, so it starts at Original.`);
				const { default: dropped, ...rest } = clean;
				clean = rest;
			} else {
				clean = { ...clean, default: brightnessNumber(field.default) };
			}
		}

		// A direction setting (direction-field.js): a default in degrees,
		// gone round to 0..359, or none, and it starts top to bottom; and
		// the two colour settings its dial shows, or none
		if (field.type === "direction") {
			if ("default" in field && directionNumber(field.default) === null) {
				warnOnce(`${owner}: setting "${field.key}" has a direction default that isn't a number of degrees, so it starts top to bottom.`);
				const { default: dropped, ...rest } = clean;
				clean = rest;
			} else if ("default" in field) {
				clean = { ...clean, default: directionNumber(field.default) };
			}

			if ("colours" in field) {
				const colours = field.colours;
				const usable =
					Array.isArray(colours) &&
					colours.length === 2 &&
					colours.every((name) => typeof name === "string" && name.trim());

				if (!usable) {
					warnOnce(`${owner}: setting "${field.key}" has "colours" that aren't the names of two colour settings, so its dial shows the glass's own white.`);
					const { colours: dropped, ...rest } = clean;
					clean = rest;
				} else {
					clean = { ...clean, colours: colours.map((name) => name.trim()) };
				}
			}
		}

		if ("group" in field) {
			if (typeof field.group === "string" && field.group.trim()) {
				clean = { ...clean, group: field.group.trim() };
			} else {
				warnOnce(`${owner}: setting "${field.key}" has a "group" that isn't a name, so it goes with the settings that have none.`);
				const { group, ...rest } = clean;
				clean = rest;
			}
		}

		if ("swatches" in field) {
			const given = field.swatches;
			const options = (Array.isArray(clean.options) ? clean.options : []).map(String);
			const swatches = {};

			const named = field.type === "select" || field.type === "color";

			if (named && given && typeof given === "object" && !Array.isArray(given)) {
				for (const [option, colour] of Object.entries(given)) {
					const known = field.type === "color" || options.includes(option);
					if (known && typeof colour === "string" && /^#[0-9a-fA-F]{6}$/.test(colour)) {
						swatches[option] = colour;
					}
				}
			}

			const wanted = given && typeof given === "object" ? Object.keys(given).length : -1;

			if (Object.keys(swatches).length !== wanted) {
				warnOnce(`${owner}: setting "${field.key}" had swatches that aren't a colour like #0078d7 (or, on a list, one of its choices); those were skipped.`);
			}

			const { swatches: dropped, ...rest } = clean;
			clean = Object.keys(swatches).length ? { ...rest, swatches } : rest;
		}

		kept.push(clean);
	}

	// `ask` is checked last, once every kept setting's name is known: its
	// `into` has to name one of them. So is an instance setting's
	// `picture`: it has to name a picture setting that was kept.
	const keys = kept.map((field) => field.key);
	const pictureKeys = kept.filter((field) => field.type === "picture").map((field) => field.key);

	return kept.map((field) => {
		if ("picture" in field && field.type === "instance" && !pictureKeys.includes(field.picture)) {
			warnOnce(`${owner}: setting "${field.key}" has a "picture" that isn't one of this list's picture settings, so "Your own picture" isn't offered.`);
			const { picture: dropped, ...rest } = field;
			field = rest;
		}

		if (!("ask" in field)) {
			return field;
		}

		const ask = cleanAsk(field, keys, (message) => warnOnce(`${owner}: ${message}`));
		const { ask: dropped, ...rest } = field;

		return ask ? { ...rest, ask } : rest;
	});
}

module.exports = { usableFields };