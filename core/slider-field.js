// core/slider-field.js
// The slider setting: a module or theme setting that's picked by sliding,
// with words under the track and no numbers anywhere the user can see.
//
//     {
//         "key": "speed",
//         "label": "Auto Scroll Speed",
//         "type": "slider",
//         "labels": ["Slower", "Slow", "Fast"],
//         "default": 50
//     }
//
// WHAT IT STORES
//
// A whole number from 0 (the left end) to 100 (the right end). The user
// never sees it: what it means is the module's or theme's business (a
// speed, a size, a delay), and the words are what the user goes by. A
// setting with no default starts in the middle, at 50.
//
// THE WORDS
//
// `labels` are written under the track, evenly: the first under the left
// end, the last under the right end, any others spaced between. Three
// words put the middle one under the middle. A screen reader is told the
// word nearest the knob, not the number (aria-valuetext, kept up to date
// by CONTROLS_SCRIPT in ui-theme.js). Without labels it's a plain slider.
//
// Two places draw settings: the admin face, on the server, and the setup
// wizards, in the browser. Both use sliderFieldHtml below (the wizard gets
// its source, the way it gets priority-ui.js's), so they can't differ.
// The look is the central theme's: the slider every page has, and
// .slider-words under it (ui-theme.js).

const SLIDER_MIN = 0;
const SLIDER_MAX = 100;
const SLIDER_MIDDLE = 50;

// A value as the slider keeps it: a whole number from 0 to 100, or null
// when it's nothing usable (not a number at all, or empty). Values arrive
// as text from a form ("73") and as numbers from a file.
function sliderNumber(value) {
	if (value === null || value === undefined || value === "" || typeof value === "boolean") {
		return null;
	}

	const number = Number(value);

	if (!Number.isFinite(number)) {
		return null;
	}

	return Math.max(SLIDER_MIN, Math.min(SLIDER_MAX, Math.round(number)));
}

// Where a slider starts when nothing has been chosen: its own default when
// that's usable, otherwise the middle
function sliderDefault(field) {
	const own = sliderNumber(field && field.default);
	return own === null ? SLIDER_MIDDLE : own;
}

// The value a module or theme is handed: what was stored, held to the
// slider's range, or the default when there's nothing usable stored
function sliderValue(field, stored) {
	const value = sliderNumber(stored);
	return value === null ? sliderDefault(field) : value;
}

// The control itself, for a settings form. Written the old way (var, plain
// functions, nothing from outside it but `escape`) because the wizard is
// sent this function's source and runs it in the browser on its own.
//
//   field   the setting, with its labels
//   value   the stored value (any of the shapes sliderValue accepts)
//   owner   "module" or "theme", for data-scope
//   escape  the page's own HTML escaping
function sliderFieldHtml(field, value, owner, escape) {
	var words = [];
	var list = field && Array.isArray(field.labels) ? field.labels : [];

	for (var i = 0; i < list.length; i++) {
		if (typeof list[i] === "string" && list[i].trim()) words.push(list[i].trim());
	}

	// Held to 0..100, the middle when unusable (the same as sliderValue,
	// repeated here because this function travels alone)
	var at = Number(value);
	if (value === null || value === undefined || value === "" || !isFinite(at)) {
		at = Number(field && field.default);
		if (!isFinite(at) || field.default === undefined || field.default === null || field.default === "") at = 50;
	}
	at = Math.max(0, Math.min(100, Math.round(at)));

	// The word nearest the knob, for a screen reader
	var nearest = words.length ? words[Math.round((at / 100) * (words.length - 1))] : "";

	var input =
		'<input type="range" min="0" max="100" step="1" data-key="' + escape(field.key) + '" ' +
		'data-scope="' + escape(owner) + '" data-type="slider" value="' + at + '" ' +
		'style="--fill:' + at + '%"' +
		(words.length
			? ' data-words="' + escape(JSON.stringify(words)) + '" aria-valuetext="' + escape(nearest) + '"'
			: "") +
		">";

	if (!words.length) {
		return '<div class="slider-field">' + input + "</div>";
	}

	// Each word's place along the track, as a share of its width: 0% for
	// the first, 100% for the last
	var spans = "";
	for (var j = 0; j < words.length; j++) {
		var place = words.length === 1 ? 0 : (j / (words.length - 1)) * 100;
		spans += '<span style="--at:' + place + '%">' + escape(words[j]) + "</span>";
	}

	return (
		'<div class="slider-field">' +
		input +
		'<div class="slider-words" aria-hidden="true">' + spans + "</div>" +
		"</div>"
	);
}

module.exports = {
	SLIDER_MIN,
	SLIDER_MAX,
	SLIDER_MIDDLE,
	sliderNumber,
	sliderDefault,
	sliderValue,
	sliderFieldHtml
};
