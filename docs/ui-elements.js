// docs/ui-elements.js
// The words behind the "Default UI" page of the docs site: a name, a
// description and a working sample for every element in
// core/ui-theme.js.
//
// Why this is a separate file: ui-theme.js is the stylesheet every page
// OmniCore draws depends on, and it should stay a stylesheet. The things
// a person reads about each element -- what it's for, when to use it,
// what to watch out for -- live here instead, and the docs site puts the
// two together when it's built (scripts/build-docs.js).
//
// What keeps this file honest: test/docs-site.test.js reads every class
// out of the real stylesheet and fails if one isn't named in some
// entry's `sel` below, or if an entry names a class the stylesheet no
// longer has. So adding an element to ui-theme.js means adding it here
// too, in the same commit, or the tests go red.
//
// Nothing in this file is loaded by OmniCore itself. It's only read when
// the docs site is built, so it never reaches the server or the image.
//
// ---------------------------------------------------------------------
// The shape of an element entry
//
//   id      short name, used as the page anchor (#glass). Unique.
//   title   what a person calls it ("Glass button")
//   sel     the classes it's made of, written for a person to read
//           (".dock > button (+ .danger)"). Every class written here
//           counts as "described" for the test above.
//   desc    one paragraph: what it is and when to use it. HTML allowed,
//           so write < and > as &lt; and &gt; when you mean the
//           characters themselves.
//   demo    HTML for the live sample. It's drawn with the real
//           stylesheet, so it looks exactly like the real thing.
//   code    the markup someone would copy. Plain text: shown as written.
//   note    (optional) a catch worth knowing. HTML allowed.
//   base    (optional) the id of the entry this one builds on, when it's
//           that element plus a modifier class (.glass.small builds on
//           .glass). Shown on the page as "Builds on ...", so the family
//           tree can be read; the test checks the id is real.
//   stage   (optional) a height in pixels. For an element that's normally
//           pinned to the screen (position: fixed), such as the floating
//           buttons or a pop-up: the sample gets a box of this height and
//           stays inside it instead of jumping to the window's corner.
// ---------------------------------------------------------------------

// What each colour in PALETTES is for. The values themselves are read
// from ui-theme.js when the site is built; only the explanation is here.
// The test checks every colour has one, and no explanation is left over
// for a colour that's been removed.
// The samples of the signal lamp are the theme's own markup (lampHtml), so
// they're never out of step with it
const { lampHtml } = require("../core/ui-theme");

const paletteNotes = {
	bg: "Page background: the Default, black (#000000) with white text and Beige Cream (#eedec5) with black text.",
	fg: "Main text colour.",
	fgMuted: "Quieter text: labels, hints, secondary info.",
	glassBg: "Fill of glass buttons, inputs and the dock.",
	glassBgHover: "Glass fill on hover or focus, and the active tab.",
	glassBorder: "Border of glass buttons, inputs, the dock and pop-ups.",
	glassSheen: "Thin highlight along a glass button's top edge (the bevel).",
	glassSheenStrong: "The brighter sheen across the upper half of glass buttons.",
	glow: "Soft halo colour at rest.",
	glowStrong: "Halo on hover or focus; also the keyboard focus ring.",
	ambientA: "Faint blob behind the page (top-left), so the blur has something to blur.",
	ambientB: "Faint blob behind the page (bottom-right).",
	segmentBg: "Fill of every segment, the tabs track and floating buttons.",
	segmentBorder: "Border of segments, lists and tabs.",
	flash: "What a floating button flashes when tapped.",
	scrollThumb: "Scrollbar thumb inside lists.",
	border: "A quieter border for grouping content (option rows, the grey button).",
	hoverSubtle: "Very light hover wash (option rows, badge fill).",
	inputBg: "Fill of the stepper's number and search results.",
	wellBg: "A recessed well, such as the corner map. Lighter on dark, darker on light.",
	danger: "Red for errors and destructive actions (Remove).",
	dangerText: "Text on a danger background.",
	dangerBg: "Error message background.",
	dangerBorder: "Error message border.",
	successBg: "Success message background.",
	successBorder: "Success message border.",
	success: "Bright green: good status text and a switch that's on.",
	successHover: "Darker green, for hover.",
	successText: "Text on a success background.",
	successButton: "Fill of the green button. A gradient in dark, flat in light.",
	successButtonHover: "Green button on hover.",
	successButtonBorder: "Green button border.",
	successButtonText: "Green button label.",
	successButtonShadow: "Green button shadow: lit like every button (dark: a bevel and a small shadow; light: just the shadow, the face kept flat).",
	litFace: "A segment's bevel: lit along its top and left edges, in shade along the bottom and right (the light comes from the top left, like the Settings wheel's drum).",
	litRing: "A segment's edge: bright at the top left corner where the light hits, fading round the far sides.",
	litSheen: "The soft shine on a segment where the light lands.",
	litShadowNear: "A segment's tight shadow, just under it, falling to the bottom right.",
	litShadowFar: "A segment's wide soft shadow, further out.",
	litRaised: "A button standing up out of the glass: bevelled and casting a small shadow.",
	litPressed: "A text box pressed into the glass: its top edge in shade instead.",
	disabled: "Disabled fill; also the bottom of the grey button.",
	disabledText: "Disabled text; also the top of the grey button."
};

// How the colour table is split into groups on the page. A colour that's
// in PALETTES but missing from every group still shows, under "Other".
const paletteGroups = [
	["Surface and text", ["bg", "fg", "fgMuted", "ambientA", "ambientB"]],
	["Glass (buttons, inputs, dock)", ["glassBg", "glassBgHover", "glassBorder", "glassSheen", "glassSheenStrong", "glow", "glowStrong"]],
	["Segments and structure", ["segmentBg", "segmentBorder", "border", "hoverSubtle", "inputBg", "wellBg", "flash", "scrollThumb"]],
	["Danger", ["danger", "dangerText", "dangerBg", "dangerBorder"]],
	["Success and the green button", ["success", "successHover", "successText", "successBg", "successBorder", "successButton", "successButtonHover", "successButtonBorder", "successButtonText", "successButtonShadow"]],
	["Disabled", ["disabled", "disabledText"]],
	["The light", ["litFace", "litRing", "litSheen", "litShadowNear", "litShadowFar", "litRaised", "litPressed"]]
];

// A password box with its Show button, as passwordField() writes it.
// Shared by two samples below.
function passwordSample(attributes) {
	return `<div class="password-field"><input type="password" ${attributes}><button type="button" class="password-toggle" data-password-toggle aria-pressed="false" aria-label="Show password">Show</button></div>`;
}

// ---------------------------------------------------------------------
// The elements, in the order they appear on the page
// ---------------------------------------------------------------------
const sections = [
	{
		id: "foundations",
		title: "Foundations",
		intro: "What every other element is built from.",
		entries: [
			{
				id: "variables",
				title: "Global variables",
				sel: ":root",
				desc: "The layout variables set on every page, besides the colours above: the knobs Settings turns (font, text size, the glass and the picture behind the page) plus the ones that shape every box.",
				demo: `<table class="plain">
<tr><td><code>--font</code></td><td>The font stack. The system font until a Google font is installed, then <code>"Name", system-ui, …</code>.</td></tr>
<tr><td><code>--font-size</code></td><td>Base size in px (16 unless changed in Settings). Almost everything is sized in <code>em</code>, so this scales the whole UI.</td></tr>
<tr><td><code>--radius</code></td><td>0.75em. The corners of segments, lists, tabs and glass buttons.</td></tr>
<tr><td><code>--segment-blur</code></td><td>Frosted glass, on since v2: <code>blur(var(--glass-blur)) saturate(var(--glass-saturate))</code>. Every segment blurs what's behind it.</td></tr>
<tr><td><code>--glass-blur</code></td><td>How much, in px: 20 unless changed on Settings' Appearance tab (0 to 40).</td></tr>
<tr><td><code>--glass-saturate</code></td><td>1, or 1.4 over a picture, so the colour showing through the glass isn't washed out.</td></tr>
<tr><td><code>--glass-tint</code></td><td>A colour laid over every segment's fill: the tint (0 to 100%) with the Dim's darkness added, as one colour. <code>transparent</code> with neither. The tint is a colour picked, or the background's own: Dominant (the colour covering most of it) or Vibrant (its most eye-catching).</td></tr>
<tr><td><code>--lit-face</code>, <code>--lit-ring</code>, <code>--lit-sheen</code>, <code>--lit-drop</code></td><td>The light (since 2.0.0's lit glass): one light for every page, up and to the left like the Settings wheel's drum. A segment's bevel, its edge (bright at the top left corner, fading round the far sides), the shine where the light lands, and its two shadows falling to the bottom right. Each palette has its own colours for them.</td></tr>
<tr><td><code>--lit-raised</code>, <code>--lit-pressed</code></td><td>A button standing up out of the glass, and a text box pressed into it, lit the same way.</td></tr>
<tr><td><code>--grain</code></td><td>The fine grain of frosted glass: a small square of noise drawn by the browser from an SVG, repeated over every segment.</td></tr>
<tr><td><code>--surround</code></td><td>The colour around the page, for whatever reflects it (the metal of the Settings wheel): the background's vibrant colour, or a grey on the Default.</td></tr>
<tr><td><code>--backdrop-brightness</code></td><td>The picture's brightness, 0.5 to 1.5 (Picture brightness, -50% to +50%; 1 is Original).</td></tr>
<tr><td><code>--on-picture-fg</code></td><td>The colour of text drawn straight on a picture or a colour, with no glass under it (a page's title): white or black by the background itself, never the font colour. Only with a picture or a colour.</td></tr>
</table>`,
				code: ":root {\n\t--font: system-ui, …;\n\t--font-size: 16px;\n\t--radius: 0.75em;\n\t--segment-blur: blur(var(--glass-blur)) saturate(var(--glass-saturate));\n\t--glass-blur: 20px;\n\t--glass-tint: transparent;\n}",
				note: "A blurred box becomes the frame for anything inside it with position: fixed, so a pop-up (.modal-backdrop) has to sit outside every segment."
			},
			{
				id: "body",
				title: "Page body and its background",
				sel: "body",
				desc: "The page colour, with two very faint round blobs (--ambient-a and --ambient-b) fixed behind everything. They're there so frosted glass has something to blur: blurring a flat colour just gives the same flat colour.",
				demo: `<p class="muted" style="margin:0">The soft glow behind this whole page is it.</p>`,
				code: "body { background: var(--bg); color: var(--fg); font-family: var(--font); … }",
				note: "Two rules apply by themselves: a page with a back button in the top-left corner starts below it, and one with the button bottom-right ends above it, so the button never covers anything."
			},
			{
				id: "see-through",
				title: "Page in a frame",
				base: "body",
				sel: "html.see-through",
				desc: "A page shown in a frame over the takeover (Manual Setup): no background of its own, so the takeover's glass shows through, and a little room at its edges so a glow or a focus ring isn't cut off. Its colour scheme is dark, the same as the frame's, because a browser paints a frame solid when the two differ.",
				demo: `<div style="padding:1em;border-radius:0.75em;background:linear-gradient(135deg,#3a6073,#16222a)"><p class="muted" style="margin:0;color:#fff">What's behind the frame shows through it.</p></div>`,
				code: '<html class="see-through">\n\t<head>${styleTag(uiStyles({ forceSet: "dark" }))}</head>\n\t<body>…</body>\n</html>'
			},
			{
				id: "backdrop",
				title: "Picture or colour behind the page",
				sel: ".omni-backdrop (.omni-colour, .omni-waiting) · .omni-backdrop-was (.going)",
				desc: "Since v2, a picture, an animated GIF or WebP, a looping video, or one colour (.omni-colour) can be set behind OmniCore's own pages (Settings, Appearance tab). It's drawn as the first thing inside <code>&lt;body&gt;</code>, fixed to the screen behind everything, as it is, at the Picture brightness picked. What keeps text readable is the glass over it: since Phase A of 2.0.0 the Dim darkens the glass, not the picture, and one Auto (<code>solveGlass()</code> in <code>core/backdrop.js</code>) keeps the text at a contrast of 4.5 or more. A page's title, on the picture with no glass under it, is white or black by the picture itself (<code>--on-picture-fg</code>), flat, and a glass button outside any box gets the glass's tint and Dim. Nothing is drawn with the plain background. A page doesn't write this itself: <code>backdropHtml()</code> does, and the page's port serves the file at <code>/backdrop/…</code>.",
				demo: `<div style="position:relative;height:140px;border-radius:var(--radius);overflow:hidden;background:linear-gradient(135deg,#3a6df0,#c46cd8 55%,#f2a65a)">
<div class="segment" style="position:absolute;left:1em;right:1em;top:1.5em;color:#fff;background-color:rgba(255,255,255,0.07);background-image:linear-gradient(rgba(0,0,0,0.35),rgba(0,0,0,0.35));backdrop-filter:blur(20px) saturate(1.4);-webkit-backdrop-filter:blur(20px) saturate(1.4)">A segment over a picture, its glass dimmed</div>
</div>`,
				code: '<body>\n${backdropHtml()}\n…',
				note: "With reduced motion turned on in the device's settings, an animation shows its still frame and a video doesn't play. A video pauses while its tab is hidden. It fades in: a picture still loading waits as .omni-waiting and fades in once ready, and after a reload that changed the background (Change background's Use), a copy of the old one (.omni-backdrop-was) sits on top and fades away (.going) once the new one is ready. Call <code>omniKeepBackdrop()</code> just before such a reload. No fade with reduced motion."
			},
			{
				id: "curtain",
				title: "Page fade (the curtain)",
				sel: ".omni-curtain · html.omni-arriving · html.omni-leaving · html.omni-holding",
				desc: "Since v2, going from one page to another fades the page out to its base colour (<code>--curtain</code>: black, or Beige Cream with black text on the Default background) and the next one in from it. Every page starts its <code>&lt;body&gt;</code> with the curtain (<code>pageStart()</code> in <code>core/page-motion.js</code>). <b>html.omni-arriving</b> lifts it, only when a page is arrived at by a link, an address or first opening it, never on a reload or going back. <b>html.omni-leaving</b> drops it, on a click on an ordinary link or <code>omniGo(address)</code> from a page's script. Links opened in a new tab, downloads and <code>#</code> links on the same page don't fade. <b>html.omni-holding</b> keeps it down, for a face whose theme says <code>\"curtainWaits\": true</code>, until the theme calls <code>window.omniReady()</code> (3 seconds at most); then it lifts as usual.",
				demo: `<p class="muted" style="margin:0">Open any other page of the docs site's Default UI from OmniCore itself to see it; the docs site doesn't fade.</p>`,
				code: '<body>\n${pageStart()}\n…\n<script>omniGo("/faces");</script>',
				note: "With reduced motion turned on in the device's settings, pages change without a fade. A face's theme can wait for the curtain with the <code>omnicore:revealed</code> event; see Building theme.md."
			},
			{
				id: "editor-marks",
				title: "The Advanced Editor's marks",
				sel: ".omni-mark (+ .is-hover)",
				desc: "Since 2.1.0, the editor shows which widget an edit goes to by marking the face the theme drew, like a pen on a finished page: <b>.omni-mark</b> is an outline round every copy of the picked widget, white with dark edges so it reads on a tile of any colour, and <b>.is-hover</b> a fainter one round the widget under the pointer. OmniCore's script in the face's page draws them, on top of everything in the browser's top layer, in a box of its own (a closed shadow root) that no theme style reaches; it finds each widget by what the theme marked <code>data-omni-widget</code> and measures it every frame while a mark shows, handing the place over as variables (<code>--x</code>, <code>--y</code>, <code>--w</code>, <code>--h</code>, <code>--r</code>). A theme draws no selection of its own.",
				demo: `<p class="muted" style="margin:0">Open the Advanced Editor and pick a widget to see them; they're drawn on a face's own page, not on this one.</p>`,
				code: "omniEdit: the editor sends { type: \"mark\", id }, which OmniCore's script keeps from the theme",
				note: "Clicks go through the marks to the face. A marked widget looks like something to click in the editor (its cursor), also set by OmniCore, not the theme."
			},
			{
				id: "type",
				title: "Text styles",
				sel: "h1 · .lede · label · .help · .hint · .empty · .muted",
				desc: "The few text styles there are. <b>h1</b> is the page title (light weight). <b>.lede</b> is the line under it. <b>label</b> sits above a field and <b>.help</b> under it. <b>.hint</b> is small grey text on its own line, <b>.empty</b> the “nothing here yet” message, and <b>.muted</b> any text in the quiet colour.",
				demo: `<h1>Page title</h1>
<p class="lede">A lede: one quiet line saying what the page is for.</p>
<div class="field" style="margin-top:1em"><label>Label above a field</label><input type="text" placeholder="A field"><div class="help">.help: a small note under the field.</div></div>
<span class="hint">.hint: small grey text on its own line.</span>
<p class="empty">.empty: nothing to show yet.</p>
<p class="muted" style="margin-bottom:0">.muted: any text in the quiet colour.</p>`,
				code: '<h1>Page title</h1>\n<p class="lede">One quiet line.</p>\n<div class="field">\n\t<label>Label</label>\n\t<input type="text">\n\t<div class="help">A note.</div>\n</div>'
			}
		]
	},
	{
		id: "buttons",
		title: "Buttons",
		intro: "Everything clickable that looks like a button.",
		entries: [
			{
				id: "glass",
				title: "Glass button",
				sel: ".glass",
				desc: "The main button. A see-through fill, a bevelled edge, a light sheen over its top half, and a halo when pointed at or reached with the keyboard. It shrinks a little when pressed. Works on a &lt;button&gt; or an &lt;a&gt;.",
				demo: '<button class="glass">Save</button> <button class="glass" disabled>Disabled</button>',
				code: '<button class="glass">Save</button>\n<button class="glass" disabled>Saving…</button>',
				note: "A disabled one is faded, with no glow and no press. Disable it whenever a click would do nothing (Update now without Docker, Save while saving), or it reads as broken."
			},
			{
				id: "glass-danger",
				base: "glass",
				title: "Glass button for something final",
				sel: ".glass.glass-danger",
				desc: "The same glass button, in the danger colour, for something that can't be taken back: deleting a face, removing a widget. It reads as careful before anyone reads the word on it. Pointed at or focused, it glows red rather than the usual white (since 1.19.9).",
				demo: '<button class="glass glass-danger">Delete face</button>',
				code: '<button class="glass glass-danger">Delete face</button>',
				note: "Ask first, with confirmDialog and danger: true, so the yes in the question is the same red button."
			},
			{
				id: "glass-small",
				base: "glass",
				title: "Small and wide glass buttons",
				sel: ".glass.small / .glass.wide",
				desc: "The same glass button, smaller, for the buttons on a row or beside a box's heading (Look again, Show password, Edit); or as wide as its box, for a pop-up's last button (Forget this network). In a settings field, a small one keeps its own width rather than stretching.",
				demo: '<button class="glass small">Edit</button> <button class="glass small">Look again</button><div style="max-width:18em;margin-top:0.8em"><button class="glass glass-danger wide">Forget this network</button></div>',
				code: '<button class="glass small">Edit</button>\n<button class="glass glass-danger wide">Forget this network</button>'
			},
			{
				id: "glass-medium",
				base: "glass",
				title: "Medium glass button",
				sel: ".glass.medium · .search-row > .glass",
				desc: "Between the full size and <b>.small</b>: Search beside a search box, Save location. In a <b>.search-row</b> it keeps its width and the box takes the rest.",
				demo: `<div class="search-row" style="max-width:26em"><input type="text" placeholder="Regina"><button class="glass medium">Search</button></div>`,
				code: "<button class=\"glass medium\">Search</button>"
			},
			{
				id: "glass-block",
				base: "glass",
				title: "Full-width glass button",
				sel: ".glass-block",
				desc: "A glass button as wide as its box, its words in the middle: Check now, Sign in, Go to Marketplace. A link can be one too.",
				demo: `<div style="max-width:22em"><button class="glass glass-block">Check now</button></div>`,
				code: "<button class=\"glass glass-block\">Check now</button>\n<a class=\"glass glass-block\" href=\"/marketplace\">Go to Marketplace</a>"
			},
			{
				id: "glass-off",
				base: "glass",
				title: "Button that can't be pressed yet",
				sel: ".glass.is-off",
				desc: "Looks off and doesn't glow, but still shows its title on hover, saying why (a disabled button shows none in most browsers): Upgrade, until the backup is made. On a phone, with no hover, the reason is written under it.",
				demo: `<button class="glass is-off" title="Make a backup first">Upgrade</button>`,
				code: "<button class=\"glass is-off\" title=\"Why it can't be pressed yet\" aria-disabled=\"true\">Upgrade</button>"
			},
			{
				id: "glass-big",
				base: "glass",
				title: "Big glass button",
				sel: ".glass.big · .done",
				desc: "A tap target meant to be hit from a phone at arm's length, not clicked with a mouse: an Inport's buttons. <b>.done</b> turns a button or a box green for a moment after a tap, so someone on a phone knows it registered.",
				demo: `<button class="glass big">On</button> <button class="glass big done">Off</button>`,
				code: "<button class=\"glass big\">On</button>\n\n// for a moment after a tap:\nbutton.classList.add(\"done\");"
			},
			{
				id: "button-row",
				title: "Buttons in a row",
				sel: ".buttons (.to-end)",
				desc: "A few buttons side by side, each as wide as its words, wrapping onto a second line when there isn't room (Join and Cancel under a password). With .to-end the row sits at the end of its box with its buttons on the right and a .status line on their left (the Appearance tab's Cancel and Save, two coloured buttons). A pop-up's last row is the same element with .dialog-buttons, which makes every button equally wide: see the pop-up question below.",
				demo: '<div class="buttons"><button class="glass">Join</button><button class="glass">Cancel</button></div>',
				code: '<div class="buttons">\n\t<button class="glass">Join</button>\n\t<button class="glass">Cancel</button>\n</div>'
			},
			{
				id: "segment-actions",
				title: "Actions at the end of a box",
				sel: ".segment-actions · .update-buttons",
				desc: "What a box does at the end, one under another with even room between: Save and its message, Check now and Go to Marketplace (<b>.segment-actions</b>). <b>.update-buttons</b> puts Check now and Update now side by side, wrapping when there isn't room, with a hint under them on a line of its own.",
				demo: `<div class="segment-actions" style="max-width:22em"><button class="glass glass-block">Check now</button><p class="status good">Up to date.</p><a class="glass glass-block" href="#segment-actions">Go to Marketplace</a></div>`,
				code: "<div class=\"segment-actions\">\n\t<button class=\"glass glass-block\">Check now</button>\n\t<p class=\"status\" id=\"check-status\"></p>\n\t<a class=\"glass glass-block\" href=\"/marketplace\">Go to Marketplace</a>\n</div>"
			},
			{
				id: "glossy",
				title: "Coloured buttons",
				sel: ".btn-glossy .btn-glossy-green / .btn-glossy-neutral",
				desc: "For the few moments that should stand out: green for the safe or finished choice (“Installed”, “Go back”), grey for the second choice. Smaller and squarer than a glass button. Both are glass since v2: the green is a see-through green tint with green words, the grey is plain glass. Over a picture or a colour the green is solid green with white words instead (since 2.0.0), so it reads the same over a warm picture as over any other. Always pair .btn-glossy with one colour class. The green has its own colours (--success-button-*), so it can be calmer than the green of good status text.",
				demo: '<button class="btn-glossy btn-glossy-green">Installed</button> <button class="btn-glossy btn-glossy-neutral">Cancel</button> <button class="btn-glossy btn-glossy-green" disabled>Disabled</button>',
				code: '<button class="btn-glossy btn-glossy-green">Installed</button>\n<button class="btn-glossy btn-glossy-neutral">Cancel</button>',
				note: "With white text they're glossy, with a bevel. With black text on the Default background they're flat: white label, no shadow."
			},
			{
				id: "dock",
				title: "Capsule (dock)",
				sel: ".dock > button (+ .danger)",
				desc: "One continuous capsule holding two or three actions, with a thin line between them: the wizard's Cancel | Back | Next, a module's Save | Remove. It sits in the page, not floating over it. Each section glows like a glass button. The capsule keeps the same width however many sections it has (26em upright, 30em on a wide screen), and nothing in it is ever marked as chosen.",
				demo: '<div class="center-row"><div class="dock"><button type="button">Save</button><button type="button" class="danger">Remove</button></div></div>',
				code: '<div class="dock">\n\t<button type="button">Save</button>\n\t<button type="button" class="danger">Remove</button>\n</div>',
				note: ".danger gives a section a red label and a red glow: a warning, not the safeguard. The action should still ask before doing anything. The capsule doesn't clip its contents on purpose, since that would clip the glow too. On a widget's page (since 1.19.9) the page is docked: it fills the window, the capsule stays at the bottom, and long settings scroll inside their own box."
			},
			{
				id: "dock-disabled",
				base: "dock",
				title: "Capsule with a section turned off",
				sel: ".dock button:disabled",
				desc: "A section that can't be pressed right now (Back on the first step, Save while saving): faded, no glow.",
				demo: '<div class="center-row"><div class="dock"><button type="button" disabled>Back</button><button type="button">Next</button></div></div>',
				code: '<div class="dock">\n\t<button type="button" disabled>Back</button>\n\t<button type="button">Next</button>\n</div>'
			},
			{
				id: "floating",
				title: "Floating round button",
				sel: ".floating + .bottom-right / .top-left (+ .flash)",
				desc: "A flat round button pinned to a corner of the screen: the Back button (&#8592;). On the settings home it signs out instead, so backButton(\"/logout\") draws a sign-out icon and says \"Sign out\". It's deliberately not glossy: it glows softly on hover and flashes when tapped (.flash, or while pressed). Which corner is a setting. Bottom-left is never offered: that's where the welcome face's timer lives. The page keeps room free for it, at the top or the bottom, so nothing ends up under it. The About face, which has its own look, gets this button and its room from backButtonStyles().",
				stage: 150,
				demo: '<button class="floating top-left" aria-label="Back">&#8592;</button><button class="floating bottom-right" aria-label="Back">&#8592;</button><span class="muted stage-caption">top-left and bottom-right</span>',
				code: '<button class="floating bottom-right" aria-label="Back"\n\tonclick="location.href=\'/\'">&#8592;</button>\n\n// or let the helper write it, in the corner from Settings:\nbackButton("/")',
				note: "Here it's kept inside its box. On a real page it's pinned to the window's corner."
			},
			{
				id: "corner-button",
				base: "floating",
				title: "Corner button",
				sel: ".floating.top-right.corner-button",
				desc: "A smaller round floating button in the top-right corner: the welcome face's Settings button, a gear, which opens the admin face. (Until 2.0.0 the Light / Dark / Device switch sat there, on the welcome face and the sign-in page. The font colour picks the everyday colours now.)",
				stage: 110,
				demo: '<div class="floating top-left corner-button" style="cursor:default" aria-label="Settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1l2.1-2.1M17 7l2.1-2.1"></path></svg></div>',
				code: '<button class="floating top-right corner-button"\n\taria-label="Settings">…</button>',
				note: "Here it's kept inside its box. On the welcome face it's pinned to the window's corner."
			},
			{
				id: "password-toggle",
				title: "Show / Hide button",
				sel: ".password-toggle (inside .password-field)",
				desc: "A borderless text button inside the right end of a password box. It switches the box between hidden and plain text so a typo can be checked. Nothing leaves the page because of it.",
				demo: passwordSample('value="hunter2" aria-label="Sample password"'),
				code: 'passwordField(\'<input type="password" id="pw" autocomplete="current-password">\')',
				note: "PASSWORD_TOGGLE_SCRIPT makes it work: one listener for the whole page. It works here too."
			},
			{
				id: "modal-close",
				title: "Pop-up close button",
				sel: ".modal-close",
				desc: "The ✕ in a pop-up's header. Not a glass button on purpose: closing is the least important thing on the panel, and a glow would pull the eye away from what was opened.",
				demo: '<button class="modal-close" aria-label="Close">&#10005;</button>',
				code: '<button class="modal-close" aria-label="Close">&#10005;</button>'
			}
		]
	},
	{
		id: "containers",
		title: "Boxes and lists",
		intro: "The boxes and scrolling lists that pages are built from.",
		entries: [
			{
				id: "segment",
				title: "Segment",
				sel: ".segment",
				desc: "The box. Every page is built from these: each tile in Settings, the wizard's halves, a face in the welcome list, a Marketplace listing. It replaced three near-copies (.card and two kinds of .tile). Nothing happens when it's pointed at. Since 2.0.0's lit glass it's a slab of frosted glass with a thickness, lit by one light from the top left (the same as the Settings wheel's drum): a bevel, an edge bright at the top left corner and fading round the far sides, a soft sheen, a fine grain, and two shadows falling to the bottom right. A box that scrolls inside itself, and the Marketplace header with a banner, keep a plain border instead of the lit edge.",
				demo: '<div class="segment">A plain segment: a container.</div>',
				code: '<div class="segment">…</div>'
			},
			{
				id: "box-head",
				title: "Box heading",
				sel: ".segment h2 · .form-stack > h2 · .box-head",
				desc: "A box's title, in a segment or at the top of a form stack. In a .box-head it shares its line with something at the end: an ⓘ, or a small button like Look again.",
				demo: '<div class="segment" style="max-width:24em"><div class="box-head"><h2>Networks around</h2><button type="button" class="glass small">Look again</button></div><p class="hint">The list is under the heading.</p></div>',
				code: '<div class="segment">\n\t<div class="box-head">\n\t\t<h2>Networks around</h2>\n\t\t<button class="glass small">Look again</button>\n\t</div>\n\t…\n</div>'
			},
			{
				id: "spaced",
				base: "box-head",
				title: "Room under it",
				sel: ".segment .spaced",
				desc: "A box's heading, or a line in it, with room under it: for one followed by a list, rows or a form rather than a line of text (Modules, a widget's Settings, the location switch).",
				demo: `<div class="segment" style="max-width:22em"><h2 class="spaced">Settings</h2><div class="field" style="margin:0"><label>Label</label><input type="text"></div></div>`,
				code: "<h2 class=\"spaced\">Settings</h2>"
			},
			{
				id: "segment-clickable",
				base: "segment",
				title: "Clickable segment",
				sel: ".segment.clickable",
				desc: "A segment where the whole box is a link or a button. With white text it glows when pointed at; with black text on Beige Cream it lifts slightly instead, because a glow disappears against a pale page.",
				demo: '<div class="segment clickable" tabindex="0">Point at me: a clickable segment.</div>',
				code: '<a class="segment clickable" href="/faces/001">…</a>'
			},
			{
				id: "row-link",
				title: "Row link",
				sel: ".row (+ .glass)",
				desc: "A line that goes somewhere, with a quieter line under its name: a face in the Faces list, Widgets and Theme on a face's page, a module to add. As <b>.row.glass</b> it's a glass button laid out as a row, with the same glow, fade and press.",
				demo: `<div class="settings-page" style="max-width:24em"><a class="row glass" href="#row-link"><strong>Widgets</strong><span>1 widget</span></a></div>`,
				code: "<a class=\"row glass\" href=\"/faces/4001/modules\">\n\t<strong>Widgets</strong>\n\t<span>1 widget</span>\n</a>"
			},
			{
				id: "module-rows",
				title: "Module rows",
				sel: ".flat · .picked (+ .removable, .current) · .review-row · .wizard-review > .review-face, .review-theme, .review-modules · .review-group",
				desc: "The wizard's two sides of one decision, the same shape on purpose: a module to add (<b>.flat</b>, green on hover) and one already added (<b>.picked</b>; red on hover when clicking it removes it, <b>.removable</b>; brighter when it's the one being set up, <b>.current</b>). <b>.review-row</b> is a line of the review: what, and what it's set to, a colour with its swatch (<b>.tint-swatch</b>) before its name. Create Dashboard's review (<b>.wizard-review</b>, since 2.1.0) is three boxes: this face top left (<b>.review-face</b>), the theme's settings under it, in the theme's own groups (<b>.review-group</b>), scrolling when they're long (<b>.review-theme</b>), and the widgets on the right, full height (<b>.review-modules</b>); stacked on a screen taller than it is wide.",
				demo: `<div style="display:grid;gap:0.5em;max-width:22em"><button type="button" class="flat">Weather<small>The weather where you are</small></button><button type="button" class="picked removable">Weather<small>Click to remove</small></button><div class="review-row"><strong>Theme</strong><span>Tessera</span></div></div>`,
				code: "<button class=\"flat\">Weather<small>…</small></button>\n<button class=\"picked removable\">Weather<small>…</small></button>\n<div class=\"review-row\"><strong>Theme</strong><span>Tessera</span></div>"
			},
			{
				id: "info-order",
				title: "Info order list",
				sel: ".priority-row (+ .dragging) > .priority-grip, .priority-rank, .priority-name, .priority-move · .sorting · .glass.priority-open > .priority-summary, .priority-open-hint · .modal.priority-modal > .priority-list",
				desc: "Things to put in order: dragged by the grip, or moved with the arrows, numbered as they go. The row being dragged sits above the others in the page's own colour and follows the pointer (<b>.dragging</b>, how far is <code>--drag-y</code>); the whole list is <b>.sorting</b> meanwhile. A long list is a button showing the order in short form (<b>.priority-open</b>) that opens a taller pop-up whose list scrolls (<b>.priority-modal</b>).",
				demo: `<div style="max-width:24em"><div class="priority-row"><span class="priority-grip" aria-hidden="true">⋮⋮</span><span class="priority-rank">1</span><span class="priority-name">Temperature</span><button type="button" class="priority-move" disabled aria-label="Up">▲</button><button type="button" class="priority-move" aria-label="Down">▼</button></div><div class="priority-row"><span class="priority-grip" aria-hidden="true">⋮⋮</span><span class="priority-rank">2</span><span class="priority-name">Condition</span><button type="button" class="priority-move" aria-label="Up">▲</button><button type="button" class="priority-move" disabled aria-label="Down">▼</button></div></div>`,
				code: "// priority-ui.js writes it:\npriorityFieldHtml(field, value)"
			},
			{
				id: "list",
				title: "Scrolling list",
				sel: ".list",
				desc: "A column that scrolls inside itself (up to 60% of the screen's height) so the page doesn't move. Rows keep their full height and the list scrolls, instead of every row getting squashed. A slim scrollbar.",
				demo: '<div class="list" style="max-height:11em"><div class="segment">Row 1</div><div class="segment">Row 2</div><div class="segment">Row 3</div><div class="segment">Row 4</div><div class="segment">Row 5</div></div>',
				code: '<div class="list">\n\t<div class="segment">Row</div>\n\t…\n</div>'
			},
			{
				id: "font-row",
				title: "One-line row",
				sel: ".font-row",
				desc: "A single line you can pick in a list: a name on the left and a small label pinned to the right (a .hint). A plain button, lit on hover, not a box (since v2 a box is frosted glass, and a list of them looked like a pile of cards). The font picker uses it; it suits any long list that reads better one line per entry.",
				demo: '<div class="list"><button type="button" class="font-row"><strong>Bitcount Ink</strong><span class="hint">display</span></button><button type="button" class="font-row"><strong>Pixelify Sans</strong><span class="hint">sans-serif</span></button></div>',
				code: '<button type="button" class="font-row">\n\t<strong>Name</strong><span class="hint">label</span>\n</button>'
			},
			{
				id: "list-tight",
				base: "list",
				title: "Tight and short lists",
				sel: ".list.tight / .list.short",
				desc: "A scrolling list with less room around its rows (.tight), for rows that carry two lines and buttons; and one that scrolls after a few rows (.short), in a pop-up.",
				demo: '<div class="list tight"><div class="item"><div class="item-text"><span>Mom\'s place</span><span class="item-sub">Joins automatically</span></div><div class="item-actions"><button class="glass small">Edit</button></div></div><div class="item"><div class="item-text"><span>Superstore Staff</span><span class="item-sub">Doesn\'t join automatically</span></div><div class="item-actions"><button class="glass small">Edit</button></div></div></div>',
				code: '<div class="list tight">…</div>\n<div class="list short">…</div>'
			},
			{
				id: "item",
				title: "Item",
				sel: ".item .item-main .item-text .item-sub .item-end .item-actions (+ .current)",
				desc: "A row with a second line under its name (.item-sub), maybe an icon at the start (.item-main holds the icon and the words), and an icon (.item-end) or buttons (.item-actions) at the end. On a .font-row it can be picked, like a network around; on its own it's a plain row whose buttons do the picking, like a known network. .current marks the one in use: its second line turns green. A row that can't be picked has aria-disabled=\"true\" and is quieter, unless it's the current one. On a phone the buttons go under the name, and wrap onto another line when there are more than fit (a profile's, in the Profiles pop-up).",
				demo: '<div class="list tight"><button type="button" class="font-row item current" aria-disabled="true"><span class="item-main"><span class="item-text"><span>Tanzim\'s 5G</span><span class="item-sub">Connected</span></span></span><span class="item-end"><svg viewBox=\"0 0 24 24\" width=\"15\" height=\"15\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" aria-hidden=\"true\"><rect x=\"5\" y=\"11\" width=\"14\" height=\"10\" rx=\"2\"/><path d=\"M8 11V8a4 4 0 0 1 8 0v3\"/></svg></span></button><button type="button" class="font-row item"><span class="item-main"><span class="item-text"><span>Lobby Guests</span><span class="item-sub">2.4 GHz</span></span></span><span class="item-end"><svg viewBox=\"0 0 24 24\" width=\"15\" height=\"15\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" aria-hidden=\"true\"><rect x=\"5\" y=\"11\" width=\"14\" height=\"10\" rx=\"2\"/><path d=\"M8 11V8a4 4 0 0 1 8 0v3\"/></svg></span></button><div class="item"><div class="item-text"><span>Home</span><span class="item-sub good">In use</span></div><div class="item-actions"><button class="glass small">Show password</button><button class="glass small">Edit</button></div></div></div>',
				code: '<button type="button" class="font-row item">\n\t<span class="item-main">\n\t\t<svg>…</svg>\n\t\t<span class="item-text"><span>Name</span><span class="item-sub">Second line</span></span>\n\t</span>\n\t<span class="item-end"><svg>…</svg></span>\n</button>\n\n<div class="item">\n\t<div class="item-text"><span>Name</span><span class="item-sub good">In use</span></div>\n\t<div class="item-actions"><button class="glass small">Edit</button></div>\n</div>'
			},
			{
				id: "list-fill",
				title: "Filling list",
				sel: ".list-fill",
				desc: "Like the scrolling list, but it grows to whatever height its parent gives it, and only scrolls once it really runs out of room. For a segment stretched to fill the screen. The parent has to be a flex column with a height.",
				demo: '<div style="display:flex;flex-direction:column;height:11em"><div class="list-fill"><div class="segment">Row 1</div><div class="segment">Row 2</div><div class="segment">Row 3</div><div class="segment">Row 4</div><div class="segment">Row 5</div></div></div>',
				code: '<div style="display:flex; flex-direction:column; height:…">\n\t<div class="list-fill">…</div>\n</div>'
			},
			{
				id: "headline",
				title: "Headline",
				sel: ".headline (+ .signal .off)",
				desc: "What something is right now, at the top of a box: a big icon, a name in large type and a line under it, quiet or .good / .bad (the Wi-Fi the server is on). A signal-strength icon is .signal, with the bars it doesn't have marked .off.",
				demo: '<div class="headline"><svg class="signal" viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="19" r="1.3" fill="currentColor" stroke="none"/><path d="M8.7 15.4a5 5 0 0 1 6.6 0"/><path d="M5.5 12.2a9.5 9.5 0 0 1 13 0"/><path class="off" d="M2.5 9a14 14 0 0 1 19 0"/></svg><div><strong>Tanzim\'s 5G</strong><span class="good">Connected, and online</span></div></div>',
				code: '<div class="headline">\n\t<svg class="signal">… <path class="off" …/></svg>\n\t<div><strong>Name</strong><span class="good">Connected, and online</span></div>\n</div>'
			},
			{
				id: "wide-second",
				title: "Two boxes, the second wider",
				sel: ".bento-row.two.wide-second",
				desc: "Two boxes side by side where the second needs more room (its rows have buttons). On a screen held upright they stack, as any row of two does.",
				demo: '<div class="bento-row two wide-second" style="display:grid;gap:14px"><div class="segment">Wi-Fi</div><div class="segment">Known networks</div></div>',
				code: '<div class="bento-row two wide-second">\n\t<div class="segment">…</div>\n\t<div class="segment">…</div>\n</div>'
			},
			{
				id: "qr-box",
				title: "QR code on its own",
				sel: ".qr-box",
				desc: "A QR code on its own, in a pop-up (Show password) or a frame (Manual Setup's OmniSync code): Core's own drawing (qr.js), kept square, never bigger than a phone needs and never more than about half the screen's height. Put the svg Core gives you inside it, never one from anywhere else.",
				demo: '<div class="qr-box" style="width:8em;margin:0"><svg viewBox="0 0 10 10" style="background:#fff"><rect x="1" y="1" width="3" height="3"/><rect x="6" y="1" width="3" height="3"/><rect x="1" y="6" width="3" height="3"/><rect x="6" y="6" width="1" height="1"/><rect x="8" y="8" width="1" height="1"/></svg></div>',
				code: '<div class="qr-box">${qr.toSvg(value)}</div>'
			},
			{
				id: "connect-address",
				title: "Server address",
				sel: ".form-stack.centred.connect-stack > .connect-address",
				desc: "The screen before Getting Started (getting-started.js) is a centred stack wide enough for its one sentence on one line (<b>.connect-stack</b>). The server's address on it, for another device's browser: big enough to read from across the room, and selected whole with one click. Over the OmniSync code (<b>.qr-box</b>), and replaced by a line saying so while the server is on no network.",
				demo: '<p class="connect-address">http://192.168.1.50:4000</p>',
				code: '<p class="connect-address">http://192.168.1.50:4000</p>'
			},
			{
				id: "toolbar",
				title: "Toolbar",
				sel: ".toolbar (+ .toolbar-note)",
				desc: "One row of controls over a list: a search box that takes whatever room is left, a tabs switch, a quiet count. On a narrow screen it wraps instead of squeezing the search box. It's only the layout: put it on a segment to get the box.",
				demo: '<div class="segment toolbar"><input type="text" placeholder="Search" aria-label="Search"><div class="tabs"><button class="tab-btn active">Modules</button><button class="tab-btn">Themes</button></div><span class="toolbar-note">9 items</span></div>',
				code: '<div class="segment toolbar">\n\t<input type="text" placeholder="Search">\n\t<div class="tabs">…</div>\n\t<span class="toolbar-note">9 items</span>\n</div>'
			},
			{
				id: "modal",
				title: "Pop-up (modal)",
				sel: ".modal-backdrop > .modal (.modal-head)",
				desc: "A centred panel over a dimmed, blurred screen, for a control that needs more room than its segment has (the font picker's results, the location search). Frosted glass like a segment (since v2): its fill, the tint, the light edge and the blur picked in Settings, plus a little shade and at least 16px of blur so what's behind never reads through. A .list inside it has no frame of its own. The backdrop covers the whole screen; give it the hidden attribute to hide it. At most 26em wide and 80% of the screen tall.",
				stage: 300,
				demo: '<div class="modal-backdrop"><div class="modal"><div class="modal-head"><h2>Choose a font</h2><button class="modal-close" aria-label="Close">&#10005;</button></div><input type="text" placeholder="Search" aria-label="Search fonts"><div class="list"><button type="button" class="font-row"><strong>Adamina</strong><span class="hint">serif</span></button></div></div></div>',
				code: '<div class="modal-backdrop" hidden>\n\t<div class="modal">\n\t\t<div class="modal-head">\n\t\t\t<h2>Title</h2>\n\t\t\t<button class="modal-close">&#10005;</button>\n\t\t</div>\n\t\t…\n\t</div>\n</div>',
				note: "It has to sit outside every segment (see --segment-blur above). Here it's kept inside its box; normally it covers the whole window."
			},
			{
				id: "dialog",
				base: "modal",
				title: "Question pop-up (confirmDialog, askDialog)",
				sel: ".modal (.dialog-text, .dialog-link, .buttons.dialog-buttons)",
				desc: "A question in a pop-up instead of the browser's own confirm() or prompt() box: a title, a line of text, and two buttons side by side. askDialog adds a box to type into and keeps its confirm button off until something is typed. Built by DIALOG_SCRIPT, which every page on the Default UI carries: <code>await confirmDialog({ title, text, confirm, danger })</code> answers true or false, <code>await askDialog({ title, text, placeholder, secret, confirm })</code> answers what was typed, or null. Either takes <code>link: { text, url }</code> for a small link under the text (.dialog-link), such as where to get an API key; only an https:// address becomes one.",
				stage: 260,
				demo: '<div class="modal-backdrop"><div class="modal"><h2>Delete this face?</h2><p class="dialog-text">Its widgets and settings go with it.</p><div class="buttons dialog-buttons"><button class="glass">Cancel</button><button class="glass glass-danger">Delete</button></div></div></div>',
				code: 'const sure = await confirmDialog({\n\ttitle: "Delete this face?",\n\ttext: "Its widgets and settings go with it.",\n\tconfirm: "Delete",\n\tdanger: true\n});',
				note: "Cancel, Escape and a click outside the panel are all a no. Cancel has the focus, so an Enter pressed out of habit is never the yes."
			},
			{
				id: "major-modal",
				base: "modal",
				title: "Major version pop-up",
				sel: ".modal.major-modal > .major-doc (.major-ours) · .major-actions (.major-why)",
				desc: "What a new major version changes: wider and taller than other pop-ups, the document scrolling inside it (<b>.major-doc</b>, with OmniCore's own part after a line, <b>.major-ours</b>), and Upgrade under it (<b>.major-actions</b>). <b>.major-why</b> says why Upgrade can't be pressed yet, on a phone.",
				stage: 260,
				demo: `<div class="modal-backdrop"><div class="modal major-modal"><h2>OmniCore 3</h2><div class="major-doc"><p>What's changing, and what to do first.</p><p class="major-ours">From OmniCore itself.</p></div><div class="major-actions"><button class="glass">Upgrade</button></div></div></div>`,
				code: "<div class=\"modal major-modal\">\n\t<h2>OmniCore 3</h2>\n\t<div class=\"major-doc\">…</div>\n\t<div class=\"major-actions\">\n\t\t<button class=\"glass is-off\" title=\"…\">Upgrade</button>\n\t\t<p class=\"hint major-why\">…</p>\n\t</div>\n</div>"
			},
			{
				id: "background-modal",
				base: "modal",
				title: "Background pop-up",
				sel: ".modal.modal-wide > .bg-preview (.bg-preview-colour, .bg-preview-card) · .bg-tabs · .bg-pane",
				desc: "Change background: a wider pop-up, a live preview with a piece of glass on it to judge the text by (<b>.bg-preview-card</b>), then Picture, Colour and Default (<b>.bg-tabs</b>, a pane each, <b>.bg-pane</b>). Set by the pop-up's script as the choice changes: the preview's colour (<code>--colour</code>) and the brightness a new picture starts at (<code>--preview-brightness</code>), and the glass as Auto would make it there: its fill, its tint with the Dim, its blur and its text colour (<code>--card-fill</code>, <code>--card-tint</code>, <code>--card-blur</code>, <code>--card-fg</code>).",
				stage: 440,
				demo: `<div class="modal-backdrop"><div class="modal modal-wide"><h2>Change background</h2><div class="bg-preview"><span class="bg-preview-colour" style="--colour:#24423b"></span><span class="bg-preview-card">Text on the glass</span></div><div class="tabs bg-tabs"><button type="button" class="tab-btn">Picture</button><button type="button" class="tab-btn active">Colour</button><button type="button" class="tab-btn">Default</button></div></div></div>`,
				code: "<div class=\"modal modal-wide\">\n\t<div class=\"bg-preview\">\n\t\t<span class=\"bg-preview-colour\"></span>\n\t\t<img alt=\"\" hidden>\n\t\t<span class=\"bg-preview-card\">Text on the glass</span>\n\t</div>\n\t<div class=\"tabs bg-tabs\">…</div>\n\t<div class=\"bg-pane\" data-bg-pane=\"picture\">…</div>\n</div>"
			},
			{
				id: "link-tile",
				base: "segment-clickable",
				title: "Link tile",
				sel: ".home-tile > svg · .tile-text",
				desc: "A whole box that is a link, with a big icon at the top and its name and a line under it at the foot: the Resources tab's Manage Faces, Installed Resources and Marketplace, and the General tab's Location, Network, Security and Factory reset. It glows on hover like any clickable box, and takes whatever room its place on the grid gives it (on the General tab, no taller than its row needs, so the tab stays only as tall as its boxes).",
				demo: `<div style="display:grid;grid-template-columns:1fr 1fr;gap:1em;max-width:36em"><a class="segment clickable home-tile" href="#link-tile"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg><span class="tile-text"><strong>Manage Faces</strong><span>Create, edit and remove dashboards</span></span></a></div>`,
				code: '<a class="segment clickable home-tile" href="/faces">\n\t<svg>…</svg>\n\t<span class="tile-text"><strong>Manage Faces</strong><span>Create, edit and remove dashboards</span></span>\n</a>\n\n// or let settings-home.js write it:\ntileHtml("/faces", "faces", "Manage Faces", "Create, edit and remove dashboards", "c4 row1")'
			},
			{
				id: "tile-off",
				base: "link-tile",
				title: "Tile that leads nowhere",
				sel: ".home-tile.home-tile-off",
				desc: "The same box when there's nowhere to go: a plain box, not a link, with its icon faded so it doesn't look like something to press, and its line saying why (the Network tile when OmniCore can't change the Wi-Fi).",
				demo: `<div style="display:grid;grid-template-columns:1fr 1fr;gap:1em;max-width:36em"><div class="segment home-tile home-tile-off"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 9a14 14 0 0 1 19 0"/><path d="M5.5 12.2a9.5 9.5 0 0 1 13 0"/><path d="M8.7 15.4a5 5 0 0 1 6.6 0"/><circle cx="12" cy="19" r="1.3" fill="currentColor" stroke="none"/></svg><span class="tile-text"><strong>Network</strong><span>This OmniCore can't change the server's Wi&#8209;Fi.</span></span></div></div>`,
				code: '<div class="segment home-tile home-tile-off">…</div>\n\n// or:\nstaticTileHtml("network", "Network", reason, "c2 row1")'
			},
			{
				id: "tile-danger",
				base: "link-tile",
				title: "Careful tile",
				sel: ".home-tile.tile-danger",
				desc: "A link tile for something that can't be taken back (Factory reset, on the General tab): its icon and name in the danger colour and a faint red glow round it all the time, so it reads as careful before anyone reads it. Pointed at, the glow grows, red rather than the usual white (the same red as a red glass button's).",
				demo: `<div style="display:grid;grid-template-columns:1fr 1fr;gap:1em;max-width:36em"><a class="segment clickable home-tile tile-danger" href="#tile-danger"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/></svg><span class="tile-text"><strong>Factory reset</strong><span>Erase everything and start again as new</span></span></a></div>`,
				code: '<a class="segment clickable home-tile tile-danger" href="/factory-reset">…</a>\n\n// or:\ntileHtml("/factory-reset", "reset", "Factory reset", "Erase everything and start again as new", "c2 row2 tile-danger")'
			},
			{
				id: "tile-slides",
				base: "link-tile",
				title: "Tile with pictures",
				sel: ".home-tile.has-slides > .tile-slides > img (+ .on)",
				desc: "A link tile with pictures filling it, crossfading one into the next (the one showing is <b>.on</b>), darkened towards the bottom so its name reads over any of them, with black text too. The Marketplace tile, with each registry's banner. <b>.has-slides</b> is only added once a picture has loaded, so a tile whose pictures never arrive looks like any other. Still with reduced motion.",
				demo: `<div style="display:grid;grid-template-columns:1fr 1fr;gap:1em;max-width:36em"><a class="segment clickable home-tile has-slides" href="#tile-slides"><span class="tile-slides" aria-hidden="true"><img class="on" alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 4 3'%3E%3Cdefs%3E%3ClinearGradient id='g' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23f2a65a'/%3E%3Cstop offset='.5' stop-color='%23b4476b'/%3E%3Cstop offset='1' stop-color='%231d4f7a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='4' height='3' fill='url(%23g)'/%3E%3C/svg%3E"></span><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg><span class="tile-text"><strong>Marketplace</strong><span>Modules and themes to install</span></span></a></div>`,
				code: '<a class="segment clickable home-tile has-slides" href="/marketplace">\n\t<span class="tile-slides" aria-hidden="true"><img class="on" src="…" alt=""><img src="…" alt=""></span>\n\t<svg>…</svg>\n\t<span class="tile-text">…</span>\n</a>'
			},
			{
				id: "facts",
				title: "Fact rows",
				sel: ".facts > .fact (.fact-label, .fact-value, .hint)",
				desc: "A label on the left and its value on the right, one fact under another with a line between them: the About tab, the Network page's Wi&#8209;Fi, a face's page. A <b>.hint</b> in a row goes under it, across the whole row. A face's facts use <b>.fact-label</b> and <b>.fact-value</b>, which puts the value in bold.",
				demo: `<div class="segment" style="max-width:26em"><div class="facts"><div class="fact"><span class="fact-label">Outport</span><span class="fact-value">4001</span></div><div class="fact"><span class="fact-label">Showing on</span><span class="fact-value">2 screens</span><span class="hint">OmniViews and browser tabs with this face open</span></div><div class="fact"><span>Version</span><span>OmniCore 2.0.0</span></div></div></div>`,
				code: '<div class="facts">\n\t<div class="fact"><span class="fact-label">Showing on</span><span class="fact-value">2 screens</span>\n\t\t<span class="hint">OmniViews and browser tabs with this face open</span></div>\n\t<div class="fact"><span>Version</span><span>OmniCore 2.0.0</span></div>\n</div>'
			},
			{
				id: "inset",
				title: "Inset strip",
				sel: ".inset > .inset-text (.inset-label, .inset-value .coords) · .inset > .glass",
				desc: "A value, not a control: a sunken strip in a box with a small label over the value, and maybe a small button at its end (the location detected, with Refresh; the font, with Change). <b>.coords</b> puts a place's coordinates a little apart, quieter.",
				demo: `<div class="inset" style="max-width:26em"><div class="inset-text"><div class="inset-label">CURRENTLY DETECTED</div><div class="inset-value">Regina<span class="coords">50.445, -104.619</span></div></div><button class="glass">Refresh</button></div>`,
				code: "<div class=\"inset\">\n\t<div class=\"inset-text\">\n\t\t<div class=\"inset-label\">FONT</div>\n\t\t<div class=\"inset-value\">System font</div>\n\t</div>\n\t<button class=\"glass\">Change</button>\n</div>"
			},
			{
				id: "major-box",
				base: "inset",
				title: "Major version box",
				sel: ".inset.major-box (.major-box-text, .major-box-go)",
				desc: "A new major version of OmniCore, at the top of the Updates box: an inset strip that's a button, glowing on hover, with what's new and an arrow. It opens the major version pop-up.",
				demo: `<button type="button" class="inset major-box" style="max-width:26em"><span class="major-box-text"><strong>OmniCore 3 is here!</strong><span>See what's changing</span></span><span class="major-box-go" aria-hidden="true">&#8250;</span></button>`,
				code: "<button type=\"button\" class=\"inset major-box\">\n\t<span class=\"major-box-text\"><strong>OmniCore 3 is here!</strong><span>…</span></span>\n\t<span class=\"major-box-go\">&rsaquo;</span>\n</button>"
			},
			{
				id: "location-layout",
				title: "The Location page",
				sel: "body.location-page · .location-layout · .location-column · .location-where · .place-column (.changing) · .place-search-summary · .place-search-full · .place-change · .place-results (.result.picked) · .place-change-end · .slide-in",
				desc: "Unreleased, after 2.0.2 (core/location-page.js). Three columns on one screen, nothing to scroll. Left (<b>.location-column</b>): the page's heading, then Where OmniCore is (<b>.location-where</b>), taking the rest of the column: the switch, Automatically | Set it myself, the place in an <b>.inset</b> (Rename at its end, when it's set by hand) and Change place or Look again, and what it's for at the bottom. Middle: the globe (see the next entry). Right (<b>.place-column</b>): Place search, and under it Change place (<b>.place-change</b>), which slides up from the bottom (<b>.slide-in</b>: 40px lower and see-through until its row opens) and folds Place search into a slim bar (<b>.place-column.changing</b>: <b>.place-search-full</b> fades out, <b>.place-search-summary</b>, its two services, fades in). The matches (<b>.place-results</b>) are rows of <b>.result</b>, the one picked <b>.picked</b>, with the credit under them; Enter coordinates and Cancel | Use this place sit at the bottom (<b>.place-change-end</b>). Portrait, narrow or short, it's one column that scrolls as any page does.",
				demo: `<div class="place-column changing" style="height:22em;max-width:22em"><div class="segment" id="place-search"><h2>Place search</h2><p class="place-search-summary">Open-Meteo, then Nominatim</p><div class="place-search-full"><p class="lede">Where a search for a city looks.</p></div></div><div class="segment place-change slide-in"><h2>Change place</h2><div class="search-row"><input type="text" value="Regina" aria-label="Search for a city"><button type="button" class="glass medium">Search</button></div><div class="place-results"><button type="button" class="result picked"><strong>Regina</strong><small>Saskatchewan, Canada · 50.445, -104.619</small></button></div><div class="place-change-end"><button type="button" class="glass glass-block" aria-pressed="false">Enter coordinates</button><div class="buttons"><button type="button" class="glass">Cancel</button><button type="button" class="glass">Use this place</button></div></div></div></div>`,
				code: '<body class="settings-page location-page">\n\t<div class="location-layout">\n\t\t<div class="location-column">\n\t\t\t<div class="segment">…</div>\n\t\t\t<div class="segment location-where">…</div>\n\t\t</div>\n\t\t<div class="globe-column">…</div>\n\t\t<div class="place-column">\n\t\t\t<div class="segment" id="place-search">\n\t\t\t\t<h2>Place search</h2>\n\t\t\t\t<p class="place-search-summary">Open-Meteo, then Nominatim</p>\n\t\t\t\t<div class="place-search-full">…</div>\n\t\t\t</div>\n\t\t\t<div class="segment place-change slide-in" inert>…</div>\n\t\t</div>\n\t</div>\n</body>'
			},
			{
				id: "globe",
				title: "The globe",
				sel: ".globe-column (.coords) · .globe-window · .globe-canvas · .globe-tag · .globe-city · .globe-country · .globe-coords · .coords-row; GLOBE_SCRIPT",
				desc: "Unreleased, after 2.0.2. The Location page's window onto a glass Earth (<b>.globe-window</b>), with its own deep space inside, so the globe never sits on the wallpaper: 80% opaque over a picture background, solid over a plain colour; a thin frame, an inner shadow and a glare across the pane make it glass. GLOBE_SCRIPT draws the globe in it (<b>.globe-canvas</b>): big, cut off by the window's sides and bottom, its edge curving across the top, the place 58% of the way down. It turns to a place, lights its country yellow (a light tint and a glowing gold outline), pings the place (a small bright dot sending out rings) and sways a little, all the time. Under it, the place's name and country (<b>.globe-tag</b>: <b>.globe-city</b>, <b>.globe-country</b>), a quarter bigger at the bottom, gliding to the top while the window is squeezed. Enter coordinates (<b>.globe-coords</b>: Latitude, Longitude and Show it on the globe, a <b>.coords-row</b>) slides in under the window and squeezes it from the bottom (<b>.globe-column.coords</b>, opened to <code>--coords-height</code>); the globe slides up with it (<code>--globe-shift</code>) and isn't drawn again until it has settled. The map is Natural Earth's and the drawing d3-geo's, both served by OmniCore (<code>/omni-ui/world-110m.json</code>, <code>/omni-ui/globe-lib.js</code>), so nothing is fetched from anywhere else. With reduced motion it doesn't turn, sway or ping. <code>OmniGlobe.mount(element)</code> returns <code>show(place)</code> (or <code>show(null, words)</code>), <code>squeeze(on, px)</code>, <code>countryAt(latitude, longitude)</code> and <code>ready</code>.",
				demo: `<div class="globe-window" style="height:12em;max-width:26em"><div class="globe-tag" style="--tag-y:7.5em;--tag-scale:1"><div class="globe-city">Regina</div><div class="globe-country">Canada</div></div></div>`,
				code: '<script src="/omni-ui/globe-lib.js"></script>\n<div class="globe-column">\n\t<div class="globe-window">\n\t\t<canvas class="globe-canvas" aria-hidden="true"></canvas>\n\t\t<div class="globe-tag" aria-live="polite"><div class="globe-city"></div><div class="globe-country"></div></div>\n\t</div>\n\t<div class="segment globe-coords slide-in" inert>\n\t\t<h2>Enter coordinates</h2>\n\t\t<div class="coords-row">…</div>\n\t</div>\n</div>\n\n<script>\n\tvar globe = OmniGlobe.mount(document.querySelector(".globe-window"));\n\tglobe.show({ name: "Regina", latitude: 50.445, longitude: -104.619 });\n</script>'
			},
			{
				id: "view-window",
				title: "View window",
				sel: ".view-window",
				desc: "Unreleased, 2.1.0. A framed pane onto something OmniCore shows you: a thin frame, an inner shadow and a glare across the glass, the same as the globe's window, with a dark inside of its own that never shows the wallpaper. The Advanced Editor's face sits in one.",
				demo: `<div class="view-window" style="height:9em;max-width:26em"></div>`,
				code: '<div class="view-window">\n\t…\n</div>'
			},
			{
				id: "face-editor",
				title: "The Advanced Editor",
				sel: "body.editor-page · .editor-shell · .editor-top · .editor-back · .editor-title · .editor-dirty · .editor-save · .editor-list-pane · .editor-list (.priority-row: .chosen, .off, .refused, .dragging) · .editor-row-name · .editor-window · .editor-frame · .editor-full · .editor-player · .editor-play · .editor-panel-pane · .editor-panel · .editor-sizes · .editor-shape · .editor-none · .editor-picked · .editor-module · .editor-move · .editor-hidden-pane · .editor-tray · .editor-chip · .editor-empty · .wizard-arrange · .editor-wait",
				desc: "Unreleased, 2.1.0. Where a face's widgets are arranged, sized and hidden (editor-page.js). The page doesn't scroll (<b>body.editor-page</b>): in the middle the face itself, the theme's own page drawing itself with placeholders (<b>.editor-frame</b>, opened with <code>?omnicore-edit</code>) in a <b>.view-window</b> (<b>.editor-window</b>), with Full screen in its corner (<b>.editor-full</b>) and, when the theme answers them, Play or Pause (<b>.editor-play</b>) between Previous and Next under it (<b>.editor-player</b>). Floating glass panes on its four edges (<b>.editor-shell</b>): on top (<b>.editor-top</b>) Back (<b>.editor-back</b>), the page's name with the face and theme (<b>.editor-title</b>), Not saved (<b>.editor-dirty</b>), Undo and Save (<b>.editor-save</b>); on the left (<b>.editor-list-pane</b>) the widgets in their order, drawn as the Info order's rows (<b>.editor-list</b>): grip, number, the name with its size as one button (<b>.editor-row-name</b>), and the arrows. A row is lit when it's picked (<b>.chosen</b>), faded when hidden (<b>.off</b>), follows <code>--drag-y</code> while dragged while the others slide by <code>--shift</code>, and says Can't go here (<b>.refused</b>) where the theme won't take it. On the right (<b>.editor-panel-pane</b>) the picked widget (<b>.editor-panel</b>: <b>.editor-picked</b>, <b>.editor-module</b>, its Size, drawn by the editor itself (the theme's sizes as buttons in <b>.editor-sizes</b>, each with a little box of its shape when the theme gives one, <b>.editor-shape</b>, <code>--w</code> and <code>--h</code> cells, or a slider), Hidden, then the theme's per-widget settings, drawn by the page as any settings are, then Move earlier and Move later in <b>.editor-move</b>), or <b>.editor-none</b>. Along the bottom (<b>.editor-hidden-pane</b>) the hidden ones, as <b>.editor-chip</b>s in <b>.editor-tray</b> (<b>.editor-empty</b> when there are none). Narrow or portrait screens stack it all, the face first, and the page scrolls. In Create Dashboard's Arrange step (<b>.wizard-arrange</b>) the same panes fill the step between the wizard's heading and its dock, with no top pane (Undo sits by the list) and <b>.editor-wait</b> in the window until the face being made is ready.",
				demo: `<div style="display:grid;grid-template-columns:9em 1fr;gap:0.6em;max-width:28em"><div class="segment" style="margin:0;padding:0.6em"><div class="editor-list"><div class="priority-row chosen"><span class="priority-rank">1</span><button class="priority-name editor-row-name"><span>Weather</span><small>Wide</small></button></div><div class="priority-row off"><span class="priority-rank">2</span><button class="priority-name editor-row-name"><span>Wallpaper</span><small>Hidden</small></button></div></div></div><div class="view-window editor-window" style="height:8em;position:relative"><div class="editor-player" style="position:absolute"><button class="glass editor-play">Play</button></div></div></div>`,
				code: '<body class="settings-page editor-page">\n<div class="editor-shell">\n\t<header class="segment editor-top">…</header>\n\t<nav class="segment editor-list-pane"><div class="editor-list">…</div></nav>\n\t<main class="view-window editor-window">\n\t\t<iframe class="editor-frame" src="…/?omnicore-edit"></iframe>\n\t\t<div class="editor-player">…</div>\n\t</main>\n\t<aside class="segment editor-panel-pane">…</aside>\n\t<footer class="segment editor-hidden-pane"><div class="editor-tray">…</div></footer>\n</div>'
			},
			{
				id: "saved-key",
				title: "Saved key row",
				sel: ".saved-key (.saved-key-text, .saved-key-buttons)",
				desc: "One saved key: the service, a quieter line under it, and its buttons at the end, with a line above it. The Saved keys box, on the General tab.",
				demo: `<div style="max-width:28em"><div class="saved-key"><div class="saved-key-text"><strong>GeoNames</strong><span>Username saved</span></div><div class="saved-key-buttons"><button class="glass">Change</button><button class="glass">Remove</button></div></div></div>`,
				code: "<div class=\"saved-key\">\n\t<div class=\"saved-key-text\"><strong>GeoNames</strong><span>Username saved</span></div>\n\t<div class=\"saved-key-buttons\">…</div>\n</div>"
			},
			{
				id: "release-notes",
				title: "Release notes",
				sel: ".release-notes > .notes-body > .notes-part > .changelog (h3, ul, li, p, strong, code)",
				desc: "The notes of a release, read inside their box: each part side by side when there's room (<b>.notes-part</b>), each scrolling on its own. On the About tab the box takes the room left under the boxes above it. A name written between backticks is drawn as code.",
				demo: `<div class="notes-body"><div class="notes-part"><h3>2.0.0</h3><div class="changelog"><h3>Added</h3><ul><li><strong>Frosted glass.</strong> Every box on OmniCore's pages, over the background.</li><li>A <code>qr</code> block can say what to print instead.</li></ul></div></div></div>`,
				code: "<div class=\"segment release-notes\">\n\t<div class=\"notes-body\">\n\t\t<div class=\"notes-part\"><h3>2.0.0</h3><div class=\"changelog\">…</div></div>\n\t</div>\n</div>"
			},
			{
				id: "about-box",
				base: "segment-clickable",
				title: "About box",
				sel: ".about-box > .about-box-head",
				desc: "The OmniCore box on the About tab: the whole box is a link to System info, its heading with an arrow at the end, then its facts.",
				demo: `<a class="segment clickable about-box" href="#about-box" style="max-width:24em"><div class="about-box-head"><h2>OmniCore</h2><span aria-hidden="true">&#8599;</span></div><div class="fact"><span>Version</span><span>OmniCore 2.0.0</span></div></a>`,
				code: "<a class=\"segment clickable about-box\" href=\"#\">\n\t<div class=\"about-box-head\"><h2>OmniCore</h2><svg>…</svg></div>\n\t<div class=\"fact\"><span>Version</span><span>…</span></div>\n</a>"
			},
			{
				id: "resource-facts",
				title: "Installed resource facts",
				sel: ".resource-facts · .resource-status (+ .good, .bad)",
				desc: "What's installed, in small quiet words under its name, side by side as there's room: its version, where it came from, and how current it is (<b>.resource-status</b>, green when up to date, red when something's wrong).",
				demo: `<div class="segment" style="max-width:26em"><h2>Weather</h2><div class="resource-facts"><span>v1.4.0</span><span>Omnia Registry</span><span class="resource-status good">Up to date</span></div></div>`,
				code: "<div class=\"resource-facts\">\n\t<span>v1.4.0</span>\n\t<span class=\"resource-status good\">Up to date</span>\n</div>"
			},
			{
				id: "backdrop-preview",
				title: "Background preview",
				sel: ".backdrop-stage > .backdrop-preview (+ .plain) > .preview-colour (+ .preview-default), .preview-kind · .corner-mark (.corner-mark-top-left, .corner-mark-bottom-right) · .change-label · .page-switches > .back-corner, .depth-switch",
				desc: "The Background box: what's behind the pages, drawn small (a picture, or a colour from <code>--colour</code>, or the Default, <b>.preview-default</b>), with what it is in its corner (<b>.preview-kind</b>) and the Back button drawn where it sits (<b>.corner-mark</b>). The whole preview is a button (<b>.backdrop-stage</b>): it dims on hover and says Change background (<b>.change-label</b>); on a touch screen a small Change sits in its corner instead. The two switches are in a small square box of their own at the end of the bottom row, with no title (<b>.page-switches</b>, since 2.0.0's Appearance tab; they were at the foot of Background and of Frosted glass, which made both too tall for their row): <b>.back-corner</b>, the Back button's (Top left or Bottom right, two halves the width of the box), and <b>.depth-switch</b> under it (Off or On), the same shape, spread over the box's height. Narrow, so their words are a little smaller and may wrap. In Getting Started the two go their own ways, each in a box like it: the Back button's under Background, whose preview shows its corner, and Depth's under Frosted glass, the thing it moves.",
				demo: `<div style="max-width:22em"><button type="button" class="backdrop-stage"><span class="backdrop-preview"><span class="preview-colour" style="--colour:#1e2a44"></span><span class="preview-kind">#1e2a44</span></span><span class="corner-mark corner-mark-bottom-right" aria-hidden="true">&#8592;</span><span class="change-label" aria-hidden="true">Change background</span></button></div>`,
				code: "<button type=\"button\" class=\"backdrop-stage\" aria-label=\"Change background\">\n\t<span class=\"backdrop-preview\">\n\t\t<span class=\"preview-colour\" style=\"--colour:#1e2a44\"></span>\n\t\t<span class=\"preview-kind\">#1e2a44</span>\n\t</span>\n\t<span class=\"corner-mark corner-mark-bottom-right\">&#8592;</span>\n\t<span class=\"change-label\">Change background</span>\n</button>",
				note: "A colour only the page knows comes in as a CSS variable on the element (<code>style=\"--colour:#1e2a44\"</code>), never as a style of its own."
			},
			{
				id: "glass-fields",
				title: "Glass fields",
				sel: ".glass-fields > .field (+ .wide-field)",
				desc: "The Frosted glass box's settings: two to a row (Blur and Tint strength, then Picture brightness and Dim), with a <b>.wide-field</b> taking a row of its own (the Tint colours). One to a row on a phone held upright.",
				demo: `<div class="glass-fields" style="max-width:30em"><div class="field"><label>Blur 20 px</label><input type="range" value="40"></div><div class="field"><label>Tint strength 12%</label><input type="range" value="30"></div></div>`,
				code: "<div class=\"glass-fields\">\n\t<div class=\"field wide-field\">…</div>\n\t<div class=\"field\">…</div>\n\t<div class=\"field\">…</div>\n</div>"
			}
		]
	},
	{
		id: "choices",
		title: "Choices and switches",
		intro: "Ways of picking something.",
		entries: [
			{
				id: "tabs",
				title: "Tabs",
				sel: ".tabs > .tab-btn (+ .active)",
				desc: "A pill of named options, one of them chosen. Use it when the options are named things (Dark / Light for notifications, Modules / Themes, the corner names), not a plain on and off. Often each option shows different settings underneath. A disabled one is faded.",
				demo: '<div class="tabs" data-demo-tabs><button class="tab-btn active">Dark</button><button class="tab-btn">Light</button><button class="tab-btn">Device</button></div>',
				code: '<div class="tabs">\n\t<button class="tab-btn active">Dark</button>\n\t<button class="tab-btn">Light</button>\n</div>',
				note: "Clicking works here. On a real page, the page's own script moves .active."
			},
			{
				id: "switch",
				title: "Toggle",
				sel: "input[type=checkbox] (role=\"switch\")",
				desc: "Every on/off choice on OmniCore's own pages, since the v2 test run: there are no checkboxes to tick. It's still a real checkbox underneath (so a keyboard, a screen reader and a form treat it as one), drawn as a glass track with a knob that slides across, green when on. Write role=\"switch\" on it so a screen reader says \"switch\". In an .option row it sits at the end, after the words. Different from tabs on purpose: a toggle is on or off; tabs are a choice between named things.",
				demo: '<label class="option" style="margin-bottom:8px"><span>Let OmniCore know where it is</span><input type="checkbox" role="switch" checked></label><label class="option" style="margin-bottom:0"><span>Off</span><input type="checkbox" role="switch"></label>',
				code: '<label class="option">\n\t<span>Let OmniCore know where it is</span>\n\t<input type="checkbox" role="switch" checked>\n</label>'
			},
			{
				id: "stepper",
				title: "Number stepper",
				sel: ".stepper",
				desc: "Minus, a number, plus: for a small number set one step at a time (text size). The two buttons are small glass buttons, and the browser's own little arrows are hidden since the buttons already do that job. Not a slider: a slider is for dragging through a smooth range.",
				demo: '<div class="stepper" data-demo-stepper><button class="glass" type="button" data-step="-1" aria-label="Smaller">&minus;</button><input type="number" value="16" min="10" max="30" aria-label="Text size"><button class="glass" type="button" data-step="1" aria-label="Bigger">+</button></div>',
				code: '<div class="stepper">\n\t<button class="glass">&minus;</button>\n\t<input type="number" value="16">\n\t<button class="glass">+</button>\n</div>'
			},
			{
				id: "widget-picker",
				title: "Widget type picker",
				sel: ".widget-picker > .widget-choice (+ .active, .widget-off)",
				desc: "A grid with one button per widget type a module offers (Month View, Agenda View…), at the top of its settings. Shaped like the option rows so it reads as part of the same form. Only shown when a module actually offers a choice.",
				demo: '<div class="widget-picker"><button class="widget-choice active" type="button"><strong>Month View</strong><small>A full month grid</small></button><button class="widget-choice" type="button"><strong>Agenda View</strong><small>A list of upcoming events</small></button></div>',
				code: '<div class="widget-picker">\n\t<button class="widget-choice active">\n\t\t<strong>Month View</strong><small>…</small>\n\t</button>\n</div>',
				note: ".widget-off hides a setting that belongs to a widget type other than the one picked. It's a class rather than a style, so it can't fight with a setting hidden for another reason (showWhen)."
			},
			{
				id: "option",
				title: "Option row",
				sel: ".option",
				desc: "A bordered row holding a radio button and its words, or words and a toggle at the end; the whole row can be clicked. A stack of radio rows is a pick-one.",
				demo: '<label class="option"><input type="radio" name="demo-option" checked> Automatic</label><label class="option" style="margin-bottom:0"><input type="radio" name="demo-option"> Set it myself</label>',
				code: '<label class="option"><input type="radio" name="o"> Automatic</label>'
			},
			{
				id: "mode-previews",
				title: "Mode previews",
				sel: ".mode-previews (+ .narrow-previews) > .mode-preview (+ .active) > .mode-screen (+ .note-dark, .note-light) > .line (+ .head, .mid) · .mode-preview-label",
				desc: "A choice made by looking: a few little screens rather than a switch, each showing what it is, the one picked with a stronger edge (<b>.active</b>). A screen is a notification's colour (<b>.note-dark</b>, <b>.note-light</b>), with lines of \"text\" on it: a heading line, then fainter ones. <b>.narrow-previews</b> keeps them the size they are in a half-width box. On a face's page, for its notifications.",
				demo: `<div class="mode-previews narrow-previews"><div class="mode-preview active" role="button" tabindex="0"><div class="mode-screen note-dark"><span class="line head"></span><span class="line"></span></div><div class="mode-preview-label">Dark</div></div><div class="mode-preview" role="button" tabindex="0"><div class="mode-screen note-light"><span class="line head"></span><span class="line"></span></div><div class="mode-preview-label">Light</div></div></div>`,
				code: "<div class=\"mode-previews\">\n\t<div class=\"mode-preview active\" role=\"button\" tabindex=\"0\">\n\t\t<div class=\"mode-screen note-dark\"><span class=\"line head\"></span><span class=\"line\"></span></div>\n\t\t<div class=\"mode-preview-label\">Dark</div>\n\t</div>\n\t…\n</div>"
			},
			{
				id: "tint-chips",
				title: "Tint chips",
				sel: ".tint-chips > .tint-chip (+ .active, .tint-custom) > .tint-swatch",
				desc: "Pick-one chips: a word (None, or Dominant and Vibrant with their colour) or a colour (<b>.tint-swatch</b>, its colour <code>--colour</code>), the one picked edged in the text colour (<b>.active</b>). <b>.tint-custom</b> is the browser's own colour box, made round, for any colour.",
				demo: `<div class="tint-chips"><button type="button" class="tint-chip active"><span>None</span></button><button type="button" class="tint-chip"><span class="tint-swatch" style="--colour:#274654"></span><span>Dominant</span></button><button type="button" class="tint-chip"><span class="tint-swatch" style="--colour:#fe6e1f"></span><span>Vibrant</span></button><button type="button" class="tint-chip" aria-label="Blue"><span class="tint-swatch" style="--colour:#5b8def"></span></button><button type="button" class="tint-chip" aria-label="Rose"><span class="tint-swatch" style="--colour:#e46a8f"></span></button><label class="tint-chip tint-custom" title="Pick a colour"><input type="color" value="#37393e"></label></div>`,
				code: "<div class=\"tint-chips\">\n\t<button type=\"button\" class=\"tint-chip active\"><span>None</span></button>\n\t<button type=\"button\" class=\"tint-chip\" aria-label=\"Blue\"><span class=\"tint-swatch\" style=\"--colour:#5b8def\"></span></button>\n\t<label class=\"tint-chip tint-custom\"><input type=\"color\"></label>\n</div>"
			},
			{
				id: "colour-wheel",
				title: "Colour wheel",
				sel: ".wheel-row > .wheel > canvas, .wheel-knob · .wheel-side · .swatches > .swatch · .modal.colour-dialog",
				desc: "OmniCore's own colour wheel, the same on every device: drag or use the arrow keys, the knob where the colour is (<code>--knob-x</code>, <code>--knob-y</code>, <code>--colour</code>), the wheel darker as Brightness goes down (<code>--brightness</code>). Beside it (<b>.wheel-side</b>), the Brightness slider, a box for a code, and a few ready-made colours (<b>.swatch</b>, each its <code>--colour</code>). Unreleased, after 2.0.2: it's also what every colour box opens, in a pop-up (<b>.modal.colour-dialog</b>, pickColour in DIALOG_SCRIPT), instead of the browser's own picker: a click, Enter or Space on any <code>input[type=color]</code>. There the ready-made colours are the setting's own <code>swatches</code>, the colour box follows the wheel as it moves (so a live preview does too), Done keeps the colour and Cancel puts back what was there.",
				demo: `<div class="swatches"><button type="button" class="swatch" style="--colour:#0f1115" aria-label="#0f1115"></button><button type="button" class="swatch" style="--colour:#1e2a44" aria-label="#1e2a44"></button><button type="button" class="swatch" style="--colour:#24423b" aria-label="#24423b"></button><button type="button" class="swatch" style="--colour:#eedec5" aria-label="#eedec5"></button></div>`,
				code: "<div class=\"wheel-row\">\n\t<div class=\"wheel\" tabindex=\"0\" role=\"slider\"><canvas></canvas><span class=\"wheel-knob\"></span></div>\n\t<div class=\"wheel-side\">…<div class=\"swatches\"><button class=\"swatch\" style=\"--colour:#1e2a44\"></button></div></div>\n</div>\n\n// the script moves the knob:\nknob.style.setProperty(\"--knob-x\", \"62%\");"
			},
			{
				id: "auto-toggle",
				title: "Auto, and a slider it leaves alone",
				sel: ".auto-switch · .slider-head > .badge.badge-button · .glass-warning",
				desc: "The Frosted glass box's one Auto (<b>.auto-switch</b>, a switch with its word, in the box's head), and each slider's label with what's at the other end of its line (<b>.slider-head</b>): a Pinned badge when the slider was moved by hand, so Auto leaves it alone. The badge is a button (<b>.badge-button</b>): pressed, Auto may move that slider again. A note when the text may be hard to read (<b>.glass-warning</b>, in the text colour), in the Appearance tab's saving box.",
				demo: `<div class="field" style="max-width:24em;margin:0"><div class="slider-head"><label>Dim 23%</label><button type="button" class="badge badge-button">Pinned</button></div><input type="range" value="23"></div><label class="auto-switch"><span>Auto</span><input type="checkbox" role="switch" checked></label>`,
				code: "<label class=\"auto-switch\"><span>Auto</span><input type=\"checkbox\" role=\"switch\" id=\"glass-auto\"></label>\n\n<div class=\"slider-head\">\n\t<label for=\"dim\">Dim <span class=\"muted\">23%</span></label>\n\t<button type=\"button\" class=\"badge badge-button\">Pinned</button>\n</div>"
			}
		]
	},
	{
		id: "forms",
		title: "Form fields",
		intro: "Boxes to type into, and the pieces around them.",
		entries: [
			{
				id: "field",
				title: "Field",
				sel: ".field",
				desc: "A label, the box, and an optional note under it, with space below. The basic unit of every form.",
				demo: '<div class="field" style="margin:0"><label>Server name</label><input type="text" value="Omnia"><div class="help">Shown in the browser tab.</div></div>',
				code: '<div class="field">\n\t<label>Server name</label>\n\t<input type="text">\n\t<div class="help">A note.</div>\n</div>'
			},
			{
				id: "field-pair",
				base: "field",
				title: "Two fields side by side",
				sel: ".field.pair",
				desc: "Two fields sharing a row, each half of it: Latitude and Longitude.",
				demo: `<div class="field pair" style="max-width:26em;margin:0"><div><label>Latitude</label><input type="number" value="50.445"></div><div><label>Longitude</label><input type="number" value="-104.619"></div></div>`,
				code: "<div class=\"field pair\">\n\t<div><label>Latitude</label><input type=\"number\"></div>\n\t<div><label>Longitude</label><input type=\"number\"></div>\n</div>"
			},
			{
				id: "type-head",
				title: "Heading with a control",
				sel: ".type-head > .type-head-text · .type-row",
				desc: "A box's heading and its note on the left and a control on the right (Typography's size stepper), and underneath a row of what follows (<b>.type-row</b>: two strips side by side, Font colour's and the font's). On a narrow screen the control drops under the note rather than squeezing it, and the strip under the buttons.",
				demo: `<div class="type-head" style="max-width:30em"><div class="type-head-text"><h2 style="margin:0">Typography</h2><p class="hint">Dashboards are unaffected.</p></div><div class="stepper"><button class="glass" aria-label="Smaller">&minus;</button><input type="number" value="16"><span class="unit">px</span><button class="glass" aria-label="Bigger">+</button></div></div>`,
				code: "<div class=\"type-head\">\n\t<div class=\"type-head-text\"><h2>Typography</h2><p class=\"hint\">…</p></div>\n\t<div class=\"stepper\">…</div>\n</div>\n<div class=\"type-row\">\n\t<div class=\"inset\">…COLOUR…</div>\n\t<div class=\"inset\">…FONT…</div>\n</div>"
			},
			{
				id: "tab-actions",
				title: "Saving a tab",
				sel: ".tab-actions · .buttons.keeps-room > .row-note",
				desc: "A tab's saving box (the Appearance tab's), with no heading: on the Appearance tab, first an inset strip naming the appearance profile this device uses, with a Profiles button that opens the Profiles pop-up (a .list.tight of .item rows: Use, Rename, Make default, Export, Delete; Import an .ocap and New profile under it). Then a line saying whether everything on the tab is saved, a warning when there's one, and Cancel and Save (a <b>.buttons.to-end</b> row) at its bottom right, there only while something isn't saved. Their row keeps its room while it's hidden (<b>.keeps-room</b>: unseen, can't be pressed), so the box never changes height and the tab's rows never reshape. Everything on the tab shows at once; nothing is kept until Save, and Cancel, or leaving the page, puts it back. Its height never changes with what it says. The line saying whether it's all saved (<b>.row-note</b>) is a line of its own at the top of the row, with Cancel and Save side by side under it at the end, whatever the box's width (beside them, a narrow box wrapped Save under Cancel).",
				demo: '<div class="segment tab-actions" style="max-width:26em"><div class="buttons to-end"><p class="hint row-note">Not saved yet. Cancel, or leaving this page, puts it back.</p><button type="button" class="btn-glossy btn-glossy-neutral">Cancel</button><button type="button" class="btn-glossy btn-glossy-green">Save</button></div></div>',
				code: '<div class="segment c3 row2 tab-actions">\n\t<div class="inset">…PROFILE ON THIS DEVICE…<button class="glass">Profiles</button></div>\n\t<p class="help glass-warning" hidden></p>\n\t<div class="buttons to-end keeps-room" hidden>\n\t\t<p class="hint row-note" id="appearance-state">Everything on this tab is saved.</p>\n\t\t<span class="status"></span>\n\t\t<button class="btn-glossy btn-glossy-neutral">Cancel</button>\n\t\t<button class="btn-glossy btn-glossy-green">Save</button>\n\t</div>\n</div>'
			},
			{
				id: "font-swatches",
				title: "Picked by how it looks",
				sel: ".font-swatches (.on-colour) > .font-swatch (+ .white-text, .black-text, .active); :root.font-white, :root.font-black",
				desc: "Font colour, on the Appearance tab, in a strip like the font's: two choices, \"Aa\" in white and in black, each on a piece of the background through the real glass (its fill, then the tint with the Dim, the picture at its brightness), so it shows how that colour reads before it's picked. Once one is picked, the page puts <code>.font-white</code> or <code>.font-black</code> on <code>&lt;html&gt;</code> and it shows at once, from the stylesheet: over a picture or a colour the text's own colours follow (the text, its grey, a red or green word) and nothing made of glass changes; on the Default background the whole page follows, black with white text or Beige Cream with black text, since that's what the font colour picks there (since 2.0.0, when Light and Dark mode went away). The background comes as <code>--swatch-picture</code> (a picture's address, a colour, or on the Default background each choice's own colour); the glass from the page's own variables, so the choices follow the sliders as they move. The one picked has a ring in the text's colour.",
				demo: `<div class="inset" style="max-width:24em"><div class="inset-text"><div class="inset-label">COLOUR</div><div class="inset-value">White</div></div><div class="font-swatches"><button type="button" class="font-swatch white-text active" style="--swatch-picture:linear-gradient(135deg,#3a6df0,#f2a65a)"><span>Aa</span></button><button type="button" class="font-swatch black-text" style="--swatch-picture:linear-gradient(135deg,#3a6df0,#f2a65a)"><span>Aa</span></button></div></div>`,
				code: "<div class=\"font-swatches\" role=\"group\" aria-label=\"Font colour\">\n\t<button type=\"button\" class=\"font-swatch white-text active\" style=\"--swatch-picture:url('/backdrop/…')\"><span>Aa</span></button>\n\t<button type=\"button\" class=\"font-swatch black-text\" style=\"--swatch-picture:url('/backdrop/…')\"><span>Aa</span></button>\n</div>"
			},
			{
				id: "location-manual",
				title: "Boxes that open under a choice",
				sel: ".location-manual",
				desc: "Fields that only belong to one choice, shown under it once it's picked, with a little room above: the location's own boxes under Set it myself.",
				demo: `<div class="location-manual" style="max-width:26em"><div class="field" style="margin:0"><label>Place name</label><input type="text" placeholder="Home"></div></div>`,
				code: "<div class=\"location-manual\" hidden>\n\t<div class=\"field\">…</div>\n</div>"
			},
			{
				id: "reveal",
				title: "Settings that come and go",
				sel: "[hidden].leaving; omniReveal(), omniAppear()",
				desc: "Unreleased, after 2.0.2. A setting that only shows for some value of another (<code>showWhen</code>) grows into place when it appears: its height, its spacing and its look open up together in about a quarter of a second, with a small drop from above. When it goes it shrinks away, a little quicker. A whole box on a theme page only fades (the boxes left empty fade first, then the columns are laid out again, then boxes coming back fade in at their places). Nothing moves while a page draws its first state, or with reduced motion turned on. <code>omniReveal(element, show, animate, fade)</code> in the shared controls script does it for every Settings page, the wizard and widget pages; it sets <code>hidden</code> at once, so anything that checks it sees the new state straight away, and keeps a leaving one drawn (<code>.leaving</code>) until it has gone. <code>omniAppear(element, fade)</code> plays only the arrival.",
				demo: `<div style="max-width:22em"><div class="field"><label>Background</label><select aria-label="Background"><option>Solid colour</option><option selected>Gradient</option></select></div><div class="field"><label>Direction</label><input type="text" value="Top left to bottom right" aria-label="Direction"></div></div>`,
				code: "<div class=\"field\" data-when-key=\"background\" data-when-is=\"Gradient\">…</div>\n\n<script>\n\tomniReveal(field, shouldShow, true);\n</script>"
			},
			{
				id: "number-field",
				base: "field",
				title: "A number to send",
				sel: ".field.number-field",
				desc: "On an Inport's page: a plain box (not a button, so no glow) holding its label, a big box to type a number in, and its own button to send it.",
				demo: `<div class="field segment number-field" style="max-width:16em;margin:0"><label>Brightness</label><input type="number" placeholder="0 to 100"><button class="glass">Set</button></div>`,
				code: "<div class=\"field segment number-field\">\n\t<label for=\"field-level\">Brightness</label>\n\t<input id=\"field-level\" type=\"number\">\n\t<button class=\"glass\">Set</button>\n</div>"
			},
			{
				id: "inputs",
				title: "Text, address, number, password and drop-down",
				sel: "input[type=text | url | number | password], select",
				desc: "All five look the same: full width, glass fill, a thin border, rounded corners. A drop-down's list is given the page's colours too; left alone, the browser draws it white on white with white text. Unreleased, after 2.0.2: with a mouse, in Chrome and Edge 135 and newer (<code>appearance: base-select</code>), the drop-down is drawn by the page: a chevron that turns over while it's open, and a list that is a pane of the pop-ups' frosted glass, dropping a few pixels into place, with rounded rows lit under the mouse and a green tick by the one picked. On a touch screen the phone's own picker stays (it's easier to use there), and Firefox keeps its plain list.",
				demo: '<div class="field"><input type="text" placeholder="Text" aria-label="Text"></div><div class="field"><input type="url" placeholder="https://address" aria-label="Address"></div><div class="field"><input type="number" value="42" aria-label="Number"></div><div class="field"><input type="password" value="secret" aria-label="Password"></div><select aria-label="Drop-down"><option>Choice A</option><option>Choice B</option></select>',
				code: '<input type="text">\n<input type="url">\n<input type="number">\n<input type="password">\n<select><option>…</option></select>'
			},
			{
				id: "form-stack",
				title: "Form stack",
				sel: ".form-stack .switch-row",
				desc: "A form's labels, boxes and buttons one under another, evenly spaced, with its boxes as wide as the form: a pop-up's form, or a password asked for under a list. A .switch-row is a label with its switch at the end of the same line. Buttons under it go in a .buttons row.",
				demo: '<form class="form-stack" style="max-width:20em"><div class="switch-row"><label for="demo-auto">Join automatically</label><input type="checkbox" role="switch" id="demo-auto" checked></div><label for="demo-pass">Password</label><input type="password" id="demo-pass"><div class="buttons"><button type="button" class="glass">Join</button><button type="button" class="glass">Cancel</button></div></form>',
				code: '<form class="form-stack">\n\t<div class="switch-row"><label>Join automatically</label><input type="checkbox" role="switch"></div>\n\t<label>Password</label>\n\t<input type="password">\n\t<div class="buttons"><button class="glass">Join</button><button class="glass">Cancel</button></div>\n</form>'
			},
			{
				id: "form-stack-centred",
				title: "Centred stack",
				base: "form-stack",
				sel: ".form-stack.centred",
				desc: "A form stack with everything centred, one thing under another: a code to scan, a line under it, and a button (Manual Setup's OmniSync view). Its lines of text keep to a readable width.",
				demo: '<div class="form-stack centred" style="max-width:22em"><h2>Set up with OmniSync</h2><div class="qr-box" style="width:6em;margin:0"><svg viewBox="0 0 10 10" style="background:#fff"><rect x="1" y="1" width="3" height="3"/><rect x="6" y="1" width="3" height="3"/><rect x="1" y="6" width="3" height="3"/></svg></div><p class="muted">Open OmniSync on your phone and scan this code.</p><button type="button" class="glass">Set up manually</button></div>',
				code: '<section class="form-stack centred">\n\t<h2>Set up with OmniSync</h2>\n\t<div class="qr-box">…</div>\n\t<p class="muted">…</p>\n\t<button class="glass">Set up manually</button>\n</section>'
			},
			{
				id: "unit-row",
				title: "Number with its unit",
				sel: ".unit-row, .unit",
				desc: "A number box only as wide as a number needs, with its unit beside it on the same line: “Refresh every [ 10 ] minutes”. A setting asks for it with \"unit\"; a module's refreshMinutes always gets “minutes”.",
				demo: '<div class="field"><label>Refresh every</label><div class="unit-row"><input type="number" value="10" min="1" aria-label="Minutes"><span class="unit">minutes</span></div></div>',
				code: '<div class="unit-row">\n\t<input type="number" min="1">\n\t<span class="unit">minutes</span>\n</div>'
			},
			{
				id: "password-field",
				title: "Password box",
				sel: ".password-field",
				desc: "Wraps a password box and puts the Show / Hide button inside its right end, with room kept on the right so typing never runs under the button.",
				demo: passwordSample('placeholder="Password" aria-label="Password"'),
				code: 'passwordField(\'<input type="password" id="pw">\')'
			},
			{
				id: "pin-dial",
				title: "PIN dial",
				sel: ".pin-dial (+ .pin-wrong, .pin-busy) > .pin-lock > .pin-ring > .pin-num · .pin-pointer · .pin-face > .pin-digit (+ .shown), .pin-cursor, .pin-input · .pin-rows > .pin-row (+ .current) > .pin-row-label, .pin-lights > .pin-light (+ .on, .current) · .pin-forgot · .modal.pin-modal",
				desc: "Wherever OmniCore asks for the admin PIN: a dial like a rotating combination lock. The PIN is typed into the middle (<b>.pin-face</b>, where the line is, <b>.pin-cursor</b>): each digit shows there large for a moment (<b>.pin-digit.shown</b>) and goes into the next light. The ring (<b>.pin-ring</b>, its numbers 0 to 9 clockwise) turns to each digit under the fixed pointer, the short way round, through <code>--turn</code>; it's only for show and can't be turned by hand. The lights: green for a digit entered (<b>.on</b>), yellow for one to come, the next one bigger (<b>.current</b>), all red for a wrong PIN (<b>.pin-wrong</b>, with a little shake), then they clear. Backspace takes the last digit back; the arrow keys do nothing. The PIN is checked as soon as its last digit is in. Where a new PIN is made there are two rows, each named (<b>.pin-row-label</b>: the PIN, then the same again). <b>.pin-forgot</b> is Forgot PIN?, which opens a pop-up (<b>.pin-modal</b>) asking 3 of the 5 recovery questions. Drawn by PIN_SCRIPT (<code>OmniPin.mount</code>, <code>OmniPin.ask</code> for a pop-up) into <code>pinDial(id)</code>'s empty box.",
				demo: `<div class="pin-dial" style="--pin-size:12em"><div class="pin-lock"><div class="pin-ring" style="--turn:-72deg"><span class="pin-num" style="--at:0">0</span><span class="pin-num" style="--at:1">1</span><span class="pin-num" style="--at:2">2</span><span class="pin-num" style="--at:3">3</span><span class="pin-num" style="--at:4">4</span><span class="pin-num" style="--at:5">5</span><span class="pin-num" style="--at:6">6</span><span class="pin-num" style="--at:7">7</span><span class="pin-num" style="--at:8">8</span><span class="pin-num" style="--at:9">9</span></div><span class="pin-pointer"></span><div class="pin-face"><span class="pin-digit shown">2</span><span class="pin-cursor"></span></div></div><div class="pin-rows"><div class="pin-row current"><span class="pin-row-label">PIN</span><span class="pin-lights"><span class="pin-light on"></span><span class="pin-light on"></span><span class="pin-light current"></span><span class="pin-light"></span></span></div></div><p class="status"></p><button type="button" class="glass small pin-forgot">Forgot PIN?</button></div>`,
				code: 'pinDial("sign-in-dial")\n\n// then, in the page\'s script:\nOmniPin.mount(document.getElementById("sign-in-dial"), {\n\tforgot: true,\n\tonPin: async function (pin) { /* nothing when it worked, or why not */ }\n});',
				note: "The one element in the central theme with a look of its own: brushed and polished metal, like a real lock, the same whatever the background or the font colour, lights that are always green, yellow and red, and fonts of its own whatever font is picked: Antonio on the ring and Bebas Neue in the middle, tall narrow numbers like an old car's gauges (their digits only, in core/fonts/, under the SIL Open Font License). It's still the central theme's: kept in ui-theme.js and described here."
			},
			{
				id: "recovery-questions",
				title: "Recovery questions",
				sel: ".recovery-questions (+ .recovery-grid) > .recovery-question > .recovery-own, .recovery-answer",
				desc: "The five recovery questions, for a forgotten PIN (<code>OmniPin.questions</code>): each a question picked from OmniCore's list or written (Write my own question), and its answer. In Settings, an answer left empty keeps the one it had. Forgot PIN? uses the same rows for the three it asks. On a screen wider than it is tall (<b>.recovery-grid</b>), each question is a row: its number, the question (one being written, <b>.recovery-own</b>, under it) and the answer (<b>.recovery-answer</b>), so five fit without scrolling.",
				demo: '<div class="recovery-questions" style="max-width:24em"><div class="recovery-question"><label>Question 1</label><select aria-label="Question 1"><option>What was the name of your first pet?</option><option>Write my own question</option></select><input type="text" placeholder="Answer" aria-label="Answer 1"></div></div>',
				code: 'OmniPin.questions(document.getElementById("questions"), { list: QUESTION_LIST })'
			},
			{
				id: "checkbox-color",
				title: "Slider and colour picker",
				sel: "input[type=range], input[type=color]",
				desc: "A slider is a thin glass track, filled up to a round knob that glows when it's pointed at or held. The filled part follows --fill, which CONTROLS_SCRIPT keeps up to date (a script that sets a slider's value calls omniFillRanges() after). The colour picker is full width and 46px tall, with the glass fill.",
				demo: '<input type="range" min="0" max="100" value="60" style="--fill:60%;margin-bottom:1em" aria-label="A slider"><input type="color" value="#4a90e2" aria-label="Colour">',
				code: '<input type="range" min="0" max="40" value="20">\n<input type="color" value="#4a90e2">'
			},
			{
				id: "slider-words",
				title: "Slider setting, with words",
				sel: ".slider-field · .slider-words",
				desc: "What a module's or theme's <code>\"type\": \"slider\"</code> setting draws (core/slider-field.js), in the admin face and the setup wizards alike: the slider, with its <code>labels</code> written under the track (<b>.slider-words</b>) and no number anywhere. The words are spread evenly: the first under the left end, the last under the right end, any others between, each at its place (<code>--at</code>, 0% to 100%) and pulled back by the same share of its own width, so a middle word is centred. The setting keeps a whole number from 0 to 100 that the user never sees. A screen reader is told the word nearest the knob (<code>aria-valuetext</code>, which CONTROLS_SCRIPT keeps up to date from <code>data-words</code>).",
				demo: '<div class="field" style="max-width:24em;margin:0"><label>Auto Scroll Speed</label><div class="slider-field"><input type="range" min="0" max="100" step="1" value="50" style="--fill:50%" data-words=\'["Slower","Slow","Fast"]\' aria-valuetext="Slow" aria-label="Auto Scroll Speed"><div class="slider-words" aria-hidden="true"><span style="--at:0%">Slower</span><span style="--at:50%">Slow</span><span style="--at:100%">Fast</span></div></div></div>',
				code: '// in a settings.json\n{ "key": "speed", "label": "Auto Scroll Speed", "type": "slider",\n  "labels": ["Slower", "Slow", "Fast"], "default": 50 }\n\n// what it draws\n<div class="slider-field">\n\t<input type="range" min="0" max="100" step="1" value="50" data-type="slider" data-words=\'["Slower","Slow","Fast"]\'>\n\t<div class="slider-words" aria-hidden="true">\n\t\t<span style="--at:0%">Slower</span><span style="--at:50%">Slow</span><span style="--at:100%">Fast</span>\n\t</div>\n</div>'
			},
			{
				id: "brightness-field",
				title: "Brightness setting",
				sel: ".brightness-field · .brightness-reading",
				desc: "What a module's or theme's <code>\"type\": \"brightness\"</code> setting draws (core/brightness-field.js), in the admin face and the setup wizards alike: the same control as Picture brightness on the Appearance tab. The setting's name sits in a <b>.slider-head</b> with its reading beside it (<b>.brightness-reading</b>: Original, or how much darker or brighter), and the slider runs from 50% darker to 50% brighter under them. The setting keeps a whole number from -50 to 50, Original being 0. CONTROLS_SCRIPT rewrites the reading, and <code>aria-valuetext</code>, as the knob moves. The form leaves out the usual label above it, since the name is in the control.",
				demo: '<div class="field" style="max-width:24em;margin:0"><div class="brightness-field"><div class="slider-head"><label>Wallpaper brightness <span class="muted brightness-reading">20% darker</span></label></div><input type="range" min="-50" max="50" step="1" value="-20" style="--fill:30%" data-type="brightness" aria-label="Wallpaper brightness" aria-valuetext="20% darker"></div></div>',
				code: '// in a settings.json\n{ "key": "wallpaperBrightness", "label": "Wallpaper brightness", "type": "brightness" }\n\n// what it draws\n<div class="brightness-field">\n\t<div class="slider-head"><label>Wallpaper brightness <span class="muted brightness-reading">Original</span></label></div>\n\t<input type="range" min="-50" max="50" step="1" value="0" data-type="brightness">\n</div>'
			},
			{
				id: "direction-field",
				title: "Direction setting",
				sel: ".direction-field · .direction-reading · .direction-dial (.dragging) · .direction-knob",
				desc: "Unreleased, after 2.0.2. What a module's or theme's <code>\"type\": \"direction\"</code> setting draws (core/direction-field.js): which way a gradient runs. The name sits in a <b>.slider-head</b> with the direction in words beside it (<b>.direction-reading</b>: one of eight, like \"Top left to bottom right\", or the degrees in between). Under them, a round dial (<b>.direction-dial</b>) filled with the gradient itself, running at <code>--angle</code> from <code>--dial-from</code> to <code>--dial-to</code>: the setting's two colour settings when its <code>colours</code> names them, otherwise the glass's own white. Eight ticks round its edge mark the compass directions. The knob (<b>.direction-knob</b>) sits on the edge where the gradient runs to. Drag it round, or click where it should go: it snaps to a compass direction within 8° of one. The arrow keys step 45° (Shift with them, 1°). The setting keeps whole degrees from 0 to 359, counted as CSS's <code>linear-gradient()</code> counts them (0 runs bottom to top, 90 left to right, 180, the default, top to bottom). CONTROLS_SCRIPT runs the dial.",
				demo: '<div class="field" style="max-width:24em;margin:0"><div class="direction-field"><div class="slider-head"><label>Direction <span class="muted direction-reading">Top left to bottom right</span></label></div><div class="direction-dial" role="slider" tabindex="0" aria-label="Direction" aria-valuemin="0" aria-valuemax="359" aria-valuenow="135" aria-valuetext="Top left to bottom right" style="--angle:135deg;--dial-from:#1d1d1d;--dial-to:#0078d7"><span class="direction-knob" aria-hidden="true"></span></div></div></div>',
				code: '// in a settings.json\n{ "key": "gradientDirection", "label": "Direction", "type": "direction",\n  "default": 135, "colours": ["backgroundColor", "backgroundColor2"] }\n\n// what it draws\n<div class="direction-field">\n\t<div class="slider-head"><label>Direction <span class="muted direction-reading">Top left to bottom right</span></label></div>\n\t<div class="direction-dial" role="slider" tabindex="0" data-colours="backgroundColor|backgroundColor2" style="--angle:135deg">\n\t\t<span class="direction-knob" aria-hidden="true"></span>\n\t</div>\n\t<input type="hidden" data-type="direction" value="135">\n</div>'
			},
			{
				id: "picture-field",
				title: "Picture setting",
				sel: ".picture-field (.has-picture) · .picture-frame · .picture-shown · .picture-none · .picture-said",
				desc: "Unreleased, after 2.0.2. What a theme's <code>\"type\": \"picture\"</code> setting draws on a face's theme page (core/picture-field.js): a picture of your own. The picture small, in the shape of a screen (<b>.picture-frame</b>, 16:9, the picture <b>.picture-shown</b> covering it), or \"No picture yet\" (<b>.picture-none</b>), with Choose a picture (Choose another, once there's one) and Remove under it. <b>.has-picture</b> is on the field while one is picked. A chosen file is sent at once, so the preview shows it; what went wrong sending one is said under the buttons (<b>.picture-said</b>). Nothing on the face changes until Save. The theme is handed the picture's address on its face's own server, or nothing. In the wizard, which can't take a file, it says to pick one on the theme page later.",
				demo: '<div class="field" style="max-width:20em;margin:0"><label>Your picture</label><div class="picture-field"><div class="picture-frame"><img class="picture-shown" alt="" hidden><span class="picture-none">No picture yet</span></div><div class="buttons"><button type="button" class="glass medium">Choose a picture</button></div></div></div>',
				code: '// in a theme\'s settings.json\n{ "key": "wallpaperPicture", "label": "Your picture", "type": "picture" }\n\n// what it draws\n<div class="picture-field has-picture" data-upload="/faces/4001/theme/picture">\n\t<div class="picture-frame">\n\t\t<img class="picture-shown" alt="" src="/theme-picture/picture-1a2b3c4d5e6f.jpg">\n\t\t<span class="picture-none" hidden>No picture yet</span>\n\t</div>\n\t<div class="buttons">\n\t\t<button class="glass medium" data-picture-choose>Choose another</button>\n\t\t<button class="glass medium" data-picture-remove>Remove</button>\n\t</div>\n\t<input type="file" accept="image/jpeg,image/png,image/webp" data-picture-file hidden>\n\t<input type="hidden" data-type="picture" value="/theme-picture/picture-1a2b3c4d5e6f.jpg">\n\t<p class="hint picture-said" aria-live="polite"></p>\n</div>'
			},
			{
				id: "save-button",
				title: "Save button",
				sel: ".save-button (+ .saving · .saved · .failed) · .save-face · .save-tick · .save-said",
				desc: "Every Save in OmniCore, whatever it looks like otherwise: a page calls <code>omniSave(button, save, { back })</code> (CONTROLS_SCRIPT), and the button does the rest. <b>.saving</b>: it spins and can't be pressed twice. <b>.saved</b>: it turns green and a tick draws itself in (<b>.save-tick</b>), saying Saved; given somewhere to go <code>back</code> to, it goes there, otherwise it turns back into Save. <b>.failed</b>: it shakes red and says Couldn't save (or the error's own <code>say</code>), then turns back, with nothing typed lost. The words sit in <b>.save-face</b>; a screen reader hears each step on <b>.save-said</b>, out of sight.",
				demo: '<div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="glass save-button saving" aria-busy="true"><span class="save-face"><span class="save-words">Save</span></span></button><button type="button" class="glass save-button saved"><span class="save-face"><svg class="save-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="save-words">Saved</span></span></button><button type="button" class="glass save-button failed"><span class="save-face"><span class="save-words">Couldn\'t save</span></span></button></div>',
				code: 'document.getElementById("save").addEventListener("click", function () {\n\tomniSave(this, async function () {\n\t\tconst response = await fetch("/faces/4001/theme", { method: "POST", body: … });\n\t\tif (!response.ok) throw new Error();\n\t}, { back: "/faces/4001" });\n});'
			},
			{
				id: "compact-settings",
				title: "Compact settings",
				sel: ".setting-head · .setting-line · .setting-choices · .setting-swatches",
				desc: "How a face's theme page draws a theme's settings (renderFields in admin-face.js, its \"compact\" look): denser than a widget's page, so more fits side by side. A setting's help sits behind an ⓘ by its name (<b>.setting-head</b>). An on/off switch sits at the end of its name's line (<b>.setting-line</b>). A select with two to six short choices is a row of buttons across the box (<b>.setting-choices</b>, the .tabs look), and one whose settings file gives its choices <code>swatches</code> is a row of colour chips (<b>.setting-swatches</b>, the .tint-chips look); either keeps what's picked in a hidden input, so saving and <code>showWhen</code> read it like a dropdown. A setting named the same as its box leaves its name to the box's heading.",
				demo: '<div style="max-width:24em"><div class="field setting-line"><label for="demo-gentle">Gentle motion</label><span class="info-tip" tabindex="0" role="button" aria-label="About Gentle motion"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg><span class="info-bubble" role="tooltip">Tiles take their time turning.</span></span><input id="demo-gentle" type="checkbox" role="switch" checked></div><div class="field"><label>Rows</label><div class="tabs setting-choices" role="group" aria-label="Rows"><button type="button" class="tab-btn">4</button><button type="button" class="tab-btn active" aria-pressed="true">5</button><button type="button" class="tab-btn">6</button></div></div><div class="field"><label>Accent colour</label><div class="tint-chips setting-swatches" role="group" aria-label="Accent colour"><button type="button" class="tint-chip active" aria-label="Blue"><span class="tint-swatch" style="--colour:#0078d7"></span></button><button type="button" class="tint-chip" aria-label="Teal"><span class="tint-swatch" style="--colour:#00b294"></span></button></div></div></div>',
				code: '// in a settings.json\n{ "key": "accent", "type": "select", "group": "Tiles",\n  "options": ["Blue", "Teal"],\n  "swatches": { "Blue": "#0078d7", "Teal": "#00b294" } }\n\n// what it draws on the theme page\n<input type="hidden" data-key="accent" data-type="select" value="Blue">\n<div class="tint-chips setting-swatches" role="group">\n\t<button type="button" class="tint-chip active" data-choice="Blue" aria-pressed="true">…</button>\n</div>'
			},
			{
				id: "theme-layout",
				title: "A face's theme page",
				sel: ".theme-layout > .theme-side · .theme-main · .face-preview (.editable) · .floating-save",
				desc: "A face's theme page. The page scrolls as any page does, and some things float in place over it. Landscape: <b>.theme-side</b> on the left floats: <b>.face-preview</b>, the face itself in a frame (opened with <code>?omnicore-preview</code>, so it isn't counted as a screen and gets no notifications), drawn at 1920 x 1080 and scaled to the box by <code>--preview-scale</code>, showing the settings live as they change, before Save. When the theme can be edited (its <code>editor.json</code>), the preview is a link into the Advanced Editor (<b>.face-preview.editable</b>): it dims on hover or keyboard focus and says Advanced Editor (the Background box's <b>.change-label</b>; \"Edit\" in its corner on a touch screen). Then the theme's name and Change theme. <b>.theme-main</b> on the right scrolls with the page: a box for each <code>group</code> in the theme's settings.json, in .masonry columns, drawn as Compact settings. Portrait, one column, the preview floating at its top. Save (<b>.floating-save</b>) floats at the bottom, as the Back button does",
				demo: '<div class="theme-layout" style="max-width:40em"><div class="theme-side"><div class="segment" style="aspect-ratio:16/9;display:flex;align-items:center;justify-content:center">The face</div></div><div class="theme-main"><div class="segment"><h2>Tiles</h2>…</div></div></div>',
				code: '<body class="settings-page">\n<div class="theme-layout">\n\t<div class="theme-side">\n\t\t<div class="segment face-preview"><iframe aria-hidden="true" tabindex="-1"></iframe></div>\n\t\t<div class="segment">…name, Change theme…</div>\n\t</div>\n\t<div class="theme-main">\n\t\t<div class="masonry" data-masonry="44:2">…a .segment per group…</div>\n\t</div>\n</div>\n<button type="button" class="glass floating-save" id="save">Save</button>'
			},
			{
				id: "search",
				title: "Search row and results",
				sel: ".search-row · .result",
				desc: "A box with a button beside it (the box takes the room), and under it a stack of full-width results to pick from. The location search uses it.",
				demo: '<div class="search-row"><input type="text" placeholder="Search a place" aria-label="Search a place"><button class="glass" type="button">Search</button></div><button class="result" type="button">Regina, Saskatchewan</button><button class="result" type="button">Dhaka, Bangladesh</button>',
				code: '<div class="search-row">\n\t<input type="text"><button class="glass">Search</button>\n</div>\n<button class="result">A result</button>'
			},
			{
				id: "place-matches",
				base: "search",
				title: "Place search matches",
				sel: ".place-anchor > .place-float · .place-note · .place-credit · .place-empty",
				desc: "The matches of a place search, floating over the page under its search row, or over it when there's more room above (the script says where and how tall: <code>--float-top</code>, <code>--float-bottom</code>, <code>--float-max</code>). Mostly solid, since it covers other boxes' words. Under the matches, a quiet line or two: a note (<b>.place-note</b>), where they came from (<b>.place-credit</b>), or that there were none (<b>.place-empty</b>).",
				demo: `<div class="place-anchor" style="max-width:24em;height:9em"><div class="search-row"><input type="text" value="Regina"><button class="glass medium">Search</button></div><div class="place-float" style="--float-top:3.5em"><button class="result" type="button">Regina, Saskatchewan</button><p class="place-credit">From Nominatim</p></div></div>`,
				code: "<div class=\"place-anchor\">\n\t<div class=\"search-row\">…</div>\n\t<div class=\"place-float\">\n\t\t<button class=\"result\">…</button>\n\t\t<p class=\"place-credit\">From Nominatim</p>\n\t</div>\n</div>"
			},
			{
				id: "font-search",
				title: "Font search box",
				sel: ".font-search",
				desc: "The search box at the top of the font picker: a plain outlined box rather than a glass one, with the list of fonts right under it.",
				demo: `<input class="font-search" placeholder="Search Google Fonts..." style="max-width:26em">`,
				code: "<input class=\"font-search\" placeholder=\"Search Google Fonts...\">"
			}
		]
	},
	{
		id: "feedback",
		title: "Status and labels",
		intro: "Small pieces that say something.",
		entries: [
			{
				id: "status",
				title: "Status message",
				sel: ".status (+ .good / .bad, .keeps-room)",
				desc: "One line of feedback under an action (“Saved.”, “Couldn't save.”): green with .good, red with .bad. An empty one takes no room at all, so it can sit on the page waiting until there's something to say. With <b>.keeps-room</b> it keeps one line of room while it has nothing to say, so nothing around it moves when it speaks (the Create Dashboard wizard's, over its dock).",
				demo: '<p class="status good">Saved.</p><p class="status bad">Couldn\'t save: that port is taken.</p><p class="status"></p><span class="muted">(an empty one is there too, taking no room)</span>',
				code: '<p class="status" id="status"></p>\n\nstatus.textContent = "Saved.";\nstatus.className = "status good";'
			},
			{
				id: "update-progress",
				title: "Update progress",
				sel: ".update-progress (+ .working, .good, .bad) > .update-progress-dot · .lede.update-ready",
				desc: "While an update is installed: one line saying what's happening, a quieter one under it saying what to expect, and a dot that pulses while something is still going on (<b>.working</b>), green when it's done (<b>.good</b>), red when it isn't (<b>.bad</b>). <b>.update-ready</b> is the line saying a version is available, in the full text colour.",
				demo: `<div class="update-progress working" style="max-width:28em;margin:0"><span class="update-progress-dot"></span><div><strong>Downloading 2.0.1</strong><span class="hint">This takes a minute or two.</span></div></div>`,
				code: "<div class=\"update-progress working\" aria-live=\"polite\">\n\t<span class=\"update-progress-dot\"></span>\n\t<div><strong>…</strong><span class=\"hint\">…</span></div>\n</div>"
			},
			{
				id: "place-warning",
				title: "Warning in a box",
				sel: ".place-warning",
				desc: "A note in a quiet well that something won't work as it reads, or can't be undone: Place search, when the Primary needs a key with none saved; Factory reset, before Erase OmniCore.",
				demo: `<p class="place-warning" style="max-width:28em">GeoNames has no key saved, so every search goes straight to Nominatim.</p>`,
				code: "<p class=\"place-warning\" hidden>…</p>"
			},
			{
				id: "spinner",
				title: "Spinner",
				sel: ".spinner",
				desc: "A small spinning ring before words that say something is under way (\"Looking for networks…\"). It slows right down when reduced motion is asked for, so it still says \"working\" without moving much.",
				demo: '<p class="status"><span class="spinner" aria-hidden="true"></span>Looking for networks…</p>',
				code: '<p class="status"><span class="spinner" aria-hidden="true"></span>Looking for networks…</p>'
			},
			{
				id: "secret",
				title: "Something to copy exactly",
				sel: ".secret",
				desc: "Text to read out or copy exactly, like a Wi-Fi password shown on request: in a fixed-width font, centred, and selected whole with one tap.",
				demo: '<p class="secret">a-very-long-home-password</p>',
				code: '<p class="secret">…</p>'
			},
			{
				id: "badge",
				title: "Badge",
				sel: ".badge",
				desc: "A small outlined label next to a word, such as “dev” after a development build's version. It says something about its neighbour; it isn't a button and doesn't react. (One that does is <b>.badge-button</b>: see Auto, and a slider it leaves alone.)",
				demo: '<span style="font-size:1.4em">1.19.4 <span class="badge">dev</span></span>',
				code: '1.19.4 <span class="badge">dev</span>\n\nversionHtml()\t// writes this for you'
			},
			{
				id: "info-tip",
				title: "Hint behind an ⓘ",
				sel: ".info-tip > .info-bubble · html.fitting",
				desc: "For a hint too long to sit on the page (what files a background can be, say): an ⓘ that shows the hint in a small bubble after the pointer rests on it for half a second, at once when it's reached with the keyboard, or with a tap on a touch screen. The box it's in is lifted above its neighbours while the bubble shows. Written by infoTip(text, label), which escapes the text; label is what a screen reader calls the icon. While the Settings home measures whether a box needs to scroll, it marks the page <b>html.fitting</b> for a moment, which takes the hidden bubbles out of the page, so a tip near the foot of a box never makes it scroll for nothing.",
				stage: 170,
				demo: '<span style="font-size:1.05em;font-weight:600">Background</span> <span class="info-tip" tabindex="0" role="button" aria-label="What can be used"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg><span class="info-bubble" role="tooltip">A picture, a GIF or a video, up to 50 MB.</span></span>',
				code: 'infoTip("A picture, a GIF or a video, up to 50 MB.", "What can be used")'
			}
		]
	},
	{
		id: "marketplace",
		title: "Marketplace",
		intro: "The Marketplace's own elements: its pages, a listing, tags, a listing's own page, the Sources page and the warning before a third-party source is added.",
		entries: [
			{
				id: "market-page",
				title: "Marketplace page",
				sel: ".market (+ .reading) > .market-head (+ .has-banner > .market-banner) · .market-toolbar · .market-section",
				desc: "Every Marketplace page: a column of boxes, wider than Settings' so the listings get up to three columns (<b>.reading</b> for a page that's mostly words). <b>.market-head</b> is the title and a line or two on the left and the page's one button on the right; with the registry's banner behind it (<b>.has-banner</b>) it's darkened towards the bottom so the words stay readable. <b>.market-toolbar</b> (the search, Modules and Themes) stays at the top while the listings scroll under it, never blurred less than 16px. <b>.market-section</b> is a heading between groups of listings.",
				demo: `<div class="market"><div class="segment market-head"><div><h1>Marketplace</h1><p class="lede">Modules and themes reviewed into the registry.</p></div><button class="glass market-action">Sources</button></div></div>`,
				code: "<div class=\"market\">\n\t<div class=\"segment market-head\">\n\t\t<div><h1>Marketplace</h1><p class=\"lede\">…</p></div>\n\t\t<a class=\"glass market-action\" href=\"/marketplace/sources\">Sources</a>\n\t</div>\n\t<div class=\"segment market-toolbar\">…</div>\n\t…\n</div>"
			},
			{
				id: "market-listing",
				base: "segment-clickable",
				title: "Listing",
				sel: ".market-card > .market-link · .market-icon (+ .big), .market-initial · .market-card-text (h3, .market-by, .market-desc, .market-chips > .market-chip) · .market-foot > .market-needs (+ .warn), .market-action (+ .is-install, .is-installed, .is-update)",
				desc: "One module or theme, as a card in the Marketplace's masonry (see <a href=\"#masonry\">Masonry</a>): its icon (its own picture, or a tile in a colour of its own with its first letter, <b>.market-initial</b>, its hue <code>--hue</code>), its name, who made it and a short description, never more than three lines, in the middle. Under them a chip for each thing it really does (<b>.market-chip</b>: runs in the background, takes input, sends notifications), and only those. Then the footer (<b>.market-foot</b>) along the card's bottom edge however tall the card is: the OmniCore it needs on the left (<b>.market-needs</b>, <b>.warn</b> in the danger colour when this OmniCore is too old), and its button on the right: <b>.is-install</b> stands out, <b>.is-installed</b> is a quiet green outline (a fact, not a button), <b>.is-update</b> is amber, and one this OmniCore can't run is a plain glass button, disabled. The whole card opens the listing's own page (<b>.market-link</b>, stretched over it) except the button. In a masonry's rows, on a phone, the icon goes on the left and the words beside it.",
				demo: `<div class="masonry market-masonry" data-masonry="30:2" data-demo-masonry style="max-width:40em"><div class="segment clickable market-card"><a class="market-link" href="#market-listing" aria-label="Weather"></a><span class="market-icon market-initial" style="--hue:95" aria-hidden="true">W</span><div class="market-card-text"><h3>Weather</h3><div class="market-by">by tanzim2000</div><div class="market-desc">The weather where you are, with alerts when it turns bad</div><div class="market-chips"><span class="market-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 4v5h-5"/></svg>Runs in the background</span><span class="market-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>Sends notifications</span></div></div><div class="market-foot"><span class="market-needs">OmniCore 1.19.8+</span><span class="market-action is-installed">&#10003; Installed</span></div></div><div class="segment clickable market-card"><a class="market-link" href="#market-listing" aria-label="Disk Space"></a><span class="market-icon market-initial" style="--hue:30" aria-hidden="true">D</span><div class="market-card-text"><h3>Disk Space</h3><div class="market-by">by tanzim2000</div><div class="market-desc">Free space on a filesystem</div></div><div class="market-foot"><span class="market-needs">OmniCore 1.0.0+</span><button class="market-action is-install">Install</button></div></div><div class="segment clickable market-card"><a class="market-link" href="#market-listing" aria-label="System Stats"></a><span class="market-icon market-initial" style="--hue:230" aria-hidden="true">S</span><div class="market-card-text"><h3>System Stats</h3><div class="market-by">by tanzim2000</div><div class="market-desc">CPU, memory and uptime of the machine running OmniCore</div></div><div class="market-foot"><span class="market-needs">OmniCore 1.0.0+</span><button class="market-action is-update">Update</button></div></div><div class="segment clickable market-card"><a class="market-link" href="#market-listing" aria-label="Calendar"></a><span class="market-icon market-initial" style="--hue:275" aria-hidden="true">C</span><div class="market-card-text"><h3>Calendar</h3><div class="market-by">by tanzim2000</div><div class="market-desc">Events from an ICS feed</div></div><div class="market-foot"><span class="market-needs warn">Needs OmniCore 9.0.0</span><button class="glass market-action" disabled>Install</button></div></div></div>`,
				code: "<div class=\"segment clickable market-card\">\n\t<a class=\"market-link\" href=\"/marketplace/modules/weather\" aria-label=\"Weather\"></a>\n\t<span class=\"market-icon market-initial\" style=\"--hue:95\">W</span>\n\t<div class=\"market-card-text\"><h3>Weather</h3><div class=\"market-by\">…</div><div class=\"market-desc\">…</div>\n\t\t<div class=\"market-chips\"><span class=\"market-chip\"><svg>…</svg>Runs in the background</span></div></div>\n\t<div class=\"market-foot\"><span class=\"market-needs\">OmniCore 1.19.8+</span><button class=\"market-action is-install\">Install</button></div>\n</div>",
				note: "The licence isn't on the card: it's on the listing's own page."
			},
			{
				id: "masonry",
				title: "Masonry",
				sel: ".masonry (+ .is-columns, .is-rows) > .masonry-column",
				desc: "Boxes of different heights in columns, each put into whichever column is shortest at the time, left to right, so the gaps close up and the order still reads roughly along the rows. <code>data-masonry</code> says how many columns from what width, in em of the box itself (<code>\"54:3,34:2\"</code>: three from 54em, two from 34em); narrower than the last, the boxes go one under another as rows (<b>.is-rows</b>). With columns it's <b>.is-columns</b>, each a <b>.masonry-column</b>. Without the script, a plain grid. The Marketplace's listings are laid out this way.",
				demo: `<div class="masonry" data-masonry="24:3,14:2" data-demo-masonry style="max-width:40em"><div class="segment" style="height:7em">1</div><div class="segment" style="height:4em">2</div><div class="segment" style="height:9em">3</div><div class="segment" style="height:4em">4</div><div class="segment" style="height:6em">5</div><div class="segment" style="height:3em">6</div></div>`,
				code: "<div class=\"masonry\" data-masonry=\"54:3,34:2\">…boxes…</div>\n\n<script>${MASONRY_SCRIPT}</script>\nvar layout = OmniMasonry.mount(element).layout;\n// after hiding or showing some boxes:\nlayout();",
				note: "It lays itself out again when the box changes width, and when the page's font has loaded. Call <code>layout()</code> after hiding boxes (a search) or showing a hidden one (a tab): a box can't be measured while it's hidden."
			},
			{
				id: "provides-tag",
				title: "Tag",
				sel: ".provides-tag (+ .warn)",
				desc: "A small outlined tag: what a listing does beyond its tile (runs in the background, takes input) and the OmniCore it needs. <b>.warn</b>, in the danger colour, is a need this OmniCore doesn't meet.",
				demo: `<span class="provides-tag">Runs in the background</span><span class="provides-tag warn">OmniCore 9.0.0 or newer</span>`,
				code: "<span class=\"provides-tag\">Runs in the background</span>\n<span class=\"provides-tag warn\">OmniCore 9.0.0 or newer</span>"
			},
			{
				id: "market-detail",
				title: "A listing's own page",
				sel: ".market-about · .market-traits (li.warn) · .market-shots (figure, img, figcaption) · .market-url",
				desc: "What a listing's page adds: its whole description in paragraphs (<b>.market-about</b>), what it does in plain sentences (<b>.market-traits</b>, a need not met in the danger colour), its screenshots in a grid (<b>.market-shots</b>), and a web address that wraps anywhere on a phone (<b>.market-url</b>).",
				demo: `<div class="segment" style="max-width:30em"><h2>Good to know</h2><ul class="market-traits"><li>Keeps running the whole time OmniCore is on.</li><li class="warn">Works on OmniCore 9.0.0 or newer.</li></ul></div>`,
				code: "<div class=\"segment market-about\"><p>…</p></div>\n<ul class=\"market-traits\"><li>…</li><li class=\"warn\">…</li></ul>"
			},
			{
				id: "market-source",
				title: "Source row",
				sel: ".market-source > .market-source-name > .market-source-banner",
				desc: "One registry on the Sources page: its banner, small, beside its name and address, and its button at the end, with a thin line between one and the next.",
				demo: `<div class="segment" style="max-width:32em"><div class="market-source"><div class="market-source-name"><span class="market-source-banner" style="background:linear-gradient(135deg,#3a6073,#16222a)"></span><div><strong>Omnia Registry</strong><div class="hint">Built in</div></div></div></div></div>`,
				code: "<div class=\"market-source\">\n\t<div class=\"market-source-name\"><img class=\"market-source-banner\" src=\"…\" alt=\"\"><div>…</div></div>\n\t<button class=\"glass market-action\">Remove</button>\n</div>"
			},
			{
				id: "market-error",
				base: "segment",
				title: "Registry error",
				sel: ".market-error",
				desc: "The registry couldn't be read: what went wrong and a way to try again, in a box edged in the danger colour.",
				demo: `<div class="segment market-error" style="max-width:32em"><div><h2>Couldn't reach the registry</h2><p class="lede">Connection timed out.</p></div><button class="glass market-action">Try again</button></div>`,
				code: "<div class=\"segment market-error\">\n\t<div><h2>Couldn't reach the registry</h2><p class=\"lede\">…</p></div>\n\t<a class=\"glass market-action\" href=\"\">Try again</a>\n</div>"
			},
			{
				id: "market-warning",
				title: "Third-party warning",
				sel: ".market-warning > h3, p · .market-warning-actions",
				desc: "Shown once, right before a source OmniCore hasn't reviewed is added: on purpose not like anything else on the page, since it's the one moment worth standing out. Its two buttons (<b>.market-warning-actions</b>) are Go back and I understand.",
				demo: `<div class="market-warning" style="max-width:32em"><h3>This adds a source OmniCore hasn't reviewed</h3><p>A module is a full, unrestricted Node program.</p><div class="market-warning-actions"><button type="button" class="btn-glossy btn-glossy-green">Go back</button><button type="button" class="btn-glossy btn-glossy-neutral">I understand</button></div></div>`,
				code: "<div class=\"market-warning\" hidden>\n\t<h3>…</h3>\n\t<p>…</p>\n\t<div class=\"market-warning-actions\">…</div>\n</div>"
			}
		]
	},
	{
		id: "layouts",
		title: "Page layouts",
		intro: "The shapes a whole page can take. So far one: the Settings home, a page of tabs under a notch, picked with the island's wheel. Its script (<code>core/settings-home.js</code>) moves things and measures them, and only ever switches classes and sets CSS variables; every look is in <code>core/ui-theme.js</code>, like everything else.",
		entries: [
			{
				id: "tabbed-page",
				title: "Page of tabs",
				sel: "body.settings-home > .home-head · .home-panes > .home-track > .home-pane (+ .pane-centred) (.pane-title) · html.home-tabs · html.depth",
				desc: "The Settings home: the notch and the island at the top (<b>.home-head</b> keeps their room), and the tabs side by side on one strip that scrolls sideways, never up and down, each at least a screen wide. The script marks the page <b>html.home-tabs</b> before it's drawn, so it opens on the right tab without moving; without the script it's one long page, each tab under its <b>.pane-title</b>. A picture behind the page pans along as the strip moves (<code>--pan</code>, 0 to 1, set on the picture itself and registered as not passed down, so moving between tabs never makes the browser work out the whole page again). With the Depth switch on (the Appearance tab's Background box; off to start with, as it's heavy on a slower machine) the page has depth, and the script marks it <b>html.depth</b> (never with reduced motion): the picture is far away, the boxes near and the island nearer still, so moving the pointer across the screen or tilting a phone shifts them against each other, and as the strip moves the boxes trail it a little and settle. The script moves the picture, <b>.home-track</b> and the island itself, with <code>translate</code>, and the shadows stay where they are. On a phone held upright each tab scrolls up and down on its own, under the heading, and a swipe moves a whole tab.",
				demo: `<h2 class="pane-title" style="margin:0">General</h2><p class="muted" style="margin:0.25em 0 0">Without the script, each tab's boxes come under its name, one tab after another.</p>`,
				code: '<body class="settings-home">\n\t<header class="home-head">\n\t\t<div class="notch">…</div>\n\t\t<div class="island">…</div>\n\t</header>\n\t<div class="home-panes"><div class="home-track">\n\t\t<section class="home-pane" data-pane="general">\n\t\t\t<h2 class="pane-title" id="general">General</h2>\n\t\t\t<div class="home-bento">…</div>\n\t\t</section>\n\t</div></div>\n</body>\n\n// or let settings-home.js write it:\nhomeHtml(panes, { network })',
				note: "The Back button keeps out of the way by itself: on a phone held upright the sign-out button goes to the top right, since the island has the bottom."
			},
			{
				id: "settings-page",
				title: "Settings page",
				sel: "body.settings-page (+ .centered) > .bento (+ .narrow) > .bento-row (+ .two, .three, .top) · .bento-column",
				desc: "Every page of the admin face (port 3000) but the Settings home: a column of boxes down the middle of the screen, as wide as the screen allows and never too wide to read. Its title is the first box, an <code>h1</code> with a lede under it (since 2.0.0; a heading row stood on the page without a box until then). In the <b>.bento</b>, a <b>.bento-row</b> puts boxes side by side when the screen is wider than it is tall: <b>.two</b> (the first a little wider), <b>.three</b> even thirds, <b>.top</b> lined up at the top rather than stretched. A <b>.bento-column</b> stacks boxes inside one column of a row. <b>.narrow</b> is for a page that's one short form (signing in, Not found), and <b>body.centered</b> puts it in the middle of the screen. Links on a Settings page are plain words in the text colour, and a box's lede has room under it.",
				demo: `<div class="bento" style="max-width:36em"><div class="bento-row two"><div class="segment"><h2>Wider</h2><p class="hint">.bento-row.two</p></div><div class="segment"><h2>Narrower</h2></div></div><div class="segment"><h2>A whole row</h2></div></div>`,
				code: "<body class=\"settings-page\">\n\t<div class=\"bento\">\n\t\t<div class=\"segment\"><h1>Network</h1><p class=\"lede\">…</p></div>\n\t\t<div class=\"bento-row two\">\n\t\t\t<div class=\"segment\">…</div>\n\t\t\t<div class=\"segment\">…</div>\n\t\t</div>\n\t</div>\n</body>\n\n// admin-face.js's page() writes the body and its class",
				note: "A row's boxes are as tall as the taller one. On a phone held upright every row is one column."
			},
			{
				id: "docked-page",
				base: "settings-page",
				title: "Docked page",
				sel: "body.docked (+ .back-br) · .page-dock · .dock-button",
				desc: "A Settings page that's exactly the window's height and never scrolls itself (a widget's page): its capsule of actions (<b>.page-dock</b>, a dock with the page's status line under it) is always at the bottom, and whatever is too long scrolls inside its own box. <b>.back-br</b> says the Back button is in the bottom right, so on a narrow screen the capsule leaves it room. A page whose only action is one button uses <b>.dock-button</b>: the capsule's place and width, a glass button's shape.",
				demo: `<div class="page-dock" style="margin:0"><div class="dock"><button>Save</button><button class="danger">Remove</button></div><p class="status good">Saved.</p></div>`,
				code: "<body class=\"settings-page docked\">\n\t<div class=\"bento\">…</div>\n\t<div class=\"page-dock\">\n\t\t<div class=\"dock\">…</div>\n\t\t<p class=\"status\" id=\"status\"></p>\n\t</div>\n</body>"
			},
			{
				id: "face-page",
				base: "settings-page",
				title: "A face's page",
				sel: ".face-columns · .resource-pair > .resources, .face-actions > .face-buttons · .note-segment",
				desc: "The parts of a face's page. <b>.face-columns</b>: two columns that end level, the last box in each taking up the difference. <b>.resource-pair</b>: Manage resources (<b>.resources</b>, its rows a little taller) beside This face (<b>.face-actions</b>, Open face and Delete face in <b>.face-buttons</b>, stacked and filling the box on a wide screen, side by side and first on a phone). <b>.note-segment</b>: the Notifications box, whose two previews fill its height.",
				demo: `<div class="settings-page"><div class="resource-pair" style="max-width:34em"><div class="segment resources"><h2>Manage resources</h2><a class="row glass" href="#face-page"><strong>Widgets</strong><span>1 widget</span></a></div><div class="segment face-actions"><div class="face-buttons"><button class="glass">Open face</button><button class="glass glass-danger">Delete face</button></div></div></div></div>`,
				code: "<div class=\"resource-pair\">\n\t<div class=\"segment resources\">…</div>\n\t<div class=\"segment face-actions\">\n\t\t<div class=\"face-buttons\"><button class=\"glass\">Open face</button>…</div>\n\t</div>\n</div>"
			},
			{
				id: "wizard-page",
				title: "Wizard page",
				sel: "body.wizard-page > .wizard-head · .wizard-content > .wizard-split, .wizard-single (+ .wide) · .segment-head > .mini · .segment-scroll · .part · .form-columns",
				desc: "The wizard (port 3999): exactly the window's height, never scrolling itself, its step's heading at the top, in a box of its own as wide as the step's boxes (<b>.wizard-head</b>, since 2.0.0), and the dock at the bottom, with a status line over it that keeps its room while it's empty. In between (<b>.wizard-content</b>), a step is either two boxes sharing the room (<b>.wizard-split</b>, side by side on a screen wider than it is tall, stacked on one taller than it is wide) or one box only as tall as its form (<b>.wizard-single</b>); whatever is too long scrolls inside its box (<b>.segment-scroll</b>). Its box headings are quieter than Settings' ones. <b>.segment-head</b> is a heading with a small button beside it (<b>.mini</b>, Download themes); <b>.part</b> is a later part of a box, a little apart from what's above it. A theme's settings (<b>.form-columns</b>) are two columns of fields on a screen wider than it is tall, in a wider box (<b>.wizard-single.wide</b>; Getting Started's <b>.gs-wide</b>), so a long list fits the screen. The review is its own three boxes (<b>.wizard-review</b>).",
				demo: `<div class="wizard-page"><div class="wizard-split" style="max-width:40em"><div class="segment"><div class="segment-head"><h2>Available modules</h2><button type="button" class="mini">Download modules</button></div><button type="button" class="flat">Weather<small>The weather where you are</small></button></div><div class="segment"><h2>On this face</h2><button type="button" class="picked removable">Weather<small>Weather · click to remove</small></button></div></div></div>`,
				code: "<body class=\"wizard-page\">\n\t<div class=\"segment wizard-head\" id=\"header\">…</div>\n\t<div class=\"wizard-content\" id=\"content\">\n\t\t<div class=\"wizard-split\">\n\t\t\t<div class=\"segment\">…</div>\n\t\t\t<div class=\"segment\">…</div>\n\t\t</div>\n\t</div>\n\t<div class=\"dock\">…</div>\n</body>"
			},
			{
				id: "welcome-page",
				title: "Welcome face",
				sel: "body.welcome-page > .segment · .segment.face-list > .face · .actions · .omni-timer.in-corner",
				desc: "The welcome face (port 4000). Its title and the line under it in a box of glass at the top (a plain <b>.segment</b>, like a widget's page), so they read against the glass over any background. Under it, the same width, a pane of glass of a fixed height with the dashboards to open, which scrolls when there are more than fit (<b>.segment.face-list</b>, each <b>.face</b> a clickable box with its address under its name). The buttons under that (<b>.actions</b>), the Settings button in the top-right corner, and in the bottom-left corner the timer (see <a href=\"#timer\">Timer</a>) counting down to opening the only dashboard (<b>.omni-timer.in-corner</b>).",
				demo: `<div class="welcome-page"><div class="segment" style="margin-bottom:1em"><h1>Welcome!</h1><p class="lede">Choose your dashboard.</p></div><div class="segment face-list" style="height:12em"><div class="segment clickable face"><strong>Hallway</strong><span>Port 4001</span></div><div class="segment clickable face"><strong>Kitchen</strong><span>Port 4002</span></div></div></div>`,
				code: "<body class=\"welcome-page\">\n\t<div class=\"segment\"><h1>Welcome!</h1><p class=\"lede\">Choose your dashboard.</p></div>\n\t<div class=\"segment face-list\">\n\t\t<div class=\"segment clickable face\"><strong>Hallway</strong><span>…</span></div>\n\t</div>\n\t<div class=\"actions\">…</div>\n\t<div class=\"omni-timer in-corner\" role=\"timer\" aria-label=\"Opening Hallway shortly\"></div>\n</body>"
			},
			{
				id: "getting-started",
				title: "Getting Started",
				sel: "body.getting-started > .gs-stage > .gs-sheet (+ .arriving, .leaving, .arriving-back, .leaving-back, .gs-roomy, .gs-wide, .gs-full > .wizard-split, .gs-stack > .gs-head, .home-bento.gs-one) · .gs-welcome > .gs-logo · .gs-done > .gs-done-word · .gs-market > .gs-market-frame",
				desc: "Getting Started (3999/getting-started): one sheet at a time in the middle of the screen, all of them in the same place (<b>.gs-stage</b>, a grid of one cell), so the page never jumps. Next pushes the sheet on screen off to the left (<b>.leaving</b>) with the next one right behind it (<b>.arriving</b>), the two a screen's width apart and moving together, like sliding paper; with reduced motion they fade. Back, on a step's second page on, is the same slide the other way (<b>.leaving-back</b>, <b>.arriving-back</b>). Each sheet sits in the middle of the shared cell, so a short one beside a tall one doesn't jump. A sheet of a title box over other boxes (<b>.gs-stack</b>: each page of Your look, one of the Appearance tab's boxes at full width, <b>.home-bento.gs-one</b>) is a little wider; one that needs room for a while (<b>.gs-roomy</b>: the recovery questions) wider still. Add widgets to your dashboard fills the screen (<b>.gs-full</b>): its title box, then Create Dashboard's two boxes (<b>.wizard-split</b>) in whatever height is left. The Marketplace opens inside the wizard (<b>.gs-market</b>): Settings' own Marketplace page in a frame over the whole screen (<b>.gs-market-frame</b>), whose own Back button goes back to the wizard. What a step has to say sits bottom left, level with its buttons. A step's sheet is a box (<b>.segment</b>) with its title, a line under it, what it asks, and Next at its bottom right. The first sheet (<b>.gs-welcome</b>): room for the Omnia logo (<b>.gs-logo</b>, an SVG still to come) over its title, a line and Next, fading in one after another. A step with the Appearance tab's boxes in it (Your look, <b>.gs-wide</b>) is as wide as that tab, its title in a box of its own over them (<b>.gs-head</b>). The last (<b>.gs-done</b>): \"Done!\" growing in with a glow (<b>.gs-done-word</b>), then \"Enjoy!\". Drawn with the Default background, following the device's own dark or light setting.",
				demo: `<div class="gs-welcome" style="padding:1em 0"><div class="gs-logo" style="width:3em;height:3em"></div><h1>Welcome to Omnia</h1><p class="lede">Let's get your OmniCore ready.</p><button class="glass big">Next</button></div>`,
				code: "<body class=\"getting-started\">\n\t<main class=\"gs-stage\">\n\t\t<section class=\"gs-sheet gs-welcome\">\n\t\t\t<div class=\"gs-logo\"></div>\n\t\t\t<h1>Welcome to Omnia</h1>\n\t\t\t…\n\t\t</section>\n\t\t<section class=\"gs-sheet\" hidden>\n\t\t\t<div class=\"segment\">…</div>\n\t\t</section>\n\t</main>\n</body>"
			},
			{
				id: "centred-page",
				title: "Centred page",
				sel: "body.centred-page (+ .fallback-page, .inport-page) · .inport-page .controls",
				desc: "One short thing in the middle of the screen, its title over it. <b>.fallback-page</b>: a face with no theme yet, its themes to pick from, a little apart. <b>.inport-page</b>: an Inport's page, the controls a phone uses (<b>.controls</b>) under a smaller, quieter title, since the controls are the point, and with nothing to select by accident; also its list of controls to pick from, when a face has more than one.",
				demo: `<div class="inport-page" style="display:flex;flex-direction:column;align-items:center;gap:1em"><h1>Living room lights</h1><div class="controls"><button class="glass big">On</button><button class="glass big">Off</button></div></div>`,
				code: "<body class=\"centred-page inport-page\">\n\t<h1>Living room lights</h1>\n\t<div class=\"controls\">\n\t\t<button class=\"glass big\">On</button>\n\t</div>\n</body>"
			},
			{
				id: "notch",
				title: "Notch and island",
				sel: ".notch (+ .notch-up) > h1.notch-title · .island (+ .island-up) > .island-wheel > .wheel-drum, .wheel-links · .island-tray · .island-lamp · html.wheel-turning",
				desc: "The Settings home's top. A black notch hangs from the top edge, shaped like a drop of water, with the page's heading in it (<b>.notch-title</b>), white whatever the font colour, so it reads over any background. Split the screen in three: the tip of its right ear is on the first line. Near the top right, with some room above it, is the <b>.island</b>: the wheel and the signal lamp, set into a board of polished walnut (<b>.island-tray</b>, a canvas TRAY_SCRIPT draws the wood on: real wood, lit as a surface, with a rounded edge, cut edges down into the openings and a clear coat; the same on every background). The wheel (<b>.island-wheel</b>) starts being straight on the second line: a ribbed drum turning in a slot, like an old radio's tuning wheel, with the four tab names round it (<b>.wheel-drum</b>, drawn by WHEEL_SCRIPT). Turn it, by dragging, scrolling or Left and Right, and the strip of tabs moves with it; swipe the strip and it turns. It clicks softly at each tab. The drum sits down in a slot cut in the wood, and its metal takes on the dark wood around it (<code>--surround</code>). The signal lamp (<b>.island-lamp</b>, see <a href=\"#signal-lamp\">Signal lamp</a>) always shows the Wi-Fi and opens the Network page; unlit, with an Ethernet port, and not a link, when OmniCore can't change the Wi-Fi here. <b>.notch-up</b> and <b>.island-up</b> send them up out of sight as the page fades out. On a phone held upright the notch is in the middle and the island at the bottom, above the home bar.",
				stage: 110,
				demo: `<div class="notch" style="position:absolute;right:auto;left:2em"><h1 class="notch-title">settings</h1></div><div class="island" style="position:absolute;top:2.2em;left:auto;right:1.25em"><div class="island-wheel" style="width:auto"><nav class="wheel-links" aria-label="Settings sections"><a href="#notch">General</a><a href="#notch">Appearance</a><a href="#notch">Resources</a><a href="#notch">About</a></nav></div><a class="island-lamp" href="#notch" aria-label="Network">${lampHtml("strong")}</a></div>`,
				code: 'notchHtml()\nislandHtml({ network: true })\n\n// The page\'s script turns the drum with the strip:\nvar wheel = OmniWheel.mount(drum, labels, { turn, release, step });\nwheel.set(position());',
				note: "Without the script the wheel is four plain links (<b>.wheel-links</b>), as in the demo here; with it, the drum. Like the PIN dial, the drum's gunmetal, ribs and light are its own whatever the page's colours, and the names are in the page's font. <b>html.wheel-turning</b> is the script's: while the wheel is held, a phone's scroll snapping is off, so the strip follows the finger."
			},
			{
				id: "tab-grid",
				title: "Tab grid",
				sel: ".home-bento (+ .measuring, .home-fill) > .segment (.c1, .c2, .c3, .c4, .c6, .r2, .r3, .row1, .row2, .row3, .box-scroll, .float-open) · .home-bento .backdrop-preview",
				desc: "A tab's boxes, on six columns: <b>.c1</b>, <b>.c2</b>, <b>.c3</b> and <b>.c4</b> span that many, <b>.c6</b> the whole width, <b>.r2</b> two rows. On a tab, the grid goes sideways: two rows that fit the screen's height (<b>.row1</b>, <b>.row2</b> say which a box is on, and every box on the second reaches the bottom, so a tab ends level), and columns that go on to the right, so more boxes make the tab wider, not taller. The script shares the height out fairly between the rows (<code>--rows</code>), and a box with more in it than its place holds scrolls inside itself (<b>.box-scroll</b>), unless a search list is open in it (<b>.float-open</b>). A tab can have a third row (<b>.row3</b>; About's release notes had one until 2.0.0's General tab): the first two as tall as their boxes need, the third the rest, with <b>.r3</b> for a box three rows tall. A tab marked <b>.pane-centred</b> (General, Appearance) doesn't fill the height: each row is as tall as its tallest box, the boxes of a row end level, and the tab sits in the middle of the screen; only when it's taller than the screen does its grid fill it (<b>.home-fill</b>, the script's) and share the height out as above. A background preview in it is a strip. On a phone held upright it's one column.",
				demo: `<div class="home-bento" style="max-width:40em"><div class="segment c4"><h2>c4</h2></div><div class="segment c2"><h2>c2</h2></div><div class="segment c2"><h2>c2</h2></div><div class="segment c2"><h2>c2</h2></div><div class="segment c2"><h2>c2</h2></div></div>`,
				code: '<div class="home-bento">\n\t<div class="segment c4 row1">…</div>\n\t<div class="segment c2 r2">…</div>\n\t<div class="segment c2 row2">…</div>\n</div>'
			},
			{
				id: "lending-room",
				base: "tab-grid",
				title: "Lending room",
				sel: ".lends-room · .borrows-room",
				desc: "Two boxes side by side in a tab grid, where the first has empty room at its end: it gets narrower (<b>.lends-room</b>) and the one after it starts that much further left (<b>.borrows-room</b>), so the gap between them stays the same. 5em, the same on both sides. On the Appearance tab, the Typography box gives the switches box room, so the Back button's and Depth's words fit side by side. Only where the boxes sit side by side.",
				demo: `<div class="home-bento" style="max-width:40em"><div class="segment c3 lends-room"><h2>Lends</h2></div><div class="segment c3 borrows-room"><h2>Borrows</h2></div></div>`,
				code: '<div class="segment c3 row2 lends-room">…</div>\n<div class="segment c3 row2 borrows-room">…</div>'
			}
		]
	},
	{
		id: "overlays",
		title: "Overlays",
		intro: "Drawn on top of every page OmniCore serves, a theme's page too. A theme's page doesn't load the Default UI (it's the theme's own page), so each of these is sent with its own styles, through <code>styleTag()</code>. They're still the central theme's elements: their look is in <code>core/ui-theme.js</code> and changes there and nowhere else. The scripts that bring them up (<code>core/network-status.js</code>, <code>core/notifications.js</code>) only switch classes, set <code>hidden</code>, and set CSS variables.",
		entries: [
			{
				id: "signal-lamp",
				title: "Signal lamp",
				sel: ".omni-lamp > .omni-lamp-housing, .omni-lamp-bolt (.omni-lamp-b1, .omni-lamp-b2, .omni-lamp-b3, .omni-lamp-b4), .omni-lamp-glow, .omni-lamp-bezel, .omni-lamp-lens > .omni-lamp-light, .omni-lamp-symbol (.omni-lamp-wifi with .omni-lamp-a2, .omni-lamp-a3; .omni-lamp-nonet; .omni-lamp-eth; .omni-lamp-ink, .omni-lamp-ink-fill), .omni-lamp-fresnel, .omni-lamp-prism, .omni-lamp-dome · .omni-lamp-visor",
				desc: "What the Wi-Fi is doing, as an old signal lamp: a cast-iron housing with four bolts, a steel bezel, a hood over the top, and coloured glass with the Wi-Fi mark painted on the inside, lit from behind. Its state is <code>data-state</code>: <b>strong</b> and <b>medium</b> green (three arcs, two), <b>weak</b> amber (one), <b>connecting</b> amber and flashing slowly like a filament warming up, <b>no-internet</b> red with \"!\", <b>not-supported</b> unlit smoked glass with an Ethernet port, <b>unknown</b> unlit, and <b>online</b> the same as strong. Its size is <code>--s</code>, 3.5em to start with. Like the PIN dial and the drum, its colours are its own whatever the page's, and every part is named <b>omni-lamp-…</b> so nothing on a theme's page reaches it.",
				demo: `<div style="display:flex;flex-wrap:wrap;gap:1.25em"><div style="display:grid;justify-items:center;gap:0.4em;font-size:0.8em">${lampHtml("strong")}<span>strong</span></div><div style="display:grid;justify-items:center;gap:0.4em;font-size:0.8em">${lampHtml("medium")}<span>medium</span></div><div style="display:grid;justify-items:center;gap:0.4em;font-size:0.8em">${lampHtml("weak")}<span>weak</span></div><div style="display:grid;justify-items:center;gap:0.4em;font-size:0.8em">${lampHtml("connecting")}<span>connecting</span></div><div style="display:grid;justify-items:center;gap:0.4em;font-size:0.8em">${lampHtml("no-internet")}<span>no-internet</span></div><div style="display:grid;justify-items:center;gap:0.4em;font-size:0.8em">${lampHtml("not-supported")}<span>not-supported</span></div><div style="display:grid;justify-items:center;gap:0.4em;font-size:0.8em">${lampHtml("unknown")}<span>unknown</span></div></div>`,
				code: 'lampHtml("weak")\n\n// In the browser (LAMP_SCRIPT):\nOmniLamp.set(lamp, "no-internet");\nOmniLamp.set(lamp, OmniLamp.fromBars(2));   // "medium"',
				note: "It's in the Settings home's island, where it always shows the Wi-Fi, and pops into the corner of every other page when the Wi-Fi changes (see <a href=\"#net-lamp\">Lamp in the corner</a>)."
			},
			{
				id: "net-lamp",
				base: "signal-lamp",
				title: "Lamp in the corner",
				sel: ".omni-net-lamp (+ .on, .going) · .omni-net-hidden-text",
				desc: "The signal lamp in the top-right corner of every page, a theme's too, when the Wi-Fi changes: red for as long as the internet is down, green for a few seconds when it's back, and on dashboards the Wi-Fi's signal for a few seconds when it comes back after being disconnected. It pops in (<b>.on</b>) and out (<b>.going</b>), and lets every touch through. A page with the Settings home's island changes the island's lamp instead.",
				stage: 120,
				demo: `<div style="position:absolute;inset:0;background:linear-gradient(135deg,#3a6073,#16222a)"></div>
<div class="omni-net-lamp on" style="position:absolute">${lampHtml("no-internet")}</div>`,
				code: '// Drawn by the script in core/network-status.js, on every page.\n// A theme that shows the network its own way can hide it:\n.omni-net-lamp { display: none; }',
				note: "A theme still hears about the network either way: <code>&lt;html&gt;</code> carries <code>data-omnicore-network</code>, and the window gets an <code>omnicore:network</code> event."
			},
			{
				id: "timer",
				title: "Timer",
				sel: ".omni-timer (+ .in-corner, .omni-timer-kitchen, .on-dark, .on-light) > .omni-timer-art (.omni-kitchen-number, .omni-kitchen-grain)",
				desc: "What counts down in the bottom-left corner: the welcome face opening its only dashboard, a notification's time left. Given only how long it runs and how much is left. Two looks, picked per profile (<code>timerStyle</code>, which reaches the page as <code>--omni-timer-style</code>): the <b>moon</b>, the default, a real moon (NASA's surface) waning from full to new and lit live; and the <b>kitchen</b> timer (<b>.omni-timer-kitchen</b>), a plastic kitchen timer whose dial turns back to 0, up to 300 seconds (anything longer is timed by the moon). Each is drawn for a dark or a light background (<b>.on-dark</b>, <b>.on-light</b>): told outright (<code>data-surface</code>), told by the page around it (<code>--omni-timer-surface</code>, as a notification's layer does), or by looking at the background under its own corner. <b>.in-corner</b> pins it to the bottom-left corner, which the Back button never offers.",
				demo: `<div style="display:flex;gap:2em;align-items:center"><div class="omni-timer" data-demo-timer="18/30" style="--omni-timer-style: kitchen"></div><div class="omni-timer" data-demo-timer="200/300" style="--omni-timer-style: kitchen"></div></div>`,
				code: 'timerHtml({ id: "timer", corner: true, label: "Opening Hallway shortly" })\n\n// In the browser (TIMER_SCRIPT):\nvar countdown = OmniTimer.mount(element, { total: 30 });\ncountdown.set(29);   // once a second; it moves smoothly between\ncountdown.stop();',
				note: "The samples here are the kitchen timer: the moon is drawn from pictures OmniCore serves itself (<code>/omni-ui/</code>), which this site doesn't have."
			},
			{
				id: "takeover",
				title: "Takeover",
				sel: ".omni-net-takeover (+ .on, .omni-reset) > .omni-net-takeover-card (.omni-net-setup)",
				desc: "When the Wi-Fi is disconnected, this covers every face, pauses it, and says so. Under the words, Manual Setup in a frame (<b>.omni-net-setup</b>) from the admin face's port, so a theme's script on the page can't read a password typed into it. It's added hidden and fades in with <b>.on</b>; nothing can hide it. A factory reset uses it too (<b>.omni-reset</b>, on solid black): the page under it is torn down, and it says \"OmniCore is being reset\" until OmniCore is back as new.",
				stage: 320,
				demo: `<div class="omni-net-takeover on"><div class="omni-net-takeover-card"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l18 18" stroke-width="2.2"/><path class="omni-net-b3" d="M2.5 9a14 14 0 0 1 19 0"/><path class="omni-net-b2" d="M5.5 12.2a9.5 9.5 0 0 1 13 0"/><path class="omni-net-b1" d="M8.7 15.4a5 5 0 0 1 6.6 0"/><circle class="omni-net-b0" cx="12" cy="19" r="1.3" fill="currentColor" stroke="none"/></svg><h1>Wi-Fi disconnected</h1><p>OmniCore lost its Wi-Fi and has paused everything until it's back. It keeps trying to reconnect on its own.</p></div></div>`,
				code: '<div class="omni-net-takeover on" role="alertdialog">\n\t<div class="omni-net-takeover-card">\n\t\t<svg>…</svg>\n\t\t<h1>Wi-Fi disconnected</h1>\n\t\t<p>…</p>\n\t\t<iframe class="omni-net-setup" title="Manual Setup"></iframe>\n\t</div>\n</div>'
			},
			{
				id: "notification",
				title: "Notification",
				sel: ".omni-note-layer (+ .is-open, .is-closing, .has-link) > .omni-note-bento (.omni-note-source, .omni-note-source-icon, .omni-note-row, .omni-note, .omni-note-main, .omni-note-title, .omni-note-description (+ .is-alone), .omni-md-subtitle, .omni-md-table-more, .omni-note-skipped, .omni-note-links, .omni-note-link, .omni-note-qr, .omni-note-link-url) > .omni-timer",
				desc: "A message from a module, over whatever the face shows: frosted glass boxes over a blurred screen. Where it came from on top, then the title and the message, and a QR code beside it for each link (<b>.has-link</b>), under it on a screen taller than it is wide. In the corner, the timer (see <a href=\"#timer\">Timer</a>) counts down its time, drawn for a light or a dark layer as the layer says. <b>.is-open</b> brings it in and <b>.is-closing</b> takes it away. Its glass is light or dark as the face's Notifications setting says, and its font and size are the ones chosen in Settings.",
				stage: 360,
				demo: `<div style="position:absolute;inset:0;background:linear-gradient(135deg,#5b4636,#1d2b3a)"></div>
<div class="omni-note-layer is-open"><div class="omni-note-bento"><div class="omni-note omni-note-source"><span class="omni-note-source-icon"></span><span class="omni-note-source-name">Weather</span></div><div class="omni-note-row"><div class="omni-note omni-note-main"><h2 class="omni-note-title">Rain in an hour</h2><div class="omni-note-description"><p>Bring the washing in. It should clear by the evening.</p></div><p class="omni-note-skipped" hidden></p></div><div class="omni-note-links"></div></div></div><div class="omni-timer" data-demo-timer="18/30"></div></div>`,
				code: '// Shown by the script in core/notifications.js. A module only says\n// what (see Building modules.md):\nomni.notify({ title: "Rain in an hour", description: "Bring the washing in." });',
				note: "A theme's own rules can't reach inside: the layer puts its font and colour back on everything in it, and <code>hidden</code> always hides there."
			}
		]
	}
];

// The functions and scripts ui-theme.js hands to the pages that use it
const helpers = [
	["uiStyles({ forceSet })", "The whole stylesheet as text, for a page's <style> tag. Its colours are the font colour's set: white text, the dark set; black text, the light set (Beige Cream on the Default background). forceSet \"dark\" or \"light\" wins (the docs site, Manual Setup)."],
	["colourSet()", "Which set the pages have now, \"dark\" (white text) or \"light\" (black text), from the font colour. The About face follows it with its own colours."],
	["backButton(href)", "The floating Back button, in the corner chosen in Settings. Nothing at all when href is empty: the welcome face, input faces and the wizard have nowhere to go back to."],
	["passwordField(inputHtml)", "Wraps a password box with its Show / Hide button."],
	["versionHtml()", "The version as a page shows it: “1.19.4”, with a dev badge after it on a development build."],
	["fontStack(settings) · fontFace(settings)", "The font list for CSS, and the @font-face rule for a downloaded font (served at /ui-font.woff2?v=…). Nothing for the system font."],
	["PASSWORD_TOGGLE_SCRIPT", "One listener for the whole page that makes every Show / Hide button work."],
	["PALETTES · SYSTEM_FONT", "The two colour tables (\"dark\" for white text, \"light\" for black text) and the system font list."],
	["styleTag(css)", "A <style> element holding some of the central theme's CSS. The one way a page gets one: no other file in core/ writes a <style>."],
	["CURTAIN_CSS · curtainStyles()", "The page fade's look (already part of uiStyles), and the same with its colour for a page without uiStyles: Beige Cream with black text on the Default background, black otherwise."],
	["STATUS_CSS · notificationStyles(mode)", "The overlays' looks (Overlays, above): the status drawer and the takeover, and notifications in \"light\" or dark glass."]
];

// Things people look for in ui-theme.js that are really somewhere else
const elsewhere = [
	[".page-dock", "Centres the Save | Remove capsule on a module's page. In core/admin-face.js; the capsule itself is .dock, from ui-theme.js."],
	[".mode-screen-split · .narrow-previews", "The layout of the Appearance tile. In core/admin-face.js."],
	["The Settings grid and its tiles", "Page layout in core/admin-face.js, built out of segments."],
	["The wizard's layout", "core/wizard-face.js. It uses .dock, .segment and .field from here."],
	["Dashboards", "Not the Default UI at all: a dashboard face belongs to its theme. What OmniCore draws on top of one (notifications, the status drawer, the takeover) is the central theme's: see Overlays."]
];

module.exports = { paletteNotes, paletteGroups, sections, helpers, elsewhere };
