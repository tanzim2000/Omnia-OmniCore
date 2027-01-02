// core/ui-theme.js
// The "Default" UI — one shared stylesheet for every page OmniCore
// renders itself: admin faces (3xxx), the welcome face (4000), the
// setup wizard (3999), and input faces (5xxx).
//
// Internally "fallback", called "Default" anywhere a person sees it.
// See docs/planning/default-ui-architecture.md for the reasoning behind
// each element.
//
// This is NOT a dashboard theme and doesn't try to be — it knows
// nothing about rendering `text`/`pair`/`time`/`graphdata` content
// blocks. Dashboard faces (4001-4999) belong entirely to whichever
// theme they're running, and nothing in this file touches them.
//
// Before this existed, the same black-background/glass-button look was
// hand-written four separate times (fallback-page, admin-face,
// control-face, input-face-page) and had already drifted between them:
// different padding, different font sizes, one with a transition the
// others lacked. Everything here exists so that never happens again.
//
// EVERY PAGE, ONLY THESE ELEMENTS (since 2.0.0)
//
// No page OmniCore draws keeps a look of its own: every element a page
// needs is made here, described in docs/ui-elements.js, and reused by
// every page that needs one like it. test/central-theme.test.js checks
// it. The one exception is Face:1303 (the About face), which has its own.
// Things that carry their look onto a theme's page (the status drawer,
// the takeover, notifications, the page fade) are here too, in the
// overlay bundle near the end, since a theme's page doesn't load the rest.
//
// A BASE, AND MODIFIERS THAT ONLY ADD
//
// A variant of an element is always the element itself plus a modifier
// class that adds only what's different, never a copy of it:
//
//     .glass           the button
//     .glass.small     the same button, smaller
//
// <button class="glass small"> is a glass button first. Change .glass (its
// colour, its corners) and every small one changes with it; only the size
// stays the small one's own. Values two elements must share (a row's
// padding) are one variable used by both. Each entry in the catalogue says
// which base it builds on.

const { readSettings } = require("./settings-store");
const backdrop = require("./backdrop");
const pageMotion = require("./page-motion");

// ---------------------------------------------------------------------
// Light and dark (until 2.0.0's Appearance profiles)
//
// There is no Light or Dark mode any more. Before 2.0.0 each browser
// picked one (a cookie) or followed its device. Now the font colour picks
// the everyday colours: white text gets the dark set, black text the
// light set, and on the Default background that's black or Beige Cream.
// The cookie an older build left behind is simply never read.

// The system stack a fresh install uses, and the fallback behind any
// downloaded font — if a chosen font ever fails to load, the UI stays
// readable rather than falling back to something arbitrary.
const SYSTEM_FONT =
	'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

// Everything colour-ish lives here rather than being written inline
// anywhere. Two sets: "dark", for white text, and "light", for black
// text. The font colour picks one (see uiStyles).
// The page's own colour with nothing picked (Settings, Background,
// Default): pure black with white text and Beige Cream with black text,
// since the v2 test run. (For a while in v2 the dark set's was Artist's
// Charcoal, #37393e, which looked more grey than black. Before v2, black
// and a light grey.)
const DEFAULT_DARK = "#000000";
const DEFAULT_LIGHT = "#eedec5";

// The grain of frosted glass (since 2.0.0's lit glass): real frosted glass
// is never perfectly smooth. A small square of fine noise, grey, mostly
// see-through, repeated over every box. Drawn by the browser from this
// SVG (feTurbulence makes the noise), so there's no picture to download.
const GRAIN =
	"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E" +
	"%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E" +
	"%3CfeColorMatrix values='0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0.35 -0.17'/%3E%3C/filter%3E" +
	"%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

// The green button over a picture or a colour (see uiStyles): a green
// dark enough for white words on it (a contrast of about 5 to 1), and a
// little lighter when pointed at
const SOLID_GREEN = {
	fill: "#17803f",
	hover: "#1c9149",
	border: "rgba(134, 240, 178, 0.55)"
};

const PALETTES = {
	dark: {
		bg: DEFAULT_DARK,
		fg: "#fff",
		fgMuted: "rgba(255, 255, 255, 0.6)",
		glassBg: "rgba(255, 255, 255, 0.06)",
		glassBgHover: "rgba(255, 255, 255, 0.12)",
		glassBorder: "rgba(255, 255, 255, 0.15)",
		glassSheen: "rgba(255, 255, 255, 0.14)",
		glassSheenStrong: "rgba(255, 255, 255, 0.28)",
		// A real halo, not an elevation shadow -- research into working
		// examples showed rest-state glows commonly sit around 0.4-0.5
		// alpha, roughly double what a first guess tends to land on.
		glow: "rgba(255, 255, 255, 0.3)",
		glowStrong: "rgba(255, 255, 255, 0.55)",
		ambientA: "rgba(255, 255, 255, 0.05)",
		ambientB: "rgba(120, 160, 255, 0.05)",
		segmentBg: "rgba(255, 255, 255, 0.04)",
		segmentBorder: "rgba(255, 255, 255, 0.1)",

		// The light (since 2.0.0's lit glass): one light for the whole
		// page, up and to the left, the same as the wheel's drum. Every
		// box, button and field is lit by it the same way, so they look
		// like parts of one thing. See "The light" in the stylesheet.
		//   litFace        a box's bevel: lit along its top and left edges,
		//                  in shade along the bottom and right
		//   litRing        its edge: bright at the top left corner, where
		//                  the light hits, fading round the far sides
		//   litSheen       the soft shine where the light lands
		//   litShadowNear  the tight shadow just under a box
		//   litShadowFar   the wide soft one further out
		//   litRaised      a button: bevelled and casting a small shadow
		//   litPressed     a field: pressed into the glass, so its top
		//                  edge is in shade instead
		litFace: "inset 1px 1px 0 rgba(255, 255, 255, 0.2), inset -1px -1px 0 rgba(0, 0, 0, 0.3)",
		litRing: "linear-gradient(135deg, rgba(255, 255, 255, 0.8), rgba(255, 255, 255, 0.22) 18%, rgba(255, 255, 255, 0.05) 50%, rgba(255, 255, 255, 0.1) 82%, rgba(255, 255, 255, 0.28))",
		litSheen: "rgba(255, 255, 255, 0.13)",
		litShadowNear: "rgba(0, 0, 0, 0.22)",
		litShadowFar: "rgba(0, 0, 0, 0.32)",
		litRaised: "inset 1px 1px 0 rgba(255, 255, 255, 0.38), inset -1px -1px 0 rgba(0, 0, 0, 0.35), 1px 2px 3px rgba(0, 0, 0, 0.28), 3px 6px 12px rgba(0, 0, 0, 0.18)",
		litPressed: "inset 1px 2px 4px rgba(0, 0, 0, 0.38), inset -1px -1px 0 rgba(255, 255, 255, 0.14)",
		flash: "rgba(255, 255, 255, 0.35)",
		scrollThumb: "rgba(255, 255, 255, 0.2)",

		// A quieter border than the glass one, for things that group
		// content rather than invite a click
		border: "rgba(255, 255, 255, 0.12)",
		hoverSubtle: "rgba(255, 255, 255, 0.05)",
		inputBg: "rgba(255, 255, 255, 0.04)",
		// A recessed well (the corner map): lighter than the surface
		// around it, since on a dark background that's what reads as
		// sunken. A flat black value used everywhere regardless of
		// theme looked fine here by accident, then read as a muddy,
		// disabled-looking patch once the same value landed on a
		// light background.
		wellBg: "rgba(255, 255, 255, 0.05)",

		// Semantic colours. Without these as variables, every warning
		// and success message would stay dark-mode-coloured on a light
		// page, which is exactly the drift this refactor exists to stop.
		danger: "#ff6b6b",
		dangerText: "#ffd6d6",
		dangerBg: "rgba(70, 8, 8, 0.9)",
		dangerBorder: "rgba(255, 70, 70, 0.4)",
		successBg: "rgba(8, 46, 24, 0.9)",
		successBorder: "rgba(62, 214, 122, 0.4)",
		success: "#3ed67a",
		successHover: "#2ab264",
		successText: "#eafff2",

		// The green BUTTON ("Installed", "Go back") has its own colours,
		// separate from `success` above. `success` is also the colour of
		// "good" status text and of a switch that's turned on, and those
		// need to stay bright to read against black. Since v2 the button
		// is glass with a green tint and green words, see-through like
		// every other box and button, rather than a solid green block
		// that stood out from everything around it.
		successButton: "rgba(46, 196, 110, 0.16)",
		successButtonHover: "rgba(46, 196, 110, 0.26)",
		successButtonBorder: "rgba(62, 214, 122, 0.45)",
		successButtonText: "#86f0b2",
		successButtonShadow: "inset 1px 1px 0 rgba(255, 255, 255, 0.22), inset -1px -1px 0 rgba(0, 0, 0, 0.3), 1px 2px 3px rgba(0, 0, 0, 0.28), 3px 6px 12px rgba(0, 0, 0, 0.18)",

		disabled: "#2c2c2c",
		disabledText: "#545454"
	},
	light: {
		bg: DEFAULT_LIGHT,
		fg: "#111",
		fgMuted: "rgba(0, 0, 0, 0.55)",
		glassBg: "rgba(255, 255, 255, 0.75)",
		glassBgHover: "rgba(255, 255, 255, 0.95)",
		glassBorder: "rgba(0, 0, 0, 0.12)",
		glassSheen: "rgba(255, 255, 255, 0.9)",
		glassSheenStrong: "rgba(255, 255, 255, 1)",
		// A plain white glow disappears against a pale page the same
		// way it did on clickable boxes before that got fixed -- tinted dark/blue
		// instead, so it reads the same way a glow should: visible
		// against whatever's behind it.
		glow: "rgba(50, 60, 100, 0.22)",
		glowStrong: "rgba(50, 60, 100, 0.4)",
		ambientA: "rgba(120, 140, 255, 0.06)",
		ambientB: "rgba(255, 190, 120, 0.06)",
		segmentBg: "rgba(255, 255, 255, 0.7)",
		segmentBorder: "rgba(0, 0, 0, 0.08)",

		// The same light on Beige Cream: white where it's lit, a little
		// warm brown in the shade and the shadows, since grey shadows on
		// a cream page look dirty
		litFace: "inset 1px 1px 0 rgba(255, 255, 255, 0.95), inset -1px -1px 0 rgba(0, 0, 0, 0.06)",
		litRing: "linear-gradient(135deg, rgba(255, 255, 255, 1), rgba(255, 255, 255, 0.6) 18%, rgba(0, 0, 0, 0.05) 50%, rgba(0, 0, 0, 0.08) 82%, rgba(0, 0, 0, 0.12))",
		litSheen: "rgba(255, 255, 255, 0.5)",
		litShadowNear: "rgba(70, 50, 20, 0.12)",
		litShadowFar: "rgba(70, 50, 20, 0.16)",
		litRaised: "inset 1px 1px 0 rgba(255, 255, 255, 1), inset -1px -1px 0 rgba(0, 0, 0, 0.08), 1px 2px 3px rgba(70, 50, 20, 0.14), 3px 6px 12px rgba(70, 50, 20, 0.1)",
		litPressed: "inset 1px 2px 4px rgba(70, 50, 20, 0.16), inset -1px -1px 0 rgba(255, 255, 255, 0.8)",
		flash: "rgba(0, 0, 0, 0.15)",
		scrollThumb: "rgba(0, 0, 0, 0.25)",

		border: "rgba(0, 0, 0, 0.12)",
		hoverSubtle: "rgba(0, 0, 0, 0.04)",
		inputBg: "rgba(255, 255, 255, 0.9)",
		// Darker than the surface around it here, for the same reason
		// the dark-mode value goes lighter: whichever direction reads
		// as sunken against that particular background.
		wellBg: "rgba(0, 0, 0, 0.06)",

		// Darker than their dark-mode counterparts on purpose: the same
		// red that reads clearly against black is far too pale to read
		// against a near-white page.
		danger: "#c0392b",
		dangerText: "#7a1c12",
		dangerBg: "rgba(255, 235, 233, 0.95)",
		dangerBorder: "rgba(192, 57, 43, 0.35)",
		successBg: "rgba(230, 250, 238, 0.95)",
		successBorder: "rgba(31, 154, 83, 0.35)",
		success: "#1f9a53",
		successHover: "#177a41",
		successText: "#0c3d22",

		// The green button with black text is flat: one lighter green,
		// white text, no bevel. The glossy version went a heavy dark
		// green here, with dark text that was hard to read. Since the
		// lit glass it casts the same small shadow as every button.
		successButton: "rgba(31, 154, 83, 0.14)",
		successButtonHover: "rgba(31, 154, 83, 0.22)",
		successButtonBorder: "rgba(31, 154, 83, 0.45)",
		successButtonText: "#17733e",
		successButtonShadow: "1px 2px 3px rgba(70, 50, 20, 0.14), 3px 6px 12px rgba(70, 50, 20, 0.1)",

		disabled: "#d6d6d8",
		disabledText: "#9a9a9e"
	}
};

// A chosen font is downloaded and served by OmniCore itself rather than
// pulled from Google's CDN on every page load — so the admin UI stays
// usable with no internet at all. See the font route in admin-face.js.
function fontStack(settings) {
	if (!settings.uiFontFamily) {
		return SYSTEM_FONT;
	}

	// The downloaded family first, the system stack behind it — a font
	// that failed to download leaves a readable page, not a broken one.
	return `"${settings.uiFontFamily}", ${SYSTEM_FONT}`;
}

// The @font-face rule for a downloaded font, or nothing at all when
// the install is still on the system font.
function fontFace(settings) {
	if (!settings.uiFontFamily) {
		return "";
	}

	// The address carries a number that changes with every font saved, so
	// picking another font is a new address and a browser can't keep
	// drawing the old one. Required here, not at the top, so this file
	// stays free of the font service until a font is actually in use.
	const version = require("./font-service").installedFontVersion();

	return `
	@font-face {
		font-family: "${settings.uiFontFamily}";
		src: url("/ui-font.woff2?v=${version}") format("woff2");
		font-display: swap;
	}`;
}

// One palette as CSS variables. Written once here so the light and dark
// copies can't drift apart when a colour is added.
function paletteVariables(active) {
	return `
		--bg: ${active.bg};
		--fg: ${active.fg};
		--fg-muted: ${active.fgMuted};

		--glass-bg: ${active.glassBg};
		--glass-bg-hover: ${active.glassBgHover};
		--glass-border: ${active.glassBorder};
		--glass-sheen: ${active.glassSheen};
		--glass-sheen-strong: ${active.glassSheenStrong};
		--glow: ${active.glow};
		--glow-strong: ${active.glowStrong};

		/* Segments: the boxes every page is built from. See .segment
		   below. Frosted glass since v2: --segment-blur blurs whatever
		   is behind a segment, by --glass-blur (Settings, Background and
		   glass), and lifts its colour a little over a picture
		   (--glass-saturate). The glass values come after these, from
		   glassVariables in backdrop.js. */
		--segment-bg: ${active.segmentBg};
		--segment-border: ${active.segmentBorder};
		--segment-blur: blur(var(--glass-blur)) saturate(var(--glass-saturate));

		/* The light: see the palettes and "The light" below. --lit-drop
		   is a box's two shadows. */
		--lit-face: ${active.litFace};
		--lit-ring: ${active.litRing};
		--lit-sheen: radial-gradient(130% 70% at 8% 0%, ${active.litSheen}, transparent 60%);
		--lit-raised: ${active.litRaised};
		--lit-pressed: ${active.litPressed};
		--lit-drop: 2px 3px 4px ${active.litShadowNear}, 10px 18px 42px ${active.litShadowFar};
		--grain: ${GRAIN};

		--flash: ${active.flash};
		--scroll-thumb: ${active.scrollThumb};

		--border: ${active.border};
		--hover-subtle: ${active.hoverSubtle};
		--input-bg: ${active.inputBg};
		--well-bg: ${active.wellBg};

		--danger: ${active.danger};
		--danger-text: ${active.dangerText};
		--danger-bg: ${active.dangerBg};
		--danger-border: ${active.dangerBorder};
		--success-bg: ${active.successBg};
		--success-border: ${active.successBorder};
		--success: ${active.success};
		--success-hover: ${active.successHover};
		--success-text: ${active.successText};
		--success-button: ${active.successButton};
		--success-button-hover: ${active.successButtonHover};
		--success-button-border: ${active.successButtonBorder};
		--success-button-text: ${active.successButtonText};
		--success-button-shadow: ${active.successButtonShadow};
		--disabled: ${active.disabled};
		--disabled-text: ${active.disabledText};

		--ambient-a: ${active.ambientA};
		--ambient-b: ${active.ambientB};
	`;
}

// Over a picture or a colour: what changes with the font colour. Only
// colours that are the text's own, drawn straight on the glass (the text,
// its grey, a red or green word or icon, a green button's word); all the
// rest (every fill, edge, sheen, input box and track) is the dark set's
// glass, the same whatever the font colour.
const TEXT_COLOURS = ["fg", "fgMuted", "danger", "success", "successButtonText"];

// The palette over a picture or a colour, for white text ("dark") or
// black text ("light")
function overPicturePalette(set) {
	const palette = { ...PALETTES.dark };
	for (const key of TEXT_COLOURS) palette[key] = PALETTES[set][key];
	return palette;
}

// Just the text's own colours for white text ("dark") or black text
// ("light"), as CSS variables: fgMuted is --fg-muted, and so on
function textColourVariables(set) {
	return TEXT_COLOURS.map((key) => `--${key.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase())}: ${PALETTES[set][key]};`).join(" ");
}

// The few rules that differ between the two sets beyond their colours.
// `light` picks which set. `scope` goes in front of each rule, for the
// copy kept under .font-white or .font-black on the Default background
// (see uiStyles).
function setRules(light, scope) {
	const at = scope || "";
	if (light) {
		return `
	/* Black text on Beige Cream: a clickable segment lifts slightly
	   rather than glowing -- a glow reads as nothing against a pale
	   background. */
	${at}.segment.clickable:hover,
	${at}.segment.clickable:focus-visible {
		transform: scale(1.02);
		box-shadow:
			var(--lit-face),
			var(--lit-drop),
			0 0 0 1px transparent,
			0 0 32px transparent,
			0 0 70px transparent;
		background-color: var(--glass-bg-hover);
	}

	/* A pop-up's shade: see .modal */
	${at}.modal { --modal-shade: rgba(255, 255, 255, 0.4); }`;
	}

	return `
	/* White text: a clickable segment glows rather than moving --
	   motion is unnecessary when light alone reads clearly against
	   black. Values taken from working reference examples rather than
	   a first guess: a visible glow sits close to 0.5 alpha at its
	   core, not 0.1-0.25. */
	${at}.segment.clickable:hover,
	${at}.segment.clickable:focus-visible {
		transform: none;
		box-shadow:
			var(--lit-face),
			var(--lit-drop),
			0 0 0 1px rgba(255, 255, 255, 0.55),
			0 0 32px rgba(255, 255, 255, 0.45),
			0 0 70px rgba(255, 255, 255, 0.2);
		background-color: var(--glass-bg-hover);
	}

	/* A pop-up's shade: see .modal */
	${at}.modal { --modal-shade: rgba(8, 10, 14, 0.4); }`;
}

// Which everyday colours the pages have now: "dark" (white text) or
// "light" (black text), from the font colour (backdrop.js glassFor)
function colourSet(settings) {
	return backdrop.glassFor(settings || readSettings()).set;
}

// The colour a page fades in from and out to (page-motion.js): Beige
// Cream with black text on the Default background, black otherwise
function curtainColour(settings, set) {
	const given = settings || readSettings();
	return !backdrop.hasBackdrop(given) && (set || colourSet(given)) === "light" ? DEFAULT_LIGHT : DEFAULT_DARK;
}

// Everything above, plus the components, as one stylesheet. Pages drop
// this into a <style> tag rather than each writing their own CSS.
//
// Which colours it carries:
//   - options.forceSet ("dark" / "light") wins. Used for the docs site,
//     which shows both, and the takeover's Manual Setup, which is always
//     white on dark glass.
//   - otherwise the font colour's set (colourSet).
// The Settings pages' elements (admin-face.js draws the pages): the page
// and its bento, the docked page, inset strips, the mode previews, a face's
// page, the update boxes and release notes, rows, Location, Place search
// and Saved keys, the major version box, the Background and glass pickers
// (the preview, the colour wheel, tint chips) and the Marketplace. At the very end of uiStyles, in
// the order they had when they were admin-face.js's own, so nothing
// changes which rule wins. (Written after SETTINGS_HOME_CSS below, which
// they read nothing from.)
function settingsPagesCss() {
	return `	/* ---------------------------------------------------------------
	   Settings page — every page on the admin face (port 3000) is a
	   column down the middle of the screen: body.settings-page, its
	   boxes in a .bento. Links on it are plain text, in the text colour.
	   :where() keeps these as easy to override as plain "body" and "a"
	   rules, which is what they were before 2.0.0's central theme.
	   --------------------------------------------------------------- */
	body:where(.settings-page) {
		min-height: 100vh;
		padding: 3em 1.5em;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 28px;
	}

	/* The sign-in and setup screens, and short pages like Security and
	   Factory reset, centre vertically. "safe" falls back to top-aligned
	   if content is ever taller than the screen, so nothing gets cut off
	   with no way to scroll to it. */
	body.centered { justify-content: safe center; }

	/* ---------------------------------------------------------------
	   Settings bento.

	   Everything on one screen with nothing hidden behind a tab or a
	   scroll: the page has four sections and two links, which is small
	   enough to just show. Tabs would add state to manage and a click
	   before reaching anything, to solve a problem this page does not
	   currently have. If Settings ever outgrows one screen, tabs layer
	   on top of this without rebuilding it.

	   Portrait is the same segments in one column -- not a second design.
	   --------------------------------------------------------------- */
	/* Scales with the viewport rather than a single fixed number, so a
	   wide window doesn't leave a large stripe of unused space either
	   side -- but still capped, so a genuinely ultrawide monitor
	   doesn't stretch a description line edge-to-edge or leave a
	   segment looking like mostly empty space. */
	.bento { width: 100%; max-width: clamp(62em, 70vw, 90em); display: flex; flex-direction: column; gap: 14px; }

	.bento-row { display: grid; gap: 14px; grid-template-columns: 1fr; }

	/* A face's theme page (unreleased, after 2.0.2). The page scrolls as
	   any page does, and some things float in place while the settings
	   go by under them.

	   Landscape: .theme-side on the left (the copy of the face and the
	   theme's name) floats where it is; .theme-main on the right (the
	   settings in boxes, in .masonry columns) scrolls with the page.

	   Portrait (or too narrow for two columns): one column, the copy of
	   the face floating at the top. The name's box scrolls away with the
	   settings, or they'd have a sliver of the screen.

	   Save (.floating-save) floats at the bottom either way, as the Back
	   button does, with room left under the last box to scroll it clear.
	   Wider than a .bento, since there's more side by side. */
	.theme-layout {
		width: 100%;
		max-width: clamp(62em, 92vw, 120em);
		margin: 0 auto;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 14px;
		align-items: start;
		padding-bottom: 6em;
	}

	.theme-side, .theme-main { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
	.theme-main .masonry, .theme-main .masonry-column { gap: 14px; }
	.theme-main .segment .field:last-child { margin-bottom: 0; }

	@media (orientation: portrait), (max-width: 56em) {
		.theme-side { display: contents; }
		.theme-layout .face-preview { position: sticky; top: 0.75em; z-index: 3; }
	}

	@media (orientation: landscape) and (min-width: 56em) {
		.theme-layout { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); }
		.theme-side { position: sticky; top: 3em; z-index: 3; }
	}

	/* "translate" rather than "transform", so the Save button's own shake
	   (.failed) doesn't knock it off the middle */
	.floating-save {
		position: fixed;
		left: 50%;
		bottom: 1.25em;
		translate: -50% 0;
		z-index: 20;
		width: min(26em, calc(100vw - 11em));
		min-height: 3.2em;
	}

	/* The copy of the face: the face's own page in a frame, drawn at
	   1920 x 1080 and scaled to the box's width (--preview-scale, which
	   the page keeps up to date). Only to look at: a click goes nowhere.
	   On the face's theme page it shows the settings as they change,
	   before they're saved. */
	.face-preview {
		position: relative;
		aspect-ratio: 16 / 9;
		padding: 0;
		overflow: hidden;
		flex-shrink: 0;
	}

	/* A copy of a face whose theme can be edited is a link into the
	   Advanced Editor: it dims on hover (or keyboard focus) and says so,
	   with the same .change-label as Settings' Background box ("Edit" in
	   its corner on a touch screen) */
	.face-preview.editable { display: block; cursor: pointer; color: inherit; text-decoration: none; }
	.face-preview.editable:focus-visible { outline: 2px solid var(--glow-strong); outline-offset: 2px; }
	.face-preview .change-label { inset: 0; border-radius: inherit; z-index: 1; }
	.face-preview.editable:hover .change-label,
	.face-preview.editable:focus-visible .change-label { opacity: 1; }
	@media (hover: none) {
		.face-preview .change-label { inset: 0.6em 0.6em auto auto; }
		.face-preview .change-label::before { content: "Edit"; }
	}

	.face-preview iframe {
		position: absolute;
		top: 0;
		left: 0;
		width: 1920px;
		height: 1080px;
		border: 0;
		transform-origin: 0 0;
		transform: scale(var(--preview-scale, 0.3));
		pointer-events: none;
	}

	/* The boxes and their headings are .segment, from ui-theme.js. Only
	   how a description sits inside one is particular to the settings
	   pages. */
	:where(.settings-page) .segment .lede { margin: 0 0 14px 0; }

	/* A box's heading, or a line, with room under it: for one followed
	   by a list, rows or a form rather than a line of text */
	.segment .spaced { margin-bottom: 14px; }

	/* Mode picker: miniature screens rather than a switch, so the
	   choice shows what it actually looks like instead of naming it (a
	   face's notifications, Dark or Light) */
	.mode-previews { display: flex; gap: 10px; }

	.mode-preview {
		flex: 1;
		cursor: pointer;
		border-radius: 0.625em;
		border: 1px solid var(--segment-border);
		padding: 0.5em;
		text-align: center;
		transition: border-color 0.2s ease;
	}

	.mode-preview.active { border: 2px solid var(--fg-muted); padding: 0.4375em; }
	.mode-preview-label { font-size: 0.78em; color: var(--fg-muted); margin-top: 8px; }
	.mode-preview.active .mode-preview-label { color: var(--fg); font-weight: 600; }

	.mode-screen { border-radius: 0.3125em; height: 64px; padding: 0.5em; text-align: left; }
	.mode-screen span { display: block; border-radius: 0.125em; margin-bottom: 5px; }

	/* The little screen in each: a notification's colour (.note-dark,
	   .note-light), and a few lines of "text": a heading line, then
	   shorter, fainter lines. (The page's own Dark, Light and Device
	   screens went with Appearance Mode in 2.0.0.) */
	.mode-screen.note-dark { background: #0c0d10; }
	.mode-screen.note-light { background: #e5e7eb; }
	.mode-screen .line { width: 70%; height: 4px; }
	.mode-screen .line.head { width: 40%; height: 5px; }
	.mode-screen .line.mid { width: 55%; }
	.mode-screen.note-dark > .line { background: rgba(255, 255, 255, 0.3); }
	.mode-screen.note-dark > .line.head { background: rgba(255, 255, 255, 0.8); }
	.mode-screen.note-light > .line { background: #9ca3af; }
	.mode-screen.note-light > .line.head { background: #4b5563; }

	/* On a full-width row two previews would stretch into long strips;
	   kept to the size they are in a half-width box */
	.narrow-previews { max-width: 24em; }


	/* An inset strip inside a segment: the detected location, the current
	   font. Reads as "this is a value, not a control". */
	.inset {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		background: var(--input-bg);
		border: 1px solid var(--segment-border);
		border-radius: 0.625em;
		padding: 0.6875em 0.875em;
	}

	/* Without flex-basis a flex item won't shrink past its own content's
	   natural width by default -- backwards here, since the long value
	   is exactly the thing that should take the available space and
	   wrap sensibly, not get squeezed into a few characters per line
	   while the short button sits at whatever width is left over.
	   min-width: 0 is what actually lets it shrink at all; flex-basis
	   0 is what lets it grow to fill the row rather than sizing to its
	   unwrapped content first. */
	.inset-text { flex: 1 1 0; min-width: 0; }

	/* A small button at the end of the strip (Refresh, Change) */
	.inset > .glass { flex-shrink: 0; padding: 0.641em 1.1218em; font-size: 0.78em; }

	/* Typography: the heading and its note on the left, the size stepper
	   on the right; under them, two strips side by side, Font colour's
	   and the font's (.type-row). On a narrow screen the stepper drops
	   under the note rather than squeezing it (flex-wrap, and the text
	   keeps at least 12em), and the font's strip under the colour's. */
	.type-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px 14px;
		margin-bottom: 14px;
	}
	.type-head-text { flex: 1 1 12em; min-width: 0; }
	.type-head-text .hint { margin: 0; }
	.type-head .stepper { flex-shrink: 0; }
	.type-row { display: flex; flex-wrap: wrap; align-items: stretch; gap: 10px 14px; }
	.type-row > .inset { flex: 1 1 14em; min-width: 0; }

	/* Font colour's two choices, in its strip: "Aa" in white and in black,
	   each on a piece of the background (--swatch-picture: a picture's
	   address or a colour) at its brightness, through the real glass (its
	   fill, then the tint with the Dim), so it shows how that colour reads
	   before it's picked. The one picked has a ring in the text's colour. */
	.font-swatches { display: flex; gap: 0.5em; flex-shrink: 0; }
	.font-swatch {
		position: relative;
		width: 3.2em;
		height: 2.4em;
		padding: 0;
		border: 1px solid var(--glass-border);
		border-radius: 0.6em;
		overflow: hidden;
		background: none;
		font-family: inherit;
		font-size: 1em;
		cursor: pointer;
		transition: box-shadow 0.2s ease;
	}
	.font-swatch::before,
	.font-swatch::after { content: ""; position: absolute; inset: 0; }
	/* The piece of background is clipped to the button itself: a blurred
	   layer can otherwise be drawn a little past a rounded corner by some
	   browsers, a dark line along the top */
	.font-swatch::before {
		background: var(--swatch-picture, var(--bg)) center / cover;
		filter: brightness(var(--backdrop-brightness, 1)) blur(2px);
		clip-path: inset(0);
	}
	/* Over a colour: brighter by white laid over it, as the colour behind
	   the page is (.omni-colour) */
	.font-swatches.on-colour .font-swatch::before {
		background:
			linear-gradient(rgba(255, 255, 255, var(--colour-lift, 0)), rgba(255, 255, 255, var(--colour-lift, 0))),
			var(--swatch-picture, var(--bg));
		filter: brightness(var(--colour-brightness, 1));
	}
	.font-swatch::after {
		background-color: var(--segment-bg);
		background-image: linear-gradient(var(--glass-tint, transparent), var(--glass-tint, transparent));
	}
	.font-swatch > span {
		position: relative;
		z-index: 1;
		font-size: 1.3em;
		line-height: 1;
	}
	.font-swatch.white-text > span { color: #fff; }
	.font-swatch.black-text > span { color: #111; font-weight: 600; }
	.font-swatch.active { box-shadow: 0 0 0 2px var(--fg); }
	.font-swatch:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--glow-strong); }
	.font-swatch.active:focus-visible { box-shadow: 0 0 0 2px var(--fg), 0 0 0 4px var(--glow-strong); }

	.inset-label { font-size: 0.7em; color: var(--fg-muted); }
	.inset-value { font-size: 0.85em; margin-top: 2px; }
	/* The coordinates after a place's name: a little apart, quieter, kept
	   together */
	.inset-value .coords { margin-left: 1.25em; color: var(--fg-muted); white-space: nowrap; }



	/* Landscape: width against height rather than a pixel threshold.
	   A phone can report more CSS pixels than an old desktop monitor,
	   so any fixed number would misjudge real devices in both
	   directions. */
	@media (orientation: landscape) {
		.bento-row.two { grid-template-columns: 1.3fr 1fr; }
		.bento-row.three { grid-template-columns: 1fr 1fr 1fr; }
	}

	/* A narrow bento, for a page that is one short form and nothing
	   else: signing in, "not found". The same segments, just not stretched
	   across a wide screen. */
	.bento.narrow { max-width: 28em; }

	/* Two segments side by side are as tall as the taller one. Lined up at
	   the top rather than stretched, a short segment next to a long form
	   would otherwise be mostly empty space. */
	.bento-row.top { align-items: start; }

	/* Two or more segments stacked in one column of a .bento-row, so a
	   column can hold a pair of segments beside one taller one (a face's
	   page: its facts and its links on the left, its name on the right) */
	.bento-column { display: flex; flex-direction: column; gap: 14px; min-width: 0; }

	/* A face's page: two columns that end level. The grid stretches
	   both columns to the taller one's height, and the last box in each
	   takes up the difference, so neither column ends short. */
	.face-columns > .bento-column > :last-child { flex: 1; }

	/* Manage resources: the Widgets and Theme buttons, a little taller
	   than an ordinary row so the box holds its own beside the facts */
	.resources a.row { padding-top: 1.4em; padding-bottom: 1.4em; }

	/* Notifications on a face's page: the Dark and Light buttons fill
	   the box's height, so a box stretched to line up with its
	   neighbour has no empty band under them. They keep their usual
	   width (narrow-previews) and sit in the middle of the box. */
	.note-segment { display: flex; flex-direction: column; }
	.note-segment .mode-previews { flex: 1; width: 100%; margin: 0 auto; }
	.note-segment .mode-preview { display: flex; flex-direction: column; }
	.note-segment .mode-screen { flex: 1; height: auto; min-height: 64px; }

	/* Manage resources and This face, one pair of boxes (since v1.19.8).
	   This face has no heading, only Open face and Delete face.

	   Portrait (a phone held upright): the boxes stack, This face first,
	   straight under the face's facts, its buttons side by side.

	   Landscape: the boxes sit side by side, This face on the right and
	   narrower, its buttons stacked and filling its whole height, so the
	   pair ends level with Manage resources. */
	.resource-pair { display: grid; gap: 14px; grid-template-columns: 1fr; }
	.resource-pair > .segment { min-width: 0; }
	.face-actions { order: -1; display: flex; flex-direction: column; }
	.face-buttons { display: flex; gap: 0.6em; flex: 1; }
	.face-buttons > button { flex: 1; white-space: nowrap; }
	.face-actions .status { margin: 0.6em 0 0 0; }

	@media (orientation: landscape) {
		.resource-pair { grid-template-columns: 1.45fr 1fr; }
		.face-actions { order: 0; }
		.face-buttons { flex-direction: column; gap: 10px; }

		/* A phone held sideways leaves this box narrow: less padding at
		   the sides, so "Delete face" still fits on one line */
		.face-buttons > button { padding-left: 0.5em; padding-right: 0.5em; min-width: 0; }
	}

	/* A segment's last row shouldn't leave a gap under itself */
	.segment > a.row:last-child { margin-bottom: 0; }


	/* Everything a segment does at the end of a form: Save and its message,
	   and anything after it, with even space between them */
	.segment-actions { display: flex; flex-direction: column; gap: 12px; }

	/* The capsule (.dock, from the shared theme) at the foot of a page,
	   centred under the segments, with the page's status line under it */
	.page-dock {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75em;
		margin: 1.5em auto 0;
	}

	.page-dock .status { margin: 0; text-align: center; }

	/* ---------------------------------------------------------------
	   A docked page (since v1.19.9): a widget's page.

	   The page is exactly the height of the window and never scrolls
	   itself, the same as the setup wizard. The Save | Remove capsule
	   is always at the bottom, and whatever is too long scrolls inside
	   its own box instead of pushing the capsule off the screen.

	   Landscape: the widget's Settings box scrolls inside itself, and
	   the column beside it (the theme's box and Refresh) scrolls on its
	   own if it ever has to.

	   Portrait (a phone held upright): the boxes are stacked, so the
	   whole stack scrolls as one, between the name and the capsule.
	   --------------------------------------------------------------- */
	html:has(body.docked) { height: 100%; }

	body.docked {
		height: 100vh;
		height: 100dvh;
		min-height: 0;
		overflow: hidden;
		box-sizing: border-box;
		padding-bottom: 1.5em;
		gap: 1.25em;
	}

	body.docked .bento { flex: 1 1 auto; min-height: 0; }

	/* The widget's name and description never shrink away */
	body.docked .bento > .segment:first-child { flex-shrink: 0; }

	body.docked .bento > .bento-row { flex: 1 1 auto; min-height: 0; }

	body.docked .page-dock { flex-shrink: 0; margin: 0 auto; }

	/* Thin, quiet scrollbars, like the wizard's */
	body.docked .bento > .bento-row,
	body.docked .bento-column,
	body.docked .bento-column > .segment {
		scrollbar-width: thin;
		scrollbar-color: var(--scroll-thumb) transparent;
	}

	body.docked .bento > .bento-row::-webkit-scrollbar,
	body.docked .bento-column::-webkit-scrollbar,
	body.docked .bento-column > .segment::-webkit-scrollbar { width: 8px; }

	body.docked .bento > .bento-row::-webkit-scrollbar-thumb,
	body.docked .bento-column::-webkit-scrollbar-thumb,
	body.docked .bento-column > .segment::-webkit-scrollbar-thumb {
		background: var(--scroll-thumb);
		border-radius: 0.25em;
	}

	@media (orientation: portrait) {
		body.docked .bento > .bento-row { overflow-y: auto; align-content: start; }
	}

	@media (orientation: landscape) {
		/* One row as tall as the space left, so the columns have a real
		   height to fill and to scroll within */
		body.docked .bento > .bento-row {
			grid-template-rows: minmax(0, 1fr);
			align-items: stretch;
		}

		body.docked .bento-column { min-height: 0; }

		/* The widget's own Settings box: the first box of the first column */
		body.docked .bento-row > .bento-column:first-child > .segment:first-child {
			flex: 1 1 auto;
			min-height: 0;
			overflow-y: auto;
		}

		/* The theme's box and Refresh, beside it */
		body.docked .bento-row.two > .bento-column:last-child { overflow-y: auto; }
	}

	/* A phone held sideways has very little height: less space above
	   and between, so the widget's settings get as much as possible */
	@media (orientation: landscape) and (max-height: 32em) {
		body.docked { gap: 0.75em; }
		body.docked .bento { gap: 0.75em; }

		/* Unless the Back button is top left: then the room above is
		   what keeps it off the widget's name (ui-theme.js) */
		body.docked:not(:has(> .floating.top-left)) { padding-top: 1em; }
	}

	/* The Back button bottom right. Every other page keeps room under
	   itself for the button (ui-theme.js), so its last box never ends
	   up underneath. A docked page doesn't need that: the capsule is
	   always at the bottom, level with the button, so the room would
	   just be a gap under it. */
	body.docked:has(> .floating.bottom-right) { padding-bottom: 1.5em; }

	/* On a phone held upright, or any narrow window, the capsule spans
	   the screen and would sit under the button, so it leaves room for
	   the button on its right instead. Wider, the capsule is a settled
	   width in the middle and never reaches the corner. */
	@media (orientation: portrait), (max-width: 42em) {
		/* No auto margins here: they would stop the stretch and shrink
		   the capsule to the width of its two words */
		body.docked.back-br .page-dock {
			align-self: stretch;
			margin: 0;
			padding-right: calc(3.4em + 0.75em);
			box-sizing: border-box;
		}

		body.docked.back-br .page-dock .dock { width: 100%; }
	}

	/* The colour box's pop-up (pickColour in DIALOG_SCRIPT): a .modal
	   with the same .wheel-row as Appearance's Background, a little wider
	   so the wheel and its side sit side by side */
	.colour-dialog { max-width: 36em; }

	/* ---------------------------------------------------------------
	   The Save button (unreleased, after 2.0.2): any button saved
	   through omniSave() (CONTROLS_SCRIPT) is a .save-button, whatever
	   it looks like otherwise. Saving, it spins (.saving); saved, it
	   turns green with a tick drawn in (.saved); failed, it shakes red
	   (.failed). Then it turns back into Save, or goes back a page.
	   .save-said is the line a screen reader hears it on, out of sight.
	   --------------------------------------------------------------- */
	.save-button {
		transition: background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease, box-shadow 0.3s ease;
	}

	.save-face {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45em;
	}

	.save-button.saving { cursor: progress; }

	.save-button.saving .save-face::before {
		content: "";
		width: 0.95em;
		height: 0.95em;
		box-sizing: border-box;
		border-radius: 50%;
		border: 2px solid currentColor;
		border-right-color: transparent;
		animation: save-spin 0.7s linear infinite;
	}

	/* button. so a saved or failed state outranks a button's own look
	   (the glossy green ones, the dock's sections) */
	button.save-button.saved {
		background: color-mix(in srgb, var(--success) 30%, var(--glass-bg));
		border-color: color-mix(in srgb, var(--success) 65%, transparent);
		box-shadow: 0 0 24px color-mix(in srgb, var(--success) 35%, transparent);
	}

	.save-button.saved .save-face { animation: save-pop 0.35s ease-out; }

	.save-tick { width: 1.15em; height: 1.15em; }
	.save-tick path { stroke-dasharray: 24; stroke-dashoffset: 24; animation: save-draw 0.35s 0.05s ease-out forwards; }

	button.save-button.failed {
		background: color-mix(in srgb, var(--danger) 26%, var(--glass-bg));
		border-color: color-mix(in srgb, var(--danger) 60%, transparent);
		animation: save-shake 0.42s ease-in-out;
	}

	@keyframes save-spin { to { transform: rotate(360deg); } }
	@keyframes save-draw { to { stroke-dashoffset: 0; } }
	@keyframes save-pop { 0% { transform: scale(0.9); } 60% { transform: scale(1.06); } 100% { transform: scale(1); } }
	@keyframes save-shake {
		0%, 100% { transform: translateX(0); }
		20% { transform: translateX(-6px); }
		40% { transform: translateX(6px); }
		60% { transform: translateX(-4px); }
		80% { transform: translateX(4px); }
	}

	@media (prefers-reduced-motion: reduce) {
		.save-button.saving .save-face::before { animation-duration: 2s; }
		.save-button.saved .save-face, .save-button.failed { animation: none; }
		.save-tick path { animation: none; stroke-dashoffset: 0; }
	}

	.save-said {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}

	/* A page whose only action is one button: it sits where the capsule
	   would, at the same width, but keeps the ordinary glass button's
	   shape -- a capsule with one section in it would just be a pill */
	.dock-button { width: calc(100vw - 3em); max-width: 26em; }

	@media (orientation: landscape) {
		.dock-button { width: 30em; max-width: 30em; }
	}

	/* Settings' About tab while an update is being installed: one line
	   saying what's happening, one quieter line under it saying what to
	   expect. The dot pulses while something is still going on. */
	.update-progress {
		display: flex;
		gap: 12px;
		align-items: flex-start;
		background: var(--input-bg);
		border: 1px solid var(--segment-border);
		border-radius: 0.625em;
		padding: 0.875em;
		margin-top: 14px;
	}

	.update-progress-dot {
		flex: none;
		width: 10px;
		height: 10px;
		margin-top: 5px;
		border-radius: 50%;
		background: var(--fg-muted);
	}

	.update-progress.working .update-progress-dot { animation: update-pulse 1.2s ease-in-out infinite; }
	.update-progress.good .update-progress-dot { background: var(--success); }
	.update-progress.bad .update-progress-dot { background: var(--danger); }

	@keyframes update-pulse {
		0%, 100% { opacity: 0.25; }
		50% { opacity: 1; }
	}

	.update-progress strong { display: block; font-size: 0.95em; }
	.update-progress .hint { margin: 4px 0 0 0; }
	.update-progress .glass { margin-top: 12px; }



	:where(.settings-page) a { color: var(--fg); text-decoration: none; }

	.row {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 0.875em 1.25em;
		border: 1px solid var(--border);
		border-radius: 0.75em;
		margin-bottom: 10px;
	}

	.row span { opacity: 0.55; font-size: 13px; }

	/* A row you can click (a face in the list, Widgets and Theme on a
	   face's page) is a glass button (.glass in ui-theme.js), laid out
	   as a row: the same glow, fade and press as every other button.
	   Before v2 it had its own copy of the look, which only turned grey
	   on hover. */
	.row.glass { border-color: var(--glass-border); }



	/* The About tab: Check now and Update now side by side */
	.update-buttons { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
	.update-buttons { align-items: center; }
	.update-buttons .glass-block { flex: 1 1 12em; width: auto; margin: 0; }
	.update-buttons + .hint, .update-buttons > .glass-block + .hint { flex-basis: 100%; }

	/* Its release notes: each part side by side when there's room */
	.notes-body { display: grid; grid-template-columns: repeat(auto-fit, minmax(20em, 1fr)); gap: 1.5em; }
	.notes-part h3 { margin: 0 0 0.6em; font-size: 1em; }

	/* The OmniCore box is a link to System info: its heading with an
	   arrow, then its facts */
	.about-box { display: block; color: var(--fg); text-decoration: none; }
	.about-box-head { display: flex; align-items: center; justify-content: space-between; gap: 1em; }
	.about-box-head svg { color: var(--fg-muted); flex: none; }
	.about-box-head + .fact { border-top: 0; }

	/* The release notes take the room left under the two boxes above
	   (the second row of the sideways grid, settings-home.js) and scroll
	   inside it, each part on its own. A phone held upright scrolls as
	   usual. */
	@media (min-width: 42.01em) {
		html.home-tabs .release-notes {
			align-self: stretch;
			display: flex;
			flex-direction: column;
			min-height: 0;
		}
		html.home-tabs .notes-body { flex: 1; min-height: 0; grid-auto-rows: minmax(0, 100%); overflow-y: auto; }
		html.home-tabs .notes-part { display: flex; flex-direction: column; min-height: 0; }
		html.home-tabs .notes-part .changelog { flex: 1; min-height: 0; max-height: none; }
	}

	/* Location Service's own boxes, under "Set it myself" */
	.location-manual { margin-top: 14px; }

	/* ---------------------------------------------------------------
	   The Location page (unreleased, after 2.0.2): three columns on one
	   screen, nothing to scroll (body.location-page, .location-layout).

	   Left (.location-column): the page's heading, then Where OmniCore
	   is (.location-where), which takes the rest of the column: the
	   switch, Automatically | Set it myself, the place (an .inset) and
	   Change place, and what it's for at the bottom.

	   Middle (.globe-column): the window onto the globe (.globe-window,
	   see "The globe" below), and under it Enter coordinates
	   (.globe-coords), which squeezes the window up from the bottom as it
	   slides in (.globe-column.coords, opened to --coords-height, its
	   measured height).

	   Right (.place-column): Place search, and under it Change place
	   (.place-change), which folds Place search into a slim bar
	   (.place-column.changing: .place-search-full fades out,
	   .place-search-summary, its two services, fades in) as it slides up
	   from the bottom. A box sliding in (.slide-in) starts 40px lower and
	   see-through. Its matches (.place-results) are rows of .result, the
	   one picked .picked; Enter coordinates and the buttons sit at the
	   bottom (.place-change-end).

	   Portrait, narrow or short: one column, scrolling as a page does,
	   with the window a fixed height.
	   --------------------------------------------------------------- */
	body.location-page {
		height: 100vh;
		height: 100dvh;
		min-height: 0;
		overflow: hidden;
		padding-top: 1.5em;
		padding-bottom: 1.5em;
		gap: 0;
	}

	.location-layout {
		flex: 1;
		min-height: 0;
		width: 100%;
		max-width: 120em;
		display: grid;
		grid-template-columns: minmax(17em, 1fr) minmax(0, 2fr) minmax(17em, 1fr);
		gap: 14px;
	}

	.location-column { display: flex; flex-direction: column; gap: 14px; min-height: 0; min-width: 0; }
	.location-column > .segment { margin: 0; }

	.location-where { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 0.9em; }
	.location-where h2, .location-where .option { margin: 0; }
	.location-where .tabs { margin: 0; }
	/* What it's for, at the bottom of the column */
	.location-where > .lede:last-child { margin: auto 0 0; font-size: 0.9em; }
	.location-where .inset-value { font-size: 1.15em; font-weight: 600; }
	.location-where .inset-value .coords { display: block; margin: 0.2em 0 0; font-size: 0.87em; font-weight: 400; }

	.globe-column,
	.place-column {
		display: grid;
		min-height: 0;
		min-width: 0;
		row-gap: 0;
		transition:
			grid-template-rows 0.45s cubic-bezier(0.2, 0.8, 0.2, 1),
			row-gap 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
	}

	.globe-column { grid-template-rows: minmax(0, 1fr) minmax(0, 0fr); }
	.globe-column.coords { grid-template-rows: minmax(0, 1fr) minmax(0, var(--coords-height, 9em)); row-gap: 14px; }

	.place-column { grid-template-rows: minmax(4.6em, 1fr) minmax(0, 0fr); }
	.place-column.changing { grid-template-rows: minmax(4.6em, 0fr) minmax(0, 1fr); row-gap: 14px; }

	.globe-column > .segment,
	.place-column > .segment { position: relative; margin: 0; min-height: 0; overflow: hidden; }

	/* Place search, whole or folded */
	.place-column > #place-search { display: flex; flex-direction: column; }
	.place-search-full { display: flex; flex-direction: column; flex: 1; min-height: 0; transition: opacity 0.25s; }
	.place-search-full > .glass-block { margin-top: auto; }
	.place-search-summary {
		position: absolute;
		left: 1.5em;
		top: 3.1em;
		margin: 0;
		font-size: 0.9em;
		color: var(--fg-muted);
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.25s;
	}
	.place-column.changing .place-search-full { opacity: 0; pointer-events: none; }
	.place-column.changing .place-search-summary { opacity: 1; transition-delay: 0.2s; }

	/* A box coming in from the bottom as its row opens. What's in it
	   keeps its size while it's shut, so it can be measured and opened to
	   just its height. */
	.slide-in {
		display: flex;
		flex-direction: column;
		gap: 0.8em;
		transform: translateY(40px);
		opacity: 0;
		transition:
			transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1),
			opacity 0.3s;
	}
	.slide-in > * { flex-shrink: 0; }
	.slide-in h2 { margin: 0; }
	.place-column.changing > .place-change,
	.globe-column.coords > .globe-coords { transform: none; opacity: 1; }

	/* Change place: the matches take what room there is, and scroll */
	.place-change > .place-results { flex: 0 1 auto; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 0.35em; }
	.place-results .result { margin: 0; }
	.place-results .result small { display: block; color: var(--fg-muted); font-size: 0.85em; margin-top: 0.15em; }
	.place-results .result.picked {
		border-color: var(--success-button-border);
		background: color-mix(in srgb, var(--success) 22%, transparent);
	}
	.place-results .place-note, .place-results .place-credit { margin: 0.3em 0 0; }
	.place-change-end { margin-top: auto; display: flex; flex-direction: column; gap: 0.6em; }
	.place-change-end .buttons { margin: 0; }
	.place-change-end .buttons > .glass { flex: 1; }

	/* Enter coordinates: Latitude, Longitude and the button, on a line */
	.coords-row { display: flex; align-items: flex-end; gap: 0.75em; }
	.coords-row > .field { flex: 1; margin: 0; min-width: 0; }
	.coords-row > .glass { flex: 1.3; margin: 0; }

	/* A button that stays pressed while what it opened is open */
	.glass[aria-pressed="true"] {
		border-color: var(--success-button-border);
		background: color-mix(in srgb, var(--success) 22%, var(--glass-bg));
	}

	@media (orientation: portrait), (max-width: 60em), (max-height: 34em) {
		body.location-page { height: auto; min-height: 100vh; overflow: visible; }
		.location-layout { grid-template-columns: minmax(0, 1fr); max-width: 40em; }
		.globe-column, .globe-column.coords { grid-template-rows: 26em auto; }
		.place-column, .place-column.changing { grid-template-rows: auto auto; }
		.globe-column:not(.coords) > .globe-coords,
		.place-column:not(.changing) > .place-change { display: none; }
		/* Folded, Place search is just its name and its two services */
		.place-column.changing .place-search-full { display: none; }
		.place-search-summary { position: static; }
		.place-column:not(.changing) .place-search-summary { display: none; }
	}

	/* ---------------------------------------------------------------
	   The globe (unreleased, after 2.0.2; GLOBE_SCRIPT draws it): a
	   window onto a glass Earth. Its inside is deep space of its own, so
	   the globe never sits on the wallpaper: 80% opaque over a picture
	   background (a fifth of the picture shows through), solid over a
	   plain colour. A thin frame, an inner shadow and a glare across the
	   pane (::after) make it read as glass.

	   .globe-canvas is drawn at the window's full height (--globe-height)
	   and, while the window is squeezed, slides up (--globe-shift) with
	   the same easing, so the place stays in view and nothing is drawn
	   again mid-move. .globe-tag is the place's name (.globe-city) and
	   country (.globe-country), placed from the window's top edge
	   (--tag-y) at --tag-scale.
	   --------------------------------------------------------------- */
	.globe-window {
		--globe-window-alpha: 1;
		position: relative;
		min-height: 0;
		overflow: hidden;
		border-radius: var(--radius);
		background: radial-gradient(
			ellipse at 50% 85%,
			rgba(13, 35, 80, var(--globe-window-alpha)) 0%,
			rgba(6, 18, 50, var(--globe-window-alpha)) 45%,
			rgba(3, 8, 24, var(--globe-window-alpha)) 100%
		);
		border: 1px solid rgba(255, 255, 255, 0.28);
		box-shadow:
			inset 0 0 0 6px rgba(255, 255, 255, 0.05),
			inset 0 0 60px rgba(0, 0, 0, 0.7),
			0 14px 40px rgba(0, 0, 0, 0.35);
		color: #eef3ff;
	}

	body:has(.omni-backdrop :is(picture, video)) .globe-window { --globe-window-alpha: 0.8; }

	.globe-window::after {
		content: "";
		position: absolute;
		inset: 0;
		pointer-events: none;
		border-radius: inherit;
		background: linear-gradient(135deg, rgba(255, 255, 255, 0.1) 0%, rgba(255, 255, 255, 0) 35%, rgba(255, 255, 255, 0) 70%, rgba(255, 255, 255, 0.05) 100%);
	}

	.globe-canvas {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: var(--globe-height, 100%);
		transform: translateY(var(--globe-shift, 0px));
		transition: transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
		will-change: transform;
	}

	.globe-tag {
		position: absolute;
		left: 50%;
		top: 0;
		z-index: 1;
		transform: translate(-50%, var(--tag-y, 0px)) scale(var(--tag-scale, 1.25));
		transform-origin: 50% 0;
		transition: transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
		will-change: transform;
		text-align: center;
		white-space: nowrap;
		text-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
	}
	.globe-city { font-size: 1.7em; font-weight: 300; }
	.globe-country { opacity: 0.8; }

	@media (prefers-reduced-motion: reduce) {
		.globe-column, .place-column, .slide-in, .globe-canvas, .globe-tag,
		.place-search-full, .place-search-summary { transition: none; }
	}
	.update-ready { color: var(--fg); }

	/* Place search: what's chosen won't work as it reads */
	.place-warning {
		margin: 12px 0 0;
		padding: 0.7em 0.9em;
		border-radius: 0.6em;
		background: var(--well-bg);
		border: 1px solid var(--segment-border);
		color: var(--fg);
		font-size: 0.9em;
		line-height: 1.5;
	}

	/* Saved keys: the service and "API key saved", Change and Remove */
	.saved-key {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.6em 1em;
		padding: 0.75em 0;
		border-top: 1px solid var(--segment-border);
	}
	.saved-key-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
	.saved-key-text span { color: var(--fg-muted); font-size: 0.85em; }
	.saved-key-buttons { display: flex; gap: 0.5em; }
	.saved-key-buttons .glass { padding: 0.6em 1.1em; }




	/* Explanatory text under a control — quieter than the label it
	   belongs to, for the "why" rather than the "what" */
	/* A new major version (since 1.20.0): a box on the settings home
	   that opens what's changing. The whole box is the button. */
	.major-box {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1em;
		width: 100%;
		text-align: left;
		font: inherit;
		color: var(--fg);
	}
	.inset.major-box {
		margin: 0.4em 0 0.9em;
		cursor: pointer;
		transition: border-color 0.3s ease, box-shadow 0.3s ease, background-color 0.3s ease;
		box-shadow: 0 0 0 1px transparent, 0 0 24px transparent;
	}
	.inset.major-box:hover,
	.inset.major-box:focus-visible {
		outline: none;
		border-color: var(--glass-border);
		box-shadow: 0 0 0 1px var(--glass-border), 0 0 24px rgba(255, 255, 255, 0.08);
	}
	.major-box-text { display: flex; flex-direction: column; gap: 4px; }
	.major-box-text strong { font-size: 1.05em; }
	.major-box-text span { color: var(--fg-muted); font-size: 0.9em; }
	.major-box-go { font-size: 1.4em; color: var(--fg-muted); flex-shrink: 0; }

	/* Its pop-up: wider and taller than the others, the document
	   scrolling inside it, Upgrade below it */
	.modal.major-modal { max-width: 46em; max-height: 88vh; }
	.major-doc {
		flex: 1;
		min-height: 8em;
		overflow-y: auto;
		padding-right: 0.75em;
		scrollbar-width: thin;
		scrollbar-color: var(--scroll-thumb) transparent;
		line-height: 1.55;
	}
	.major-doc > :first-child { margin-top: 0; }
	.major-doc h3 { font-size: 1em; margin: 1.3em 0 0.4em; }
	.major-doc h4 { font-size: 0.95em; margin: 1.1em 0 0.3em; color: var(--fg-muted); }
	.major-doc p, .major-doc li, .major-doc blockquote { font-size: 0.92em; }
	.major-doc blockquote { margin: 0.8em 0; padding-left: 0.9em; border-left: 3px solid var(--glass-border); color: var(--fg-muted); }
	.major-doc pre { overflow-x: auto; padding: 0.7em 0.9em; border-radius: 0.5em; background: var(--glass-bg); font-size: 0.85em; }
	.major-doc a { color: inherit; }
	.major-doc .major-ours { margin-top: 1.6em; padding-top: 0.4em; border-top: 1px solid var(--glass-border); }
	.major-actions { display: flex; flex-direction: column; align-items: stretch; gap: 6px; }

	/* Upgrade, while it can't be pressed: it looks off, and its title
	   (on hover) says why. Not the disabled attribute, because a disabled
	   button shows no title in most browsers. */
	.glass.is-off { opacity: 0.45; cursor: not-allowed; }
	.glass.is-off:hover, .glass.is-off:focus-visible { box-shadow: none; }

	/* On a phone there's no hover, so the reason is written under it */
	.major-actions .major-why { display: none; margin: 0; text-align: center; }
	@media (max-width: 42em) {
		.major-actions .major-why { display: block; }
		.modal.major-modal { max-height: 92vh; padding: 1.1em; }
	}

	/* Release notes scroll inside their own segment rather than making
	   the page as long as the longest changelog: the version and its
	   buttons beside them stay in view. As tall as the window allows,
	   never shorter than a comfortable read. */
	.changelog {
		max-height: max(18em, calc(100vh - 20em));
		overflow-y: auto;
		padding-right: 0.75em;
		scrollbar-width: thin;
		scrollbar-color: var(--scroll-thumb) transparent;
	}

	.changelog::-webkit-scrollbar { width: 8px; }
	.changelog::-webkit-scrollbar-track { background: transparent; }
	.changelog::-webkit-scrollbar-thumb { background: var(--scroll-thumb); border-radius: 0.25em; }

	.changelog > :first-child { margin-top: 0; }

	.changelog h3 { font-size: 14px; margin: 16px 0 6px 0; opacity: 0.75; }
	.changelog ul { margin: 0; padding-left: 1.25em; }
	.changelog li { font-size: 14px; line-height: 1.65; margin-bottom: 8px; }
	.changelog p { font-size: 14px; line-height: 1.65; }
	.changelog strong { font-weight: 600; }
	/* A name written between backticks in the notes */
	.changelog code {
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 0.9em;
		padding: 0.1em 0.35em;
		border-radius: 0.3em;
		background: var(--glass-bg);
		border: 1px solid var(--segment-border);
	}



	/* Installed Resources: what's installed, and how current it is.
	   Each one is a plain .segment -- not clickable, so no hover glow. */

	.resource-facts {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
		font-size: 13px;
		color: var(--fg-muted);
	}

	.resource-status.good { color: var(--success); }
	.resource-status.bad { color: var(--danger); }

	/* The search box in the font picker */
	.font-search {
		width: 100%;
		padding: 0.8571em 1.1429em;
		border: 1px solid var(--border);
		border-radius: 0.7143em;
		background: transparent;
		color: var(--fg);
		font-size: 14px;
		font-family: inherit;
		box-sizing: border-box;
	}

	.font-search::placeholder { color: var(--fg-muted); }
	.font-search:focus { outline: none; border-color: var(--glass-border); }
	/* .glass itself is defined once, in core/ui-theme.js. It used to be
	   redefined here too, from before the shared component library
	   existed, and because this stylesheet is emitted after that one the
	   stale copy silently won -- overriding the appearance reset, the
	   hover glow, :focus-visible and the disabled styling with an older
	   and worse version of each.
	   
	   The real damage was a width of 100% in that copy. Harmless for a
	   standalone button, but a small button sitting in a flex row next
	   to text would try to occupy the entire row and render on top of
	   it. Every full-width button below now says so explicitly with
	   .glass-block instead of relying on a global default that also hit
	   buttons which should never have been full width. */
	.glass-block { display: block; width: 100%; box-sizing: border-box; text-align: center; }

	/* A medium button: between the full size and .small (Search beside a
	   search box, Save location) */
	.glass.medium { padding: 0.75em 1.25em; }
	.search-row > .glass { flex: none; }

	/* Two fields side by side, each half the row (Latitude, Longitude) */
	.field.pair { display: flex; gap: 12px; }
	.field.pair > * { flex: 1; }

	/* The font picker: each font's name in its own font (--sample-font,
	   set on the name) */
	.font-row strong { font-family: var(--sample-font, inherit); }
	/* The Background and glass page: what's behind these pages now */
	.backdrop-preview {
		aspect-ratio: 16 / 10;
		border-radius: 0.6em;
		overflow: hidden;
		border: 1px solid var(--segment-border);
		margin: 4px 0 8px;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.backdrop-preview img { width: 100%; height: 100%; object-fit: cover; display: block; }

	/* The preview, with the back button drawn in its corner */
	/* The preview is a button: it opens Change background. It dims on
	   hover (or keyboard focus) and says so; on a touch screen, with no
	   hover, a small "Change" label sits in its top right corner. */
	.backdrop-stage {
		position: relative;
		display: block;
		width: 100%;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
		border-radius: 0.6em;
	}
	.backdrop-stage .backdrop-preview { display: flex; }
	.backdrop-stage:focus-visible { outline: 2px solid var(--glow-strong); outline-offset: 2px; }
	.change-label {
		position: absolute;
		inset: 4px 0 8px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 0.6em;
		background: rgba(0, 0, 0, 0.5);
		color: #fff;
		font-weight: 600;
		opacity: 0;
		transition: opacity 0.2s ease;
		pointer-events: none;
	}
	.backdrop-stage:hover .change-label,
	.backdrop-stage:focus-visible .change-label { opacity: 1; }
	@media (hover: none) {
		/* The words are swapped for one: "Change background" is too long
		   for a corner */
		.change-label {
			opacity: 1;
			inset: calc(4px + 0.6em) 0.6em auto auto;
			padding: 0.2em 0.6em;
			border-radius: 0.5em;
			font-size: 0;
		}
		.change-label::before { content: "Change"; font-size: 0.75rem; }
	}

	/* A colour behind the pages, or the Default, in the preview (the
	   colour is --colour, set on it). The picture or colour at the
	   brightness picked, as it is behind the page: a colour brighter by
	   white laid over it. */
	.preview-colour {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(rgba(255, 255, 255, var(--colour-lift, 0)), rgba(255, 255, 255, var(--colour-lift, 0))),
			var(--colour);
		filter: brightness(var(--colour-brightness, 1));
	}
	.backdrop-preview img { filter: brightness(var(--backdrop-brightness, 1)); }
	.preview-default { background: var(--bg); filter: none; }

	/* Change background: a wider pop-up, its preview with a piece of glass
	   on it to judge the text by, the three choices and the colour wheel */
	.modal.modal-wide { max-width: 40em; max-height: 92vh; overflow-y: auto; }

	/* Frosted glass: the Tint colours on a row of their own, then the
	   sliders two to a row (Blur and Tint strength, then brightness and
	   Dim), so the box stays short enough to leave the row under it the
	   room it needs. One to a row on a phone held upright. */
	.glass-fields {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0 1.75em;
		align-items: start;
	}
	@media (max-width: 42em) {
		.glass-fields { grid-template-columns: minmax(0, 1fr); }
	}
	.glass-fields > .field { margin-bottom: 0.9em; min-width: 0; }
	.glass-fields > .wide-field { grid-column: 1 / -1; }

	.bg-preview {
		position: relative;
		aspect-ratio: 16 / 7;
		border-radius: 0.6em;
		overflow: hidden;
		border: 1px solid var(--segment-border);
		display: flex;
		align-items: center;
		justify-content: center;
		flex: none;
	}
	.bg-preview-colour, .bg-preview img { position: absolute; inset: 0; width: 100%; height: 100%; }
	/* What's behind (--colour), at the brightness it would start at
	   (--preview-brightness), from the pop-up's script as the choice
	   changes */
	.bg-preview-colour { background: var(--colour, transparent); }
	.bg-preview-colour, .bg-preview img { filter: brightness(var(--preview-brightness, 1)); }
	.bg-preview img { object-fit: cover; }
	/* A piece of glass on it, as Auto would make it over that background:
	   its fill, its tint with the Dim (--card-fill, --card-tint), its blur
	   and its text colour, from the same script */
	.bg-preview-card {
		position: relative;
		padding: 0.6em 1em;
		border-radius: 0.6em;
		border: 1px solid var(--segment-border);
		background-color: var(--card-fill, var(--segment-bg));
		background-image: linear-gradient(var(--card-tint, transparent), var(--card-tint, transparent));
		backdrop-filter: blur(var(--card-blur, 12px));
		-webkit-backdrop-filter: blur(var(--card-blur, 12px));
		color: var(--card-fg, var(--fg));
		font-size: 0.9em;
	}

	.bg-tabs { display: flex; }
	.bg-tabs .tab-btn { flex: 1; }
	.bg-pane .hint { margin: 0 0 0.6em; line-height: 1.5; }
	.bg-pane .buttons { margin-bottom: 4px; }
	.bg-pane .buttons .glass { padding: 0.65em 1.2em; }

	.wheel-row { display: flex; gap: 1.25em; align-items: center; justify-content: center; flex-wrap: wrap; }
	.wheel {
		position: relative;
		width: 220px;
		height: 220px;
		flex: none;
		border-radius: 50%;
		touch-action: none;
		cursor: crosshair;
		outline: none;
	}
	.wheel:focus-visible { box-shadow: 0 0 0 3px var(--glow-strong); }
	/* Darker as Brightness goes down (--brightness, 0.15 to 1) */
	.wheel canvas { width: 100%; height: 100%; display: block; border-radius: 50%; filter: brightness(var(--brightness, 1)); }
	/* Where the colour is on the wheel (--knob-x, --knob-y) and the colour
	   itself (--colour), from the script */
	.wheel-knob {
		position: absolute;
		left: var(--knob-x, auto);
		top: var(--knob-y, auto);
		background: var(--colour, transparent);
		width: 18px;
		height: 18px;
		margin: -9px 0 0 -9px;
		border-radius: 50%;
		border: 2px solid #fff;
		box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5), 0 2px 6px rgba(0, 0, 0, 0.5);
		pointer-events: none;
	}
	.wheel-side { flex: 1 1 12em; min-width: 0; display: flex; flex-direction: column; gap: 0.25em; }
	.swatches { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
	.swatch {
		background: var(--colour);
		width: 1.9em;
		height: 1.9em;
		border-radius: 50%;
		border: 1px solid var(--glass-border);
		padding: 0;
		cursor: pointer;
	}
	.swatch:hover, .swatch:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--glow-strong); }

	/* A glass slider's label, with what's at the other end of its line (a
	   Pinned badge, Auto leaving it alone). The box's one Auto, a switch
	   with its word, in the box's head. A warning when the text may be
	   hard to read, in the text's own colour. */
	.slider-head { display: flex; align-items: center; justify-content: space-between; gap: 1em; min-height: 1.6em; }
	.slider-head .badge { margin-left: 0; }
	.auto-switch { display: inline-flex; align-items: center; gap: 0.5em; font-size: 0.85em; color: var(--fg-muted); cursor: pointer; }
	.glass-warning { color: var(--fg); }
	.corner-mark {
		position: absolute;
		width: 2em;
		height: 2em;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 0.85em;
		color: var(--fg);
		border: 1px solid var(--glass-border);
		/* The same glass as the real button: its fill, tint and Dim, so
		   its arrow reads as it does there */
		background-color: var(--segment-bg);
		background-image: linear-gradient(var(--glass-tint, transparent), var(--glass-tint, transparent));
		backdrop-filter: blur(8px);
		-webkit-backdrop-filter: blur(8px);
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
		pointer-events: none;
	}
	.corner-mark-top-left { top: 0.75em; left: 0.75em; }

	/* "A video", say, in the preview's bottom left corner */
	.backdrop-preview { position: relative; }
	.preview-kind {
		position: absolute;
		left: 0.6em;
		bottom: 0.6em;
		padding: 0.15em 0.55em;
		border-radius: 0.5em;
		font-size: 0.72em;
		color: #fff;
		background: rgba(0, 0, 0, 0.45);
	}
	.corner-mark-bottom-right { bottom: 1.25em; right: 0.75em; }

	/* Background's Back button switch: two halves, the width of the box */
	.back-corner, .depth-switch { margin-top: 10px; }
	.back-corner .tabs, .depth-switch .tabs { display: flex; }
	.back-corner .tab-btn, .depth-switch .tab-btn { flex: 1; }

	/* The switches box (since 2.0.0's Appearance tab): a small square at
	   the end of the bottom row, with no title, holding the Back button's
	   switch and Depth's, one above the other, spread over its height.
	   Narrow, so the switches' words are a little smaller and their
	   buttons tighter, and a word may wrap rather than spill. */
	.page-switches {
		display: flex;
		flex-direction: column;
		justify-content: space-around;
		gap: 0.75em;
	}
	.page-switches .field { margin: 0; }
	.page-switches .tab-btn {
		padding-left: 0.4em;
		padding-right: 0.4em;
		font-size: 0.85em;
		line-height: 1.2;
		white-space: normal;
	}
	.backdrop-preview.plain { background: var(--bg); color: var(--fg-muted); font-size: 0.9em; }

	/* Its tint choices: None, Match the picture, a few colours, a picker */
	.tint-chips { display: flex; flex-wrap: wrap; gap: 8px; }

	.tint-chip {
		appearance: none;
		-webkit-appearance: none;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-width: 2.4em;
		height: 2.4em;
		padding: 0 0.7em;
		border-radius: 1.2em;
		border: 1px solid var(--segment-border);
		background: var(--glass-bg);
		color: var(--fg);
		font: inherit;
		font-size: 0.85em;
		cursor: pointer;
		position: relative;
	}

	.tint-chip:disabled { opacity: 0.35; cursor: default; }
	.tint-chip.active { border-color: var(--fg); box-shadow: 0 0 0 1px var(--fg); }
	.tint-chip:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--glow-strong); }

	.tint-swatch {
		background: var(--colour);
		width: 1.1em;
		height: 1.1em;
		border-radius: 50%;
		border: 1px solid rgba(255, 255, 255, 0.35);
		flex: none;
	}

	/* A chip that's only a colour has no words: the swatch fills it */
	.tint-chip:not(:has(span:not(.tint-swatch))) { padding: 0; justify-content: center; }

	/* The picker: the browser's own colour box, made round */
	.tint-custom input[type="color"] {
		appearance: none;
		-webkit-appearance: none;
		width: 1.4em;
		height: 1.4em;
		border: none;
		border-radius: 50%;
		padding: 0;
		background: conic-gradient(red, yellow, lime, cyan, blue, magenta, red);
		cursor: pointer;
	}

	.tint-custom input[type="color"]::-webkit-color-swatch-wrapper { padding: 0; }
	.tint-custom input[type="color"]::-webkit-color-swatch { border: none; border-radius: 50%; }
	.tint-custom { padding: 0; justify-content: center; }


	/* ---------------------------------------------------------------
	   The view window (unreleased, 2.1.0): a framed pane onto something
	   OmniCore shows you, with the same thin frame, inner shadow and glare
	   across the glass as the globe's window. Its inside is dark and its
	   own, never the wallpaper. The Advanced Editor's face sits in one.

	   The Advanced Editor (editor-page.js): the page doesn't scroll. The
	   face, the theme's own page drawing itself (.editor-frame), fills a
	   view window in the middle (.editor-window), and floating glass panes
	   sit on its four edges (.editor-shell lays them out): on top
	   .editor-top (Back, .editor-title, .editor-dirty, Undo and Save); on
	   the left .editor-list-pane, the widgets in their order as the Info
	   order's rows (.editor-list; each row's name and size a button,
	   .editor-row-name; .chosen when picked, .off when hidden, and .refused when it's
	   dragged where the theme won't take it, which says so); on the right
	   .editor-panel-pane, the picked widget's .editor-panel (.editor-picked,
	   .editor-module, its Size as .editor-sizes, each size's button with a
	   box of its shape, .editor-shape, --w by --h cells, its settings, and
	   .editor-move) or .editor-none; along
	   the bottom .editor-hidden-pane, the hidden ones (.editor-tray,
	   .editor-chip, .editor-empty). Under the face, .editor-player: Play or
	   Pause (.editor-play) between Previous and Next. Full screen
	   (.editor-full) sits in the window's corner. A rearranged row slides
	   by --shift; the dragged one follows --drag-y. Narrow screens stack
	   it all, and the page scrolls.

	   In Create Dashboard's Arrange step (.wizard-arrange) the same panes
	   fill the step, between the wizard's heading and its dock: no top
	   pane (Undo sits by the list), and .editor-wait in the window until
	   the face is ready.
	   --------------------------------------------------------------- */
	.view-window {
		position: relative;
		min-height: 0;
		overflow: hidden;
		border-radius: var(--radius);
		background: radial-gradient(ellipse at 50% 80%, #1b2130 0%, #10141d 50%, #07090e 100%);
		border: 1px solid rgba(255, 255, 255, 0.28);
		box-shadow:
			inset 0 0 0 6px rgba(255, 255, 255, 0.05),
			inset 0 0 60px rgba(0, 0, 0, 0.7),
			0 14px 40px rgba(0, 0, 0, 0.35);
		color: #eef3ff;
	}

	.view-window::after {
		content: "";
		position: absolute;
		inset: 0;
		pointer-events: none;
		border-radius: inherit;
		background: linear-gradient(135deg, rgba(255, 255, 255, 0.1) 0%, rgba(255, 255, 255, 0) 35%, rgba(255, 255, 255, 0) 70%, rgba(255, 255, 255, 0.05) 100%);
	}

	body.editor-page { overflow: hidden; }

	.editor-shell {
		position: fixed;
		inset: 0;
		z-index: 1;
		display: grid;
		grid-template-columns: minmax(17em, 21em) minmax(0, 1fr) minmax(17em, 20em);
		grid-template-rows: auto minmax(0, 1fr) auto;
		grid-template-areas:
			"top top top"
			"list window panel"
			"hidden hidden hidden";
		gap: 0.75em;
		padding: 0.75em;
	}
	.editor-shell > .segment { margin: 0; min-height: 0; }

	.editor-top {
		grid-area: top;
		display: flex;
		align-items: center;
		gap: 0.75em;
		padding: 0.55em 0.75em;
	}
	.glass.editor-back {
		width: 2.6em;
		height: 2.6em;
		flex: none;
		padding: 0;
		border-radius: 50%;
		font-size: 1.05em;
	}
	.editor-title { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0.6em; flex: 1; min-width: 0; }
	.editor-title h1 { margin: 0; font-size: 1.3em; }
	.editor-title span { color: var(--fg-muted); }
	.editor-dirty { color: var(--fg-muted); font-size: 0.85em; }
	.glass.editor-save { min-width: 7em; }

	.editor-list-pane { grid-area: list; overflow: auto; }
	.editor-list-pane h2,
	.editor-panel-pane h2 { margin: 0 0 0.3em; }
	.editor-list-pane .lede { margin: 0 0 0.9em; }
	.editor-list { position: relative; }
	.editor-list .priority-row {
		transform: translateY(var(--shift, 0px));
		transition: transform 0.2s cubic-bezier(0.2, 0.9, 0.25, 1), background 0.2s ease, border-color 0.2s ease;
	}
	.editor-list .priority-row.dragging { transform: translateY(var(--drag-y, 0px)); transition: background 0.2s ease; }
	.editor-list .priority-row.chosen { border-color: var(--glass-border); background: var(--glass-bg-hover); }
	.editor-list .priority-row.off .editor-row-name { opacity: 0.55; }
	.editor-list .priority-row.refused { border-color: rgba(255, 120, 120, 0.8); }
	.editor-list .priority-row.refused::after {
		content: "Can't go here";
		position: absolute;
		right: 0.6em;
		top: -1.5em;
		padding: 0.1em 0.5em;
		border-radius: 0.4em;
		background: rgba(160, 40, 40, 0.92);
		color: #fff;
		font-size: 0.75em;
		white-space: nowrap;
	}
	.editor-row-name {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		padding: 0.1em 0.2em;
		border: 0;
		border-radius: 0.4em;
		background: none;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.editor-row-name span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.editor-row-name small { color: var(--fg-muted); font-size: 0.8em; }

	.editor-window { grid-area: window; }
	.editor-frame { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; display: block; background: transparent; }
	.editor-window:fullscreen { width: 100vw; height: 100vh; border-radius: 0; border: none; }
	.glass.editor-full {
		position: absolute;
		top: 0.75em;
		right: 0.75em;
		z-index: 2;
		padding: 0.45em 1em;
		font-size: 0.85em;
	}

	.editor-player {
		position: absolute;
		left: 50%;
		bottom: 1em;
		translate: -50% 0;
		z-index: 2;
		display: flex;
		align-items: center;
		gap: 0.3em;
		padding: 0.3em;
		border-radius: 999em;
		background: rgba(20, 24, 34, 0.55);
		border: 1px solid var(--glass-border);
		backdrop-filter: blur(14px) saturate(1.3);
		-webkit-backdrop-filter: blur(14px) saturate(1.3);
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
	}
	.editor-player[hidden], .editor-player button[hidden] { display: none; }
	.editor-player .glass {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4em;
		min-width: 2.4em;
		height: 2.4em;
		padding: 0 0.8em;
		border-radius: 999em;
		font-size: 0.85em;
	}
	.editor-player svg { width: 1em; height: 1em; fill: currentColor; }
	.editor-player .glass:disabled { opacity: 0.35; cursor: not-allowed; }
	.glass.editor-play { width: 6.4em; }

	.editor-panel-pane { grid-area: panel; overflow: auto; }
	.editor-none { margin: 0; color: var(--fg-muted); }
	.editor-picked { display: flex; align-items: baseline; gap: 0.6em; flex-wrap: wrap; margin-bottom: 0.6em; }
	.editor-picked h2 { margin: 0; }
	.editor-module { color: var(--fg-muted); font-size: 0.85em; }
	.editor-move { margin: 0.9em 0 0; }
	.editor-panel .field:last-child { margin-bottom: 0; }
	.editor-panel [data-choice]:disabled,
	.editor-panel [data-size]:disabled { opacity: 0.35; cursor: not-allowed; }
	.editor-sizes { display: grid; grid-template-columns: repeat(auto-fit, minmax(3.5em, 1fr)); }
	.editor-sizes .tab-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.4em;
		padding: 0.6em 0.3em 0.5em;
		font-size: 0.85em;
	}
	.editor-shape {
		width: calc(var(--w) * 0.4em + (var(--w) - 1) * 0.12em);
		height: calc(var(--h) * 0.4em + (var(--h) - 1) * 0.12em);
		flex: none;
		border: 1.5px solid currentColor;
		border-radius: 0.15em;
		opacity: 0.7;
	}

	.editor-hidden-pane {
		grid-area: hidden;
		display: flex;
		align-items: center;
		gap: 0.9em;
		padding: 0.6em 0.9em;
	}
	.editor-hidden-pane h2 { margin: 0; font-size: 1em; }
	.editor-tray { display: flex; flex-wrap: wrap; gap: 0.5em; }
	.editor-chip { padding: 0.4em 0.9em; font-size: 0.9em; }
	.editor-chip[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--fg), var(--glow); }
	.editor-empty { margin: 0; color: var(--fg-muted); font-size: 0.9em; }

	.editor-shell.wizard-arrange {
		position: relative;
		inset: auto;
		z-index: auto;
		flex: 1 1 auto;
		min-width: 0;
		min-height: 0;
		padding: 0;
		grid-template-rows: minmax(0, 1fr) auto;
		grid-template-areas:
			"list window panel"
			"hidden hidden hidden";
	}
	.editor-wait {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		margin: 0;
		color: var(--fg-muted);
	}

	@media (max-width: 1100px), (orientation: portrait) {
		.editor-shell.wizard-arrange { grid-template-rows: none; grid-template-areas: "window" "panel" "list" "hidden"; }
		body.editor-page { overflow: auto; }
		.editor-shell {
			position: static;
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: none;
			grid-template-areas: "top" "window" "panel" "list" "hidden";
		}
		.editor-window { aspect-ratio: 16 / 9; }
	}

	@media (prefers-reduced-motion: reduce) {
		.editor-list .priority-row { transition: none; }
	}

	/* ---------------------------------------------------------------
	   Marketplace.

	   Every Marketplace page is a column of segments, like Settings, only
	   wider: the home page needs room for up to three columns of listings
	   on a big screen. The page itself scrolls. Nothing scrolls inside a
	   box any more -- that clipped the hover glow, and on a phone it meant
	   scrolling inside a scroll.
	   --------------------------------------------------------------- */
	.market {
		width: 100%;
		max-width: 100em;
		display: flex;
		flex-direction: column;
		gap: 1em;
	}

	/* Pages that are mostly reading (a listing's own page, Sources): a
	   line of text much wider than this gets hard to follow */
	.market.reading { max-width: 62em; }

	/* The header: title and a line or two under it on the left, the
	   page's one button on the right. On a phone the button drops under
	   the text rather than squeezing it. */
	.market-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 1em;
	}

	.market-head > div { flex: 1 1 20em; min-width: 0; }
	.market-head .lede { max-width: 40em; margin-top: 0.4em; }

	/* The last line in a box needs no space under it -- the box's own
	   padding already gives it room */
	.market .segment .lede:last-child { margin-bottom: 0; }

	/* The search, the Modules / Themes switch and the count: pinned at
	   the top while the listings scroll under it. Frosted glass like
	   every other box (since v2: before, a fill of its own, mostly the
	   page's black). The blur is never less than 16px here, so the
	   listings passing underneath stay a smudge and never collide with
	   the search text, even with the blur turned down in Settings. */
	.market-toolbar {
		position: sticky;
		top: 1em;
		z-index: 5;
		backdrop-filter: blur(max(var(--glass-blur), 16px)) saturate(var(--glass-saturate));
		-webkit-backdrop-filter: blur(max(var(--glass-blur), 16px)) saturate(var(--glass-saturate));
	}

	/* The listings, in a masonry (see "Masonry"): three columns on a
	   wide screen, two on a narrower one, and on a phone the rows they
	   always were. */

	/* One listing, a card: its icon, name, author and a short
	   description, centred; then what it does (only what it really does:
	   runs in the background, takes input, sends notifications), one
	   chip under another; then a footer with the OmniCore it needs on
	   the left and its button on the right, along the card's bottom edge
	   however tall the card is. The card is a .segment.clickable; the
	   whole of it opens the listing's own page, except the button. */
	.market-card {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		padding-bottom: 0;
		overflow: hidden;
	}
	.market-card > .market-icon { align-self: center; margin-bottom: 0.8em; }
	.market-card-text { display: flex; flex-direction: column; align-items: center; min-width: 0; width: 100%; }
	.market-card h3 { margin: 0; font-size: 1.12em; font-weight: 600; line-height: 1.25; }
	.market-card .market-by { margin: 0.2em 0 0; }
	/* A short summary: never more than three lines */
	.market-card .market-desc {
		margin-top: 0.65em;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.market-chips { display: flex; flex-direction: column; align-items: center; gap: 0.4em; margin-top: 0.85em; }
	.market-chip {
		display: inline-flex;
		align-items: center;
		gap: 0.45em;
		padding: 0.3em 0.85em 0.3em 0.65em;
		border: 1px solid var(--glass-border);
		border-radius: 999em;
		background: var(--hover-subtle);
		font-size: 0.78em;
		line-height: 1.3;
	}
	.market-chip svg { width: 1.1em; height: 1.1em; flex: none; }
	/* The footer: a strip across the bottom of the card, edge to edge */
	.market-foot {
		align-self: stretch;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75em;
		margin: 1.1em -1.25em 0;
		padding: 0.75em 1em 0.75em 1.25em;
		border-top: 1px solid var(--segment-border);
		background: rgba(0, 0, 0, 0.1);
		text-align: left;
	}
	.market-needs { color: var(--fg-muted); font-size: 0.75em; line-height: 1.35; }
	.market-needs.warn { color: var(--danger); }

	/* On a phone: the rows they always were, the icon on the left, the
	   words beside it, and the footer under both */
	.masonry.is-rows > .market-card {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		column-gap: 1em;
		align-items: start;
		text-align: left;
	}
	.masonry.is-rows > .market-card > .market-icon { align-self: start; margin: 0; }
	.masonry.is-rows .market-card-text { align-items: flex-start; }
	.masonry.is-rows .market-chips { flex-direction: row; flex-wrap: wrap; align-items: flex-start; }
	.masonry.is-rows .market-foot { grid-column: 1 / -1; }

	/* A listing's icon: its own picture (an entry's \`icon\` in the
	   registry, since 2.0.0) or, without one, a tile in a colour of its
	   own with its first letter. Under the link stretched over the
	   listing, so a click on it opens the listing like the rest. */
	.market-icon {
		flex: none;
		align-self: flex-start;
		width: 3.25em;
		height: 3.25em;
		box-sizing: border-box;
		border-radius: 0.85em;
		object-fit: cover;
		background: var(--glass-bg);
		border: 1px solid var(--segment-border);
	}
	.market-icon.big { width: 4.75em; height: 4.75em; border-radius: 1.1em; }
	.market-initial {
		display: grid;
		place-items: center;
		color: #fff;
		font-weight: 600;
		font-size: 1.35em;
		width: 2.41em;
		height: 2.41em;
		border-radius: 0.63em;
		border-color: rgba(255, 255, 255, 0.18);
		background: linear-gradient(145deg, hsl(var(--hue) 55% 52%), hsl(calc(var(--hue) + 35) 60% 36%));
		text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
	}
	.market-initial.big { font-size: 1.9em; width: 2.5em; height: 2.5em; border-radius: 0.58em; }

	/* The registry's banner behind the Marketplace's heading, darkened
	   towards the bottom so the heading stays readable over any picture.
	   A banner that won't load is taken away (marketPictureScript) and the
	   heading looks as it always has. */
	.market-head.has-banner {
		position: relative;
		overflow: hidden;
		min-height: 12em;
		align-items: flex-end;
		color: #fff;
	}
	.market-banner {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		z-index: 0;
	}
	.market-head.has-banner::before {
		content: "";
		position: absolute;
		inset: 0;
		z-index: 1;
		background: linear-gradient(to top, rgba(0, 0, 0, 0.78), rgba(0, 0, 0, 0.25) 60%, rgba(0, 0, 0, 0.05));
	}
	.market-head.has-banner > div,
	.market-head.has-banner > .market-action { position: relative; z-index: 2; }
	.market-head.has-banner h1 { color: #fff; }
	.market-head.has-banner .lede,
	.market-head.has-banner .help { color: rgba(255, 255, 255, 0.85); }
	.market-by { color: var(--fg-muted); font-size: 0.8em; margin: 0.15em 0 0.5em 0; }
	.market-desc { color: var(--fg-muted); font-size: 0.9em; line-height: 1.4; }

	/* A requirement this OmniCore doesn't meet, wherever it's shown as a
	   tag: drawn in the danger colour */
	.provides-tag.warn { color: var(--danger); border-color: var(--danger-border); opacity: 1; }

	/* The same facts on a listing's own page, one plain sentence each */
	.market-traits { margin: 0; padding-left: 1.2em; }
	.market-traits li { margin: 0.35em 0; line-height: 1.5; }
	.market-traits li.warn { color: var(--danger); }

	/* The whole listing is a link to its own page, EXCEPT the Install
	   button, which needs its own click. The link is stretched over the
	   listing; the button sits above it. "Installed" isn't a button, so a
	   click on it goes through to the link underneath. */
	.market-link {
		position: absolute;
		inset: 0;
		z-index: 1;
		border-radius: inherit;
	}

	.market-link:focus-visible {
		outline: 2px solid var(--glow-strong);
		outline-offset: 2px;
	}

	/* A listing's button, and the one in each header. Smaller than a
	   full-size glass button, the same size whichever kind it is. */
	.market-action {
		position: relative;
		z-index: 2;
		flex: none;
		padding: 0.6em 1.1em;
		font-size: 0.95em;
		white-space: nowrap;
	}

	span.market-action { pointer-events: none; cursor: default; }

	/* On a card: Install stands out (the page's own text colour, filled);
	   Installed is a fact, not an invitation, so it's quiet, a green
	   outline; Update is amber, to be noticed. One this OmniCore is too
	   old for is a plain glass button that can't be pressed, with the
	   reason beside it in the footer. */
	.market-foot .market-action { padding: 0.5em 1em; font-size: 0.85em; font-weight: 600; border-radius: 0.6em; font-family: inherit; }
	.market-action.is-install {
		color: var(--bg);
		background: var(--fg);
		border: 1px solid transparent;
		box-shadow: var(--lit-raised);
	}
	.market-action.is-install:hover:not(:disabled) { filter: brightness(0.92); }
	.market-action.is-installed {
		color: var(--success);
		background: transparent;
		border: 1px solid var(--success-border);
		border-radius: 0.6em;
	}
	.market-action.is-update {
		color: #4a2c00;
		background: #ffcf7a;
		border: 1px solid #e9ae4a;
		box-shadow: var(--lit-raised);
	}
	.market-action.is-update:hover:not(:disabled) { background: #ffc35a; }

	/* The registry couldn't be read: what went wrong, and a way to try
	   again, in a box edged in the danger colour */
	.market-error {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 1em;
		border-color: var(--danger-border);
	}

	.market-error h2 { color: var(--danger); }
	.market-error .lede { margin: 0; }

	/* A heading between groups of listings (an author's modules, then
	   their themes) */
	.market-section { margin: 0.75em 0 0 0.25em; font-size: 1.05em; font-weight: 600; }

	/* A listing's own page */
	.market-about p { margin: 0 0 0.9em 0; line-height: 1.55; }
	.market-about p:last-child { margin-bottom: 0; }

	.market-shots {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(18em, 100%), 1fr));
		gap: 1em;
		margin-top: 0.75em;
	}

	.market-shots figure { margin: 0; }

	.market-shots img {
		width: 100%;
		display: block;
		border-radius: 0.5em;
		border: 1px solid var(--segment-border);
	}

	.market-shots figcaption { color: var(--fg-muted); font-size: 0.85em; margin-top: 0.5em; }

	/* A web address that has to wrap somewhere on a phone */
	.market-url { overflow-wrap: anywhere; }

	/* Sources: one line per registry, divided by a thin rule */
	.market-source {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1em;
		padding: 0.875em 0;
		border-top: 1px solid var(--border);
	}

	.market-source:first-child { border-top: none; padding-top: 0; }
	.market-source:last-child { padding-bottom: 0; }
	.market-source > div { min-width: 0; }

	/* A source's banner, small, beside its name */
	.market-source-name { display: flex; align-items: center; gap: 0.875em; min-width: 0; }
	.market-source-banner {
		flex: none;
		width: 6.4em;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		border-radius: 0.5em;
		border: 1px solid var(--segment-border);
	}


	/* Shown once, right before a third-party source is actually added.
	   Deliberately not styled like anything else on this page — this is
	   the one moment worth standing out. */
	.market-warning {
		background: linear-gradient(165deg, var(--danger-bg), var(--danger-bg));
		border: 1px solid var(--danger-border);
		border-radius: 0.75em;
		padding: 1.375em;
	}

	.market-warning h3 { color: var(--danger); margin: 0 0 12px 0; font-size: 17px; }
	.market-warning p { color: var(--danger-text); font-size: 14px; line-height: 1.6; margin: 0 0 12px 0; }
	.market-warning p:last-of-type { margin-bottom: 0; }

	.market-warning-actions { display: flex; flex-wrap: wrap; gap: 0.75em; margin-top: 1.25em; }

	.provides-tag {
		display: inline-block;
		padding: 0.3333em 0.8333em;
		border: 1px solid var(--glass-border);
		border-radius: 999em;
		font-size: 0.75em;
		opacity: 0.75;
		margin: 0.5em 0.5em 0 0;
	}
`;
}

// Info order lists, short and long (priority-ui.js draws them, on a
// widget's page and in the wizard): a list to put in order by dragging or
// with its arrows. The row being dragged follows --drag-y.
const PRIORITY_CSS = `
	/* A reorderable list. Looks like the .option rows, since it's the
	   same kind of choice made a different way. */
	[data-priority] { position: relative; }

	.priority-row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 0.5em 0.6em 0.5em 0.4em;
		border: 1px solid var(--segment-border);
		border-radius: 0.6579em;
		margin-bottom: 8px;
		font-size: 0.95em;
		user-select: none;
		-webkit-user-select: none;
		cursor: grab;
		position: relative;
	}

	.priority-row:last-child { margin-bottom: 0; }

	/* The row being dragged sits above the others and follows the
	   pointer. It's given the page's own colour so the rows it passes
	   over don't show through it. */
	.priority-row.dragging {
		/* Where the pointer has pulled it (--drag-y, from the script) */
		transform: translateY(var(--drag-y, 0px));
		z-index: 2;
		cursor: grabbing;
		border-color: var(--glass-border);
		background: var(--bg);
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
	}

	.sorting, .sorting * { cursor: grabbing; }

	.priority-grip {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 32px;
		flex: none;
		color: var(--fg-muted);
		fill: currentColor;
		opacity: 0.6;
		/* A finger on the grip drags instead of scrolling the page */
		touch-action: none;
	}

	.priority-row:hover .priority-grip { opacity: 1; }

	.priority-rank {
		color: var(--fg-muted);
		font-size: 0.8em;
		min-width: 16px;
		text-align: right;
	}

	.priority-name { flex: 1; }

	.priority-move {
		appearance: none;
		-webkit-appearance: none;
		width: 32px;
		height: 32px;
		padding: 0;
		margin: 0;
		flex: none;
		font-size: 0.85em;
		line-height: 1;
		cursor: pointer;
		color: inherit;
		border-radius: 0.5882em;
		border: 1px solid var(--segment-border);
		background: var(--glass-bg);
	}

	.priority-move:hover:not(:disabled) { background: var(--glass-bg-hover); }
	.priority-move:disabled { opacity: 0.2; cursor: default; }

	/* A long list's button: the order in short form, and "Change" */
	.glass.priority-open {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1em;
		width: 100%;
		text-align: left;
		padding: 0.75em 1em;
	}

	.priority-summary {
		flex: 1;
		min-width: 0;
		line-height: 1.4;
	}

	.priority-open-hint {
		flex: none;
		color: var(--fg-muted);
		font-size: 0.9em;
	}

	.priority-open-hint::after { content: " ›"; }

	/* The pop-up: taller than a question, and its list scrolls while the
	   heading and the buttons stay put */
	.modal.priority-modal { max-width: 28em; max-height: 85vh; max-height: 85dvh; }

	.priority-list {
		flex: 1 1 auto;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0.125em;
		margin: 0 -2px;
	}`;

// Place search's floating list of matches and the lines under it
// (place-search-ui.js, on Settings, a widget's page and the wizard)
const PLACE_SEARCH_CSS = `
	.place-anchor { position: relative; }

	/* While open: over the page, under or over its search row (the script
	   says where, --float-top or --float-bottom, and how tall it can be,
	   --float-max). The box it's in is lifted above the boxes after it. Its own
	   fill is mostly solid: it sits over other boxes' text, and a box's
	   blur only reaches what's inside that box. */
	.place-float {
		position: absolute;
		left: 0;
		right: 0;
		z-index: 30;
		top: var(--float-top, auto);
		bottom: var(--float-bottom, auto);
		max-height: var(--float-max, 19em);
		overflow-y: auto;
		overscroll-behavior: contain;
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 0.375em;
		border-radius: 0.75em;
		border: 1px solid var(--segment-border);
		background-color: color-mix(in srgb, var(--bg) 97%, transparent);
		background-image: linear-gradient(var(--glass-tint), var(--glass-tint));
		box-shadow: var(--lit-face), 6px 14px 36px rgba(0, 0, 0, 0.45);
		backdrop-filter: blur(16px);
		-webkit-backdrop-filter: blur(16px);
		scrollbar-width: thin;
		scrollbar-color: var(--scroll-thumb) transparent;
	}

	.place-float .result { margin: 0; flex-shrink: 0; }
	.place-float .place-note, .place-float .place-credit { margin: 4px 6px; }
	.place-empty { margin: 6px; }
	.segment.float-open { position: relative; z-index: 20; }

	.place-note, .place-credit {
		margin: 8px 0 0;
		font-size: 0.78em;
		line-height: 1.5;
		color: var(--fg-muted);
	}

	.place-credit a { color: inherit; }
	.place-credit a:hover { color: var(--fg); }`;

// The pages that aren't Settings: the wizard (body.wizard-page), the
// welcome face (body.welcome-page), and the centred pages (a face with no
// theme yet, an Inport's page). Each page's own rules are scoped to its
// body's class with :where(), which keeps them exactly as easy to override
// as the plain rules they were before 2.0.0's central theme.
function otherPagesCss() {
	return `
	/* ===============================================================
	   THE WIZARD (wizard-face.js, port 3999)
	   =============================================================== */
	/* The page is exactly the height of the window and never scrolls
	   itself -- scrolling happens inside whichever region actually has
	   too much content. Set here unconditionally rather than added by
	   JavaScript once a step renders: a height that only appears after
	   the first paint means everything sized against it collapses to
	   nothing until then, which is exactly what happened when this was
	   applied by a class from draw(). */
	html:where(:has(> body.wizard-page)),
	body:where(.wizard-page) { height: 100%; }

	body:where(.wizard-page) {
		margin: 0;
		padding: 2em 1.5em 1.5em;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.25em;
		overflow: hidden;
		box-sizing: border-box;

		/* A wizard is a screen to move through, not a document to read
		   and copy from */
		-webkit-user-select: none;
		-moz-user-select: none;
		-ms-user-select: none;
		user-select: none;
	}

	/* The step's heading: a box of its own at the top (since 2.0.0; it
	   stood on the page without one), the title with its line under it,
	   as wide as the boxes of the step under it: the two boxes' width,
	   a theme's wide form's, or a single box's */
	.wizard-head {
		flex-shrink: 0;
		width: 100%;
		max-width: clamp(40em, 85vw, 72em);
		box-sizing: border-box;
	}
	body:has(.wizard-content > .wizard-single:not(.wide)) .wizard-head { max-width: clamp(28em, 50vw, 40em); }
	.wizard-head h1 { margin: 0; }
	.wizard-head .lede { margin: 0.35em 0 0; }

	/* The step's content takes whatever height is left between the
	   heading and the dock, and never more. Everything inside it that
	   needs to scroll measures itself against this. */
	/* Takes the space between the heading and the dock. Children are
	   stretched to fill it, which is what gives the split steps' lists
	   a real height to divide -- without it they have nothing to size
	   against and collapse to a sliver.
	   
	   The two kinds of step want opposite things here, so they say so
	   individually below rather than sharing one compromise: a split
	   step is a workspace and should fill the screen, a single segment is
	   a form and should be only as tall as it needs. */
	.wizard-content {
		flex: 1 1 auto;
		min-height: 0;
		width: 100%;
		display: flex;
		justify-content: center;
		align-items: stretch;
	}

	/* A split step needs .wizard-content to claim all the leftover space, since
	   that's where its real height comes from. A single segment opting out
	   of the stretch above wasn't enough on its own -- .wizard-content itself
	   was still claiming that space regardless, just leaving the dead
	   gap below the segment instead of inside it. This makes .wizard-content
	   itself stop claiming space it has nothing to fill it with,
	   whenever what's actually inside it is a single segment. */
	.wizard-content:has(> .wizard-single) {
		flex: 0 1 auto;
	}

	/* One segment, for the steps that only have one thing to show. It
	   scrolls inside itself rather than growing the page, the same as
	   the split steps do -- a long theme form or review list was
	   previously the one thing that could still push the whole page
	   taller and slide underneath the dock. */
	.wizard-single {
		width: 100%;
		max-width: clamp(28em, 50vw, 40em);
		/* Opts out of .wizard-content's stretch: a form should be as tall as
		   its fields and no taller. Stretching it left a short step
		   standing full height with its content at the top and a large
		   dead gap above the dock. */
		align-self: flex-start;
		max-height: 100%;
		overflow-y: auto;
		box-sizing: border-box;
		scrollbar-width: thin;
		scrollbar-color: var(--scroll-thumb) transparent;
	}

	/* A theme's settings (both wizards): on a screen wider than it is
	   tall, the fields in two columns, top to bottom then on, in a wider
	   box, so a long list fits the screen rather than running off it */
	@media (orientation: landscape) {
		.form-columns { column-count: 2; column-gap: 1.75em; }
		.form-columns > .field { break-inside: avoid; }
		.form-columns > .field:first-child { margin-top: 0; }
		.wizard-single.wide { max-width: clamp(40em, 85vw, 72em); }
		.gs-sheet.gs-wide { max-width: 72em; }
	}

	.wizard-single::-webkit-scrollbar { width: 8px; }
	.wizard-single::-webkit-scrollbar-track { background: transparent; }
	.wizard-single::-webkit-scrollbar-thumb {
		background: var(--scroll-thumb);
		border-radius: 0.25em;
	}

	/* ---------------------------------------------------------------
	   The two-segment steps.

	   Unlike the settings bento, where segments size to their own content
	   and the page scrolls past them, these fill the screen: a wizard
	   step is one task to focus on now, not a page to scan. Each half
	   takes an equal share of whatever space there is and stretches to
	   fill it, so the lists inside them can do the same.

	   Which way they divide follows the screen's own shape rather than
	   a pixel threshold, for the same reason everywhere else does: a
	   phone can report more CSS pixels than an older monitor, so any
	   fixed number misjudges real devices in both directions.
	   --------------------------------------------------------------- */
	/* Stays stretched by .wizard-content, which is what gives the segments and
	   the lists inside them a real height to divide. */
	.wizard-split {
		width: 100%;
		max-width: clamp(40em, 85vw, 72em);
		min-height: 0;
		display: flex;
		gap: 14px;

		/* Portrait: divided horizontally — stacked, each full width */
		flex-direction: column;
	}

	@media (orientation: landscape) {
		/* Landscape: divided vertically — side by side, each full height */
		.wizard-split { flex-direction: row; }
	}

	.wizard-split > .segment {
		flex: 1 1 0;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}

	/* The boxes themselves are .segment, from ui-theme.js -- the same
	   ones Settings uses. Only the wizard's quieter headings are its
	   own. */
	:where(.wizard-page) .segment h2 {
		margin: 0 0 14px 0;
		font-weight: 400;
		font-size: 0.95em;
		color: var(--fg-muted);
	}

	/* A segment heading with an action beside it. The heading keeps its own
	   bottom margin so a segment without an action looks no different. */
	.segment-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1em;
		flex-shrink: 0;
	}

	/* Sized to sit beside a heading rather than stand on its own -- close
	   to the text it accompanies, not a full control competing with the
	   list below it. */
	.mini {
		appearance: none;
		-webkit-appearance: none;
		flex-shrink: 0;
		margin-bottom: 14px;
		background: var(--glass-bg);
		border: 1px solid var(--glass-border);
		border-radius: 999em;
		color: var(--fg);
		font-family: inherit;
		font-size: 0.8em;
		padding: 0.3906em 0.9375em;
		cursor: pointer;
		transition: background 0.15s ease, box-shadow 0.15s ease;
	}

	.mini:hover,
	.mini:focus-visible {
		outline: none;
		background: var(--glass-bg-hover);
		box-shadow: 0 0 14px var(--glow-strong);
	}

	/* The settings form inside a split step scrolls on its own too,
	   rather than growing its segment past the screen */
	.segment-scroll {
		flex: 1 1 0;
		min-height: 0;
		overflow-y: auto;
		padding-right: 0.4em;
		scrollbar-width: thin;
		scrollbar-color: var(--scroll-thumb) transparent;
	}

	.segment-scroll::-webkit-scrollbar { width: 8px; }
	.segment-scroll::-webkit-scrollbar-track { background: transparent; }
	.segment-scroll::-webkit-scrollbar-thumb {
		background: var(--scroll-thumb);
		border-radius: 0.25em;
	}

	/* A module in the picker, and a module already added. Same shape on
	   purpose — it's the same thing, on two sides of one decision. */
	.flat,
	.picked {
		display: block;
		width: 100%;
		text-align: left;
		background: var(--segment-bg);
		border: 1px solid var(--segment-border);
		border-radius: 0.5263em;
		color: var(--fg);
		font-size: 0.95em;
		font-family: inherit;
		padding: 0.7895em 1.0526em;
		flex-shrink: 0;
	}

	.flat {
		cursor: pointer;
		transition: background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
	}
	.flat:hover {
		/* The exact same treatment On this face gets on hover, just in
		   green instead of red: a tinted fill, a coloured border, and a
		   minimal glow -- not just the glow on its own, which read as a
		   halo around an otherwise plain grey hover state. */
		background: var(--success-bg);
		border-color: var(--success-border);
		box-shadow: 0 0 14px rgba(62, 214, 122, 0.45);
	}

	.flat small,
	.picked small {
		display: block;
		color: var(--fg-muted);
		font-size: 0.8em;
		margin-top: 3px;
	}

	/* Removing is destructive, so it says so on hover rather than
	   looking like every other clickable row */
	.picked.removable {
		cursor: pointer;
		transition: background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
	}
	.picked.removable:hover {
		background: var(--danger-bg);
		border-color: var(--danger-border);
		box-shadow: 0 0 14px rgba(255, 107, 107, 0.45);
	}

	/* The instance being configured right now */
	.picked.current {
		background: var(--glass-bg-hover);
		border-color: var(--glass-border);
	}

	.review-row {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		padding: 0.7237em 0;
		border-bottom: 1px solid var(--segment-border);
		font-size: 0.95em;
	}

	.review-row span { color: var(--fg-muted); text-align: right; }

	/* A colour in a review line: its swatch before its name */
	.review-row .tint-swatch {
		display: inline-block;
		width: 0.95em;
		height: 0.95em;
		margin-right: 0.45em;
		vertical-align: -0.12em;
	}

	/* Create Dashboard's review (.wizard-review): this face on top left,
	   the theme's settings under it (.review-theme, scrolling), the
	   widgets on the right, full height (.review-modules). Stacked on a
	   screen taller than it is wide, this face only as tall as its lines
	   and the other two sharing the rest. A theme's settings are in its
	   own groups (.review-group, the group's name over its lines). */
	.wizard-review {
		width: 100%;
		max-width: clamp(40em, 85vw, 72em);
		min-height: 0;
		display: grid;
		gap: 14px;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto minmax(0, 1fr) minmax(0, 1fr);
		grid-template-areas: "face" "theme" "modules";
	}
	.wizard-review:not(:has(.review-theme)) {
		grid-template-rows: auto minmax(0, 1fr);
		grid-template-areas: "face" "modules";
	}

	@media (orientation: landscape) {
		.wizard-review {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			grid-template-rows: auto minmax(0, 1fr);
			grid-template-areas: "face modules" "theme modules";
		}
		.wizard-review:not(:has(.review-theme)) {
			grid-template-rows: minmax(0, 1fr);
			grid-template-areas: "face modules";
		}
	}

	.wizard-review > .segment {
		min-height: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
	}
	.review-face { grid-area: face; }
	.review-theme { grid-area: theme; }
	.review-modules { grid-area: modules; }

	.review-group {
		margin: 1.1em 0 0.1em;
		color: var(--fg-muted);
		font-size: 0.78em;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.review-group:first-child { margin-top: 0; }

	/* A later part of a step's box, a little apart from what's above it
	   (a theme's own settings, the review's modules). Written twice so a
	   heading keeps it too: ".segment h2" sets every heading's margins
	   in a box, and counts for more than a class on its own. */
	.part,
	.segment h2.part { margin-top: 22px; }

	/* ===============================================================
	   THE WELCOME FACE (control-face.js, port 4000)
	   =============================================================== */
	body:where(.welcome-page) {
		min-height: 100vh;
		padding: 3em 1.5em;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1.75em;
	}

	/* The header box (its title and the line under it, like a widget's
	   page has) and the pane of faces under it: the same width, so they
	   line up. A title in a box reads against the glass, whatever is
	   behind the page. */
	body:where(.welcome-page) > .segment { width: 100%; max-width: 640px; }

	:where(.welcome-page) .actions { display: flex; gap: 0.75em; justify-content: center; }

	/* ---------------------------------------------------------------
	   The face picker: a pane of glass (.segment.face-list) of a fixed
	   height, not a box that grows to fit its content -- one face or
	   twenty, it's the same size. Content sits centred within it; only
	   becomes actually scrollable once it genuinely overflows.

	   Centred with auto margins on the first and last face, NOT with
	   justify-content: center. When the faces are taller than the box,
	   justify-content: center pushes the overflow out of the top as well
	   as the bottom, and the top part is above where a scroll bar can
	   ever reach: the first face was cut off and couldn't be scrolled
	   to (v1.19.5 and earlier). An auto margin shares out only the
	   space that's actually left, so when there's none it's zero and
	   the list starts at the top.

	   Generously padded on the sides on purpose: a clickable segment's hover
	   glow paints outside its own box, and this container clips
	   anything crossing its edge the moment overflow-y is set at
	   all -- not enough horizontal room here and the glow gets cut
	   off exactly where it should be brightest. Written as
	   .segment.face-list so it wins over a box's own padding.
	   --------------------------------------------------------------- */
	.face-list {
		width: 100%;
		max-width: 640px;
		height: min(620px, 62vh);
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75em;
		box-sizing: border-box;
		scrollbar-width: thin;
		scrollbar-color: var(--scroll-thumb) transparent;
	}
	.segment.face-list { padding: 2em 3em; }

	.face-list > :first-child { margin-top: auto; }
	.face-list > :last-child { margin-bottom: auto; }

	.face-list::-webkit-scrollbar { width: 8px; }
	.face-list::-webkit-scrollbar-track { background: transparent; }
	.face-list::-webkit-scrollbar-thumb {
		background: var(--scroll-thumb);
		border-radius: 0.25em;
	}

	/* The auto-advance timer is the central timer (.omni-timer.in-corner,
	   see "The timer"), in the bottom-left corner. Room for it at the
	   bottom, so Create a new face never ends up beside it on a narrow
	   screen. */
	body:where(.welcome-page):has(> .omni-timer) { padding-bottom: calc(1.5em + 3.2em + 1.5em); }

	:where(.welcome-page) .face {
		display: flex;
		flex-direction: column;
		gap: 0.25em;
		/* Spacing between faces comes from .face-list's own gap now,
		   not a margin on each one -- otherwise the last one would
		   carry unwanted space below it too */
		width: 100%;
	}

	:where(.welcome-page) .face span { color: var(--fg-muted); font-size: 0.8em; }

	/* ---------------------------------------------------------------
	   Centred page — one short thing in the middle of the screen, its
	   title over it: a face with no theme yet (.fallback-page, its
	   themes to pick from) and an Inport's page (.inport-page, the
	   controls a phone uses, with a smaller, quieter title since the
	   controls are the point, and nothing to select by accident).
	   --------------------------------------------------------------- */
	body:where(.centred-page) {
		/* min-height, not height: with more than fits, a fixed height
		   plus centring cuts the top off where it can't be scrolled to */
		min-height: 100vh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2em;
		padding: 1.5em;
	}
	:where(.centred-page) h1 { text-align: center; }

	:where(.fallback-page) .buttons { gap: 1em; justify-content: center; }

	/* ---------------------------------------------------------------
	   Getting Started (getting-started-page.js, 3999/getting-started):
	   one sheet at a time in the middle of the screen. Next pushes the
	   sheet on screen off to the left with the next one right behind it,
	   like sliding paper: both move together, the same distance, at the
	   same pace, a screen's width apart (.arriving, .leaving); with
	   reduced motion they fade instead. All the sheets share one place
	   (.gs-stage is a grid of one cell), each in the middle of it, so the
	   page never jumps when one is taller than the other.

	   .gs-welcome: the first sheet, room for the Omnia logo (.gs-logo)
	   over its title, its parts fading in one after another.
	   .gs-done: the last, "Done!" growing in with a glow, then "Enjoy!".
	   --------------------------------------------------------------- */
	body:where(.getting-started) {
		min-height: 100vh;
		display: flex;
		align-items: safe center;
		justify-content: safe center;
		padding: 1.5em;
		overflow-x: hidden;
	}
	.gs-stage { display: grid; width: 100%; max-width: 70em; }
	.gs-sheet { grid-area: 1 / 1; align-self: center; min-width: 0; width: 100%; max-width: 38em; justify-self: center; }
	/* A step whose sheet is a title in a box with other boxes under it
	   (each page of Your look): a little wider */
	.gs-sheet.gs-stack { max-width: 48em; display: flex; flex-direction: column; gap: 1em; }
	.gs-sheet.gs-stack > .gs-head { margin: 0; }
	.gs-sheet.gs-stack > .buttons.to-end { margin-top: 0; }
	/* One of the Appearance tab's boxes on its own, the sheet's full width
	   (on the tab it shares a row: .c3 and the like) */
	.gs-sheet .home-bento.gs-one { grid-template-columns: minmax(0, 1fr); max-width: none; margin: 0; }
	.gs-sheet .home-bento.gs-one > * { grid-column: 1 / -1; grid-row: auto; width: auto; margin: 0; }
	/* A sheet that needs the room for a while (the recovery questions, a
	   row each on a landscape screen) */
	.gs-sheet.gs-roomy { max-width: 64em; }
	/* A sheet that fills the screen (Add widgets to your dashboard): the
	   title box, then Create Dashboard's two boxes (.wizard-split) taking
	   whatever height is left, their lists scrolling inside them */
	.gs-sheet.gs-full { max-width: 72em; height: min(48em, calc(100vh - 3em)); }
	.gs-sheet.gs-full > .wizard-split { flex: 1 1 0; min-height: 0; max-width: none; }
	.gs-sheet.gs-full .segment h2 { margin: 0 0 14px 0; font-weight: 400; font-size: 0.95em; color: var(--fg-muted); }
	/* The Marketplace inside the wizard: Settings' own page in a frame
	   over the whole screen, its own Back button the way back */
	.gs-market { position: fixed; inset: 0; z-index: 90; }
	.gs-market-frame { width: 100%; height: 100%; border: 0; display: block; }
	/* Both sheets the same: one screen's width apart, moving together.
	   Back (.arriving-back, .leaving-back) is the same slide the other
	   way: the page comes back in from the left. */
	.gs-sheet.arriving { animation: gs-arrive 0.65s cubic-bezier(0.65, 0, 0.35, 1) both; }
	.gs-sheet.leaving { animation: gs-leave 0.65s cubic-bezier(0.65, 0, 0.35, 1) both; pointer-events: none; }
	.gs-sheet.arriving-back { animation: gs-arrive-back 0.65s cubic-bezier(0.65, 0, 0.35, 1) both; }
	.gs-sheet.leaving-back { animation: gs-leave-back 0.65s cubic-bezier(0.65, 0, 0.35, 1) both; pointer-events: none; }
	@keyframes gs-arrive { from { transform: translateX(100vw); } to { transform: none; } }
	@keyframes gs-leave { from { transform: none; } to { transform: translateX(-100vw); } }
	@keyframes gs-arrive-back { from { transform: translateX(-100vw); } to { transform: none; } }
	@keyframes gs-leave-back { from { transform: none; } to { transform: translateX(100vw); } }
	@media (prefers-reduced-motion: reduce) {
		.gs-sheet.arriving, .gs-sheet.arriving-back { animation: gs-fade-in 0.3s ease both; }
		.gs-sheet.leaving, .gs-sheet.leaving-back { animation: gs-fade-out 0.3s ease both; }
	}
	@keyframes gs-fade-in { from { opacity: 0; } to { opacity: 1; } }
	@keyframes gs-fade-out { from { opacity: 1; } to { opacity: 0; } }

	.gs-sheet > .segment > h1 { margin-top: 0; }
	.gs-sheet > .segment > .lede { margin-bottom: 1.2em; }
	.gs-sheet .buttons.to-end { margin-top: 1.2em; }
	/* What a step has to say (a PIN that doesn't match, a question with
	   no answer): bottom left, level with the buttons */
	.gs-sheet .buttons.to-end > .status:first-child { margin-right: auto; align-self: center; }

	.gs-welcome {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 1.2em;
	}
	/* Room for the Omnia logo, an SVG still to come */
	.gs-logo { width: 7em; height: 7em; }
	.gs-welcome > * { animation: gs-rise 1s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
	.gs-welcome > :nth-child(2) { animation-delay: 0.35s; }
	.gs-welcome > :nth-child(3) { animation-delay: 0.7s; }
	.gs-welcome > :nth-child(4) { animation-delay: 1.1s; }
	@keyframes gs-rise { from { opacity: 0; transform: translateY(0.8em); } to { opacity: 1; transform: none; } }
	/* "Welcome to Omnia": larger than a page's title, and as written
	   (not the Metro lower case) */
	.gs-welcome h1 { margin: 0; font-size: 3.6em; font-weight: 300; letter-spacing: -0.02em; line-height: 1.1; }
	.gs-welcome .lede { margin: 0; max-width: 26em; }

	.gs-done { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 0.4em; }
	.gs-done .gs-done-word {
		font-size: 4em;
		font-weight: 300;
		margin: 0;
		animation: gs-done-in 0.9s cubic-bezier(0.2, 1.4, 0.4, 1) both, gs-done-glow 2.2s ease-in-out 0.6s both;
	}
	.gs-done .lede { margin: 0; animation: gs-rise 0.9s ease 0.8s both; }
	@keyframes gs-done-in { from { opacity: 0; transform: scale(0.6); } to { opacity: 1; transform: none; } }
	@keyframes gs-done-glow {
		0%, 100% { text-shadow: 0 0 0 transparent; }
		45% { text-shadow: 0 0 28px var(--glow-strong); }
	}
	@media (prefers-reduced-motion: reduce) {
		.gs-welcome > *,
		.gs-done .gs-done-word,
		.gs-done .lede { animation: gs-fade-in 0.6s ease both; }
	}

	body:where(.inport-page) { -webkit-user-select: none; user-select: none; }
	/* ...except what's typed: a number box stays one you can select in
	   (and, on some phones, one you can type in at all) */
	:where(.inport-page) input { -webkit-user-select: text; user-select: text; }
	:where(.inport-page) h1 { font-size: 1.4em; opacity: 0.85; }
	:where(.inport-page) .controls { display: flex; flex-wrap: wrap; gap: 1em; justify-content: center; }
	:where(.inport-page) .list { width: 100%; max-width: 24em; }
	:where(.inport-page) .segment.clickable { text-decoration: none; color: var(--fg); }

	/* A big glass button: a tap target meant to be hit from a phone at
	   arm's length, not clicked with a mouse */
	.glass.big { padding: 1.5em 2.5em; font-size: 1.15em; }

	/* A number to type on an Inport's page: a plain box (not a button, so
	   no glow) holding its label, a big box to type in, and its own Save */
	.field.number-field {
		display: flex;
		flex-direction: column;
		gap: 0.75em;
		min-width: 12em;
		cursor: default;
	}
	.number-field label { font-size: 0.85em; opacity: 0.7; }
	.number-field input {
		background: var(--bg);
		border: 1px solid var(--glass-border);
		border-radius: 0.3333em;
		color: var(--fg);
		font-family: inherit;
		font-size: 1.5em;
		padding: 0.5em;
		width: 100%;
		text-align: center;
	}
	.number-field input:focus { outline: none; border-color: var(--fg-muted); }

	/* Done: a moment of green after a tap, so someone on a phone knows it
	   registered before the control resets itself */
	.done { background: rgba(120, 255, 160, 0.25) !important; }
`;
}

// The Settings home's elements (settings-home.js draws the page): the
// notch and the island, the strip of tabs, a tab's grid, the tiles, and
// fact rows. At the end of uiStyles, where they've always been on the page.
const SETTINGS_HOME_CSS = `
	/* ===============================================================
	   THE SETTINGS HOME: a page of tabs under a notch
	   ===============================================================
	   The page (body.settings-home) and its notch are drawn by
	   settings-home.js; what they look like is here, like everything
	   else. Its script only switches classes and sets CSS variables:
	   --tab on the page, --pan on the picture, --rows on a tab's grid. The island's
	   wheel is drawn by WHEEL_SCRIPT, below, also here.
	   --------------------------------------------------------------- */

	/* The notch: black, hanging from the top edge like a drop of water,
	   with "Settings" in it. Its top corners curve outward into the edge
	   (the two ears), its bottom corners are round. A filter draws the thin
	   light edge and the shadow around the whole shape, ears included, so
	   it shows on a black page.

	   Split the screen's width in three: the tip of the right ear, where
	   it meets the top edge, is on the first line. So the notch itself
	   ends an ear short of it. */
	.notch {
		--ear: 1.2em;
		position: fixed;
		top: 0;
		right: calc(100vw * 2 / 3 + var(--ear));
		z-index: 60;
		/* In em, like every padding, so the notch grows with the text size:
		   room either side of the word */
		padding: 0.55em 2.1em 0.8em;
		background: #000;
		border-radius: 0 0 2.25em 2.25em;
		/* Its thin light edge is brighter on the left, the side the light
		   comes from (The light), and its shadow falls to the bottom right */
		filter: drop-shadow(1px 0 0 rgba(255, 255, 255, 0.14))
			drop-shadow(-1px 0 0 rgba(255, 255, 255, 0.26))
			drop-shadow(0 1px 0 rgba(255, 255, 255, 0.16))
			drop-shadow(5px 10px 18px rgba(0, 0, 0, 0.5));
		transition: transform 0.45s cubic-bezier(0.2, 0.9, 0.25, 1.05);
	}

	/* The word: white on the black, whatever the font colour, so it reads
	   over any background */
	.notch > h1.notch-title {
		margin: 0;
		color: #fff;
		font-size: 2.1em;
		line-height: 1.25;
		white-space: nowrap;
	}

	/* The ears: a square at each top corner, black outside a quarter
	   circle, so the edge runs down smoothly into the notch's side. They
	   reach 1px under the notch so there's no seam. */
	.notch::before,
	.notch::after {
		content: "";
		position: absolute;
		top: 0;
		width: calc(var(--ear) + 1px);
		height: var(--ear);
		pointer-events: none;
	}
	.notch::before {
		right: calc(100% - 1px);
		background: radial-gradient(circle at 0 100%, transparent calc(var(--ear) - 0.5px), #000 var(--ear));
	}
	.notch::after {
		left: calc(100% - 1px);
		background: radial-gradient(circle at 100% 100%, transparent calc(var(--ear) - 0.5px), #000 var(--ear));
	}

	/* Up and out of sight: as the page fades out, and before it drops in
	   when the page fades in */
	.notch.notch-up { transform: translateY(-125%); transition-duration: 0.18s; }
	html.omni-arriving .notch { animation: notch-drop 0.5s cubic-bezier(0.2, 0.9, 0.25, 1.05) 0.3s both; }
	@keyframes notch-drop { from { transform: translateY(-125%); } to { transform: translateY(0); } }

	/* ---------------------------------------------------------------
	   The island: the wheel and the signal lamp
	   ---------------------------------------------------------------
	   The wheel and the signal lamp, near the top right with some room
	   above them, set side by side into a board of polished walnut (since
	   2.0.0; dark glass before), lit like everything else (The light): the
	   board casting a shadow, the wheel sunk into a slot cut in it, the
	   lamp (see "The signal lamp") in a round hole. The wood is drawn on
	   the island's .island-tray canvas by TRAY_SCRIPT. The second line of the three (two thirds
	   across) is where the wheel's left end stops curving and starts
	   being straight: the wheel starts half its height before it. On a
	   screen too narrow for that, the island keeps clear of the right
	   edge instead. */
	.island {
		--island: 3.5em;
		--island-gap: 0.6em;
		--wheel-w: clamp(13em, 22vw, 24em);
		position: fixed;
		z-index: 60;
		top: 1.75em;
		left: min(
			calc(100vw * 2 / 3 - var(--island) / 2),
			calc(100vw - var(--wheel-w) - var(--island-gap) - var(--island) - 1.25em)
		);
		display: flex;
		align-items: center;
		gap: var(--island-gap);
		/* The board: its rim of 0.4em round the two pieces, pulled back up
		   and left by as much, so the pieces stay where they were. The
		   wood itself is on the canvas behind them; the board only casts
		   its shadow here. Walnut whatever the page's colours. */
		padding: 0.4em;
		margin: -0.4em 0 0 -0.4em;
		border-radius: 999em;
		box-shadow:
			3px 6px 12px rgba(0, 0, 0, 0.45),
			12px 22px 44px rgba(0, 0, 0, 0.35);
		/* The drum's metal takes on the dark wood around it, not the
		   picture's colour */
		--surround: #3a2416;
		transition: transform 0.45s cubic-bezier(0.2, 0.9, 0.25, 1.05);
	}

	.island > * {
		flex: none;
		height: var(--island);
		box-sizing: border-box;
	}

	/* The wood, under everything else on the board */
	.island > .island-tray {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border-radius: 999em;
		pointer-events: none;
	}
	.island > :not(.island-tray) { position: relative; z-index: 1; }

	/* The signal lamp, in its hole in the board, at the island's height.
	   A link to the Network page, unless OmniCore can't change the Wi-Fi
	   here. */
	.island-lamp {
		display: block;
		width: var(--island);
		border-radius: 50%;
		text-decoration: none;
	}
	.island-lamp > .omni-lamp { --s: var(--island); }
	a.island-lamp:hover { filter: brightness(1.12); }
	.island-lamp:focus-visible,
	.island-wheel:has(.wheel-drum:focus-visible) { outline: 2px solid #fff; outline-offset: 3px; }

	/* The wheel: a slot in the tray, the drum drawn inside it */
	.island-wheel {
		position: relative;
		width: var(--wheel-w);
		border-radius: 999em;
		background: #000;
		overflow: hidden;
	}
	/* Over the drum: the slot's shade, deepest under its top lip, so the
	   drum sits down inside it rather than on top */
	.island-wheel::after {
		content: "";
		position: absolute;
		inset: 0;
		z-index: 1;
		border-radius: inherit;
		pointer-events: none;
		box-shadow:
			inset 0 4px 7px rgba(0, 0, 0, 0.85),
			inset 4px 0 8px rgba(0, 0, 0, 0.55),
			inset -3px -2px 5px rgba(0, 0, 0, 0.55),
			inset 0 -1px 0 rgba(255, 255, 255, 0.18);
	}
	/* And the metal takes on a little of the colour around it
	   (--surround: the picture's vibrant colour, or a grey; set with the
	   glass in backdrop.js): along both rims, and more on the lit left */
	.island-wheel::before {
		content: "";
		position: absolute;
		inset: 0;
		z-index: 1;
		border-radius: inherit;
		pointer-events: none;
		background:
			linear-gradient(to bottom, var(--surround, #7a7a7a) 0, transparent 24%, transparent 76%, var(--surround, #7a7a7a) 100%),
			linear-gradient(to right, var(--surround, #7a7a7a), transparent 40%);
		mix-blend-mode: overlay;
		opacity: 0.55;
	}
	.wheel-drum {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		touch-action: none;
		cursor: grab;
		outline: none;
	}
	.wheel-drum:active { cursor: grabbing; }
	.wheel-drum canvas { display: block; width: 100%; height: 100%; }

	/* Without the script: the four tabs as plain links in the pill,
	   which is as wide as they need. With it, the drum instead. */
	.wheel-links {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.9em;
		height: 100%;
		padding: 0 1.25em;
		font-size: 0.85em;
		white-space: nowrap;
	}
	.wheel-links a { color: #fff; text-decoration: none; }
	.wheel-links a:hover { text-decoration: underline; }
	html.home-tabs .wheel-links { display: none; }
	html:not(.home-tabs) .wheel-drum { display: none; }
	html:not(.home-tabs) .island-wheel { width: auto; }

	/* Up and out of sight as the page fades out; when the page fades in,
	   the wheel arrives first and the Wi-Fi circle after it */
	.island.island-up { transform: translateY(-160%); transition-duration: 0.18s; }
	html.omni-arriving .island > :not(.island-tray) { animation: island-pop 0.45s cubic-bezier(0.2, 0.9, 0.25, 1.25) both; }
	html.omni-arriving .island > .island-wheel { animation-delay: 0.3s; }
	html.omni-arriving .island > .island-lamp { animation-delay: 0.42s; }
	@keyframes island-pop { from { opacity: 0; transform: scale(0.6); } to { opacity: 1; transform: none; } }

	/* ---------------------------------------------------------------
	   A phone held upright: the notch in the middle of the top edge, the
	   island at the bottom, above the home bar, where a thumb reaches it
	   --------------------------------------------------------------- */
	@media (max-width: 42em) {
		.notch { right: auto; left: 50%; transform: translateX(-50%); }
		.notch.notch-up { transform: translate(-50%, -125%); }
		html.omni-arriving .notch { animation-name: notch-drop-middle; }
		@keyframes notch-drop-middle { from { transform: translate(-50%, -125%); } to { transform: translate(-50%, 0); } }

		.island {
			--island: 3.25em;
			--wheel-w: min(24em, calc(100vw - var(--island) - var(--island-gap) - 2em));
			top: auto;
			bottom: calc(0.9em + env(safe-area-inset-bottom, 0px));
			left: 50%;
			/* Centred by its middle, so its tray's rim needs no pulling back */
			margin: 0;
			transform: translateX(-50%);
		}
		.island.island-up { transform: translate(-50%, 200%); }
	}

	/* The page: the heading at the top, the tabs filling the rest, edge
	   to edge, so boxes slide in from the screen's edge rather than from
	   a margin. Room for the Back button is left inside each tab
	   instead. */
	body.settings-home {
		display: flex;
		flex-direction: column;
		height: 100vh;
		height: 100dvh;
		overflow: hidden;
		padding: 0;
	}

	body.settings-home:has(> .floating.bottom-right),
	body.settings-home:has(> .floating.top-left) { padding: 0; }
	html:has(body.settings-home) { height: 100%; }

	.home-head {
		flex: none;
		display: flex;
		align-items: center;
		min-height: 5.25em;
		padding: 0.9em 1.75em;
		/* The boxes' width plus the tab's own sides, so the heading
		   starts where the boxes do */
		max-width: calc(70em + 3.5em);
		width: 100%;
		margin: 0 auto;
		box-sizing: border-box;
	}

	.home-head h1 { margin: 0; }

	/* The tabs start 3em higher than they look, under the heading, with
	   that 3em given back as padding inside each tab. The strip cuts off
	   anything outside it, and a glowing box in the first row would have
	   its glow cut off in a straight line where the tabs begin. The extra
	   room is where that glow goes. */
	.home-panes { flex: 1; min-height: 0; position: relative; overflow: hidden; margin-top: -3em; }
	html:not(.home-tabs) .home-panes { margin-top: 0; }

	/* Without the script: one long page */
	html:not(.home-tabs) body.settings-home { height: auto; overflow: visible; }
	html:not(.home-tabs) .home-pane { padding: 0 1.75em 2em; }
	.pane-title { max-width: 70rem; margin: 1em auto 0.75em; font-size: 1.1em; }
	html.home-tabs .pane-title { display: none; }

	/* With it: one strip of the four tabs, scrolling sideways. No
	   scrollbar: the notch says where you are. */
	html.home-tabs .home-panes {
		width: 100%;
		max-width: 100vw;
		min-width: 0;
		align-self: stretch;
		overflow-x: auto;
		overflow-y: hidden;
		overscroll-behavior-x: contain;
		scrollbar-width: none;
	}
	html.home-tabs .home-panes::-webkit-scrollbar { display: none; }

	html.home-tabs .home-track {
		display: flex;
		width: max-content;
		height: 100%;
	}

	/* The picture pans along with the strip (--pan, 0 to 1, set on the
	   picture by the script as it scrolls): wide enough to pan three
	   quarters of a screen. Registered as not passed down, so changing it
	   on every frame touches the picture alone, never the rest of the
	   page (which made moving between tabs heavy, until it was fixed
	   during 2.0.0). */
	@property --pan { syntax: "<number>"; inherits: false; initial-value: 0; }
	html.home-tabs body.settings-home .omni-backdrop {
		right: auto;
		width: 175vw;
		transform: translateX(calc(var(--pan, 0) * -75vw));
	}

	/* Depth (since 2.0.0's lit glass, with the Depth switch on, which
	   the script marks html.depth): the picture, the strip of boxes and
	   the island shift against each other as the pointer moves or a
	   phone tilts. The script (depth, in settings-home.js) gives each
	   its own --shift-x and --shift-y. Registered as not passed down to
	   what's inside, so changing them on the strip doesn't make the
	   browser work out every box in it again on every frame: that's what
	   made the first version heavy. "translate" and "scale" add up with
	   the "transform" the pan, a lifted box and the island's coming and
	   going use already. */
	@property --shift-x { syntax: "<length>"; inherits: false; initial-value: 0px; }
	@property --shift-y { syntax: "<length>"; inherits: false; initial-value: 0px; }
	html.depth body.settings-home .omni-backdrop,
	html.depth .home-track,
	html.depth .island {
		translate: var(--shift-x) var(--shift-y);
	}
	/* The picture a little bigger, so moving it never shows its edge */
	html.depth body.settings-home .omni-backdrop { scale: 1.04; }

	@media (prefers-reduced-motion: reduce) {
		.notch, .island { transition: none; }
		html.omni-arriving .notch, html.omni-arriving .island > :not(.island-tray) { animation: none; }
	}

	/* The boxes: six columns, of different widths and heights, so a tab
	   isn't a row of even halves */
	.home-bento {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 1em;
		max-width: 70em;
		margin: 0 auto;
		/* Each box its own height, so a short one beside a tall one isn't
		   stretched into an empty frame; a box two rows tall (r2) fills
		   both */
		align-items: start;
	}

	.home-bento > .segment { margin: 0; min-width: 0; }
	.home-bento .c1 { grid-column: span 1; }
	.home-bento .c2 { grid-column: span 2; }
	.home-bento .c3 { grid-column: span 3; }
	.home-bento .c4 { grid-column: span 4; }
	.home-bento .c6 { grid-column: 1 / -1; }
	.home-bento .r2 { grid-row: span 2; align-self: stretch; }
	.home-bento .r3 { grid-row: span 3; align-self: stretch; }

	/* Lending room: a box with empty room at its end (.lends-room) gives
	   a little of it to the box after it (.borrows-room), which starts
	   that far to the left, so the gap between them stays the same. On
	   the Appearance tab, the Typography box gives the switches box room
	   (the profile box gave Typography room, until the switches box made
	   the row three boxes). The amount is 5em, the same for both (it
	   was a share of each box, which only matched while the two were the
	   same width). Only where the boxes sit side by side; on a phone they
	   stack and keep their full width. */
	@media (min-width: 42.01em) {
		.home-bento > .lends-room { width: calc(100% - 5em); }
		.home-bento > .borrows-room { margin-left: -5em; }
	}

	/* Anything but a phone held upright: the grid goes sideways. Two rows
	   that fit the screen (the first as tall as its boxes need, the second
	   what's left), and columns a sixth of the boxes' width that go on to
	   the right, so the first six are the screen and any more make the
	   tab wider. Each tab is at least a screen wide, its first screen in
	   the middle as before. */
	@media (min-width: 42.01em) {
		html.home-tabs .home-pane {
			--home-width: min(100vw - 3.5em, 70em);
			flex: none;
			height: 100%;
			min-width: 100vw;
			box-sizing: border-box;
			padding: 3.25em max(1.75em, calc((100vw - 70em) / 2)) 1.75em;
		}

		/* Room for the Back button in the bottom right corner */
		body.settings-home:has(> .floating.bottom-right) .home-pane { padding-bottom: 6em; }

		html.home-tabs .home-bento {
			height: 100%;
			max-width: none;
			margin: 0;
			grid-template-columns: none;
			/* The first row as tall as its boxes need, but never taller
			   than the room left once the second has at least 10em (or
			   45% on a very short screen); the second gets the rest. The
			   script then shares the height out fairly (rows(), through
			   --rows); this is how it starts. */
			grid-template-rows: var(--rows, minmax(0, auto) minmax(min(10em, 45%), 1fr));
			grid-auto-flow: column dense;
			grid-auto-columns: calc((var(--home-width) - 5em) / 6);
		}

		/* General and Appearance (.pane-centred): each box as tall as
		   what's in it, the boxes of a row ending level with each other
		   (the tallest decides), and the tab only as tall as its boxes, in
		   the middle of the screen, so tabs needn't be the same height.
		   Only when that's taller than the screen does the grid fill the
		   height (.home-fill, set by the script) and share it out as on
		   the other tabs. --lift is the script's too. */
		html.home-tabs .home-pane.pane-centred { display: flex; flex-direction: column; justify-content: center; }
		html.home-tabs .home-pane.pane-centred > .home-bento { flex: none; }
		html.home-tabs .home-pane.pane-centred > .home-bento:not(.home-fill) {
			height: auto;
			grid-template-rows: auto auto;
			/* In the middle of the screen itself (the script works out how
			   far: more is kept free above than below) */
			transform: translateY(calc(-1 * var(--lift, 0px)));
		}

		html.home-tabs .home-bento .c6 { grid-column: span 6; }

		/* Which row a box is on, so it stays there however the grid fills
		   (sideways, it fills each column top to bottom first). The boxes
		   of the first row end level with each other. */
		html.home-tabs .home-bento .row1 { grid-row: 1; align-self: stretch; }
		html.home-tabs .home-bento .row2 { grid-row: 2; align-self: stretch; }
		html.home-tabs .home-bento .r2 { grid-row: 1 / span 2; }

		/* A tab with a third row (About's release notes, until 2.0.0's
		   General tab): the first two as tall as their boxes need, the third the rest, so every tab ends level (the
		   script works it out, through --rows; this is how it starts). A
		   box three rows tall (r3) fills all three. */
		html.home-tabs .home-bento:has(> .row3) { grid-template-rows: var(--rows, minmax(0, auto) minmax(0, auto) minmax(0, 1fr)); }
		html.home-tabs .home-bento .row3 { grid-row: 3; align-self: stretch; }
		html.home-tabs .home-bento .r3 { grid-row: 1 / span var(--tall-rows, 3); }

		/* Resources: three big tiles that fill the screen, two rows of the
		   same height. Each has its own place, whatever order the page
		   has them in (a phone's): Manage Faces wide at the top, Installed
		   Resources under it, the Marketplace tall on the right. */
		html.home-tabs .home-pane[data-pane=resources] .home-bento { grid-template-rows: repeat(2, minmax(0, 1fr)); }
		html.home-tabs .home-bento > [data-tile=faces] { grid-column: 1 / span 4; grid-row: 1; }
		html.home-tabs .home-bento > [data-tile=installed] { grid-column: 1 / span 4; grid-row: 2; }
		html.home-tabs .home-bento > [data-tile=marketplace] { grid-column: 5 / span 2; grid-row: 1 / span 2; }
		html.home-tabs .home-bento > .home-tile { align-self: stretch; }

		/* General (since 2.0.0's General tab): Location, Network and
		   Security side by side, then Saved keys wide under the first two
		   and Factory reset under Security. Its tiles as tall as their
		   rows, no taller: the tab is only as tall as its boxes. (On About,
		   once System, OmniCore and Updates are on the first row and the
		   release notes in what's left.) */
		html.home-tabs .home-bento > [data-tile=location] { grid-column: 1 / span 2; grid-row: 1; }
		html.home-tabs .home-bento > [data-tile=network] { grid-column: 3 / span 2; grid-row: 1; }
		html.home-tabs .home-bento > [data-tile=security] { grid-column: 5 / span 2; grid-row: 1; }
		html.home-tabs .home-bento > [data-tile=saved-keys] { grid-column: 1 / span 4; grid-row: 2; }
		html.home-tabs .home-bento > [data-tile=factory-reset] { grid-column: 5 / span 2; grid-row: 2; }
		html.home-tabs .home-pane[data-pane=general] .home-tile { min-height: 0; gap: 0.9em; }

		/* A box never taller than its place; one with more in it scrolls
		   inside itself (box-scroll, set by the script only when needed) */
		html.home-tabs .home-bento > .segment { max-height: 100%; }
		html.home-tabs .home-bento > .segment.box-scroll {
			overflow-y: auto;
			overscroll-behavior: contain;
			scrollbar-width: thin;
			scrollbar-color: var(--scroll-thumb) transparent;
		}

		/* A box with a search list open never cuts the list off: the list
		   floats over the page, and only the window's edge limits it */
		html.home-tabs .home-bento > .segment.float-open { overflow: visible; }

		/* For a moment, while the script measures the height each box
		   wants: every box at its natural height */
		html.home-tabs .home-bento.measuring { grid-template-rows: auto auto auto !important; }
		html.home-tabs .home-bento.measuring > .segment { max-height: none; align-self: start; }
	}

	/* A whole box that is a link (Resources) */
	.home-tile {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 1.5em;
		min-height: 9.5em;
		color: var(--fg);
		text-decoration: none;
	}

	.tile-text { display: flex; flex-direction: column; gap: 0.25em; }

	/* The Marketplace tile with the registries' banners behind it
	   (MARKET_TILE_SCRIPT): the pictures fill the box, crossfading, and
	   darken towards the bottom so the name stays readable over any of
	   them, with black text too */
	.tile-slides {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
	}
	.tile-slides img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		opacity: 0;
		transition: opacity 1.2s ease;
	}
	.tile-slides img.on { opacity: 1; }
	.home-tile.has-slides .tile-slides::after {
		content: "";
		position: absolute;
		inset: 0;
		background: linear-gradient(to top, rgba(0, 0, 0, 0.75), rgba(0, 0, 0, 0.2) 60%, rgba(0, 0, 0, 0.05));
	}
	.home-tile { position: relative; }
	.home-tile > svg, .home-tile > .tile-text { position: relative; z-index: 1; }
	.home-tile.has-slides { color: #fff; }
	.home-tile.has-slides .tile-text > span { color: rgba(255, 255, 255, 0.85); }
	.home-tile.has-slides > svg { filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.5)); }
	@media (prefers-reduced-motion: reduce) {
		.tile-slides img { transition: none; }
	}
	.tile-text strong { font-size: 1.2em; font-weight: 600; }
	/* A tile for something that can't be taken back (Factory reset, since
	   2.0.0's General tab): its icon and name in the danger colour, and a
	   red glow round it all the time, so it reads as careful before anyone
	   reads it; pointed at, the glow grows, red rather than the usual
	   white (the same red as .glass-danger's). html in front so it
	   outweighs the ordinary hover in either colour set. */
	html .segment.clickable.tile-danger {
		box-shadow:
			var(--lit-face),
			var(--lit-drop),
			0 0 0 1px var(--danger-border),
			0 0 28px color-mix(in srgb, var(--danger) 28%, transparent),
			0 0 70px transparent;
	}
	html .segment.clickable.tile-danger:hover,
	html .segment.clickable.tile-danger:focus-visible {
		box-shadow:
			var(--lit-face),
			var(--lit-drop),
			0 0 0 1px var(--danger),
			0 0 32px color-mix(in srgb, var(--danger) 55%, transparent),
			0 0 70px color-mix(in srgb, var(--danger) 25%, transparent);
	}
	.home-tile.tile-danger > svg,
	.home-tile.tile-danger .tile-text strong { color: var(--danger); }


	/* A box that leads nowhere (staticTileHtml): its icon faded, so it
	   doesn't look like something to press */
	.home-tile-off > svg { opacity: 0.4; }
	.tile-text > span { color: var(--fg-muted); font-size: 0.9em; line-height: 1.45; }

	/* The background's preview on a tab: a strip rather than a whole
	   picture */
	.home-bento .backdrop-preview { aspect-ratio: auto; height: 10em; }

	/* A phone held upright: one column, and the notch at the top (the
	   island is at the bottom). Each tab a screen wide, scrolling up and down by itself; a sideways
	   swipe moves a whole tab at a time. */
	@media (max-width: 42em) {
		.home-head { padding: 1.25em 1em 0.5em; min-height: 4.5em; }
		/* Here the tabs start right under the notch, not 3em above it:
		   each tab scrolls up and down, and its boxes go out of sight at
		   the heading's lower edge instead of sliding over the heading
		   and the Back button. (A fade there would also stop the boxes'
		   frosted glass from blurring the picture, so it's a clean
		   edge.) */
		html.home-tabs .home-panes { scroll-snap-type: x mandatory; margin-top: 0; }
		/* While the wheel is held, the strip follows it freely; it snaps
		   to a tab again once the wheel lets go */
		html.wheel-turning .home-panes { scroll-snap-type: none; }
		html.home-tabs .home-pane {
			flex: none;
			width: 100vw;
			height: 100%;
			box-sizing: border-box;
			overflow-y: auto;
			overscroll-behavior-y: contain;
			scrollbar-width: thin;
			scrollbar-color: var(--scroll-thumb) transparent;
			scroll-snap-align: start;
			scroll-snap-stop: always;
			padding: 1em 1em 7em;
		}
		html:not(.home-tabs) .home-pane { padding: 0 1em 2em; }
		.home-bento { grid-template-columns: minmax(0, 1fr); }
		.home-bento .c1, .home-bento .c2, .home-bento .c3, .home-bento .c4 { grid-column: 1 / -1; }
		.home-bento .r2, .home-bento .r3 { grid-row: auto; }
		/* An empty box kept for later (General's) isn't drawn on a phone */
		.home-bento > .segment:empty { display: none; }
		.home-tile { min-height: 7.5em; }
	}

	/* The Back button in the top left: the heading starts after it. On a
	   phone held upright the heading is beside it. */
	body.settings-home:has(> .floating.top-left) .home-head { padding-left: 6em; }
	body.settings-home > .floating.top-left { top: 1.25em; }
	@media (max-width: 42em) {
		body.settings-home > .floating.top-left { top: 1.25em; }
		/* The island has the bottom: the sign-out button goes to the top
		   right */
		body.settings-home > .floating.bottom-right { bottom: auto; top: 1.25em; right: 1em; }
		body.settings-home:has(> .floating.bottom-right) .home-head { padding-right: 5.5em; }
		body.settings-home:has(> .floating.top-left) .home-head { padding-left: 5.5em; padding-top: 1.25em; min-height: 4.9em; }
	}

	/* ---------------------------------------------------------------
	   Fact rows — a label on the left and its value on the right, one
	   under another with a line between them: the About tab, the Network
	   page's Wi-Fi, a face's page (in a .facts list). A .hint in a row
	   goes under it, across the whole row. .fact-label and .fact-value
	   are a face's: its value in bold.

	   (Until 2.0.0's central theme there were two: the Settings home's
	   came later on the page and won, which put a face's hints on the
	   same line as its facts.)
	   --------------------------------------------------------------- */
	.facts { display: flex; flex-direction: column; margin-top: 10px; }
	.fact {
		display: grid;
		grid-template-columns: 1fr auto;
		column-gap: 1em;
		align-items: baseline;
		padding: 0.75em 0;
		border-top: 1px solid var(--segment-border);
		font-size: 0.95em;
	}
	.fact:first-child,
	.fact:first-of-type { border-top: none; }
	.fact span:first-child { color: var(--fg-muted); white-space: nowrap; }
	.fact > span:nth-child(2) { text-align: right; overflow-wrap: anywhere; }
	.fact-label { font-size: 0.9em; }
	.fact-value { font-weight: 600; font-variant-numeric: tabular-nums; }
	.fact .hint { grid-column: 1 / -1; margin: 2px 0 0 0; }
`;

// The island's wheel on the Settings home (settings-home.js): a ribbed
// drum turning inside a slot, like an old radio's tuning wheel, with the
// four tab names printed round it. The one in the middle, under the two
// amber pointers, is the tab you're on.
//
// Like the PIN dial, it has its own look whatever the page's colours:
// gunmetal rims with ribs, a satin black band with a radio dial's scale
// and the names in off-white paint, lit from a little left of straight
// on. The light stays still while the drum turns under it, so the shine
// doesn't move. The names are in the page's own font.
//
//   OmniWheel.mount(host, names, hooks) → { set(at, quiet) }
//
//   host     the .wheel-drum element, with a <canvas> in it
//   names    the tabs, in order
//   at       where the drum is, in tabs: 0 on the first, 1.5 halfway
//            between the second and the third
//   hooks    what the page does when it's turned:
//              turn(at)            dragged or scrolled to `at`
//              release(at, flick)  let go at `at`; `flick` is how many
//                                  tabs on it would coast (0 for a
//                                  scroll, more for a fast flick)
//              step(by)            Left (-1), Right (1), "home", "end"
//
// set() moves the drum to where the page is (its strip of tabs). While
// it's held, the drum goes where the finger does instead, and a little
// past either end, stiffly, as if against a stop; let go and it eases back.
// It clicks softly each time a name reaches the middle (`quiet` sets it
// without a click, as the page opens).
const WHEEL_SCRIPT = `
(function () {
	var LIGHT = -0.4;                 // where the light comes from, in radians
	var RIB = 3.6 * Math.PI / 180;    // one rib every 3.6 degrees of the drum
	var MARKS = 8;                    // scale marks from one name to the next

	function mount(host, names, hooks) {
		var canvas = host.querySelector("canvas");
		var ctx = canvas.getContext("2d");
		var shade = document.createElement("canvas");
		var last = names.length - 1;
		var step = 40 * Math.PI / 180;    // how far apart the names are; worked out for each size
		var geo = null;

		var target = 0;      // where the page says the drum is
		var shown = 0;       // where it's drawn, easing towards target
		var drawnAt = null;
		var held = false;    // a finger or the mouse on it
		var own = 0;         // where it is while held
		var lastX = 0, lastT = 0, speed = 0;
		var scrolling = null;
		var detent = null;
		var frame = null;

		// --- Sizes, and the drum's light, drawn once per size ---
		function resize() {
			var w = host.clientWidth, h = host.clientHeight;
			if (!w || !h) return false;
			var dpr = window.devicePixelRatio || 1;
			canvas.width = shade.width = Math.round(w * dpr);
			canvas.height = shade.height = Math.round(h * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

			geo = {
				w: w, h: h, dpr: dpr, cx: w / 2,
				R: w / 2 - h * 0.12,           // the drum's radius, seen edge on
				knurl: Math.round(h * 0.2),    // the ribbed rims, top and bottom
				lip: 2                         // the bright edge between rim and band
			};
			geo.bandTop = geo.knurl + geo.lip;
			geo.bandBottom = h - geo.knurl - geo.lip;

			// The names' size, and how far apart they sit on the drum: far
			// enough that the name in the middle and its squashed neighbour
			// never touch
			var family = getComputedStyle(host).fontFamily || "sans-serif";
			geo.font = "700 " + Math.round(Math.max(11, Math.min(15, h * 0.21))) + "px " + family;
			ctx.font = geo.font;
			var widest = 0;
			names.forEach(function (name) { widest = Math.max(widest, ctx.measureText(name.toUpperCase()).width); });
			var degrees = 30;
			while (degrees < 75) {
				var a = degrees * Math.PI / 180;
				if (geo.R * Math.sin(a) >= (widest / 2) * (1 + Math.cos(a)) + 14) break;
				degrees++;
			}
			step = degrees * Math.PI / 180;

			// The light never moves, so it's painted once, a column at a time
			var s = shade.getContext("2d");
			s.setTransform(dpr, 0, 0, dpr, 0, 0);
			s.fillStyle = "#000";
			s.fillRect(0, 0, w, h);
			for (var x = 0; x < w; x += 0.5) {
				var u = (x - geo.cx) / geo.R;
				if (Math.abs(u) >= 1) continue;
				var phi = Math.asin(u);
				var diff = Math.max(0, Math.cos(phi - LIGHT));
				var spec = Math.pow(Math.max(0, Math.cos(phi - LIGHT / 2)), 70);
				var fall = Math.pow(Math.cos(phi), 0.6);

				// The rims: brushed gunmetal
				var m = (34 + 96 * diff + 150 * spec) * fall;
				s.fillStyle = "rgb(" + (m * 0.94 | 0) + "," + (m * 0.97 | 0) + "," + (m | 0) + ")";
				s.fillRect(x, 0, 0.5, geo.knurl);
				s.fillRect(x, h - geo.knurl, 0.5, geo.knurl);

				// The edges between rim and band catch the most light
				var c = (60 + 150 * diff + 200 * spec) * fall;
				s.fillStyle = "rgb(" + (c | 0) + "," + (c | 0) + "," + (c | 0) + ")";
				s.fillRect(x, geo.knurl, 0.5, geo.lip);
				s.fillStyle = "rgb(" + (c * 0.55 | 0) + "," + (c * 0.55 | 0) + "," + (c * 0.55 | 0) + ")";
				s.fillRect(x, h - geo.knurl - geo.lip, 0.5, geo.lip);

				// The band the names are printed on: satin black
				var b = (10 + 30 * diff + 46 * spec) * fall;
				s.fillStyle = "rgb(" + (b | 0) + "," + (b | 0) + "," + ((b + 2) | 0) + ")";
				s.fillRect(x, geo.bandTop, 0.5, geo.bandBottom - geo.bandTop);
			}
			// The band is curved top to bottom too: darker at its edges
			var v = s.createLinearGradient(0, geo.bandTop, 0, geo.bandBottom);
			v.addColorStop(0, "rgba(0,0,0,0.45)");
			v.addColorStop(0.25, "rgba(0,0,0,0)");
			v.addColorStop(0.75, "rgba(0,0,0,0)");
			v.addColorStop(1, "rgba(0,0,0,0.55)");
			s.fillStyle = v;
			s.fillRect(0, geo.bandTop, w, geo.bandBottom - geo.bandTop);
			drawnAt = null;
			return true;
		}

		// --- A soft mechanical click: a short burst of filtered noise ---
		var audio = null;
		function click() {
			try {
				if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
				if (audio.state === "suspended") audio.resume();
				var noise = audio.createBuffer(1, Math.round(audio.sampleRate * 0.02), audio.sampleRate);
				var data = noise.getChannelData(0);
				for (var i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 6);
				var source = audio.createBufferSource();
				source.buffer = noise;
				var band = audio.createBiquadFilter();
				band.type = "bandpass";
				band.frequency.value = 3200;
				band.Q.value = 1.2;
				var gain = audio.createGain();
				gain.gain.value = 0.35;
				source.connect(band).connect(gain).connect(audio.destination);
				source.start();
			} catch (error) {}
			if (navigator.vibrate) {
				try { navigator.vibrate(4); } catch (error) {}
			}
		}

		function roundRect(x, y, w, h, r) {
			ctx.beginPath();
			ctx.moveTo(x + r, y);
			ctx.arcTo(x + w, y, x + w, y + h, r);
			ctx.arcTo(x + w, y + h, x, y + h, r);
			ctx.arcTo(x, y + h, x, y, r);
			ctx.arcTo(x, y, x + w, y, r);
			ctx.closePath();
		}

		// --- Drawing the drum at the place given (in tabs) ---
		function draw(at, smear) {
			var g = geo, w = g.w, h = g.h, cx = g.cx, R = g.R;
			var angle = at * step;
			ctx.clearRect(0, 0, w, h);
			ctx.drawImage(shade, 0, 0, w, h);

			// The ribs: each a ridge with a lit flank and a groove. Spinning
			// fast smears them, the way a real wheel does.
			var fade = 1 - 0.65 * smear;
			var first = Math.ceil((angle - Math.PI / 2) / RIB);
			var end = Math.floor((angle + Math.PI / 2) / RIB);
			for (var k = first; k <= end; k++) {
				var phi = k * RIB - angle;
				var c = Math.cos(phi);
				if (c <= 0.06) continue;
				var x = cx + R * Math.sin(phi);
				var pw = R * RIB * c;
				var lit = Math.max(0, Math.cos(phi - LIGHT - 0.5));
				ctx.fillStyle = "rgba(0,0,0," + ((0.5 + 0.35 * (1 - c)) * fade) + ")";
				ctx.fillRect(x + pw * 0.05, 0, pw * 0.42, g.knurl);
				ctx.fillRect(x + pw * 0.05, h - g.knurl, pw * 0.42, g.knurl);
				ctx.fillStyle = "rgba(255,255,255," + ((0.06 + 0.4 * lit * c) * fade) + ")";
				ctx.fillRect(x - pw * 0.3, 0, Math.max(0.5, pw * 0.2), g.knurl);
				ctx.fillRect(x - pw * 0.3, h - g.knurl, Math.max(0.5, pw * 0.2), g.knurl);
			}

			// The scale along the band, like a radio's dial: a long mark at
			// each name, a middle one halfway, short ones between
			var bandH = g.bandBottom - g.bandTop;
			var mStep = step / MARKS;
			var mFirst = Math.max(-MARKS, Math.ceil((angle - Math.PI / 2) / mStep));
			var mLast = Math.min(last * MARKS + MARKS, Math.floor((angle + Math.PI / 2) / mStep));
			for (var j = mFirst; j <= mLast; j++) {
				var p = j * mStep - angle;
				var cc = Math.cos(p);
				if (cc <= 0.08) continue;
				var mx = cx + R * Math.sin(p);
				var major = j % MARKS === 0;
				var half = j % (MARKS / 2) === 0;
				var len = bandH * (major ? 0.2 : half ? 0.14 : 0.08);
				var light = 0.5 + 0.5 * Math.max(0, Math.cos(p - LIGHT));
				ctx.fillStyle = "rgba(235,232,220," + ((major ? 0.85 : 0.45) * cc * light) + ")";
				var mw = Math.max(0.5, (major ? 1.6 : 1) * cc);
				ctx.fillRect(mx - mw / 2, g.bandBottom - 3 - len, mw, len);
				ctx.fillRect(mx - mw / 2, g.bandTop + 3, mw, len * 0.6);
			}

			// The names, in off-white paint in a shallow engraving (a dark
			// edge above), squashed as they turn away
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.font = g.font;
			var ty = g.bandTop + bandH * 0.5;
			for (var i = 0; i <= last; i++) {
				var theta = i * step - angle;
				var cos = Math.cos(theta);
				if (cos <= 0.1) continue;
				var tx = cx + R * Math.sin(theta);
				ctx.save();
				ctx.setTransform(g.dpr * cos, 0, 0, g.dpr, tx * g.dpr, ty * g.dpr);
				ctx.globalAlpha = Math.pow(cos, 2.2) * (0.55 + 0.45 * Math.max(0, Math.cos(theta - LIGHT)));
				ctx.fillStyle = "rgba(0,0,0,0.9)";
				ctx.fillText(names[i].toUpperCase(), 0, -0.8);
				ctx.fillStyle = "#efece2";
				ctx.fillText(names[i].toUpperCase(), 0, 0);
				ctx.restore();
			}

			// The slot: shadow under its top lip, a sliver of light on its
			// bottom lip, and the drum's ends falling into the dark
			var lip = ctx.createLinearGradient(0, 0, 0, h);
			lip.addColorStop(0, "rgba(0,0,0,0.9)");
			lip.addColorStop(0.16, "rgba(0,0,0,0.15)");
			lip.addColorStop(0.3, "rgba(0,0,0,0)");
			lip.addColorStop(0.82, "rgba(0,0,0,0)");
			lip.addColorStop(1, "rgba(0,0,0,0.6)");
			ctx.fillStyle = lip;
			ctx.fillRect(0, 0, w, h);

			var ends = ctx.createLinearGradient(0, 0, w, 0);
			ends.addColorStop(0, "rgba(0,0,0,1)");
			ends.addColorStop(0.1, "rgba(0,0,0,0.35)");
			ends.addColorStop(0.22, "rgba(0,0,0,0)");
			ends.addColorStop(0.78, "rgba(0,0,0,0)");
			ends.addColorStop(0.9, "rgba(0,0,0,0.35)");
			ends.addColorStop(1, "rgba(0,0,0,1)");
			ctx.fillStyle = ends;
			ctx.fillRect(0, 0, w, h);

			var bezel = ctx.createLinearGradient(0, 0, 0, h);
			bezel.addColorStop(0, "rgba(0,0,0,0.95)");
			bezel.addColorStop(0.5, "rgba(80,80,80,0.25)");
			bezel.addColorStop(1, "rgba(255,255,255,0.28)");
			ctx.strokeStyle = bezel;
			ctx.lineWidth = 2;
			roundRect(1, 1, w - 2, h - 2, (h - 2) / 2);
			ctx.stroke();

			// The pointers: small amber ones in the top and bottom lip
			ctx.fillStyle = "#ffb02e";
			ctx.shadowColor = "rgba(255,160,40,0.8)";
			ctx.shadowBlur = 6;
			ctx.beginPath();
			ctx.moveTo(cx - 4.5, 0); ctx.lineTo(cx + 4.5, 0); ctx.lineTo(cx, 7); ctx.fill();
			ctx.beginPath();
			ctx.moveTo(cx - 4.5, h); ctx.lineTo(cx + 4.5, h); ctx.lineTo(cx, h - 7); ctx.fill();
			ctx.shadowBlur = 0;

			// A faint glare across the top, as if under a window
			var glare = ctx.createLinearGradient(0, 0, 0, h * 0.5);
			glare.addColorStop(0, "rgba(255,255,255,0.07)");
			glare.addColorStop(1, "rgba(255,255,255,0)");
			ctx.fillStyle = glare;
			ctx.fillRect(0, 0, w, h * 0.5);
		}

		// --- Each frame while something's moving ---
		function tick() {
			frame = null;
			if (!geo && !resize()) return;
			var goal = held ? own : target;
			var before = shown;
			// Held, the drum is where the finger is; otherwise it eases to
			// where the page is (quickly: the strip is already moving)
			shown = held ? goal : shown + (goal - shown) * 0.35;
			if (Math.abs(goal - shown) < 0.0005) shown = goal;

			var now = Math.max(0, Math.min(last, Math.round(shown)));
			if (detent !== null && now !== detent) click();
			detent = now;

			if (drawnAt === null || shown !== drawnAt) {
				draw(shown, Math.min(1, Math.abs(shown - before) * step * 14));
				drawnAt = shown;
			}
			if (shown !== goal) frame = requestAnimationFrame(tick);
		}

		function soon() {
			if (frame === null) frame = requestAnimationFrame(tick);
		}

		// Past either end it stiffens, as if against a stop
		function turnBy(by) {
			if ((own < 0 && by < 0) || (own > last && by > 0)) by *= 0.3;
			own += by;
			hooks.turn(Math.max(0, Math.min(last, own)));
			soon();
		}

		// --- Dragging ---
		host.addEventListener("pointerdown", function (event) {
			if (event.button !== undefined && event.button !== 0) return;
			held = true;
			own = shown;
			speed = 0;
			lastX = event.clientX;
			lastT = performance.now();
			try { host.setPointerCapture(event.pointerId); } catch (error) {}
		});
		host.addEventListener("pointermove", function (event) {
			if (!held || !geo) return;
			// Dragging right pulls the drum's face right, bringing the
			// earlier tabs into the middle
			var by = -(event.clientX - lastX) / (geo.R * step);
			var time = performance.now();
			speed = by / Math.max(1, time - lastT);    // tabs a millisecond
			lastX = event.clientX;
			lastT = time;
			if (by) turnBy(by);
		});
		function letGo() {
			if (!held) return;
			held = false;
			// A flick coasts on: about a fifth of a second's worth
			var flick = performance.now() - lastT > 80 ? 0 : speed * 200;
			hooks.release(Math.max(0, Math.min(last, own)), flick);
			soon();
		}
		host.addEventListener("pointerup", letGo);
		host.addEventListener("pointercancel", letGo);

		// --- Scrolling on it, up and down or sideways ---
		host.addEventListener("wheel", function (event) {
			event.preventDefault();
			if (!scrolling) own = shown;
			var by = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
			if (event.deltaMode === 1) by *= 16;
			held = true;
			turnBy(by * 0.0055);
			clearTimeout(scrolling);
			scrolling = setTimeout(function () {
				scrolling = null;
				held = false;
				hooks.release(Math.max(0, Math.min(last, own)), 0);
				soon();
			}, 140);
		}, { passive: false });

		// --- The keys, with the wheel picked ---
		host.addEventListener("keydown", function (event) {
			var by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: "home", End: "end" }[event.key];
			if (by === undefined) return;
			event.preventDefault();
			hooks.step(by);
		});

		// A new size (the window, the text size): drawn again
		if (window.ResizeObserver) {
			new ResizeObserver(function () { geo = null; soon(); }).observe(host);
		}

		return {
			set: function (at, quiet) {
				target = Math.max(0, Math.min(last, at));
				if (quiet) {
					shown = target;
					detent = Math.round(target);
					drawnAt = null;
				}
				soon();
			}
		};
	}

	window.OmniWheel = { mount: mount };
})();
`;

// The round floating button (Back, and the corner buttons) and the room
// it keeps free at the top or bottom of the page. Part of uiStyles, and
// sent on its own (backButtonStyles) to the About face, whose pages keep
// their own look.
const FLOATING_CSS = `
	/* ---------------------------------------------------------------
	   Floating button — flat, NOT glossy, deliberately distinct from
	   the glass buttons above. Flashes on tap rather than glowing or
	   lifting.
	   --------------------------------------------------------------- */
	.floating {
		appearance: none;
		-webkit-appearance: none;
		position: fixed;
		z-index: 50;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 3.4em;
		height: 3.4em;
		border-radius: 50%;
		border: 1px solid var(--glass-border);
		background: var(--segment-bg);
		/* The glass's tint and Dim, as on every box (backdrop.js); none on
		   a page without them, such as the About face */
		background-image: linear-gradient(var(--glass-tint, transparent), var(--glass-tint, transparent));
		color: var(--fg);
		font-family: inherit;
		font-size: 1em;
		cursor: pointer;
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3), 0 0 30px transparent;
		transition: background-color 0.2s ease, box-shadow 0.25s ease;
	}

	/* It glows like any other button */
	.floating:hover,
	.floating:focus-visible {
		background-color: var(--glass-bg-hover);
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3), 0 0 30px var(--glow-strong);
		outline: none;
	}

	.floating:active,
	.floating.flash { background: var(--flash); }

	/* Corner is a user setting. Bottom-left is never offered — it's
	   reserved for the welcome face's auto-advance timer, so the two
	   can never collide. */
	.floating.bottom-right { bottom: 1.5em; right: 1.5em; }
	.floating.top-left { top: 1.5em; left: 1.5em; }

	/* With the button in the top-left corner, every page starts below
	   it instead of under it -- otherwise it sits on top of the page's
	   title. Room for the button (1.5em from the top, 3.4em tall) plus a
	   gap the same size as the one above it.

	   One rule for every page OmniCore draws, the About face's too,
	   whatever each page's own padding is: :has() asks "does this body
	   contain a top-left back button?", and that question outranks a
	   plain body { padding } wherever it's written. A browser too old to
	   know :has() just doesn't reserve the room -- the page looks
	   exactly as it did before.

	   Bottom-right gets the same at the bottom. A page scrolled all the
	   way down would otherwise end with its last segment under the button
	   -- and the last thing on a page is often a button of its own
	   (a module's Save | Remove). */
	body:has(> .floating.top-left) { padding-top: calc(1.5em + 3.4em + 1.5em); }
	body:has(> .floating.bottom-right) { padding-bottom: calc(1.5em + 3.4em + 1.5em); }

	/* The smaller corner button (the welcome face's Settings) keeps the
	   same room free at the top for its own size: on a phone the header
	   box would otherwise start under it */
	body:has(> .floating.top-right.corner-button) { padding-top: calc(1.5em + 2.75em + 1.5em); }
`;

// The back button Core puts on Face:1303's pages (about-face.js), which
// don't load uiStyles: the floating button, with the colours it needs
// set on the button itself, in the font colour's set.
function backButtonStyles() {
	const palette = PALETTES[colourSet()];
	return `.floating {
		--glass-border: ${palette.glassBorder};
		--segment-bg: ${palette.segmentBg};
		--fg: ${palette.fg};
		--glass-bg-hover: ${palette.glassBgHover};
		--glow-strong: ${palette.glowStrong};
		--flash: ${palette.flash};}` + FLOATING_CSS;
}

function uiStyles(options) {
	// options.device: the Default background, following the device's own
	// dark or light setting rather than an appearance profile (Getting
	// Started, and the screen before it, when no profile has been made
	// yet): white text on black, or black text on Beige Cream when the
	// device asks for light. Nothing behind the page.
	const device = Boolean(options && options.device);
	const settings = device ? { ...readSettings(), ...backdrop.PLAIN, fontColour: "white" } : readSettings();
	const forced = options && (options.forceSet === "light" || options.forceSet === "dark") ? options.forceSet : null;

	// The palette, then the glass (backdrop.js), which can override a
	// palette value or two.
	//
	// Which palette: the font colour's set (glassFor's `set`), unless
	// there's a picture or a colour behind the pages. Then the glass is
	// always glass, the dark set's, whichever the font colour, and only
	// the text colours are the font colour's (overPicturePalette).
	//
	// The curtain a page fades in from and out to (page-motion.js): the
	// page's own base colour, black or Beige Cream, rather than its grey
	const pictured = backdrop.hasBackdrop(settings);
	const set = forced || backdrop.glassFor(settings).set;
	const paletteFor = (which) => (pictured ? overPicturePalette(which) : PALETTES[which]);
	const curtain = (which) => `--curtain: ${curtainColour(settings, which)};`;
	const colours =
		`
	:root {${paletteVariables(paletteFor(set))}${backdrop.glassVariables(settings)}${curtain(set)}${timerStyleVariable(settings)}}
	${setRules(!pictured && set === "light")}` +
		(device && !forced
			? `
	@media (prefers-color-scheme: light) {
		:root {${paletteVariables(PALETTES.light)}${curtain("light")}}
		${setRules(true)}
	}`
			: "");

	// A font colour picked on the Appearance tab shows at once, before
	// it's saved: the page puts .font-white or .font-black on <html>.
	// Over a picture or a colour only the text's own colours follow, and
	// everything made of glass stays as it is. On the Default background
	// the whole set follows, since that's what the font colour picks
	// there: black or Beige Cream, and the glow or the lift on a hover.
	const fontClasses = pictured
		? `
	:root.font-white { ${textColourVariables("dark")} }
	:root.font-black { ${textColourVariables("light")} }`
		: `
	:root.font-white {${paletteVariables(PALETTES.dark)}${curtain("dark")}}
	${setRules(false, ":root.font-white ")}
	:root.font-black {${paletteVariables(PALETTES.light)}${curtain("light")}}
	${setRules(true, ":root.font-black ")}`;

	// With a picture behind the page, the faint blobs below have nothing
	// left to do: the picture is what the glass blurs.
	//
	// Since Phase A the picture is shown as it is, and the glass is what
	// keeps text readable (its Dim). The few things drawn straight on the
	// picture, with no box under them, need help of their own:
	//   - a page's title, and the line under it (the welcome face's, the
	//     setup wizard's): white or black by the background itself, never
	//     the font colour, which is for text on the glass
	//     (--on-picture-fg, from backdrop.js). Flat, like the rest of
	//     the title: no shadow, no glow.
	//   - a glass button that isn't in a box (Create a new face, on the
	//     welcome face): the glass's tint and Dim, like a box has, hovered
	//     or not
	//
	// And the green button (Save, Install): solid green with white words.
	// Its see-through green over a warm picture came out olive, with its
	// pale green words hard to read on it. Solid, it reads the same over
	// anything, whatever the font colour. Written with :root in front so
	// it wins over the button's own rules further down.
	const overPicture = backdrop.hasBackdrop(settings)
		? `
	body { background-image: none; }
	:root .btn-glossy-green {
		color: #fff;
		background: ${SOLID_GREEN.fill};
		border-color: ${SOLID_GREEN.border};
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 1px 3px rgba(0, 0, 0, 0.25);
	}
	:root .btn-glossy-green:hover:not(:disabled) { background: ${SOLID_GREEN.hover}; }
	:is(h1, h1 + .lede):not(.segment *, .modal *) { color: var(--on-picture-fg); }
	.glass:not(.segment *, .modal *),
	.glass:not(.segment *, .modal *):hover,
	.glass:not(.segment *, .modal *):focus-visible {
		background-image: linear-gradient(var(--glass-tint), var(--glass-tint));
	}`
		: "";

	return `
	${fontFace(settings)}

	:root {
		--font: ${fontStack(settings)};
		--font-size: ${Number(settings.uiFontSize) || 16}px;

		--radius: 0.75em;
		/* Room inside a row of a list, picked (.font-row) or not (.item) */
		--row-padding: 0.7em 0.9em;
	}
	${colours}

	* { box-sizing: border-box; }

	body {
		background: var(--bg);
		/* Soft, mostly-invisible blobs behind the content -- not
		   decoration for its own sake, but what backdrop-filter needs
		   to actually have something to blur. Without this, blurring a
		   flat solid colour returns the same flat solid colour, so the
		   whole "frosted glass" effect below contributes nothing at all
		   -- exactly what was happening before this existed. */
		background-image:
			radial-gradient(circle at 15% 20%, var(--ambient-a), transparent 42%),
			radial-gradient(circle at 85% 75%, var(--ambient-b), transparent 46%);
		background-attachment: fixed;
		color: var(--fg);
		font-family: var(--font);
		font-size: var(--font-size);
		margin: 0;
		/* Text on these pages is for reading, not typing: the ordinary
		   arrow over it, never the text cursor. Links and buttons still
		   show the hand (their own rules), and the text cursor is kept for
		   the places you type. */
		cursor: default;
	}
	/* A page shown in a frame over the takeover (Manual Setup): no
	   background of its own, so the takeover's glass shows through, and
	   a little room at its edges so a glow or a focus ring isn't cut off
	   by the frame. Its colour scheme is the frame's (.omni-net-setup is
	   dark): when the two differ, a browser paints the frame solid. */
	html.see-through { color-scheme: dark; }
	html.see-through body { background: transparent; padding: 0.25em; }

	input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=button]):not([type=submit]):not([type=file]),
	textarea,
	[contenteditable]:not([contenteditable=false]) {
		cursor: text;
	}
	${overPicture}

	${fontClasses}

	${CURTAIN_CSS}

	/* ---------------------------------------------------------------
	   The picture behind the page (since v2), when one is set in
	   Settings: drawn by backdropHtml() in backdrop.js as the first
	   thing in <body>. A layer fixed to the screen rather than
	   background-attachment: fixed, which iPhones don't honour.
	   Behind everything (z-index -1) and never in the way of a click.
	   Shown as it is, at the Picture brightness picked: what keeps text
	   readable is the glass over it (backdrop.js), not a veil over the
	   picture (which there was until Phase A of 2.0.0).
	   --------------------------------------------------------------- */
	.omni-backdrop {
		position: fixed;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		pointer-events: none;
		background: var(--bg);
	}

	.omni-backdrop picture { display: block; width: 100%; height: 100%; }

	/* A colour behind the pages instead of a picture (its colour is
	   --colour, on it): darker by brightness() like a picture, brighter by
	   white laid over it (--colour-lift), since brightness() can't make
	   black any brighter */
	.omni-colour {
		display: block;
		width: 100%;
		height: 100%;
		background:
			linear-gradient(rgba(255, 255, 255, var(--colour-lift, 0)), rgba(255, 255, 255, var(--colour-lift, 0))),
			var(--colour);
		filter: brightness(var(--colour-brightness, 1));
	}

	.omni-backdrop img,
	.omni-backdrop video {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		filter: brightness(var(--backdrop-brightness));
	}

	/* The background fading in (BACKDROP_SCRIPT in backdrop.js). A
	   picture or video still loading is hidden, showing the Default
	   colour, and fades in once it's ready. */
	.omni-backdrop picture,
	.omni-backdrop video { transition: opacity 0.7s ease; }
	.omni-backdrop.omni-waiting picture,
	.omni-backdrop.omni-waiting video { opacity: 0; }

	/* Just after a reload that changed the background (a new one, or Dark
	   and Light): a copy of the old one, on top of the new one, fading
	   away once the new one is ready */
	/* What was behind the last page, fading into this one's: how it
	   looked comes from the script as variables (--was-bg, --was-width,
	   --was-transform, --was-filter) */
	.omni-backdrop-was {
		position: fixed;
		top: 0;
		bottom: 0;
		left: 0;
		width: var(--was-width, 100%);
		transform: var(--was-transform, none);
		background: var(--was-bg, transparent);
		z-index: -1;
		overflow: hidden;
		pointer-events: none;
		transition: opacity 0.7s ease;
	}
	.omni-backdrop-was.going { opacity: 0; }
	.omni-backdrop-was img,
	.omni-backdrop-was .omni-colour {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.omni-backdrop-was img { filter: var(--was-filter, none); }
	.omni-backdrop-was .omni-colour { filter: var(--was-filter, brightness(var(--colour-brightness, 1))); }

	@media (prefers-reduced-motion: reduce) {
		.omni-backdrop picture,
		.omni-backdrop video,
		.omni-backdrop-was { transition: none; }
	}

	/* ---------------------------------------------------------------
	   Glossy button — the primary clickable thing throughout.
	   Deliberately glossy so it reads as clickable from across a room,
	   not just up close at a desk.

	   The glossiness has to hold up on its own, not lean entirely on
	   backdrop-filter -- a beveled edge (the inset highlight/shadow
	   below) reads as a lit, raised surface regardless of what's behind
	   it; the blur is a bonus on top of that, not the whole effect.
	   --------------------------------------------------------------- */
	.glass {
		appearance: none;
		-webkit-appearance: none;
		position: relative;
		overflow: hidden;
		background: var(--glass-bg);
		border: 1px solid var(--glass-border);
		border-radius: var(--radius);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		/* Two layers at rest: the insets are the bevel that makes it
		   read as glass regardless of what's behind it -- that's
		   surface material, not glow, and stays visible always. The
		   actual glow (a colored halo) is added only on :hover /
		   :focus-visible below -- a glow that's always on reads as
		   noise, not as feedback for anything. */
		box-shadow: var(--lit-raised), 0 0 30px transparent;
		color: var(--fg);
		font-family: inherit;
		font-size: 1em;
		padding: 0.9em 1.9em;
		cursor: pointer;
		transition: background 0.2s ease, transform 0.1s ease,
			box-shadow 0.2s ease;
	}

	/* :focus-visible alongside :hover, not instead of it -- a glow
	   that only ever fires on mouse hover leaves keyboard navigation
	   with no feedback at all */
	.glass:hover,
	.glass:focus-visible {
		background: var(--glass-bg-hover);
		box-shadow: var(--lit-raised), 0 0 30px var(--glow-strong);
	}

	/* Pressed: down into the glass, its shadow gone */
	.glass:active { transform: scale(0.97); box-shadow: var(--lit-pressed), 0 0 30px transparent; }

	/* Everything else you can point at fades its colours too, rather
	   than snapping, unless its own rule says how. :where() counts for
	   nothing against another rule, so any element with a transition of
	   its own keeps it. Colours only: things that move (a row being
	   dragged, a sliding tab) are left alone. */
	:where(a, button, input, select, textarea, summary, label,
		[role="button"], .option, .widget-choice, .result, .tab-btn) {
		transition: color 0.2s ease, background-color 0.2s ease,
			border-color 0.2s ease, box-shadow 0.25s ease, opacity 0.2s ease;
	}

	/* With reduced motion asked for, nothing grows or shrinks; colours
	   still fade, which isn't movement */
	@media (prefers-reduced-motion: reduce) {
		.segment.clickable:hover,
		.segment.clickable:focus-visible,
		.glass:active { transform: none; }
	}

	/* A button that can't be pressed right now (Update now without
	   Docker, Save while saving) has to look like it, or it reads as
	   broken when nothing happens. Faded, no glow, no press. */
	.glass:disabled {
		opacity: 0.45;
		cursor: not-allowed;
		transform: none;
		box-shadow: var(--lit-raised), 0 0 30px transparent;
		background: var(--glass-bg);
	}

	/* The reflection: a light sheen across the upper half, stronger
	   than a hairline so it reads clearly even with nothing behind the
	   element for the blur to catch */
	.glass::before {
		content: "";
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 55%;
		background: linear-gradient(
			to bottom, var(--glass-sheen-strong), transparent
		);
		pointer-events: none;
	}

	/* A smaller glass button, for a row's or a box heading's buttons; and
	   one as wide as its box (a pop-up's last, red button) */
	.glass.small { padding: 0.45em 0.9em; font-size: 0.85em; }
	.field > .glass.small { align-self: flex-start; }
	.glass.wide { width: 100%; }

	/* ---------------------------------------------------------------
	   Coloured buttons — for the few moments that should stand out from
	   the plain glass buttons: "Installed" in the Marketplace, and "Go
	   back" / "I understand" before a third-party source is added. Glass
	   too since v2: the green is a tint, not a solid block.

	     .btn-glossy .btn-glossy-green     the safe or finished choice
	     .btn-glossy .btn-glossy-neutral   the grey, second choice

	   These lived in admin-face.js until the Marketplace started using
	   them too. A basic button belongs with the other basic buttons, so
	   a later change of colours or style reaches every page at once.

	   The green reads its own set of variables (--success-button-*),
	   not --success, so making the button calmer never dims "good"
	   status text or a switch that's turned on.
	   --------------------------------------------------------------- */
	.btn-glossy {
		appearance: none;
		-webkit-appearance: none;
		display: inline-block;
		padding: 0.7857em 1.5714em;
		border-radius: 0.5714em;
		font-size: 0.875em;
		font-family: inherit;
		font-weight: 500;
		text-align: center;
		text-decoration: none;
		cursor: pointer;
		border: 1px solid var(--glass-border);
		box-shadow: var(--lit-raised);
	}

	/* A plain ring for the keyboard, like every other button */
	.btn-glossy:focus-visible {
		outline: none;
		box-shadow: 0 0 0 2px var(--glow-strong);
	}

	.btn-glossy:disabled { opacity: 0.5; cursor: not-allowed; }

	.btn-glossy-green {
		color: var(--success-button-text);
		background: var(--success-button);
		border-color: var(--success-button-border);
		box-shadow: var(--success-button-shadow);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
	}

	.btn-glossy-green:hover:not(:disabled) { background: var(--success-button-hover); }

	/* The second choice: plain glass, like the glass buttons */
	.btn-glossy-neutral {
		color: var(--fg);
		background: var(--glass-bg);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
	}

	.btn-glossy-neutral:hover:not(:disabled) { background: var(--glass-bg-hover); }

	/* ---------------------------------------------------------------
	   Toolbar — one row of controls for a list: a search box, a
	   Modules / Themes switch, a quiet count. The search box takes the
	   room that's left; everything else keeps its own size. On a narrow
	   screen the row wraps rather than squeezing the search box.

	   Only the layout. Put it on a .segment to get the box:

	     <div class="segment toolbar">
	       <input type="text" placeholder="Search">
	       <div class="tabs">...</div>
	       <span class="toolbar-note">9 items</span>
	     </div>
	   --------------------------------------------------------------- */
	.toolbar {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 1em;
	}

	.toolbar > input {
		flex: 1 1 14em;
		width: auto;
		min-width: 0;
		margin: 0;
	}

	.toolbar-note {
		color: var(--fg-muted);
		font-size: 0.85em;
		white-space: nowrap;
	}

	/* ---------------------------------------------------------------
	   Segment — the box every page is built from: each box in the bento of
	   Settings, the wizard's halves, a face in the welcome list, a
	   marketplace listing, a row in the font picker.

	   This used to be three near-identical rules with three names:
	   .card here, .tile in admin-face.js, and another .tile in
	   wizard-face.js, each with the same colour, border and corners
	   and slightly different padding. One rule now, so changing how a
	   box looks -- its colour, its corners, frosted glass -- is a change
	   in this one place.

	   Two kinds:
	     .segment             a container. Nothing happens on hover.
	     .segment.clickable   the whole box is a link or button. Glows
	                          (dark) or lifts (light) on hover, like
	                          every other clickable thing.

	   Frosted glass is --segment-blur, set with the other variables at
	   the top, and on since v2. A word of warning: a blurred box
	   becomes the frame for anything inside it with position: fixed.
	   A pop-up (.modal-backdrop) has to sit outside every segment, or
	   it would cover only its own box instead of the whole screen.
	   --------------------------------------------------------------- */
	.segment {
		/* Over the glass's own fill, three layers: the tint (a colour, a
		   little of it; --glass-tint is transparent until one is picked),
		   the sheen where the light lands, and the grain. Written as
		   parts rather than one background, so a hover can change the
		   fill (a colour, which can fade) and keep the rest (gradients,
		   which can't). The grain repeats; the others cover the box. */
		background-color: var(--segment-bg);
		background-image:
			linear-gradient(var(--glass-tint), var(--glass-tint)),
			var(--lit-sheen),
			var(--grain);
		background-size: auto, auto, 180px 180px;
		border: 1px solid var(--segment-border);
		border-radius: var(--radius);
		padding: 1.25em;
		/* Lit from the top left: its bevel, and two shadows falling to
		   the bottom right (The light, below) */
		box-shadow: var(--lit-face), var(--lit-drop);
		backdrop-filter: var(--segment-blur);
		-webkit-backdrop-filter: var(--segment-blur);
	}

	/* ---------------------------------------------------------------
	   The light (since 2.0.0's lit glass)
	   ---------------------------------------------------------------
	   One light for the whole page, up and to the left, the same as the
	   wheel's drum on the Settings home, so the glass and the drum look
	   like parts of one thing. A box is a slab of frosted glass with a
	   thickness:

	     its bevel    lit along the top and left, in shade along the
	                  bottom and right (--lit-face)
	     its edge     bright at the top left corner where the light hits,
	                  fading round the far sides (--lit-ring, below)
	     its sheen    soft, where the light lands (--lit-sheen)
	     its grain    fine noise, as real frosted glass has (--grain)
	     its shadows  a tight one and a wide soft one, both falling to
	                  the bottom right (--lit-drop)

	   A button stands up out of the glass (--lit-raised); a text box is
	   pressed into it (--lit-pressed). The colours are each palette's
	   own (lit* in PALETTES).

	   The edge is drawn over the box's own border, which goes clear.
	   Left out where the edge can't be drawn: a box that scrolls inside
	   itself (the edge would scroll away with what's in it) and the
	   Marketplace header with a banner (which uses ::before itself).
	   Those keep their border and bevel. Positioned with :where(), which
	   counts for nothing, so a box placed some other way (the
	   Marketplace's sticky toolbar) stays where its own rule puts it.
	   --------------------------------------------------------------- */
	:where(.segment) { position: relative; }
	.segment:not(.has-banner, .wizard-single, .face-list, .box-scroll) { border-color: transparent; }
	.segment:not(.has-banner, .wizard-single, .face-list, .box-scroll)::before {
		content: "";
		position: absolute;
		inset: 0;
		z-index: 2;
		border-radius: inherit;
		/* 1px at the usual text size */
		padding: 0.0625em;
		pointer-events: none;
		background: var(--lit-ring);
		/* Only the 1px rim of it: the middle is cut away */
		-webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
		-webkit-mask-composite: xor;
		mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
	}

	/* At rest a clickable box carries its glow already, fully
	   transparent, so a hover only changes colours. A browser can fade
	   between two shadows only when both have the same parts in the same
	   order; written any other way the glow just jumps on. */
	.segment.clickable {
		cursor: pointer;
		box-shadow:
			var(--lit-face),
			var(--lit-drop),
			0 0 0 1px transparent,
			0 0 32px transparent,
			0 0 70px transparent;
		transition: box-shadow 0.3s ease, transform 0.3s ease,
			background-color 0.3s ease;
	}

	/* How a clickable segment answers a hover differs between white
	   and black text; those rules are in setRules() near the top of
	   this file, with the colours. */

	/* ---------------------------------------------------------------
	   Box heading — a box's title: a segment's, or one at the top of a
	   form stack. In a .box-head it shares its line with something at
	   the end (an ⓘ, a "Look again" button).
	   --------------------------------------------------------------- */
	.segment h2,
	.box-head h2,
	.form-stack > h2 { margin: 0 0 4px 0; font-size: 1.05em; font-weight: 600; }
	.box-head { display: flex; align-items: center; justify-content: space-between; gap: 0.5em; }

	/* ---------------------------------------------------------------
	   Scrollable list — the list scrolls, the page doesn't. Nothing
	   else on screen should move just because a list happens to be
	   long.
	   --------------------------------------------------------------- */
	.list {
		display: flex;
		flex-direction: column;
		gap: 0.6em;
		overflow-y: auto;
		max-height: 60vh;
		border: 1px solid var(--segment-border);
		border-radius: var(--radius);
		padding: 1em 2em;
		box-sizing: border-box;
		scrollbar-width: thin;
		scrollbar-color: var(--scroll-thumb) transparent;
	}

	/* Without this, a list holding more than fits its max-height squeezes
	   every row below its own content height rather than scrolling --
	   flex children shrink by default. That's what clipped the text in
	   every row of the per-face Modules page. */
	.list > * { flex-shrink: 0; }

	.list::-webkit-scrollbar { width: 8px; }
	.list::-webkit-scrollbar-track { background: transparent; }
	.list::-webkit-scrollbar-thumb {
		background: var(--scroll-thumb);
		border-radius: 0.25em;
	}

	/* A single-line row you can pick, inside a .list: the name on the
	   left, a secondary label pinned to the right on the same line. The
	   font picker's results. A plain row, lit on hover, rather than a
	   box: since v2 a box is frosted glass with its own tint and glow,
	   and a list of them looked like a pile of cards. */
	.font-row {
		appearance: none;
		-webkit-appearance: none;
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1em;
		width: 100%;
		white-space: nowrap;
		text-align: left;
		font: inherit;
		color: var(--fg);
		background: transparent;
		border: 1px solid transparent;
		border-radius: 0.6em;
		padding: var(--row-padding);
		cursor: pointer;
	}

	.font-row:hover,
	.font-row:focus-visible {
		background: var(--glass-bg-hover);
		border-color: var(--glass-border);
		outline: none;
	}

	.font-row strong { overflow: hidden; text-overflow: ellipsis; font-size: 1.05em; }
	.font-row .hint { margin: 0; flex-shrink: 0; }

	/* A list inside a pop-up is part of the pop-up's glass: no frame of
	   its own */
	.modal .list { border: none; border-radius: 0; padding: 0; gap: 2px; }

	/* A tighter list, for rows that carry two lines and buttons (the
	   Network page's networks): less room around them */
	.list.tight { padding: 0.5em; gap: 2px; }

	/* A list that scrolls after a few rows, in a pop-up */
	.list.short { max-height: 16em; }

	/* ---------------------------------------------------------------
	   Item — a row with a second line under its name, maybe an icon at
	   the start (.item-main), and an icon or buttons at the end. On a
	   .font-row it can be picked; on its own it's a plain row whose
	   buttons do the picking. On a phone the buttons go under the name,
	   which keeps its room.

	     .item            the row
	     .item-main       an icon and the words, side by side
	     .item-text       the name, with .item-sub under it
	     .item-sub        the second line (.good: green, as for "In use")
	     .item-end        an icon at the end (a lock)
	     .item-actions    buttons at the end
	     .current         the one in use: its second line green
	     aria-disabled    can't be picked: quieter, unless it's .current
	   --------------------------------------------------------------- */
	.item {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5em 1em;
		white-space: normal;
	}
	.item:not(.font-row) { padding: var(--row-padding); }
	.item-main { display: flex; align-items: center; gap: 0.75em; min-width: 0; flex: 1 1 9em; }
	.item-text { display: flex; flex-direction: column; min-width: 0; flex: 1 1 9em; }
	.item-text > :first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.item-sub { color: var(--fg-muted); font-size: 0.8em; }
	.item-sub.good, .item.current .item-sub { color: var(--success); }
	.item svg { flex-shrink: 0; }
	.item-end { display: flex; align-items: center; flex-shrink: 0; color: var(--fg-muted); }
	/* Its buttons wrap onto another line rather than running off the edge
	   when there are more than fit (a profile's, on a phone) */
	.item-actions { display: flex; flex-wrap: wrap; gap: 0.4em; flex-shrink: 0; max-width: 100%; }
	.item[aria-disabled="true"] { cursor: default; }
	.item[aria-disabled="true"]:not(.current) { opacity: 0.5; }

	/* ---------------------------------------------------------------
	   Headline — a big icon, a name in large type and a line under it:
	   what something is right now (the Wi-Fi the server is on). The
	   line is quiet, or .good / .bad.
	   --------------------------------------------------------------- */
	.headline { display: flex; align-items: center; gap: 1em; margin: 0.25em 0 1em; }
	.headline svg { flex-shrink: 0; }
	.headline strong { display: block; font-size: 1.35em; font-weight: 600; overflow-wrap: anywhere; }
	.headline span { color: var(--fg-muted); font-size: 0.95em; }
	.headline .good { color: var(--success); }
	.headline .bad { color: var(--danger); }

	/* A row of two boxes where the second is the wider one (the
	   Network page: its Known networks have buttons on every row) */
	@media (orientation: landscape) {
		.bento-row.two.wide-second { grid-template-columns: 1fr 1.25fr; }
	}

	/* A signal-strength icon: the bars it doesn't have are .off */
	.signal .off { opacity: 0.25; }

	/* A small spinning ring before words that say something is under way
	   ("Looking for networks...") */
	.spinner {
		display: inline-block;
		width: 0.9em;
		height: 0.9em;
		margin-right: 0.5em;
		vertical-align: -0.1em;
		border: 2px solid currentColor;
		border-right-color: transparent;
		border-radius: 50%;
		animation: spinner 0.8s linear infinite;
	}
	@keyframes spinner { to { transform: rotate(360deg); } }
	@media (prefers-reduced-motion: reduce) { .spinner { animation-duration: 2.4s; } }

	/* ---------------------------------------------------------------
	   Form stack — a form's labels, boxes and buttons one under another,
	   evenly spaced: a pop-up's form, a password asked for under a list.
	   A .switch-row is a label with its switch at the end of the line;
	   Buttons under it go in a .buttons row.
	   --------------------------------------------------------------- */
	.form-stack { display: flex; flex-direction: column; gap: 0.6em; }
	.form-stack select,
	.form-stack input[type="text"],
	.form-stack input[type="password"] { width: 100%; box-sizing: border-box; }
	.form-stack .hint { margin: 0; }
	.switch-row { display: flex; align-items: center; justify-content: space-between; gap: 1em; }
	/* The same, centred: a code to scan with a line under it, one thing
	   at a time (Manual Setup's OmniSync view) */
	.form-stack.centred { align-items: center; text-align: center; }
	.form-stack.centred > p { margin: 0; max-width: 28em; }
	/* The screen before Getting Started: its one sentence on one line */
	.form-stack.centred.connect-stack > p { max-width: 44em; }
	/* ---------------------------------------------------------------
	   Buttons in a row — a few buttons side by side, each as wide as its
	   words, wrapping onto a second line when there isn't room. The
	   pop-up's two buttons are the same row with .dialog-buttons: a
	   little room above, and every button equally wide.
	   --------------------------------------------------------------- */
	.buttons { display: flex; flex-wrap: wrap; gap: 0.6em; }
	/* .to-end: the row at the end of its box, its buttons on the right,
	   with a line said beside them (Couldn't save.) on their left. The
	   Appearance tab's Cancel and Save. */
	.buttons.to-end { justify-content: flex-end; align-items: center; margin-top: auto; padding-top: 0.8em; }
	.buttons.to-end > .status { margin: 0 auto 0 0; }

	/* A row of buttons there only at times (the Appearance tab's Save and
	   Cancel, while something isn't saved) that keeps its room while it's
	   hidden: unseen and can't be pressed, but the box around it never
	   changes height, so the rows of a tab never reshape as it comes and
	   goes. Written with [hidden] and !important to win over the rule that
	   takes anything hidden out of the page. A line in the row that says
	   how things stand (.row-note, the Appearance tab's "Everything on
	   this tab is saved") stays: a line of its own over the buttons, so
	   the two buttons are always side by side under it, whatever the
	   box's width (beside them, a narrow box wrapped Save under Cancel). */
	.buttons.keeps-room[hidden] { display: flex !important; }
	.buttons.keeps-room[hidden] > :not(.row-note) { visibility: hidden; }
	.buttons.to-end > .row-note { flex: 1 1 100%; min-width: 0; margin: 0; }
	.buttons.to-end > .row-note ~ .status { margin: 0; }

	/* A tab's saving box (Appearance), with no heading: what's saved, a
	   warning when there's one, and Cancel and Save at its bottom right
	   only while something isn't saved. Its height never changes with
	   what it says. */
	.tab-actions { display: flex; flex-direction: column; gap: 0.6em; }
	.tab-actions p { margin: 0; font-size: 0.9em; line-height: 1.45; }
	.tab-actions .hint { color: var(--fg); }

	/* A QR code on its own, in a pop-up or a frame: Core's drawing
	   (qr.js), kept square, never bigger than a phone needs, and never
	   more than about half the screen's height */
	.qr-box { width: min(14em, 65vw, 45vh); margin: 0.25em auto 0.5em; }
	.qr-box svg { display: block; width: 100%; height: auto; border-radius: 0.5em; }

	/* The screen before Getting Started: the server's address, big enough
	   to read from across the room and type on another device, selected
	   whole with one click */
	.connect-address { margin: 0; font-size: 1.6em; font-weight: 600; letter-spacing: 0.02em; user-select: all; overflow-wrap: anywhere; }

	/* Something to read out or copy exactly, like a password shown on
	   request: one tap selects all of it */
	.secret {
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 1.05em;
		text-align: center;
		overflow-wrap: anywhere;
		user-select: all;
		margin: 0 0 0.25em;
	}

${FLOATING_CSS}

	/* ---------------------------------------------------------------
	   Corner button — the same round floating button, a size smaller,
	   top-right: the welcome face's Settings button, a gear. (Until
	   2.0.0's Appearance profiles the Light / Dark / Device switch sat
	   there, on the welcome face and the sign-in page.)
	   --------------------------------------------------------------- */
	.floating.top-right { top: 1.5em; right: 1.5em; }

	/* ---------------------------------------------------------------
	   Badge — a small outlined label that sits beside a word, such as
	   "dev" next to a development build's version. Says something about
	   the thing it's next to; it isn't a button and doesn't react.
	   --------------------------------------------------------------- */
	.badge {
		display: inline-block;
		margin-left: 0.5em;
		padding: 0.2em 0.55em;
		border: 1px solid var(--glass-border);
		border-radius: 0.5em;
		background: var(--hover-subtle);
		color: var(--fg-muted);
		font-size: 0.7em;
		font-weight: 600;
		letter-spacing: 0.04em;
		line-height: 1.2;
		vertical-align: middle;
	}

	/* A badge you can press (Pinned, which lets Auto move a slider
	   again): the same label, as a button */
	.badge.badge-button {
		appearance: none;
		-webkit-appearance: none;
		font-family: inherit;
		cursor: pointer;
		transition: background-color 0.2s ease, color 0.2s ease;
	}
	.badge.badge-button:hover,
	.badge.badge-button:focus-visible {
		outline: none;
		background: var(--glass-bg-hover);
		color: var(--fg);
	}

	.corner-button {
		width: 2.75em;
		height: 2.75em;
	}

	.corner-button svg {
		width: 1.25em;
		height: 1.25em;
	}

	.muted { color: var(--fg-muted); }

	/* The on/off toggle is the checkbox itself, drawn as one: see
	   "Toggle" below (every checkbox, since the v2 test run). The old
	   .switch, a label with its own track and knob, was never used on a
	   page and has gone. */

	/* ---------------------------------------------------------------
	   Tabs — a segmented choice between a small, fixed set of named
	   options. Used both where each option reveals different content
	   below it (Automatic vs Set it myself), and where the options are
	   just named positions rather than a true binary (back button
	   corner) -- in both cases what makes it tabs rather than a switch
	   is that the options are labelled things, not an on/off state.
	   --------------------------------------------------------------- */
	.tabs {
		display: inline-flex;
		background: var(--segment-bg);
		border: 1px solid var(--segment-border);
		border-radius: var(--radius);
		padding: 0.1875em;
		gap: 3px;
	}

	.tab-btn {
		appearance: none;
		-webkit-appearance: none;
		background: transparent;
		border: none;
		border-radius: calc(var(--radius) - 0.1974em);
		color: var(--fg-muted);
		font-family: inherit;
		font-size: 0.95em;
		padding: 0.6em 1.2em;
		cursor: pointer;
		transition: background 0.15s ease, color 0.15s ease;
	}

	.tab-btn.active {
		background: var(--glass-bg-hover);
		color: var(--fg);
		box-shadow: inset 0 1px 0 var(--glass-sheen);
	}

	.tab-btn:focus-visible {
		outline: none;
		box-shadow: 0 0 0 2px var(--glow-strong);
	}

	.tab-btn:disabled { opacity: 0.4; cursor: default; }

	/* A number stepper: down button, the value, up button. Used
	   wherever a small bounded number is set (text size, and anything
	   later that needs the same shape) rather than a slider — a slider
	   is for a continuous range you drag through; this is a small set
	   of discrete steps someone taps through one at a time. */
	/* ---------------------------------------------------------------
	   Modal — a floating panel over a dimmed backdrop.

	   Used where a control needs more room than its segment can give it
	   without the segment growing and shoving the rest of the layout
	   around: the font picker's results list, the location search.
	   Centred rather than anchored under whatever opened it, since a
	   segment's position varies with the layout and an anchored panel
	   would clip at the screen edge.
	   --------------------------------------------------------------- */
	/* ---------------------------------------------------------------
	   Form primitives.

	   These lived only in admin-face.js until the wizard was rebuilt on
	   this library and turned out to need every one of them -- labels,
	   inputs, .field, .help and the rest. Copying them into the wizard
	   would have recreated exactly the duplicate-stylesheet problem
	   that rebuild existed to remove, so they moved here instead, where
	   both faces read one copy.
	   --------------------------------------------------------------- */
	h1 { font-weight: 300; font-size: 1.75em; margin: 0; }
	/* A page's own title, on the page rather than in a box ("settings",
	   a face's name, "welcome!"): the Metro way, as Windows Phone wrote
	   "history" at the top of a screen. Large, thin, lower case and set
	   close, flat with no shadow. A title in a box, a pop-up, the Wi-Fi
	   takeover or an Inport's page keeps its own. */
	h1:not(.segment *, .modal *, .omni-net-takeover *, .inport-page *, .gs-welcome *) {
		font-size: 2.6em;
		letter-spacing: -0.03em;
		line-height: 1.05;
		text-transform: lowercase;
	}
	.lede { color: var(--fg-muted); font-size: 0.875em; margin: 0.6em 0 0 0; }

	label {
		display: block;
		font-size: 0.875em;
		color: var(--fg-muted);
		margin-bottom: 8px;
	}

	.field { margin-bottom: 20px; }

	/* A compact settings form (a face's theme page, see renderFields in
	   admin-face.js): help sits behind an ⓘ by the setting's name
	   (.setting-head), an on/off switch at the end of its name's line
	   (.setting-line), and a few short choices as a row of buttons
	   across the box (.setting-choices, the .tabs look) or colour chips
	   (.setting-swatches, the .tint-chips look). */
	.setting-head { display: flex; align-items: center; gap: 0.35em; margin-bottom: 8px; }
	.setting-head label, .setting-head h2 { margin-bottom: 0; }
	.setting-line { display: flex; align-items: center; gap: 0.35em; }
	.setting-line label { margin-bottom: 0; }
	.setting-line input[role="switch"] { margin-left: auto; flex: none; }
	.setting-choices { display: flex; width: 100%; }
	/* Little room at the sides, so the words fit even with two columns
	   of boxes on an upright screen; cut short only as a last resort */
	.setting-choices .tab-btn {
		flex: 1;
		min-width: 0;
		padding-left: 0.5em;
		padding-right: 0.5em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.setting-swatches { gap: 6px; }
	.help { font-size: 0.75em; color: var(--fg-muted); margin-top: 6px; }
	/* Quieter words under or beside something, saying why or what to
	   expect. One for every page since 2.0.0's central theme (the
	   Settings pages had a copy of their own, which won there). */
	.hint { display: block; color: var(--fg-muted); font-size: 13px; margin: 4px 0 8px 0; }
	.empty { color: var(--fg-muted); font-size: 0.875em; }

	input[type="text"],
	input[type="url"],
	input[type="number"],
	input[type="password"],
	select {
		width: 100%;
		box-sizing: border-box;
		background: var(--glass-bg);
		border: 1px solid var(--glass-border);
		/* Pressed into the glass (The light) */
		box-shadow: var(--lit-pressed);
		border-radius: 0.625em;
		color: var(--fg);
		font-family: inherit;
		font-size: 1em;
		padding: 0.75em 1em;
	}

	/* ---------------------------------------------------------------
	   A number with its unit beside it, on one line: "Refresh every
	   [ 10 ] minutes". The box is only as wide as a number needs, so
	   the unit reads as part of the same sentence. A setting asks for
	   it with "unit"; the refresh setting always has "minutes".
	   --------------------------------------------------------------- */
	.unit-row { display: flex; align-items: center; gap: 0.75em; }
	.unit-row input[type="number"] { width: 7em; flex: none; }
	.unit-row .unit { color: var(--fg-muted); }

	/* ---------------------------------------------------------------
	   Password box with a Show / Hide button inside its right end, so a
	   typo can be checked before it's sent. The button only swaps the
	   box between a password box and a plain text box; what's typed
	   never leaves the page because of it. Wired up by
	   PASSWORD_TOGGLE_SCRIPT.
	   --------------------------------------------------------------- */
	.password-field { position: relative; }

	/* Room on the right so typed text never runs under the button */
	.password-field > input { padding-right: 4.5em; }

	.password-toggle {
		appearance: none;
		-webkit-appearance: none;
		position: absolute;
		top: 50%;
		right: 0.5em;
		transform: translateY(-50%);
		background: none;
		border: 0;
		border-radius: 0.5em;
		color: var(--fg-muted);
		font-family: inherit;
		font-size: 0.8em;
		padding: 0.4em 0.7em;
		cursor: pointer;
	}

	.password-toggle:hover,
	.password-toggle:focus-visible {
		color: var(--fg);
		background: var(--hover-subtle);
	}

	/* ---------------------------------------------------------------
	   Toggle — every on/off choice on OmniCore's own pages (since v2,
	   no checkboxes). Still a real checkbox underneath, so a keyboard,
	   a screen reader and a form treat it as one; it's only drawn as a
	   glass track with a knob that slides across, lit when on. Write
	   role="switch" on it so a screen reader says "switch".
	   --------------------------------------------------------------- */
	input[type="checkbox"] {
		appearance: none;
		-webkit-appearance: none;
		position: relative;
		flex: none;
		box-sizing: border-box;
		width: 2.75em;
		height: 1.6em;
		margin: 0;
		font-size: inherit;
		vertical-align: middle;
		border-radius: 99em;
		background-color: var(--glass-bg);
		border: 1px solid var(--glass-border);
		box-shadow: inset 0 1px 0 var(--glass-sheen);
		cursor: pointer;
		transition: background-color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
	}

	input[type="checkbox"]::before {
		content: "";
		position: absolute;
		top: 50%;
		left: 0.2em;
		width: 1.1em;
		height: 1.1em;
		border-radius: 50%;
		background-color: var(--fg-muted);
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
		transform: translateY(-50%);
		transition: transform 0.28s cubic-bezier(0.3, 0.7, 0.3, 1.15), background-color 0.25s ease;
	}

	input[type="checkbox"]:checked {
		background-color: color-mix(in srgb, var(--success) 55%, transparent);
		border-color: color-mix(in srgb, var(--success) 70%, transparent);
	}

	input[type="checkbox"]:checked::before {
		background-color: #fff;
		transform: translate(calc(2.75em - 1.1em - 0.4em - 2px), -50%);
	}

	input[type="checkbox"]:hover { box-shadow: inset 0 1px 0 var(--glass-sheen), 0 0 14px var(--glow); }
	input[type="checkbox"]:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--glow-strong); }
	input[type="checkbox"]:disabled { opacity: 0.45; cursor: not-allowed; }

	/* ---------------------------------------------------------------
	   Slider — one look for every slider: a thin glass track, filled
	   up to the knob, and a round knob that glows when it's held or
	   pointed at. The filled part follows --fill, which CONTROLS_SCRIPT
	   keeps up to date (Firefox fills it by itself).
	   --------------------------------------------------------------- */
	input[type="range"] {
		appearance: none;
		-webkit-appearance: none;
		width: 100%;
		height: 1.6em;
		margin: 0;
		background: transparent;
		cursor: pointer;
	}

	input[type="range"]::-webkit-slider-runnable-track {
		height: 0.4em;
		border-radius: 99em;
		border: 1px solid var(--glass-border);
		background: linear-gradient(
			to right,
			color-mix(in srgb, var(--fg) 70%, transparent) var(--fill, 0%),
			var(--glass-bg-hover) var(--fill, 0%)
		);
	}

	input[type="range"]::-moz-range-track {
		height: 0.4em;
		border-radius: 99em;
		border: 1px solid var(--glass-border);
		background: var(--glass-bg-hover);
	}

	input[type="range"]::-moz-range-progress {
		height: 0.4em;
		border-radius: 99em;
		background: color-mix(in srgb, var(--fg) 70%, transparent);
	}

	input[type="range"]::-webkit-slider-thumb {
		-webkit-appearance: none;
		width: 1.15em;
		height: 1.15em;
		margin-top: calc((0.4em - 1.15em) / 2 - 1px);
		border-radius: 50%;
		background: var(--fg);
		border: none;
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
		transition: box-shadow 0.2s ease;
	}

	input[type="range"]::-moz-range-thumb {
		width: 1.15em;
		height: 1.15em;
		border-radius: 50%;
		background: var(--fg);
		border: none;
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
		transition: box-shadow 0.2s ease;
	}

	input[type="range"]:hover::-webkit-slider-thumb,
	input[type="range"]:active::-webkit-slider-thumb,
	input[type="range"]:focus-visible::-webkit-slider-thumb {
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4), 0 0 0 6px var(--glass-bg-hover), 0 0 16px var(--glow);
	}

	input[type="range"]:hover::-moz-range-thumb,
	input[type="range"]:active::-moz-range-thumb,
	input[type="range"]:focus-visible::-moz-range-thumb {
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4), 0 0 0 6px var(--glass-bg-hover), 0 0 16px var(--glow);
	}

	input[type="range"]:focus-visible { outline: none; }
	input[type="range"]:disabled { opacity: 0.45; cursor: not-allowed; }

	/* ---------------------------------------------------------------
	   A slider setting (a module's or theme's "type": "slider", see
	   slider-field.js): the slider above, with words under its track
	   and never a number. Each word sits at its place along the track
	   (--at: 0% for the first, 100% for the last), pulled back by the
	   same share of its own width, so the first starts at the left end,
	   the last ends at the right end, and a middle one is centred under
	   the middle.
	   --------------------------------------------------------------- */
	.slider-field { display: flex; flex-direction: column; gap: 0.25em; }

	/* ---------------------------------------------------------------
	   A brightness setting (a module's or theme's "type": "brightness",
	   see brightness-field.js): drawn like Picture brightness on the
	   Appearance tab, the name with its reading beside it in a
	   .slider-head, and the slider under them. The reading
	   (.brightness-reading) is muted text that CONTROLS_SCRIPT rewrites
	   as the knob moves: Original, or how much darker or brighter.
	   --------------------------------------------------------------- */
	.brightness-field { display: flex; flex-direction: column; gap: 0.25em; }
	.brightness-reading { font-weight: 400; }

	/* ---------------------------------------------------------------
	   A direction setting (unreleased, after 2.0.2; "type": "direction",
	   see direction-field.js): which way a gradient runs. The name with
	   the direction in words (.direction-reading) in a .slider-head, and
	   under them a round dial (.direction-dial) filled with the gradient
	   itself, running at --angle, from --dial-from to --dial-to (the
	   setting's two colour settings, when it names them; the glass's own
	   white otherwise). Eight ticks round its edge mark the compass
	   directions it snaps to. The knob (.direction-knob) sits on the
	   edge where the gradient runs to, turned by --turn, which keeps
	   counting past 360 so it always goes the short way round.
	   CONTROLS_SCRIPT runs it. While it's dragged (.dragging) the knob
	   follows the pointer with no delay.
	   --------------------------------------------------------------- */
	.direction-field { display: flex; flex-direction: column; gap: 0.6em; }
	.direction-reading { font-weight: 400; }

	.direction-dial {
		position: relative;
		width: 6.5em;
		height: 6.5em;
		margin: 0.45em 0 0.45em 0.45em;
		border-radius: 50%;
		background: linear-gradient(
			var(--angle, 180deg),
			var(--dial-from, rgba(255, 255, 255, 0.06)),
			var(--dial-to, rgba(255, 255, 255, 0.55))
		);
		border: 1px solid var(--glass-border);
		box-shadow: var(--lit-pressed);
		cursor: grab;
		touch-action: none;
	}

	.direction-dial.dragging { cursor: grabbing; }

	.direction-dial:focus-visible {
		outline: 2px solid var(--glow-strong);
		outline-offset: 0.55em;
	}

	/* The eight ticks: short marks in a ring just outside the dial */
	.direction-dial::before {
		content: "";
		position: absolute;
		inset: -0.45em;
		border-radius: 50%;
		background: repeating-conic-gradient(from -1.5deg, var(--fg-muted) 0deg 3deg, transparent 3deg 45deg);
		-webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 0.3em), #000 calc(100% - 0.3em));
		mask: radial-gradient(farthest-side, transparent calc(100% - 0.3em), #000 calc(100% - 0.3em));
		pointer-events: none;
	}

	/* The knob and the line out to it, turned as one */
	.direction-knob {
		position: absolute;
		inset: 0;
		transform: rotate(var(--turn, var(--angle, 180deg)));
		transition: transform 0.18s ease;
		pointer-events: none;
	}

	.direction-dial.dragging .direction-knob { transition: none; }

	.direction-knob::before {
		content: "";
		position: absolute;
		left: 50%;
		top: 18%;
		bottom: 50%;
		width: 2px;
		transform: translateX(-50%);
		border-radius: 0.0625em;
		background: rgba(255, 255, 255, 0.85);
		box-shadow: 0 0 4px rgba(0, 0, 0, 0.45);
	}

	.direction-knob::after {
		content: "";
		position: absolute;
		left: 50%;
		top: 12%;
		width: 1.05em;
		height: 1.05em;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: #fff;
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5), 0 0 0 3px rgba(255, 255, 255, 0.25);
	}

	@media (prefers-reduced-motion: reduce) {
		.direction-knob { transition: none; }
	}

	/* ---------------------------------------------------------------
	   A picture setting (unreleased, after 2.0.2; "type": "picture", see
	   picture-field.js): the picture small, in the shape of a screen
	   (.picture-frame, 16:9, the picture covering it), or "No picture
	   yet" (.picture-none) in its place, with Choose a picture and
	   Remove under it. .has-picture is on the field while one is picked.
	   What went wrong sending one is said under the buttons
	   (.picture-said).
	   --------------------------------------------------------------- */
	.picture-field { display: flex; flex-direction: column; gap: 0.6em; }

	.picture-frame {
		position: relative;
		aspect-ratio: 16 / 9;
		border-radius: 0.625em;
		overflow: hidden;
		border: 1px solid var(--glass-border);
		box-shadow: var(--lit-pressed);
		background: var(--well-bg);
		display: grid;
		place-items: center;
	}

	.picture-shown { width: 100%; height: 100%; object-fit: cover; display: block; }
	/* With a picture in it, black round its edges while it loads, as a screen */
	.picture-field.has-picture .picture-frame { background: #000; }
	.picture-none { color: var(--fg-muted); font-size: 0.875em; }
	.picture-field .buttons { margin: 0; }
	.picture-said:empty { display: none; }
	.picture-said { margin: 0; }

	.slider-words {
		position: relative;
		height: 1.35em;
		font-size: 0.85em;
		color: var(--fg-muted);
	}

	.slider-words span {
		position: absolute;
		top: 0;
		left: var(--at, 0%);
		transform: translateX(calc(-1 * var(--at, 0%)));
		white-space: nowrap;
	}

	@media (prefers-reduced-motion: reduce) {
		input[type="checkbox"]::before { transition: none; }
	}

	input[type="color"] {
		width: 100%;
		height: 46px;
		background: var(--glass-bg);
		border: 1px solid var(--glass-border);
		border-radius: 0.625em;
		padding: 0.25em;
		cursor: pointer;
	}

	/* A dropdown's own popup falls back to the browser's colours unless
	   told otherwise, which means white on white in a dark interface */
	option {
		background: var(--bg);
		color: var(--fg);
	}

	/* ---------------------------------------------------------------
	   Glass drop-downs (unreleased, after 2.0.2). Where the browser
	   lets a page draw a drop-down's list itself (appearance:
	   base-select, Chrome and Edge 135 and newer), its list is a pane of
	   the same frosted glass as a pop-up, with rounded rows, a tick by
	   the one picked and a little drop as it opens. Only with a mouse
	   (pointer: fine): on a touch screen the phone's own picker is
	   easier to use, so it stays. Firefox and older browsers keep their
	   plain list, given the page's colours by the rule above.
	   --------------------------------------------------------------- */
	@supports (appearance: base-select) {
		@media (pointer: fine) {
			select,
			select::picker(select) {
				appearance: base-select;
			}

			/* The closed box: the same as a text box, with the picked
			   choice's words and a small chevron at its right end */
			select {
				display: flex;
				align-items: center;
				gap: 0.5em;
				cursor: pointer;
			}

			select:hover { background: var(--glass-bg-hover); }

			select::picker-icon {
				content: "";
				width: 0.45em;
				height: 0.45em;
				margin-left: auto;
				border-right: 2px solid var(--fg-muted);
				border-bottom: 2px solid var(--fg-muted);
				transform: translateY(-25%) rotate(45deg);
				transition: transform 0.2s ease;
			}

			/* Turned over while the list is open */
			select:open::picker-icon { transform: translateY(25%) rotate(225deg); }

			/* The list: a pane of the pop-ups' glass, just under the box */
			select::picker(select) {
				margin-top: 0.35em;
				padding: 0.3em;
				max-height: min(22em, 60vh);
				overflow-y: auto;
				color: var(--fg);
				background-color: var(--segment-bg);
				background-image:
					linear-gradient(var(--glass-tint), var(--glass-tint)),
					linear-gradient(var(--modal-shade), var(--modal-shade));
				border: 1px solid var(--segment-border);
				border-radius: 0.75em;
				box-shadow: var(--lit-face), 6px 14px 36px rgba(0, 0, 0, 0.45);
				backdrop-filter: blur(max(var(--glass-blur), 16px)) saturate(var(--glass-saturate));
				-webkit-backdrop-filter: blur(max(var(--glass-blur), 16px)) saturate(var(--glass-saturate));
				/* It fades in and drops a few pixels into place */
				opacity: 0;
				translate: 0 -6px;
				transition:
					opacity 0.16s ease,
					translate 0.16s ease,
					display 0.16s allow-discrete,
					overlay 0.16s allow-discrete;
			}

			select:open::picker(select) { opacity: 1; translate: 0 0; }

			@starting-style {
				select:open::picker(select) { opacity: 0; translate: 0 -6px; }
			}

			/* One choice: a rounded row, lit under the mouse */
			select option {
				display: flex;
				align-items: center;
				gap: 0.6em;
				padding: 0.55em 0.8em;
				border-radius: 0.5em;
				background: transparent;
				color: var(--fg);
				cursor: pointer;
			}

			select option:hover,
			select option:focus-visible {
				background: var(--glass-bg-hover);
				outline: none;
			}

			select option:checked { font-weight: 600; }

			/* The tick by the one picked, at the end of its row */
			select option::checkmark {
				order: 1;
				margin-left: auto;
				content: "✓";
				color: var(--success);
			}

			select option:disabled { color: var(--disabled-text); cursor: default; }

			@media (prefers-reduced-motion: reduce) {
				select::picker(select),
				select::picker-icon { transition: none; }
			}
		}
	}

	.option {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 0.6579em 1.0526em;
		border: 1px solid var(--border);
		border-radius: 0.6579em;
		margin-bottom: 8px;
		cursor: pointer;
		font-size: 0.95em;
	}

	.option:hover { background: var(--hover-subtle); }
	.option input[type="radio"] { width: 17px; height: 17px; }

	/* A toggle in a row sits at its end, after the words, as in the
	   settings of a phone */
	.option input[type="checkbox"] { order: 2; margin-left: auto; }

	/* The widget type picker: one button per widget type a module offers
	   (Month View, Agenda View...), at the top of an instance's settings.
	   Shaped like the option rows above so it reads as part of the same
	   form, but laid out as a grid, since it's a pick-one row of named
	   choices rather than a list. Only shown for a module that actually
	   offers a choice. */
	.widget-picker {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 8px;
	}

	.widget-choice {
		appearance: none;
		-webkit-appearance: none;
		display: block;
		width: 100%;
		text-align: left;
		font-family: inherit;
		font-size: 0.95em;
		color: var(--fg);
		background: var(--segment-bg);
		border: 1px solid var(--segment-border);
		border-radius: 0.6579em;
		padding: 0.7895em 0.9211em;
		cursor: pointer;
		transition: background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
	}

	.widget-choice:hover { background: var(--hover-subtle); }

	.widget-choice.active {
		background: var(--glass-bg-hover);
		border-color: var(--glass-border);
		box-shadow: inset 0 1px 0 var(--glass-sheen), 0 0 0 1px var(--glass-border);
	}

	.widget-choice:focus-visible {
		outline: none;
		box-shadow: 0 0 0 2px var(--glow-strong);
	}

	.widget-choice strong { display: block; font-weight: 500; }

	.widget-choice small {
		display: block;
		color: var(--fg-muted);
		font-size: 0.8em;
		margin-top: 3px;
	}

	/* A setting that belongs to a widget type other than the one picked.
	   Hidden with a class, not style.display, so it can't fight with a
	   field that's hidden because of another field's value (showWhen). */
	.widget-off { display: none !important; }

	.search-row { display: flex; gap: 8px; }
	.search-row input { flex: 1; }

	.result {
		display: block;
		width: 100%;
		text-align: left;
		background: var(--input-bg);
		border: 1px solid var(--segment-border);
		border-radius: 0.5714em;
		color: var(--fg);
		font-size: 0.875em;
		font-family: inherit;
		padding: 0.7143em 1em;
		margin-top: 8px;
		cursor: pointer;
	}

	.result:hover { background: var(--segment-border); }

	/* No min-height and no margin-top of its own -- the body's flex
	   gap between its children already provides spacing here. This is
	   exactly as tall as whatever text it holds, no taller, and
	   collapses entirely rather than reserving space for a message
	   that, most of the time, is never going to appear. */
	/* Hidden means hidden, whatever display an element's own rule gives
	   it (a .list is display: flex, which would otherwise win) */
	[hidden] { display: none !important; }

	/* A setting on its way out (omniReveal in CONTROLS_SCRIPT): already
	   hidden, so the page counts it as gone, but still drawn the way it
	   was until it has shrunk away. Nothing in it can be clicked. */
	[hidden].leaving { display: var(--leaving-display, block) !important; pointer-events: none; }

	.status { font-size: 0.875em; }
	.status.good { color: var(--success); }
	.status.bad { color: var(--danger); }
	.status:empty { display: none; }

	/* A status line that keeps its room while it has nothing to say
	   (the Create Dashboard wizard's, over its dock): one line, there
	   from the start, so nothing above or below it moves when it speaks */
	.status.keeps-room { min-height: 1.45em; line-height: 1.45; margin: 0; text-align: center; }
	.status.keeps-room:empty { display: block; }

	/* ---------------------------------------------------------------
	   Step dock — the wizard's navigation, floating at the bottom.

	   One continuous capsule rather than separate pill buttons sitting
	   inside a larger pill: these are three distinct actions, not a
	   "pick one and see it highlighted" choice, so nothing in here is
	   ever filled in or marked active the way a tab would be. The only
	   separation is a thin rule between labels.

	   The capsule's width doesn't change with how many sections are in
	   it -- two or three, the outer shape is identical and the
	   sections inside redistribute. A control that resizes depending
	   on which step you're on would make the whole page feel like it's
	   shifting underfoot while moving through a wizard.
	   --------------------------------------------------------------- */
	/* Sits in the page's own flow rather than floating over it. Floating
	   meant reserving bottom padding and trusting no content ever grew
	   past it -- a bet that lost the moment a step's content was taller
	   than expected and slid underneath. In flow, overlapping is not a
	   thing that can happen. */
	.dock {
		flex-shrink: 0;
		display: flex;
		align-items: stretch;
		background: var(--glass-bg);
		/* The glass's tint and Dim, as on every box (backdrop.js) */
		background-image: linear-gradient(var(--glass-tint, transparent), var(--glass-tint, transparent));
		border: 1px solid var(--glass-border);
		border-radius: 999em;
		box-shadow:
			inset 0 1px 0 var(--glass-sheen),
			0 4px 20px rgba(0, 0, 0, 0.4);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);

		/* Deliberately NOT overflow: hidden. That would clip each
		   section neatly to the pill, but it clips the hover glow too,
		   cutting off the very thing that makes these read as the same
		   buttons used everywhere else. The end sections carry the
		   radius themselves instead, below. */

		/* Portrait: spans the screen with a comfortable margin either
		   side. Landscape: a settled width rather than stretched across
		   a wide monitor, where a navigation control the full width of
		   the screen would be absurd. */
		width: calc(100vw - 3em);
		max-width: 26em;
	}

	@media (orientation: landscape) {
		.dock { width: 30em; max-width: 30em; }
	}

	.dock button {
		appearance: none;
		-webkit-appearance: none;
		position: relative;
		flex: 1 1 0;
		background: transparent;
		border: none;
		color: var(--fg);
		font-family: inherit;
		font-size: 0.95em;
		padding: 1em 0.5em;
		cursor: pointer;
		transition: background 0.15s ease, box-shadow 0.2s ease;
	}

	/* The same light sheen across the top that .glass has. A section
	   can't use .glass itself -- that carries its own border, radius
	   and background, which would draw a separate button inside the
	   capsule rather than a section of it -- so the glass treatment is
	   applied to the section directly. */
	.dock button::before {
		content: "";
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 55%;
		background: linear-gradient(
			to bottom, var(--glass-sheen-strong), transparent
		);
		pointer-events: none;
	}

	/* The same three-layer treatment .glass uses, so a dock section
	   glows exactly like every other button in OmniCore rather than
	   approximating it. The last layer is the halo -- outward, not
	   inset: an inset shadow of the same size reads as a dark vignette,
	   which is the opposite of a glow. */
	.dock button:hover,
	.dock button:focus-visible {
		background: var(--glass-bg-hover);
		box-shadow:
			inset 0 1px 0 var(--glass-sheen),
			inset 0 -1px 0 rgba(0, 0, 0, 0.2),
			0 0 30px var(--glow-strong);
	}

	/* The divider, drawn as a left border on every section after the
	   first -- so it only ever appears BETWEEN labels, and a capsule
	   with two sections gets exactly one, with no extra work. */
	.dock button + button { border-left: 1px solid var(--glass-border); }

	/* What overflow: hidden used to do, without clipping the glow. The
	   sheen (::before) needs the same radius as its button, not just
	   the button itself -- the sheen is a sharp-cornered rectangle by
	   default, and with nothing clipping it any more, a square corner
	   sitting inside a now-rounded button pokes out past the edge. That
	   stray corner, catching the light from the sheen gradient, is
	   exactly the odd bright patch this was producing. */
	.dock button:first-child,
	.dock button:first-child::before {
		border-top-left-radius: 999em;
		border-bottom-left-radius: 999em;
	}

	.dock button:last-child,
	.dock button:last-child::before {
		border-top-right-radius: 999em;
		border-bottom-right-radius: 999em;
	}

	.dock button:focus-visible { outline: none; }

	/* A section that can't be pressed right now (Save while saving):
	   faded, no glow, the same as a disabled .glass button. */
	.dock button:disabled {
		opacity: 0.45;
		cursor: not-allowed;
		box-shadow: none;
		background: transparent;
	}

	/* A section that destroys something (Remove): red label, and a red
	   halo in place of the white one on hover, so it reads as different
	   from the safe action beside it before it's pressed. Whatever it
	   does should still ask first; the colour is a warning, not the
	   safeguard. */
	.dock button.danger { color: var(--danger); }

	.dock button.danger:hover,
	.dock button.danger:focus-visible {
		box-shadow:
			inset 0 1px 0 var(--glass-sheen),
			inset 0 -1px 0 rgba(0, 0, 0, 0.2),
			0 0 30px color-mix(in srgb, var(--danger) 55%, transparent);
	}

	/* ---------------------------------------------------------------
	   A list that fills the height it's given rather than stopping at
	   a fixed one.

	   The plain .list above caps at 60vh, which is right when a list
	   sits inside a segment that's only as tall as its own content. In a
	   segment that's been stretched to fill the screen, that same cap
	   would leave a short scrolling list marooned in a tall empty box.
	   This one grows to whatever its parent gives it and only starts
	   scrolling once it genuinely runs out.
	   --------------------------------------------------------------- */
	.list-fill {
		flex: 1 1 0;
		min-height: 0;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 0.6em;
		border: 1px solid var(--segment-border);
		border-radius: var(--radius);
		padding: 1em;
		box-sizing: border-box;
		scrollbar-width: thin;
		scrollbar-color: var(--scroll-thumb) transparent;
	}

	.list-fill::-webkit-scrollbar { width: 8px; }
	.list-fill::-webkit-scrollbar-track { background: transparent; }
	.list-fill::-webkit-scrollbar-thumb {
		background: var(--scroll-thumb);
		border-radius: 0.25em;
	}

	/* A pop-up: the page dimmed behind it, and the pop-up itself frosted
	   glass, like the boxes (since v2).

	   The dimmed page is blurred a little too, but on a layer of its own
	   (::before) rather than on .modal-backdrop. A blur on an element
	   stops anything inside it from blurring what's behind the element,
	   so the pop-up's own glass would only see a flat dark colour. */
	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.45);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1.5em;
		z-index: 100;
	}

	.modal-backdrop::before {
		content: "";
		position: absolute;
		inset: 0;
		z-index: -1;
		backdrop-filter: blur(3px);
		-webkit-backdrop-filter: blur(3px);
	}

	.modal-backdrop[hidden] { display: none; }

	/* The same glass as a box: its fill, the tint, the light edge, the
	   blur picked in Settings. Two things more, because a pop-up sits on
	   top of text rather than a picture: a little shade (--modal-shade,
	   in setRules) and at least 16px of blur, so what's behind it can
	   never be read through it, even with the blur turned right down. */
	.modal {
		width: 100%;
		max-width: 26em;
		max-height: 80vh;
		display: flex;
		flex-direction: column;
		gap: 0.9em;
		background-color: var(--segment-bg);
		background-image:
			linear-gradient(var(--glass-tint), var(--glass-tint)),
			linear-gradient(var(--modal-shade), var(--modal-shade));
		border: 1px solid var(--segment-border);
		border-radius: var(--radius);
		box-shadow: var(--lit-face), 8px 18px 48px rgba(0, 0, 0, 0.45);
		backdrop-filter: blur(max(var(--glass-blur), 16px)) saturate(var(--glass-saturate));
		-webkit-backdrop-filter: blur(max(var(--glass-blur), 16px)) saturate(var(--glass-saturate));
		padding: 1.4em;
	}

	.modal h2 { margin: 0; font-size: 1.05em; font-weight: 600; }
	/* A hint in a pop-up sits close to what it's about: the pop-up's own
	   gap spaces it */
	.modal .hint { margin: 0; }

	.modal-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1em;
	}

	/* Deliberately not a .glass button: closing is the least important
	   thing on the panel, and a glowing button would pull the eye
	   before the thing someone actually opened it for. */
	.modal-close {
		appearance: none;
		-webkit-appearance: none;
		background: transparent;
		border: none;
		color: var(--fg-muted);
		font-size: 1.3em;
		line-height: 1;
		padding: 0.2em 0.4em;
		cursor: pointer;
		border-radius: 0.2885em;
	}

	.modal-close:hover { color: var(--fg); background: var(--glass-bg); }

	/* A question in a pop-up, from confirmDialog or askDialog (see
	   DIALOG_SCRIPT): the question's text, an optional box to type into,
	   then its two buttons: a .buttons row, equally wide
	   (.buttons.dialog-buttons). */
	.dialog-text { margin: 0; color: var(--fg-muted); line-height: 1.5; }
	.buttons.dialog-buttons { margin-top: 0.4em; }
	.buttons.dialog-buttons > button { flex: 1; }
	/* A hint behind an ⓘ (infoTip): the bubble shows after the pointer
	   rests on the icon for half a second, at once on keyboard focus or a
	   tap. The box it's in is lifted above its neighbours while it shows,
	   or a box after it would be drawn over the bubble. */
	.info-tip {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.6em;
		height: 1.6em;
		border-radius: 50%;
		color: var(--fg-muted);
		cursor: help;
		vertical-align: middle;
		outline: none;
	}
	.info-tip:hover, .info-tip:focus-visible, .info-tip:focus { color: var(--fg); }
	.info-tip:focus-visible { box-shadow: 0 0 0 2px var(--glow-strong); }

	.info-bubble {
		position: absolute;
		top: calc(100% + 6px);
		right: -0.5em;
		z-index: 40;
		width: max-content;
		max-width: min(20em, 80vw);
		padding: 0.7em 0.9em;
		border-radius: 0.6em;
		/* Always black with white words, whatever the mode, the font
		   colour or what's behind it */
		border: 1px solid rgba(255, 255, 255, 0.14);
		background-color: rgba(0, 0, 0, 0.9);
		box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
		color: #fff;
		font-size: 0.8rem;
		font-weight: 400;
		line-height: 1.5;
		text-align: left;
		cursor: default;
		opacity: 0;
		visibility: hidden;
		transform: translateY(-4px);
		transition: opacity 0.2s ease, transform 0.2s ease, visibility 0s linear 0.2s;
		pointer-events: none;
	}

	.info-tip:hover .info-bubble {
		opacity: 1;
		visibility: visible;
		transform: none;
		transition-delay: 0.5s;
	}

	.info-tip:focus .info-bubble {
		opacity: 1;
		visibility: visible;
		transform: none;
		transition-delay: 0s;
	}

	.segment:has(.info-tip:hover),
	.segment:has(.info-tip:focus) { position: relative; z-index: 20; }

	/* While the Settings home measures whether a box needs to scroll
	   (html.fitting, for a moment, by its script), the bubbles are out
	   of the page: a hidden one under its icon still counts as more in
	   the box, so a box with a tip near its foot scrolled for nothing */
	html.fitting .info-bubble { display: none; }

	@media (prefers-reduced-motion: reduce) {
		.info-bubble { transform: none; }
	}

	.dialog-link { align-self: flex-start; font-size: 0.9em; color: var(--fg-muted); }
	.dialog-link:hover { color: var(--fg); }

	/* A glass button for something that can't be taken back (deleting a
	   face, removing a widget). The same button as everywhere else, in
	   the danger colour, so it reads as "careful" before anyone reads it. */
	.glass.glass-danger { color: var(--danger); border-color: var(--danger-border); }

	/* A red button glows red (since v1.19.9). Without this it took the
	   ordinary white glow from .glass:hover, so Delete face and the
	   pop-up's red confirm button lit up white like any other button.
	   The same glow as Remove in the capsule (.dock button.danger). A
	   disabled one keeps no glow at all, like any disabled button. */
	.glass.glass-danger:not(:disabled):hover,
	.glass.glass-danger:not(:disabled):focus-visible {
		box-shadow:
			inset 0 1px 0 var(--glass-sheen),
			inset 0 -1px 0 rgba(0, 0, 0, 0.2),
			0 0 30px color-mix(in srgb, var(--danger) 55%, transparent);
	}

	.stepper {
		display: flex;
		align-items: center;
		gap: 0.6em;
	}

	.stepper .glass {
		padding: 0.5em 0.9em;
		font-size: 1.1em;
		line-height: 1;
	}

	.stepper input[type="number"] {
		width: 4em;
		text-align: center;
		background: var(--input-bg);
		border: 1px solid var(--glass-border);
		border-radius: 0.5em;
		color: var(--fg);
		font-family: inherit;
		font-size: 1em;
		padding: 0.5em;
	}

	/* Hide the browser's own up/down spinner -- the glass buttons ARE
	   the up/down control, a second native one next to them would be
	   pure clutter */
	.stepper input[type="number"]::-webkit-outer-spin-button,
	.stepper input[type="number"]::-webkit-inner-spin-button {
		-webkit-appearance: none;
		margin: 0;
	}
	.stepper input[type="number"] { -moz-appearance: textfield; }
${SETTINGS_HOME_CSS}
${settingsPagesCss()}
${PRIORITY_CSS}
${PLACE_SEARCH_CSS}
${otherPagesCss()}
${PIN_CSS}
${MASONRY_CSS}
${TIMER_CSS}`;
}

// The floating back button's markup, or nothing when a page shouldn't
// have one. Pages that are a root — the welcome face, an input face,
// the wizard — pass nothing and get nothing; there's genuinely nowhere
// for it to lead.
//
// The settings home's button signs out rather than going back (its
// address is /logout), so it shows a sign-out icon, a door with an arrow
// leaving it, and says "Sign out" on hover and to a screen reader.
// Every other page gets the arrow and "Back".
const SIGN_OUT_ICON =
	'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" ' +
	'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
	'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>';

function backButton(href) {
	if (!href) {
		return "";
	}

	const corner = readSettings().backButtonCorner === "top-left"
		? "top-left"
		: "bottom-right";

	const signOut = href === "/logout";

	return `
	<button
		class="floating ${corner}"
		onclick="${pageMotion.goScript(`'${href}'`)}"
		${signOut ? 'aria-label="Sign out" title="Sign out"' : 'aria-label="Back"'}>${signOut ? SIGN_OUT_ICON : "&#8592;"}</button>`;
}

// The version as it's written on a page: "1.19.4", and for a development
// build a `dev` badge after it ("1.19.4 dev"). See displayVersion() in
// version.js for where the number comes from.
function versionHtml() {
	const { number, dev } = require("./version").displayVersion();
	const text = number
		? String(number).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]))
		: "";

	return text + (dev ? (text ? " " : "") + '<span class="badge">dev</span>' : "");
}

// An ⓘ that holds a hint too long to sit on the page: shown after the
// pointer rests on it a moment, at once when it's reached with the
// keyboard, or with a tap on a touch screen (a tap gives it the focus;
// a tap anywhere else takes it away). `text` is plain text, escaped here;
// `label` is what a screen reader calls the icon.
function infoTip(text, label) {
	const safe = (value) =>
		String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
	return (
		`<span class="info-tip" tabindex="0" role="button" aria-label="${safe(label || "More about this")}">` +
		'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" ' +
		'stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>' +
		`<span class="info-bubble" role="tooltip">${safe(text)}</span></span>`
	);
}

// A password box with its Show / Hide button. `inputHtml` is the
// <input type="password" ...> itself, so each page keeps its own id,
// data attributes and autocomplete hint.
function passwordField(inputHtml) {
	return `<div class="password-field">${inputHtml}<button type="button" ` +
		`class="password-toggle" data-password-toggle aria-pressed="false" ` +
		`aria-label="Show password">Show</button></div>`;
}

// One listener for the whole page rather than one per box, so a box
// added after the page loads works too.
const PASSWORD_TOGGLE_SCRIPT = `
	document.addEventListener("click", function (event) {
		const toggle = event.target.closest("[data-password-toggle]");

		if (!toggle) return;

		const input = toggle.parentElement.querySelector("input");
		const show = input.type === "password";

		input.type = show ? "text" : "password";
		toggle.textContent = show ? "Hide" : "Show";
		toggle.setAttribute("aria-pressed", String(show));
		toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
	});
`;

// What the shared controls need from a script: a slider's filled part
// (--fill, see "Slider" in the stylesheet), kept up to date as it moves,
// as a script changes its value, and for sliders added later. Every page
// on the Default UI carries it.
const CONTROLS_SCRIPT = `
	(function () {
		function fill(range) {
			var min = Number(range.min) || 0;
			var max = range.max === "" ? 100 : Number(range.max);
			var share = max > min ? (Number(range.value) - min) / (max - min) : 0;
			share = Math.max(0, Math.min(1, share));
			range.style.setProperty("--fill", share * 100 + "%");

			// A slider setting with words under it (slider-field.js): a
			// screen reader says the word nearest the knob, not a number
			if (range.dataset && range.dataset.words) {
				try {
					var words = JSON.parse(range.dataset.words);
					if (words.length) range.setAttribute("aria-valuetext", words[Math.round(share * (words.length - 1))]);
				} catch (error) {
					// Words that aren't a list: the number is said instead
				}
			}

			// A brightness setting (brightness-field.js): the reading beside
			// its name, and what a screen reader says, follow the knob
			if (range.dataset && range.dataset.type === "brightness") {
				var at = Math.round(Number(range.value)) || 0;
				var words = at === 0 ? "Original" : Math.abs(at) + "% " + (at < 0 ? "darker" : "brighter");
				range.setAttribute("aria-valuetext", words);
				var box = range.closest ? range.closest(".brightness-field") : null;
				var reading = box ? box.querySelector(".brightness-reading") : null;
				if (reading) reading.textContent = words;
			}
		}

		function fillAll() {
			document.querySelectorAll('input[type="range"]').forEach(fill);
		}

		document.addEventListener("input", function (event) {
			if (event.target.matches && event.target.matches('input[type="range"]')) fill(event.target);
		});
		document.addEventListener("change", function (event) {
			if (event.target.matches && event.target.matches('input[type="range"]')) fill(event.target);
		});
		window.omniFillRanges = fillAll;

		if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fillAll);
		else fillAll();
	})();

	// THE SAVE BUTTON (unreleased, after 2.0.2). Every Save in OmniCore
	// goes through this, so they all behave alike:
	//
	//     omniSave(button, async function () { ...save, throw if it failed... },
	//         { back: "/faces/4001" });
	//
	// While it saves, the button spins and can't be pressed again. Saved,
	// it turns green and says so with a tick, then, given somewhere to go
	// back to, goes there (a page whose purpose is saving is done), or
	// otherwise turns back into Save. Failed, it shakes, says "Couldn't
	// save" (or the error's own "say", when it has one), and turns back
	// into Save, with everything typed still there to try again. A screen
	// reader hears each step. Resolves true once saved, false otherwise.
	(function () {
		var SAVED_MS = 900;
		var AGAIN_MS = 1800;
		var FAILED_MS = 2600;
		var TICK =
			'<svg class="save-tick" viewBox="0 0 24 24" aria-hidden="true">' +
			'<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" ' +
			'stroke-linecap="round" stroke-linejoin="round"/></svg>';

		// One quiet line for screen readers, made the first time it's needed
		function announce(words) {
			var line = document.getElementById("omni-save-said");
			if (!line) {
				line = document.createElement("div");
				line.id = "omni-save-said";
				line.className = "save-said";
				line.setAttribute("role", "status");
				line.setAttribute("aria-live", "polite");
				document.body.appendChild(line);
			}
			line.textContent = words;
		}

		function show(button, state, words) {
			button.classList.remove("saving", "saved", "failed");
			if (state) button.classList.add(state);
			button.setAttribute("aria-busy", state === "saving" ? "true" : "false");
			button.innerHTML = '<span class="save-face">' + (state === "saved" ? TICK : "") + '<span class="save-words"></span></span>';
			button.querySelector(".save-words").textContent = words;
		}

		window.omniSave = function (button, run, options) {
			options = options || {};
			button.classList.add("save-button");

			// Already saving, or saved and on its way out: once is enough
			if (button.classList.contains("saving") || button.classList.contains("saved")) {
				return Promise.resolve(false);
			}

			if (!button.dataset.label) button.dataset.label = button.textContent.trim() || "Save";
			var label = button.dataset.label;

			show(button, "saving", label);
			announce("Saving");

			return Promise.resolve()
				.then(run)
				.then(function (result) {
					// A save that says false failed, as one that throws does
					if (result === false) throw new Error("Not saved");
				})
				.then(function () {
					show(button, "saved", "Saved");
					announce("Saved");

					setTimeout(function () {
						if (options.back) window.omniGo(options.back);
						else show(button, null, label);
					}, options.back ? SAVED_MS : AGAIN_MS);

					return true;
				}, function (error) {
					var words = (error && error.say) || "Couldn't save";

					show(button, "failed", words);
					announce(words + ". Nothing you changed was lost.");
					setTimeout(function () { show(button, null, label); }, FAILED_MS);

					return false;
				});
		};
	})();

	// SETTINGS THAT COME AND GO (unreleased, after 2.0.2). A setting that
	// only shows for some value of another (showWhen) grows into place
	// when it appears, and shrinks away when it goes, instead of jumping:
	//
	//     omniReveal(field, true, animate)    show it
	//     omniReveal(field, false, animate)   hide it
	//
	// Growing: its height, its spacing and its look open up together in
	// REVEAL_IN_MS, with a small drop from above. Shrinking is a little
	// quicker (REVEAL_OUT_MS), as things leaving shouldn't keep you
	// waiting. A whole box (fade, the fourth argument) only fades, since
	// the boxes around it are laid out again anyway.
	//
	// It's instant when "animate" is false (a page drawing its first
	// state: nothing should move while it opens) and with reduced motion
	// turned on. "hidden" is set straight away either way, so anything
	// that checks [hidden] sees the new state at once; a leaving one
	// stays drawn (.leaving) only until it has shrunk away. Returns a
	// promise kept once it's done.
	//
	// omniAppear(element, fade) plays only the arrival, for something
	// that was just shown some other way (a box put in its new place).
	(function () {
		var REVEAL_IN_MS = 240;
		var REVEAL_OUT_MS = 180;

		function still() {
			return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
		}

		// What it looks like when it's open: its height and spacing as
		// the page draws them now
		function openFrame(element) {
			var style = getComputedStyle(element);
			return {
				height: element.getBoundingClientRect().height + "px",
				marginTop: style.marginTop,
				marginBottom: style.marginBottom,
				paddingTop: style.paddingTop,
				paddingBottom: style.paddingBottom,
				opacity: 1,
				transform: "none"
			};
		}

		// Folded flat, see-through and a little higher
		var SHUT = {
			height: "0px",
			marginTop: "0px",
			marginBottom: "0px",
			paddingTop: "0px",
			paddingBottom: "0px",
			opacity: 0,
			transform: "translateY(-6px)"
		};

		// Its words mustn't spill out while it's flatter than they are,
		// and its height counts its padding while it moves
		function hold(element) {
			element.style.overflow = "hidden";
			element.style.boxSizing = "border-box";
		}

		function release(element) {
			element.style.overflow = "";
			element.style.boxSizing = "";
			element.style.removeProperty("--leaving-display");
			element.classList.remove("leaving");
			element._omniReveal = null;
		}

		function play(element, frames, ms, easing) {
			return new Promise(function (done) {
				if (!element.animate) { release(element); done(); return; }
				var run = element.animate(frames, { duration: ms, easing: easing });
				element._omniReveal = run;
				run.onfinish = function () { release(element); done(); };
				// Stopped halfway by a newer change: that one tidies up
				run.oncancel = function () { done(); };
			});
		}

		function appear(element, fade) {
			if (still() || !element.isConnected) return Promise.resolve();
			if (fade) {
				return play(element, [{ opacity: 0, transform: "scale(0.98)" }, { opacity: 1, transform: "none" }], REVEAL_IN_MS, "ease-out");
			}
			hold(element);
			return play(element, [SHUT, openFrame(element)], REVEAL_IN_MS, "cubic-bezier(0.2, 0.7, 0.2, 1)");
		}

		window.omniReveal = function (element, show, animate, fade) {
			var hidden = !show;

			// Still moving from an earlier change: stop there first
			if (element._omniReveal) {
				var running = element._omniReveal;
				release(element);
				running.cancel();
			}

			if (element.hidden === hidden) return Promise.resolve();

			if (!animate || still() || !element.isConnected) {
				element.hidden = hidden;
				return Promise.resolve();
			}

			if (show) {
				element.hidden = false;
				return appear(element, fade);
			}

			// Leaving: measured while it's still drawn, then marked hidden
			// at once but kept on screen (.leaving) until it has gone
			var display = getComputedStyle(element).display;
			var open = openFrame(element);
			element.style.setProperty("--leaving-display", display);
			element.hidden = true;
			element.classList.add("leaving");

			if (fade) {
				return play(element, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(0.98)" }], REVEAL_OUT_MS, "ease-in");
			}
			hold(element);
			return play(element, [open, SHUT], REVEAL_OUT_MS, "cubic-bezier(0.4, 0, 0.8, 0.3)");
		};

		window.omniAppear = appear;
	})();

	// THE DIRECTION DIAL (unreleased, after 2.0.2). A direction setting
	// (direction-field.js) is a round dial filled with its gradient, with
	// a knob on its edge where the gradient runs to. Drag the knob round,
	// or click where it should go: it snaps to the eight compass
	// directions when it's within SNAP degrees of one. The arrow keys step
	// 45° at a time, Shift with them 1°. The words beside its name, what a
	// screen reader says, and the hidden input the form reads all follow;
	// the input sends "input" as it moves and "change" once it's let go.
	// One listener on the page covers every dial, so a form drawn later
	// (the wizard's) works too.
	(function () {
		var SNAP = 8;
		var NAMES = {
			0: "Bottom to top",
			45: "Bottom left to top right",
			90: "Left to right",
			135: "Top left to bottom right",
			180: "Top to bottom",
			225: "Top right to bottom left",
			270: "Right to left",
			315: "Bottom right to top left"
		};

		function wrap(number) { return ((Math.round(number) % 360) + 360) % 360; }
		function words(at) { return NAMES[at] || at + "°"; }

		function partsOf(dial) {
			var box = dial.closest(".direction-field");
			return {
				input: box ? box.querySelector('input[data-type="direction"]') : null,
				reading: box ? box.querySelector(".direction-reading") : null
			};
		}

		function current(dial) {
			var parts = partsOf(dial);
			return wrap(parts.input ? Number(parts.input.value) : Number(dial.getAttribute("aria-valuenow")));
		}

		function send(input, kind) {
			input.dispatchEvent(new Event(kind, { bubbles: true }));
		}

		// Turn the dial to "at" degrees. The knob always takes the short
		// way round (--turn keeps counting past 360), so going from 315 to
		// 0 turns it 45°, not back round the whole circle.
		function turnTo(dial, at) {
			at = wrap(at);
			var parts = partsOf(dial);
			var shown = typeof dial._turn === "number" ? dial._turn : current(dial);
			dial._turn = shown + (((at - wrap(shown)) + 540) % 360) - 180;

			dial.style.setProperty("--angle", at + "deg");
			dial.style.setProperty("--turn", dial._turn + "deg");
			dial.setAttribute("aria-valuenow", String(at));
			dial.setAttribute("aria-valuetext", words(at));
			if (parts.reading) parts.reading.textContent = words(at);

			if (parts.input && parts.input.value !== String(at)) {
				parts.input.value = String(at);
				send(parts.input, "input");
			}
		}

		// The degrees at a point on the page, measured round the dial's
		// middle the way CSS counts them (0 up, going clockwise), snapped
		// to a compass direction when close to one
		function degreesAt(dial, x, y) {
			var box = dial.getBoundingClientRect();
			var dx = x - (box.left + box.width / 2);
			var dy = y - (box.top + box.height / 2);
			var at = wrap(Math.atan2(dx, -dy) * 180 / Math.PI);
			var nearest = Math.round(at / 45) * 45;
			return Math.abs(at - nearest) <= SNAP ? wrap(nearest) : at;
		}

		document.addEventListener("pointerdown", function (event) {
			var dial = event.target.closest && event.target.closest(".direction-dial");
			if (!dial || event.button > 0) return;

			event.preventDefault();
			dial.focus();
			var before = current(dial);
			dial.classList.add("dragging");
			if (dial.setPointerCapture) dial.setPointerCapture(event.pointerId);
			turnTo(dial, degreesAt(dial, event.clientX, event.clientY));

			function move(next) { turnTo(dial, degreesAt(dial, next.clientX, next.clientY)); }
			function end() {
				dial.classList.remove("dragging");
				dial.removeEventListener("pointermove", move);
				dial.removeEventListener("pointerup", end);
				dial.removeEventListener("pointercancel", end);
				var parts = partsOf(dial);
				if (parts.input && current(dial) !== before) send(parts.input, "change");
			}

			dial.addEventListener("pointermove", move);
			dial.addEventListener("pointerup", end);
			dial.addEventListener("pointercancel", end);
		});

		document.addEventListener("keydown", function (event) {
			var dial = event.target.closest && event.target.closest(".direction-dial");
			if (!dial) return;

			var forward = event.key === "ArrowRight" || event.key === "ArrowUp";
			var back = event.key === "ArrowLeft" || event.key === "ArrowDown";
			if (!forward && !back) return;

			event.preventDefault();
			var at = current(dial);
			var next;

			if (event.shiftKey) {
				next = at + (forward ? 1 : -1);
			} else {
				// To the next compass direction that way, from wherever it is
				next = forward ? (Math.floor(at / 45) + 1) * 45 : (Math.ceil(at / 45) - 1) * 45;
			}

			turnTo(dial, next);
			var parts = partsOf(dial);
			if (parts.input) send(parts.input, "change");
		});

		// A dial that names its colour settings shows the real gradient,
		// and follows them as they change
		function paint(dial) {
			var names = (dial.getAttribute("data-colours") || "").split("|");
			if (names.length !== 2) return;
			var form = dial.closest("form") || document;
			names.forEach(function (name, index) {
				var input = form.querySelector('[data-key="' + CSS.escape(name) + '"]');
				if (input && input.value) dial.style.setProperty(index ? "--dial-to" : "--dial-from", input.value);
			});
		}

		function paintAll() {
			document.querySelectorAll(".direction-dial[data-colours]").forEach(paint);
		}

		document.addEventListener("input", paintAll);
		document.addEventListener("change", paintAll);

		// Forms drawn after the page (the wizard's): painted once they're in
		var waiting = false;
		function soon() {
			if (waiting) return;
			waiting = true;
			requestAnimationFrame(function () { waiting = false; paintAll(); });
		}

		if (window.MutationObserver) {
			var start = function () {
				new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
				paintAll();
			};
			if (document.body) start();
			else document.addEventListener("DOMContentLoaded", start);
		}
	})();

	// A PICTURE SETTING (unreleased, after 2.0.2; picture-field.js).
	// Choose a picture opens the file picker; the file is sent the moment
	// it's picked (to the field's data-upload), then shown, and its
	// address goes in the hidden input the form reads, which sends
	// "input" and "change" like any setting, so the preview shows it.
	// Remove empties it. Nothing on the face changes until Save.
	(function () {
		var MOST = 20 * 1024 * 1024;

		function partsOf(box) {
			return {
				input: box.querySelector('input[data-type="picture"]'),
				file: box.querySelector("[data-picture-file]"),
				shown: box.querySelector(".picture-shown"),
				none: box.querySelector(".picture-none"),
				choose: box.querySelector("[data-picture-choose]"),
				remove: box.querySelector("[data-picture-remove]"),
				said: box.querySelector(".picture-said")
			};
		}

		function show(box, url) {
			var parts = partsOf(box);
			box.classList.toggle("has-picture", Boolean(url));
			if (url) parts.shown.src = url;
			else parts.shown.removeAttribute("src");
			parts.shown.hidden = !url;
			parts.none.hidden = Boolean(url);
			parts.remove.hidden = !url;
			parts.choose.textContent = url ? "Choose another" : "Choose a picture";
			parts.input.value = url || "";
			parts.input.dispatchEvent(new Event("input", { bubbles: true }));
			parts.input.dispatchEvent(new Event("change", { bubbles: true }));
		}

		function say(box, words) {
			var said = partsOf(box).said;
			if (said) said.textContent = words || "";
		}

		document.addEventListener("click", function (event) {
			var choose = event.target.closest && event.target.closest("[data-picture-choose]");
			var remove = event.target.closest && event.target.closest("[data-picture-remove]");
			var box = (choose || remove) && (choose || remove).closest(".picture-field");
			if (!box) return;

			event.preventDefault();
			if (choose) partsOf(box).file.click();
			else { say(box, ""); show(box, ""); }
		});

		document.addEventListener("change", function (event) {
			var file = event.target.matches && event.target.matches("[data-picture-file]") ? event.target : null;
			var box = file && file.closest(".picture-field");
			if (!box || !file.files || !file.files[0]) return;

			var picked = file.files[0];
			file.value = "";

			if (picked.size > MOST) {
				say(box, "That picture is bigger than 20 MB.");
				return;
			}

			var parts = partsOf(box);
			parts.choose.disabled = true;
			say(box, "Sending the picture…");

			fetch(box.getAttribute("data-upload"), {
				method: "POST",
				headers: { "Content-Type": "application/octet-stream" },
				body: picked
			})
				.then(function (response) {
					return response.json().catch(function () { return {}; }).then(function (answer) {
						if (!response.ok || !answer.url) throw new Error(answer.error || "OmniCore couldn't keep that picture.");
						return answer;
					});
				})
				.then(function (answer) {
					say(box, "");
					show(box, answer.url);
				}, function (error) {
					say(box, error.message || "OmniCore couldn't keep that picture.");
				})
				.then(function () { parts.choose.disabled = false; });
		});
	})();
`;

// Questions in a pop-up, drawn in the Default UI rather than the
// browser's own confirm() and prompt() boxes: those look like system
// warnings, can't say which button does what, and on a phone block the
// whole page. Every page built on this library can use them: the admin
// face, the setup wizard, the welcome face. Include this script, then:
//
//     if (!(await confirmDialog({ title, text, confirm: "Delete", danger: true }))) return;
//
//     const key = await askDialog({ title, text, placeholder, confirm: "Save" });
//
// confirmDialog resolves true for its confirm button. askDialog resolves
// to what was typed (trimmed; the confirm button stays off until there is
// something), with `secret: true` for a box that hides what's typed. Both
// resolve false / null for Cancel, a click outside the panel, or Escape.
// `link: { text, url }` adds a small link under the text (where to get an
// API key, say); only an https:// address becomes one.
const DIALOG_SCRIPT = `
	function openDialog(options, withInput) {
		return new Promise(function (resolve) {
			var backdrop = document.createElement("div");
			backdrop.className = "modal-backdrop";

			var panel = document.createElement("div");
			panel.className = "modal";
			panel.setAttribute("role", "dialog");
			panel.setAttribute("aria-modal", "true");

			var title = document.createElement("h2");
			title.textContent = options.title || "";
			panel.appendChild(title);

			if (options.text) {
				var text = document.createElement("p");
				text.className = "dialog-text";
				text.textContent = options.text;
				panel.appendChild(text);
			}

			if (options.link && /^https:\\/\\//.test(options.link.url || "")) {
				var link = document.createElement("a");
				link.className = "dialog-link";
				link.href = options.link.url;
				link.target = "_blank";
				link.rel = "noopener noreferrer";
				link.textContent = options.link.text || options.link.url;
				panel.appendChild(link);
			}

			var input = null;

			if (withInput) {
				input = document.createElement("input");
				input.type = options.secret ? "password" : "text";
				input.autocomplete = "off";
				input.spellcheck = false;
				input.placeholder = options.placeholder || "";
				input.setAttribute("aria-label", options.title || "");
				input.value = options.value || "";
				panel.appendChild(input);
			}

			var buttons = document.createElement("div");
			buttons.className = "buttons dialog-buttons";

			var cancel = document.createElement("button");
			cancel.type = "button";
			cancel.className = "glass";
			cancel.textContent = options.cancel || "Cancel";

			var confirmButton = document.createElement("button");
			confirmButton.type = "button";
			confirmButton.className = "glass" + (options.danger ? " glass-danger" : "");
			confirmButton.textContent = options.confirm || "OK";

			buttons.appendChild(cancel);
			buttons.appendChild(confirmButton);
			panel.appendChild(buttons);
			backdrop.appendChild(panel);
			document.body.appendChild(backdrop);

			// Nothing typed yet: nothing to save
			function typed() {
				return input ? input.value.trim() : "";
			}

			function refresh() {
				if (input) confirmButton.disabled = !typed();
			}

			function close(answer) {
				document.removeEventListener("keydown", onKey);
				backdrop.remove();
				resolve(answer);
			}

			function yes() {
				if (!input) return close(true);
				if (typed()) close(typed());
			}

			function no() {
				close(input ? null : false);
			}

			function onKey(event) {
				if (event.key === "Escape") no();
				// Enter in the box is the confirm button, once there's
				// something in it
				if (event.key === "Enter" && input && document.activeElement === input) {
					event.preventDefault();
					yes();
				}
			}

			cancel.addEventListener("click", no);
			confirmButton.addEventListener("click", yes);
			if (input) input.addEventListener("input", refresh);

			// A click on the dimmed area outside the panel is a "no"
			backdrop.addEventListener("click", function (event) {
				if (event.target === backdrop) no();
			});

			document.addEventListener("keydown", onKey);
			refresh();

			// The box gets the focus when there is one. Otherwise Cancel
			// does, not the button that does something: an Enter pressed
			// out of habit shouldn't be the yes.
			(input || cancel).focus();
		});
	}

	function confirmDialog(options) {
		return openDialog(options || {}, false);
	}

	function askDialog(options) {
		return openDialog(options || {}, true);
	}

	// THE COLOUR WHEEL (unreleased, after 2.0.2). Every colour in OmniCore
	// is picked on it: a click on any colour box (<input type="color">)
	// opens it instead of the browser's own picker, so colours are picked
	// the same way on every page.
	//
	// In the pop-up: the same wheel as Appearance's Background, the hue
	// around and how strong it is out from the middle, with Brightness,
	// the colour's code (which can be typed) and quick picks when the
	// setting gives some ("swatches" in its settings file) beside it.
	// Done keeps it; Cancel, Escape or a click outside puts back what was
	// there. The colour box follows the wheel as it moves ("input"
	// events), so anything showing it live (the theme page's preview)
	// moves with it; Done sends "change", as the browser's picker does.
	//
	// pickColour({ value, title, swatches, onChange }) answers the hex
	// code picked, or null when it was cancelled.

	// Colours as hue (0 to 360), saturation and brightness (0 to 1)
	function colourHsvToRgb(h, s, v) {
		var c = v * s;
		var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
		var m = v - c;
		var rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
		return [Math.round((rgb[0] + m) * 255), Math.round((rgb[1] + m) * 255), Math.round((rgb[2] + m) * 255)];
	}

	function colourRgbToHsv(r, g, b) {
		r /= 255; g /= 255; b /= 255;
		var most = Math.max(r, g, b), least = Math.min(r, g, b), range = most - least, h = 0;
		if (range) {
			if (most === r) h = ((g - b) / range) % 6;
			else if (most === g) h = (b - r) / range + 2;
			else h = (r - g) / range + 4;
			h *= 60;
			if (h < 0) h += 360;
		}
		return { h: h, s: most ? range / most : 0, v: most };
	}

	function colourHex(rgb) {
		return "#" + rgb.map(function (part) { return (part < 16 ? "0" : "") + part.toString(16); }).join("");
	}

	// "#1e2a44" or "1e2a44" as [30, 42, 68], or null
	function colourRgb(hex) {
		var value = String(hex || "").trim().replace(/^#/, "");
		if (!/^[0-9a-fA-F]{6}$/.test(value)) return null;
		return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
	}

	function pickColour(options) {
		options = options || {};

		return new Promise(function (resolve) {
			var start = colourRgb(options.value) || [0, 120, 215];
			var hsv = colourRgbToHsv(start[0], start[1], start[2]);

			var backdrop = document.createElement("div");
			backdrop.className = "modal-backdrop";

			var panel = document.createElement("div");
			panel.className = "modal colour-dialog";
			panel.setAttribute("role", "dialog");
			panel.setAttribute("aria-modal", "true");

			var title = document.createElement("h2");
			title.textContent = options.title || "Pick a colour";
			panel.appendChild(title);

			// The same wheel as Appearance's Background (its .wheel-row): the
			// ring drawn once at full brightness and darkened by the page
			// (--brightness), the knob where the colour is, and beside it the
			// Brightness slider, the colour's code and the quick picks
			var row = document.createElement("div");
			row.className = "wheel-row";
			row.innerHTML =
				'<div class="wheel" tabindex="0" role="slider" ' +
				'aria-label="Colour wheel: arrow keys change the colour and how strong it is">' +
				'<canvas width="440" height="440"></canvas><span class="wheel-knob"></span></div>' +
				'<div class="wheel-side">' +
				'<div class="field"><label>Brightness <span class="muted" data-brightness-text></span></label>' +
				'<input type="range" min="0" max="100" step="1" aria-label="Brightness"></div>' +
				'<div class="field"><label>Colour code</label>' +
				'<input type="text" spellcheck="false" autocomplete="off" maxlength="7" aria-label="Colour code"></div>' +
				"</div>";
			panel.appendChild(row);

			var wheel = row.querySelector(".wheel");
			var canvas = row.querySelector("canvas");
			var knob = row.querySelector(".wheel-knob");
			var brightness = row.querySelector('input[type="range"]');
			var brightnessText = row.querySelector("[data-brightness-text]");
			var hex = row.querySelector('input[type="text"]');

			// Quick picks, from the setting
			var picks = options.swatches && typeof options.swatches === "object" ? options.swatches : null;
			if (picks) {
				var swatches = document.createElement("div");
				swatches.className = "swatches";
				swatches.setAttribute("role", "group");
				swatches.setAttribute("aria-label", "Quick picks");
				Object.keys(picks).forEach(function (name) {
					if (!colourRgb(picks[name])) return;
					var swatch = document.createElement("button");
					swatch.type = "button";
					swatch.className = "swatch";
					swatch.title = name;
					swatch.setAttribute("aria-label", name);
					swatch.dataset.swatch = picks[name];
					swatch.style.setProperty("--colour", picks[name]);
					swatches.appendChild(swatch);
				});
				row.querySelector(".wheel-side").appendChild(swatches);
			}

			var buttons = document.createElement("div");
			buttons.className = "buttons dialog-buttons";
			var cancel = document.createElement("button");
			cancel.type = "button";
			cancel.className = "glass";
			cancel.textContent = "Cancel";
			var done = document.createElement("button");
			done.type = "button";
			done.className = "glass";
			done.textContent = "Done";
			buttons.appendChild(cancel);
			buttons.appendChild(done);
			panel.appendChild(buttons);
			backdrop.appendChild(panel);
			document.body.appendChild(backdrop);

			// Every hue round the edge, grey in the middle, at full
			// brightness: drawn once, at twice its size on screen
			(function draw() {
				var size = canvas.width;
				var middle = size / 2;
				var context = canvas.getContext("2d");
				if (!context) return;
				var image = context.createImageData(size, size);
				for (var y = 0; y < size; y++) {
					for (var x = 0; x < size; x++) {
						var dx = x - middle, dy = y - middle;
						var out = Math.sqrt(dx * dx + dy * dy) / middle;
						var at = (y * size + x) * 4;
						if (out > 1) { image.data[at + 3] = 0; continue; }
						var hue = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
						var rgb = colourHsvToRgb(hue, out, 1);
						image.data[at] = rgb[0];
						image.data[at + 1] = rgb[1];
						image.data[at + 2] = rgb[2];
						image.data[at + 3] = Math.round(Math.min(1, (1 - out) * middle) * 255);
					}
				}
				context.putImageData(image, 0, 0);
			})();

			function current() {
				return colourHex(colourHsvToRgb(hsv.h, hsv.s, hsv.v));
			}

			// The knob, the slider and the code to match, and the colour box
			// told. "typing" leaves the code alone while it's typed in.
			function show(typing) {
				var value = current();
				var angle = hsv.h * Math.PI / 180;
				knob.style.setProperty("--knob-x", 50 + Math.cos(angle) * hsv.s * 50 + "%");
				knob.style.setProperty("--knob-y", 50 + Math.sin(angle) * hsv.s * 50 + "%");
				knob.style.setProperty("--colour", value);
				canvas.style.setProperty("--brightness", String(Math.max(0.15, hsv.v)));
				brightness.value = String(Math.round(hsv.v * 100));
				brightnessText.textContent = Math.round(hsv.v * 100) + "%";
				wheel.setAttribute("aria-valuetext", value);
				if (!typing) hex.value = value;
				if (window.omniFillRanges) window.omniFillRanges();
				if (options.onChange) options.onChange(value);
			}

			function pickAt(event) {
				var edges = canvas.getBoundingClientRect();
				var dx = event.clientX - (edges.left + edges.width / 2);
				var dy = event.clientY - (edges.top + edges.height / 2);
				hsv.h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
				hsv.s = Math.min(1, Math.sqrt(dx * dx + dy * dy) / (edges.width / 2));
				// Picking on a wheel turned all the way down would pick black
				if (hsv.v < 0.05) hsv.v = 1;
				show();
			}

			wheel.addEventListener("pointerdown", function (event) {
				if (wheel.setPointerCapture) wheel.setPointerCapture(event.pointerId);
				pickAt(event);
				event.preventDefault();
			});
			wheel.addEventListener("pointermove", function (event) {
				if (wheel.hasPointerCapture && wheel.hasPointerCapture(event.pointerId)) pickAt(event);
			});

			// Arrow keys: left and right turn the hue, up and down change how
			// strong it is; Shift for bigger steps
			wheel.addEventListener("keydown", function (event) {
				var step = event.shiftKey ? 10 : 2;
				if (event.key === "ArrowLeft") hsv.h = (hsv.h - step + 360) % 360;
				else if (event.key === "ArrowRight") hsv.h = (hsv.h + step) % 360;
				else if (event.key === "ArrowUp") hsv.s = Math.min(1, hsv.s + step / 100);
				else if (event.key === "ArrowDown") hsv.s = Math.max(0, hsv.s - step / 100);
				else return;
				event.preventDefault();
				show();
			});

			brightness.addEventListener("input", function () {
				hsv.v = Number(brightness.value) / 100;
				show();
			});

			hex.addEventListener("input", function () {
				var rgb = colourRgb(hex.value);
				if (!rgb) return;
				hsv = colourRgbToHsv(rgb[0], rgb[1], rgb[2]);
				show(true);
			});
			hex.addEventListener("blur", function () { hex.value = current(); });

			panel.addEventListener("click", function (event) {
				var swatch = event.target.closest && event.target.closest("[data-swatch]");
				if (!swatch) return;
				var rgb = colourRgb(swatch.dataset.swatch);
				hsv = colourRgbToHsv(rgb[0], rgb[1], rgb[2]);
				show();
			});

			function close(answer) {
				document.removeEventListener("keydown", onKey);
				backdrop.remove();
				resolve(answer);
			}

			function onKey(event) {
				if (event.key === "Escape") close(null);
				if (event.key === "Enter" && document.activeElement === hex) close(current());
			}

			cancel.addEventListener("click", function () { close(null); });
			done.addEventListener("click", function () { close(current()); });
			backdrop.addEventListener("click", function (event) { if (event.target === backdrop) close(null); });
			document.addEventListener("keydown", onKey);

			show();
			wheel.focus();
		});
	}

	// A colour box opens the wheel, by click or by Enter or Space
	function openColourBox(input) {
		var before = input.value;
		var swatches = null;
		try { swatches = JSON.parse(input.getAttribute("data-swatches") || "null"); } catch (error) { swatches = null; }

		// Named for its setting: its own label, or the field's
		var field = input.closest(".field");
		var named = input.getAttribute("aria-label") || (field && field.querySelector("label") ? field.querySelector("label").textContent.trim() : "");

		function tell(type) {
			input.dispatchEvent(new Event(type, { bubbles: true }));
		}

		pickColour({
			value: before,
			title: named || "Pick a colour",
			swatches: swatches,
			onChange: function (value) {
				input.value = value;
				tell("input");
			}
		}).then(function (picked) {
			if (picked === null) {
				// Cancelled: back as it was, and whatever followed it follows back
				input.value = before;
				tell("input");
			} else if (picked !== before) {
				tell("change");
			}
			input.focus();
		});
	}

	document.addEventListener("click", function (event) {
		var input = event.target && event.target.closest ? event.target.closest('input[type="color"]') : null;
		if (!input || input.disabled) return;
		event.preventDefault();
		openColourBox(input);
	}, true);

	document.addEventListener("keydown", function (event) {
		var input = event.target;
		if (!input || input.type !== "color" || input.disabled) return;
		if (event.key !== "Enter" && event.key !== " ") return;
		event.preventDefault();
		openColourBox(input);
	}, true);
`;

// ---------------------------------------------------------------------
// THE PIN DIAL
//
// Wherever OmniCore asks for the admin PIN, it asks on this: a dial like a
// rotating combination lock. Getting Started (making the PIN), the screen
// before Getting Started, Settings' sign-in and its Security page, and the
// Network page before it shows a saved Wi-Fi password.
//
// How it works, for someone using it:
//   - The PIN is typed into the middle, where the line is. Each digit shows
//     there for a moment, then goes into the next light under the dial.
//   - The ring turns to each digit typed, the short way round, under the
//     pointer at the top. It's only for show: it can't be turned by hand.
//   - The lights: green for a digit entered, yellow for one still to come
//     (the next one a little bigger), all red for a wrong PIN, and then
//     they clear for another go.
//   - Backspace takes the last digit back. The arrow keys do nothing: a
//     digit can't be changed in the middle of a PIN.
//   - The PIN is checked as soon as its last digit goes in.
//   - Where a new PIN is made, there are two rows of lights: the PIN, then
//     the same again. Two that don't match turn red and start over.
//   - Forgot PIN? (where the PIN is asked for) asks 3 of the 5 recovery
//     questions, then has a new PIN made on a dial of two rows.
//
// THE ONE ELEMENT WITH A LOOK OF ITS OWN
//
// Everything else in the central theme takes its colours from the page
// (the font colour's set, the glass). The dial doesn't: it's brushed and
// polished metal, like a real lock, whatever the background or the font
// colour, and its lights are always green, yellow and red. It's still the
// central theme's, kept here with everything else and described in
// docs/ui-elements.js.

// THE LOCK'S OWN FONTS
//
// The numbers are part of the lock's look, so they're fixed too, whatever
// font is picked for the rest of OmniCore: tall, narrow numbers like an old
// car's gauges. Antonio (bold) on the ring, Bebas Neue for the digit typed
// into the middle. Both are open fonts (the SIL Open Font License; their
// licences are beside them in core/fonts/), cut down to the digits 0 to 9,
// a kilobyte or so each. They're put into the stylesheet itself, so the
// dial looks right on every port, offline, and while Getting Started has
// every other address locked.
function pinFontFace(family, file) {
	const fs = require("fs");
	const path = require("path");
	let data;
	try {
		data = fs.readFileSync(path.join(__dirname, "fonts", file)).toString("base64");
	} catch (error) {
		// Missing: the dial falls back to a narrow font the device has
		return "";
	}
	return `
	@font-face {
		font-family: "${family}";
		src: url(data:font/woff2;base64,${data}) format("woff2");
		font-display: block;
		unicode-range: U+0030-0039;
	}`;
}

const PIN_FONTS = pinFontFace("OmniCore Dial Ring", "pin-dial-antonio.woff2") + pinFontFace("OmniCore Dial Digit", "pin-dial-bebas-neue.woff2");

// Where a page wants a dial: an empty box the script fills in
// (PIN_SCRIPT's OmniPin.mount). Pages that open one in a pop-up (the
// Network page) don't need this: OmniPin.ask() makes its own.
function pinDial(id) {
	return `<div class="pin-dial" id="${String(id).replace(/[^a-z0-9-]/gi, "")}"></div>`;
}

const PIN_CSS = `${PIN_FONTS}
	/* ---------------------------------------------------------------
	   THE PIN DIAL (PIN_SCRIPT draws it): the metal lock, the lights
	   under it, its status line and Forgot PIN?. Its own fixed colours,
	   the one element here that has them: see "THE PIN DIAL" above.
	   --------------------------------------------------------------- */
	.pin-dial {
		/* The dial's size. In rem (the page's base text size), never em: a
		   custom property is worked out where it's used, so an em here
		   would mean each part's own text size, and the numbers, set larger,
		   would sit further out than the rest of the lock. */
		--pin-size: min(15rem, 70vw);
		--pin-steel-light: #f3f5f7;
		--pin-steel: #b7bcc2;
		--pin-steel-dark: #6c7177;
		--pin-engraved: #23262a;
		--pin-face: #17191c;
		--pin-green: #37d67a;
		--pin-yellow: #f2c94c;
		--pin-red: #ff4b4b;
		--pin-ring-font: "OmniCore Dial Ring", "Arial Narrow", "Roboto Condensed", sans-serif;
		--pin-digit-font: "OmniCore Dial Digit", "Arial Narrow", "Roboto Condensed", sans-serif;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.1em;
		width: 100%;
		/* Room for the pointer above the lock */
		padding-top: calc(var(--pin-size) * 0.08);
	}

	/* The lock's body: a polished steel rim around the ring */
	.pin-lock {
		position: relative;
		flex: none;
		width: var(--pin-size);
		height: var(--pin-size);
		border-radius: 50%;
		background: conic-gradient(from 200deg, #6f747a, #e9ecef, #8e9399, #fbfcfd, #7b8086, #d3d7db, #6f747a);
		box-shadow:
			0 14px 34px rgba(0, 0, 0, 0.5),
			0 2px 4px rgba(0, 0, 0, 0.35),
			inset 0 2px 2px rgba(255, 255, 255, 0.65),
			inset 0 -3px 6px rgba(0, 0, 0, 0.45);
		cursor: text;
		-webkit-tap-highlight-color: transparent;
		user-select: none;
		-webkit-user-select: none;
	}

	/* The ring with the numbers: brushed metal (circles, so it looks the
	   same at any angle), turned by --turn, which the script sets */
	.pin-ring {
		position: absolute;
		inset: 4.5%;
		border-radius: 50%;
		background:
			repeating-radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.07) 0 1px, rgba(0, 0, 0, 0.06) 1px 2.5px),
			radial-gradient(circle at 50% 50%, #c9cdd2 0 50%, #b3b8be 72%, #9a9fa5 100%);
		box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.35), inset 0 3px 6px rgba(0, 0, 0, 0.35);
		transform: rotate(var(--turn, 0deg));
		transition: transform 0.6s cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	/* The graduations: 50 small marks round the edge, a longer one at
	   each number */
	.pin-ring::before,
	.pin-ring::after {
		content: "";
		position: absolute;
		inset: 0;
		border-radius: 50%;
	}
	.pin-ring::before {
		background: repeating-conic-gradient(from -0.6deg, rgba(30, 33, 37, 0.7) 0 1.2deg, transparent 1.2deg 7.2deg);
		-webkit-mask: radial-gradient(circle, transparent 0 88%, #000 88.5% 95%, transparent 95.5%);
		mask: radial-gradient(circle, transparent 0 88%, #000 88.5% 95%, transparent 95.5%);
	}
	.pin-ring::after {
		background: repeating-conic-gradient(from -1deg, rgba(30, 33, 37, 0.85) 0 2deg, transparent 2deg 36deg);
		-webkit-mask: radial-gradient(circle, transparent 0 84%, #000 84.5% 95%, transparent 95.5%);
		mask: radial-gradient(circle, transparent 0 84%, #000 84.5% 95%, transparent 95.5%);
	}

	/* A number on the ring, engraved, at its place (--at, 0 to 9,
	   clockwise from the top), upright with the ring as on a real lock */
	.pin-num {
		position: absolute;
		left: 50%;
		top: 50%;
		font-family: var(--pin-ring-font);
		font-size: calc(var(--pin-size) * 0.13);
		font-weight: 700;
		line-height: 1;
		color: var(--pin-engraved);
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.6), 0 -1px 0 rgba(0, 0, 0, 0.25);
		transform: translate(-50%, -50%) rotate(calc(var(--at) * 36deg)) translateY(calc(var(--pin-size) * -0.362));
		font-variant-numeric: tabular-nums;
	}

	/* Light on the metal, staying where it is while the ring turns under
	   it, as light on a real lock would */
	.pin-lock::after {
		content: "";
		position: absolute;
		inset: 4.5%;
		border-radius: 50%;
		pointer-events: none;
		background:
			radial-gradient(ellipse 70% 45% at 35% 18%, rgba(255, 255, 255, 0.35), transparent 70%),
			conic-gradient(from 300deg, transparent 0deg, rgba(255, 255, 255, 0.22) 40deg, transparent 90deg, rgba(0, 0, 0, 0.14) 180deg, transparent 230deg, rgba(255, 255, 255, 0.14) 260deg, transparent 300deg);
	}

	/* The pointer at the top: fixed, above the rim, the ring turning
	   under it, so the number under it can always be read */
	.pin-pointer {
		position: absolute;
		z-index: 2;
		top: calc(var(--pin-size) * -0.06);
		left: 50%;
		width: calc(var(--pin-size) * 0.075);
		height: calc(var(--pin-size) * 0.07);
		transform: translateX(-50%);
		background: linear-gradient(180deg, var(--pin-steel-light), var(--pin-steel-dark));
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.5));
	}

	/* The middle, where the PIN is typed: dark metal in a polished
	   collar. It doesn't turn. */
	.pin-face {
		position: absolute;
		z-index: 2;
		inset: 27%;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		background: radial-gradient(circle at 50% 32%, #3b3f45 0, var(--pin-face) 68%, #0d0e10 100%);
		box-shadow:
			0 0 0 calc(var(--pin-size) * 0.012) #a7acb2,
			0 0 0 calc(var(--pin-size) * 0.022) #5c6167,
			0 6px 14px rgba(0, 0, 0, 0.55),
			inset 0 2px 4px rgba(255, 255, 255, 0.12),
			inset 0 -5px 12px rgba(0, 0, 0, 0.65);
		transition: box-shadow 0.25s ease;
	}
	.pin-face:focus-within {
		box-shadow:
			0 0 0 calc(var(--pin-size) * 0.012) #c4c8cd,
			0 0 0 calc(var(--pin-size) * 0.022) #6a6f75,
			0 0 22px rgba(255, 255, 255, 0.25),
			0 6px 14px rgba(0, 0, 0, 0.55),
			inset 0 2px 4px rgba(255, 255, 255, 0.12),
			inset 0 -5px 12px rgba(0, 0, 0, 0.65);
	}

	/* The digit just typed, large, for a moment */
	.pin-digit {
		font-family: var(--pin-digit-font);
		font-size: calc(var(--pin-size) * 0.31);
		font-weight: 400;
		line-height: 1;
		/* Lifted a little, so the tall digit stands above the line */
		margin-bottom: calc(var(--pin-size) * 0.035);
		color: var(--pin-steel-light);
		text-shadow: 0 0 12px rgba(255, 255, 255, 0.25);
		opacity: 0;
		transform: scale(0.85);
		transition: opacity 0.25s ease, transform 0.25s ease;
		font-variant-numeric: tabular-nums;
	}
	.pin-digit.shown { opacity: 1; transform: none; }

	/* The line where the next digit goes. It blinks while the dial has
	   the focus, like a text cursor. */
	.pin-cursor {
		position: absolute;
		left: 50%;
		bottom: 24%;
		width: 26%;
		height: calc(var(--pin-size) * 0.012);
		min-height: 2px;
		border-radius: 0.15em;
		transform: translateX(-50%);
		background: var(--pin-steel-light);
		opacity: 0.55;
	}
	.pin-face:focus-within .pin-cursor { animation: pin-blink 1.1s steps(1) infinite; opacity: 0.9; }
	@keyframes pin-blink { 50% { opacity: 0.15; } }

	/* What's typed into: over the middle, unseen. A real box, so a phone
	   brings up its number pad. 16px so a phone doesn't zoom in. */
	.pin-dial input.pin-input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		padding: 0;
		margin: 0;
		border: 0;
		border-radius: 50%;
		background: transparent;
		color: transparent;
		caret-color: transparent;
		font-size: 16px;
		opacity: 0;
		cursor: text;
		outline: none;
	}

	/* The lights, in a row of four; two rows, each with its name, where a
	   new PIN is made */
	.pin-rows { display: flex; flex-direction: column; align-items: center; gap: 0.7em; }
	.pin-row { display: flex; align-items: center; gap: 0.9em; }
	.pin-row-label {
		min-width: 4.5em;
		text-align: right;
		font-size: 0.85em;
		color: var(--fg-muted);
		transition: color 0.2s ease;
	}
	.pin-row-label:empty { display: none; }
	.pin-row.current .pin-row-label { color: var(--fg); }
	.pin-lights { display: flex; align-items: center; gap: 0.9em; }
	/* A single row has no name: its lights sit in the middle */
	.pin-row:only-child .pin-row-label { display: none; }

	.pin-light {
		width: 0.8em;
		height: 0.8em;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.7) 0 12%, transparent 45%), var(--pin-yellow);
		box-shadow: 0 0 8px color-mix(in srgb, var(--pin-yellow) 55%, transparent);
		transition: transform 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
	}
	.pin-light.current { transform: scale(1.4); }
	.pin-light.on {
		background: radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.7) 0 12%, transparent 45%), var(--pin-green);
		box-shadow: 0 0 10px color-mix(in srgb, var(--pin-green) 65%, transparent);
	}
	.pin-dial.pin-wrong .pin-light {
		transform: none;
		background: radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.7) 0 12%, transparent 45%), var(--pin-red);
		box-shadow: 0 0 12px color-mix(in srgb, var(--pin-red) 70%, transparent);
	}

	/* A wrong PIN: the lock gives a little shake */
	.pin-dial.pin-wrong .pin-lock { animation: pin-shake 0.45s ease; }
	@keyframes pin-shake {
		20% { transform: translateX(-7px); }
		40% { transform: translateX(6px); }
		60% { transform: translateX(-4px); }
		80% { transform: translateX(2px); }
	}

	/* Checking: nothing more can be typed */
	.pin-dial.pin-busy .pin-lock { cursor: progress; }

	.pin-dial > .status { margin: 0; min-height: 1.3em; text-align: center; }
	.pin-dial > .status:empty { display: block; }
	.pin-dial > .pin-forgot[hidden] { display: none; }

	/* A pop-up with a dial in it (OmniPin.ask, Forgot PIN?): the dial in
	   the middle, the questions' boxes full width */
	.modal.pin-modal { max-width: 25em; max-height: 90vh; overflow-y: auto; }
	.modal.pin-modal > .pin-dial { margin: 0.4em 0; }

	/* The recovery questions (OmniPin.questions): five, each a question
	   picked from the list or written, and its answer */
	.recovery-questions { display: flex; flex-direction: column; gap: 1.2em; margin-top: 1em; }
	.recovery-question { display: flex; flex-direction: column; gap: 0.5em; margin: 0; }
	.recovery-question > label { margin: 0; }
	.recovery-question > input[hidden] { display: none; }
	/* On a screen wider than it is tall, each question is a row: its
	   number, the question (and one being written under it), the answer */
	@media (orientation: landscape) {
		.recovery-questions.recovery-grid { gap: 0.8em; }
		.recovery-grid .recovery-question {
			display: grid;
			grid-template-columns: 6.5em minmax(0, 1fr) minmax(0, 1fr);
			column-gap: 0.8em;
			row-gap: 0.5em;
			align-items: center;
		}
		.recovery-grid .recovery-question > label { grid-column: 1; grid-row: 1; }
		.recovery-grid .recovery-question > select { grid-column: 2; grid-row: 1; }
		.recovery-grid .recovery-question > .recovery-own { grid-column: 2; grid-row: 2; }
		.recovery-grid .recovery-question > .recovery-answer { grid-column: 3; grid-row: 1; }
	}

	@media (prefers-reduced-motion: reduce) {
		.pin-ring { transition: none; }
		.pin-dial.pin-wrong .pin-lock { animation: none; }
		.pin-face:focus-within .pin-cursor { animation: none; }
		.pin-digit { transition: none; }
	}
`;

// The dial's script: window.OmniPin. Every page with a dial carries it.
//
//   OmniPin.mount(box, options)   draws a dial in a box (pinDial()) and
//                                  returns { clear, focus }. options:
//       rows     1 (the PIN) or 2 (a new PIN, then the same again)
//       labels   the rows' names, for two: ["New PIN", "Again"]
//       forgot   true for a Forgot PIN? button (asking for the PIN)
//       status   an element for what the dial has to say, in place of
//                its own line under the lights (optional)
//       onPin    async function (pin): what to do with a PIN, once the
//                last digit is in (and, for two rows, both match).
//                Returns nothing when it worked, or the words for why
//                not, and the lights go red.
//
//   OmniPin.ask({ title, text, onPin })   the same in a pop-up, resolving
//       true once onPin has worked, false for Cancel
//
//   OmniPin.forgot()   Forgot PIN? on its own: resolves to the new PIN,
//       or null for Cancel
//
//   OmniPin.questions(box, { list, existing })   the 5 recovery questions
//       in a box: returns { values(), problem() }. `list` is the questions
//       on offer; `existing` the questions already set (Settings), whose
//       answers can then be left empty to keep them.
const PIN_SCRIPT = `
	(function () {
		var LENGTH = 4;
		var WRONG_MS = 900;
		var SHOWN_MS = 650;

		function element(tag, className, text) {
			var made = document.createElement(tag);
			if (className) made.className = className;
			if (text !== undefined) made.textContent = text;
			return made;
		}

		async function postJson(address, body) {
			var response = await fetch(address, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(body || {})
			});
			var answer = await response.json().catch(function () { return {}; });
			return { ok: response.ok, answer: answer };
		}

		function mount(box, options) {
			options = options || {};
			var rows = options.rows === 2 ? 2 : 1;
			var total = rows * LENGTH;
			var labels = options.labels || (rows === 2 ? ["New PIN", "Again"] : ["PIN"]);
			var digits = "";
			var angle = 0;
			var busy = false;
			var shownTimer = null;

			box.textContent = "";
			box.classList.add("pin-dial");

			// The lock: the ring with its numbers, the pointer, the middle
			var lock = element("div", "pin-lock");
			var ring = element("div", "pin-ring");
			for (var n = 0; n < 10; n++) {
				var number = element("span", "pin-num", String(n));
				number.style.setProperty("--at", String(n));
				ring.appendChild(number);
			}
			ring.setAttribute("aria-hidden", "true");
			var pointer = element("span", "pin-pointer");
			pointer.setAttribute("aria-hidden", "true");
			var face = element("div", "pin-face");
			var shown = element("span", "pin-digit");
			shown.setAttribute("aria-hidden", "true");
			var cursor = element("span", "pin-cursor");
			cursor.setAttribute("aria-hidden", "true");
			var input = element("input", "pin-input");
			input.type = "text";
			input.inputMode = "numeric";
			input.autocomplete = "off";
			input.spellcheck = false;
			input.setAttribute("autocapitalize", "off");
			input.setAttribute("autocorrect", "off");
			input.setAttribute("pattern", "[0-9]*");
			input.setAttribute("maxlength", String(total));
			input.setAttribute("aria-label", options.label || (rows === 2 ? "New PIN, 4 digits, twice" : "PIN, 4 digits"));
			face.appendChild(shown);
			face.appendChild(cursor);
			face.appendChild(input);
			lock.appendChild(ring);
			lock.appendChild(pointer);
			lock.appendChild(face);
			box.appendChild(lock);

			// The lights
			var rowsBox = element("div", "pin-rows");
			var rowEls = [];
			var lights = [];
			for (var r = 0; r < rows; r++) {
				var row = element("div", "pin-row");
				row.appendChild(element("span", "pin-row-label", labels[r] || ""));
				var set = element("span", "pin-lights");
				set.setAttribute("aria-hidden", "true");
				for (var l = 0; l < LENGTH; l++) {
					var light = element("span", "pin-light");
					set.appendChild(light);
					lights.push(light);
				}
				row.appendChild(set);
				rowsBox.appendChild(row);
				rowEls.push(row);
			}
			box.appendChild(rowsBox);

			// What the dial has to say: under it, or where the page wants it
			// (options.status, an element: Getting Started's button row)
			var status = options.status || element("p", "status");
			status.setAttribute("aria-live", "polite");
			if (!options.status) box.appendChild(status);

			var forgot = null;
			if (options.forgot) {
				forgot = element("button", "glass small pin-forgot", "Forgot PIN?");
				forgot.type = "button";
				box.appendChild(forgot);
			}

			function say(text, bad) {
				status.textContent = text || "";
				status.className = "status" + (bad ? " bad" : "");
			}

			// The lights as they are now
			function paint() {
				var at = digits.length;
				lights.forEach(function (light, i) {
					light.classList.toggle("on", i < at);
					light.classList.toggle("current", i === at && !busy);
				});
				rowEls.forEach(function (row, i) {
					row.classList.toggle("current", Math.floor(Math.min(at, total - 1) / LENGTH) === i);
				});
			}

			// The ring turned to a digit, the short way round
			function turnTo(digit) {
				var target = -digit * 36;
				var change = ((((target - angle) % 360) + 540) % 360) - 180;
				angle += change;
				ring.style.setProperty("--turn", angle + "deg");
			}

			function show(digit) {
				shown.textContent = digit;
				shown.classList.add("shown");
				clearTimeout(shownTimer);
				shownTimer = setTimeout(function () { shown.classList.remove("shown"); }, SHOWN_MS);
			}

			function hideShown() {
				clearTimeout(shownTimer);
				shown.classList.remove("shown");
			}

			// What's typed is kept in the box itself, so Backspace works on
			// a phone's number pad too; the box always has the cursor at its
			// end, so nothing can go in the middle
			function toEnd() {
				try { input.setSelectionRange(input.value.length, input.value.length); } catch (error) {}
			}

			function clear() {
				digits = "";
				input.value = "";
				box.classList.remove("pin-wrong");
				hideShown();
				paint();
			}

			function wrong(text) {
				say(text || "That isn't the PIN.", true);
				box.classList.add("pin-wrong");
				input.readOnly = true;
				setTimeout(function () {
					busy = false;
					input.readOnly = false;
					clear();
					input.focus({ preventScroll: true });
				}, WRONG_MS);
			}

			async function finished() {
				var pin = digits.slice(0, LENGTH);
				if (rows === 2 && digits.slice(LENGTH) !== pin) {
					busy = true;
					paint();
					wrong("Those two don't match. Start again.");
					return;
				}
				busy = true;
				input.readOnly = true;
				box.classList.add("pin-busy");
				paint();
				var problem;
				try {
					problem = options.onPin ? await options.onPin(pin) : null;
				} catch (error) {
					problem = error && error.message ? error.message : "Couldn't reach OmniCore.";
				}
				box.classList.remove("pin-busy");
				if (problem) {
					wrong(problem);
					return;
				}
				// It worked: the lights stay green
				say("");
				hideShown();
			}

			input.addEventListener("input", function () {
				if (busy) {
					input.value = digits;
					return;
				}
				var typed = input.value.replace(/[^0-9]/g, "").slice(0, total);
				if (typed.length > digits.length) {
					var last = typed.charAt(typed.length - 1);
					turnTo(Number(last));
					show(last);
					say("");
				} else if (typed.length < digits.length) {
					hideShown();
				}
				digits = typed;
				input.value = digits;
				toEnd();
				paint();
				if (digits.length === total) finished();
			});

			// No moving about inside the PIN
			input.addEventListener("keydown", function (event) {
				if (/^(Arrow|Home|End|Page)/.test(event.key)) event.preventDefault();
			});
			["focus", "click", "select", "keyup"].forEach(function (kind) {
				input.addEventListener(kind, toEnd);
			});
			lock.addEventListener("click", function () { input.focus(); });

			if (forgot) {
				forgot.addEventListener("click", async function () {
					var fresh = await openForgot();
					if (!fresh) {
						input.focus({ preventScroll: true });
						return;
					}
					// The new PIN goes in as if it had been typed
					digits = fresh;
					input.value = fresh;
					paint();
					finished();
				});
			}

			paint();

			return {
				clear: clear,
				focus: function () { input.focus({ preventScroll: true }); },
				say: say
			};
		}

		// A pop-up: its panel, and closing it
		function popUp(label) {
			var backdrop = element("div", "modal-backdrop");
			var panel = element("div", "modal pin-modal");
			panel.setAttribute("role", "dialog");
			panel.setAttribute("aria-modal", "true");
			panel.setAttribute("aria-label", label);
			backdrop.appendChild(panel);
			document.body.appendChild(backdrop);
			return { backdrop: backdrop, panel: panel };
		}

		function closeOn(shown, cancel) {
			// Escape closes the pop-up on top (Forgot PIN? opened from a
			// PIN pop-up is on top of it), and nothing under it
			function onKey(event) {
				if (event.key !== "Escape") return;
				var open = document.querySelectorAll(".modal-backdrop:not([hidden])");
				if (open[open.length - 1] !== shown.backdrop) return;
				event.stopImmediatePropagation();
				cancel();
			}
			document.addEventListener("keydown", onKey, true);
			shown.backdrop.addEventListener("click", function (event) {
				if (event.target === shown.backdrop) cancel();
			});
			return function () {
				document.removeEventListener("keydown", onKey, true);
				shown.backdrop.remove();
			};
		}

		function cancelButton(text) {
			var button = element("button", "glass", text || "Cancel");
			button.type = "button";
			return button;
		}

		// Asking for the PIN in a pop-up
		function ask(options) {
			options = options || {};
			return new Promise(function (resolve) {
				var shown = popUp(options.title || "PIN");
				var done = false;
				var close = closeOn(shown, function () { finish(false); });
				function finish(answer) {
					if (done) return;
					done = true;
					close();
					resolve(answer);
				}

				shown.panel.appendChild(element("h2", "", options.title || "Type the PIN"));
				if (options.text) shown.panel.appendChild(element("p", "dialog-text", options.text));
				var box = element("div", "");
				shown.panel.appendChild(box);
				var dial = mount(box, {
					forgot: true,
					onPin: async function (pin) {
						var problem = options.onPin ? await options.onPin(pin) : null;
						if (!problem) setTimeout(function () { finish(true); }, 250);
						return problem;
					}
				});
				var row = element("div", "buttons dialog-buttons");
				var cancel = cancelButton();
				cancel.addEventListener("click", function () { finish(false); });
				row.appendChild(cancel);
				shown.panel.appendChild(row);
				dial.focus();
			});
		}

		// Forgot PIN?: 3 of the recovery questions, then a new PIN on a
		// dial of two rows. Resolves to the new PIN, or null.
		function openForgot() {
			return new Promise(function (resolve) {
				var shown = popUp("Forgot PIN?");
				var done = false;
				var close = closeOn(shown, function () { finish(null); });
				function finish(answer) {
					if (done) return;
					done = true;
					close();
					resolve(answer);
				}

				var panel = shown.panel;
				panel.appendChild(element("h2", "", "Forgot PIN?"));
				var lede = element("p", "dialog-text", "Getting your recovery questions…");
				panel.appendChild(lede);
				var form = element("div", "recovery-questions");
				panel.appendChild(form);
				var status = element("p", "status");
				status.setAttribute("aria-live", "polite");
				panel.appendChild(status);
				var row = element("div", "buttons dialog-buttons");
				var cancel = cancelButton();
				var check = element("button", "glass", "Check");
				check.type = "button";
				check.disabled = true;
				row.appendChild(cancel);
				row.appendChild(check);
				panel.appendChild(row);
				cancel.addEventListener("click", function () { finish(null); });

				function say(text, bad) {
					status.textContent = text || "";
					status.className = "status" + (bad ? " bad" : "");
				}

				var id = null;
				var boxes = [];

				postJson("/omnicore-pin/forgot").then(function (reply) {
					if (!reply.ok) {
						lede.textContent = reply.answer.error || "OmniCore couldn't open your recovery questions.";
						return;
					}
					id = reply.answer.id;
					lede.textContent = "Answer these 3 of your recovery questions. Capitals and extra spaces don't matter.";
					reply.answer.questions.forEach(function (question, i) {
						var field = element("div", "recovery-question");
						var label = element("label", "", question);
						var answer = element("input", "");
						answer.type = "text";
						answer.autocomplete = "off";
						answer.spellcheck = false;
						answer.id = "omni-recover-" + i;
						label.htmlFor = answer.id;
						answer.addEventListener("keydown", function (event) {
							if (event.key === "Enter") { event.preventDefault(); send(); }
						});
						field.appendChild(label);
						field.appendChild(answer);
						form.appendChild(field);
						boxes.push(answer);
					});
					check.disabled = false;
					if (boxes[0]) boxes[0].focus();
				}).catch(function () {
					lede.textContent = "Couldn't reach OmniCore.";
				});

				async function send() {
					if (!id || check.disabled) return;
					var answers = boxes.map(function (box) { return box.value; });
					if (answers.some(function (answer) { return !answer.trim(); })) {
						say("Answer all three.", true);
						return;
					}
					check.disabled = true;
					say("");
					try {
						var reply = await postJson("/omnicore-pin/answers", { id: id, answers: answers });
						if (!reply.ok) {
							say(reply.answer.error || "Those answers don't match.", true);
							check.disabled = false;
							return;
						}
						newPin(reply.answer.token);
					} catch (error) {
						say("Couldn't reach OmniCore.", true);
						check.disabled = false;
					}
				}
				check.addEventListener("click", send);

				// All three right: a new PIN, twice
				function newPin(token) {
					panel.textContent = "";
					panel.appendChild(element("h2", "", "Choose a new PIN"));
					panel.appendChild(element("p", "dialog-text", "Type a new 4-digit PIN, then the same again."));
					var box = element("div", "");
					panel.appendChild(box);
					var dial = mount(box, {
						rows: 2,
						onPin: async function (pin) {
							var reply = await postJson("/omnicore-pin/reset", { token: token, pin: pin });
							if (!reply.ok) return reply.answer.error || "That didn't work.";
							setTimeout(function () { finish(pin); }, 300);
							return null;
						}
					});
					var buttons = element("div", "buttons dialog-buttons");
					var stop = cancelButton();
					stop.addEventListener("click", function () { finish(null); });
					buttons.appendChild(stop);
					panel.appendChild(buttons);
					dial.focus();
				}
			});
		}

		// The 5 recovery questions, each picked from the list or written
		function questions(box, options) {
			options = options || {};
			var list = options.list || [];
			var existing = options.existing || null;
			var OWN = "__own__";
			var rows = [];
			box.textContent = "";
			box.classList.add("recovery-questions", "recovery-grid");

			for (var i = 0; i < 5; i++) {
				var field = element("div", "recovery-question");
				var label = element("label", "", "Question " + (i + 1));
				var pick = element("select", "");
				pick.id = (box.id || "recovery") + "-pick-" + i;
				label.htmlFor = pick.id;
				list.forEach(function (question) {
					var option = element("option", "", question);
					option.value = question;
					pick.appendChild(option);
				});
				var ownOption = element("option", "", "Write my own question");
				ownOption.value = OWN;
				pick.appendChild(ownOption);

				var own = element("input", "recovery-own");
				own.type = "text";
				own.autocomplete = "off";
				own.placeholder = "Your question";
				own.setAttribute("aria-label", "Your question " + (i + 1));
				own.maxLength = 200;

				var answer = element("input", "recovery-answer");
				answer.type = "text";
				answer.autocomplete = "off";
				answer.spellcheck = false;
				answer.maxLength = 200;
				answer.setAttribute("aria-label", "Answer " + (i + 1));
				answer.placeholder = existing ? "Answer (leave empty to keep it)" : "Answer";

				// Where it starts: the question already set, or a different
				// one from the list for each row
				var start = existing ? existing[i] : list[i];
				if (start && list.indexOf(start) > -1) {
					pick.value = start;
					own.hidden = true;
				} else {
					pick.value = OWN;
					own.value = start || "";
				}

				(function (pick, own, answer) {
					pick.addEventListener("change", function () {
						own.hidden = pick.value !== OWN;
						if (!own.hidden) own.focus();
						else answer.focus();
					});
				})(pick, own, answer);

				field.appendChild(label);
				field.appendChild(pick);
				field.appendChild(own);
				field.appendChild(answer);
				box.appendChild(field);
				rows.push({ pick: pick, own: own, answer: answer, was: existing ? existing[i] : null });
			}

			function values() {
				return rows.map(function (row) {
					return {
						question: (row.pick.value === OWN ? row.own.value : row.pick.value).trim().replace(/\\s+/g, " "),
						answer: row.answer.value
					};
				});
			}

			// What's wrong, in words, before anything is sent (OmniCore
			// checks again)
			function problem() {
				var seen = {};
				var given = values();
				for (var i = 0; i < given.length; i++) {
					var question = given[i].question;
					if (!question) return "Question " + (i + 1) + " needs a question.";
					if (seen[question.toLowerCase()]) return "Each question has to be a different one.";
					seen[question.toLowerCase()] = true;
					var keeps = rows[i].was !== null && rows[i].was === question;
					if (!given[i].answer.trim() && !keeps) return "Question " + (i + 1) + " needs an answer.";
				}
				return null;
			}

			return { values: values, problem: problem };
		}

		window.OmniPin = { mount: mount, ask: ask, forgot: openForgot, questions: questions };
	})();
`;


// ---------------------------------------------------------------------
// THE OVERLAY BUNDLE
//
// The elements that are drawn on top of a theme's page as well as on
// OmniCore's own: the page fade's curtain, the status drawer, the
// takeover, and notifications. A theme's page doesn't load uiStyles (it's
// the theme's own page), so these carry everything they need with them
// and are sent on their own, through styleTag(). They're still the central
// theme's elements: described in docs/ui-elements.js under Overlays, and
// changed here and nowhere else.

// A <style> element holding some of the central theme's CSS: the one way
// a page gets one. No other file writes a <style> (see
// test/central-theme.test.js).
function styleTag(css) {
	return `<style>${css}</style>`;
}

// The curtain's look: what a page fades in from and out to
// (page-motion.js). Part of uiStyles, and sent on its own with a face that
// has a theme.
const CURTAIN_CSS = `
	/* ---------------------------------------------------------------
	   The curtain: what a page fades in from and out to (page-motion.js).
	   Above everything, and never in the way of a click while it lifts.
	   --------------------------------------------------------------- */
	.omni-curtain {
		position: fixed;
		inset: 0;
		z-index: 2147483000;
		background: var(--curtain, ${DEFAULT_DARK});
		opacity: 0;
		visibility: hidden;
		pointer-events: none;
	}

	html.omni-arriving .omni-curtain {
		visibility: visible;
		animation: omni-curtain-lift ${pageMotion.IN_MS}ms ease-out both;
	}

	/* Down and waiting, for a theme that says when it's ready
	   (theme.json "curtainWaits", omniReady()) */
	html.omni-holding .omni-curtain {
		visibility: visible;
		opacity: 1;
	}

	html.omni-leaving .omni-curtain {
		visibility: visible;
		pointer-events: auto;
		animation: omni-curtain-drop ${pageMotion.OUT_MS}ms ease-in both;
	}

	@keyframes omni-curtain-lift { from { opacity: 1; } to { opacity: 0; } }
	@keyframes omni-curtain-drop { from { opacity: 0; } to { opacity: 1; } }
`;

// The curtain with its colour, for a page without uiStyles (a face with
// a theme, the About face): see curtainColour
function curtainStyles() {
	return `:root { --curtain: ${curtainColour()}; }` + CURTAIN_CSS;
}

// ---------------------------------------------------------------------
// The walnut tray (since 2.0.0)
//
// The Settings home's island is set into a board of polished walnut: the
// drum sunk into a slot cut in it, the signal lamp in a round hole. The
// wood is real (core/ui-assets/wood-*: ambientCG's Wood067, CC0), and it's
// lit as a surface, not laid on as a picture: every pixel gets the wood's
// colour and fine relief, the board's shape (a rounded edge all round, and
// a small cut edge down into each opening), soft light on the wood from
// the top left, and a sharp reflection off the clear coat over it. Wood is
// wood whatever the picture behind the page, so it's the same on every
// background.
//
//   OmniTray.mount(island)   draws it behind the island's own parts, on
//                            its .island-tray canvas, and again whenever
//                            the island changes size
//
// The openings are wherever the island's .island-wheel and .island-lamp
// are. Drawn once per size, not every frame.

const TRAY_SCRIPT = `
(function () {
	if (window.OmniTray) return;
	var ASSETS = "/omni-ui/";

	function picture(name) {
		return new Promise(function (ok, fail) {
			var image = new Image();
			image.onload = function () { ok(image); };
			image.onerror = fail;
			image.src = ASSETS + name;
		});
	}
	var pictures = null;
	// The wood's three maps, smoothly scaled to the size a tray needs, so
	// the grain is filtered rather than sampled pixel by pixel (which
	// would turn it into noise)
	var scaled = {};
	function maps(size) {
		if (!pictures) pictures = Promise.all([picture("wood-color.jpg"), picture("wood-normal.jpg"), picture("wood-rough.jpg")]);
		if (!scaled[size]) {
			scaled[size] = pictures.then(function (images) {
				return images.map(function (image) {
					var canvas = document.createElement("canvas");
					canvas.width = canvas.height = size;
					var context = canvas.getContext("2d");
					context.imageSmoothingEnabled = true;
					context.imageSmoothingQuality = "high";
					context.drawImage(image, 0, 0, size, size);
					return context.getImageData(0, 0, size, size).data;
				});
			});
		}
		return scaled[size];
	}

	// Signed distance to a rounded rectangle (negative inside)
	function rounded(px, py, cx, cy, hx, hy, r) {
		var qx = Math.abs(px - cx) - (hx - r), qy = Math.abs(py - cy) - (hy - r);
		return Math.sqrt(Math.max(qx, 0) * Math.max(qx, 0) + Math.max(qy, 0) * Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
	}

	function draw(island, canvas) {
		var box = island.getBoundingClientRect();
		if (!box.width || !box.height) return;
		var dpr = window.devicePixelRatio || 1;
		var W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
		var TEX = Math.max(64, Math.round(H * 3.2));   // the grain spans about three tray-heights
		maps(TEX).then(function (m) {
			canvas.width = W; canvas.height = H;
			var context = canvas.getContext("2d");
			var out = context.createImageData(W, H), o = out.data;
			var col = m[0], nrm = m[1], rgh = m[2];

			// The openings, in the canvas's pixels
			function inBox(element) {
				var r = element.getBoundingClientRect();
				return { cx: (r.left - box.left + r.width / 2) * dpr, cy: (r.top - box.top + r.height / 2) * dpr, hx: r.width / 2 * dpr + 0.5, hy: r.height / 2 * dpr + 0.5 };
			}
			var wheel = island.querySelector(".island-wheel");
			var lamp = island.querySelector(".island-lamp");
			var slot = wheel ? inBox(wheel) : null;
			var hole = lamp ? inBox(lamp) : null;

			var cx = W / 2, cy = H / 2, hx = W / 2, hy = H / 2, R = H / 2;
			var B = H * 0.16;    // the rounded edge round the outside
			var C = H * 0.045;   // the cut edge down into each opening

			// The light from the top left (y points down), and the viewer straight on
			var Lx = -0.5, Ly = -0.68, Lz = 0.55, l = Math.sqrt(Lx * Lx + Ly * Ly + Lz * Lz);
			Lx /= l; Ly /= l; Lz /= l;
			var Hx = Lx, Hy = Ly, Hz = Lz + 1; l = Math.sqrt(Hx * Hx + Hy * Hy + Hz * Hz);
			Hx /= l; Hy /= l; Hz /= l;
			function lin(v) { return Math.pow(v / 255, 2.2); }
			function enc(v) { return 255 * Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2); }
			var shift = (TEX * 0.3) | 0;

			for (var y = 0; y < H; y++) {
				for (var x = 0; x < W; x++) {
					var p = (y * W + x) * 4, px = x + 0.5, py = y + 0.5;
					var d = rounded(px, py, cx, cy, hx, hy, R);
					var dS = slot ? rounded(px, py, slot.cx, slot.cy, slot.hx, slot.hy, slot.hy) : 1e9;
					var dL = hole ? Math.sqrt((px - hole.cx) * (px - hole.cx) + (py - hole.cy) * (py - hole.cy)) - hole.hx : 1e9;
					var a = Math.max(0, Math.min(1, 0.5 - d)) * Math.max(0, Math.min(1, dS + 0.5)) * Math.max(0, Math.min(1, dL + 0.5));
					if (a <= 0) { o[p + 3] = 0; continue; }

					// The board's shape, as the way its surface faces
					var nx = 0, ny = 0, nz = 1, occl = 1, t = -d;
					if (t < B) {
						var k = Math.max(0.001, t / B);
						var slope = Math.min(5, (1 - k) / Math.sqrt(Math.max(1e-4, 1 - (1 - k) * (1 - k))));
						nx += slope * (rounded(px + 1, py, cx, cy, hx, hy, R) - d);
						ny += slope * (rounded(px, py + 1, cx, cy, hx, hy, R) - d);
					}
					if (slot && dS < C) {
						nx -= 0.9 * (rounded(px + 1, py, slot.cx, slot.cy, slot.hx, slot.hy, slot.hy) - dS);
						ny -= 0.9 * (rounded(px, py + 1, slot.cx, slot.cy, slot.hx, slot.hy, slot.hy) - dS);
						occl *= 0.72 + 0.28 * dS / C;
					}
					if (hole && dL < C) {
						var rr = dL + hole.hx || 1;
						nx -= 0.9 * (px - hole.cx) / rr;
						ny -= 0.9 * (py - hole.cy) / rr;
						occl *= 0.72 + 0.28 * dL / C;
					}
					l = Math.sqrt(nx * nx + ny * ny + nz * nz);
					nx /= l; ny /= l; nz /= l;

					// The wood: colour, fine relief, and how glossy this spot is
					var ti = (((y + shift) % TEX) * TEX + (x % TEX)) * 4;
					var ar = lin(col[ti]) * 1.05, ag = lin(col[ti + 1]) * 0.95, ab = lin(col[ti + 2]) * 0.88;
					var dx = nx + (nrm[ti] / 127.5 - 1) * 0.35, dy = ny - (nrm[ti + 1] / 127.5 - 1) * 0.35, dz = nz;
					l = Math.sqrt(dx * dx + dy * dy + dz * dz);
					dx /= l; dy /= l; dz /= l;
					var rough = rgh[ti] / 255;

					// Soft light on the wood itself
					var lit = (0.28 + 0.12 * (-dy)) + Math.max(0, dx * Lx + dy * Ly + dz * Lz) * 0.95;
					var r = ar * lit * occl, g = ag * lit * occl, b = ab * lit * occl;

					// The clear coat over it: smooth, so it follows the board,
					// not the grain; the cut edges are narrower and less polished
					var nh = Math.max(0, nx * Hx + ny * Hy + nz * Hz);
					var spec = (Math.pow(nh, 140) * 1.4 + Math.pow(nh, 18) * 0.06 * (1.2 - rough)) * (occl < 1 ? 0.45 : 1);
					// and it reflects the room: bright above, dark below, more at a glancing angle
					var up = Math.max(0, Math.min(1, -(2 * nz * ny) * 1.6));
					var env = 0.05 + 0.5 * up;
					var refl = (0.04 + 0.96 * Math.pow(1 - nz, 5)) * env * 1.1 + 0.035 * env;
					r += spec + refl * 0.85; g += spec * 0.97 + refl * 0.9; b += spec * 0.92 + refl * 1.05;

					o[p] = enc(r); o[p + 1] = enc(g); o[p + 2] = enc(b); o[p + 3] = 255 * a;
				}
			}
			context.putImageData(out, 0, 0);
		}).catch(function () {});
	}

	function mount(island) {
		var canvas = island.querySelector(".island-tray");
		if (!canvas) return;
		var size = "";
		function again() {
			var box = island.getBoundingClientRect();
			var now = Math.round(box.width) + "x" + Math.round(box.height) + "@" + (window.devicePixelRatio || 1);
			if (now === size) return;
			size = now;
			draw(island, canvas);
		}
		again();
		if (window.ResizeObserver) new ResizeObserver(again).observe(island);
		else window.addEventListener("resize", again);
		if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { size = ""; again(); });
	}

	window.OmniTray = { mount: mount };
})();
`;

// ---------------------------------------------------------------------
// The signal lamp (since 2.0.0)
//
// What the Wi-Fi is doing, as an old signal lamp: a cast-iron housing with
// four bolts, a steel bezel, a hood over the top, and coloured glass with
// the Wi-Fi mark painted on the inside, lit from behind. The look is the
// one finalized in the design (WiFi.html), only with every class named
// omni-lamp-..., so nothing on a theme's page can reach it.
//
//   strong          green, three arcs
//   medium          green, two arcs
//   weak            amber, one arc
//   connecting      amber, flashing slowly like a filament warming up
//   no-internet     red, the Wi-Fi mark with "!"
//   not-supported   unlit smoked glass, an Ethernet port: OmniCore can't
//                   read this server's Wi-Fi (or it's on a cable)
//   unknown         unlit smoked glass, the Wi-Fi mark faint: not known yet
//   online          the same as strong: the internet is back, signal not
//                   known
//
// Where it is: in the Settings home's island, where it always shows the
// Wi-Fi (settings-home.js), and on every other page, a theme's too, for a
// few seconds in the top-right corner when the Wi-Fi changes, or for as
// long as the internet is gone (network-status.js, .omni-net-lamp).
//
//   lampHtml(state)                   the lamp, for a page's markup
//   LAMP_SCRIPT -> OmniLamp.html(state), OmniLamp.set(lamp, state)
//
// Its look is in STATUS_CSS, which every page and every theme's gets.

const LAMP_STATES = ["strong", "medium", "weak", "connecting", "no-internet", "not-supported", "unknown", "online"];

// All three marks are in every lamp; the state shows one (LAMP_CSS)
const LAMP_SYMBOLS =
	// The Wi-Fi mark: three arcs sharing one centre, 90 degrees wide
	'<svg class="omni-lamp-symbol omni-lamp-wifi" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="translate(50 66)">' +
	'<path class="omni-lamp-ink omni-lamp-a3" stroke-width="7" d="M -24.7 -24.7 A 35 35 0 0 1 24.7 -24.7"/>' +
	'<path class="omni-lamp-ink omni-lamp-a2" stroke-width="7" d="M -15.6 -15.6 A 22 22 0 0 1 15.6 -15.6"/>' +
	'<path class="omni-lamp-ink omni-lamp-a1" stroke-width="7" d="M -6.4 -6.4 A 9 9 0 0 1 6.4 -6.4"/>' +
	'<circle class="omni-lamp-ink-fill" cx="0" cy="3" r="4.6"/></g></svg>' +
	// The Wi-Fi mark with an exclamation mark beside it
	'<svg class="omni-lamp-symbol omni-lamp-nonet" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g transform="translate(40 68) scale(.86)">' +
	'<path class="omni-lamp-ink" stroke-width="7" d="M -24.7 -24.7 A 35 35 0 0 1 24.7 -24.7"/>' +
	'<path class="omni-lamp-ink" stroke-width="7" d="M -15.6 -15.6 A 22 22 0 0 1 15.6 -15.6"/>' +
	'<path class="omni-lamp-ink" stroke-width="7" d="M -6.4 -6.4 A 9 9 0 0 1 6.4 -6.4"/>' +
	'<circle class="omni-lamp-ink-fill" cx="0" cy="3" r="4.6"/></g>' +
	'<line class="omni-lamp-ink" stroke-width="7" x1="78" y1="36" x2="78" y2="56"/><circle class="omni-lamp-ink-fill" cx="78" cy="68" r="4.2"/></svg>' +
	// An Ethernet port seen from the front: the stepped opening and four contacts
	'<svg class="omni-lamp-symbol omni-lamp-eth" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
	'<path class="omni-lamp-ink" stroke-width="6" d="M 27 30 H 73 V 62 H 64 V 70 H 57 V 76 H 43 V 70 H 36 V 62 H 27 Z"/>' +
	'<g class="omni-lamp-ink" stroke-width="4"><line x1="38" y1="30" x2="38" y2="42"/><line x1="46" y1="30" x2="46" y2="42"/>' +
	'<line x1="54" y1="30" x2="54" y2="42"/><line x1="62" y1="30" x2="62" y2="42"/></g></svg>';

const LAMP_WORDS = {
	strong: "Wi-Fi: strong signal",
	medium: "Wi-Fi: medium signal",
	weak: "Wi-Fi: weak signal",
	connecting: "Wi-Fi: connecting",
	"no-internet": "Connected to Wi-Fi, but there is no internet",
	"not-supported": "OmniCore can't read this server's Wi-Fi",
	unknown: "Wi-Fi",
	online: "Back online"
};

function lampInner() {
	return '<div class="omni-lamp-housing"></div>' +
		'<div class="omni-lamp-bolt omni-lamp-b1"></div><div class="omni-lamp-bolt omni-lamp-b2"></div>' +
		'<div class="omni-lamp-bolt omni-lamp-b3"></div><div class="omni-lamp-bolt omni-lamp-b4"></div>' +
		'<div class="omni-lamp-glow"></div><div class="omni-lamp-bezel"></div>' +
		'<div class="omni-lamp-lens"><div class="omni-lamp-light"></div>' + LAMP_SYMBOLS +
		'<div class="omni-lamp-fresnel"></div><div class="omni-lamp-prism"></div><div class="omni-lamp-dome"></div></div>' +
		'<div class="omni-lamp-visor"></div>';
}

// The lamp, for a page's markup
function lampHtml(state) {
	const at = LAMP_STATES.includes(state) ? state : "unknown";
	return `<div class="omni-lamp" data-state="${at}" role="img" aria-label="${LAMP_WORDS[at]}">${lampInner()}</div>`;
}

// The same, made in the browser (network-status.js puts it on a theme's
// page), and set to another state without being drawn again
const LAMP_SCRIPT = `
(function () {
	if (window.OmniLamp) return;
	var STATES = ${JSON.stringify(LAMP_STATES)};
	var WORDS = ${JSON.stringify(LAMP_WORDS)};
	var INNER = ${JSON.stringify(lampInner())};
	function known(state) { return STATES.indexOf(state) === -1 ? "unknown" : state; }
	window.OmniLamp = {
		html: function (state) {
			var at = known(state);
			return '<div class="omni-lamp" data-state="' + at + '" role="img" aria-label="' + WORDS[at] + '">' + INNER + "</div>";
		},
		set: function (lamp, state) {
			if (!lamp) return;
			var at = known(state);
			lamp.setAttribute("data-state", at);
			lamp.setAttribute("aria-label", WORDS[at]);
		},
		// The signal's bars (0 to 4, as a phone shows them) as a state
		fromBars: function (bars) {
			bars = Number(bars) || 0;
			return bars >= 3 ? "strong" : bars === 2 ? "medium" : "weak";
		}
	};
})();
`;

// Its look: the finalized design, sized by --s (the lamp's width)
const LAMP_CSS = `
	.omni-lamp { --s: 3.5em; position: relative; display: block; flex: none; width: var(--s); height: var(--s); }
	.omni-lamp > div, .omni-lamp-lens > div { position: absolute; }

	/* Cast-iron housing, painted black, slightly worn */
	.omni-lamp-housing {
		inset: 0; border-radius: 50%;
		background: radial-gradient(circle at 35% 28%, #3a3d44 0%, #1a1c21 45%, #0a0b0e 100%);
		box-shadow: 0 10px 22px rgba(0,0,0,.6), inset 0 2px 1px rgba(255,255,255,.18), inset 0 -3px 6px rgba(0,0,0,.8);
	}
	/* Bolts on the housing */
	.omni-lamp-bolt {
		width: calc(var(--s) * .045); height: calc(var(--s) * .045); border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #8a8d94, #2a2c31 70%);
		box-shadow: 0 1px 1px rgba(0,0,0,.8);
	}
	.omni-lamp-b1 { left: 50%; top: 4.5%; transform: translateX(-50%); }
	.omni-lamp-b2 { left: 50%; bottom: 4.5%; transform: translateX(-50%); }
	.omni-lamp-b3 { top: 50%; left: 4.5%; transform: translateY(-50%); }
	.omni-lamp-b4 { top: 50%; right: 4.5%; transform: translateY(-50%); }
	/* Brass/steel bezel ring that holds the glass */
	.omni-lamp-bezel {
		inset: 13%; border-radius: 50%;
		background: conic-gradient(from 200deg, #2b2d31, #6b6e75, #2b2d31, #15161a, #4a4d53, #2b2d31);
		box-shadow: 0 0 0 1px #000, inset 0 0 0 1px rgba(0,0,0,.7);
	}
	/* The glass lens */
	.omni-lamp-lens {
		inset: 17%; border-radius: 50%; overflow: hidden;
		background: radial-gradient(circle at 50% 55%, var(--omni-lamp-off-core) 0%, var(--omni-lamp-off-mid) 55%, var(--omni-lamp-off-edge) 100%);
	}
	/* Incandescent lamp behind the glass */
	.omni-lamp-light {
		inset: 0; border-radius: 50%;
		background: radial-gradient(circle at 50% 54%, var(--omni-lamp-hot) 0%, var(--omni-lamp-c1) 12%, var(--omni-lamp-c2) 38%, var(--omni-lamp-c3) 72%, var(--omni-lamp-c4) 100%);
		opacity: var(--omni-lamp-on, 0);
		transition: opacity .6s;
	}
	/* Painted stencil (the symbol) on the inside of the glass: one of three */
	.omni-lamp-symbol { position: absolute; inset: 0; width: 100%; height: 100%; display: none; }
	.omni-lamp .omni-lamp-ink { fill: none; stroke: var(--omni-lamp-ink); stroke-linecap: round; stroke-linejoin: round; }
	.omni-lamp .omni-lamp-ink-fill { fill: var(--omni-lamp-ink); }
	.omni-lamp .omni-lamp-wifi { display: block; }
	.omni-lamp[data-state="no-internet"] .omni-lamp-wifi,
	.omni-lamp[data-state="not-supported"] .omni-lamp-wifi { display: none; }
	.omni-lamp[data-state="no-internet"] .omni-lamp-nonet,
	.omni-lamp[data-state="not-supported"] .omni-lamp-eth { display: block; }
	/* Fewer bars: the outer arcs faint */
	.omni-lamp[data-state="medium"] .omni-lamp-a3,
	.omni-lamp[data-state="weak"] .omni-lamp-a3,
	.omni-lamp[data-state="weak"] .omni-lamp-a2,
	.omni-lamp[data-state="unknown"] .omni-lamp-wifi { opacity: .28; }
	/* Fresnel rings moulded into old signal glass */
	.omni-lamp-fresnel {
		inset: 0; border-radius: 50%;
		background: repeating-radial-gradient(circle at 50% 50%, rgba(255,255,255,.10) 0 1px, rgba(0,0,0,.16) 1.5px 2.5px, rgba(0,0,0,0) 3px 7px);
		mix-blend-mode: overlay;
	}
	/* Tiny prism "waffle" pattern pressed into the glass */
	.omni-lamp-prism {
		inset: 0; border-radius: 50%;
		background:
			repeating-linear-gradient(45deg, rgba(255,255,255,.07) 0 1px, rgba(0,0,0,0) 1px 4px),
			repeating-linear-gradient(-45deg, rgba(0,0,0,.10) 0 1px, rgba(0,0,0,0) 1px 4px);
		mix-blend-mode: overlay;
	}
	/* Dome curvature: dark edge + glossy reflection */
	.omni-lamp-dome {
		inset: 0; border-radius: 50%;
		background:
			radial-gradient(ellipse 42% 26% at 36% 22%, rgba(255,255,255,.55), rgba(255,255,255,0) 70%),
			radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 60%, rgba(0,0,0,.55) 100%);
		box-shadow: inset 0 3px 6px rgba(0,0,0,.6);
	}
	/* Visor (the hood above old traffic lights), fading out toward its ends */
	.omni-lamp-visor {
		left: 9%; right: 9%; top: 6%; height: 48%;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		border: calc(var(--s) * .07) solid #0d0e11;
		border-bottom: none;
		box-shadow: 0 -1px 0 rgba(255,255,255,.12) inset;
		pointer-events: none;
		-webkit-mask-image: linear-gradient(#000 35%, transparent 95%);
		mask-image: linear-gradient(#000 35%, transparent 95%);
	}
	/* the shadow the visor casts down onto the glass */
	.omni-lamp-visor::after {
		content: ""; position: absolute; left: -6%; right: -6%; top: 0; height: 60%;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		background: linear-gradient(rgba(0,0,0,.5), rgba(0,0,0,0) 90%);
	}
	/* Light spilling out of the lens */
	.omni-lamp-glow {
		inset: 8%; border-radius: 50%;
		box-shadow: 0 0 calc(var(--s) * .25) calc(var(--s) * .04) var(--omni-lamp-spill, transparent);
		opacity: var(--omni-lamp-on, 0);
		transition: opacity .6s;
	}

	/* Colours: old incandescent glass */
	.omni-lamp[data-state="strong"], .omni-lamp[data-state="medium"], .omni-lamp[data-state="online"] {
		--omni-lamp-off-core: #0f3a2a; --omni-lamp-off-mid: #072419; --omni-lamp-off-edge: #02100a;
		--omni-lamp-hot: #f4fff8; --omni-lamp-c1: #a8ffd9; --omni-lamp-c2: #2fd79a; --omni-lamp-c3: #0b8a5f; --omni-lamp-c4: #034028;
		--omni-lamp-spill: rgba(60, 230, 160, .55); --omni-lamp-ink: #04261a; --omni-lamp-on: 1;
	}
	.omni-lamp[data-state="weak"], .omni-lamp[data-state="connecting"] {
		--omni-lamp-off-core: #4a2a06; --omni-lamp-off-mid: #2c1803; --omni-lamp-off-edge: #120900;
		--omni-lamp-hot: #fffbe6; --omni-lamp-c1: #ffe08a; --omni-lamp-c2: #ffab1f; --omni-lamp-c3: #c06c00; --omni-lamp-c4: #552c00;
		--omni-lamp-spill: rgba(255, 170, 40, .55); --omni-lamp-ink: #3a1d00; --omni-lamp-on: 1;
	}
	.omni-lamp[data-state="no-internet"] {
		--omni-lamp-off-core: #4a0c08; --omni-lamp-off-mid: #2a0503; --omni-lamp-off-edge: #120100;
		--omni-lamp-hot: #fff0e0; --omni-lamp-c1: #ffb08a; --omni-lamp-c2: #f0402a; --omni-lamp-c3: #a3120a; --omni-lamp-c4: #450300;
		--omni-lamp-spill: rgba(255, 70, 45, .55); --omni-lamp-ink: #3a0300; --omni-lamp-on: 1;
	}
	.omni-lamp[data-state="not-supported"], .omni-lamp[data-state="unknown"] {
		--omni-lamp-off-core: #2a2e36; --omni-lamp-off-mid: #171a20; --omni-lamp-off-edge: #08090c;
		--omni-lamp-ink: rgba(255,255,255,.22); --omni-lamp-on: 0;
	}

	/* Connecting: slow incandescent flash (filament warms up and cools down) */
	@keyframes omni-lamp-flash {
		0%, 100% { opacity: 0; }
		12%, 50% { opacity: 1; }
		62% { opacity: .15; }
	}
	.omni-lamp[data-state="connecting"] .omni-lamp-light,
	.omni-lamp[data-state="connecting"] .omni-lamp-glow { animation: omni-lamp-flash 1.6s ease-in-out infinite; }
	@media (prefers-reduced-motion: reduce) {
		.omni-lamp[data-state="connecting"] .omni-lamp-light,
		.omni-lamp[data-state="connecting"] .omni-lamp-glow { animation: none; opacity: 1; }
	}
`;

// The signal lamp in the corner and the takeover (network-status.js): on
// every page, a theme's too
// THE ADVANCED EDITOR'S MARKS, on the face itself (since 2.1.0). The
// editor shows where an edit goes by marking the face the theme drew,
// the way a pen marks a finished page: an outline round every copy of
// the picked widget, and a fainter one round the widget under the
// pointer. The theme draws no selection of its own; it only marks each
// widget's elements data-omni-widget, and OmniCore's script in the face's
// page (face-events.js) measures them and draws these on top, in the
// browser's top layer, in a box of its own (a shadow root) so no theme
// style reaches them. White with dark edges, so a mark reads on a tile of
// any colour. Each mark's place, size and corners come in as variables
// (--x, --y, --w, --h in pixels, --r its corners), since only the page
// knows where the widget is at each moment.
const EDITOR_MARKS_CSS = `
	/* The box the marks are in: the whole screen, see-through, never in
	   the way of a click. Kept so whatever the theme's own styles say to
	   every element on its page (the box sits on that page). */
	:host {
		all: initial !important;
		display: block !important;
		position: fixed !important;
		inset: 0 !important;
		width: 100vw !important;
		height: 100vh !important;
		max-width: none !important;
		max-height: none !important;
		margin: 0 !important;
		padding: 0 !important;
		border: 0 !important;
		background: transparent !important;
		overflow: visible !important;
		pointer-events: none !important;
		z-index: 2147483600 !important;
	}

	/* Drawn a little way out from the widget, so it marks the widget
	   rather than covering its edge; its corners follow the widget's,
	   that far out. In pixels, like the widget it's measured from. */
	.omni-mark {
		--gap: 5px;
		position: absolute;
		box-sizing: border-box;
		left: calc(var(--x) - var(--gap));
		top: calc(var(--y) - var(--gap));
		width: calc(var(--w) + 2 * var(--gap));
		height: calc(var(--h) + 2 * var(--gap));
		border-radius: calc(var(--r) + var(--gap));
		border: 3px solid #ffffff;
		box-shadow:
			0 0 0 1.5px rgba(0, 0, 0, 0.6),
			inset 0 0 0 1.5px rgba(0, 0, 0, 0.6),
			0 0 18px rgba(0, 0, 0, 0.35);
		pointer-events: none;
	}

	/* The widget under the pointer: there to click, not picked */
	.omni-mark.is-hover {
		border-width: 2px;
		border-color: rgba(255, 255, 255, 0.6);
		box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35);
	}

	.omni-mark[hidden] {
		display: none;
	}
`;

// What the face's own page gets in the Advanced Editor, beside the marks:
// a widget the theme marked looks like something to click
const EDITOR_FACE_CSS = `
	[data-omnicore-edit] [data-omni-widget] {
		cursor: pointer;
	}
`;

const STATUS_CSS = `
${LAMP_CSS}
	/* The lamp in the top-right corner, when the Wi-Fi changes or the
	   internet is gone. It pops in and out; every touch goes through it.
	   A theme that shows it its own way can hide it
	   (.omni-net-lamp { display: none }). */
	.omni-net-lamp {
		position: fixed;
		top: 1.25em;
		right: 1.25em;
		z-index: 2147483000;
		pointer-events: none;
		font-size: 16px;
		opacity: 0;
		transform: scale(0.6);
		transition: opacity 0.25s ease, transform 0.45s cubic-bezier(0.2, 0.9, 0.25, 1.25);
	}
	.omni-net-lamp[hidden] { display: none; }
	.omni-net-lamp.on { opacity: 1; transform: none; }
	.omni-net-lamp.going { transition: opacity 0.3s ease, transform 0.3s ease-in; }
	@media (prefers-reduced-motion: reduce) {
		.omni-net-lamp { transform: none; transition: opacity 0.2s linear; }
	}
	.omni-net-hidden-text {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}

	/* The takeover: the whole screen, above everything, the page paused
	   under it */
	.omni-net-takeover {
		position: fixed;
		inset: 0;
		z-index: 2147483600;
		display: grid;
		place-items: center;
		padding: 2em;
		background: rgba(0, 0, 0, 0.82);
		-webkit-backdrop-filter: blur(24px) saturate(1.2);
		backdrop-filter: blur(24px) saturate(1.2);
		color: #fff;
		font: 400 17px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
		text-align: center;
		opacity: 0;
		transition: opacity 0.4s ease;
	}
	.omni-net-takeover[hidden] { display: none; }
	.omni-net-takeover.on { opacity: 1; }
	.omni-net-takeover-card { width: min(34em, 100%); display: grid; justify-items: center; gap: 0.75em; }
	.omni-net-setup {
		width: 100%;
		height: min(30em, 58vh);
		margin-top: 0.75em;
		border: 0;
		background: transparent;
		color-scheme: dark;
	}
	.omni-net-takeover svg { width: 4.5em; height: 4.5em; opacity: 0.9; }
	.omni-net-takeover h1 { margin: 0.25em 0 0; font-size: 2em; font-weight: 600; letter-spacing: -0.01em; }
	.omni-net-takeover p { margin: 0; color: rgba(255, 255, 255, 0.75); }
	/* A factory reset (network-status.js): the page under it is gone, so
	   nothing shows through */
	.omni-net-takeover.omni-reset { background: #000; }
	@media (prefers-reduced-motion: reduce) {
		.omni-net-takeover { transition: none; }
	}
`;

// --- Notifications (notifications.js) ------------------------------------

// How big a table's text is, as a share of Core's font size (Settings >
// Font size). Tables are the one dense thing a notification can hold, so
// they're set smaller than everything around them to fit.
const TABLE_TEXT_SCALE = 0.5;

// Emoji fonts, always at the end of every font list the overlay uses.
// Not a setting: a message with an emoji in it should show the emoji,
// whatever font the install has picked. A browser looks for each
// character in the fonts in order, so letters still come from the
// chosen font, and only what that font doesn't have -- the emoji --
// falls through to these. One for each system's own: Apple, Windows,
// Linux and Android, then two that are often added by hand.
const EMOJI_FONTS =
	'"Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", ' +
	'"Noto Color Emoji", "Android Emoji", "Twemoji Mozilla", "EmojiOne Color"';

const CODE_FONTS = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

// The frosted glass, per mode. These belong to the overlay alone, not
// to the Default UI's palette: OmniCore's own pages sit on a plain
// background, but a notification sits on whatever a theme drew -- a
// photo, a bright tile -- so it needs its own tint to stay readable.
//
//   tint    the colour laid over the blur. Dark mode darkens what's
//           behind a little; light mode greys it a little.
//   edge    the thin border round every box
//   screen  laid over the whole screen behind the boxes, which is
//           blurred too, so the boxes stand out from it
// ---------------------------------------------------------------------
// Masonry (since 2.0.0)
//
// Boxes of different heights in columns, each going into whichever column
// is shortest at the time, left to right, so the gaps close up and the
// order still reads roughly along the rows. The Marketplace's listings
// are laid out this way.
//
//   <div class="masonry" data-masonry="54:3,34:2"> ...boxes... </div>
//
// data-masonry says how many columns from what width (in em of the box
// itself): here three from 54em, two from 34em, and below that the boxes
// one under another as rows (.is-rows). Without the script the boxes are
// a plain grid.
//
//   var m = OmniMasonry.mount(element)  -> { layout }
//   m.layout()   lay them out again (after hiding or showing some)
//
// It lays out again by itself when the box changes width.

const MASONRY_CSS = `
	.masonry {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(17em, 100%), 1fr));
		gap: 1em;
		align-items: start;
	}
	.masonry.is-columns { display: flex; align-items: flex-start; }
	.masonry-column { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 1em; }
	.masonry.is-rows { display: flex; flex-direction: column; align-items: stretch; }
`;

const MASONRY_SCRIPT = `
(function () {
	if (window.OmniMasonry) return;

	function steps(element) {
		return (element.getAttribute("data-masonry") || "54:3,34:2").split(",").map(function (pair) {
			var parts = pair.split(":");
			return { from: Number(parts[0]), columns: Number(parts[1]) };
		}).sort(function (a, b) { return b.from - a.from; });
	}

	function mount(element) {
		// The boxes in their first order, which every layout starts from
		var boxes = Array.prototype.slice.call(element.children).filter(function (child) {
			return !child.classList.contains("masonry-column");
		});
		var columns = -1;

		function count() {
			var em = parseFloat(getComputedStyle(element).fontSize) || 16;
			var width = element.clientWidth / em;
			var list = steps(element);
			for (var i = 0; i < list.length; i++) if (width >= list[i].from) return list[i].columns;
			return 1;
		}

		function layout() {
			columns = count();
			// Back in order, straight in the box, before placing them again
			Array.prototype.slice.call(element.querySelectorAll(":scope > .masonry-column")).forEach(function (column) { column.remove(); });
			boxes.forEach(function (box) { element.appendChild(box); });
			element.classList.toggle("is-rows", columns === 1);
			element.classList.toggle("is-columns", columns > 1);
			if (columns === 1) return;

			var made = [];
			for (var i = 0; i < columns; i++) {
				var column = document.createElement("div");
				column.className = "masonry-column";
				element.appendChild(column);
				made.push(column);
			}
			boxes.forEach(function (box) {
				if (box.hidden) { made[0].appendChild(box); return; }
				var shortest = made[0];
				for (var j = 1; j < made.length; j++) {
					if (made[j].offsetHeight < shortest.offsetHeight) shortest = made[j];
				}
				shortest.appendChild(box);
			});
		}

		layout();
		if (window.ResizeObserver) {
			new ResizeObserver(function () { if (count() !== columns) layout(); }).observe(element);
		} else {
			window.addEventListener("resize", function () { if (count() !== columns) layout(); });
		}
		// The words in the boxes may still be loading their font
		if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
		return { layout: layout };
	}

	window.OmniMasonry = { mount: mount };
})();
`;

// ---------------------------------------------------------------------
// The timer (since 2.0.0)
//
// What counts down in the bottom-left corner of the screen: the welcome
// face's auto-advance to its only dashboard, and a notification's time
// left. One element for both, given only how long it runs and how much
// is left. Bottom-left is kept for it: the Back button never goes there.
//
// Two looks, picked per appearance profile (timerStyle):
//
//   moon      the default. A real moon, waning from full to new: full
//             when the time starts, half at halfway, a thin crescent at
//             the end. Its surface is NASA's (core/ui-assets/moon-*,
//             baked once from the CGI Moon Kit's maps, see
//             core/ui-assets/SOURCES.md) and it's lit live: the Sun swings
//             round it, so craters along the edge of the light cast real
//             shadows, the night side keeps a faint earthshine and, on a
//             dark background, the moon has a soft glow.
//   kitchen   a plastic kitchen timer, floating as if stuck to a fridge:
//             the dial (0 to 300 seconds, a long mark every 30) turns back
//             to 0 under a red pointer, with a red band for the time left.
//             Its dial only goes to 300 seconds, so anything longer is
//             timed by the moon, whatever the profile says.
//
// LIGHT OR DARK
//
// Each look has a version for a dark background and one for a light one
// (the moon's glow and earthshine only show on dark; the kitchen timer's
// shadow is softer on dark). Which one is decided by what's really behind
// the timer:
//
//   data-surface="light"|"dark"     told outright
//   --omni-timer-surface            or by the page around it (a
//                                   notification's layer says light or
//                                   dark, as the face's setting does)
//   otherwise                       the timer looks at the background
//                                   under its own corner: the picture or
//                                   the video (at the brightness picked),
//                                   the colour, or the page's own colour.
//                                   A video is looked at again every few
//                                   seconds; it only switches when the
//                                   corner is clearly the other way, so
//                                   it never flickers.
//
// IN A PAGE
//
//   timerHtml({ label, corner })  the element: a .omni-timer box (with
//                                 .in-corner, fixed in the bottom-left
//                                 corner)
//   TIMER_SCRIPT                  the script behind it, which draws it:
//
//   var t = OmniTimer.mount(element, { total: 30 })   -> { set, stop }
//   t.set(left)    seconds left; it moves smoothly between calls a second
//                  apart (a whole second's movement at most, so a late
//                  call never makes it jump back)
//   t.stop()       stops drawing (removing the element stops it too)
//
// Which look: --omni-timer-style, "moon" or "kitchen", set from the
// profile by uiStyles() and notificationStyles().

// The element itself. The script fills it in.
function timerHtml(options) {
	const label = options && options.label ? String(options.label) : "Time left";
	const corner = options && options.corner ? " in-corner" : "";
	const id = options && options.id ? ` id="${String(options.id).replace(/[^\w-]/g, "")}"` : "";
	const safe = label.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
	return `<div class="omni-timer${corner}"${id} role="timer" aria-label="${safe}" title="${safe}"></div>`;
}

// Which look a profile's timer has, as the CSS variable the script reads
function timerStyleVariable(settings) {
	return `--omni-timer-style: ${settings && settings.timerStyle === "kitchen" ? "kitchen" : "moon"};`;
}

const TIMER_CSS = `
	/* The timer: a round thing, 3.2em across, drawn by TIMER_SCRIPT */
	.omni-timer {
		position: relative;
		width: 3.2em;
		height: 3.2em;
		flex: none;
		pointer-events: none;
	}
	/* The moon is drawn on a canvas larger than the timer, for its glow */
	.omni-timer > canvas.omni-timer-art {
		position: absolute;
		inset: -25%;
		width: 150%;
		height: 150%;
		display: block;
	}
	.omni-timer > svg.omni-timer-art {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		overflow: visible;
	}
	/* The kitchen timer floats: a shadow down and to the right, as if it
	   were stuck on a fridge door. Softer and darker on a dark background,
	   where a light shadow wouldn't show. */
	.omni-timer.omni-timer-kitchen.on-dark > svg.omni-timer-art {
		filter: drop-shadow(0 0.08em 0.12em rgba(0, 0, 0, 0.7));
	}
	.omni-timer.omni-timer-kitchen.on-light > svg.omni-timer-art {
		filter: drop-shadow(0.03em 0.09em 0.12em rgba(0, 0, 0, 0.28)) drop-shadow(0 0.01em 0.02em rgba(0, 0, 0, 0.25));
	}
	/* Its printed numbers, set here rather than on the drawing so nothing
	   a theme or a notification sets on text can reach them */
	.omni-timer .omni-kitchen-number {
		font-family: "Helvetica Neue", Arial, "DejaVu Sans", sans-serif;
		font-size: 10.5px;
		font-weight: 700;
		font-style: normal;
		letter-spacing: -0.3px;
	}
	.omni-timer .omni-kitchen-grain { mix-blend-mode: multiply; }

	/* In the bottom-left corner, which the Back button never offers */
	.omni-timer.in-corner {
		position: fixed;
		bottom: 1.5em;
		left: 1.5em;
		z-index: 50;
	}
`;

const TIMER_SCRIPT = `
(function () {
	if (window.OmniTimer) return;

	var ASSETS = "/omni-ui/";
	var KITCHEN_MOST = 300;   // seconds the kitchen timer's dial goes to
	var DEG_PER_SECOND = 360 / KITCHEN_MOST;
	var SUN = 0.0093;         // the Sun is about half a degree wide, so shadow edges are that soft

	// ---- The moon's surface, decoded once per size ------------------

	var pictures = null;
	function picture(name) {
		return new Promise(function (ok, fail) {
			var image = new Image();
			image.onload = function () { ok(image); };
			image.onerror = fail;
			image.src = ASSETS + name;
		});
	}
	function moonPictures() {
		if (!pictures) {
			pictures = Promise.all([picture("moon-albedo.jpg"), picture("moon-normal.png"), picture("moon-horizon.png")]);
		}
		return pictures;
	}
	// The three pictures at size S x S, smoothly scaled
	function pixelsAt(image, S) {
		var canvas = document.createElement("canvas");
		canvas.width = canvas.height = S;
		var context = canvas.getContext("2d");
		context.imageSmoothingEnabled = true;
		context.imageSmoothingQuality = "high";
		context.drawImage(image, 0, 0, S, S);
		return context.getImageData(0, 0, S, S).data;
	}

	var surfaces = {};
	function moonSurface(S) {
		if (surfaces[S]) return surfaces[S];
		surfaces[S] = moonPictures().then(function (images) {
			var alb = pixelsAt(images[0], S), nrm = pixelsAt(images[1], S), hzp = pixelsAt(images[2], S);
			var n = S * S;
			var NX = new Float32Array(n), NY = new Float32Array(n), NZ = new Float32Array(n);
			var SX = new Float32Array(n), SY = new Float32Array(n), SZ = new Float32Array(n);
			var COV = new Float32Array(n), HZ = new Float32Array(n), ALB = new Float32Array(n * 3);
			for (var i = 0; i < n; i++) {
				// where this pixel is on the smooth sphere
				var x = (i % S + 0.5) / S * 2 - 1, y = -(((i / S) | 0) + 0.5) / S * 2 + 1;
				var z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
				SX[i] = x; SY[i] = y; SZ[i] = z;
				// which way the ground faces, eased into the sphere right at the
				// rim (where a slope could otherwise face away from us)
				var w = Math.min(1, z / 0.22);
				var nx = (nrm[i * 4] / 127.5 - 1) * w + x * (1 - w);
				var ny = (nrm[i * 4 + 1] / 127.5 - 1) * w + y * (1 - w);
				var nz = (nrm[i * 4 + 2] / 127.5 - 1) * w + z * (1 - w);
				var l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
				nx /= l; ny /= l; nz /= l;
				// no slope steeper than about 35 degrees, like the real ground
				var most = 0.82, dot = nx * x + ny * y + nz * z;
				if (dot < most) {
					var tx = nx - x * dot, ty = ny - y * dot, tz = nz - z * dot;
					var k = Math.sqrt(1 - most * most) / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1);
					nx = x * most + tx * k; ny = y * most + ty * k; nz = z * most + tz * k;
				}
				// and anything we can see faces us at least a little
				var want = 0.6 * z;
				if (nz < want) {
					var t = Math.min(1, (want - nz) / Math.max(1e-6, z - nz));
					nx = nx * (1 - t) + x * t; ny = ny * (1 - t) + y * t; nz = nz * (1 - t) + z * t;
					l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
					nx /= l; ny /= l; nz /= l;
				}
				NX[i] = nx; NY[i] = ny; NZ[i] = Math.max(nz, 0.02);
				COV[i] = nrm[i * 4 + 3] / 255;
				HZ[i] = hzp[i * 4] / 255 * 20 * Math.PI / 180;
				ALB[i * 3] = alb[i * 4] / 255; ALB[i * 3 + 1] = alb[i * 4 + 1] / 255; ALB[i * 3 + 2] = alb[i * 4 + 2] / 255;
			}
			return { S: S, NX: NX, NY: NY, NZ: NZ, SX: SX, SY: SY, SZ: SZ, COV: COV, HZ: HZ, ALB: ALB };
		});
		return surfaces[S];
	}

	// The moon lit for f of the time left (1 full, 0 new), into a canvas.
	// Waning: the Sun swings round to the west (left) and the lit part
	// shrinks toward the left edge. Returns how much of it is lit.
	function lightMoon(m, f, dark, target) {
		var S = m.S, n = S * S;
		var image = target.context.createImageData(S, S), o = image.data;
		var ph = Math.acos(2 * f - 1);   // the lit share of the disc follows the time left
		var Lx = -Math.sin(ph), Ly = 0.03, Lz = Math.cos(ph);
		// with the Sun behind us (near full) every shadow hides behind what casts it
		var seen = Math.min(1, ph / 0.7);
		var lit = 0, all = 0;
		function g(v) { return 255 * Math.pow(Math.min(1, v), 1 / 1.1); }
		for (var i = 0; i < n; i++) {
			var p = i * 4, cov = m.COV[i];
			if (cov === 0) { o[p + 3] = 0; continue; }
			// how high the Sun stands over this spot, and whether the ground
			// to the west hides it
			var m0 = m.SX[i] * Lx + m.SY[i] * Ly + m.SZ[i] * Lz;
			var sunUp = Math.asin(Math.max(-1, Math.min(1, m0)));
			var ex = m.SZ[i], ez = -m.SX[i], el = Math.sqrt(ex * ex + ez * ez) || 1;
			var west = Math.max(0, -(Lx * ex + Lz * ez) / el / Math.sqrt(Math.max(1e-6, 1 - m0 * m0)));
			var blocked = 1 - Math.max(0, Math.min(1, (sunUp - m.HZ[i]) / SUN + 0.5));
			var shade = 1 - blocked * Math.min(1, west * 1.2) * seen;
			// Lommel-Seeliger: how moon dust reflects light (why a full moon looks flat)
			var mu0 = m.NX[i] * Lx + m.NY[i] * Ly + m.NZ[i] * Lz;
			var mu = Math.max(m.NZ[i], 0.03);
			var day = Math.max(0, Math.min(1, (sunUp + 0.02) / 0.07));
			var reach = Math.max(0, Math.min(1, (sunUp + 0.035) / 0.03));
			var I = mu0 > 0 ? 2 * mu0 / (mu0 + mu) * shade * reach : 0;
			var ar = m.ALB[i * 3], ag = m.ALB[i * 3 + 1], ab = m.ALB[i * 3 + 2];
			var vis = Math.min(1, Math.max(day, I * 1.5));
			if (dark) {
				// earthshine lights the night side faintly, a little blue
				var es = 0.26 * (1 - day);
				o[p] = g(ar * I + ar * es * 0.82); o[p + 1] = g(ag * I + ag * es * 0.95); o[p + 2] = g(ab * I + ab * es * 1.3);
				o[p + 3] = 255 * cov * (0.36 + 0.64 * vis);
			} else {
				// on a bright background, like the moon by day: the night side all but vanishes
				o[p] = g(ar * I); o[p + 1] = g(ag * I); o[p + 2] = g(ab * I);
				o[p + 3] = 255 * cov * (0.045 + 0.955 * vis);
			}
			all += cov; lit += cov * day;
		}
		target.context.putImageData(image, 0, 0);
		return all ? lit / all : 0;
	}

	// ---- The kitchen timer's drawing ---------------------------------

	var made = 0;
	function kitchenSvg() {
		var k = ++made;
		function id(name) { return "omni-kt-" + name + "-" + k; }
		function url(name) { return "url(#" + id(name) + ")"; }
		function bevel(name, blur, scale, spec, exp) {
			return '<filter id="' + id(name) + '" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">' +
				'<feGaussianBlur in="SourceAlpha" stdDeviation="' + blur + '" result="b"/>' +
				'<feDiffuseLighting in="b" surfaceScale="' + scale + '" diffuseConstant="1.05" lighting-color="#fff" result="d"><feDistantLight azimuth="225" elevation="57"/></feDiffuseLighting>' +
				'<feSpecularLighting in="b" surfaceScale="' + scale + '" specularConstant="' + spec + '" specularExponent="' + exp + '" lighting-color="#fff" result="sp"><feDistantLight azimuth="225" elevation="41"/></feSpecularLighting>' +
				'<feComposite in="sp" in2="SourceAlpha" operator="in" result="spIn"/>' +
				'<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.12" result="lit"/>' +
				'<feComposite in="lit" in2="spIn" operator="arithmetic" k2="1" k3="1" result="out"/>' +
				'<feComposite in="out" in2="SourceAlpha" operator="in"/></filter>';
		}
		function shadow(name, dx, dy, blur, alpha) {
			return '<filter id="' + id(name) + '" x="-20%" y="-20%" width="150%" height="150%">' +
				'<feDropShadow dx="' + dx + '" dy="' + dy + '" stdDeviation="' + blur + '" flood-color="#000" flood-opacity="' + alpha + '"/></filter>';
		}
		var s = '<svg class="omni-timer-art" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><defs>' +
			// moulded plastic, lit from the top left; a taller bevel for the grip
			bevel("bevel", 2.2, 3, 0.55, 22) + bevel("bevelHi", 3.2, 5, 0.7, 26) +
			// shadows fall down and to the right, away from the light
			shadow("shadowSm", 1.6, 2.4, 1.6, 0.35) + shadow("shadowLg", 2.5, 4, 3.2, 0.38) + shadow("shadowBody", 2, 3.5, 3, 0.55) +
			// a faint grain, so the plastic isn't perfectly smooth
			'<filter id="' + id("grain") + '"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="7"/>' +
			'<feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .4  0 0 0 .9 0"/></filter>' +
			'<radialGradient id="' + id("base") + '" cx="42%" cy="38%" r="65%"><stop offset="0" stop-color="#fbf8ef"/><stop offset=".7" stop-color="#ebe5d4"/><stop offset="1" stop-color="#d6ceb8"/></radialGradient>' +
			// the number ring slopes down to the outside, so it darkens outward
			'<radialGradient id="' + id("skirt") + '" cx="50%" cy="50%" r="50%"><stop offset=".58" stop-color="#fdfbf5"/><stop offset=".85" stop-color="#f1ecde"/><stop offset="1" stop-color="#dcd4bf"/></radialGradient>' +
			'<radialGradient id="' + id("cap") + '" cx="40%" cy="36%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#f4f0e5"/><stop offset="1" stop-color="#d9d1bc"/></radialGradient>' +
			'<linearGradient id="' + id("bar") + '" x1="0" x2="1"><stop offset="0" stop-color="#fffefb"/><stop offset=".5" stop-color="#f3efe3"/><stop offset="1" stop-color="#e2dac6"/></linearGradient>' +
			'<radialGradient id="' + id("gloss") + '" cx="34%" cy="28%" r="40%"><stop offset="0" stop-color="rgba(255,255,255,.55)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></radialGradient>' +
			'<clipPath id="' + id("disc") + '"><circle cx="100" cy="100" r="96"/></clipPath></defs>';

		// the base ring, which doesn't turn
		s += '<g filter="' + url("shadowBody") + '"><g filter="' + url("bevel") + '"><circle cx="100" cy="100" r="96" fill="' + url("base") + '"/></g></g>' +
			'<circle cx="100" cy="100" r="86.5" fill="none" stroke="rgba(60,50,35,.45)" stroke-width="1.4"/>';

		// the turning number ring. The light filters wrap the turning, so the
		// light stays where it is while the dial turns under it.
		s += '<g filter="' + url("bevel") + '"><g class="omni-kitchen-turn"><circle cx="100" cy="100" r="86" fill="' + url("skirt") + '"/>';
		// a mark every 5 seconds, a long one every 30
		for (var i = 0; i < KITCHEN_MOST / 5; i++) {
			var major = i % 6 === 0;
			s += '<line x1="100" y1="' + (major ? 16 : 17) + '" x2="100" y2="' + (major ? 26 : 22) + '" stroke="#1d1b19" stroke-width="' + (major ? 1.9 : 0.9) +
				'" stroke-linecap="round" transform="rotate(' + (i * 5 * DEG_PER_SECOND) + ' 100 100)"/>';
		}
		s += '</g></g>';

		// what's printed on it, kept crisp: the red band and the numbers
		s += '<g class="omni-kitchen-turn"><path class="omni-kitchen-band" fill="none" stroke="#c9302a" stroke-width="5" opacity=".9"/>';
		for (var sec = 0; sec < KITCHEN_MOST; sec += 30) {
			s += '<text class="omni-kitchen-number" x="100" y="39" text-anchor="middle" fill="' + (sec === 0 ? "#c9302a" : "#1d1b19") +
				'" transform="rotate(' + (sec * DEG_PER_SECOND) + ' 100 100)">' + sec + "</text>";
		}
		s += "</g>";

		// the domed cap, its fine knurling, and the raised grip with its red dot
		s += '<g filter="' + url("shadowLg") + '"><g filter="' + url("bevel") + '"><g class="omni-kitchen-turn"><circle cx="100" cy="100" r="50" fill="' + url("cap") + '"/></g></g></g>';
		s += '<g class="omni-kitchen-turn" opacity=".35">';
		for (var j = 0; j < 90; j++) {
			s += '<line x1="100" y1="51.5" x2="100" y2="55" stroke="#6b604d" stroke-width=".55" transform="rotate(' + j * 4 + ' 100 100)"/>';
		}
		s += "</g>";
		s += '<g filter="' + url("shadowSm") + '"><g filter="' + url("bevelHi") + '"><g class="omni-kitchen-turn"><rect x="88" y="52" width="24" height="96" rx="12" fill="' + url("bar") + '"/></g></g></g>';
		s += '<g class="omni-kitchen-turn"><circle cx="100" cy="60" r="2.2" fill="#c9302a"/></g>';

		// the red pointer, fixed at the top
		s += '<g filter="' + url("shadowSm") + '"><g filter="' + url("bevel") + '"><path d="M100 14.5 L93 3.8 Q100 2.2 107 3.8 Z" fill="#d23a30"/></g></g>';

		// grain and a soft gloss over the plastic
		s += '<rect class="omni-kitchen-grain" width="200" height="200" filter="' + url("grain") + '" opacity=".07" clip-path="' + url("disc") + '"/>' +
			'<circle cx="100" cy="100" r="96" fill="' + url("gloss") + '"/></svg>';
		return s;
	}

	function turnKitchen(host, left) {
		var angle = -left * DEG_PER_SECOND;
		var turning = host.querySelectorAll(".omni-kitchen-turn");
		for (var i = 0; i < turning.length; i++) turning[i].setAttribute("transform", "rotate(" + angle + " 100 100)");
		// the red band: from 0 round to the time left, turning with the dial
		var r = 79, deg = left * DEG_PER_SECOND;
		function at(d) { var a = (d - 90) * Math.PI / 180; return (100 + r * Math.cos(a)) + " " + (100 + r * Math.sin(a)); }
		host.querySelector(".omni-kitchen-band").setAttribute("d",
			left > 0.05 ? "M" + at(0) + " A" + r + " " + r + " 0 " + (deg > 180 ? 1 : 0) + " 1 " + at(Math.min(deg, 359.9)) : "");
	}

	// ---- Light or dark: what's behind the timer ----------------------

	function luminance(r, g, b) {
		function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
		return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
	}
	function parseColour(text) {
		var m = /rgba?\\(([^)]+)\\)/.exec(text || "");
		if (!m) return null;
		var parts = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
		if (parts.length >= 4 && parts[3] === 0) return null;
		return parts;
	}
	function rootNumber(name, fallback) {
		var value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
		return isFinite(value) ? value : fallback;
	}

	// How bright the background is under the timer, 0-1, or null if it
	// can't be told
	function brightnessUnder(host) {
		var box = host.getBoundingClientRect();
		var layer = document.querySelector(".omni-backdrop");
		var media = layer && (layer.querySelector("video") || layer.querySelector("img"));
		if (media && getComputedStyle(media).opacity !== "0") {
			var width = media.videoWidth || media.naturalWidth, height = media.videoHeight || media.naturalHeight;
			if (width && height) {
				try {
					// where the timer is on the picture, which covers its box (object-fit: cover)
					var shown = media.getBoundingClientRect();
					var scale = Math.max(shown.width / width, shown.height / height);
					var ox = (shown.width - width * scale) / 2, oy = (shown.height - height * scale) / 2;
					var sx = (box.left - shown.left - ox) / scale, sy = (box.top - shown.top - oy) / scale;
					var canvas = document.createElement("canvas");
					canvas.width = canvas.height = 8;
					var context = canvas.getContext("2d");
					context.drawImage(media, sx, sy, box.width / scale, box.height / scale, 0, 0, 8, 8);
					var data = context.getImageData(0, 0, 8, 8).data, sum = 0;
					for (var i = 0; i < data.length; i += 4) sum += luminance(data[i], data[i + 1], data[i + 2]);
					// at the brightness picked for it
					return Math.min(1, sum / 64 * Math.pow(rootNumber("--backdrop-brightness", 1), 2.2));
				} catch (error) {}
			}
		}
		var colour = layer && layer.querySelector(".omni-colour");
		if (colour) {
			var c = parseColour(getComputedStyle(colour).backgroundColor);
			if (c) {
				var l = luminance(c[0], c[1], c[2]) * Math.pow(rootNumber("--colour-brightness", 1), 2.2);
				var lift = rootNumber("--colour-lift", 0);
				return l + (1 - l) * lift;
			}
		}
		// the page's own colour
		var own = parseColour(getComputedStyle(document.body).backgroundColor) || parseColour(getComputedStyle(document.documentElement).backgroundColor);
		return own ? luminance(own[0], own[1], own[2]) : null;
	}

	// "light" or "dark", given what it was (so it only switches when the
	// corner is clearly the other way)
	function surfaceOf(host, was) {
		var told = host.getAttribute("data-surface");
		if (told === "light" || told === "dark") return told;
		var given = getComputedStyle(host).getPropertyValue("--omni-timer-surface").trim();
		if (given === "light" || given === "dark") return given;
		var l = brightnessUnder(host);
		if (l === null) return was || "dark";
		if (was === "light") return l < 0.14 ? "dark" : "light";
		if (was === "dark") return l > 0.26 ? "light" : "dark";
		return l > 0.2 ? "light" : "dark";
	}

	// ---- One timer ---------------------------------------------------

	function mount(host, options) {
		var total = Math.max(1, Number(options && options.total) || 30);
		var wanted = getComputedStyle(host).getPropertyValue("--omni-timer-style").trim();
		var look = wanted === "kitchen" && total <= KITCHEN_MOST ? "kitchen" : "moon";
		host.classList.remove("omni-timer-moon", "omni-timer-kitchen", "on-light", "on-dark");
		host.classList.add("omni-timer-" + look);
		host.innerHTML = "";

		var stopped = false, frame = null;
		var target = total, setAt = performance.now(), shown = null;
		var surface = surfaceOf(host, null);
		host.classList.add("on-" + surface);

		// the moon's canvases: one it's lit into, one it's shown on
		var moon = null, litAt = null, litShare = 1, lightCanvas = null, shownCanvas = null;
		if (look === "kitchen") {
			host.innerHTML = kitchenSvg();
		} else {
			shownCanvas = document.createElement("canvas");
			shownCanvas.className = "omni-timer-art";
			host.appendChild(shownCanvas);
			var px = (host.getBoundingClientRect().width || 51) * (window.devicePixelRatio || 1);
			var S = px <= 96 ? 128 : px <= 200 ? 256 : 512;
			moonSurface(S).then(function (m) {
				moon = m;
				lightCanvas = document.createElement("canvas");
				lightCanvas.width = lightCanvas.height = S;
				lightCanvas.context = lightCanvas.getContext("2d");
				litAt = null;
				draw();
			}).catch(function () {});
		}

		function paintMoon() {
			var dpr = window.devicePixelRatio || 1;
			var side = Math.round(shownCanvas.getBoundingClientRect().width * dpr) || 1;
			if (shownCanvas.width !== side) shownCanvas.width = shownCanvas.height = side;
			var context = shownCanvas.getContext("2d");
			var size = side / 1.5, at = side / 6;
			context.clearRect(0, 0, side, side);
			context.imageSmoothingQuality = "high";
			if (surface === "dark") {
				// a soft glow, as bright as the lit part is big
				context.save();
				context.globalAlpha = 0.38 * litShare;
				context.filter = "blur(" + size * 0.07 + "px)";
				context.drawImage(lightCanvas, at, at, size, size);
				context.restore();
			}
			context.drawImage(lightCanvas, at, at, size, size);
		}

		function draw() {
			if (shown === null) return;
			if (look === "kitchen") {
				turnKitchen(host, shown);
			} else if (moon) {
				// the phase moves slowly: lit again every quarter of a second of it
				if (litAt === null || Math.abs(litAt - shown) >= 0.25 || (shown === 0 && litAt !== 0)) {
					litAt = shown;
					litShare = lightMoon(moon, shown / total, surface === "dark", lightCanvas);
					paintMoon();
				}
			}
		}

		function tick(now) {
			frame = null;
			if (stopped) return;
			if (!host.isConnected) { stopped = true; return; }
			// smooth between calls, a whole second's movement at most
			var left = Math.max(0, Math.max(target - 1, target - (now - setAt) / 1000));
			if (left !== shown) { shown = left; draw(); }
			if (left > 0 && left > target - 1 && !document.hidden) frame = requestAnimationFrame(tick);
		}
		function go() {
			if (!stopped && frame === null) frame = requestAnimationFrame(tick);
		}

		function recheck() {
			if (stopped) return;
			var now = surfaceOf(host, surface);
			if (now !== surface) {
				host.classList.remove("on-" + surface);
				surface = now;
				host.classList.add("on-" + surface);
				litAt = null;
				draw();
			}
		}
		// a video changes under it, so it's looked at again now and then
		var video = document.querySelector(".omni-backdrop video");
		var watching = video ? setInterval(recheck, 3000) : null;
		window.addEventListener("resize", recheck);
		document.addEventListener("visibilitychange", go);

		var api = {
			set: function (left) {
				target = Math.max(0, Math.min(total, Number(left) || 0));
				setAt = performance.now();
				go();
			},
			stop: function () {
				stopped = true;
				if (frame !== null) cancelAnimationFrame(frame);
				if (watching) clearInterval(watching);
				window.removeEventListener("resize", recheck);
				document.removeEventListener("visibilitychange", go);
			}
		};
		api.set(total);
		return api;
	}

	window.OmniTimer = { mount: mount, KITCHEN_MOST: KITCHEN_MOST };
})();
`;

const NOTE_GLASS = {
	dark: {
		tint: "rgba(0, 0, 0, 0.32)",
		edge: "rgba(255, 255, 255, 0.2)",
		screen: "rgba(0, 0, 0, 0.28)"
	},
	light: {
		tint: "rgba(170, 170, 175, 0.42)",
		edge: "rgba(255, 255, 255, 0.55)",
		screen: "rgba(255, 255, 255, 0.12)"
	}
};

// `mode` is the face's notificationMode: "light", or anything else for
// dark.
function notificationStyles(mode) {
	const settings = readSettings();
	const light = mode === "light";
	const palette = light ? PALETTES.light : PALETTES.dark;
	const glass = light ? NOTE_GLASS.light : NOTE_GLASS.dark;
	const size = Number(settings.uiFontSize) || 16;

	return `
	${fontFace(settings)}

	/* The layer over the whole screen: it blurs and slightly dims (or,
	   in light mode, lightens) whatever the theme drew. Sits above
	   everything a theme draws, which is the whole point of an overlay.
	   Everything inside reads its colours and font from here. */
	.omni-note-layer {
		--omni-note-fg: ${palette.fg};
		--omni-note-muted: ${palette.fgMuted};
		--omni-note-segment: ${glass.tint};
		--omni-note-edge: ${glass.edge};
		--omni-note-sheen: ${palette.glassSheen};
		--omni-note-radius: 0.75em;
		--omni-note-size: ${size}px;
		/* How wide a QR code is drawn: big enough to scan from a few
		   steps away, small enough that two stacked still fit on a
		   short screen */
		--omni-note-qr: min(22vh, 9.5em);
		/* The timer drawn on this layer: the profile's look, for a light
		   or a dark layer */
		${timerStyleVariable(settings)}
		--omni-timer-surface: ${light ? "light" : "dark"};

		position: fixed;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background: ${glass.screen};
		backdrop-filter: blur(6px);
		-webkit-backdrop-filter: blur(6px);
		z-index: 9000;
		opacity: 0;
		transition: opacity 260ms ease;
		pointer-events: none;

		color: var(--omni-note-fg);
		font-family: ${fontStack(settings)}, ${EMOJI_FONTS};
		font-size: var(--omni-note-size);
		font-weight: normal;
		line-height: normal;
		text-align: left;
	}

	/* A theme's own rules -- "every h2 is red", "every p is Comic Sans"
	   -- would otherwise reach inside the overlay and win over what it
	   inherits from the layer. This puts the layer's font and colour back
	   on everything inside. The overlay's own rules below come after
	   this, so they still win where they set something different. */
	.omni-note-layer * {
		font-family: inherit;
		font-size: inherit;
		font-weight: inherit;
		font-style: inherit;
		color: inherit;
		letter-spacing: normal;
		text-transform: none;
		text-shadow: none;
		background: none;
		border: 0;
		margin: 0;
		padding: 0;
		box-sizing: border-box;
	}

	/* The reset above takes bold and italic off too; these put them back */
	.omni-note-layer strong { font-weight: 700; }
	.omni-note-layer em { font-style: italic; }

	/* Hidden means hidden inside the overlay, whatever a theme's own
	   rules say: a theme's page has no Default UI to say it */
	.omni-note-layer [hidden] { display: none !important; }

	.omni-note-layer.is-open { opacity: 1; }

	/* The module's name on top, the message and its QR codes under it */
	.omni-note-bento {
		display: flex;
		flex-direction: column;
		gap: 0.8em;
		width: min(94vw, 52em);
		max-height: 94vh;
	}

	/* The message, and the column of QR boxes beside it. Stretched, so
	   the message box is as tall as the QR column and the two end level. */
	.omni-note-row {
		display: flex;
		align-items: stretch;
		gap: 0.8em;
		min-height: 0;
	}

	/* Every box: frosted glass. The blur is what makes it frosted --
	   whatever is behind shows through, softened -- and the tint keeps
	   text readable over a bright picture. No glow and no sheen: those
	   belong to buttons, and nothing here can be pressed. */
	.omni-note {
		border-radius: var(--omni-note-radius);
		border: 1px solid var(--omni-note-edge);
		background: var(--omni-note-segment);
		backdrop-filter: blur(18px) saturate(1.3);
		-webkit-backdrop-filter: blur(18px) saturate(1.3);
		position: relative;
		overflow: hidden;

		/* Start small. The open class scales it to 1 with an overshoot,
		   which is what gives the bounce. */
		transform: scale(0.82);
		opacity: 0;
		transition:
			transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1),
			opacity 200ms ease;
	}

	.omni-note-layer.is-open .omni-note {
		transform: scale(1);
		opacity: 1;
	}

	/* Leaving is deliberately not the reverse of arriving. A bounce on
	   the way out reads as indecision -- it should simply go. */
	.omni-note-layer.is-closing .omni-note {
		transform: scale(0.9);
		opacity: 0;
		transition:
			transform 220ms ease-in,
			opacity 200ms ease-in;
	}

	/* The source box: the module's name (or the source it gave), drawn
	   the way a page's own heading is in the Default UI -- light weight,
	   1.75em -- so a notification reads like the top of a page. */
	.omni-note-source {
		display: flex;
		align-items: center;
		gap: 0.5em;
		padding: 1em 1.5em;
		font-size: 1.75em;
		font-weight: 300;
		line-height: 1.2;
	}

	/* Where a module's icon will go. Empty, and so not shown, until
	   modules can have one. */
	.omni-note-source-icon:empty { display: none; }

	/* The message: takes whatever width the QR column leaves */
	.omni-note-main {
		flex: 1 1 auto;
		min-width: 0;
		padding: 1.5em;
	}

	.omni-note-title {
		font-size: 1.25em;
		font-weight: 600;
		line-height: 1.25;
		color: var(--omni-note-fg);
	}

	/* The description, rendered from Markdown. Capped in height: a wall
	   of text was never going to be read in passing, and it mustn't push
	   the title off the screen. */
	.omni-note-description {
		margin: 0.6em 0 0;
		color: var(--omni-note-muted);
		line-height: 1.45;
		max-height: 45vh;
		overflow: hidden;
	}

	/* No title above it: the description is the whole message, so it
	   takes the full colour rather than the quieter one, and the gap a
	   title would have needed goes */
	.omni-note-description.is-alone {
		margin-top: 0;
		color: var(--omni-note-fg);
	}

	.omni-note-description p { margin: 0 0 0.5em; }
	.omni-note-description > :last-child { margin-bottom: 0; }

	/* Lists, indented as they are on any other page */
	.omni-note-description ul,
	.omni-note-description ol {
		margin: 0 0 0.5em;
		padding-left: 1.3em;
	}

	.omni-note-description code {
		font-family: ${CODE_FONTS}, ${EMOJI_FONTS};
		font-size: 0.9em;
		padding: 0.05em 0.35em;
		border-radius: 0.3em;
		background: rgba(127, 127, 127, 0.18);
	}

	.omni-note-description strong { color: var(--omni-note-fg); }

	.omni-md-subtitle {
		color: var(--omni-note-fg);
		font-weight: 600;
		font-size: 1.1em;
	}

	/* A table. Its text is a fixed share of Core's font size (see
	   TABLE_TEXT_SCALE), not of whatever surrounds it, so every table is
	   the same size wherever it sits. */
	.omni-note-description table {
		font-size: calc(var(--omni-note-size) * ${TABLE_TEXT_SCALE});
		border-collapse: collapse;
		margin: 0.4em 0 1em;
	}

	.omni-note-description th,
	.omni-note-description td {
		padding: 0.35em 0.8em;
		border-bottom: 1px solid var(--omni-note-edge);
		vertical-align: top;
		text-align: left;
	}

	.omni-note-description th {
		color: var(--omni-note-fg);
		font-weight: 600;
		border-bottom-width: 2px;
	}

	.omni-note-description tr:last-child td { border-bottom: none; }

	/* "...3 more rows not shown", under a table that was cut down */
	.omni-note-description .omni-md-table-more {
		margin-top: -0.6em;
		font-size: 0.75em;
		opacity: 0.8;
	}

	/* "3 earlier notifications skipped" -- small, under everything */
	.omni-note-skipped {
		margin: 0.9em 0 0;
		font-size: 0.8em;
		color: var(--omni-note-muted);
		opacity: 0.8;
	}

	/* The QR column: one box per link, stacked. Not there at all when
	   the notification has no link, and the message takes the row. */
	.omni-note-links {
		display: none;
		flex-direction: column;
		gap: 0.8em;
	}

	.omni-note-layer.has-link .omni-note-links { display: flex; }

	/* One link: its code, and its address under it. Exactly as wide as
	   the code plus the box's padding, so a long address can't widen it.
	   Never shorter than what's in it; when the message is the taller
	   side, the boxes share the spare height. */
	.omni-note-link {
		flex: 1 0 auto;
		/* the code, the padding either side, and the 1px border */
		width: calc(var(--omni-note-qr) + 2em + 2px);
		padding: 1em;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		text-align: center;
	}

	.omni-note-qr svg {
		display: block;
		width: var(--omni-note-qr);
		height: auto;
		border-radius: 0.4em;
	}

	/* The address. One line, always: one too long to fit ends in "..."
	   rather than wrapping. It's plain text, not a link -- nothing on a
	   face's screen can be clicked -- there for anyone who'd rather type
	   it than scan it. */
	.omni-note-link-url {
		margin: 0.6em 0 0;
		width: 100%;
		font-size: 0.7em;
		color: var(--omni-note-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	/* A screen taller than it is wide: the QR boxes go under the
	   message, side by side, rather than squeezing it into a sliver */
	@media (max-aspect-ratio: 1/1) {
		.omni-note-row { flex-direction: column; }

		.omni-note-links {
			flex-direction: row;
			justify-content: center;
		}

		.omni-note-link { flex: 0 0 auto; }
	}

	/* The timer, bottom-left: the central timer (see "The timer"), the
	   same one the welcome face's auto-advance uses, because "time is
	   running out on this thing on screen" already has a look in OmniCore
	   and should not grow a second one. It sits on this layer, which is
	   dimmed or lightened as the face's Notifications setting says, so
	   that's what it's drawn for (--omni-timer-surface, on the layer).
	   Bottom-left is reserved for exactly this; the floating back button
	   only ever offers bottom-right and top-left so the two can't
	   collide. */
	.omni-note-layer > .omni-timer {
		position: fixed;
		bottom: 1.5em;
		left: 1.5em;
		z-index: 9001;
		opacity: 0;
		transform: scale(0.82);
		transition:
			transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1),
			opacity 200ms ease;
	}

	.omni-note-layer.is-open > .omni-timer {
		opacity: 1;
		transform: scale(1);
	}

	.omni-note-layer.is-closing > .omni-timer {
		opacity: 0;
		transform: scale(0.9);
		transition:
			transform 220ms ease-in,
			opacity 200ms ease-in;
	}

	/* Someone who has asked their system for less motion gets the same
	   notification without the movement. It still arrives, holds and
	   leaves -- only the scaling stops. */
	@media (prefers-reduced-motion: reduce) {
		.omni-note,
		.omni-note-layer > .omni-timer,
		.omni-note-layer.is-closing .omni-note,
		.omni-note-layer.is-closing > .omni-timer {
			transition: opacity 200ms ease;
			transform: none;
		}
	}
${TIMER_CSS}`;
}


// ---------------------------------------------------------------------
// The globe (unreleased, after 2.0.2)
//
// The Location page's window onto a glass globe: a framed opening with
// its own deep space inside (faint stars, the frame, a glare across the
// pane), and in it a big glass Earth, cut off by the window's sides and
// bottom, its edge curving across the top. The place sits a little below
// the middle of the window (58% of the way down), the country it's in lit
// yellow (a light tint, so a big country doesn't cover the picture behind,
// and a glowing gold outline), and the place itself pinged: a small bright
// dot sending out rings. The globe sways a little, all the time. Its name
// and country are at the bottom of the window, a quarter bigger, and move
// to the top while the window is squeezed (coordinates being typed in
// under it).
//
// The map is Natural Earth's countries (/omni-ui/world-110m.json) and the
// drawing d3-geo's (/omni-ui/globe-lib.js): both from OmniCore itself, so
// nothing is fetched from anywhere else (see core/ui-assets/SOURCES.md).
//
// IN A PAGE
//
//   <script src="/omni-ui/globe-lib.js"></script>
//   <div class="globe-window">
//       <canvas class="globe-canvas" aria-hidden="true"></canvas>
//       <div class="globe-tag" aria-live="polite">
//           <div class="globe-city"></div><div class="globe-country"></div>
//       </div>
//   </div>
//   GLOBE_SCRIPT, then:
//
//   var globe = OmniGlobe.mount(windowElement)
//   globe.show({ name, latitude, longitude })   turn to a place, light its
//                                               country, ping it, name it
//   globe.show(null, "Location is off")         no place: just the words
//   globe.squeeze(true, px)                     the window is getting px
//   globe.squeeze(false)                        shorter / back to its size
//   globe.countryAt(latitude, longitude)        the country's name, or null
//   globe.ready                                 a promise: the map is in
//
// Over a picture background the window lets a fifth of it through
// (--globe-window-alpha); over a plain colour it's solid.
// ---------------------------------------------------------------------
const GLOBE_SCRIPT = `
(function () {
	if (window.OmniGlobe) return;

	var EASE_MS = 450;
	var TURN_MS = 1600;
	// Where the place sits, down the window, and how high the globe's edge
	// comes: a share of the window's height
	var PLACE_AT = 0.58;
	var EDGE_AT = 0.22;
	// The globe's size, against the window's longer side
	var SIZE = 0.62;

	function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

	function mount(element) {
		var lib = window.OmniGlobeLib;
		var canvas = element.querySelector(".globe-canvas");
		var tag = element.querySelector(".globe-tag");
		var city = element.querySelector(".globe-city");
		var country = element.querySelector(".globe-country");
		var ctx = canvas.getContext("2d");
		var ratio = window.devicePixelRatio || 1;
		var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		var W = 0, H = 0;
		var squeezed = false, settling = false, settleTimer = null;
		var countries = null;

		var projection = lib.geoOrthographic().clipAngle(90);
		var path = lib.geoPath(projection, ctx);
		var graticule = lib.geoGraticule10();

		// Faint stars, the same every time
		var stars = [];
		for (var i = 0; i < 90; i++) stars.push([((i * 97) % 101) / 101, (((i * 53) % 89) / 89) * 0.55, 0.15 + ((i * 31) % 7) / 14]);

		// What it shows: a place (or none), and the country it's in
		var shown = { place: null, lit: null };
		var rot = [0, -20], from = rot.slice(), target = rot.slice();
		var turnStart = 0, turning = false, pinAt = 0;

		// How far to tip the globe so the place sits PLACE_AT down the window
		function tilt() {
			var R = Math.max(W, H) * SIZE;
			var rise = R - (PLACE_AT - EDGE_AT) * H;
			return (Math.asin(Math.max(-1, Math.min(1, rise / R))) * 180) / Math.PI;
		}

		// The name: at the bottom, a quarter bigger, or at the top while the
		// window is squeezed. Measured from the window's top edge, which
		// stays put, so it glides in one move.
		function placeTag() {
			var tall = tag.offsetHeight * 1.25;
			var y = squeezed ? H * 0.05 : H * (1 - 0.045) - tall;
			tag.style.setProperty("--tag-y", Math.round(y) + "px");
			tag.style.setProperty("--tag-scale", squeezed ? "1" : "1.25");
		}

		// The globe is drawn at the window's full height; squeezed, the
		// window shows less of it. Resizing a canvas wipes it, so it's drawn
		// again at once. Not while the window is squeezing or growing back:
		// it's measured again once that has settled.
		function size() {
			if (settling || squeezed) return;
			W = element.clientWidth;
			H = element.clientHeight;
			element.style.setProperty("--globe-height", H + "px");
			canvas.width = Math.max(1, Math.round(W * ratio));
			canvas.height = Math.max(1, Math.round(H * ratio));
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
			placeTag();
			paint(performance.now());
		}

		function countryAt(latitude, longitude) {
			if (!countries) return null;
			for (var i = 0; i < countries.length; i++) {
				if (lib.geoContains(countries[i], [longitude, latitude])) return countries[i];
			}
			return null;
		}

		function show(place, words) {
			var lit = place ? countryAt(place.latitude, place.longitude) : null;
			shown = { place: place, lit: lit };
			city.textContent = place ? place.name : words || "";
			country.textContent = place ? (lit ? lit.properties.name : place.country || "") : "";
			tag.hidden = !place && !words;
			placeTag();
			if (!place) return;

			from = rot.slice();
			var to = [-place.longitude, -place.latitude];
			// The short way round
			to[0] = from[0] + (((((to[0] - from[0]) % 360) + 540) % 360) - 180);
			target = to;
			turnStart = performance.now();
			turning = true;
		}

		function squeeze(on, shorter) {
			// The window is getting shorter by "shorter": slide the globe up
			// by the share that keeps the place as far down as before, but
			// never so far that its edge reaches the name at the top
			var nameBottom = H * 0.05 + tag.offsetHeight;
			var most = Math.max(0, H * EDGE_AT - nameBottom - 24);
			canvas.style.setProperty("--globe-shift", on ? -Math.min((shorter || 0) * PLACE_AT, most) + "px" : "0px");
			squeezed = on;
			placeTag();
			settling = true;
			clearTimeout(settleTimer);
			settleTimer = setTimeout(function () { settling = false; size(); }, EASE_MS + 50);
		}

		// The pin: a radar ping. A small bright dot on the place, popping in,
		// then three rings growing from it and fading, a third apart.
		function ping(x, y, since) {
			var pop = still ? 1 : Math.min(1, Math.max(0, since) / 250);
			if (!still && since > 250) {
				for (var k = 0; k < 3; k++) {
					var r = ((since - 250) / 1800 + k / 3) % 1;
					ctx.beginPath();
					ctx.arc(x, y, 3 + r * 34, 0, Math.PI * 2);
					ctx.strokeStyle = "rgba(255, 210, 90, " + 0.75 * (1 - r) + ")";
					ctx.lineWidth = 1.5;
					ctx.stroke();
				}
			}
			ctx.save();
			ctx.shadowColor = "rgba(255, 200, 60, 0.95)";
			ctx.shadowBlur = 12;
			ctx.beginPath();
			ctx.arc(x, y, 2.8 * pop, 0, Math.PI * 2);
			ctx.fillStyle = "#fff6d6";
			ctx.fill();
			ctx.restore();
		}

		function paint(now) {
			if (!W || !H) return;

			if (turning) {
				var t = still ? 1 : Math.min(1, (now - turnStart) / TURN_MS);
				var e = ease(t);
				rot = [from[0] + (target[0] - from[0]) * e, from[1] + (target[1] - from[1]) * e];
				if (t >= 1) { turning = false; pinAt = now; }
			} else if (!still) {
				// The sway: a degree and a half each way, slowly
				rot = [target[0] + Math.sin(now / 4000) * 1.5, target[1]];
			}

			var R = Math.max(W, H) * SIZE;
			projection.scale(R).translate([W / 2, H * EDGE_AT + R]).rotate([rot[0], rot[1] + tilt()]);
			ctx.clearRect(0, 0, W, H);

			for (var i = 0; i < stars.length; i++) {
				ctx.fillStyle = "rgba(255, 255, 255, " + stars[i][2] + ")";
				ctx.fillRect(stars[i][0] * W, stars[i][1] * H, 1.4, 1.4);
			}

			var c = projection.translate();

			// The glass: a pale see-through body, lighter at the top left,
			// and a bright rim
			var body = ctx.createRadialGradient(c[0] - R * 0.35, c[1] - R * 0.5, R * 0.05, c[0], c[1], R);
			body.addColorStop(0, "rgba(120, 190, 255, 0.34)");
			body.addColorStop(0.55, "rgba(40, 100, 200, 0.22)");
			body.addColorStop(1, "rgba(30, 80, 180, 0.38)");
			ctx.beginPath(); path({ type: "Sphere" }); ctx.fillStyle = body; ctx.fill();
			ctx.save();
			ctx.shadowColor = "rgba(170, 230, 255, 0.9)"; ctx.shadowBlur = 30;
			ctx.lineWidth = 2; ctx.strokeStyle = "rgba(210, 240, 255, 0.7)"; ctx.stroke();
			ctx.restore();

			ctx.beginPath(); path(graticule); ctx.lineWidth = 0.6; ctx.strokeStyle = "rgba(210, 235, 255, 0.12)"; ctx.stroke();

			if (countries) {
				ctx.beginPath();
				for (var j = 0; j < countries.length; j++) path(countries[j]);
				ctx.fillStyle = "rgba(230, 245, 255, 0.14)"; ctx.fill();
				ctx.lineWidth = 0.7; ctx.strokeStyle = "rgba(230, 245, 255, 0.35)"; ctx.stroke();

				// The place's country, lit yellow once the globe has turned
				if (shown.lit && !turning) {
					var glow = still ? 1 : Math.min(1, (now - pinAt) / 600);
					ctx.save();
					ctx.beginPath(); path(shown.lit);
					ctx.fillStyle = "rgba(255, 200, 60, " + 0.2 * glow + ")"; ctx.fill();
					ctx.shadowColor = "rgba(255, 190, 40, " + 0.95 * glow + ")"; ctx.shadowBlur = 18;
					ctx.lineWidth = 2.2; ctx.strokeStyle = "rgba(255, 220, 110, " + 0.95 * glow + ")"; ctx.stroke();
					ctx.restore();
				}
			}

			if (shown.place && !turning) {
				var p = projection([shown.place.longitude, shown.place.latitude]);
				if (p) ping(p[0], p[1], now - pinAt);
			}
		}

		function frame(now) {
			paint(now);
			if (!still || turning) requestAnimationFrame(frame);
			else stillTimer = setTimeout(function () { requestAnimationFrame(frame); }, 1000);
		}
		var stillTimer = null;

		size();
		if (window.ResizeObserver) new ResizeObserver(size).observe(element);
		else window.addEventListener("resize", size);
		requestAnimationFrame(frame);

		var ready = fetch("/omni-ui/world-110m.json")
			.then(function (response) { return response.json(); })
			.then(function (world) {
				countries = lib.feature(world, world.objects.countries).features;
				// A place shown before the map was in gets its country now
				if (shown.place) {
					shown.lit = countryAt(shown.place.latitude, shown.place.longitude);
					if (shown.lit && !country.textContent) country.textContent = shown.lit.properties.name;
					placeTag();
				}
			})
			.catch(function () {
				// No map: the globe is drawn without its countries
			});

		return {
			show: show,
			squeeze: squeeze,
			ready: ready,
			countryAt: function (latitude, longitude) {
				var found = countryAt(latitude, longitude);
				return found ? found.properties.name : null;
			}
		};
	}

	window.OmniGlobe = { mount: mount };
})();
`;

module.exports = {
	FLOATING_CSS,
	backButtonStyles,
	SETTINGS_HOME_CSS,
	WHEEL_SCRIPT,
	PRIORITY_CSS,
	PLACE_SEARCH_CSS,
	styleTag,
	CURTAIN_CSS,
	curtainStyles,
	STATUS_CSS,
	EDITOR_MARKS_CSS,
	EDITOR_FACE_CSS,
	TABLE_TEXT_SCALE,
	EMOJI_FONTS,
	CODE_FONTS,
	NOTE_GLASS,
	notificationStyles,
	DIALOG_SCRIPT,
	CONTROLS_SCRIPT,
	uiStyles,
	backButton,
	fontStack,
	fontFace,
	PALETTES,
	paletteVariables,
	overPicturePalette,
	DEFAULT_DARK,
	DEFAULT_LIGHT,
	SYSTEM_FONT,
	versionHtml,
	passwordField,
	infoTip,
	PASSWORD_TOGGLE_SCRIPT,
	PIN_CSS,
	PIN_SCRIPT,
	pinDial,
	MASONRY_CSS,
	MASONRY_SCRIPT,
	LAMP_CSS,
	LAMP_SCRIPT,
	TRAY_SCRIPT,
	LAMP_STATES,
	lampHtml,
	TIMER_CSS,
	TIMER_SCRIPT,
	GLOBE_SCRIPT,
	timerHtml,
	timerStyleVariable,
	colourSet
};