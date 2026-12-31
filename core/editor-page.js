// core/editor-page.js
// The Advanced Editor (unreleased, 2.1.0), opened by clicking the copy of
// the face on a face's theme page: where a person arranges, sizes and
// hides the face's widgets and sets anything else the theme offers on
// each one.
//
// THE THEME DRAWS ITSELF. In the middle is the face, the theme's own page
// in a frame (opened with ?omnicore-edit), drawing every widget as it
// would on the wall but with placeholders, names and "███" where a value
// goes, never real data (pieces.js placeholders). OmniCore knows nothing
// about how any theme lays out or moves; it holds everything around the
// face, and talks to the theme over the line in OmniCore's client script
// (face-events.js, window.omniEdit):
//
//   draw     every widget, the order and the picked one; sent after every
//            change, so the face follows straight away
//   try      would the theme take this order? Only when its editor.json
//            says it answers "try": then a place it refuses is skipped
//            in the list, and a size or Hidden it refuses is greyed out
//   play, pause, show   its motion, and bringing one widget into view,
//            when it answers them (the buttons under the face)
//   picked   (from the theme) a widget was clicked
//
// AROUND IT, floating glass panes on its four edges, the window between:
//
//   top      Back, the page's name, the face and theme, Undo and Save
//   left     every widget on the face, in its order: the Info order's
//            rows (grip, number, ▲ ▼), dragged or moved by the arrows to
//            arrange them (when the theme lets them be arranged)
//   right    the picked widget: its name, then OmniCore's ordinary
//            settings fields (renderFields, compact) for what the theme
//            offers, its Size (the theme's sizes as buttons, or a share
//            from Least to All), Hidden and the theme's per-widget
//            settings; Move earlier and Move later
//   bottom   the widgets hidden now (when the theme offers hiding)
//
// Nothing is saved until Save (omniSave), which goes back to the theme
// page. Undo steps back through every change. Everything it's drawn from
// is the central theme's (ui-theme.js, "The Advanced Editor"); this file
// only puts the page together.

// The page's body and its script.
//
//   face       the face (faceStore)
//   themeName  the theme's name
//   editor     the theme's editor.json, checked (editor-file.js), or null
//   widgets    one per widget, in the face's order for this theme:
//              { id, name, module, moduleId, total, content, panel }
//              module: its module's name, moduleId: its folder
//              total: how many pieces it has (pieces.js), content: every
//              one as a placeholder block, panel: its settings, drawn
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

	const panels = widgets
		.map(
			(widget) => `
				<div class="editor-panel" data-panel="${escape(widget.id)}" hidden>
					<div class="editor-picked">
						<h2>${escape(widget.name)}</h2>
						${widget.name !== widget.module ? `<span class="editor-module">${escape(widget.module)}</span>` : ""}
					</div>
					${widget.panel}
					${
						editor.order
							? `<div class="buttons editor-move">
						<button type="button" class="glass" data-move="-1">Move earlier</button>
						<button type="button" class="glass" data-move="1">Move later</button>
					</div>`
							: ""
					}
				</div>`
		)
		.join("");

	const icon = (path) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${path}"/></svg>`;

	const body = `
		<div class="editor-shell">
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

			<nav class="segment editor-list-pane" aria-label="The face's widgets">
				<h2>On this face</h2>
				<p class="lede">${editor.order ? "Drag a row, or use the arrows, to arrange." : `${escape(themeName)} puts its widgets in its own order.`}</p>
				<div class="editor-list" id="editor-list"></div>
			</nav>

			<main class="view-window editor-window" id="editor-window">
				<iframe class="editor-frame" id="editor-frame" data-port="${face.id}" title="The face, as ${escape(themeName)} draws it"></iframe>
				<button type="button" class="glass editor-full" id="editor-full" aria-pressed="false">Full screen</button>
				<div class="editor-player" id="editor-player" role="toolbar" aria-label="Play the face" hidden>
					<button type="button" class="glass" id="editor-prev" aria-label="Previous widget" title="Previous widget">${icon("M10.5 2.5 5 8l5.5 5.5 1.4-1.4L7.8 8l4.1-4.1z")}</button>
					<button type="button" class="glass editor-play" id="editor-play" aria-pressed="false"></button>
					<button type="button" class="glass" id="editor-next" aria-label="Next widget" title="Next widget">${icon("M5.5 2.5 11 8l-5.5 5.5-1.4-1.4L8.2 8 4.1 3.9z")}</button>
				</div>
			</main>

			<aside class="segment editor-panel-pane" aria-label="The picked widget">
				<p class="editor-none">Pick a widget, in the list or on the face.</p>
				${panels}
			</aside>

			${
				editor.hide
					? `<footer class="segment editor-hidden-pane">
				<h2>Hidden</h2>
				<div class="editor-tray" id="editor-tray"></div>
			</footer>`
					: ""
			}
		</div>`;

	// What the page's script starts from, as JSON in the script itself
	const data = {
		save: `/faces/${face.id}/editor`,
		back,
		answers: editor.answers,
		canOrder: editor.order,
		canHide: editor.hide,
		// The theme's sizes, each with its percentage, or null for a theme
		// that takes a percentage itself
		sizes: editor.sizes.length ? Object.fromEntries(editor.sizes.map((size) => [size.name, size.percent])) : null,
		order: widgets.map((widget) => widget.id),
		widgets: widgets.map((widget) => ({
			id: widget.id,
			name: widget.name,
			module: widget.module,
			moduleId: widget.moduleId,
			total: widget.total,
			content: widget.content
		})),
		icons: {
			// The Info order's grip: six dots, the usual sign for "drag me"
			grip: '<svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true" focusable="false">' +
				'<circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/>' +
				'<circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/>' +
				'<circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></svg>',
			play: icon("M4 2.5v11l9-5.5z"),
			pause: icon("M4 2.5h3v11H4zM9 2.5h3v11H9z")
		}
	};

	const script = `
		(function () {
			// Safe inside a script: no "<" can close it early
			const DATA = ${JSON.stringify(data).replace(/</g, "\\u003c")};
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
						for (const choice of field.querySelectorAll("[data-choice]")) {
							const on = choice.dataset.choice === String(value);
							choice.classList.toggle("active", on);
							choice.setAttribute("aria-pressed", on ? "true" : "false");
						}
					}
				}
				writing = false;
			}

			for (const id of order) values[id] = readPanel(id);

			const copy = function (thing) { return JSON.parse(JSON.stringify(thing)); };
			function changed(id, change) {
				const next = copy(values);
				Object.assign(next[id], change);
				return next;
			}

			function remember() {
				history.push(JSON.stringify({ order: order, values: values }));
				if (history.length > 80) history.shift();
				$("editor-undo").disabled = false;
				$("editor-dirty").textContent = "Not saved";
			}

			function undo() {
				const last = history.pop();
				if (!last) return;
				const was = JSON.parse(last);
				order = was.order;
				values = was.values;
				for (const id of order) writePanel(id, values[id]);
				$("editor-undo").disabled = !history.length;
				if (!history.length) $("editor-dirty").textContent = "";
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
			const faceOrigin = location.protocol + "//" + location.hostname + ":" + frame.dataset.port;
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
				message.picked = picked;
				send(message);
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
			frame.addEventListener("load", function () {
				const line = new MessageChannel();
				if (port) port.close();
				port = line.port1;
				port.onmessage = fromTheme;
				waiting.clear();
				frame.contentWindow.postMessage({ type: "omnicore:edit" }, faceOrigin, [line.port2]);
				sendDraw();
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
				sendDraw();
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
					for (const choice of panel.querySelectorAll('[data-key="size"]')) {
						const field = choice.closest(".field");
						for (const button of field ? field.querySelectorAll("[data-choice]") : []) {
							if (button.dataset.choice === own.size) { button.disabled = false; continue; }
							const ok = Boolean(await settle(changed(picked, { size: button.dataset.choice }), order, alive));
							if (!alive()) return;
							button.disabled = !ok;
							button.title = ok ? "" : "The theme can't fit it that way";
						}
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
			function pick(id, bring) {
				picked = id;
				draw();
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
					const preview = copy(values);
					preview[id] = readPanel(id);
					live = true;
					sendDraw(order, preview);
					return;
				}

				live = false;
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

			// Caught on the way down: a size button's "change" (the page's
			// choices script) doesn't bubble
			document.addEventListener("input", onPanel, true);
			document.addEventListener("change", onPanel, true);

			async function moveBy(id, step) {
				const list = await movedBy(id, step);
				if (!list) return;
				remember();
				order = list;
				draw();
			}

			document.addEventListener("click", function (event) {
				if (listDragged) return;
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

			$("editor-list").addEventListener("pointerdown", function (event) {
				const hit = event.target.closest(".priority-row");
				if (!DATA.canOrder || !hit || event.button !== 0 || event.target.closest(".priority-move")) return;
				event.preventDefault();
				const rows = Array.prototype.slice.call($("editor-list").children);
				const from = rows.findIndex(function (row) { return row.dataset.row === hit.dataset.row; });
				if (from < 0) return;
				rowDrag = { id: hit.dataset.row, from: from, to: from, want: from, y: event.clientY, h: rows[from].offsetHeight + 6, rows: rows, start: order.slice(), list: order.slice(), ok: null };
				listDragged = false;
			});

			window.addEventListener("pointermove", function (event) {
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

			window.addEventListener("pointerup", function () { endRowDrag(true); });
			window.addEventListener("pointercancel", function () { endRowDrag(false); });
			// Dragged out of the page, or a press while an old drag lives on:
			// the row goes back, and nothing stays stuck
			document.documentElement.addEventListener("pointerleave", function () { endRowDrag(false); });
			window.addEventListener("pointerdown", function () { if (rowDrag) endRowDrag(false); }, true);
			window.addEventListener("blur", function () { endRowDrag(false); });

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

			$("editor-play").addEventListener("click", function () { send({ type: motion.playing ? "pause" : "play" }); });

			function stepWidget(by) {
				const shown = order.filter(function (id) { return values[id].hidden !== true; });
				if (!shown.length) return;
				const at = shown.indexOf(picked);
				const next = at < 0 ? (by > 0 ? 0 : shown.length - 1) : (at + by + shown.length) % shown.length;
				pick(shown[next], true);
			}

			$("editor-prev").addEventListener("click", function () { stepWidget(-1); });
			$("editor-next").addEventListener("click", function () { stepWidget(1); });

			// ---- Full screen: the face on its own ----
			const windowBox = $("editor-window");
			const full = $("editor-full");
			full.addEventListener("click", function () {
				if (document.fullscreenElement) document.exitFullscreen();
				else if (windowBox.requestFullscreen) windowBox.requestFullscreen();
			});
			document.addEventListener("fullscreenchange", function () {
				const on = document.fullscreenElement === windowBox;
				full.textContent = on ? "Leave full screen" : "Full screen";
				full.setAttribute("aria-pressed", on ? "true" : "false");
			});

			// ---- Undo, the keyboard, Save ----
			$("editor-undo").addEventListener("click", undo);
			document.addEventListener("keydown", function (event) {
				if ((event.ctrlKey || event.metaKey) && event.key === "z" && !event.target.closest("input, textarea")) {
					event.preventDefault();
					undo();
				}
				if (event.key === "Escape" && picked && !document.fullscreenElement) pick(null, false);
			});

			$("save").addEventListener("click", function () {
				omniSave(this, async function () {
					const response = await fetch(DATA.save, {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({ order: order, widgets: values })
					});
					if (!response.ok) throw new Error();
				}, { back: DATA.back });
			});

			player();
			draw();
		})();
	`;

	return { body, script, back };
}

// A size's little picture on its button, when the theme gives it a shape
// (editor.json `shape`, wide and tall): a box of that many cells, drawn
// by the central theme (.editor-shape, --w and --h)
function withShapes(panel, editor, escape) {
	let out = panel;
	for (const size of editor.sizes) {
		if (!size.shape) continue;
		const name = escape(size.name);
		const button = new RegExp(`(<button type="button" class="tab-btn[^"]*" data-choice="${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}" aria-pressed="(?:true|false)">)`, "g");
		out = out.replace(button, `$1<span class="editor-shape" style="--w: ${size.shape[0]}; --h: ${size.shape[1]}" aria-hidden="true"></span>`);
	}
	return out;
}

module.exports = { editorPage, withShapes };
