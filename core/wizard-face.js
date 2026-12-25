// core/wizard-face.js
// The wizards, on port 3999. Each has an address of its own:
//
//   /getting-started    Getting Started, the first-time wizard
//   /create-dashboard   Create Dashboard, the face wizard below
//
// The port on its own (3999/) isn't an address: anything in OmniCore that
// sends someone there is a bug, and the page says so.
//
// The rest of this comment is about Create Dashboard.
//
// This used to live on 4000 alongside the face picker. It was split out
// so that 4000 could become a pure picker with no ability to create or
// change anything, which makes it safe to leave open on a wall display
// or point OmniView at. Anything that builds a face now lives here,
// reached from the admin face's own settings.
//
// The wizard holds everything in the browser and only commits at
// "Finish". Nothing is written along the way, so Cancel leaves no
// half-configured modules behind on a face that might be live on a
// display.
//
// This is the SETUP path. Changing one setting later is done in the
// admin face, which edits directly -- a wizard is good at setting
// things up and bad at changing one thing afterwards.
//
// STYLING: like every page in OmniCore, it's drawn from the central
// theme (core/ui-theme.js, body.wizard-page) and has no looks of its own;
// test/central-theme.test.js checks that.
//
// Each step is drawn afresh (draw()), so draw() keeps every list where it
// was scrolled to while the step stays the same kind, and on a module's
// settings scrolls On this face to the one being set up.

const { attachBackdropRoute } = require("./backdrop");
const { ICON_LINK, attachIconRoute } = require("./icon");
const { attachUiAssetsRoute } = require("./ui-assets");
const { pageStart } = require("./page-motion");
const { attachFontRoute } = require("./font-service");
const express = require("express");
const faceStore = require("./face-store");
const { startFace } = require("./face-loader");
const { startInputFace } = require("./input-face-loader");
const background = require("./background");
const themeLoader = require("./theme-loader");
const { listModules } = require("./module-loader");
const { cleanConfig } = require("./module-config");
const { searchPlaces } = require("./place-search");
const { formModules, formThemes, scriptJson, WIDGET_FORM_SCRIPT } = require("./widget-form");
const { readSettings } = require("./settings-store");
const { portLinkScript, escapeHtml, WIZARD_PORT } = require("./face-links");
const { uiStyles, styleTag, DIALOG_SCRIPT, CONTROLS_SCRIPT } = require("./ui-theme");
const { ASK_FIRST_SCRIPT } = require("./ask-first");

// Only what's specific to the wizard. Everything else — glass buttons,
// segments, inputs, the colour variables, the dock, the lists — comes from
// the shared Default UI in ui-theme.js, which this is layered on top of.
//
// This file used to carry its own complete stylesheet, a copy made back
// when the wizard was split off port 4000. That was always meant to be
// temporary: the comment at the top of this file called rebuilding it
// on the shared components "its own task". This is that task. The
// duplicate was also actively causing bugs — a stale .glass copy in
// admin-face.js, the same kind of leftover, silently overrode the real
// one and forced every button to full width.


function page(title, body, script) {
	return `<!DOCTYPE html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title>${escapeHtml(title)}</title>
	${ICON_LINK}
	${styleTag(uiStyles())}
</head>
<body class="wizard-page">
${pageStart()}
	${body}
	<script>${DIALOG_SCRIPT}${CONTROLS_SCRIPT}${ASK_FIRST_SCRIPT}${script || ""}</script>
</body>
</html>`;
}

function startWizardFace() {
	const app = express();
	// The browser tab's icon (core/icon.js)
	attachIconRoute(app);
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
	require("./network-status").attach(app, "other");

	app.use(express.json());

	// The picture behind OmniCore's own pages, when one is set. See
	// backdrop.js.
	attachBackdropRoute(app);

	// The chosen UI font. The wizard's stylesheet asks this port for it
	// like every other page does, but until v2 the route was never
	// mounted here, so the wizard fell back to the system font.
	attachFontRoute(app);

	// Makes a face from what a wizard gathered and starts it: Create
	// Dashboard's POST /faces, and Getting Started's First dashboard step
	// (getting-started-page.js). Resolves to the face, or { error }.
	async function createDashboard(given) {
		const { name, title, theme, instances, themeConfig } = given || {};

		// A face cannot exist without a theme
		if (!theme) {
			return { error: "A theme is required" };
		}

		const installed = listModules();

		const wanted = (instances || []).filter((instance) =>
			// Ignore anything referring to a module that isn't installed
			installed.includes(instance.module)
		);

		const face = faceStore.createFace(
			name,
			title,
			theme,
			wanted.map((instance) => ({
				...instance,
				// Only what the module declared, converted to its real types
				// -- the same cleaning the admin face's Save does. Form
				// values arrive as strings, so without this a number setting
				// made here was stored as text. It's also what keeps a
				// widget type the module doesn't offer from being saved.
				config: cleanConfig(instance.module, instance.config),
				// The theme's settings for this instance, under the theme's
				// own key — separate from the module's own config
				themeConfigs: {
					[theme]: themeLoader.cleanInstanceConfig(
						theme,
						instance.themeConfig
					)
				}
			}))
		);

		// Theme settings, if the theme declared any and the wizard collected
		// them. Stored against the theme so switching back keeps them.
		if (themeConfig) {
			const clean = themeLoader.cleanConfig(theme, themeConfig);

			// During the wizard an instance doesn't have an ID yet — it only
			// gets one when the face is written. So a setting that names an
			// instance refers to it by position, and we translate that into
			// the real ID now that they exist.
			for (const field of themeLoader.readSchema(theme)) {
				if (field.type !== "instance") continue;

				const match = /^wizard-instance-(\d+)$/.exec(clean[field.key] || "");
				const instance = match && face.instances[Number(match[1])];

				clean[field.key] = instance ? instance.id : "";
			}

			faceStore.updateThemeConfig(face.id, theme, clean);
			face.themeConfigs = { [theme]: clean };
		}

		// Wait until the face's server is genuinely accepting connections
		// before responding, so the browser never redirects too early
		await startFace(face);

		// The wizard can bundle instances straight in at creation — if
		// any of them takes input, the face's Inport comes up with it,
		// same as one added later through the admin face.
		await startInputFace(face);

		// Same for anything on it that runs in the background. Not waited
		// on -- see the same call in admin-face.js.
		background.syncFace(face);

		return face;
	}

	app.post("/faces", async (req, res) => {
		const face = await createDashboard(req.body);
		if (face.error) {
			res.status(400).json(face);
			return;
		}
		res.json(face);
	});

	// City lookup for the location fields. Goes through OmniCore rather
	// than letting the browser call out directly, so the only thing talking
	// to the outside world is the server.
	//
	// Which service is asked is OmniCore's Place search setting (see
	// place-search.js), the same as on the admin pages.
	app.get("/geocode", async (req, res) => {
		res.json(await searchPlaces(req.query.q || "", readSettings()));
	});

	// Getting Started: its page and routes (getting-started-page.js)
	require("./getting-started-page").attach(app, { createDashboard });

	// 3999/ on its own isn't an address (since 2.0.0, when 3999 got two
	// wizards). Whatever sent someone here is a bug, so the page says so
	// and offers the way on, rather than guessing which wizard was meant.
	app.get("/", (req, res) => {
		res.status(404).send(
			page(
				"Nothing here",
				`<div class="bento narrow">
					<div class="segment">
						<h1>There's nothing at this address</h1>
						<p class="lede">The wizards each have their own address. If OmniCore brought you here, that's a bug: please report it.</p>
						<div class="segment-actions">
							<button class="glass glass-block" onclick="omniGo(faceUrl(4000))">Go to the dashboards</button>
						</div>
					</div>
				</div>`,
				portLinkScript
			)
		);
	});

	// Where Create Dashboard was until 2.0.0: kept, so an old bookmark
	// still arrives
	app.get("/faces/new", (req, res) => {
		res.redirect("/create-dashboard");
	});

	// Create Dashboard
	app.get("/create-dashboard", (req, res) => {
		// Everything the wizard needs, handed over up front so it can run
		// entirely in the browser without saving anything as it goes: the
		// modules and themes with their settings (widget-form.js, shared
		// with Getting Started's first dashboard)
		const modules = formModules();

		// The port this face WOULD get. Accurate unless two faces are being
		// created at the same moment.
		const nextPort = faceStore.nextDashboardPort();

		res.send(
			renderWizard({
				modules: modules,
				// Themes carry their settings schema so the wizard can offer
				// a configuration step without another round trip
				themes: formThemes(),
				// What that face would be called and numbered, as people
				// see it ("Face 001" and "001"), never as its port
				nextName: faceStore.defaultFaceName(nextPort),
				nextNumber: faceStore.faceNumber(nextPort)
			})
		);
	});

	app.listen(WIZARD_PORT, () => {
		console.log(`Setup wizard listening on port ${WIZARD_PORT}`);
	});
}

function renderWizard(data) {
	// The step's heading in a box of its own, as wide as the boxes under
	// it (since 2.0.0: it stood on the page without one). The line under
	// the boxes ("Pick a theme to continue.") keeps its room while it's
	// empty, so nothing moves when it's said.
	const body = `
		<div class="segment wizard-head" id="header"></div>
		<div class="wizard-content" id="content"></div>
		<p class="status keeps-room" id="status"></p>

		<!-- Back is rendered but hidden on the first step rather than
		     shown disabled: a dead segment taking up room in a capsule
		     that never resizes would leave a visible gap where a button
		     should be. Hidden, the remaining two simply spread to fill
		     the same shape. -->
		<div class="dock">
			<button id="cancel">Cancel</button>
			<button id="back">Back</button>
			<button id="next">Next</button>
		</div>`;

	const script = `
		${portLinkScript}

		const MODULES = ${scriptJson(data.modules)};
		const THEMES = ${scriptJson(data.themes)};
		const NEXT_NAME = ${JSON.stringify(data.nextName)};
		const NEXT_NUMBER = ${JSON.stringify(data.nextNumber)};

		// Everything the wizard is building, held here and only sent to the
		// server at Finish. Cancel simply throws this away.
		const face = { name: "", title: "", theme: null, instances: [], themeConfig: {} };

		function selectedTheme() {
			return THEMES.find(function (t) { return t.id === face.theme; });
		}

		// The theme step only exists if the theme actually has settings
		function hasThemeStep() {
			const theme = selectedTheme();
			return Boolean(theme && theme.schema && theme.schema.length);
		}

		function themeStep() {
			return 2 + face.instances.length;
		}

		// step 0        name and theme
		// step 1        pick modules
		// step 2..n+1   one settings page per picked module
		// step n+2      review
		let step = 0;

		// step 0            name, title, theme
		// step 1            pick modules
		// step 2..n+1       one settings page per picked module
		// step n+2          theme settings, if the theme has any
		// last              review
		function lastStep() {
			return face.instances.length + 2 + (hasThemeStep() ? 1 : 0);
		}

		function moduleById(id) {
			return MODULES.find(function (m) { return m.id === id; });
		}

		function escapeHtml(text) {
			return String(text).replace(/[&<>"]/g, function (c) {
				return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
			});
		}

		// A widget's settings and the theme's, as a form: the same code as
		// Getting Started's first dashboard (core/widget-form.js), which
		// brings the widget types, Info order and the city search with it
		${WIDGET_FORM_SCRIPT}

		const form = widgetForm({
			modules: MODULES,
			theme: selectedTheme,
			instances: function () { return face.instances; }
		});

		function moduleLine(instance) {
			return form.moduleLine(instance);
		}

		function shownLabel(instance) {
			return form.shownLabel(instance);
		}

		// Picking a widget type on a settings step: remember it straight
		// away and update the instance's line in the list opposite, which
		// would otherwise keep naming the old type until the next step.
		// Runs after pickerScript's own listener has stored the new id.
		document.addEventListener("click", function (event) {
			const choice = event.target.closest("[data-widget-choice]");
			if (!choice || step < 2 || step >= themeStep()) return;

			const instance = face.instances[step - 2];
			if (!instance) return;

			instance.config.widgetType = choice.dataset.widgetChoice;

			const line = document.querySelector(".picked.current small");
			if (line) line.textContent = moduleLine(instance);
		});

		// ---- reading the current step's inputs back into "face" ----

		function captureStep() {
			if (step === 0) {
				const nameField = document.getElementById("name");
				if (nameField) face.name = nameField.value.trim();

				const titleField = document.getElementById("title");
				if (titleField) face.title = titleField.value.trim();

				const chosen = document.querySelector('input[name="theme"]:checked');
				face.theme = chosen ? chosen.value : face.theme;
				return;
			}

			// The theme settings step
			if (hasThemeStep() && step === themeStep()) {
				form.captureTheme(document.getElementById("content"), face.themeConfig);
				return;
			}

			if (step >= 2 && step < themeStep()) {
				const instance = face.instances[step - 2];
				if (instance) form.capture(document.getElementById("content"), instance);
			}
		}

		// ---- the steps ----

		function renderNameStep() {
			const themes = THEMES.map(function (theme) {
				return '<label class="option">' +
					'<input type="radio" name="theme" value="' + escapeHtml(theme.id) + '"' +
					(face.theme === theme.id ? " checked" : "") + ">" +
					"<span>" + escapeHtml(theme.name) + "</span>" +
				"</label>";
			}).join("");

			// Two segments rather than one: naming and theme-picking are
			// separate jobs, and splitting them gives the theme list its
			// own room to scroll instead of pushing the name fields
			// around. Uses the same split as the picker steps, so it
			// divides by orientation for free.
			return '<div class="wizard-split">' +
				'<div class="segment">' +
					'<div class="segment-scroll">' +
						'<div class="field">' +
							'<label for="name">Name</label>' +
							'<input type="text" id="name" value="' + escapeHtml(face.name) +
								'" placeholder="' + NEXT_NAME + '">' +
							'<div class="help">How you recognise this face in settings. ' +
								'Leave it blank and it will be called ' + NEXT_NAME +
								".</div>" +
						"</div>" +
						'<div class="field">' +
							'<label for="title">Title</label>' +
							'<input type="text" id="title" value="' + escapeHtml(face.title) +
								'" placeholder="Optional">' +
							'<div class="help">Shown on the dashboard itself, if the ' +
								"theme displays one. Leave it blank for no heading.</div>" +
						"</div>" +
					"</div>" +
				"</div>" +
				'<div class="segment">' +
					'<div class="segment-head">' +
						"<h2>Theme</h2>" +
						'<button class="mini" onclick="toMarketplace()">Download themes</button>' +
					"</div>" +
					// OmniCore ships bare, so an install with no themes yet
					// is the normal first run — not a fault. The button
					// above is the way out of that, rather than a dead end.
					'<div class="list-fill">' +
						(themes || '<div class="empty">' +
							"No themes installed yet. Download one to get started." +
						"</div>") +
					"</div>" +
				"</div>" +
			"</div>";
		}

		function renderPickStep() {
			const available = MODULES.map(function (module) {
				return '<button class="flat" onclick="addInstance(\\'' +
					module.id + '\\')">' +
					escapeHtml(module.name) +
					"<small>" + escapeHtml(module.description || module.id) + "</small>" +
				"</button>";
			}).join("");

			const picked = face.instances.map(function (instance, index) {
				return '<div class="picked removable" onclick="removeInstance(' +
					index + ')">' +
					escapeHtml(shownLabel(instance)) +
					"<small>" + escapeHtml(moduleById(instance.module).name) +
						" · click to remove</small>" +
				"</div>";
			}).join("");

			// Each list gets .list-fill so it grows into whatever height
			// its segment was given and only scrolls once it genuinely runs
			// out -- rather than the old .square, which had no bound at
			// all and simply grew the page instead.
			return '<div class="wizard-split">' +
				'<div class="segment">' +
					'<div class="segment-head">' +
						"<h2>Available modules</h2>" +
						'<button class="mini" onclick="toMarketplace()">Download modules</button>' +
					"</div>" +
					'<div class="list-fill">' +
						(available || '<div class="empty">No modules installed.</div>') +
					"</div>" +
				"</div>" +
				'<div class="segment">' +
					"<h2>On this face</h2>" +
					'<div class="list-fill">' +
						(picked || '<div class="empty">Nothing added yet.</div>') +
					"</div>" +
				"</div>" +
			"</div>";
		}

		function renderSettingsStep() {
			const index = step - 2;
			const instance = face.instances[index];
			const module = moduleById(instance.module);

			// The bucket moves to the left and loses its remove behaviour;
			// the one being configured is highlighted
			const bucket = face.instances.map(function (item, itemIndex) {
				return '<div class="picked' +
					(itemIndex === index ? " current" : "") + '">' +
					escapeHtml(shownLabel(item)) +
					"<small>" + escapeHtml(moduleLine(item)) + "</small>" +
				"</div>";
			}).join("");

			return '<div class="wizard-split">' +
				'<div class="segment">' +
					"<h2>On this face</h2>" +
					'<div class="list-fill">' + bucket + "</div>" +
				"</div>" +
				'<div class="segment">' +
					"<h2>" + escapeHtml(module.name) + "</h2>" +
					// The form scrolls inside its own segment rather than
					// growing it past the bottom of the screen, the same
					// way the list opposite does.
					'<div class="segment-scroll">' +
						form.settingsHtml(instance) +
					"</div>" +
				"</div>" +
			"</div>";
		}

		function renderThemeStep() {
			const theme = selectedTheme();

			// Two columns on a landscape screen (.form-columns)
			return '<div class="segment wizard-single wide">' +
				"<h2>" + escapeHtml(theme.name) + "</h2>" +
				'<div class="form-columns">' + form.themeHtml(face.themeConfig) + "</div>" +
			"</div>";
		}

		// The review, in Create Dashboard's two boxes: the face itself, and
		// its modules (side by side on a landscape screen, .wizard-split)
		function renderReviewStep() {
			const rows = face.instances.map(function (instance) {
				return '<div class="review-row">' +
					"<strong>" + escapeHtml(shownLabel(instance)) + "</strong>" +
					"<span>" + escapeHtml(moduleLine(instance)) + "</span>" +
				"</div>";
			}).join("");

			const theme = THEMES.find(function (t) { return t.id === face.theme; });

			return '<div class="wizard-split">' +
				'<div class="segment">' +
					"<h2>This face</h2>" +
					'<div class="segment-scroll">' +
						'<div class="review-row"><strong>Name</strong><span>' +
							escapeHtml(face.name || NEXT_NAME) + "</span></div>" +
						'<div class="review-row"><strong>Title</strong><span>' +
							escapeHtml(face.title || "none") + "</span></div>" +
						'<div class="review-row"><strong>Theme</strong><span>' +
							escapeHtml(theme ? theme.name : "none") + "</span></div>" +
						'<div class="review-row"><strong>ID</strong><span>' +
							NEXT_NUMBER + "</span></div>" +
					"</div>" +
				"</div>" +
				'<div class="segment">' +
					"<h2>Modules</h2>" +
					'<div class="segment-scroll">' +
						(rows || '<div class="empty">No modules on this face.</div>') +
					"</div>" +
				"</div>" +
			"</div>";
		}

		// ---- moving between steps ----

		function headingFor() {
			if (step === 0) {
				return ["New face", "Give it a name and pick a theme."];
			}
			if (step === 1) {
				return [
					"Add modules",
					"Click to add. Add the same one more than once if you like."
				];
			}
			if (step === lastStep()) {
				return ["Review", "This is what will be created."];
			}
			if (hasThemeStep() && step === themeStep()) {
				return ["Theme", "How this face should look."];
			}

			return ["Configure", "Set up each module in turn."];
		}

		// Which kind of step this is. Steps of the same kind have the same
		// lists in the same places (every module's settings step has On
		// this face on the left), so their scroll can carry over.
		function stepKind() {
			if (step === 0) return "name";
			if (step === 1) return "pick";
			if (step === lastStep()) return "review";
			if (hasThemeStep() && step === themeStep()) return "theme";
			return "settings";
		}

		// Where each list on the page is scrolled to, by its place on the
		// page. draw() builds the step afresh, which would put every list
		// back at its top each time something was added or picked.
		const SCROLLERS = ".list-fill, .segment-scroll";
		let drawnKind = null;

		function scrollsNow() {
			return Array.prototype.map.call(document.querySelectorAll("#content " + SCROLLERS), function (box) {
				return box.scrollTop;
			});
		}

		function draw() {
			const heading = headingFor();
			const kind = stepKind();
			const kept = kind === drawnKind ? scrollsNow() : [];

			// Every step gets its height from #content, which is sized
			// by CSS from the first paint. Nothing here needs to set a
			// class for layout any more.

			document.getElementById("header").innerHTML =
				"<h1>" + heading[0] + '</h1><p class="lede">' + heading[1] + "</p>";

			let content;
			if (step === 0) content = renderNameStep();
			else if (step === 1) content = renderPickStep();
			else if (step === lastStep()) content = renderReviewStep();
			else if (hasThemeStep() && step === themeStep()) content = renderThemeStep();
			else content = renderSettingsStep();

			document.getElementById("content").innerHTML = content;
			document.getElementById("status").textContent = "";

			// The same kind of step again (a module added or removed, a
			// theme picked, on to the next module's settings): each list
			// stays where it was scrolled to
			document.querySelectorAll("#content " + SCROLLERS).forEach(function (box, index) {
				if (index < kept.length) box.scrollTop = kept[index];
			});
			drawnKind = kind;

			// A module's settings: On this face scrolls just enough to show
			// the one being set up, so it follows the steps down the list
			const current = document.querySelector("#content .picked.current");
			if (current) current.scrollIntoView({ block: "nearest" });

			// Fields that depend on others, choices that ask first, the
			// widget types, Info order and the city search
			form.wire(document.getElementById("content"));

			// Hidden rather than disabled: the capsule is a fixed width,
			// so a greyed-out segment would just be a dead gap. Removed
			// from the layout, the other two spread to fill it.
			document.getElementById("back").hidden = step === 0;
			document.getElementById("next").textContent =
				step === lastStep() ? "Finish" : "Next";
		}

		window.addInstance = function (moduleId) {
			captureStep();

			const module = moduleById(moduleId);

			// Number repeats so two of the same module are tellable apart
			// before you've had a chance to rename them
			const sameModule = face.instances.filter(function (instance) {
				return instance.module === moduleId;
			}).length;

			const theme = selectedTheme();

			// A module that works behind the scenes starts at whatever this
			// theme calls hidden — the theme's own vocabulary, not ours
			const themeStart = theme
				? module.tile === false
					? theme.hiddenDefaults
					: theme.instanceDefaults
				: {};

			face.instances.push({
				module: moduleId,
				// Empty: once saved, it follows its settings (a weather
				// widget becomes its city) or is called by the module's
				// name. See core/instance-label.js. Typing one sticks.
				label: "",
				themeConfig: Object.assign({}, themeStart),
				// Start from the module's own defaults
				config: Object.assign({}, module.defaults)
			});

			draw();
		};

		// Any theme setting that names an instance, so it can be cleared when
		// the instance list changes underneath it
		function instanceSettingKeys() {
			const theme = selectedTheme();
			if (!theme || !theme.schema) return [];

			return theme.schema
				.filter(function (field) { return field.type === "instance"; })
				.map(function (field) { return field.key; });
		}

		window.removeInstance = function (index) {
			face.instances.splice(index, 1);

			// Instances are referred to by position until the face is saved,
			// so removing one shifts every reference after it. Clearing is
			// better than silently pointing at the wrong module.
			for (const key of instanceSettingKeys()) {
				face.themeConfig[key] = "";
			}

			draw();
		};

		document.getElementById("back").addEventListener("click", function () {
			captureStep();
			if (step > 0) step--;
			draw();
		});

		// Same tab, deliberately. The wizard holds everything in the
		// browser and commits nothing until Finish, so this does discard
		// what's been picked so far -- but installing a resource needs a
		// reload to show up in these lists anyway, which would reset the
		// wizard regardless. A new tab would only hide that, not avoid
		// it.
		function toMarketplace() {
			omniGo(faceUrl(3000) + "/marketplace");
		}

		document.getElementById("cancel").addEventListener("click", function () {
			// Nothing has been written, so there's nothing to undo. "/"
			// used to be the target, but that's this face's own root,
			// which has no route at all -- the wizard only ever
			// answers at /faces/new. Cross-port back to where creating
			// a face is actually started from.
			omniGo(faceUrl(3000) + "/faces");
		});

		document.getElementById("next").addEventListener("click", async function () {
			captureStep();

			const status = document.getElementById("status");

			if (step === 0 && !face.theme) {
				status.textContent = "Pick a theme to continue.";
				return;
			}

			// Start the theme's settings from its own defaults, so the theme
			// step opens with sensible values rather than empty boxes
			if (step === 0) {
				const theme = selectedTheme();
				if (theme && !Object.keys(face.themeConfig).length) {
					face.themeConfig = Object.assign({}, theme.defaults);
				}
			}

			if (step < lastStep()) {
				step++;
				draw();
				return;
			}

			// Finish — this is the only point anything is saved
			this.disabled = true;
			this.textContent = "Creating…";

			try {
				const response = await fetch("/faces", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(face)
				});

				if (!response.ok) throw new Error();

				const created = await response.json();

				// Note: in Codespaces you may hit a 404 on first load — the
				// port takes a moment to get published by the forwarding
				// proxy. Just reload. Doesn't happen on a real host.
				omniGo(faceUrl(created.id));
			} catch (error) {
				status.textContent = "Couldn't create the face.";
				this.disabled = false;
				this.textContent = "Finish";
			}
		});

		draw();
	`;

	return page("New face", body, script);
}

module.exports = startWizardFace;