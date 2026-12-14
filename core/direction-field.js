// core/direction-field.js
// The direction setting (unreleased, after 2.0.2): which way a gradient
// runs, picked on a dial.
//
//     {
//         "key": "gradientDirection",
//         "label": "Direction",
//         "type": "direction",
//         "default": 135,
//         "colours": ["gradientFrom", "gradientTo"]
//     }
//
// WHAT IT STORES
//
// A whole number of degrees from 0 to 359, the way CSS's linear-gradient()
// counts them: 0 runs from the bottom up, 90 from left to right, 180 from
// the top down (CSS's own default, and the setting's when it has none),
// 270 from right to left. So a theme can use it as it comes:
//
//     background: linear-gradient(135deg, from, to);
//
// Anything outside 0 to 359 goes round (360 is 0, -45 is 315).
//
// HOW IT'S DRAWN
//
// The setting's name with the direction in words beside it ("Top left to
// bottom right"), and under them a round dial filled with the gradient
// itself, with a knob on its edge where the gradient runs to. Drag the
// knob round: it snaps to the eight compass directions as it passes them,
// and in between says the degrees ("100°"). The arrow keys step it 45° at
// a time (Shift with them, 1°). "colours" (optional) names two colour
// settings in the same list, the gradient's start and end, so the dial
// shows the real gradient and follows them as they change; without them
// it's drawn in the glass's own white.
//
// The words follow the knob, and a screen reader is told the same
// (CONTROLS_SCRIPT in ui-theme.js runs the dial). The value is kept in a
// hidden input, read like any other setting.
//
// Two places draw settings: the admin face, on the server, and the setup
// wizards, in the browser. Both use directionFieldHtml below (the wizard
// gets its source), so they can't differ. The name sits inside the
// control, with its words, so whoever draws the field leaves out the
// usual <label> above it.

const DIRECTION_DEFAULT = 180;

// The eight directions that have names, by their degrees
const DIRECTION_NAMES = {
	0: "Bottom to top",
	45: "Bottom left to top right",
	90: "Left to right",
	135: "Top left to bottom right",
	180: "Top to bottom",
	225: "Top right to bottom left",
	270: "Right to left",
	315: "Bottom right to top left"
};

// A value as the setting keeps it: a whole number from 0 to 359, or null
// when it's nothing usable. Values arrive as text from a form ("135") and
// as numbers from a file.
function directionNumber(value) {
	if (value === null || value === undefined || value === "" || typeof value === "boolean") {
		return null;
	}

	const number = Number(value);

	if (!Number.isFinite(number)) {
		return null;
	}

	// Round the circle: 360 is 0 again, -45 is 315
	return ((Math.round(number) % 360) + 360) % 360;
}

// Where it starts when nothing has been chosen: its own default when
// that's usable, otherwise top to bottom
function directionDefault(field) {
	const own = directionNumber(field && field.default);
	return own === null ? DIRECTION_DEFAULT : own;
}

// The value a module or theme is handed: what was stored, or the default
// when there's nothing usable stored
function directionValue(field, stored) {
	const value = directionNumber(stored);
	return value === null ? directionDefault(field) : value;
}

// The direction in words: one of the eight names, or the degrees
function directionWords(value) {
	const at = directionNumber(value);
	if (at === null) return DIRECTION_NAMES[DIRECTION_DEFAULT];
	return DIRECTION_NAMES[at] || at + "°";
}

// The control itself, for a settings form: the name with its words, and
// the dial under them. Written the old way (var, plain functions, nothing
// from outside it but `escape`) because the wizard is sent this
// function's source and runs it in the browser on its own.
//
//   field   the setting
//   value   the stored value (any of the shapes directionValue accepts)
//   owner   "module" or "theme", for data-scope
//   escape  the page's own HTML escaping
//   tip     optional: an ⓘ with the setting's help, right after its name
function directionFieldHtml(field, value, owner, escape, tip) {
	// The same as directionNumber, repeated because this travels alone
	function usable(raw) {
		if (raw === null || raw === undefined || raw === "" || typeof raw === "boolean") return null;
		var number = Number(raw);
		if (!isFinite(number)) return null;
		return ((Math.round(number) % 360) + 360) % 360;
	}

	var names = {
		0: "Bottom to top",
		45: "Bottom left to top right",
		90: "Left to right",
		135: "Top left to bottom right",
		180: "Top to bottom",
		225: "Top right to bottom left",
		270: "Right to left",
		315: "Bottom right to top left"
	};

	var at = usable(value);
	if (at === null) at = usable(field && field.default);
	if (at === null) at = 180;

	var words = names[at] || at + "°";
	var name = (field && (field.label || field.key)) || "";
	var colours = field && Array.isArray(field.colours) ? field.colours : [];
	var follows = colours.length === 2
		? ' data-colours="' + escape(colours[0]) + "|" + escape(colours[1]) + '"'
		: "";

	return (
		'<div class="direction-field">' +
		'<div class="slider-head"><label>' + escape(name) + (tip ? " " + tip : "") +
		' <span class="muted direction-reading">' + words + "</span></label></div>" +
		'<div class="direction-dial" role="slider" tabindex="0" aria-label="' + escape(name) + '" ' +
		'aria-valuemin="0" aria-valuemax="359" aria-valuenow="' + at + '" aria-valuetext="' + words + '"' +
		follows + ' style="--angle:' + at + 'deg">' +
		'<span class="direction-knob" aria-hidden="true"></span>' +
		"</div>" +
		'<input type="hidden" data-key="' + escape(field.key) + '" data-scope="' + escape(owner) + '" ' +
		'data-type="direction" value="' + at + '">' +
		"</div>"
	);
}

module.exports = {
	DIRECTION_DEFAULT,
	DIRECTION_NAMES,
	directionNumber,
	directionDefault,
	directionValue,
	directionWords,
	directionFieldHtml
};
