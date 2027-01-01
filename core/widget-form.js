// core/widget-form.js
// A widget's settings, and a theme's, as a form in the browser: one copy,
// for both wizards that make a dashboard.
//
//   Create Dashboard   3999/create-dashboard (wizard-face.js)
//   Getting Started    its first dashboard (getting-started-page.js)
//
// Until 2.0.0's test run this lived only in Create Dashboard, and Getting
// Started made its first dashboard with every widget at its defaults. Now
// both draw the same form from the same code, so they can't disagree.
//
// ON THE SERVER
//
//   formModules()   every installed module, with what the form needs: its
//                   settings (schema), its defaults, its widget types
//   formThemes()    every installed theme, with its own settings, what it
//                   wants set for each widget (instanceSchema) and, when
//                   it can be edited, what Create Dashboard's Arrange step
//                   starts from (editor: editor-page.js editorBase)
//
// IN THE BROWSER (WIDGET_FORM_SCRIPT)
//
//   var form = widgetForm({ modules, theme, instances })
//
//     modules     the list from formModules()
//     theme()     the theme picked, from formThemes(), or null
//     instances() the widgets so far: { module, label, config, themeConfig }
//
//   form.settingsHtml(instance, ids)   one widget's form: the widget-type
//                                      buttons (when the module has a
//                                      choice), its label and its
//                                      settings. `ids` keeps two forms on
//                                      one page apart: { label, prefix }.
//                                      What the theme offers on each
//                                      widget (its size) isn't here since
//                                      2.1.0: Create Dashboard's Arrange
//                                      step has it, and Getting Started
//                                      starts every widget at the theme's
//                                      defaults
//   form.fieldHtml(field, value, owner, prefix)
//                                      one setting, drawn as the form
//                                      draws any
//   form.themeHtml(values)             the theme's own settings
//   form.wire(root)                    makes a drawn form work: fields that
//                                      depend on others, choices that ask
//                                      first, the widget types, Info order,
//                                      a city search
//   form.capture(root, instance)       what's in the form, into the widget
//   form.captureTheme(root, values)    the same for the theme's settings
//   form.shownLabel(instance)          what to call a widget in a list
//   form.moduleLine(instance)          its module, and its widget type
//
// `root` is the element the form is drawn in. Everything the form does
// stays inside it, so several forms can be on one page (Getting Started
// has a page per widget). Its look is the central theme's, like
// everything else: this only writes classes.

const widgetTypes = require("./widget-types");
const priorityUi = require("./priority-ui");
const sliderField = require("./slider-field");
const brightnessField = require("./brightness-field");
const directionField = require("./direction-field");
const { PLACE_SEARCH_SCRIPT } = require("./place-search-ui");
const { listModules } = require("./module-loader");
const { readManifest, readSchema, readInputSchema, applyDefaults, REFRESH_KEY, REFRESH_FLOOR } = require("./module-config");
const themeLoader = require("./theme-loader");
const { editorBase } = require("./editor-page");

// Every installed module, with what the form needs
function formModules() {
	return listModules().map((moduleId) => {
		const manifest = readManifest(moduleId);

		return {
			id: moduleId,
			name: manifest.name,
			description: manifest.description,
			// What block types this module can emit, so a field asking
			// for one only offers modules that could supply it
			provides: manifest.provides || [],
			// Whether this module wants a tile by default
			tile: manifest.tile !== false,
			// The shapes this module can show its data in. Empty for a
			// module with no choice, which then gets no picker at all.
			widgets: manifest.widgets,
			// Whether it takes input (input.json), so its face gets an Inport
			input: readInputSchema(moduleId).length > 0,
			schema: readSchema(moduleId),
			defaults: applyDefaults(moduleId, {})
		};
	});
}

// Every installed theme, with its settings and what it wants set for
// each widget
function formThemes() {
	return themeLoader.listThemes().map((theme) => ({
		...theme,
		schema: themeLoader.readSchema(theme.id),
		defaults: themeLoader.applyDefaults(theme.id, {}),
		// What this theme wants configured for each instance: its size,
		// usually. Empty when the theme sizes things for itself.
		instanceSchema: themeLoader.readInstanceSchema(theme.id),
		// Two sets of defaults: one for a module that wants a tile, one
		// for a module that works behind the scenes. The theme decides
		// what "behind the scenes" means in its own vocabulary.
		instanceDefaults: themeLoader.instanceDefaults(theme.id, true),
		hiddenDefaults: themeLoader.instanceDefaults(theme.id, false),
		// Its editor.json, as the Advanced Editor starts from it, or null
		// for a theme that lays its widgets out itself
		editor: (() => {
			const editor = themeLoader.readEditor(theme.id);
			return editor ? editorBase(editor, theme.name) : null;
		})()
	}));
}

// JSON written into a <script>. Names and descriptions come from other
// people's modules and themes, and a "</script>" inside one would end the
// script right there and let the rest be read as HTML. Writing every "<"
// as < means the same thing to JavaScript and nothing to HTML.
function scriptJson(value) {
	return JSON.stringify(value).replace(/</g, "\\u003c");
}

// The browser side. Needs DIALOG_SCRIPT and ASK_FIRST_SCRIPT on the page
// too (the pop-ups a choice that asks first uses).
const WIDGET_FORM_SCRIPT = `
	// Widget types. OmniCore's own functions, handed over as source
	// rather than rewritten here, so the wizards and a widget's page can
	// never disagree about how the picker looks or which field belongs to
	// which widget type. See core/widget-types.js.
	${widgetTypes.pickerHtml.toString()}
	${widgetTypes.widgetsAttribute.toString()}
	${widgetTypes.pickerScript}

	// Info order lists: the arrows, dragging, and the pop-up for a long
	// list, along with the function that draws one. See
	// core/priority-ui.js.
	${priorityUi.PRIORITY_SCRIPT}
	${priorityUi.priorityFieldHtml.toString()}
	${priorityUi.priorityStoreHtml.toString()}

	// A slider setting, drawn exactly as the admin face draws it: see
	// core/slider-field.js.
	${sliderField.sliderFieldHtml.toString()}

	// A brightness setting, drawn exactly as the admin face draws it (and
	// as Appearance draws Picture brightness): see core/brightness-field.js.
	${brightnessField.brightnessFieldHtml.toString()}

	// A direction setting, drawn exactly as the admin face draws it: see
	// core/direction-field.js.
	${directionField.directionFieldHtml.toString()}

	// Place search: drawing the matches of a "Search for a city" box.
	// See core/place-search-ui.js.
	${PLACE_SEARCH_SCRIPT}

	function widgetForm(context) {
		function escapeHtml(text) {
			return String(text).replace(/[&<>"]/g, function (c) {
				return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
			});
		}

		function moduleById(id) {
			return context.modules.find(function (m) { return m.id === id; });
		}

		function instances() {
			return context.instances() || [];
		}

		// The name of the widget type an instance shows, or "" for a
		// module with no choice. For the lists, so two calendars read as
		// "Month View" and "Agenda View" rather than the same thing twice.
		function widgetName(instance) {
			const module = moduleById(instance.module);
			if (!module || !module.widgets || !module.widgets.length) return "";

			const picked = module.widgets.find(function (widget) {
				return widget.id === instance.config.widgetType;
			}) || module.widgets[0];

			return picked.name;
		}

		function moduleLine(instance) {
			const module = moduleById(instance.module);
			const name = widgetName(instance);
			return (module ? module.name : instance.module) + (name ? " · " + name : "");
		}

		// What to call a widget in the wizards' own lists: the label typed
		// for it, or else the module's name, numbered when the dashboard
		// has more than one of it ("Weather 2") so the two can be told
		// apart here. The number is only for these lists; nothing is
		// stored.
		function shownLabel(instance) {
			if (instance.label) return instance.label;

			const module = moduleById(instance.module);
			const name = module ? module.name : instance.module;
			const same = instances().filter(function (other) {
				return other.module === instance.module;
			});

			return same.length > 1 ? name + " " + (same.indexOf(instance) + 1) : name;
		}

		// A priority value can reach here in two shapes. Fresh from the
		// server it's a real array, already reconciled against what the
		// module declares. Once a form has been filled in and left, it's
		// the JSON string the hidden input held. Accept both, and fall back
		// to the declared order if it's neither.
		function priorityOrder(value, options) {
			const declared = options || [];
			let stored = value;

			if (typeof stored === "string") {
				try {
					stored = JSON.parse(stored);
				} catch (error) {
					stored = [];
				}
			}

			if (!Array.isArray(stored)) stored = [];

			const kept = [];

			for (const item of stored) {
				if (declared.indexOf(item) >= 0 && kept.indexOf(item) === -1) {
					kept.push(item);
				}
			}

			for (const item of declared) {
				if (kept.indexOf(item) === -1) kept.push(item);
			}

			return kept;
		}

		// One settings field. Shared by a widget's form and the theme's,
		// so both look identical, which is the point of declaring settings
		// rather than shipping a form. "prefix" keeps a location's two
		// choices apart from another form's on the same page.
		function renderField(field, value, scope, prefix) {
			const owner = scope || "module";
			const group = prefix || "";

			// A module's refresh setting is worded by Core, the same for
			// every module, with its unit beside the box and a floor of
			// a minute. See core/module-config.js.
			const refresh = owner === "module" &&
				field.key === ${JSON.stringify(REFRESH_KEY)} && field.type === "number";

			if (refresh) {
				field = Object.assign({}, field, { label: "Refresh every", unit: "minutes" });
			}

			// A theme naming an instance is a placement decision: which
			// module should feed something like a wallpaper
			// Opens the colour wheel, with the setting's quick picks
			if (field.type === "color") {
				return wrapField(field,
					'<input type="color" data-key="' + escapeHtml(field.key) +
					'" data-scope="' + owner + '"' +
					(field.swatches ? ' data-swatches="' + escapeHtml(JSON.stringify(field.swatches)) + '"' : "") +
					' data-type="color" value="' +
					escapeHtml(value || "#000000") + '">' +
					(field.help ? '<div class="help">' + escapeHtml(field.help) + "</div>" : "")
				);
			}

			// A picture of your own (picture-field.js): the wizard can't
			// take a file, so it says where to pick one
			if (field.type === "picture") {
				return wrapField(field,
					'<p class="hint">Pick the picture on the theme page, once the face is made.</p>'
				);
			}

			if (field.type === "instance") {
				// Only modules that declared they can produce what the
				// field asks for are offered
				const options = instances().map(function (instance, index) {
					const module = moduleById(instance.module);

					if (field.provides && module &&
						(module.provides || []).indexOf(field.provides) === -1) {
						return "";
					}

					const id = "wizard-instance-" + index;
					return '<option value="' + escapeHtml(id) + '"' +
						(id === value ? " selected" : "") + ">" +
						escapeHtml(shownLabel(instance)) + "</option>";
				}).join("");

				// One that names a picture setting has no None, and offers a
				// picture of your own after the widgets (picked once the
				// face is made: the wizard can't take a file)
				const none = field.picture
					? ""
					: '<option value=""' + (value ? "" : " selected") + ">None</option>";
				const own = field.picture
					? '<option value="picture"' + (value === "picture" ? " selected" : "") + ">Your own picture</option>"
					: "";

				return wrapField(field,
					'<select data-key="' + escapeHtml(field.key) +
						'" data-scope="' + owner + '" data-type="instance">' +
						none +
						options +
						own +
					"</select>" +
					(field.help ? '<div class="help">' + escapeHtml(field.help) + "</div>" : "")
				);
			}

			const help = field.help
				? '<div class="help">' + escapeHtml(field.help) + "</div>"
				: "";

			let input;

			if (field.type === "location") {
				// Either lean on OmniCore's location, or give this
				// instance coordinates of its own
				const stored = value || { mode: "core" };
				const manual = stored.mode === "manual";
				const key = escapeHtml(field.key);
				const name = "loc-" + escapeHtml(group) + key;

				input =
					'<label class="option">' +
						'<input type="radio" name="' + name + '" data-loc="' + key +
							'" value="core"' + (manual ? "" : " checked") + ">" +
						"<span>Use OmniCore's location</span>" +
					"</label>" +
					'<label class="option">' +
						'<input type="radio" name="' + name + '" data-loc="' + key +
							'" value="manual"' + (manual ? " checked" : "") + ">" +
						"<span>Set coordinates here</span>" +
					"</label>" +
					'<div class="location-manual" data-loc-fields="' + key + '"' +
						(manual ? "" : " hidden") + ">" +
						'<div class="field"><label>Search for a city</label>' +
							'<div class="search-row">' +
								'<input type="text" data-loc-query="' + key +
									'" placeholder="Regina">' +
								'<button class="glass medium" ' +
									'data-loc-search="' + key + '">Search</button>' +
							"</div>" +
							'<div data-loc-results="' + key + '"></div>' +
						"</div>" +
						'<div class="field"><label>Latitude</label>' +
							'<input type="number" step="any" data-loc-lat="' + key +
							'" value="' + escapeHtml(
								manual && stored.latitude !== undefined ? stored.latitude : ""
							) + '"></div>' +
						'<div class="field"><label>Longitude</label>' +
							'<input type="number" step="any" data-loc-lon="' + key +
							'" value="' + escapeHtml(
								manual && stored.longitude !== undefined ? stored.longitude : ""
							) + '"></div>' +
					"</div>";
			} else if (field.type === "priority") {
				// What matters most to this user. The top item survives
				// the smallest tile; the rest appear as it gets bigger.
				const order = priorityOrder(value, field.options);

				// Up to four: the rows themselves. More: a button saying
				// the order in short form, which opens the whole list in a
				// pop-up. The order lives in a hidden input either way, so
				// capture() reads it like any other field, off .value.
				// One piece: nothing to put in order, only its value
				if (order.length < 2) return priorityStoreHtml(field, order, owner, escapeHtml);
				input = priorityFieldHtml(field, order, owner, escapeHtml);
			} else if (field.type === "slider") {
				// Words under the track, no numbers
				input = sliderFieldHtml(field, value, owner, escapeHtml);
			} else if (field.type === "brightness") {
				// The name with its reading, then the slider
				input = brightnessFieldHtml(field, value, owner, escapeHtml);
			} else if (field.type === "direction") {
				// The name with the direction in words, then the dial
				input = directionFieldHtml(field, value, owner, escapeHtml);
			} else if (field.type === "boolean") {
				input = '<input type="checkbox" role="switch" data-key="' +
					escapeHtml(field.key) + '" data-scope="' + owner +
					'" data-type="boolean"' +
					(value ? " checked" : "") + ">";
			} else if (field.type === "select") {
				const options = (field.options || []).map(function (option) {
					return '<option value="' + escapeHtml(option) + '"' +
						(option === value ? " selected" : "") + ">" +
						escapeHtml(option) + "</option>";
				}).join("");

				// An option that needs something first (an API key) asks
				// for it when picked. See core/ask-first.js.
				const ask = field.ask
					? ' data-ask="' + escapeHtml(JSON.stringify(field.ask)) + '"'
					: "";

				input = '<select data-key="' + escapeHtml(field.key) +
					'" data-scope="' + owner + '" data-type="select"' + ask + ">" +
					options + "</select>";
			} else {
				// A password (an API key) is a box that hides what's typed,
				// the same as on a widget's page
				const type = ["url", "number", "password"].indexOf(field.type) >= 0
					? field.type : "text";

				input = '<input type="' + type + '" data-key="' +
					escapeHtml(field.key) + '" data-scope="' + owner +
					'" data-type="' +
					escapeHtml(field.type) + '"' +
					(refresh ? ' min="${REFRESH_FLOOR}"' : "") + ' value="' +
					escapeHtml(value === undefined ? "" : value) + '">';

				// A number with a unit gets it beside the box, on one line
				if (type === "number" && typeof field.unit === "string" && field.unit.trim()) {
					input = '<div class="unit-row">' + input +
						'<span class="unit">' + escapeHtml(field.unit.trim()) + "</span></div>";
				}
			}

			return wrapField(field, input + help);
		}

		// A field can depend on another one's value: no point offering a
		// gradient's second colour when the background isn't a gradient
		function wrapField(field, inner) {
			const condition = field.showWhen
				? ' data-when-key="' + escapeHtml(field.showWhen.key) + '"' +
				  ' data-when-is="' + escapeHtml(
						[].concat(field.showWhen.equals).join("|")
				  ) + '"'
				: "";

			// A brightness or direction setting draws its own name, with
			// its reading beside it, so it doesn't get a second one above
			var heading = field.type === "brightness" || field.type === "direction"
				? ""
				: "<label>" + escapeHtml(field.label || field.key) + "</label>";

			return '<div class="field"' + condition + widgetsAttribute(field) + ">" +
				heading +
				inner +
			"</div>";
		}

		// Show or hide fields that depend on another field's value. A
		// checkbox's .value is always "on", ticked or not, so for one of
		// those it's whether it's ticked that counts, as "true" or "false",
		// which is what a showWhen of { "equals": true } becomes.
		//
		// A change someone made moves them (they grow in and shrink away,
		// omniReveal in CONTROLS_SCRIPT, where the page has it); drawing
		// the form doesn't.
		function applyFieldConditions(root, animate) {
			for (const field of root.querySelectorAll("[data-when-key]")) {
				// The Advanced Editor's panels (Create Dashboard's Arrange)
				// hold the same settings once per widget: the editor sees
				// to those itself (editor-page.js editorConditions)
				if (field.closest("[data-panel]")) continue;

				const control = root.querySelector(
					'[data-key="' + CSS.escape(field.dataset.whenKey) + '"]'
				);

				if (!control) continue;

				const current = control.type === "checkbox"
					? String(control.checked)
					: control.value;

				// One that follows a hidden setting is hidden too; they're
				// gone through in page order, so that one is already done
				const holder = control.closest(".field");
				const allowed = field.dataset.whenIs.split("|");
				const show = allowed.indexOf(current) !== -1 && !(holder && holder.hidden);
				if (window.omniReveal) window.omniReveal(field, show, animate);
				else field.hidden = !show;
			}
		}

		// One widget's form: the widget types (when its module has a
		// choice), its label and its settings
		function settingsHtml(instance, ids) {
			const own = ids || {};
			const labelId = own.label || "label";
			const module = moduleById(instance.module);

			// A module with a choice of widget types gets a row of buttons
			// at the very top, one per type. A module without one gets no
			// empty picker row.
			const picker = module.widgets && module.widgets.length
				? pickerHtml(
					module.widgets,
					instance.config.widgetType || module.widgets[0].id,
					escapeHtml
				)
				: "";

			const fields = module.schema.map(function (field) {
				return renderField(field, instance.config[field.key], "module", own.prefix);
			}).join("");

			return picker +
				'<div class="field">' +
					'<label for="' + escapeHtml(labelId) + '">Label</label>' +
					'<input type="text" id="' + escapeHtml(labelId) + '" data-label value="' +
						escapeHtml(instance.label) + '" placeholder="' +
						escapeHtml(module.name) + '">' +
					'<div class="help">Shown as the tile title. Leave it empty ' +
						"and it follows this widget's settings where the module " +
						"offers that (a weather widget is called by its city), or " +
						"uses the module's name.</div>" +
				"</div>" +
				(fields || '<div class="empty">Nothing to configure.</div>');
		}

		// The theme's own settings
		function themeHtml(values) {
			const theme = context.theme();
			return ((theme && theme.schema) || []).map(function (field) {
				return renderField(field, (values || {})[field.key]);
			}).join("");
		}

		// A city search in a location field: clicking a match fills in
		// the coordinates (what's stored is still just coordinates)
		function searchCity(root, key) {
			const query = root.querySelector('[data-loc-query="' + key + '"]').value;
			const results = root.querySelector('[data-loc-results="' + key + '"]');

			return findPlaces(query, results, function (place) {
				root.querySelector('[data-loc-lat="' + key + '"]').value = place.latitude;
				root.querySelector('[data-loc-lon="' + key + '"]').value = place.longitude;
				root.querySelector('[data-loc-query="' + key + '"]').value = place.label;
			});
		}

		// A form that's just been drawn, made to work
		function wire(root) {
			for (const control of root.querySelectorAll("[data-key]")) {
				control.addEventListener("change", function () { applyFieldConditions(root, true); });
			}

			applyFieldConditions(root);

			// A choice that asks first (core/ask-first.js)
			if (typeof setUpAskFirst === "function") setUpAskFirst();

			// Hide the fields that don't belong to the picked widget type,
			// and light up its button. Does nothing without a picker.
			applyWidgetFilter(root);

			// The rows were just drawn, so their numbering and disabled
			// arrows need setting for the order they're actually in
			syncAllPriorities();

			for (const button of root.querySelectorAll("[data-loc-search]")) {
				button.addEventListener("click", function (event) {
					event.preventDefault();
					searchCity(root, button.dataset.locSearch);
				});
			}

			// Enter in a city box searches, rather than doing nothing
			for (const box of root.querySelectorAll("[data-loc-query]")) {
				box.addEventListener("keydown", function (event) {
					if (event.key === "Enter") {
						event.preventDefault();
						searchCity(root, box.dataset.locQuery);
					}
				});
			}

			// Show or hide the coordinate boxes as the location choice changes
			for (const radio of root.querySelectorAll("[data-loc]")) {
				radio.addEventListener("change", function () {
					const fields = root.querySelector('[data-loc-fields="' + radio.dataset.loc + '"]');
					if (fields) fields.hidden = radio.value !== "manual";
				});
			}
		}

		// What's in a widget's form, into the widget
		function capture(root, instance) {
			const labelField = root.querySelector("[data-label]");
			if (labelField) instance.label = labelField.value.trim();

			if (!instance.themeConfig) instance.themeConfig = {};

			// Two authors on one form: the module and the theme. Their
			// values are kept apart, as they're stored apart.
			for (const input of root.querySelectorAll("[data-key]")) {
				const target = input.dataset.scope === "theme" ? instance.themeConfig : instance.config;
				target[input.dataset.key] = input.dataset.type === "boolean" ? input.checked : input.value;
			}

			// Location fields are a radio pair plus optional coordinates
			const seen = {};
			for (const radio of root.querySelectorAll("[data-loc]")) {
				const key = radio.dataset.loc;
				if (seen[key] || !radio.checked) continue;
				seen[key] = true;

				instance.config[key] = radio.value === "manual"
					? {
						mode: "manual",
						latitude: root.querySelector('[data-loc-lat="' + key + '"]').value,
						longitude: root.querySelector('[data-loc-lon="' + key + '"]').value
					}
					: { mode: "core" };
			}
		}

		// The same for the theme's own settings
		function captureTheme(root, values) {
			for (const input of root.querySelectorAll("[data-key]")) {
				values[input.dataset.key] = input.dataset.type === "boolean" ? input.checked : input.value;
			}
		}

		return {
			settingsHtml: settingsHtml,
			themeHtml: themeHtml,
			fieldHtml: renderField,
			wire: wire,
			capture: capture,
			captureTheme: captureTheme,
			shownLabel: shownLabel,
			moduleLine: moduleLine,
			moduleById: moduleById,
			escapeHtml: escapeHtml
		};
	}
`;

module.exports = { formModules, formThemes, scriptJson, WIDGET_FORM_SCRIPT };
