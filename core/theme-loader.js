// core/theme-loader.js
// Finds installed themes and reads what they say about themselves.
//
// A theme is a folder of static files. It may contain:
//
//   theme.json      name and description
//   settings.json   what the THEME can be configured with
//   editor.json     what can be changed about each widget, and how the
//                   theme lays them out (since 2.1.0; see editor-file.js)
//   index.html      the page itself
//
// The two answer different questions. settings.json is "how should this
// dashboard look" — one answer per face. editor.json is "how should this
// particular tile be shown" — its size, whether it's hidden, anything else
// the theme offers per widget — one answer per widget. A theme that works
// it out for itself has no editor.json and the controls never appear.
// (instance-settings.json held the per-widget part until 2.1.0.)
//
// Themes declare their settings exactly the way modules do, and OmniCore
// renders the form. A theme never ships a settings UI — that's what keeps
// every settings page consistent no matter who wrote the theme.

const fs = require("fs");
const path = require("path");
const paths = require("./paths");
const priority = require("./priority");
const { usableFields } = require("./schema-fields");
const { sliderNumber, sliderValue } = require("./slider-field");
const { brightnessNumber, brightnessValue } = require("./brightness-field");
const { directionNumber, directionValue } = require("./direction-field");
const { pictureName, pictureValue } = require("./picture-field");
const editorFile = require("./editor-file");

function themesDir() {
	return paths.themesDir();
}

function themeDir(themeId) {
	return path.join(themesDir(), themeId);
}

// A theme's name and description, falling back to its folder name.
//
// A face can have no theme at all: one made before it was given one, or
// whose theme was picked later in the wizard and never saved. That's
// answered here, once, as "No theme", rather than every page that shows a
// face's theme having to remember to check first -- before v1.19.5 the
// face's own page didn't, and crashed instead of opening.
function readManifest(themeId) {
	if (!themeId) {
		return { id: null, name: "No theme", description: "" };
	}

	const manifestPath = path.join(themeDir(themeId), "theme.json");

	if (!fs.existsSync(manifestPath)) {
		return { id: themeId, name: themeId, description: "", coreFade: true, curtainWaits: false };
	}

	try {
		const parsed = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));

		return {
			id: themeId,
			name: parsed.name || themeId,
			description: parsed.description || "",
			// Whether Core fades the face in (page-motion.js). Only an
			// explicit false turns it off, so a theme that says nothing
			// keeps working as it did.
			coreFade: parsed.coreFade !== false,
			// Whether the curtain waits for the theme to call omniReady()
			// (page-motion.js, at most 3 seconds). Only an explicit true.
			curtainWaits: parsed.curtainWaits === true
		};
	} catch (error) {
		return { id: themeId, name: themeId, description: "", coreFade: true, curtainWaits: false };
	}
}

// Every theme installed on this OmniCore
//
// A symlinked theme folder -- the common local-development setup, where
// a theme lives in its own repo and is linked into themes/ rather than
// copied -- needs special handling here. Node's own Dirent type reports
// a symlink as neither a directory nor a file; it deliberately doesn't
// follow the link just to answer that question. Left unhandled, that
// makes a perfectly real, working theme silently invisible: the face
// says "no theme is installed" while the folder is sitting right there.
//
// module-loader.js has always done this. themes never got the same
// treatment, which is the whole bug -- a developer linking both in would
// find their modules listed and their theme missing, with nothing
// anywhere saying why.
function listThemes() {
	if (!fs.existsSync(themesDir())) {
		return [];
	}

	return fs
		.readdirSync(themesDir(), { withFileTypes: true })
		.filter((entry) => {
			if (entry.isDirectory()) {
				return true;
			}

			if (!entry.isSymbolicLink()) {
				return false;
			}

			// Resolve it ourselves. A dangling symlink (whatever it once
			// pointed at is gone) or one pointing at a plain file rather
			// than a folder is correctly excluded here, same as either
			// case already would be without a symlink involved at all.
			try {
				return fs
					.statSync(path.join(themesDir(), entry.name))
					.isDirectory();
			} catch (error) {
				return false;
			}
		})
		.map((entry) => readManifest(entry.name));
}

// A theme's fields with any `widgets` tag taken off.
//
// Widget types belong to modules. A theme never learns which one a tile
// is showing, any more than it learns what a module's content means --
// that's the line between modules and themes. So a theme has nothing to tag,
// and a tag found in a theme's file is simply ignored. Taken off here,
// rather than left lying there, so the settings pages can't mistake it
// for a module's tag and hide the field when a widget type is picked.
function withoutWidgetTags(fields) {
	return fields.map((field) => {
		if (!("widgets" in field)) {
			return field;
		}

		const { widgets, ...rest } = field;
		return rest;
	});
}

// What settings a theme accepts. Empty list if it has none.
function readSchema(themeId) {
	// No theme, nothing to configure (see readManifest above)
	if (!themeId) {
		return [];
	}

	const schemaPath = path.join(themeDir(themeId), "settings.json");

	if (!fs.existsSync(schemaPath)) {
		return [];
	}

	try {
		const parsed = JSON.parse(fs.readFileSync(schemaPath, "utf-8"));
		return withoutWidgetTags(
			usableFields(`Theme "${themeId}" settings.json`, parsed.settings, { pictures: true })
		);
	} catch (error) {
		console.log(`  Unreadable settings.json in theme: ${themeId}`);
		return [];
	}
}

// The widget an instance setting with a `picture` (schema-fields.js)
// shows when what's stored isn't one it can use any more (nothing picked
// yet, or that widget was taken off the face): the first that can give
// what it asks for, or the picture of your own when none can. It has no
// None to fall back on. `instances` is the face's widgets; without them
// (the wizard, before there's a face) it's left as it is.
function pickedInstance(field, value, instances) {
	if (!field.picture || !Array.isArray(instances)) return value;

	const { readManifest } = require("./module-config");
	const capable = instances.filter((instance) => {
		if (!field.provides) return true;
		try {
			return (readManifest(instance.module).provides || []).includes(field.provides);
		} catch (error) {
			return false;
		}
	});

	if (value === "picture" || capable.some((instance) => instance.id === value)) return value;
	return capable.length ? capable[0].id : "picture";
}

// Layer stored values over a schema's defaults. Shared by both schemas —
// a face's theme settings and an instance's. `instances`, when given, is
// the face's widgets (see pickedInstance).
function fill(schema, stored, instances) {
	const config = {};

	for (const field of schema) {
		const raw =
			stored && stored[field.key] !== undefined
				? stored[field.key]
				: field.default;
		const value = field.type === "instance" ? pickedInstance(field, raw, instances) : raw;

		// Reconciled against what the theme declares now, the same way a
		// module's priority field is
		// A slider is always a number from 0 to 100 (slider-field.js), a
		// brightness from -50 to 50 (brightness-field.js), a direction
		// from 0 to 359 (direction-field.js)
		config[field.key] =
			field.type === "priority"
				? priority.normalize(value, field.options)
				: field.type === "slider"
				? sliderValue(field, value)
				: field.type === "brightness"
				? brightnessValue(field, value)
				: field.type === "direction"
				? directionValue(field, value)
				: field.type === "picture"
				? pictureValue(value)
				: value;
	}

	return config;
}

// Keep only what a schema declared, converted to the declared type, since
// form fields arrive as strings
function tidy(schema, values) {
	const clean = {};

	for (const field of schema) {
		if (!values || values[field.key] === undefined) {
			continue;
		}

		let value = values[field.key];

		if (field.type === "number") {
			// An empty box means "not set", not zero
			if (value === "" || value === null) continue;

			value = Number(value);
			if (Number.isNaN(value)) continue;
		}

		if (field.type === "boolean") {
			value = value === true || value === "true" || value === "on";
		}

		if (field.type === "priority") {
			value = priority.normalize(value, field.options);
		}

		// Arrives as text ("73"); kept as a whole number from 0 to 100.
		// Nothing usable isn't kept, so the default applies.
		if (field.type === "slider") {
			value = sliderNumber(value);
			if (value === null) continue;
		}

		// Arrives as text ("-20"); kept as a whole number from -50 to 50
		if (field.type === "brightness") {
			value = brightnessNumber(value);
			if (value === null) continue;
		}

		// Arrives as text ("135"); kept as whole degrees from 0 to 359
		if (field.type === "direction") {
			value = directionNumber(value);
			if (value === null) continue;
		}

		// Arrives as the picture's address, or "" when it was removed.
		// Kept as the file's name, or "" (none), never an address of
		// something that isn't one of OmniCore's pictures.
		if (field.type === "picture") {
			value = pictureName(value) || "";
		}

		clean[field.key] = value;
	}

	return clean;
}

// A face's stored theme settings, with the schema's defaults filling gaps
// `instances`: the face's widgets, so a wallpaper-style setting always
// names one it can show (see pickedInstance). Optional.
function applyDefaults(themeId, stored, instances) {
	return fill(readSchema(themeId), stored, instances);
}

// Tidy values coming from a theme's settings form
function cleanConfig(themeId, values) {
	return tidy(readSchema(themeId), values);
}

// The theme's editor.json, checked (editor-file.js), or null when the theme
// isn't editable
function readEditor(themeId) {
	if (!themeId) return null;
	const editor = editorFile.readEditor(themeId);

	// The same fields on every widget, whatever widget type its module
	// shows: a widget-type tag on one of the theme's is dropped
	if (editor) editor.perWidget = withoutWidgetTags(editor.perWidget);
	return editor;
}

// What a theme wants configured for each widget: its size, whether it's
// hidden, and the theme's per-widget settings, all from editor.json. Empty
// list if the theme lays things out for itself. The same fields for every
// widget, whatever module it runs and whichever widget type that module is
// showing: a size is a share of the widget's pieces (pieces.js), and the
// module decides what its pieces are.
function readInstanceSchema(themeId) {
	return withoutWidgetTags(editorFile.widgetFields(readEditor(themeId)));
}

// The settings a new widget should start with.
//
// A module can say in its manifest that it doesn't want a tile — a
// wallpaper source has nothing useful to show. So it starts hidden, when
// the theme offers hiding; a theme that doesn't decides for itself.
function instanceDefaults(themeId, wantsTile) {
	const config = {};

	for (const field of readInstanceSchema(themeId)) {
		config[field.key] = field.key === "hidden" ? wantsTile === false : field.default;
	}

	return config;
}

// A widget's stored theme settings, with the defaults filling any gap. A
// size the theme no longer has (renamed, or "Hidden" from before 2.1.0)
// becomes its default size; so does a name where the theme now takes a
// percentage (a slider keeps a number, slider-field.js).
function applyInstanceDefaults(themeId, stored) {
	const schema = readInstanceSchema(themeId);
	const config = fill(schema, stored);
	const size = schema.find((field) => field.key === "size");

	if (size && size.type === "select" && !size.options.includes(config.size)) {
		config.size = size.default;
	}

	return config;
}

// Tidy values from a widget's theme settings form. Its clock's face and
// hours (the Advanced Editor draws them itself, for a widget that shows
// time) are kept when they're ones there are; which apply to the widget
// is worked out when the theme is handed them (widgetConfig).
function cleanInstanceConfig(themeId, values) {
	const clean = tidy(readInstanceSchema(themeId), values);
	const sent = values || {};
	const editor = readEditor(themeId);

	if (editor && editor.clockFaces.some((face) => face.name === sent.clockFace)) clean.clockFace = sent.clockFace;
	if (editor && editorFile.HOURS.includes(sent.clockHours)) clean.clockHours = sent.clockHours;

	return clean;
}

// A widget's settings in its face's theme, as the theme is handed them:
// stored ones with the defaults filling any gap (applyInstanceDefaults),
// and its clock's face and hours when its pieces show time
// (editor-file.js clockSettings). `instance` as the face store keeps it.
function widgetConfig(themeId, instance) {
	const stored = ((instance && instance.themeConfigs) || {})[themeId];
	const config = applyInstanceDefaults(themeId, stored);

	// applyInstanceDefaults keeps only the theme's own fields: the clock's
	// are put back before they're checked
	for (const key of ["clockFace", "clockHours"]) {
		if (stored && stored[key] !== undefined) config[key] = stored[key];
	}

	return editorFile.clockSettings(readEditor(themeId), require("./pieces").timeKindsFor(instance), config);
}

module.exports = {
	listThemes,
	readManifest,
	readSchema,
	applyDefaults,
	cleanConfig,
	readEditor,
	readInstanceSchema,
	instanceDefaults,
	applyInstanceDefaults,
	cleanInstanceConfig,
	widgetConfig
};