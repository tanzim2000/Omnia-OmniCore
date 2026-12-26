// core/editor-page.js
// The Advanced Editor (unreleased, 2.1.0), opened by clicking the copy of
// the face on a face's theme page: a window on a simplified copy of the
// face, drawn by OmniCore from the theme's editor.json, where a person
// sizes, hides and rearranges the face's widgets and sets anything else
// the theme offers on each one.
//
//   Left    the page's heading; the picked widget (its name, Move earlier
//           and Move later when the theme lets widgets be rearranged, then
//           its settings: Tile size, Hidden, the theme's per-widget ones);
//           and, when the theme offers hiding, the widgets hidden now.
//   Right   the window (.view-window, the central theme's window, as the
//           Location page's globe sits in): the theme's grid, every shown
//           widget a box at its size's span, in the face's order. A box
//           says the widget's name and, under it, the pieces it would show
//           at that size (the first `fits` of its Info order). No real
//           data: it's a plan of the face, not the face. Full screen in
//           its corner.
//
// Pick a box (or a hidden one) and its settings show on the left; a change
// redraws the window straight away. Boxes can be dragged to a new place
// when the theme lets widgets be rearranged; Move earlier and Move later
// do the same from the keyboard. The picked one says so (aria-pressed). Nothing is saved until Save (omniSave),
// which goes back to the theme page.
//
// The controls themselves are OmniCore's ordinary settings fields
// (renderFields, compact), so a size is a row of buttons and Hidden a
// switch, whatever the theme. Everything it's drawn from is the central
// theme's (ui-theme.js, "The Advanced Editor"); this file only puts the page
// together.

// The page's body and its script.
//
//   face       the face (faceStore)
//   themeName  the theme's name
//   editor     the theme's editor.json, checked (editor-file.js), or null
//   rows       how many rows tall the grid is, for this face
//   widgets    one per widget, in the face's order for this theme:
//              { id, name, module, size, hidden, pieces, panel }
//              pieces: its Info order (names), or [] when it has none
//              panel: its settings, drawn (renderFields)
//   escape     the page's HTML escaping
function editorPage({ face, themeName, editor, rows, widgets, escape }) {
	if (!editor) {
		return {
			body: `
			<div class="bento narrow">
				<div class="segment">
					<h1>Advanced Editor</h1>
					<p class="lede">${escape(themeName)} lays its widgets out itself, so there's nothing to arrange here.</p>
				</div>
			</div>`,
			script: ""
		};
	}

	const sizes = {};
	for (const size of editor.sizes) sizes[size.name] = { w: size.span[0], h: size.span[1], fits: size.fits };

	const panels = widgets
		.map(
			(widget) => `
				<div class="editor-panel" data-panel="${escape(widget.id)}" hidden>
					<div class="editor-picked">
						<h2>${escape(widget.name)}</h2>
						${widget.name !== widget.module ? `<span class="editor-module">${escape(widget.module)}</span>` : ""}
					</div>
					${
						editor.order
							? `<div class="buttons editor-move">
						<button type="button" class="glass" data-move="-1">Move earlier</button>
						<button type="button" class="glass" data-move="1">Move later</button>
					</div>`
							: ""
					}
					${widget.panel}
				</div>`
		)
		.join("");

	const body = `
		<div class="editor-layout">
			<div class="editor-side">
				<div class="segment">
					<h1>Advanced Editor</h1>
					<p class="lede">How ${escape(themeName)} lays out this face. Pick a widget to change it${editor.order ? ", or drag it to a new place" : ""}.</p>
				</div>
				<div class="segment">
					<p class="editor-none">Pick a widget in the window.</p>
					${panels}
				</div>
				${
					editor.hide
						? `<div class="segment">
					<h2>Hidden</h2>
					<p class="lede">Still running, just not on screen.</p>
					<div class="editor-tray" id="editor-tray"></div>
				</div>`
						: ""
				}
			</div>
			<div class="view-window editor-window" id="editor-window">
				<button type="button" class="glass editor-full" id="editor-full" aria-pressed="false">Full screen</button>
				<div class="editor-stage">
					<div class="editor-grid flow-${editor.tiles.flow}" id="editor-grid" style="--rows: ${rows}"></div>
				</div>
			</div>
		</div>
		<button type="button" class="glass floating-save" id="save">Save</button>`;

	// What the page's script starts from, as JSON in the script itself
	const data = {
		save: `/faces/${face.id}/editor`,
		back: `/faces/${face.id}/theme`,
		sizes,
		defaultSize: editor.defaultSize,
		order: widgets.map((widget) => widget.id),
		canOrder: editor.order,
		widgets: widgets.map((widget) => ({ id: widget.id, name: widget.name, pieces: widget.pieces }))
	};

	const script = `
		(function () {
			// Safe inside a script: no "<" can close it early
			const DATA = ${JSON.stringify(data).replace(/</g, "\\u003c")};
			const grid = document.getElementById("editor-grid");
			const tray = document.getElementById("editor-tray");
			const none = document.querySelector(".editor-none");
			const byId = {};
			for (const widget of DATA.widgets) byId[widget.id] = widget;

			let order = DATA.order.slice();
			let picked = null;

			// A widget's panel, and what its settings say now
			function panelOf(id) {
				return document.querySelector('[data-panel="' + CSS.escape(id) + '"]');
			}

			function stateOf(id) {
				const panel = panelOf(id);
				const size = panel && panel.querySelector('[data-key="size"]');
				const hidden = panel && panel.querySelector('[data-key="hidden"]');
				return {
					size: size && DATA.sizes[size.value] ? size.value : DATA.defaultSize,
					hidden: Boolean(hidden && hidden.checked)
				};
			}

			// The text inside a box or a hidden one
			function make(tag, className, text) {
				const element = document.createElement(tag);
				if (className) element.className = className;
				if (text !== undefined) element.textContent = text;
				return element;
			}

			// Draw the window and the hidden ones from what's set now
			function draw() {
				grid.textContent = "";
				if (tray) tray.textContent = "";

				for (const id of order) {
					const widget = byId[id];
					const state = stateOf(id);

					if (state.hidden) {
						if (!tray) continue;
						const chip = make("button", "glass editor-chip", widget.name);
						chip.type = "button";
						chip.dataset.id = id;
						chip.setAttribute("aria-pressed", id === picked ? "true" : "false");
						tray.appendChild(chip);
						continue;
					}

					const size = DATA.sizes[state.size];
					const box = make("button", "editor-tile");
					box.type = "button";
					box.dataset.id = id;
					// Its size's cells, as the central theme reads them
					box.style.setProperty("--span-w", String(size.w));
					box.style.setProperty("--span-h", String(size.h));
					box.setAttribute("aria-pressed", id === picked ? "true" : "false");
					box.appendChild(make("strong", "", widget.name));

					// What it would show at this size: the first pieces of
					// its Info order, as many as the size fits
					const shown = widget.pieces.slice(0, size.fits);
					if (shown.length) box.appendChild(make("span", "editor-pieces", shown.join(", ")));
					box.appendChild(make("span", "editor-size", state.size));
					grid.appendChild(box);
				}

				if (tray && !tray.children.length) tray.appendChild(make("p", "editor-empty", "Nothing hidden."));
			}

			// Pick a widget: its settings show on the left
			function pick(id) {
				picked = id;
				none.hidden = Boolean(id);
				for (const panel of document.querySelectorAll("[data-panel]")) panel.hidden = panel.dataset.panel !== id;
				draw();
			}

			document.addEventListener("click", function (event) {
				const target = event.target.closest(".editor-tile, .editor-chip");
				if (target && !dragged) pick(target.dataset.id);

				const move = event.target.closest("[data-move]");
				if (move && picked) moveBy(picked, Number(move.dataset.move));
			});

			// A change to a setting redraws the window
			for (const control of document.querySelectorAll("[data-panel] [data-key]")) {
				control.addEventListener("change", draw);
			}

			// Move one widget earlier or later in the face's order
			function moveBy(id, step) {
				const at = order.indexOf(id);
				const to = Math.max(0, Math.min(order.length - 1, at + step));
				if (at === to) return;
				order.splice(at, 1);
				order.splice(to, 0, id);
				draw();
			}

			// DRAGGING. A box follows nothing: the box it's over is marked,
			// and on letting go the dragged one goes before it (or after,
			// past its middle). A short press is still a click.
			let dragging = null;
			let dragged = false;
			let start = null;

			grid.addEventListener("pointerdown", function (event) {
				const box = event.target.closest(".editor-tile");
				if (!DATA.canOrder || !box || event.button !== 0) return;
				dragging = box.dataset.id;
				dragged = false;
				start = { x: event.clientX, y: event.clientY };
			});

			function overBox(event) {
				const under = document.elementFromPoint(event.clientX, event.clientY);
				return under ? under.closest(".editor-tile") : null;
			}

			window.addEventListener("pointermove", function (event) {
				if (!dragging) return;
				if (!dragged && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 6) return;
				dragged = true;
				grid.classList.add("dragging");

				for (const box of grid.querySelectorAll(".editor-tile")) {
					box.classList.toggle("lifted", box.dataset.id === dragging);
					box.classList.remove("drop-before", "drop-after");
				}

				const over = overBox(event);
				if (over && over.dataset.id !== dragging) {
					const rect = over.getBoundingClientRect();
					const after = grid.classList.contains("flow-columns")
						? event.clientY > rect.top + rect.height / 2
						: event.clientX > rect.left + rect.width / 2;
					over.classList.add(after ? "drop-after" : "drop-before");
				}
			});

			window.addEventListener("pointerup", function (event) {
				if (!dragging) return;
				const id = dragging;
				dragging = null;
				grid.classList.remove("dragging");

				if (dragged) {
					const over = grid.querySelector(".drop-before, .drop-after");
					if (over) {
						const after = over.classList.contains("drop-after");
						order.splice(order.indexOf(id), 1);
						order.splice(order.indexOf(over.dataset.id) + (after ? 1 : 0), 0, id);
					}
					picked = id;
					pick(id);
				}

				// Let the click that follows a drag pass without picking twice
				setTimeout(function () { dragged = false; }, 0);
			});

			// FULL SCREEN: the window on its own, the whole screen
			const windowBox = document.getElementById("editor-window");
			const full = document.getElementById("editor-full");
			full.addEventListener("click", function () {
				if (document.fullscreenElement) document.exitFullscreen();
				else if (windowBox.requestFullscreen) windowBox.requestFullscreen();
			});
			document.addEventListener("fullscreenchange", function () {
				const on = document.fullscreenElement === windowBox;
				full.textContent = on ? "Leave full screen" : "Full screen";
				full.setAttribute("aria-pressed", on ? "true" : "false");
			});

			// SAVE: every widget's settings and the order, then back to the
			// theme page
			function collect() {
				const widgets = {};
				for (const panel of document.querySelectorAll("[data-panel]")) {
					const values = {};
					for (const input of panel.querySelectorAll("[data-key]")) {
						values[input.dataset.key] = input.dataset.type === "boolean" ? input.checked : input.value;
					}
					widgets[panel.dataset.panel] = values;
				}
				return { order: order, widgets: widgets };
			}

			document.getElementById("save").addEventListener("click", function () {
				omniSave(this, async function () {
					const response = await fetch(DATA.save, {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify(collect())
					});
					if (!response.ok) throw new Error();
				}, { back: DATA.back });
			});

			draw();
		})();
	`;

	return { body, script };
}

module.exports = { editorPage };
