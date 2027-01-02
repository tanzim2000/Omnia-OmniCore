// core/editor-page.js
// The Advanced Editor (since 2.1.0): where a person arranges, sizes and
// hides a face's widgets and sets anything else the theme offers on each
// one. It's in two places, drawn by the same code:
//
//   Settings           opened by clicking the copy of the face on its
//                      theme page (editorPage, below); Save stores it
//   Create Dashboard   its Arrange step (wizard-face.js), on the face
//                      being made; kept with the rest until Finish
//
// THE THEME DRAWS ITSELF. In the middle is the face, the theme's own page
// in a frame (opened with ?omnicore-edit), drawing every widget as it
// would on the wall but with placeholders, names and "███" where a value
// goes, never real data (pieces.js placeholders). In Create Dashboard
// that's a draft of the face, on the port it will get (face-drafts.js).
// OmniCore knows nothing about how any theme lays out or moves; it holds
// everything around the face, and talks to the theme over the line in
// OmniCore's client script (face-events.js, window.omniEdit):
//
//   draw     every widget and the order; sent after every change, so the
//            face follows straight away
//   mark     which widget is picked. Not for the theme: OmniCore's own
//            script in the face's page draws the editor's marks on top of
//            the finished face (face-events.js), round whatever the theme
//            marked data-omni-widget for that widget. The theme never knows
//            which one is picked, and draws no selection of its own.
//   try      would the theme take this order? Only when its editor.json
//            says it answers "try": then a place it refuses is skipped
//            in the list, and a size or Hidden it refuses is greyed out
//   play, pause, show   its motion, and bringing one widget into view,
//            when it answers them (the buttons under the face)
//   picked   (from the face's page) a widget the theme marked was clicked
//
// AROUND IT, floating glass panes, the window between:
//
//   left     every widget on the face, in its order: the Info order's
//            rows (grip, number, arrows), dragged or moved by the arrows
//            to arrange them (when the theme lets them be arranged)
//   right    the picked widget: its name, its Size (the theme's sizes as
//            buttons, each with a picture of its shape, or a share from
//            Least to All), Hidden (when the theme offers hiding), then
//            the theme's per-widget settings, drawn by the page as any
//            settings are; Move earlier and Move later
//   bottom   the widgets hidden now (when the theme offers hiding)
//
// In Settings a top pane adds Back, the page's name, Undo and Save;
// nothing is saved until Save (omniSave), which goes back to the theme
// page. In Create Dashboard the wizard's own heading and dock stand in
// for it, and Undo sits by the list. Undo steps back through every
// change. Everything it's drawn from is the central theme's
// (ui-theme.js, "The Advanced Editor"); this file only puts it together.
//
// ON THE SERVER
//
//   editorBase(editor, themeName)   what every editor for a theme starts
//                                   from (see EDITOR_SCRIPT for DATA)
//   widgetPlaceholders(moduleId, config, name)
//                                   a widget's pieces, as placeholders:
//                                   { total, content }
//   editorPage({ ... })             the Settings page
//
// IN THE BROWSER (EDITOR_SCRIPT)
//
//   advancedEditorHtml(DATA)        the panes, to put in an .editor-shell
//   var editor = advancedEditor(DATA, { changed })
//                                   makes them work; changed({ order,
//                                   values }) after every change.
//                                   editor.state() is the same;
//                                   editor.stop() takes it all down
//
//   DATA is editorBase's, plus:
//     port      the face's port (a draft's, in Create Dashboard)
//     order     the widgets' ids, in order
//     widgets   [{ id, name, module, moduleId, total, content, values,
//                 panel }]: module its module's name, moduleId its folder,
//                 total how many pieces it has, content every one as a
//                 placeholder, values its settings in this theme
//                 (defaults filled in), panel its per-widget settings,
//                 drawn by the page
//     undoInList  Undo by the list (Create Dashboard)

const sliderField = require("./slider-field");
const { infoTip } = require("./ui-theme");
const pieces = require("./pieces");
const { toBlocks } = require("./envelope");
const { applyDefaults } = require("./module-config");
const { HIDDEN_HELP, HOURS } = require("./editor-file");
const { problemEnvelope, NEEDS_UPDATING } = require("./face-loader");

// What every editor for a theme starts from: the theme's editor.json,
// checked (editor-file.js), as the editor's script reads it
function editorBase(editor, themeName) {
	const icon = (path) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${path}"/></svg>`;

	return {
		themeName,
		answers: editor.answers,
		canOrder: editor.order,
		canHide: editor.hide,
		// The theme's sizes, each with its percentage and shape, or null
		// for a theme that takes a percentage itself (a Size slider)
		sizes: editor.sizes.length
			? editor.sizes.map((size) => ({ name: size.name, percent: size.percent, shape: size.shape || null }))
			: null,
		sizeDefault: editor.defaultSize,
		slider: editor.sizes.length
			? null
			: { key: "size", label: "Size", labels: ["Least", "Half", "All"], default: editor.defaultSize },
		hiddenTip: editor.hide ? infoTip(HIDDEN_HELP, "About Hidden") : "",
		perWidget: editor.perWidget,
		// How the theme draws time (since 2.1.0): its faces, each with the
		// kinds it draws, and how a clock's hours can be read
		clockFaces: editor.clockFaces,
		hours: HOURS,
		icons: {
			// The Info order's grip: six dots, the usual sign for "drag me"
			grip: '<svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true" focusable="false">' +
				'<circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/>' +
				'<circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/>' +
				'<circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></svg>',
			play: icon("M4 2.5v11l9-5.5z"),
			pause: icon("M4 2.5h3v11H4zM9 2.5h3v11H9z"),
			prev: icon("M10.5 2.5 5 8l5.5 5.5 1.4-1.4L7.8 8l4.1-4.1z"),
			next: icon("M5.5 2.5 11 8l-5.5 5.5-1.4-1.4L8.2 8 4.1 3.9z")
		}
	};
}

// A widget's pieces as placeholders (pieces.js). A module that doesn't
// say what its pieces are shows as needing an update. `config` is its own
// settings as stored; `name` what it's called.
function widgetPlaceholders(moduleId, config, name) {
	let found = null;

	try {
		found = pieces.declared(moduleId, applyDefaults(moduleId, config || {}));
	} catch (error) {
		found = null;
	}

	const content = found ? pieces.placeholders(found) : toBlocks(problemEnvelope(name, NEEDS_UPDATING));
	return { total: found ? found.total : content.length, content, kinds: pieces.timeKinds(found) };
}

// The Settings page's body and script.
//
//   face       the face (faceStore)
//   themeName  the theme's name
//   editor     the theme's editor.json, checked (editor-file.js), or null
//   widgets    as DATA's (above), in the face's order for this theme
//   escape     the page's HTML escaping
//   goBack     the page's way of leaving for a page (page-motion.js)
function editorPage({ face, themeName, editor, widgets, escape, goBack }) {
	const back = `/faces/${face.id}/theme`;

	if (!editor) {
		return {
			body: `
			<div class="bento narrow">
				<div class="segment">
					<h1>Advanced Editor</h1>
					<p class="lede">${escape(themeName)} lays its widgets out itself, so there's nothing to arrange here.</p>
				</div>
			</div>`,
			script: "",
			back
		};
	}

	const faceName = face.name || `Face ${face.id}`;

	// The panes go in beside the top one (advancedEditorHtml)
	const body = `
		<div class="editor-shell" id="editor-shell">
			<header class="segment editor-top">
				<button type="button" class="glass editor-back" aria-label="Back" onclick="${escape(goBack(`'${back}'`))}">&#8592;</button>
				<div class="editor-title">
					<h1>Advanced Editor</h1>
					<span>${escape(faceName)} · ${escape(themeName)}</span>
				</div>
				<span class="editor-dirty" id="editor-dirty" aria-live="polite"></span>
				<button type="button" class="glass" id="editor-undo" disabled>Undo</button>
				<button type="button" class="glass editor-save" id="save">Save</button>
			</header>
		</div>`;

	const data = Object.assign(editorBase(editor, themeName), {
		port: face.id,
		save: `/faces/${face.id}/editor`,
		back,
		order: widgets.map((widget) => widget.id),
		widgets
	});

	const script = `
		${EDITOR_SCRIPT}

		(function () {
			// Safe inside a script: no "<" can close it early
			const DATA = ${JSON.stringify(data).replace(/</g, "\\u003c")};

			document.getElementById("editor-shell").insertAdjacentHTML("beforeend", advancedEditorHtml(DATA));
			const editor = advancedEditor(DATA, {});

			document.getElementById("save").addEventListener("click", function () {
				omniSave(this, async function () {
					const state = editor.state();
					const response = await fetch(DATA.save, {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({ order: state.order, widgets: state.values })
					});
					if (!response.ok) throw new Error();
				}, { back: DATA.back });
			});
		})();
	`;

	return { body, script, back };
}

// The editor in the browser: drawing its panes, and making them work. One
// copy, for Settings and for Create Dashboard.
const EDITOR_SCRIPT = `
	// HTML-safe text
	function editorEscape(text) {
		return String(text).replace(/[&<>"]/g, function (c) {
			return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
		});
	}

	// The address of a face's port, from this page: the same host on
	// another port, or in a Codespace, where every port has a host of its
	// own (name-3000.app.github.dev), that port's
	function editorOrigin(port) {
		const host = location.hostname;
		const codespace = host.match(/^(.*)-\\d+(\\.app\\.github\\.dev)$/);
		if (codespace) return location.protocol + "//" + codespace[1] + "-" + port + codespace[2];
		return location.protocol + "//" + host + ":" + port;
	}

	// A Size slider, drawn as every slider setting is (slider-field.js)
	var editorSlider = ${sliderField.sliderFieldHtml.toString()};

	// A row of buttons keeping one value, as the editor draws its own
	// choices (a Clock face, 12 or 24 hours): what's picked is in the
	// hidden field the panel is read from
	function editorChoices(key, label, options, current) {
		const e = editorEscape;
		return '<div class="field">' +
			"<label>" + e(label) + "</label>" +
			'<input type="hidden" data-key="' + e(key) + '" data-scope="theme" data-type="select" value="' + e(current) + '">' +
			'<div class="tabs setting-choices" role="group" aria-label="' + e(label) + '">' +
			options.map(function (option) {
				const lit = option === current;
				return '<button type="button" class="tab-btn' + (lit ? " active" : "") + '" data-own-choice="' + e(option) + '" aria-pressed="' + lit + '">' + e(option) + "</button>";
			}).join("") +
			"</div></div>";
	}

	// A widget's clock, for one whose pieces show time (widget.kinds): a
	// Clock face from the theme's faces that draw its kind, when there's
	// a choice, and 24 or 12 hours for a clock. OmniCore's clock engine
	// turns the time into those hours, so every face draws both.
	function editorClockFields(DATA, widget) {
		const kinds = widget.kinds || [];
		if (!kinds.length) return "";

		const own = widget.values || {};
		const faces = (DATA.clockFaces || []).filter(function (face) {
			return face.kinds.some(function (kind) { return kinds.indexOf(kind) !== -1; });
		}).map(function (face) { return face.name; });
		let html = "";

		if (faces.length > 1) {
			html += editorChoices("clockFace", "Clock face", faces, faces.indexOf(own.clockFace) !== -1 ? own.clockFace : faces[0]);
		} else if (faces.length === 1) {
			html += '<input type="hidden" data-key="clockFace" data-scope="theme" data-type="select" value="' + editorEscape(faces[0]) + '">';
		}

		if (kinds.indexOf("clock") !== -1) {
			const hours = DATA.hours || ["24-hour", "12-hour"];
			html += editorChoices("clockHours", "Hours", hours, hours.indexOf(own.clockHours) !== -1 ? own.clockHours : hours[0]);
		}

		return html;
	}

	// A widget's own two settings, drawn by the editor whatever the page:
	// its Size (the theme's sizes as buttons with their shapes, or a
	// slider) and Hidden
	function editorOwnFields(DATA, widget, index) {
		const e = editorEscape;
		const own = widget.values || {};
		let size;

		if (DATA.sizes) {
			const names = DATA.sizes.map(function (one) { return one.name; });
			const current = names.indexOf(own.size) !== -1 ? own.size : DATA.sizeDefault;
			size = '<div class="field">' +
				"<label>Size</label>" +
				'<input type="hidden" data-key="size" data-scope="theme" data-type="select" value="' + e(current) + '">' +
				'<div class="tabs setting-choices editor-sizes" role="group" aria-label="Size">' +
				DATA.sizes.map(function (one) {
					const lit = one.name === current;
					return '<button type="button" class="tab-btn' + (lit ? " active" : "") + '" data-size="' + e(one.name) + '" aria-pressed="' + lit + '">' +
						(one.shape
							? '<span class="editor-shape" style="--w: ' + Number(one.shape[0]) + "; --h: " + Number(one.shape[1]) + '" aria-hidden="true"></span>'
							: "") +
						"<span>" + e(one.name) + "</span></button>";
				}).join("") +
				"</div></div>";
		} else {
			size = '<div class="field"><label>Size</label>' + editorSlider(DATA.slider, own.size, "theme", e) + "</div>";
		}

		const hidden = DATA.canHide
			? '<div class="field setting-line">' +
				'<label for="editor-hidden-' + index + '">Hidden</label>' + DATA.hiddenTip +
				'<input type="checkbox" role="switch" id="editor-hidden-' + index + '" data-key="hidden" data-scope="theme" data-type="boolean"' +
				(own.hidden === true ? " checked" : "") + ">" +
			"</div>"
			: "";

		return size + hidden;
	}

	// The panes, to go in an .editor-shell
	function advancedEditorHtml(DATA) {
		const e = editorEscape;

		const panels = DATA.widgets.map(function (widget, index) {
			return '<div class="editor-panel" data-panel="' + e(widget.id) + '" hidden>' +
				'<div class="editor-picked">' +
					"<h2>" + e(widget.name) + "</h2>" +
					(widget.name !== widget.module ? '<span class="editor-module">' + e(widget.module) + "</span>" : "") +
				"</div>" +
				editorOwnFields(DATA, widget, index) +
				editorClockFields(DATA, widget) +
				(widget.panel || "") +
				(DATA.canOrder
					? '<div class="buttons editor-move">' +
						'<button type="button" class="glass" data-move="-1">Move earlier</button>' +
						'<button type="button" class="glass" data-move="1">Move later</button>' +
					"</div>"
					: "") +
			"</div>";
		}).join("");

		return '<nav class="segment editor-list-pane" aria-label="The face\\'s widgets">' +
				'<div class="segment-head"><h2>On this face</h2>' +
					(DATA.undoInList ? '<button type="button" class="mini" id="editor-undo" disabled>Undo</button>' : "") +
				"</div>" +
				'<p class="lede">' + (DATA.canOrder ? "Drag a row, or use the arrows, to arrange." : e(DATA.themeName) + " puts its widgets in its own order.") + "</p>" +
				'<div class="editor-list" id="editor-list"></div>' +
			"</nav>" +
			'<main class="view-window editor-window" id="editor-window">' +
				'<iframe class="editor-frame" id="editor-frame" title="The face, as ' + e(DATA.themeName) + ' draws it"></iframe>' +
				'<button type="button" class="glass editor-full" id="editor-full" aria-pressed="false">Full screen</button>' +
				'<div class="editor-player" id="editor-player" role="toolbar" aria-label="Play the face" hidden>' +
					'<button type="button" class="glass" id="editor-prev" aria-label="Previous widget" title="Previous widget">' + DATA.icons.prev + "</button>" +
					'<button type="button" class="glass editor-play" id="editor-play" aria-pressed="false"></button>' +
					'<button type="button" class="glass" id="editor-next" aria-label="Next widget" title="Next widget">' + DATA.icons.next + "</button>" +
				"</div>" +
			"</main>" +
			'<aside class="segment editor-panel-pane" aria-label="The picked widget">' +
				'<p class="editor-none">Pick a widget, in the list or on the face.</p>' +
				panels +
			"</aside>" +
			(DATA.canHide
				? '<footer class="segment editor-hidden-pane"><h2>Hidden</h2><div class="editor-tray" id="editor-tray"></div></footer>'
				: "");
	}

	// A widget's settings that depend on another of its own (showWhen),
	// shown or hidden by that one's value in the same panel: every widget
	// has a panel of its own, with the same settings in each. A setting
	// that follows a hidden one is hidden too. A change someone made moves
	// them (omniReveal, CONTROLS_SCRIPT); the panel's first state doesn't.
	function editorConditions(panel, animate) {
		for (const field of panel.querySelectorAll("[data-when-key]")) {
			const control = panel.querySelector('[data-key="' + CSS.escape(field.dataset.whenKey) + '"]');
			if (!control) continue;

			const current = control.type === "checkbox" ? String(control.checked) : control.value;
			const holder = control.closest(".field");
			const show = field.dataset.whenIs.split("|").indexOf(current) !== -1 && !(holder && holder.hidden);

			if (typeof window !== "undefined" && window.omniReveal) window.omniReveal(field, show, animate);
			else field.hidden = !show;
		}
	}

	// Makes the drawn panes work. hooks.changed({ order, values }) is told
	// after every change. Returns { state, stop }.
	function advancedEditor(DATA, hooks) {
		hooks = hooks || {};

		// Every listener it sets, so stop() can take them all away again
		const offs = [];
		function on(target, type, handler, options) {
			target.addEventListener(type, handler, options);
			offs.push(function () { target.removeEventListener(type, handler, options); });
		}

		const $ = function (id) { return document.getElementById(id); };
		const byId = {};
		for (const widget of DATA.widgets) byId[widget.id] = widget;
		const answers = function (what) { return DATA.answers.indexOf(what) !== -1; };

		// ---- What's set now: the order, and each widget's values ----
		// The panels' fields hold each widget's values; this mirrors
		// them, and every change goes through it.
		let order = DATA.order.slice();
		let values = {};
		let picked = null;
		const history = [];
		let writing = false;

		function panelOf(id) {
			return document.querySelector('[data-panel="' + CSS.escape(id) + '"]');
		}

		// A widget's values, read from its panel
		function readPanel(id) {
			const out = {};
			for (const input of panelOf(id).querySelectorAll("[data-key]")) {
				out[input.dataset.key] = input.dataset.type === "boolean" ? input.checked : input.value;
			}
			return out;
		}

		// Put values back into a panel's fields (Undo, a refused change)
		function writePanel(id, wanted) {
			writing = true;
			for (const input of panelOf(id).querySelectorAll("[data-key]")) {
				const value = wanted[input.dataset.key];
				if (value === undefined) continue;
				if (input.dataset.type === "boolean") {
					input.checked = Boolean(value);
				} else {
					input.value = value;
					if (input.type === "range") input.style.setProperty("--fill", value + "%");
				}
				const field = input.closest(".field");
				if (field) {
					for (const choice of field.querySelectorAll("[data-choice], [data-size], [data-own-choice]")) {
						const name = choice.dataset.size !== undefined ? choice.dataset.size
							: choice.dataset.ownChoice !== undefined ? choice.dataset.ownChoice
							: choice.dataset.choice;
						const lit = name === String(value);
						choice.classList.toggle("active", lit);
						choice.setAttribute("aria-pressed", lit ? "true" : "false");
					}
				}
			}
			editorConditions(panelOf(id), true);
			writing = false;
		}

		for (const id of order) {
			editorConditions(panelOf(id), false);
			values[id] = Object.assign({}, byId[id].values, readPanel(id));
		}

		const copy = function (thing) { return JSON.parse(JSON.stringify(thing)); };
		function changed(id, change) {
			const next = copy(values);
			Object.assign(next[id], change);
			return next;
		}

		// The page's Undo and its "Not saved", where it has them
		function marks(dirty) {
			if ($("editor-undo")) $("editor-undo").disabled = !dirty;
			if ($("editor-dirty")) $("editor-dirty").textContent = dirty ? "Not saved" : "";
		}

		function remember() {
			history.push(JSON.stringify({ order: order, values: values }));
			if (history.length > 80) history.shift();
			marks(true);
		}

		function undo() {
			const last = history.pop();
			if (!last) return;
			const was = JSON.parse(last);
			order = was.order;
			values = was.values;
			for (const id of order) writePanel(id, values[id]);
			marks(history.length > 0);
			draw();
		}

		// ---- Sizes, as OmniCore reads them ----
		// A size is a share of the widget's pieces: its size's
		// percentage, or its own; everything when it's hidden
		function percentOf(own) {
			if (own.hidden === true) return 100;
			if (DATA.sizes) return DATA.sizes[own.size] || 100;
			const number = Math.round(Number(own.size));
			return isFinite(number) ? Math.max(1, Math.min(100, number)) : 100;
		}
		function countOf(percent, total) {
			return Math.max(1, Math.min(total, Math.ceil((percent / 100) * total)));
		}
		function sizeWords(own) {
			if (own.hidden === true) return "Hidden";
			return DATA.sizes ? own.size : percentOf(own) + "%";
		}

		// Each widget as the theme gets it: shaped like /identity's,
		// with what /api would answer, made of placeholders
		function payload(list, set) {
			return {
				order: list,
				widgets: list.map(function (id) {
					const widget = byId[id];
					const own = set[id];
					const percent = percentOf(own);
					const count = countOf(percent, widget.total);
					const themeConfig = Object.assign({}, own, { hidden: own.hidden === true });
					if (!DATA.sizes) themeConfig.size = Number(own.size);
					return {
						id: id,
						module: widget.moduleId,
						label: widget.name,
						themeConfig: themeConfig,
						title: widget.name,
						content: widget.content.slice(0, count),
						percent: percent,
						count: count
					};
				})
			};
		}

		// ---- The line to the theme ----
		const frame = $("editor-frame");
		const faceOrigin = editorOrigin(DATA.port);
		let port = null;
		let motion = { canPlay: false, playing: false };
		let asks = 0;
		const waiting = new Map();

		function send(message) {
			if (port) port.postMessage(message);
		}

		function sendDraw(list, set) {
			const message = payload(list || order, set || values);
			message.type = "draw";
			send(message);
		}

		// Which widget the marks go round, in the face's page
		function sendMark() {
			send({ type: "mark", id: picked });
		}

		// Ask the theme about an order. A theme that doesn't answer try
		// takes everything; one that doesn't answer in a moment is taken
		// to say yes, so the editor never hangs on a theme.
		function ask(list, set) {
			if (!answers("try") || !port) return Promise.resolve({ ok: true, places: null });
			return new Promise(function (resolve) {
				const n = ++asks;
				const timer = setTimeout(function () {
					if (waiting.delete(n)) resolve({ ok: true, places: null });
				}, 800);
				waiting.set(n, function (reply) { clearTimeout(timer); resolve(reply); });
				const message = payload(list, set);
				message.type = "try";
				message.ask = n;
				send(message);
			});
		}

		// A few at a time, so the theme is never buried in questions and
		// anything urgent gets its answer quickly. alive() says whether
		// the answers are still wanted.
		async function askAll(lists, set, alive) {
			const out = [];
			for (let i = 0; i < lists.length; i += 6) {
				if (alive && !alive()) return null;
				const some = await Promise.all(lists.slice(i, i + 6).map(function (list) { return ask(list, set); }));
				out.push.apply(out, some);
			}
			return out;
		}

		function fromTheme(event) {
			const message = event.data || {};
			if (message.type === "tried") {
				const done = waiting.get(message.ask);
				waiting.delete(message.ask);
				if (done) done(message);
			} else if (message.type === "motion") {
				motion = { canPlay: Boolean(message.canPlay), playing: Boolean(message.playing) };
				player();
			} else if (message.type === "picked" && byId[message.id]) {
				pick(message.id, false);
			}
		}

		// The face's own page, in edit mode. Every time it loads (a
		// reload included) it gets a new line and is drawn again.
		on(frame, "load", function () {
			const line = new MessageChannel();
			if (port) port.close();
			port = line.port1;
			port.onmessage = fromTheme;
			waiting.clear();
			frame.contentWindow.postMessage({ type: "omnicore:edit" }, faceOrigin, [line.port2]);
			sendDraw();
			sendMark();
			check();
		});
		frame.src = faceOrigin + "/?omnicore-edit";

		// ---- After a change ----
		// The same order if the theme takes it; otherwise the one-widget
		// move it takes that moves the face least; null when none does
		function travel(from, to) {
			let n = 0;
			if (!from || !to) return 0;
			for (const id in to) {
				if (!from[id]) continue;
				n += Math.hypot(to[id].x + to[id].w / 2 - from[id].x - from[id].w / 2, to[id].y + to[id].h / 2 - from[id].y - from[id].h / 2);
			}
			return n;
		}

		async function settle(set, list, alive) {
			list = list || order;
			if ((await ask(list, set)).ok) return list;
			const base = (await ask(order, values)).places;
			const tries = [];
			for (const id of list) {
				const rest = list.filter(function (x) { return x !== id; });
				for (let i = 0; i <= rest.length; i++) tries.push(rest.slice(0, i).concat(id, rest.slice(i)));
			}
			const replies = await askAll(tries, set, alive);
			if (!replies) return null;
			let best = null;
			let least = Infinity;
			replies.forEach(function (reply, i) {
				if (!reply.ok) return;
				const moved = travel(base, reply.places);
				if (moved < least) { least = moved; best = tries[i]; }
			});
			return best;
		}

		// One place along the order, or further if the theme won't take
		// that one
		async function movedBy(id, step) {
			const rest = order.filter(function (x) { return x !== id; });
			for (let to = order.indexOf(id) + step; to >= 0 && to <= rest.length; to += step) {
				const list = rest.slice(0, to).concat(id, rest.slice(to));
				if ((await ask(list, values)).ok) return list;
			}
			return null;
		}

		// ---- Drawing the editor ----
		function make(tag, className, text) {
			const element = document.createElement(tag);
			if (className) element.className = className;
			if (text !== undefined) element.textContent = text;
			return element;
		}

		function drawList() {
			const list = $("editor-list");
			list.textContent = "";
			order.forEach(function (id, index) {
				const own = values[id];
				const row = make("div", "priority-row" + (own.hidden === true ? " off" : "") + (id === picked ? " chosen" : ""));
				row.dataset.row = id;
				if (DATA.canOrder) {
					const grip = make("span", "priority-grip");
					grip.title = "Drag to move";
					grip.innerHTML = DATA.icons.grip;
					row.appendChild(grip);
				}
				row.appendChild(make("span", "priority-rank", String(index + 1)));
				const name = make("button", "priority-name editor-row-name");
				name.type = "button";
				name.dataset.pick = id;
				name.setAttribute("aria-pressed", id === picked ? "true" : "false");
				name.appendChild(make("span", "", byId[id].name));
				name.appendChild(make("small", "", sizeWords(own)));
				row.appendChild(name);
				if (DATA.canOrder) {
					for (const step of [-1, 1]) {
						const arrow = make("button", "priority-move", step < 0 ? "↑" : "↓");
						arrow.type = "button";
						arrow.dataset.step = String(step);
						arrow.dataset.for = id;
						arrow.setAttribute("aria-label", (step < 0 ? "Earlier: " : "Later: ") + byId[id].name);
						if ((step < 0 && index === 0) || (step > 0 && index === order.length - 1)) arrow.disabled = true;
						row.appendChild(arrow);
					}
				}
				list.appendChild(row);
			});
		}

		function drawTray() {
			const tray = $("editor-tray");
			if (!tray) return;
			tray.textContent = "";
			const hidden = order.filter(function (id) { return values[id].hidden === true; });
			for (const id of hidden) {
				const chip = make("button", "glass editor-chip", byId[id].name);
				chip.type = "button";
				chip.dataset.pick = id;
				chip.setAttribute("aria-pressed", id === picked ? "true" : "false");
				tray.appendChild(chip);
			}
			if (!hidden.length) tray.appendChild(make("p", "editor-empty", "Nothing hidden."));
		}

		function draw() {
			if (hooks.changed) hooks.changed({ order: order.slice(), values: copy(values) });
			sendDraw();
			drawAround();
		}

		// Everything round the face: the list, the tray, the picked
		// widget's panel
		function drawAround() {
			drawList();
			drawTray();
			for (const panel of document.querySelectorAll("[data-panel]")) panel.hidden = panel.dataset.panel !== picked;
			document.querySelector(".editor-none").hidden = Boolean(picked);
			check();
		}

		// ---- Greying out what the theme wouldn't take ----
		// A moment after the editor settles, one question at a time, and
		// stopped as soon as anything changes or a row is picked up
		let checking = 0;
		let checkTimer = null;

		function check() {
			if (!answers("try")) return;
			const n = ++checking;
			clearTimeout(checkTimer);
			checkTimer = setTimeout(function () { runCheck(n); }, 200);
		}

		async function runCheck(n) {
			const alive = function () { return n === checking && !rowDrag; };
			for (const arrow of document.querySelectorAll("#editor-list [data-step]:not([disabled])")) {
				const ok = Boolean(await movedBy(arrow.dataset.for, Number(arrow.dataset.step)));
				if (!alive()) return;
				arrow.disabled = !ok;
			}
			if (!picked) return;
			const panel = panelOf(picked);
			const own = values[picked];
			if (own.hidden !== true) {
				for (const button of panel.querySelectorAll("[data-size]")) {
					if (button.dataset.size === own.size) { button.disabled = false; continue; }
					const ok = Boolean(await settle(changed(picked, { size: button.dataset.size }), order, alive));
					if (!alive()) return;
					button.disabled = !ok;
					button.title = ok ? "" : "The theme can't fit it that way";
				}
			}
			const hide = panel.querySelector('[data-key="hidden"]');
			if (hide && own.hidden !== true) {
				const ok = Boolean(await settle(changed(picked, { hidden: true }), order, alive));
				if (!alive()) return;
				hide.disabled = !ok;
			}
		}

		// ---- Picking ----
		// Picking changes nothing on the face itself: the theme isn't
		// drawn again, only the editor's marks move (sendMark)
		function pick(id, bring) {
			picked = id;
			sendMark();
			drawAround();
			if (bring && id && answers("show") && values[id].hidden !== true) send({ type: "show", id: id });
		}

		// ---- Changes in the picked widget's panel ----
		// Its size and Hidden are checked with the theme first (a
		// refused one goes back as it was); everything else is taken as
		// it is. A slider or a colour shows as it's dragged and counts
		// as one change when it's let go.
		let live = false;

		function onPanel(event) {
			if (writing) return;
			const panel = event.target.closest("[data-panel]");
			const input = event.target.closest("[data-key]");
			if (!panel || !input) return;
			const id = panel.dataset.panel;

			if (event.type === "input") {
				if (input.type === "range") input.style.setProperty("--fill", input.value + "%");
				const preview = copy(values);
				preview[id] = readPanel(id);
				live = true;
				sendDraw(order, preview);
				return;
			}

			live = false;
			editorConditions(panel, true);
			const next = changed(id, readPanel(id));
			const key = input.dataset.key;

			if (key !== "size" && key !== "hidden") {
				remember();
				values = next;
				draw();
				return;
			}

			const era = ++eras;
			settle(next).then(function (list) {
				if (era !== eras) return;
				if (!list) {
					writePanel(id, values[id]);
					sendDraw();
					return;
				}
				remember();
				values = next;
				order = list;
				draw();
			});
		}
		let eras = 0;

		// Caught on the way down: a "change" from the page's choices
		// script doesn't bubble
		on(document, "input", onPanel, true);
		on(document, "change", onPanel, true);

		async function moveBy(id, step) {
			const list = await movedBy(id, step);
			if (!list) return;
			remember();
			order = list;
			draw();
		}

		on(document, "click", function (event) {
			if (listDragged) return;
			// A size: its button, then the same as any change to it
			const sizeButton = event.target.closest("[data-panel] [data-size]");
			if (sizeButton) {
				const panel = sizeButton.closest("[data-panel]");
				const input = panel.querySelector('[data-key="size"]');
				if (sizeButton.disabled || !input || input.value === sizeButton.dataset.size) return;
				input.value = sizeButton.dataset.size;
				for (const other of panel.querySelectorAll("[data-size]")) {
					other.classList.toggle("active", other === sizeButton);
					other.setAttribute("aria-pressed", other === sizeButton ? "true" : "false");
				}
				onPanel({ type: "change", target: input });
				return;
			}
			// One of the editor's own choices (a Clock face, the hours): the
			// same as any change to the widget
			const ownChoice = event.target.closest("[data-panel] [data-own-choice]");
			if (ownChoice) {
				const field = ownChoice.closest(".field");
				const input = field && field.querySelector("input[data-key]");
				if (!input || input.value === ownChoice.dataset.ownChoice) return;
				input.value = ownChoice.dataset.ownChoice;
				for (const other of field.querySelectorAll("[data-own-choice]")) {
					other.classList.toggle("active", other === ownChoice);
					other.setAttribute("aria-pressed", other === ownChoice ? "true" : "false");
				}
				onPanel({ type: "change", target: input });
				return;
			}
			const arrow = event.target.closest("#editor-list [data-step]");
			if (arrow) {
				if (!arrow.disabled) moveBy(arrow.dataset.for, Number(arrow.dataset.step));
				return;
			}
			const choose = event.target.closest("[data-pick]");
			if (choose) {
				pick(choose.dataset.pick, true);
				return;
			}
			const move = event.target.closest("[data-move]");
			if (move && picked) moveBy(picked, Number(move.dataset.move));
		});

		// ---- Arranging in the list ----
		// The row follows the pointer and the rows it passes make room
		// straight away; nothing waits on the theme while it moves. When
		// a row is picked up the theme is asked once about every place
		// it could go (the same for the whole drag). A place it refuses
		// says so on the row, and the widget lands in the nearest one it
		// takes. The face shows each new order as it goes.
		let rowDrag = null;
		let listDragged = false;

		const listsFor = function (drag) {
			const rest = drag.start.filter(function (x) { return x !== drag.id; });
			return drag.rows.map(function (row, i) { return rest.slice(0, i).concat(drag.id, rest.slice(i)); });
		};

		function nearestTaken(drag, want) {
			if (!drag.ok) return want;
			let best = drag.from;
			let gap = Infinity;
			drag.ok.forEach(function (yes, i) {
				if (yes && Math.abs(i - want) < gap) { gap = Math.abs(i - want); best = i; }
			});
			return best;
		}

		function placeRows(drag) {
			const to = nearestTaken(drag, drag.want);
			drag.rows[drag.from].classList.toggle("refused", Boolean(drag.ok) && !drag.ok[drag.want]);
			if (to === drag.to) return;
			drag.to = to;
			drag.list = listsFor(drag)[to];
			drag.rows.forEach(function (row, q) {
				if (q === drag.from) return;
				const shift = q > drag.from && q <= to ? -drag.h : q < drag.from && q >= to ? drag.h : 0;
				row.style.setProperty("--shift", shift + "px");
			});
			sendDraw(drag.list, values);
		}

		on($("editor-list"), "pointerdown", function (event) {
			const hit = event.target.closest(".priority-row");
			if (!DATA.canOrder || !hit || event.button !== 0 || event.target.closest(".priority-move")) return;
			event.preventDefault();
			const rows = Array.prototype.slice.call($("editor-list").children);
			const from = rows.findIndex(function (row) { return row.dataset.row === hit.dataset.row; });
			if (from < 0) return;
			rowDrag = { id: hit.dataset.row, from: from, to: from, want: from, y: event.clientY, h: rows[from].offsetHeight + 6, rows: rows, start: order.slice(), list: order.slice(), ok: null };
			listDragged = false;
		});

		on(window, "pointermove", function (event) {
			const drag = rowDrag;
			if (!drag) return;
			// The button came up somewhere this page couldn't hear: put
			// the row back
			if (event.buttons === 0) { endRowDrag(false); return; }
			const dy = event.clientY - drag.y;
			if (!listDragged && Math.abs(dy) < 5) return;
			if (!listDragged) {
				listDragged = true;
				checking++;
				if (motion.playing) send({ type: "pause" });
				$("editor-list").classList.add("sorting");
				drag.rows[drag.from].classList.add("dragging");
				askAll(listsFor(drag), values).then(function (replies) {
					if (rowDrag !== drag || !replies) return;
					drag.ok = replies.map(function (reply) { return Boolean(reply.ok); });
					drag.ok[drag.from] = true;
					placeRows(drag);
				});
			}
			drag.rows[drag.from].style.setProperty("--drag-y", dy + "px");
			drag.want = Math.max(0, Math.min(drag.rows.length - 1, Math.round(drag.from + dy / drag.h)));
			placeRows(drag);
		});

		function endRowDrag(commit) {
			const drag = rowDrag;
			if (!drag) return;
			rowDrag = null;
			try {
				$("editor-list").classList.remove("sorting");
				if (commit && listDragged) {
					const list = listsFor(drag)[nearestTaken(drag, drag.want)];
					if (list.join() !== drag.start.join()) { remember(); order = list; }
				}
				if (listDragged) draw();
			} finally {
				setTimeout(function () { listDragged = false; }, 0);
			}
		}

		on(window, "pointerup", function () { endRowDrag(true); });
		on(window, "pointercancel", function () { endRowDrag(false); });
		// Dragged out of the page, or a press while an old drag lives on:
		// the row goes back, and nothing stays stuck
		on(document.documentElement, "pointerleave", function () { endRowDrag(false); });
		on(window, "pointerdown", function () { if (rowDrag) endRowDrag(false); }, true);
		on(window, "blur", function () { endRowDrag(false); });

		// ---- The buttons under the face: only what the theme answers ----
		function player() {
			const plays = answers("play") && answers("pause");
			const shows = answers("show");
			$("editor-player").hidden = !plays && !shows;
			$("editor-play").hidden = !plays;
			$("editor-prev").hidden = !shows;
			$("editor-next").hidden = !shows;
			const play = $("editor-play");
			play.disabled = !motion.canPlay && !motion.playing;
			play.title = play.disabled ? "Nothing moves on this face" : "";
			play.setAttribute("aria-pressed", motion.playing ? "true" : "false");
			play.innerHTML = (motion.playing ? DATA.icons.pause : DATA.icons.play) + "<span>" + (motion.playing ? "Pause" : "Play") + "</span>";
		}

		on($("editor-play"), "click", function () { send({ type: motion.playing ? "pause" : "play" }); });

		function stepWidget(by) {
			const shown = order.filter(function (id) { return values[id].hidden !== true; });
			if (!shown.length) return;
			const at = shown.indexOf(picked);
			const next = at < 0 ? (by > 0 ? 0 : shown.length - 1) : (at + by + shown.length) % shown.length;
			pick(shown[next], true);
		}

		on($("editor-prev"), "click", function () { stepWidget(-1); });
		on($("editor-next"), "click", function () { stepWidget(1); });

		// ---- Full screen: the face on its own ----
		const windowBox = $("editor-window");
		const full = $("editor-full");
		on(full, "click", function () {
			if (document.fullscreenElement) document.exitFullscreen();
			else if (windowBox.requestFullscreen) windowBox.requestFullscreen();
		});
		on(document, "fullscreenchange", function () {
			const whole = document.fullscreenElement === windowBox;
			full.textContent = whole ? "Leave full screen" : "Full screen";
			full.setAttribute("aria-pressed", whole ? "true" : "false");
		});

		// ---- Undo and the keyboard ----
		if ($("editor-undo")) on($("editor-undo"), "click", undo);
		on(document, "keydown", function (event) {
			if ((event.ctrlKey || event.metaKey) && event.key === "z" && !event.target.closest("input, textarea")) {
				event.preventDefault();
				undo();
			}
			if (event.key === "Escape" && picked && !document.fullscreenElement) pick(null, false);
		});

		player();
		draw();

		return {
			state: function () { return { order: order.slice(), values: copy(values) }; },
			stop: function () {
				for (const off of offs) off();
				offs.length = 0;
				checking++;
				clearTimeout(checkTimer);
				rowDrag = null;
				if (port) port.close();
				port = null;
			}
		};
	}
`;

module.exports = { editorBase, editorPage, widgetPlaceholders, EDITOR_SCRIPT };
