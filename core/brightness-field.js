// core/brightness-field.js
// The brightness setting: a module or theme setting drawn exactly like
// OmniCore's own Picture brightness on the Appearance tab, with the same
// range and the same reading beside its name.
//
//     {
//         "key": "wallpaperBrightness",
//         "label": "Wallpaper brightness",
//         "type": "brightness"
//     }
//
// WHAT IT STORES
//
// A whole number from -50 (50% darker) to 50 (50% brighter). 0 is the
// picture as it is, which the reading calls "Original". A setting with no
// default starts at Original. What the number does is the module's or
// theme's business; the usual use is the browser's brightness() filter,
// as OmniCore does for its own backdrop:
//
//     filter: brightness(calc((100 + value) / 100));
//
// so -50 is half as bright and 50 is one and a half times as bright.
//
// HOW IT'S DRAWN
//
// The setting's name with the reading beside it ("Original", "20%
// darker", "15% brighter"), and the slider under them, the way the
// Appearance tab draws Picture brightness (.slider-head over the slider).
// The reading changes as the knob moves, and a screen reader is told the
// same words (CONTROLS_SCRIPT in ui-theme.js keeps both up to date).
//
// Two places draw settings: the admin face, on the server, and the setup
// wizards, in the browser. Both use brightnessFieldHtml below (the wizard
// gets its source, as it does slider-field.js's), so they can't differ.
// Because the name sits inside the control, with its reading, whoever
// draws the field leaves out the usual <label> above it.

const BRIGHTNESS_LEAST = -50;
const BRIGHTNESS_MOST = 50;
const BRIGHTNESS_ORIGINAL = 0;

// A value as the setting keeps it: a whole number from -50 to 50, or null
// when it's nothing usable (not a number at all, or empty). Values arrive
// as text from a form ("-20") and as numbers from a file.
function brightnessNumber(value) {
	if (value === null || value === undefined || value === "" || typeof value === "boolean") {
		return null;
	}

	const number = Number(value);

	if (!Number.isFinite(number)) {
		return null;
	}

	return Math.max(BRIGHTNESS_LEAST, Math.min(BRIGHTNESS_MOST, Math.round(number)));
}

// Where it starts when nothing has been chosen: its own default when
// that's usable, otherwise Original
function brightnessDefault(field) {
	const own = brightnessNumber(field && field.default);
	return own === null ? BRIGHTNESS_ORIGINAL : own;
}

// The value a module or theme is handed: what was stored, held to the
// range, or the default when there's nothing usable stored
function brightnessValue(field, stored) {
	const value = brightnessNumber(stored);
	return value === null ? brightnessDefault(field) : value;
}

// The reading: Original, or how much darker or brighter. The same words
// the Appearance tab uses for Picture brightness.
function brightnessWords(value) {
	var at = Number(value) || 0;
	return at === 0 ? "Original" : Math.abs(at) + "% " + (at < 0 ? "darker" : "brighter");
}

// The control itself, for a settings form: the name with its reading, and
// the slider under them. Written the old way (var, plain functions,
// nothing from outside it but `escape`) because the wizard is sent this
// function's source and runs it in the browser on its own.
//
//   field   the setting
//   value   the stored value (any of the shapes brightnessValue accepts)
//   owner   "module" or "theme", for data-scope
//   escape  the page's own HTML escaping
//   tip     optional: an ⓘ with the setting's help (ui-theme.js infoTip),
//           put right after its name, as a face's theme page does
function brightnessFieldHtml(field, value, owner, escape, tip) {
	// Held to -50..50, its default (then Original) when unusable: the same
	// as brightnessValue, repeated here because this function travels alone
	function usable(raw) {
		if (raw === null || raw === undefined || raw === "" || typeof raw === "boolean") return null;
		var number = Number(raw);
		if (!isFinite(number)) return null;
		return Math.max(-50, Math.min(50, Math.round(number)));
	}

	var at = usable(value);
	if (at === null) at = usable(field && field.default);
	if (at === null) at = 0;

	// The reading, as brightnessWords says it
	var words = at === 0 ? "Original" : Math.abs(at) + "% " + (at < 0 ? "darker" : "brighter");
	var name = (field && (field.label || field.key)) || "";

	// Where the knob sits along the track, for the filled part
	var fill = ((at + 50) / 100) * 100;

	return (
		'<div class="brightness-field">' +
		'<div class="slider-head"><label>' + escape(name) + (tip ? " " + tip : "") +
		' <span class="muted brightness-reading">' + words + "</span></label></div>" +
		'<input type="range" min="-50" max="50" step="1" data-key="' + escape(field.key) + '" ' +
		'data-scope="' + escape(owner) + '" data-type="brightness" value="' + at + '" ' +
		'style="--fill:' + fill + '%" aria-label="' + escape(name) + '" aria-valuetext="' + words + '">' +
		"</div>"
	);
}

module.exports = {
	BRIGHTNESS_LEAST,
	BRIGHTNESS_MOST,
	BRIGHTNESS_ORIGINAL,
	brightnessNumber,
	brightnessDefault,
	brightnessValue,
	brightnessWords,
	brightnessFieldHtml
};
