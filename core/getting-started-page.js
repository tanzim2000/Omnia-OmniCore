// core/getting-started-page.js
// Getting Started's page and its routes, on 3999/getting-started.
//
// Which steps are still to do, and which device gets to do them, is in
// getting-started.js. This is the wizard itself: one page holding every
// step it has to show, one sheet at a time. Next records the step in the
// datasheet and slides the next sheet in (ui-theme.js, Getting Started).
// A step is recorded as soon as it's done, so a reload, or OmniCore
// restarting for an update, carries on from where it was.
//
// The look: the central theme with the Default background, following the
// device's own dark or light setting (uiStyles({ device: true })), since
// there's no appearance profile of the user's own yet.
//
// Every route here is for the device doing the setup: while Getting
// Started has a step to do, the gate (getting-started.js) lets nobody else
// through. Once nothing is left, they all refuse.

const auth = require("./admin-auth");
const gettingStarted = require("./getting-started");
const { readSettings, writeSettings } = require("./settings-store");
const { getLocation, locationFromBody } = require("./location-service");
const { escapeHtml } = require("./face-links");

const STEP_PATH = "/getting-started/step";
const ALIVE_PATH = "/getting-started/alive";

// How often the wizard says it's still there, and finds out whether it
// still is the one doing the setup
const ALIVE_MS = 3000;

// --- The sheets ------------------------------------------------------------------
//
// One function per step: its sheet's markup. Its script is in the page's
// script below, under the step's name. Every button that moves on has
// data-next; the step's own script decides when that's allowed.

function welcomeSheet() {
	return `
	<section class="gs-sheet gs-welcome" data-step="welcome">
		<div class="gs-logo" aria-hidden="true"></div>
		<h1>Welcome to Omnia</h1>
		<p class="lede">Let's get your OmniCore ready. It only takes a few minutes, and everything here can be changed later in Settings.</p>
		<button type="button" class="glass big" data-next>Next</button>
	</section>`;
}

// The admin PIN, on the dial (two rows: the PIN, then the same again),
// then the recovery questions, on the same sheet. Both are saved together
// when Next is pressed, so the PIN never exists without its questions.
// On a development build the recovery questions can be skipped (Skip,
// beside Change the PIN): the PIN is saved without them, and Forgot PIN?
// then has nothing to ask.
function pinSheet(dev) {
	const { pinDial } = require("./ui-theme");
	return `
	<section class="gs-sheet" data-step="admin-pin" hidden>
		<div class="segment">
			<div id="gs-pin-part">
				<h1>Set up your PIN</h1>
				<p class="lede">A 4-digit PIN for OmniCore's Settings. It's kept on this machine only, and nobody can change anything without it. Type it, then the same again.</p>
				${pinDial("gs-pin")}
			</div>
			<div id="gs-questions-part" hidden>
				<h1>Set up your recovery questions</h1>
				<p class="lede">Now 5 recovery questions, for a forgotten PIN: OmniCore asks 3 of them, picked at random. Pick each from the list or write your own. A question only you know the answer to is the hardest to guess.</p>
				<div id="gs-questions"></div>
			</div>
			<div class="buttons to-end">
				<span class="status" id="gs-pin-status" aria-live="polite"></span>
				<button type="button" class="glass" id="gs-pin-again" hidden>Change the PIN</button>${
					dev ? `
				<button type="button" class="glass" id="gs-questions-skip" hidden>Skip</button>` : ""
				}
				<button type="button" class="glass" data-next>Next</button>
			</div>
		</div>
	</section>`;
}

function wifiSheet() {
	return `
	<section class="gs-sheet" data-step="wifi" hidden>
		<div class="segment">
			<h1>Wi-Fi</h1>
			<p class="lede">How OmniCore is connected. It needs the internet for the weather, the Marketplace and its updates.</p>
			<div class="inset">
				<div class="inset-text">
					<div class="inset-label">CONNECTION</div>
					<div class="inset-value" id="gs-wifi-value"><span class="spinner" aria-hidden="true"></span>Looking…</div>
				</div>
			</div>
			<p class="hint" id="gs-wifi-note"></p>
			<div class="buttons to-end">
				<button type="button" class="glass" data-next>Next</button>
			</div>
		</div>
	</section>`;
}

function locationSheet(settings, current) {
	const manual = settings.locationMode === "manual";
	const currentText = !settings.locationEnabled
		? "Location services are off."
		: current
		? escapeHtml(current.label || "Unnamed") +
		  `<span class="coords">${current.latitude.toFixed(3)}, ${current.longitude.toFixed(3)}</span>`
		: "Not found yet.";

	return `
	<section class="gs-sheet" data-step="location" hidden>
		<div class="segment">
			<h1>Location</h1>
			<p class="lede">Where OmniCore is, for the weather, prayer times and anything else that depends on it. Turn it off and OmniCore never looks one up.</p>

			<label class="option spaced">
				<input type="checkbox" role="switch" id="gs-location-on"${settings.locationEnabled ? " checked" : ""}>
				<span>Let OmniCore know where it is</span>
			</label>

			<div id="gs-location-detail"${settings.locationEnabled ? "" : " hidden"}>
				<div class="tabs spaced" id="gs-location-tabs">
					<button type="button" class="tab-btn${manual ? "" : " active"}" data-value="auto">Work it out automatically</button>
					<button type="button" class="tab-btn${manual ? " active" : ""}" data-value="manual">Set it myself</button>
				</div>

				<div class="inset">
					<div class="inset-text">
						<div class="inset-label">${manual ? "SET" : "DETECTED"}</div>
						<div class="inset-value" id="gs-location-value">${currentText}</div>
					</div>
				</div>

				<div id="gs-location-manual" class="location-manual"${manual ? "" : " hidden"}>
					<div class="field">
						<label for="gs-city">Search for a city</label>
						<div class="search-row">
							<input type="text" id="gs-city" placeholder="Regina">
							<button type="button" class="glass medium" id="gs-search">Search</button>
						</div>
						<div id="gs-results"></div>
					</div>
					<div class="field">
						<label for="gs-label">Place name</label>
						<input type="text" id="gs-label" value="${escapeHtml(settings.locationLabel || "")}" placeholder="Home">
					</div>
					<input type="hidden" id="gs-latitude" value="${settings.latitude === null || settings.latitude === undefined ? "" : escapeHtml(settings.latitude)}">
					<input type="hidden" id="gs-longitude" value="${settings.longitude === null || settings.longitude === undefined ? "" : escapeHtml(settings.longitude)}">
				</div>
			</div>

			<div class="buttons to-end">
				<span class="status" id="gs-location-status" aria-live="polite"></span>
				<button type="button" class="glass" data-next>Next</button>
			</div>
		</div>
	</section>`;
}

// A development build doesn't update itself (you pull), so its Updates
// step says hello instead, with Okay
function updatesSheet(dev) {
	if (dev) {
		return `
	<section class="gs-sheet" data-step="updates" hidden>
		<div class="segment">
			<h1>Are you a developer?</h1>
			<p class="lede">Or is it the OG, 1303! Well, welcome to the dev build! You've got the bleeding-edge features of OmniCore, the heart of Omnia. It doesn't update itself: you pull. If you're testing your own dev, may the almighty be with you.</p>
			<div class="buttons to-end">
				<button type="button" class="glass" data-next>Okay</button>
			</div>
		</div>
	</section>`;
	}
	return `
	<section class="gs-sheet" data-step="updates" hidden>
		<div class="segment">
			<h1>Updates</h1>
			<p class="lede" id="gs-updates-line"><span class="spinner" aria-hidden="true"></span>Checking for updates…</p>
			<div id="gs-major" hidden>
				<div class="major-doc" id="gs-major-doc" tabindex="0"></div>
				<p class="hint" id="gs-major-why" aria-live="polite"></p>
				<div class="buttons to-end">
					<button type="button" class="glass" id="gs-major-later">Not now</button>
					<button type="button" class="glass is-off" id="gs-major-upgrade" aria-disabled="true">Upgrade</button>
				</div>
			</div>
			<div class="buttons to-end" id="gs-updates-next" hidden>
				<button type="button" class="glass" id="gs-updates-again" hidden>Try again</button>
				<button type="button" class="glass" data-next>Next</button>
			</div>
		</div>
	</section>`;
}

// Back, on a page of a step that has more than one (Your look, the first
// dashboard), from its second page on. It goes back a page within the
// step, never into a step already done: nothing in the step has been
// recorded yet, and what was set on the pages is kept.
function backButton(shown) {
	return shown
		? `
			<button type="button" class="glass" data-back>Back</button>`
		: "";
}

// Background, Frosted glass and Font: the Appearance tab itself
// (admin-face.js appearancePane), with Next doing what its Save does.
// This makes the device's first appearance profile.
// Your look, in three pages, one at a time: the Background, then the
// Frosted glass over it, then the Typography. Each is the Appearance tab's
// own box (admin-face.js, appearancePane), so what's set here is what
// Settings shows later. All three are one step in the datasheet ("look"):
// it's recorded once the last of them is done.
const LOOK_PAGES = ["look", "look-glass", "look-type"];

function lookSheet(pane) {
	// Each page is titled Your look; its box (Background, Frosted glass,
	// Typography) has its own name. The second and third have Back.
	const page = (id, lede, box) => `
	<section class="gs-sheet gs-stack" data-step="${id}" hidden>
		<div class="segment gs-head">
			<h1>Your look</h1>
			<p class="lede">${lede}</p>
		</div>
		<div class="home-bento gs-one">${box}</div>
		<div class="buttons to-end">
			<span class="status" id="gs-${id}-status" aria-live="polite"></span>${backButton(id !== LOOK_PAGES[0])}
			<button type="button" class="glass" data-next>Next</button>
		</div>
	</section>`;
	return (
		page(
			"look",
			"First, what goes behind OmniCore's own pages: a picture, an animated picture, a video or one colour. The page shows it at once. It becomes your first appearance profile, and it can be changed later in Settings, Appearance.",
			pane.parts.background + pane.parts.backSwitch
		) +
		page(
			"look-glass",
			"Then the glass: every box on OmniCore's pages blurs what's behind it. Auto keeps the words readable over your background on its own, or set it yourself.",
			pane.parts.glass + pane.parts.depthSwitch + pane.parts.actions
		) +
		page("look-type", "Last, the words on OmniCore's own pages: their size, their colour and their font.", pane.parts.text)
	);
}

// Resources: modules and themes, from the Marketplace (opened inside the
// wizard, marketSheet). There's no Next: Go to Marketplace, and coming
// back with something installed moves on; Skip moves on without. On a
// development build it asks first whether to link a folder of your own
// in (dev-import.js): Import from a folder.
function modulesSheet(dev) {
	const { suggestedFolder } = require("./dev-import");
	const lede = dev
		? "This is a development build. Link your own resources repo in, to try what you're making, or get some from the Marketplace."
		: "OmniCore is an empty shell without resources so let's get you some!";
	const folder = dev
		? `
			<div id="gs-import" hidden>
				<div class="field">
					<label for="gs-import-folder">Folder</label>
					<input type="text" id="gs-import-folder" value="${escapeHtml(suggestedFolder())}" placeholder="/workspaces/Omnia-Essentials" spellcheck="false" autocomplete="off">
					<p class="hint">A resources repo, with a modules folder, a themes folder or both. They're linked, not copied: what you change there is what OmniCore runs.</p>
				</div>
			</div>`
		: "";
	return `
	<section class="gs-sheet" data-step="modules" hidden>
		<div class="segment">
			<h1>Resources</h1>
			<p class="lede">${lede}</p>
			<p class="hint">Modules are what your dashboards show: the weather, the time, your calendar. Themes are how a dashboard looks.</p>${folder}
			<div class="buttons to-end">
				<span class="status" id="gs-modules-status" aria-live="polite"></span>
				<button type="button" class="glass" id="gs-modules-skip">Skip</button>${
					dev
						? `
				<button type="button" class="glass" id="gs-import-open">Import from a folder</button>
				<button type="button" class="glass" id="gs-import-cancel" hidden>Cancel</button>
				<button type="button" class="glass" id="gs-import-link" hidden>Link</button>`
						: ""
				}
				<button type="button" class="glass" id="gs-modules-market">Go to Marketplace</button>
			</div>
		</div>
	</section>`;
}

// The first dashboard: its name (or Skip creating dashboard), its theme,
// its widgets, then a page for each widget's settings (Create Dashboard's
// own form, widget-form.js), the theme's settings when it has any, and a
// review. The pages for the widgets and the theme are made by the page's
// script once the widgets are picked (dash-widget-0, dash-widget-1, ...,
// dash-theme-settings), so they're not in this list. One step in the
// datasheet ("first-dashboard"): the dashboard is made, and the step
// recorded, when the review's Create dashboard is pressed.
const DASHBOARD_PAGES = ["first-dashboard", "dash-theme", "dash-widgets", "dash-review"];

function dashboardSheet() {
	return `
	<section class="gs-sheet" data-step="first-dashboard" hidden>
		<div class="segment">
			<h1>Name your first dashboard</h1>
			<p class="lede" id="gs-dash-line">A dashboard is a screen of your own: the clock, the weather, your calendar, whatever you put on it, on a wall display, a spare tablet or any browser. You can have as many as you like.</p>
			<div class="field">
				<label for="gs-dash-name">Name</label>
				<input type="text" id="gs-dash-name" maxlength="60" autocomplete="off">
			</div>
			<div class="buttons to-end">
				<span class="status" id="gs-dash-status" aria-live="polite"></span>
				<button type="button" class="glass" id="gs-dash-skip">Skip creating dashboard</button>
				<button type="button" class="glass" data-next>Next</button>
			</div>
		</div>
	</section>
	<section class="gs-sheet" data-step="dash-theme" hidden>
		<div class="segment">
			<h1>Pick a theme</h1>
			<p class="lede">A theme is how a dashboard looks: its layout, its colours and its type. The same widgets look quite different in another theme, and you can change it any time.</p>
			<div class="field">
				<label for="gs-dash-theme">Theme</label>
				<select id="gs-dash-theme"></select>
				<p class="hint" id="gs-dash-no-theme" hidden>No themes are installed yet. Get one from the Marketplace.</p>
			</div>
			<div class="buttons to-end">
				<span class="status" id="gs-dash-theme-status" aria-live="polite"></span>
				<button type="button" class="glass" id="gs-dash-theme-market">Get themes from the Marketplace</button>${backButton(true)}
				<button type="button" class="glass" data-next>Next</button>
			</div>
		</div>
	</section>
	<section class="gs-sheet gs-stack gs-full" data-step="dash-widgets" hidden>
		<div class="segment gs-head">
			<h1>Add widgets to your dashboard</h1>
			<p class="lede">A module is something you install, like Weather. A widget is one of it on a dashboard: add Weather twice for two cities. Next, you set each one up.</p>
		</div>
		<div class="wizard-split">
			<div class="segment">
				<div class="segment-head">
					<h2>Your modules</h2>
					<button type="button" class="mini" id="gs-dash-modules-market">Get more</button>
				</div>
				<div class="list-fill" id="gs-dash-available"></div>
			</div>
			<div class="segment">
				<h2>On your dashboard</h2>
				<div class="list-fill" id="gs-dash-picked"></div>
			</div>
		</div>
		<div class="buttons to-end">
			<span class="status" id="gs-dash-widgets-status" aria-live="polite"></span>${backButton(true)}
			<button type="button" class="glass" data-next>Next</button>
		</div>
	</section>
	<section class="gs-sheet gs-stack gs-full" data-step="dash-review" hidden>
		<div class="segment gs-head">
			<h1>Review your dashboard</h1>
			<p class="lede">This is what will be made. Go back to change anything; it can all be changed later in Settings, Manage Faces, too.</p>
		</div>
		<div class="wizard-split">
			<div class="segment">
				<h2>Your dashboard</h2>
				<div class="segment-scroll" id="gs-dash-review"></div>
			</div>
			<div class="segment">
				<h2>Widgets</h2>
				<div class="segment-scroll" id="gs-dash-review-widgets"></div>
			</div>
		</div>
		<div class="buttons to-end">
			<span class="status" id="gs-dash-review-status" aria-live="polite"></span>${backButton(true)}
			<button type="button" class="glass" data-next>Create dashboard</button>
		</div>
	</section>`;
}

// The Marketplace, inside the wizard: Settings' own Marketplace page
// (3000/marketplace) in a frame over the whole screen. Its own Back
// button is the way back: inside the wizard it says so to the wizard
// (admin-face.js, the Marketplace's script), which closes the frame. The
// gate lets the device doing the setup open it.
function marketSheet() {
	return `
	<div class="gs-market" id="gs-market" hidden>
		<iframe class="gs-market-frame" id="gs-market-frame" title="Marketplace"></iframe>
	</div>`;
}

function doneSheet() {
	return `
	<section class="gs-sheet gs-done" data-step="done" hidden>
		<p class="gs-done-word">Done!</p>
		<p class="lede">Enjoy!</p>
	</section>`;
}

const SHEETS = {
	welcome: () => welcomeSheet(),
	"admin-pin": () => pinSheet(require("./version").isDevBuild()),
	wifi: () => wifiSheet(),
	location: (settings, current) => locationSheet(settings, current),
	updates: () => updatesSheet(require("./version").isDevBuild()),
	look: (settings, current, pane) => lookSheet(pane),
	modules: () => modulesSheet(require("./version").isDevBuild()),
	"first-dashboard": () => dashboardSheet(),
	done: () => doneSheet()
};

// --- The page's script --------------------------------------------------------------

function pageScript(plan) {
	const { PLACE_SEARCH_SCRIPT } = require("./place-search-ui");
	return `
	(function () {
		var PLAN = ${JSON.stringify(plan)};
		var ALIVE_MS = ${ALIVE_MS};
		var OWN_LOOK = ${JSON.stringify(ownLook(plan))};
		// The sheets in order. A step is one sheet, except Your look and
		// the first dashboard, which have pages (the first dashboard makes
		// more as it goes: one per widget), recorded once the last is done.
		var SUBPAGES = { look: ${JSON.stringify(LOOK_PAGES)}, "first-dashboard": ${JSON.stringify(DASHBOARD_PAGES)} };
		var PAGES = [];
		PLAN.forEach(function (step) {
			(SUBPAGES[step] || [step]).forEach(function (page, i, all) {
				PAGES.push({ page: page, step: step, last: i === all.length - 1 });
			});
		});

		// A page of a step reloaded halfway through (a new font reloads the
		// page, say) carries on at that page: the address says which
		// (#look-type), but only for a page of the step the wizard starts at
		var at = 0;
		PAGES.forEach(function (each, i) {
			if ("#" + each.page === location.hash && each.step === PAGES[0].step) at = i;
		});
		function remember() {
			try { history.replaceState(null, "", location.pathname + location.search + "#" + PAGES[at].page); } catch (error) {}
		}
		var moving = false;

		function sheet(id) { return document.querySelector('.gs-sheet[data-step="' + id + '"]'); }

		async function send(address, body) {
			var response = await fetch(address, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(body || {})
			});
			var answer = await response.json().catch(function () { return {}; });
			if (!response.ok) throw new Error(answer.error || "That didn't work.");
			return answer;
		}

		function say(id, text, bad) {
			var line = document.getElementById(id);
			if (!line) return;
			line.textContent = text || "";
			line.className = "status" + (bad ? " bad" : "");
		}

		// What each step does when its sheet comes in, and before it moves
		// on (return false to stay). Steps with nothing to do have no entry.
		var STEPS = {};

		// The step's done: it's recorded, and the next sheet slides in,
		// pushing this one off like a sheet of paper. Skipped, a step's
		// pages still to come are passed over with it.
		async function next(options) {
			if (moving) return;
			var id = PAGES[at].page;
			var step = STEPS[id];
			var skipped = Boolean(options && options.skipped);
			moving = true;
			try {
				if (!skipped && step && step.leave && (await step.leave()) === false) {
					moving = false;
					return;
				}
				// Recorded once a step's last page is done
				if (PAGES[at].last || skipped) {
					await send(${JSON.stringify(STEP_PATH)}, { id: PAGES[at].step, skipped: skipped });
				}
				if (skipped) while (!PAGES[at].last) at += 1;
			} catch (error) {
				moving = false;
				// Said on the step's own status line, when it has one
				var status = sheet(id).querySelector(".status");
				if (status) say(status.id, error.message, true);
				return;
			}

			// The Look step is drawn in the profile's own look, not the
			// device's: the page comes back in it, at that step
			if (PAGES[at + 1] && PAGES[at + 1].page === "look" && !OWN_LOOK) {
				if (window.omniGo) omniGo(location.pathname + location.search);
				else location.reload();
				return;
			}

			slide(id, at + 1, false);
		}

		// Back a page, within the step: the sheet slides back in from the
		// left, the way it went. What was set on the page stays as it is
		// (a page that keeps things of its own has "back" to keep them).
		// Never into a step that's already done.
		function back() {
			if (moving || at === 0 || PAGES[at - 1].step !== PAGES[at].step) return;
			var id = PAGES[at].page;
			var step = STEPS[id];
			moving = true;
			if (step && step.back) step.back();
			slide(id, at - 1, true);
		}

		// From one sheet to another: forwards, the new one comes in from
		// the right and pushes the old one off to the left; backwards, the
		// other way round
		function slide(id, to, backwards) {
			var from = sheet(id);
			at = to;
			var coming = sheet(PAGES[at].page);
			var leaving = backwards ? "leaving-back" : "leaving";
			var arriving = backwards ? "arriving-back" : "arriving";
			from.classList.add(leaving);
			coming.hidden = false;
			coming.classList.add(arriving);
			setTimeout(function () {
				from.hidden = true;
				from.classList.remove(leaving);
				coming.classList.remove(arriving);
				moving = false;
				var first = coming.querySelector("input:not([type=hidden]), button");
				if (first && first.focus) first.focus({ preventScroll: true });
			}, 700);
			remember();
			if (STEPS[PAGES[at].page] && STEPS[PAGES[at].page].show) STEPS[PAGES[at].page].show();
		}

		// Next and Back on a sheet: the ones the page starts with, and the
		// ones the first dashboard makes as it goes
		function wireMoves(within) {
			within.querySelectorAll("[data-next]").forEach(function (button) {
				button.addEventListener("click", function () {
					button.disabled = true;
					next().finally(function () { button.disabled = false; });
				});
			});
			within.querySelectorAll("[data-back]").forEach(function (button) {
				button.addEventListener("click", back);
			});
		}
		wireMoves(document);

		// Still here: the setup stays this device's while the page is open.
		// Asked every few seconds, so that when another screen takes the
		// setup over (Use this screen instead), this one knows straight
		// away: the gate answers 423 to a browser that isn't doing the
		// setup any more, and the page comes back as the screen saying
		// another device took over, with its own Use this screen instead.
		var away = false;
		setInterval(function () {
			if (away) return;
			fetch(${JSON.stringify(ALIVE_PATH)}, { method: "POST" })
				.then(function (response) {
					if (response.status === 423) {
						away = true;
						location.reload();
					}
				})
				.catch(function () {});
		}, ALIVE_MS);

		// --- Admin PIN ------------------------------------------------------------
		(function () {
			var box = document.getElementById("gs-pin");
			if (!box) return;
			var pinPart = document.getElementById("gs-pin-part");
			var questionsPart = document.getElementById("gs-questions-part");
			var again = document.getElementById("gs-pin-again");
			var skipQuestions = document.getElementById("gs-questions-skip");
			var pinSheet = sheet("admin-pin");
			var pin = null;
			var saved = false;
			var questions = OmniPin.questions(document.getElementById("gs-questions"), { list: ${JSON.stringify(auth.QUESTION_LIST)} });

			function dial() {
				return OmniPin.mount(box, {
					rows: 2,
					labels: ["PIN", "Again"],
					// What it has to say, bottom left beside Next
					status: document.getElementById("gs-pin-status"),
					onPin: function (typed) {
						pin = typed;
						say("gs-pin-status", "");
						// The two matched: on to the questions, on a wider
						// sheet (a row each, on a landscape screen)
						setTimeout(function () {
							pinPart.hidden = true;
							pinSheet.classList.add("gs-roomy");
							questionsPart.hidden = false;
							again.hidden = false;
							if (skipQuestions) skipQuestions.hidden = false;
							var first = questionsPart.querySelector("select");
							if (first) first.focus({ preventScroll: true });
						}, 450);
						return null;
					}
				});
			}
			var pinDial = dial();

			again.addEventListener("click", function () {
				pin = null;
				questionsPart.hidden = true;
				pinSheet.classList.remove("gs-roomy");
				say("gs-pin-status", "");
				pinPart.hidden = false;
				again.hidden = true;
				if (skipQuestions) skipQuestions.hidden = true;
				pinDial = dial();
				pinDial.focus();
			});

			// A development build: the PIN alone, no questions
			if (skipQuestions) {
				skipQuestions.addEventListener("click", async function () {
					skipQuestions.disabled = true;
					try {
						await send("/getting-started/pin", { pin: pin, skipQuestions: true });
						saved = true;
						await next();
					} catch (error) {
						say("gs-pin-status", error.message, true);
					} finally {
						skipQuestions.disabled = false;
					}
				});
			}

			STEPS["admin-pin"] = {
				show: function () { setTimeout(function () { pinDial.focus(); }, 650); },
				leave: async function () {
					if (saved) return;
					if (!pin) { say("gs-pin-status", "Type a PIN, then the same again.", true); return false; }
					var problem = questions.problem();
					if (problem) { say("gs-pin-status", problem, true); return false; }
					try {
						await send("/getting-started/pin", { pin: pin, questions: questions.values() });
					} catch (error) {
						say("gs-pin-status", error.message, true);
						return false;
					}
				}
			};
		})();

		// --- Wi-Fi -------------------------------------------------------------
		STEPS.wifi = {
			show: async function () {
				var value = document.getElementById("gs-wifi-value");
				var note = document.getElementById("gs-wifi-note");
				try {
					var answer = await (await fetch("/getting-started/wifi")).json();
					value.textContent = answer.line;
					note.textContent = answer.note || "";
				} catch (error) {
					value.textContent = "OmniCore couldn't look at its connection.";
				}
			}
		};

		// --- Location ------------------------------------------------------------
		(function () {
			var on = document.getElementById("gs-location-on");
			if (!on) return;
			var detail = document.getElementById("gs-location-detail");
			var manual = document.getElementById("gs-location-manual");
			var mode = document.querySelector("#gs-location-tabs .tab-btn.active").dataset.value;

			on.addEventListener("change", function () { detail.hidden = !on.checked; });
			document.querySelectorAll("#gs-location-tabs .tab-btn").forEach(function (tab) {
				tab.addEventListener("click", function () {
					tab.parentElement.querySelectorAll(".tab-btn").forEach(function (each) { each.classList.remove("active"); });
					tab.classList.add("active");
					mode = tab.dataset.value;
					manual.hidden = mode !== "manual";
					if (mode === "manual") document.getElementById("gs-city").focus();
				});
			});

			${PLACE_SEARCH_SCRIPT}

			function search() {
				return findPlaces(document.getElementById("gs-city").value, document.getElementById("gs-results"), function (place) {
					document.getElementById("gs-latitude").value = place.latitude;
					document.getElementById("gs-longitude").value = place.longitude;
					document.getElementById("gs-label").value = place.label;
					document.getElementById("gs-location-value").textContent = place.label;
				});
			}
			document.getElementById("gs-search").addEventListener("click", search);
			document.getElementById("gs-city").addEventListener("keydown", function (event) {
				if (event.key === "Enter") { event.preventDefault(); search(); }
			});

			STEPS.location = {
				leave: async function () {
					var latitude = document.getElementById("gs-latitude").value;
					if (on.checked && mode === "manual" && latitude === "") {
						say("gs-location-status", "Search for a city and pick one first.", true);
						return false;
					}
					try {
						await send("/getting-started/location", {
							locationEnabled: on.checked,
							locationMode: mode,
							locationLabel: document.getElementById("gs-label").value,
							latitude: latitude,
							longitude: document.getElementById("gs-longitude").value
						});
					} catch (error) {
						say("gs-location-status", error.message, true);
						return false;
					}
				}
			};
		})();

		// --- Updates -----------------------------------------------------------------
		(function () {
			var line = document.getElementById("gs-updates-line");
			if (!line) return;
			var nextRow = document.getElementById("gs-updates-next");
			var again = document.getElementById("gs-updates-again");
			var major = document.getElementById("gs-major");
			var doc = document.getElementById("gs-major-doc");
			var upgrade = document.getElementById("gs-major-upgrade");
			var why = document.getElementById("gs-major-why");
			var offered = null;
			var read = false;
			var offReason = "";

			function busy(text) {
				line.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
				line.appendChild(document.createTextNode(text));
				nextRow.hidden = true;
				major.hidden = true;
			}
			function settled(text, canTryAgain) {
				line.textContent = text;
				nextRow.hidden = false;
				again.hidden = !canTryAgain;
			}

			// OmniCore is restarting into the new version: wait until it
			// answers again, then carry on from the datasheet
			function waitForRestart() {
				busy("OmniCore is restarting into the new version…");
				var tries = 0;
				var timer = setInterval(async function () {
					tries += 1;
					try {
						var response = await fetch("/getting-started", { cache: "no-store" });
						if (response.ok && tries > 2) {
							clearInterval(timer);
							location.reload();
						}
					} catch (error) {
						// Still restarting
					}
				}, 3000);
			}

			function follow() {
				var timer = setInterval(async function () {
					try {
						var progress = await (await fetch("/getting-started/updates/progress", { cache: "no-store" })).json();
						if (progress.phase === "failed") {
							clearInterval(timer);
							settled("The update couldn't be installed: " + (progress.error || "something went wrong") + ". You can carry on, and try again later in Settings.", true);
						} else if (progress.phase === "switching") {
							clearInterval(timer);
							waitForRestart();
						} else if (!progress.busy && progress.phase === "idle") {
							clearInterval(timer);
							settled(progress.note || "OmniCore is up to date.", false);
						} else {
							busy((progress.target ? "Installing " + progress.target : "Installing the update") + "…");
						}
					} catch (error) {
						clearInterval(timer);
						waitForRestart();
					}
				}, 1500);
			}

			function refresh() {
				var reason = !read ? "Scroll to the end to read it all first." : offReason;
				upgrade.setAttribute("aria-disabled", reason ? "true" : "false");
				upgrade.classList.toggle("is-off", Boolean(reason));
				why.textContent = reason || "";
			}
			doc.addEventListener("scroll", function () {
				if (doc.scrollHeight - doc.scrollTop - doc.clientHeight <= 4) { read = true; refresh(); }
			}, { passive: true });

			async function offerMajor(version) {
				offered = version;
				line.textContent = "OmniCore " + version + " is out. Read what's changing, then upgrade or carry on with the version you have.";
				try {
					var answer = await (await fetch("/getting-started/updates/major", { cache: "no-store" })).json();
					doc.innerHTML = answer.html || "";
					offReason = answer.offReason || "";
				} catch (error) {
					doc.textContent = "What's changing couldn't be loaded.";
					offReason = "It can't be upgraded to before it's been read.";
				}
				major.hidden = false;
				read = false;
				refresh();
				requestAnimationFrame(function () {
					if (doc.scrollHeight - doc.clientHeight <= 4) { read = true; refresh(); }
				});
			}

			upgrade.addEventListener("click", async function () {
				if (upgrade.getAttribute("aria-disabled") === "true") return;
				try {
					await send("/getting-started/updates/major/apply", { version: offered });
					busy("Starting the upgrade to " + offered + "…");
					follow();
				} catch (error) {
					offReason = error.message;
					refresh();
				}
			});
			document.getElementById("gs-major-later").addEventListener("click", function () {
				major.hidden = true;
				settled("OmniCore " + offered + " can be installed later, from Settings.", false);
			});

			async function check() {
				busy("Checking for updates…");
				try {
					var answer = await send("/getting-started/updates/check");
					if (answer.installing) {
						busy("Installing " + answer.latestVersion + "…");
						follow();
					} else if (answer.nextMajor) {
						nextRow.hidden = false;
						again.hidden = true;
						await offerMajor(answer.nextMajor);
						nextRow.hidden = true;
					} else {
						settled(answer.line, false);
					}
				} catch (error) {
					settled("OmniCore couldn't check for updates: " + error.message, true);
				}
			}
			again.addEventListener("click", check);

			STEPS.updates = { show: check };
		})();

		// --- Your look -----------------------------------------------------------------
		// The Appearance tab's own script runs it all; Next, on each of
		// its pages, saves what isn't saved, exactly as its Save would, so
		// a page reloaded halfway through keeps what was set
		if (window.omniAppearanceSave) {
			${JSON.stringify(LOOK_PAGES)}.forEach(function (page) {
				STEPS[page] = {
					leave: async function () {
						var kept = await window.omniAppearanceSave();
						if (!kept) say("gs-" + page + "-status", "It couldn't be saved. Try again.", true);
						return kept ? undefined : false;
					}
				};
			});
		}

		// --- The Marketplace, inside the wizard ---------------------------------------
		// Settings' Marketplace page in a frame over the whole screen; its
		// own Back button closes it (the page posts "market-back" to this
		// one), and whoever opened it is told, to see what's installed now
		var market = document.getElementById("gs-market");
		var marketFrame = document.getElementById("gs-market-frame");
		var marketClosed = null;

		function openMarket(tab, closed) {
			marketClosed = closed || null;
			marketFrame.src = faceUrl(3000) + "/marketplace?in=getting-started" + (tab === "theme" ? "&tab=theme" : "");
			market.hidden = false;
			marketFrame.focus();
		}

		window.addEventListener("message", function (event) {
			if (market.hidden || event.source !== marketFrame.contentWindow) return;
			if (!event.data || event.data.omnicore !== "market-back") return;
			market.hidden = true;
			marketFrame.src = "about:blank";
			if (marketClosed) marketClosed();
		});

		// What's installed: { existing, nextName, themes, modules }
		async function installed() {
			var response = await fetch("/getting-started/dashboard", { cache: "no-store" });
			if (!response.ok) throw new Error("What's installed couldn't be read.");
			return response.json();
		}

		// --- Resources -----------------------------------------------------------------
		(function () {
			var skip = document.getElementById("gs-modules-skip");
			if (!skip) return;
			var importBox = document.getElementById("gs-import");
			var importOpen = document.getElementById("gs-import-open");
			var importLink = document.getElementById("gs-import-link");
			var importCancel = document.getElementById("gs-import-cancel");
			var marketButton = document.getElementById("gs-modules-market");

			skip.addEventListener("click", function () {
				skip.disabled = true;
				next({ skipped: true }).finally(function () { skip.disabled = false; });
			});

			// Back from the Marketplace with something installed: on to the
			// next step. With nothing, still here.
			document.getElementById("gs-modules-market").addEventListener("click", function () {
				openMarket("module", async function () {
					try {
						var now = await installed();
						if (now.modules.length || now.themes.length) next();
						else say("gs-modules-status", "Nothing was installed. Go to the Marketplace again, or skip this for now.");
					} catch (error) {
						say("gs-modules-status", error.message, true);
					}
				});
			});

			// A development build: link a folder in
			if (!importOpen) return;
			// The folder in place of the Marketplace's button; Cancel puts
			// it back
			function importing(on) {
				importBox.hidden = !on;
				importOpen.hidden = on;
				marketButton.hidden = on;
				importLink.hidden = !on;
				importCancel.hidden = !on;
				say("gs-modules-status", "");
			}
			importOpen.addEventListener("click", function () {
				importing(true);
				document.getElementById("gs-import-folder").focus({ preventScroll: true });
			});
			importCancel.addEventListener("click", function () { importing(false); });
			importLink.addEventListener("click", async function () {
				importLink.disabled = true;
				say("gs-modules-status", "Linking…");
				try {
					var answer = await send("/getting-started/modules/link", { folder: document.getElementById("gs-import-folder").value });
					say("gs-modules-status", answer.summary);
					setTimeout(function () { next(); }, 1600);
				} catch (error) {
					say("gs-modules-status", error.message, true);
					importLink.disabled = false;
				}
			});
			document.getElementById("gs-import-folder").addEventListener("keydown", function (event) {
				if (event.key === "Enter") importLink.click();
			});
		})();

		// --- First dashboard -----------------------------------------------------------
		(function () {
			var nameField = document.getElementById("gs-dash-name");
			if (!nameField) return;
			var themeField = document.getElementById("gs-dash-theme");
			var noTheme = document.getElementById("gs-dash-no-theme");
			var available = document.getElementById("gs-dash-available");
			var pickedList = document.getElementById("gs-dash-picked");
			var review = document.getElementById("gs-dash-review");
			var reviewWidgets = document.getElementById("gs-dash-review-widgets");

			// What's installed (widget-form.js: formModules and formThemes),
			// and the dashboard being made, held here until Create dashboard
			// on the review: its widgets, each { module, label, config,
			// themeConfig }, and the theme's own settings
			var modules = [];
			var themes = [];
			var widgets = [];
			var themeConfig = {};
			var themeOf = null;     // the theme the widgets' theme settings are for

			function pickedTheme() {
				return themes.find(function (each) { return each.id === themeField.value; }) || null;
			}

			// A widget's settings and the theme's: Create Dashboard's own form
			// (core/widget-form.js)
			var form = widgetForm({
				modules: modules,
				theme: pickedTheme,
				instances: function () { return widgets; }
			});
			function newForm() {
				form = widgetForm({
					modules: modules,
					theme: pickedTheme,
					instances: function () { return widgets; }
				});
			}

			function empty(list, words) {
				var line = document.createElement("div");
				line.className = "empty";
				line.textContent = words;
				list.appendChild(line);
			}

			// What the theme starts a new widget with: its own, for a module
			// with a tile or one that works behind the scenes
			function themeStart(module) {
				var theme = pickedTheme();
				if (!theme) return {};
				return Object.assign({}, module.tile === false ? theme.hiddenDefaults : theme.instanceDefaults);
			}

			// The two lists, the way Create Dashboard draws them: a module
			// on the left adds a widget, a widget on the right comes off.
			// Adding or taking one off redraws only the right-hand list, so
			// the left keeps where it was scrolled to.
			function drawWidgets() {
				available.replaceChildren();
				modules.forEach(function (module) {
					var button = document.createElement("button");
					button.type = "button";
					button.className = "flat";
					button.textContent = module.name;
					button.addEventListener("click", function () {
						// Starting from the module's own settings. Empty label:
						// once saved, it follows its settings (a weather widget
						// becomes its city) or is called by the module's name.
						widgets.push({
							module: module.id,
							label: "",
							config: JSON.parse(JSON.stringify(module.defaults || {})),
							themeConfig: themeStart(module)
						});
						drawPicked();
						pickedList.scrollTop = pickedList.scrollHeight;
					});
					available.appendChild(button);
				});
				if (!modules.length) empty(available, "No modules installed yet. Get some from the Marketplace, or leave the dashboard empty for now.");
				drawPicked();
			}

			// Any theme setting that names a widget, cleared when the list
			// changes under it: widgets are named by their place in the list
			// until the dashboard is made, so one coming off would leave it
			// pointing at the wrong one
			function clearWidgetNames() {
				var theme = pickedTheme();
				((theme && theme.schema) || []).forEach(function (field) {
					if (field.type === "instance") themeConfig[field.key] = "";
				});
			}

			function drawPicked() {
				pickedList.replaceChildren();
				widgets.forEach(function (widget, index) {
					var row = document.createElement("div");
					row.className = "picked removable";
					row.setAttribute("role", "button");
					row.tabIndex = 0;
					row.textContent = form.shownLabel(widget);
					var small = document.createElement("small");
					small.textContent = "click to remove";
					row.appendChild(small);
					function remove() {
						widgets.splice(index, 1);
						clearWidgetNames();
						drawPicked();
					}
					row.addEventListener("click", remove);
					row.addEventListener("keydown", function (event) {
						if (event.key === "Enter" || event.key === " ") { event.preventDefault(); remove(); }
					});
					pickedList.appendChild(row);
				});
				if (!widgets.length) empty(pickedList, "Nothing added yet.");
			}

			function drawThemes() {
				var was = themeField.value;
				themeField.replaceChildren();
				themes.forEach(function (each) {
					var option = document.createElement("option");
					option.value = each.id;
					option.textContent = each.name || each.id;
					themeField.appendChild(option);
				});
				if (themes.some(function (each) { return each.id === was; })) themeField.value = was;
				themeField.hidden = !themes.length;
				noTheme.hidden = Boolean(themes.length);
			}

			// What's installed, again: after the Marketplace, and as each
			// page comes in. A widget whose module has gone comes off.
			async function refresh() {
				try {
					var now = await installed();
					themes = now.themes;
					modules = now.modules;
					newForm();
					drawThemes();
					widgets = widgets.filter(function (widget) {
						return modules.some(function (each) { return each.id === widget.module; });
					});
					drawWidgets();
					return now;
				} catch (error) {
					say("gs-dash-status", error.message, true);
					return null;
				}
			}

			// --- The pages made as it goes: one per widget, then the theme's
			// settings when it has any. Made again each time Add widgets is
			// left, keeping what was set for the widgets still on it.
			function sheetHtml(id, kind, inside, buttons) {
				return '<section class="gs-sheet gs-stack ' + kind + '" data-step="' + id + '" data-made hidden>' +
					inside +
					'<div class="buttons to-end">' +
						'<span class="status" id="gs-' + id + '-status" aria-live="polite"></span>' +
						'<button type="button" class="glass" data-back>Back</button>' +
						'<button type="button" class="glass" data-next>' + buttons + "</button>" +
					"</div>" +
				"</section>";
			}

			// The list down the side of a widget's page, the one being set
			// up picked out
			function bucket(index) {
				return widgets.map(function (widget, at) {
					return '<div class="picked' + (at === index ? " current" : "") + '">' +
						form.escapeHtml(form.shownLabel(widget)) +
						"<small>" + form.escapeHtml(form.moduleLine(widget)) + "</small>" +
					"</div>";
				}).join("");
			}

			function makePages() {
				// The ones made last time go, from the list and the page
				PAGES = PAGES.filter(function (each) { return !each.made; });
				document.querySelectorAll(".gs-sheet[data-made]").forEach(function (old) {
					delete STEPS[old.dataset.step];
					old.remove();
				});

				var reviewSheet = sheet("dash-review");
				var made = [];
				function add(id, html, keep, show) {
					reviewSheet.insertAdjacentHTML("beforebegin", html);
					var section = sheet(id);
					var root = section.querySelector("[data-widget-form]");
					form.wire(root);
					wireMoves(section);
					// What's set is kept on Next and on Back alike
					STEPS[id] = {
						show: show,
						leave: function () { keep(root); },
						back: function () { keep(root); }
					};
					made.push({ page: id, step: "first-dashboard", last: false, made: true });
				}

				widgets.forEach(function (widget, index) {
					var module = form.moduleById(widget.module);
					var id = "dash-widget-" + index;
					add(
						id,
						sheetHtml(id, "gs-full",
							'<div class="segment gs-head">' +
								"<h1>Set up your widgets</h1>" +
								'<p class="lede">Widget ' + (index + 1) + " of " + widgets.length + ". It can all be changed later in Settings, Manage Faces.</p>" +
							"</div>" +
							'<div class="wizard-split">' +
								'<div class="segment">' +
									"<h2>On your dashboard</h2>" +
									'<div class="list-fill" data-bucket>' + bucket(index) + "</div>" +
								"</div>" +
								'<div class="segment" data-widget-form>' +
									"<h2>" + form.escapeHtml(module.name) + "</h2>" +
									'<div class="segment-scroll">' +
										form.settingsHtml(widget, { label: "gs-widget-label-" + index, prefix: "w" + index + "-" }) +
									"</div>" +
								"</div>" +
							"</div>",
							"Next"
						),
						function (root) { form.capture(root, widget); },
						// The list beside it, with the labels typed so far
						function () { sheet(id).querySelector("[data-bucket]").innerHTML = bucket(index); }
					);
				});

				var theme = pickedTheme();
				if (theme && theme.schema && theme.schema.length) {
					add(
						"dash-theme-settings",
						// Its fields in two columns on a landscape screen
						sheetHtml("dash-theme-settings", "gs-wide",
							'<div class="segment gs-head">' +
								"<h1>" + form.escapeHtml(theme.name || theme.id) + "</h1>" +
								'<p class="lede">How your dashboard looks in this theme.</p>' +
							"</div>" +
							'<div class="segment" data-widget-form>' +
								'<div class="form-columns">' + form.themeHtml(themeConfig) + "</div>" +
							"</div>",
							"Next"
						),
						function (root) { form.captureTheme(root, themeConfig); }
					);
				}

				var after = PAGES.findIndex(function (each) { return each.page === "dash-widgets"; });
				Array.prototype.splice.apply(PAGES, [after + 1, 0].concat(made));
			}

			// The review, in two boxes (side by side on a landscape screen):
			// the dashboard's name and theme, and each widget
			function drawReview() {
				var theme = pickedTheme();
				var rows = widgets.map(function (widget) {
					return '<div class="review-row"><strong>' + form.escapeHtml(form.shownLabel(widget)) +
						"</strong><span>" + form.escapeHtml(form.moduleLine(widget)) + "</span></div>";
				}).join("");
				review.innerHTML =
					'<div class="review-row"><strong>Name</strong><span>' + form.escapeHtml(nameField.value.trim()) + "</span></div>" +
					'<div class="review-row"><strong>Theme</strong><span>' + form.escapeHtml(theme ? theme.name || theme.id : "none") + "</span></div>";
				reviewWidgets.innerHTML = rows || '<div class="empty">No widgets: the dashboard starts empty.</div>';
			}

			// Skip creating dashboard: asked first, then the whole step is
			// passed over
			var skip = document.getElementById("gs-dash-skip");
			skip.addEventListener("click", async function () {
				var sure = await confirmDialog({
					title: "Skip creating a dashboard?",
					text: "OmniCore won't have a dashboard to show yet. You can make one any time in Settings, Manage Faces.",
					confirm: "Skip"
				});
				if (!sure) return;
				skip.disabled = true;
				next({ skipped: true }).finally(function () { skip.disabled = false; });
			});

			document.getElementById("gs-dash-theme-market").addEventListener("click", function () {
				openMarket("theme", refresh);
			});
			document.getElementById("gs-dash-modules-market").addEventListener("click", function () {
				openMarket("module", refresh);
			});

			STEPS["first-dashboard"] = {
				show: async function () {
					var now = await refresh();
					if (now && !nameField.value) nameField.value = now.nextName || "";
					// An install from before that has dashboards already
					if (now && now.existing > 0) {
						document.getElementById("gs-dash-line").textContent =
							"You already have " + now.existing + (now.existing === 1 ? " dashboard" : " dashboards") + ". Make another one now, or skip this.";
					}
				},
				leave: function () {
					if (!nameField.value.trim()) {
						say("gs-dash-status", "Give it a name first.", true);
						return false;
					}
					say("gs-dash-status", "");
				}
			};
			STEPS["dash-theme"] = {
				show: refresh,
				leave: function () {
					if (!themeField.value) {
						say("gs-dash-theme-status", "Get a theme first.", true);
						return false;
					}
					say("gs-dash-theme-status", "");
					// Another theme: its own settings, and its own for each
					// widget, from its defaults
					if (themeOf !== themeField.value) {
						themeOf = themeField.value;
						var theme = pickedTheme();
						themeConfig = Object.assign({}, (theme && theme.defaults) || {});
						widgets.forEach(function (widget) {
							widget.themeConfig = themeStart(form.moduleById(widget.module) || {});
						});
					}
				}
			};
			STEPS["dash-widgets"] = {
				show: refresh,
				// A page for each widget, then the theme's settings
				leave: function () { makePages(); }
			};
			STEPS["dash-review"] = {
				show: drawReview,
				// Made here, with every widget as it was set up
				leave: async function () {
					try {
						await send("/getting-started/dashboard", {
							name: nameField.value.trim(),
							theme: themeField.value,
							instances: widgets,
							themeConfig: themeConfig
						});
					} catch (error) {
						say("gs-dash-review-status", error.message, true);
						return false;
					}
				}
			};
		})();

		// --- Done ----------------------------------------------------------------------
		STEPS.done = {
			show: function () {
				// Recorded at once (there's no Next), then on to Settings
				send(${JSON.stringify(STEP_PATH)}, { id: "done" }).catch(function () {});
				setTimeout(function () { omniGo(faceUrl(3000)); }, 3200);
			}
		};

		// The first sheet, and whatever it does when it comes in
		sheet(PAGES[at].page).hidden = false;
		remember();
		if (STEPS[PAGES[at].page] && STEPS[PAGES[at].page].show) STEPS[PAGES[at].page].show();
	})();`;
}

// --- The routes ----------------------------------------------------------------------

function attach(app, options) {
	const createDashboard = options && options.createDashboard;

	// Only while Getting Started has something left to do
	function stillOn(res) {
		if (gettingStarted.needed()) return true;
		res.status(409).json({ error: "OmniCore is already set up." });
		return false;
	}

	// The Look step's routes: the Appearance tab's own, under
	// /getting-started, for the device doing the setup while there's a step
	// left (the gate lets nobody else through)
	require("./admin-face").attachAppearanceRoutes(app, "/getting-started", (req, res, next) => {
		if (stillOn(res)) next();
	});

	// --- Resources: on a development build, a folder linked in
	// (dev-import.js). The Marketplace itself is Settings' own, opened
	// inside the wizard (the gate lets this device through to it).
	app.post("/getting-started/modules/link", (req, res) => {
		if (!stillOn(res)) return;
		const devImport = require("./dev-import");
		try {
			const result = devImport.importFolder((req.body || {}).folder);
			res.json({ ok: true, ...result, summary: devImport.summary(result) });
		} catch (error) {
			res.status(400).json({ error: error.message });
		}
	});

	// --- First dashboard: what it can be made of, and making it. The
	// modules and themes come with their settings, as Create Dashboard
	// gets them (widget-form.js), for a page per widget.
	app.get("/getting-started/dashboard", (req, res) => {
		if (!stillOn(res)) return;
		res.setHeader("Cache-Control", "no-store");
		const faceStore = require("./face-store");
		const { formModules, formThemes } = require("./widget-form");
		res.json({
			existing: faceStore.readFaces().length,
			nextName: faceStore.defaultFaceName(faceStore.nextDashboardPort()),
			themes: formThemes(),
			modules: formModules()
		});
	});

	// Made with what was set on the wizard's pages: { name, theme,
	// instances: [{ module, label, config, themeConfig }], themeConfig },
	// cleaned the way Create Dashboard's are (createDashboard, in
	// wizard-face.js). `modules: [ids]` instead of instances makes each at
	// its own defaults.
	app.post("/getting-started/dashboard", async (req, res) => {
		if (!stillOn(res)) return;
		if (!createDashboard) {
			res.status(500).json({ error: "Dashboards can't be made from here." });
			return;
		}
		const body = req.body || {};
		const theme = String(body.theme || "");
		const themeLoader = require("./theme-loader");
		const { listModules } = require("./module-loader");
		const { readManifest, applyDefaults } = require("./module-config");
		if (!themeLoader.listThemes().some((each) => each.id === theme)) {
			res.status(400).json({ error: "Pick a theme." });
			return;
		}
		const installed = listModules();
		const object = (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {});

		// Each widget as it was set up; one sent as a bare module id starts
		// at its own defaults, and the theme's for a module with a tile or
		// one that works behind the scenes
		const given = Array.isArray(body.instances)
			? body.instances.map((each) => object(each))
			: (Array.isArray(body.modules) ? body.modules : []).map((id) => ({ module: id }));
		const instances = given
			.filter((each) => installed.includes(String(each.module)))
			.map((each) => {
				const id = String(each.module);
				const tile = readManifest(id).tile !== false;
				return {
					module: id,
					label: String(each.label || "").trim().slice(0, 80),
					config: each.config ? object(each.config) : applyDefaults(id, {}),
					themeConfig: each.themeConfig ? object(each.themeConfig) : themeLoader.instanceDefaults(theme, tile)
				};
			});

		const face = await createDashboard({
			name: String(body.name || "").trim().slice(0, 60),
			title: String(body.name || "").trim().slice(0, 60),
			theme,
			instances,
			themeConfig: body.themeConfig ? object(body.themeConfig) : themeLoader.applyDefaults(theme, {})
		});
		if (face.error) {
			res.status(400).json(face);
			return;
		}
		res.json({ ok: true, id: face.id });
	});

	app.get("/getting-started", async (req, res) => {
		res.setHeader("Cache-Control", "no-store");

		// Nothing left: on to Settings
		if (!gettingStarted.needed()) {
			res.send(
				gettingStarted.plainPage(
					"Getting Started",
					'<p class="lede">OmniCore is set up. Taking you to Settings…</p>',
					"location.replace(faceUrl(3000));"
				)
			);
			return;
		}

		const plan = gettingStarted.plan();
		const settings = readSettings();
		const current = plan.includes("location") ? await getLocation().catch(() => null) : null;

		// Drawn in the device's own dark or light until there's a look of
		// the user's own: once the Look step has changed the profile (or
		// it's an install's own from before, with its picture), the page is
		// drawn in it, the picture behind it and all
		const own = ownLook(plan);

		// The Look step: the Appearance tab itself, its routes under
		// /getting-started (attached below). Only on the page drawn in the
		// profile's own look: the steps before it are a page of their own
		// (arriving at Look reloads the page), and the tab's script would
		// otherwise put the profile's font colour on them in place of the
		// device's own dark or light.
		const pane =
			plan.includes("look") && own
				? require("./admin-face").appearancePane(settings, require("./font-service").installedFont(), {
						base: "/getting-started",
						inWizard: true
				  })
				: null;
		const sheets = plan
			.filter((id) => id !== "look" || pane)
			.map((id) => (SHEETS[id] ? SHEETS[id](settings, current, pane) : ""))
			.join("");

		const { uiStyles, styleTag, PIN_SCRIPT, DIALOG_SCRIPT, CONTROLS_SCRIPT } = require("./ui-theme");
		// The first dashboard's pages per widget: Create Dashboard's form
		// (widget-form.js), with the pop-ups a choice that asks first uses
		const widgetFormScript = plan.includes("first-dashboard")
			? require("./ask-first").ASK_FIRST_SCRIPT + require("./widget-form").WIDGET_FORM_SCRIPT
			: "";
		const { pageStart } = require("./page-motion");
		const { ICON_LINK } = require("./icon");
		const { portLinkScript } = require("./face-links");

		res.send(`<!DOCTYPE html>
<html>
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<meta name="color-scheme" content="dark light">
	<title>Getting Started</title>
	${ICON_LINK}
	${styleTag(uiStyles(own ? {} : { device: true }))}
</head>
<body class="getting-started">
${pageStart(own ? {} : { plain: true })}
	<main class="gs-stage">${sheets}</main>
	${plan.includes("modules") || plan.includes("first-dashboard") ? marketSheet() : ""}
	${pane ? pane.modals : ""}
	<script>${portLinkScript}${PIN_SCRIPT}${DIALOG_SCRIPT}${CONTROLS_SCRIPT}${widgetFormScript}${pane ? MODAL_SCRIPT + pane.script : ""}${pageScript(plan)}</script>
</body>
</html>`);
	});

	// A step done (or skipped, for the one that can be)
	app.post(STEP_PATH, (req, res) => {
		const body = req.body || {};
		// Done comes after the last real step, when there's nothing left to
		// do: it's still recorded (it clears Welcome and lets the device go)
		if (body.id !== "done" && !stillOn(res)) return;
		const step = gettingStarted.stepById(String(body.id || ""));
		if (!step) {
			res.status(400).json({ error: "There's no such step." });
			return;
		}
		// A step OmniCore checks for itself is only done when it is
		if (step.check && !step.check()) {
			res.status(409).json({ error: "This step isn't done yet." });
			return;
		}
		try {
			gettingStarted.record(step.id, { skipped: Boolean(body.skipped) });
			res.json({ ok: true });
		} catch (error) {
			res.status(400).json({ error: error.message });
		}
	});

	app.post(ALIVE_PATH, (req, res) => {
		gettingStarted.touch(req);
		res.json({ ok: true });
	});

	// The admin PIN and its recovery questions, made once, together; the
	// device making them is signed in
	app.post("/getting-started/pin", (req, res) => {
		if (!stillOn(res)) return;
		const body = req.body || {};
		// Without the questions only on a development build
		const without = body.skipQuestions === true && require("./version").isDevBuild();
		const result = auth.createAdmin(body.pin, body.questions, { withoutQuestions: without });
		if (result.error) {
			res.status(400).json(result);
			return;
		}
		auth.setSessionCookie(res, auth.createSession());
		res.json({ ok: true });
	});

	// How OmniCore is connected, in words
	app.get("/getting-started/wifi", async (req, res) => {
		if (!stillOn(res)) return;
		res.setHeader("Cache-Control", "no-store");
		let now = null;
		try {
			now = await require("./network-page").now();
		} catch (error) {
			now = null;
		}
		res.json(wifiWords(now));
	});

	app.post("/getting-started/location", (req, res) => {
		if (!stillOn(res)) return;
		writeSettings(locationFromBody(req.body));
		res.json({ ok: true });
	});

	// --- Updates: the same as Settings' About tab, from here
	app.post("/getting-started/updates/check", async (req, res) => {
		if (!stillOn(res)) return;
		const coreUpdater = require("./core-updater");
		const updateStore = require("./update-store");
		try {
			const status = await coreUpdater.checkForUpdate();
			if (!status) {
				updateStore.recordCheck({ updateAvailable: false });
				res.json({ line: "This is a development build, which doesn't update itself." });
				return;
			}
			updateStore.recordCheck({
				latestVersion: status.latestVersion,
				updateAvailable: status.updateAvailable,
				nextMajor: status.nextMajor
			});

			if (status.updateAvailable) {
				const readiness = await coreUpdater.applyReadiness();
				if (!readiness.ready) {
					res.json({ line: `OmniCore ${status.latestVersion} is out, but it can't be installed from here. ${readiness.reason}` });
					return;
				}
				if (!coreUpdater.currentProgress().busy) {
					coreUpdater.applyUpdate(status.latestVersion).catch((error) => {
						console.log(`  Core update from Getting Started failed: ${error.message}`);
					});
				}
				res.json({ installing: true, latestVersion: status.latestVersion });
				return;
			}

			if (status.nextMajor) {
				res.json({ nextMajor: status.nextMajor });
				return;
			}

			res.json({ line: `OmniCore ${status.currentVersion} is the newest. You're up to date.` });
		} catch (error) {
			updateStore.recordCheck({ error: error.message });
			res.status(502).json({ error: error.message });
		}
	});

	app.get("/getting-started/updates/progress", (req, res) => {
		res.setHeader("Cache-Control", "no-store");
		res.json(require("./core-updater").currentProgress());
	});

	app.get("/getting-started/updates/major", async (req, res) => {
		if (!stillOn(res)) return;
		const offer = await require("./major-offer").build();
		res.setHeader("Cache-Control", "no-store");
		res.status(offer.status).json(offer.body);
	});

	app.post("/getting-started/updates/major/apply", async (req, res) => {
		if (!stillOn(res)) return;
		const started = await require("./major-offer").start((req.body || {}).version);
		res.status(started.status).json(started.body);
	});
}

// The steps drawn in the device's own dark or light; from the Look step
// on, the page is drawn in the appearance profile (the black one OmniCore
// made at its first start, until a background is picked; an install's
// own from before, with its picture), since that's what the Look step
// changes and shows. Arriving at the Look step reloads the page into it.
const BEFORE_LOOK = ["welcome", "admin-pin", "wifi", "location", "updates"];

function ownLook(plan) {
	return !plan.some((id) => BEFORE_LOOK.includes(id));
}

// The pop-ups the Look step's Appearance tab opens (Change background,
// Choose a font): open, close, and closing on the dimmed area or Escape,
// the same as on Settings
const MODAL_SCRIPT = `
	function openModal(id) { document.getElementById(id).hidden = false; }
	function closeModal(id) { document.getElementById(id).hidden = true; }
	document.querySelectorAll("[data-close]").forEach(function (button) {
		button.addEventListener("click", function () { closeModal(button.dataset.close); });
	});
	document.querySelectorAll(".modal-backdrop").forEach(function (backdrop) {
		backdrop.addEventListener("click", function (event) {
			if (event.target === backdrop) backdrop.hidden = true;
		});
	});
	document.addEventListener("keydown", function (event) {
		if (event.key === "Escape") {
			document.querySelectorAll(".modal-backdrop").forEach(function (backdrop) { backdrop.hidden = true; });
		}
	});
`;

// The Wi-Fi step's words, from the Network page's look at the Wi-Fi
// (network-page.js now()): { line, note }
function wifiWords(now) {
	const later = "You can change the network any time in Settings, Network.";
	if (!now || !now.available) {
		return {
			line: "OmniCore is online.",
			note: (now && now.message ? now.message + " " : "") + "Its network is looked after by the system it runs on."
		};
	}
	if (now.card && now.card.connected) {
		const bars = Number(now.card.bars) || 0;
		const strength = bars >= 3 ? "a strong signal" : bars === 2 ? "a fair signal" : "a weak signal";
		return { line: `Connected to ${now.card.ssid}, with ${strength}.`, note: later };
	}
	if (now.cable) return { line: "Connected by cable.", note: later };
	return { line: "OmniCore is online.", note: later };
}

module.exports = { attach, wifiWords, ownLook, pinSheet, updatesSheet, modulesSheet, SHEETS, LOOK_PAGES, DASHBOARD_PAGES, STEP_PATH, ALIVE_PATH, ALIVE_MS };
