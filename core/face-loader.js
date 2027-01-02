// core/face-loader.js
// Starts a face — one Express server on the face's own port.
// A face's ID *is* its port number. Faces can be started live at runtime,
// no OmniCore restart needed.
//
// Everything about a face is resolved PER REQUEST — its theme, its name,
// and its module instances. That's what lets any of them be edited while
// OmniCore keeps running.

const { attachBackdropRoute } = require("./backdrop");
const { attachIconRoute } = require("./icon");
const { attachUiAssetsRoute } = require("./ui-assets");
const express = require("express");
const fs = require("fs");
const path = require("path");
const paths = require("./paths");
const { loadModule } = require("./module-loader");
const { makeModuleApi } = require("./module-api");
const { applyDefaults } = require("./module-config");
const pieces = require("./pieces");
const { percentFor } = require("./editor-file");
const { resolveLocations } = require("./location-service");
const { ownLabel, suggestedLabel } = require("./instance-label");
const { readSystemTime } = require("./time-service");
const themeLoader = require("./theme-loader");
const faceStore = require("./face-store");
const { curtainHtml } = require("./page-motion");
const renderFallbackPage = require("./fallback-page");
const {
	attachEvents,
	pushToFace,
	closeFace,
	clientBundle
} = require("./face-events");
const { toBlocks, proxyImages } = require("./envelope");
const { CLOCK_SCRIPT } = require("./clock-engine");
const { styleTag, EDITOR_FACE_CSS } = require("./ui-theme");
const { contentTag } = require("./content-tag");
const settingsStore = require("./settings-store");
const notifications = require("./notifications");
const imageProxy = require("./image-proxy");
const { attachFontRoute } = require("./font-service");

// Running faces, keyed by port: { server, face }
const runningFaces = new Map();

// Running drafts of faces still being made (face-drafts.js), keyed by
// port: { server, face }. Kept apart, so nothing that works on faces (a
// refresh, a delete) ever finds one.
const runningDrafts = new Map();

// When each draft's port was last asked anything, by port, so one left
// open in a closed tab can be noticed (face-drafts.js)
const draftAsked = new Map();

function draftAskedAt(port) {
	return draftAsked.get(port) || 0;
}

// Where a widget's data came from ("Environment Canada"), as the module
// said it at the top level of what it returned, next to `title`. Part of
// the Content Contract since v1.19.8: a theme shows it however it likes,
// which is how a service that asks for credit gets it. One plain line of
// text, at most 100 characters; anything else is no source at all.
const SOURCE_KEY = "data-source";
const SOURCE_MAX = 100;

function dataSourceOf(envelope) {
	const raw = envelope && envelope[SOURCE_KEY];

	if (typeof raw !== "string") {
		return null;
	}

	const line = raw.replace(/\s+/g, " ").trim();

	if (!line) {
		return null;
	}

	return line.length > SOURCE_MAX ? line.slice(0, SOURCE_MAX - 3).trimEnd() + "..." : line;
}

// A valid envelope saying something went wrong, so a failing module shows
// as one dead tile rather than breaking the page
function problemEnvelope(label, reason) {
	return {
		title: label,
		content: [
			{ type: "text", emphasis: "primary", value: "—" },
			{ type: "text", emphasis: "secondary", value: reason }
		],
		updated: new Date().toISOString()
	};
}

// An envelope with its content as blocks, as /api sends one
function toBlocksEnvelope(envelope) {
	return { ...envelope, content: toBlocks(envelope) };
}

// What a widget shows when its module doesn't say what its pieces are
const NEEDS_UPDATING = "Needs updating for OmniCore 2.1";

// Said once in the log for each module that doesn't say what its pieces
// are (pieces.js), not on every request
const notSupported = new Set();

function notSupportedOnce(moduleId) {
	if (notSupported.has(moduleId)) return;
	notSupported.add(moduleId);
	console.log(`  Module "${moduleId}" doesn't say what its pieces are (an Info order whose options are pieces), so OmniCore 2.1 doesn't support it. It needs updating.`);
}

// Answer a content request, tagged so a theme can tell a new reading
// apart from the same one arriving again.
//
// BACKWARD COMPATIBILITY IS THE WHOLE DESIGN HERE
//
// A theme that knows nothing about any of this must keep working exactly
// as it did, and every theme written before this existed is such a
// theme. So the rule is: OmniCore never sends a "nothing changed"
// response unless the caller explicitly asked a conditional question by
// sending `If-None-Match`. A theme that doesn't send it always gets the
// full body with a 200, byte for byte what it got before — the ETag is
// just an extra header it's free to ignore.
//
// That matters more than it sounds. windows8 treats any non-OK response
// as a dead tile (`if (!response.ok) throw`), so an uninvited 304 would
// show "unavailable" on a tile whose data was perfectly fine. Making the
// short answer opt-in means that can't happen to a theme that hasn't
// been taught about it.
//
// A theme can use this at two levels:
//   - read the ETag header off a normal response and compare it to the
//     last one it saw, to decide whether to re-render or animate
//   - send it back as If-None-Match to skip downloading the body at all
function sendContent(req, res, payload, tagBlocks) {
	// The tag is built from the blocks BEFORE image proxying, which is a
	// real distinction and not a detail. Proxying rewrites an image URL
	// to a stable path (/api/<instance>/image/0) that stays identical
	// even when the picture behind it changes — so tagging the proxied
	// form would say "nothing changed" every time Bing published a new
	// wallpaper. The original URLs are what actually move.
	const tag = contentTag(payload.title, tagBlocks, payload["data-source"]);

	res.set("ETag", tag);

	// "You may store this, but always ask me before reusing it." Without
	// this a browser is free to invent its own expiry and serve a stale
	// tile without telling anyone.
	res.set("Cache-Control", "no-cache");

	// Only ever when asked
	if (req.headers["if-none-match"] === tag) {
		res.status(304).end();
		return;
	}

	res.json(payload);
}

// A DRAFT (since 2.1.0) is a face Create Dashboard is still making, shown
// on the port it will get, so its theme can draw it in the wizard's
// Arrange step (face-drafts.js). It's served like any face, from an
// object only in memory, with everything that would write or run
// anything left out: no module is called (/api answers that the face
// isn't made yet), no theme can be picked, no notification settings.
// `options.draft` makes one; it resolves to true once it's listening, or
// false when the port couldn't be had.
function startFace(face, options) {
	const draft = Boolean(options && options.draft);

	return new Promise((resolve) => {
		if (runningFaces.has(face.id) || runningDrafts.has(face.id)) {
			console.log(`Face "${face.name}" (${face.id}) already running`);
			resolve(draft ? false : undefined);
			return;
		}

		const app = express();
		// The browser tab's icon (core/icon.js)
		attachIconRoute(app);

		// A draft notes each time it's asked anything (face-drafts.js)
		if (draft) {
			app.use((req, res, next) => {
				draftAsked.set(face.id, Date.now());
				next();
			});
		}
		// The pictures the central theme's elements are drawn from (the
		// timer's moon, the island's wood): core/ui-assets.js
		attachUiAssetsRoute(app);

		// Which appearance profile the browser asking uses (its cookie), so
		// everything this port draws or sends (the page, the picture behind
		// it, the font) is that profile's. Before any other route. See
		// profiles.js.
		app.use(require("./profiles").rememberProfile);

		// While Getting Started has a step to do, only the device doing it
		// gets past this; every other screen is asked to connect (see
		// getting-started.js)
		app.use(require("./getting-started").gate);

		// The network stream for the status drawer and the takeover (see
		// network-status.js)
		require("./network-status").attach(app, "dashboard");

		app.use(express.json());

		// The picture behind OmniCore's own pages, when one is set. See
		// backdrop.js.
		attachBackdropRoute(app);
		// The theme's own pictures (picture-field.js)
		require("./picture-field").attachPictureRoute(app);

		if (!draft) console.log(`Starting face "${face.name}" on port ${face.id}`);

		// OmniCore's push channel — the /events stream browsers listen on
		attachEvents(app, face);

		// Notification settings, reachable by an OmniView and nothing
		// else. They govern an overlay only an OmniView ever draws, so
		// anything else asking is told no rather than shown a read-only
		// copy -- a setting visible somewhere it can't apply is worse
		// than one that isn't there.
		//
		// Same handshake the /events stream uses: OmniView announces
		// itself, an ordinary browser doesn't, and never thinks to.
		app.get("/notifications/settings", (req, res, next) => {
			if (draft) return next();
			if (req.query.client !== "omniview") {
				res.status(404).json({ error: "Not found" });
				return;
			}

			const settings = settingsStore.readSettings();

			res.json({
				enabled: settings.notificationsEnabled,
				storeWhileAsleep: settings.notificationsStoreWhileAsleep,
				storedMax: settings.notificationsStoredMax,
				minimumPriority: settings.notificationsMinimumPriority,
				// So an OmniView never has to hardcode what a priority
				// means -- Core stays the one place that decides
				prioritySeconds: notifications.PRIORITY_SECONDS
			});
		});

		app.post("/notifications/settings", (req, res, next) => {
			if (draft) return next();
			if (req.query.client !== "omniview") {
				res.status(404).json({ error: "Not found" });
				return;
			}

			const body = req.body || {};
			const patch = {};

			if (body.enabled !== undefined) {
				patch.notificationsEnabled = Boolean(body.enabled);
			}

			if (body.storeWhileAsleep !== undefined) {
				patch.notificationsStoreWhileAsleep = Boolean(
					body.storeWhileAsleep
				);
			}

			if (body.storedMax !== undefined) {
				// Clamped rather than rejected: a nonsense ceiling should
				// not be a way to turn holding off by accident
				patch.notificationsStoredMax = Math.min(
					200,
					Math.max(1, Math.round(Number(body.storedMax) || 20))
				);
			}

			if (body.minimumPriority !== undefined) {
				patch.notificationsMinimumPriority =
					notifications.resolvePriority(body.minimumPriority);
			}

			settingsStore.writeSettings(patch);
			res.json({ saved: true });
		});

		// Images are fetched by OmniCore rather than by the display
		imageProxy.attachImageRoute(app);

		// The font picked in OmniCore's settings, so the notification
		// overlay can use it on top of a theme's page too. A font file is
		// fetched from the page's own address, and every face has its own.
		attachFontRoute(app);

		// The face's own identity — themes fetch this to know what to draw.
		// Registered before the theme's files so a theme can never shadow it.
		app.get("/identity", (req, res) => {
			// A theme gets its OWN settings and state, resolved against its
			// defaults — not the raw store, and not other themes'
			const { themeConfigs, instances, orders, ...rest } = face;

			res.json({
				...rest,
				// Never "Face 4001": see faceLabel() in face-store.js
				name: faceStore.faceLabel(face),
				themeConfig: themeLoader.applyDefaults(
					face.theme,
					(themeConfigs || {})[face.theme],
					instances
				),
				// In the order the Advanced Editor saved for this theme
				// (face-store.js instancesInOrder): a theme draws its
				// widgets in the order it's given them
				instances: faceStore.instancesInOrder(face, face.theme).map((instance) => {
					// The module's own settings (`config`) are left out on
					// purpose. They're the module's business, not the theme's:
					// which widget type it's showing, and things no display
					// should be handed at all, like a password. A theme gives
					// a tile room and asks for content; it never needs to know
					// how the module was set up to produce it.
					const {
						themeConfigs: perTheme,
						config,
						...instanceRest
					} = instance;

					return {
						...instanceRest,
						// This theme's settings for this instance: its size,
						// whether it's hidden (both from the theme's
						// editor.json, since 2.1.0), anything else the theme
						// offers per widget, and, when its pieces show time,
						// its clock's face and 12 or 24 hours (editor-file.js
						// clockSettings). Resolved against the theme's own
						// defaults, and only ever this theme's: another
						// theme's choices aren't exposed here.
						themeConfig: themeLoader.widgetConfig(face.theme, { ...instance, themeConfigs: perTheme })
					};
				})
			});
		});

		// What time OmniCore thinks it is — reachable directly, with no
		// module in between, for a theme's own ambient chrome (a
		// taskbar-style corner clock baked into the theme itself, say).
		// Same snapshot `omni.time()` hands a module; a theme just
		// reaches it over HTTP instead of through `omni`, since a theme
		// has no server side to receive that object at all.
		app.get("/time", (req, res) => {
			res.json(readSystemTime());
		});

		// One route for every module instance on this face. OmniCore owns
		// the routing: it finds the instance, hands the module its settings,
		// and returns whatever the module gives back.
		//
		// Only instances belonging to THIS face resolve here, so per-face
		// scoping needs no separate check.
		app.get("/api/:instanceId", async (req, res) => {
			const instance = face.instances.find(
				(candidate) => candidate.id === req.params.instanceId
			);

			// Nothing runs for a face that isn't made yet: a widget of one
			// says so, as a widget whose module failed would, so a theme
			// needs nothing of its own for it
			if (draft && instance) {
				res.json(toBlocksEnvelope(problemEnvelope(ownLabel(instance) || instance.module, "Shows once the face is made")));
				return;
			}

			if (!instance) {
				res.status(404).json({ error: "No such instance on this face" });
				return;
			}

			const label = ownLabel(instance) || instance.module;
			const moduleFn = loadModule(instance.module);

			if (!moduleFn) {
				const problem = problemEnvelope(label, "Module not installed");
				const blocks = toBlocks(problem);
				sendContent(
					req,
					res,
					{ ...problem, content: blocks },
					blocks
				);
				return;
			}

			try {
				const config = applyDefaults(instance.module, instance.config);

				// Turn any location setting into real coordinates before the
				// module sees it. Modules never implement location logic —
				// they just receive it, or receive null if OmniCore has none.
				await resolveLocations(instance.module, config);

				// What the module can show (since 2.1.0): its pieces, said in
				// its Info order with a type each (pieces.js). A module that
				// doesn't say isn't supported by 2.1, and its widget says it
				// needs updating rather than guessing.
				const found = pieces.declared(instance.module, config);

				if (!found) {
					notSupportedOnce(instance.module);
					const problem = problemEnvelope(label, NEEDS_UPDATING);
					const blocks = toBlocks(problem);
					sendContent(req, res, { ...problem, content: blocks }, blocks);
					return;
				}

				// How much of them this widget shows: a percentage, turned
				// into a count the same way for every module (pieces.js).
				// An editable theme (one with an editor.json) never says it:
				// OmniCore knows the widget's size and translates it
				// (editor-file.js), so the theme's own `?percent=` is
				// ignored. A theme that lays itself out says it in its
				// request, 1 to 100; without it, everything.
				const editor = themeLoader.readEditor(face.theme);
				const own = themeLoader.widgetConfig(face.theme, instance);
				const percent = editor
					? percentFor(editor, own)
					: pieces.percentOf(req.query.percent);
				const count = pieces.countFor(percent, found);

				// Everything the module is allowed to use, handed to it
				// rather than reached for. See core/module-api.js. Scoped to
				// this exact instance so its `storage` can only ever reach
				// this instance's own file, never another one's. `pieces`:
				// which of its pieces the count covers, in the user's order.
				const envelope = await moduleFn(
					config,
					count,
					makeModuleApi(face.id, instance.id, { pieces: pieces.wanted(found, count) })
				);

				// Themes only ever see blocks, whichever shape the module
				// chose to return. A clock's text reads the way the widget
				// is set to, 12 or 24 hours, for a theme that shows it.
				const raw = toBlocks(envelope, { hour12: own.clockHours === "12-hour" });

				const blocks = proxyImages(
					raw,
					instance.id,
					imageProxy.remember
				);

				const payload = {
					// The label the user typed wins; then what the module
					// suggests from its settings (see instance-label.js);
					// then whatever title the tile itself returned. That's
					// how two weather tiles get told apart.
					title:
						ownLabel(instance) ||
						(await suggestedLabel(instance)) ||
						envelope.title ||
						instance.module,
					content: blocks,
					updated: envelope.updated || new Date().toISOString()
				};

				// Only there when the module named one: a theme never has
				// to tell an empty source from a missing one
				const source = dataSourceOf(envelope);

				if (source) {
					payload[SOURCE_KEY] = source;
				}

				sendContent(req, res, payload, raw);
			} catch (error) {
				// Catching here means a badly written module costs you one
				// tile, not the whole face
				console.log(
					`  Module "${instance.module}" failed: ${error.message}`
				);
				const problem = problemEnvelope(label, "Module error");
				const blocks = toBlocks(problem);
				sendContent(req, res, { ...problem, content: blocks }, blocks);
			}
		});

		// Called when the user picks a theme from the fallback screen.
		//
		// This is the one write route left on a dashboard face, and it has
		// no login — dashboard ports are meant to be walk-up-usable, with
		// no way to type a password on a kiosk display. So instead of
		// authenticating it, the window it can act in is kept small: it
		// only works while the face has NO valid theme showing. Once a real
		// theme is set, this refuses — a working display can't be quietly
		// switched later just because the route still exists. Changing an
		// already-working face's theme is the admin face's job.
		app.post("/select-theme", (req, res) => {
			if (draft) {
				res.status(404).json({ error: "This face isn't made yet" });
				return;
			}

			const themes = themeLoader.listThemes();

			const alreadyHasTheme =
				face.theme && themes.some((theme) => theme.id === face.theme);

			if (alreadyHasTheme) {
				res.status(403).json({
					error: "This face already has a theme. Change it from the admin face."
				});
				return;
			}

			const requested = themes.some((theme) => theme.id === req.body.theme);

			if (!requested) {
				res.status(400).json({ error: "Not an installed theme" });
				return;
			}

			res.json(updateFace(face.id, { theme: req.body.theme }));
		});

		// Caches one static-file handler per theme, so we aren't rebuilding
		// it on every single request
		const themeHandlers = new Map();

		function themeHandler(themeId) {
			if (!themeHandlers.has(themeId)) {
				const themeDir = path.join(paths.themesDir(), themeId);
				themeHandlers.set(themeId, express.static(themeDir));
			}
			return themeHandlers.get(themeId);
		}

		// Work out which file on disk a request is asking for.
		// A bare "/" means the theme's index.html.
		function resolveThemeFile(themeId, urlPath) {
			const themeDir = path.join(paths.themesDir(), themeId);
			const requested = urlPath === "/" ? "/index.html" : urlPath;

			const filePath = path.join(themeDir, requested);

			// Refuse anything that escapes the theme folder (e.g. "../../")
			if (!filePath.startsWith(themeDir)) {
				return null;
			}

			return filePath;
		}

		// Resolve the theme on EVERY request rather than once at startup.
		// Themes are pure frontend: served as static files, never executed
		// on the server, so a downloaded theme can only render data the
		// face already exposes.
		app.use((req, res, next) => {
			const themes = themeLoader.listThemes();
			const themeIsValid =
				face.theme && themes.some((theme) => theme.id === face.theme);

			if (!themeIsValid) {
				// No usable theme — show OmniCore's built-in fallback screen
				res.send(renderFallbackPage(themes, face));
				return;
			}

			const filePath = resolveThemeFile(face.theme, req.path);

			// HTML pages get OmniCore's client script injected, so a theme
			// physically cannot ship without it — that guarantees an
			// unattended display can always be switched away from.
			// Everything else (CSS, JS, images) is served untouched.
			if (filePath && filePath.endsWith(".html") && fs.existsSync(filePath)) {
				let html = fs.readFileSync(filePath, "utf-8");

				const injected = clientBundle(face);

				// The page fade (page-motion.js), right after <body> so the
				// theme is never seen before its curtain. A theme that does
				// its own entrance says "coreFade": false in its theme.json:
				// then there's no fade in, only the signal that it may start.
				// Its colour follows the font colour (ui-theme.js
				// curtainColour): Beige Cream with black text on the Default
				// background, black otherwise.
				// A theme with things to fetch first says "curtainWaits":
				// true, and the curtain stays down until it calls
				// omniReady() (3 seconds at most).
				const manifest = themeLoader.readManifest(face.theme);
				const curtain = curtainHtml({
					fadeIn: manifest.coreFade,
					waits: manifest.curtainWaits,
					styles: true
				});
				// OmniCore's clock engine (clock-engine.js) goes in with it,
				// before any of the theme's own scripts, so window.omniClock
				// is there whenever the theme first draws a clock
				const opening = html.match(/<body[^>]*>/i);
				html = opening
					? html.replace(opening[0], opening[0] + curtain + CLOCK_SCRIPT)
					: curtain + CLOCK_SCRIPT + html;

				// The small copy of the face on its theme page in Settings
				// (unreleased, after 2.0.2) is opened with ?omnicore-preview.
				// It's marked on <html> before anything runs, so the theme
				// can draw a simpler version of itself there: the look,
				// without the data no one can read at that size.
				if ("omnicore-preview" in req.query) {
					const root = html.match(/<html[^>]*>/i);
					if (root) html = html.replace(root[0], root[0].replace(/>$/, " data-omnicore-preview>"));
				}

				// The Advanced Editor (since 2.1.0) opens the face with
				// ?omnicore-edit, marked the same way: the theme draws itself
				// from what the editor sends it (window.omniEdit, in
				// OmniCore's client script, face-events.js), not from /api
				if ("omnicore-edit" in req.query) {
					const root = html.match(/<html[^>]*>/i);
					if (root) html = html.replace(root[0], root[0].replace(/>$/, " data-omnicore-edit>"));

					// A widget the theme marked (data-omni-widget) looks like
					// something to click: the editor's business, not the
					// theme's (ui-theme.js EDITOR_FACE_CSS)
					html = html.includes("</head>")
						? html.replace("</head>", styleTag(EDITOR_FACE_CSS) + "</head>")
						: styleTag(EDITOR_FACE_CSS) + html;
				}

				if (html.includes("</body>")) {
					html = html.replace("</body>", injected + "\n</body>");
				} else {
					// Malformed theme HTML with no </body> — append anyway
					html = html + injected;
				}

				res.setHeader("Content-Type", "text/html");
				res.send(html);
				return;
			}

			// Not an HTML page — hand it to the normal static file handler
			themeHandler(face.theme)(req, res, next);
		});

		// Only resolve once the server is genuinely accepting connections
		const server = app.listen(face.id, () => {
			(draft ? runningDrafts : runningFaces).set(face.id, { server, face });
			resolve(draft ? true : undefined);
		});

		// A draft's port can be taken (something else on the machine):
		// then there's no draft, rather than OmniCore stopping
		if (draft) {
			server.on("error", () => resolve(false));
		}
	});
}

// A draft (see startFace): start one, stop one. Stopping ends its
// connections without sending its screen anywhere.
function startDraft(face) {
	return startFace(face, { draft: true });
}

function stopDraft(port) {
	const running = runningDrafts.get(port);

	closeFace(port, true);

	if (!running) {
		return Promise.resolve(false);
	}

	runningDrafts.delete(port);
	draftAsked.delete(port);

	return new Promise((resolve) => {
		running.server.close(() => resolve(true));
		if (typeof running.server.closeAllConnections === "function") {
			running.server.closeAllConnections();
		}
	});
}

// A draft changed: its one screen reloads to show it
function refreshDraft(port) {
	if (runningDrafts.has(port)) pushToFace(port, "face-changed", {});
}

// Keep a running face in step with what's just been saved, and tell any
// display showing it to pick up the change.
function refresh(id) {
	const updated = faceStore.findFace(id);

	if (!updated) {
		return null;
	}

	const running = runningFaces.get(id);

	if (running) {
		// Mutate the object the face's routes already hold a reference to,
		// rather than replacing it
		Object.assign(running.face, updated);
	}

	pushToFace(id, "face-changed", updated);
	return updated;
}

// Stop a face's server for good: the face has been deleted. Every screen
// showing it is sent to the welcome face first (see face-events.js), then
// the port stops answering. Resolves once it has.
function stopFace(id) {
	const running = runningFaces.get(id);

	closeFace(id);

	if (!running) {
		return Promise.resolve(false);
	}

	runningFaces.delete(id);

	return new Promise((resolve) => {
		running.server.close(() => resolve(true));

		// A browser's keep-alive connection, idle between two requests,
		// would hold the port open until it timed out
		if (typeof running.server.closeAllConnections === "function") {
			running.server.closeAllConnections();
		}
	});
}

// Change a face's own attributes and have it take effect right away
function updateFace(id, changes) {
	if (!faceStore.updateFace(id, changes)) {
		return null;
	}

	return refresh(id);
}

module.exports = { startFace, stopFace, updateFace, refresh, startDraft, stopDraft, refreshDraft, draftAskedAt, dataSourceOf, problemEnvelope, NEEDS_UPDATING };