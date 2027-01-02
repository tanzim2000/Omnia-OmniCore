// core/face-events.js
// Server-Sent Events (SSE) — lets OmniCore push messages TO a browser
// showing a face. Normally a browser has to ask and the server answers;
// SSE keeps a connection open so the server can speak first.
// One-way (server → browser), built into Node and browsers, and the
// browser auto-reconnects if the connection drops — which matters for an
// unattended kiosk on flaky wifi.

const { portLinkScript, WELCOME_PORT } = require("./face-links");
const { styleTag, EDITOR_MARKS_CSS } = require("./ui-theme");

// Open connections, keyed by face id (port). Each entry is the response
// stream plus what the client said it was when it connected.
const connections = new Map();

// OmniCore's own client script, injected into every theme page by
// face-loader.js. Themes never implement this themselves — that way a
// theme can't make itself un-switchable by forgetting to handle it.
//
// "face-changed" means anything about this face was edited — its theme,
// its name, its modules. The page just reloads and picks up whatever
// changed, so displays nobody is standing in front of stay current.
//
// "face-deleted" means the face is gone (since v1.19.8). There's nothing
// left to reload onto, so the screen goes to the welcome face, which
// lists the faces still there.
//
// "omnicore-reset" means OmniCore is being erased (a factory reset,
// factory-reset.js) and is about to stop, coming back as new without this
// face. This stream closes, so it doesn't reload the face once OmniCore
// answers again: the page is torn down and sent to the setup by the
// network status client (network-status.js), as every page is.
const CLIENT_SCRIPT = `<script>
	(function () {
		// Is this a real OmniView, or just a browser tab pointed at the
		// face? OmniView is a specialised browser and announces itself by
		// defining window.OmniView before the page's own scripts run.
		//
		// Nothing treats the two differently yet -- every display gets the
		// same notifications. It's recorded now so that OmniView, once it
		// exists, can be given a kind of notification of its own.
		const isOmniView = Boolean(window.OmniView);

		// The small copy of the face on its theme page in Settings
		// (unreleased, after 2.0.2) opens it with ?omnicore-preview. It
		// isn't a screen: it isn't counted as one, and gets no
		// notifications, but it reloads with the face like any screen.
		const isPreview = /[?&]omnicore-preview([=&]|$)/.test(location.search);

		// The Advanced Editor in Settings (since 2.1.0) opens it with
		// ?omnicore-edit. Not a screen either.
		const isEdit = /[?&]omnicore-edit([=&]|$)/.test(location.search);

		const events = new EventSource(
			isPreview || isEdit ? "/events?client=preview" : isOmniView ? "/events?client=omniview" : "/events"
		);

		// A message from the page holding this one, on the same machine:
		// the same host on another port, or, in a Codespace, where every
		// port has a host of its own (name-3000.app.github.dev), the same
		// Codespace
		const sameMachine = function (event) {
			let from = null;
			try { from = new URL(event.origin); } catch (error) { return false; }
			if (event.source !== window.parent) return false;
			if (from.hostname === location.hostname) return true;
			const codespace = /^(.*)-\\d+(\\.app\\.github\\.dev)$/;
			const theirs = from.hostname.match(codespace);
			const ours = location.hostname.match(codespace);
			return Boolean(theirs && ours && theirs[1] === ours[1] && theirs[2] === ours[2]);
		};

		// THE ADVANCED EDITOR'S LINE TO THE THEME (since 2.1.0). The editor
		// page hands over a MessagePort once the page has loaded, and
		// everything between them goes through it. The theme never sees
		// the port: it gets window.omniEdit.
		//
		//   omniEdit.on("draw", function (message) { ... })
		//       draw yourself like this: { widgets, order }. Each
		//       widget is shaped like /identity's (id, module, label,
		//       themeConfig) with what /api would answer for it (title,
		//       content), made of placeholders. The last one is handed to
		//       a handler set late.
		//   omniEdit.on("try", function (message) { return { ok, places }; })
		//       would you take this order? { widgets, order }, the same
		//       shape; answer straight away or with a promise. Only asked
		//       when editor.json says the theme answers "try".
		//   omniEdit.on("play" | "pause" | "show", function (message) { ... })
		//       move as on the wall, stop, bring { id } into view
		//   omniEdit.motion({ canPlay, playing })
		//       tell the editor whether there's motion to play, and if
		//       it's playing
		//
		// A click on anything the theme marked data-omni-widget="<id>"
		// picks that widget in the editor; this script does that itself.
		//
		// Which widget is picked is the editor's business, not the theme's,
		// so the theme is never told. This script marks it instead, on top
		// of the finished face (the marks, below).
		if (isEdit) {
			const handlers = {};
			let port = null;
			let lastDraw = null;
			let lastMotion = null;

			const answer = function (ask, reply) {
				if (!port) return;
				port.postMessage({
					type: "tried",
					ask: ask,
					ok: !(reply && reply.ok === false),
					places: reply && reply.places && typeof reply.places === "object" ? reply.places : null
				});
			};

			const fromEditor = function (event) {
				const message = event.data || {};

				if (message.type === "draw") {
					lastDraw = message;
					if (handlers.draw) handlers.draw(message);
				} else if (message.type === "try") {
					// No answer (or a broken one) takes the order: the
					// editor never waits on a theme
					try {
						Promise.resolve(handlers.try ? handlers.try(message) : null).then(
							function (reply) { answer(message.ask, reply); },
							function () { answer(message.ask, null); }
						);
					} catch (error) {
						answer(message.ask, null);
					}
				} else if (message.type === "mark") {
					// For the marks, not the theme
					marked = message.id || null;
					runMarks();
				} else if (handlers[message.type]) {
					handlers[message.type](message);
				}
			};

			// THE EDITOR'S MARKS (since 2.1.0). Like a pen on a finished
			// page: the theme draws the face as it would on the wall, and
			// this draws the editor's marks over it, round every copy of the
			// picked widget, and a fainter one round the widget under the
			// pointer. It finds them by what the theme marked
			// data-omni-widget and measures them itself (where, how big,
			// how round their corners), every frame while a mark is showing,
			// since only this page knows where a widget is as the theme
			// moves it. The marks are in the browser's top layer, above
			// anything the page draws, in a box of their own (a closed
			// shadow root) that no theme style reaches; their look is the
			// central theme's (ui-theme.js EDITOR_MARKS_CSS). Clicks go
			// through them to the face.
			let marked = null;
			let hovered = null;
			let markLayer = null;
			const marks = [];
			let marking = false;
			const MARK_LOOK = ${JSON.stringify(styleTag(EDITOR_MARKS_CSS))};

			const layerForMarks = function () {
				if (markLayer) return markLayer;
				const host = document.createElement("omnicore-marks");
				host.setAttribute("popover", "manual");
				host.setAttribute("aria-hidden", "true");
				markLayer = host.attachShadow({ mode: "closed" });
				markLayer.innerHTML = MARK_LOOK;
				(document.body || document.documentElement).appendChild(host);
				// In the top layer where the browser has one; otherwise on
				// top as far as the page's own stacking goes
				if (typeof host.showPopover === "function") {
					try { host.showPopover(); } catch (error) { /* already shown */ }
				}
				return markLayer;
			};

			// Every element marked for a widget, where it is now, when it's
			// on screen at all
			const boxesOf = function (id, kind, into) {
				if (!id) return;
				const selector = '[data-omni-widget="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]';
				for (const element of document.querySelectorAll(selector)) {
					const box = element.getBoundingClientRect();
					if (box.width < 1 || box.height < 1) continue;
					if (box.right < 0 || box.bottom < 0 || box.left > innerWidth || box.top > innerHeight) continue;
					into.push({ box: box, corner: parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0, kind: kind });
				}
			};

			const placeMarks = function () {
				const wanted = [];
				boxesOf(marked, "picked", wanted);
				if (hovered !== marked) boxesOf(hovered, "hover", wanted);
				if (!wanted.length && !markLayer) return;

				const layer = layerForMarks();
				while (marks.length < wanted.length) {
					const mark = document.createElement("div");
					mark.className = "omni-mark";
					layer.appendChild(mark);
					marks.push(mark);
				}

				marks.forEach(function (mark, index) {
					const want = wanted[index];
					mark.hidden = !want;
					if (!want) return;
					mark.classList.toggle("is-hover", want.kind === "hover");
					mark.style.setProperty("--x", want.box.left + "px");
					mark.style.setProperty("--y", want.box.top + "px");
					mark.style.setProperty("--w", want.box.width + "px");
					mark.style.setProperty("--h", want.box.height + "px");
					mark.style.setProperty("--r", want.corner + "px");
				});
			};

			// Follow the marked widgets every frame while a mark is showing,
			// and stop when none is
			const runMarks = function () {
				if (marking) return;
				marking = true;
				const frame = function () {
					placeMarks();
					if (marked || hovered) {
						requestAnimationFrame(frame);
					} else {
						marking = false;
					}
				};
				requestAnimationFrame(frame);
			};

			// The widget under the pointer
			const widgetAt = function (event) {
				const path = event.composedPath ? event.composedPath() : [event.target];
				for (const element of path) {
					if (element && element.getAttribute && element.hasAttribute("data-omni-widget")) {
						return element.getAttribute("data-omni-widget");
					}
				}
				return null;
			};

			document.addEventListener("pointermove", function (event) {
				if (!port) return;
				const id = widgetAt(event);
				if (id === hovered) return;
				hovered = id;
				runMarks();
			}, true);

			document.addEventListener("pointerout", function (event) {
				if (event.relatedTarget || !hovered) return;
				hovered = null;
				runMarks();
			}, true);

			window.omniEdit = {
				on: function (type, handler) {
					if (typeof handler !== "function") return;
					handlers[type] = handler;
					if (type === "draw" && lastDraw) handler(lastDraw);
				},
				motion: function (state) {
					lastMotion = { type: "motion", canPlay: Boolean(state && state.canPlay), playing: Boolean(state && state.playing) };
					if (port) port.postMessage(lastMotion);
				}
			};

			window.addEventListener("message", function (event) {
				if (!sameMachine(event)) return;
				if (!event.data || event.data.type !== "omnicore:edit" || !event.ports || !event.ports[0]) return;

				if (port) port.close();
				port = event.ports[0];
				port.onmessage = fromEditor;
				if (lastMotion) port.postMessage(lastMotion);
			});

			document.addEventListener("click", function (event) {
				if (!port) return;
				const id = widgetAt(event);
				if (id) port.postMessage({ type: "picked", id: id });
			}, true);
		}

		// The copy is shown the theme page's settings as they change,
		// before they're saved (unreleased, after 2.0.2). Only from the
		// page holding it, on the same machine: the Settings page posts
		// them, already tidied by OmniCore, and they're passed on to the
		// theme as an "omnicore:preview-settings" event, its detail
		// { themeConfig } in the same shape as /identity's. The latest is
		// kept in window.omniPreviewSettings for a theme that starts late.
		if (isPreview) {
			window.addEventListener("message", function (event) {
				if (!sameMachine(event)) return;

				const data = event.data;
				if (!data || data.type !== "omnicore:preview-settings") return;
				if (!data.themeConfig || typeof data.themeConfig !== "object") return;

				window.omniPreviewSettings = data.themeConfig;
				window.dispatchEvent(new CustomEvent("omnicore:preview-settings", {
					detail: { themeConfig: data.themeConfig }
				}));
			});
		}
		let everConnected = false;

		events.addEventListener("face-changed", function () {
			location.reload();
		});

		${portLinkScript}

		events.addEventListener("face-deleted", function () {
			events.close();
			(window.omniGo || function (a) { location.href = a; })(faceUrl(${WELCOME_PORT}) + "/");
		});

		events.addEventListener("omnicore-reset", function () {
			events.close();
		});

		// A notification for this face. The overlay that draws it is
		// Core's own -- see notifications.js -- so no theme implements,
		// styles, or can accidentally swallow it.
		events.addEventListener("notification", function (event) {
			if (typeof window.omniNotify !== "function") {
				return;
			}

			try {
				window.omniNotify(JSON.parse(event.data));
			} catch (error) {
				// A malformed message is not worth taking the page down for
			}
		});

		// EventSource reconnects on its own after a dropout, but a page that
		// has been disconnected has no idea what it missed while it was
		// away. Reloading on RE-connection is what lets an unattended
		// display recover by itself after OmniCore restarts, rather than
		// sitting there showing something stale until somebody notices.
		events.addEventListener("open", function () {
			if (everConnected) {
				location.reload();
				return;
			}

			everConnected = true;
		});
	})();
</script>`;

// Attach the /events endpoint to a face's app
function attachEvents(app, face) {
	app.get("/events", (req, res) => {
		// These headers tell the browser this is a stream that stays open,
		// not a normal request that ends
		res.setHeader("Content-Type", "text/event-stream");
		res.setHeader("Cache-Control", "no-cache");
		res.setHeader("Connection", "keep-alive");
		res.flushHeaders();

		if (!connections.has(face.id)) {
			connections.set(face.id, new Set());
		}

		// A display says what it is when it connects. OmniView sends
		// `?client=omniview`; an ordinary browser tab sends nothing,
		// because nothing tells it to. Kept for when OmniView gets
		// notifications of its own; today every display is treated alike.
		//
		// The preview of the face on its theme page in Settings says
		// `?client=preview`. It isn't a screen: it isn't counted, and
		// notifications don't go to it (see pushToFace).
		const listener = {
			res: res,
			isOmniView: req.query.client === "omniview",
			isPreview: req.query.client === "preview"
		};

		connections.get(face.id).add(listener);

		// A display arriving is the moment "nobody was watching" stops
		// being true, so anything held for this face goes out now. A
		// preview isn't anyone watching.
		// Required lazily to avoid a circular import.
		if (!listener.isPreview) {
			setImmediate(() => require("./notifications").releaseHeld(face.id));
		}

		// Clean up when the browser closes the tab or navigates away
		// (The face's list is gone already when the face was deleted: see
		// closeFace)
		req.on("close", () => {
			const listeners = connections.get(face.id);
			if (listeners) listeners.delete(listener);
		});
	});
}

// The face is being deleted: tell every screen showing it, so each goes
// to the welcome face, then end their connections. Without ending them,
// the face's server couldn't close: an open stream keeps it alive.
//
// `quietly` ends them without a word: a draft of a face (face-drafts.js)
// closing, whose only screen is Create Dashboard's own frame.
function closeFace(faceId, quietly) {
	const listeners = connections.get(faceId);

	if (!listeners) {
		return 0;
	}

	const count = listeners.size;

	for (const listener of listeners) {
		if (!quietly) listener.res.write("event: face-deleted\ndata: {}\n\n");
		listener.res.end();
	}

	connections.delete(faceId);
	return count;
}

// Push a message to every browser currently showing this face.
//
// `options.omniViewOnly` limits it to displays that identified as an
// OmniView. Nothing uses it right now (notifications go to every
// display); it's there for OmniView's own kind of notification, later.
function pushToFace(faceId, eventName, data, options) {
	const listeners = connections.get(faceId);

	if (!listeners) {
		return 0;
	}

	const omniViewOnly = Boolean(options && options.omniViewOnly);

	// SSE wire format: an event name line, a data line, then a blank line
	const payload =
		`event: ${eventName}\n` +
		`data: ${JSON.stringify(data || {})}\n\n`;

	let sent = 0;

	for (const listener of listeners) {
		if (omniViewOnly && !listener.isOmniView) {
			continue;
		}

		// A preview in Settings isn't a screen: a notification is for the
		// people in front of real ones
		if (listener.isPreview && eventName === "notification") {
			continue;
		}

		listener.res.write(payload);
		sent += 1;
	}

	return sent;
}

// How many displays are showing this face right now: every OmniView and
// every browser tab that has the face open. Each one holds an /events
// connection open for as long as it's showing the face, so counting those
// connections is counting the screens -- nothing has to report in
// separately. A screen that's switched off or has lost its network drops
// out of the count once its connection closes.
// The preview on the face's theme page in Settings isn't one.
function displayCount(faceId) {
	const listeners = connections.get(faceId);
	let count = 0;

	for (const listener of listeners || []) {
		if (!listener.isPreview) count += 1;
	}

	return count;
}

// Everything Core injects into a page, in one block: the reload
// listener, the notification listener, the overlay that draws one, and the
// network's status drawer and takeover.
//
// Bundled together on purpose. Anything that already injects
// CLIENT_SCRIPT gets notifications without having to know they exist,
// which is the same reason themes never implement the reload behaviour
// themselves.
function clientBundle(face) {
	// Required here rather than at the top of the file: notifications.js
	// requires this module, so importing it up there would be circular.
	const notifications = require("./notifications");

	return (
		`${require("./ui-theme").styleTag(notifications.overlayStyles(face && face.notificationMode))}\n` +
		`<script>${notifications.OVERLAY_SCRIPT}</script>\n` +
		CLIENT_SCRIPT +
		// The status drawer and the takeover (since 2.0.0): a theme's page
		// gets them the way it gets everything else here
		require("./network-status").CLIENT_HTML
	);
}

module.exports = { attachEvents, pushToFace, closeFace, displayCount, CLIENT_SCRIPT, clientBundle };