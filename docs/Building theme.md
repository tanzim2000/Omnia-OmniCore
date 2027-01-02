# Building a theme for OmniCore

> © 2026 Tanzim Ahmed. All rights reserved. You may read and link to this
> document and quote short passages with credit. Its code examples are
> 0BSD: copy them into your own work freely. See
> [LICENSING.md](https://github.com/tanzim2000/Omnia-OmniCore/blob/main/LICENSING.md).

This is a practical guide to writing a theme. If you want the reasoning
behind the design rather than instructions for using it, read
`docs/ARCHITECTURE.md` first -- this guide assumes you've either read that or
don't need to. If you're also writing modules, `docs/BUILDING_MODULES.md`
covers the other half of the split this guide keeps referring to.

By the end of this you'll understand the two things that actually matter --
blocks and sizes -- well enough to build a real theme, plus the handful
of rules that exist to protect the person looking at your theme on their
wall, not to make your life harder.

---

## 1. What a theme actually is

**A theme is a folder of static files. Nothing runs on the server.**

```
themes/my-theme/
├── theme.json               name, description, coreFade, curtainWaits   (optional)
├── settings.json            face-wide settings            (optional)
├── editor.json              what can be changed per widget (optional)
└── index.html                the page itself                (required)
```

OmniCore serves `index.html` as-is -- no build step, no server-side
templating, nothing evaluated on your behalf. Whatever you write is exactly
what gets sent to the browser (with two small additions -- see §6). This
means a theme downloaded from anywhere is safe by construction: it can only
ever render data a face already hands it, because it has no way to reach
anything else.

Your entire job is: fetch what the face gives you, decide how it looks.
That's it. You never touch a database, never write anything back except
through the one narrow path in §8, and never need to know what any
particular module does.

---

## 2. The three calls that give you everything

### `GET /identity`

Call this once, on load. It tells you what you're displaying:

```json
{
  "id": 4001,
  "name": "Living Room",
  "title": "Home",
  "theme": "my-theme",
  "themeConfig": { "accent": "Blue" },
  "instances": [
    {
      "id": "weather-3f2a91bc",
      "module": "weather",
      "label": "Regina",
      "themeConfig": { "size": "Wide" }
    }
  ]
}
```

A few things worth knowing about this shape:

- **`title` is cosmetic and may be blank.** It's what a human named the
  dashboard for display purposes -- not the same as `name`, which is the
  admin's own label and isn't meant for the screen at all. If `title` is
  empty, show no heading. Don't fall back to `name`.
- **`themeConfig` is already resolved for you** -- your settings, merged
  with your own declared defaults for anything the user hasn't touched.
  You never see another theme's settings, and you never see the raw
  stored values, only the resolved ones.
- **Each instance's `themeConfig` is separately resolved**, against
  your `editor.json` (§5): its `size` (one of your size names, or a
  percentage when you have none), `hidden` (when you offer hiding) and
  your per-widget settings. This is where a widget's size lives, if your
  theme has a size concept at all.
- **You never see a module's own settings.** How a module was set up --
  including, for a module that can show its data in more than one shape,
  which shape it's showing -- is the module's business. You give a widget
  room, and its size decides how many of its pieces it shows; the module
  decides what those pieces are. (Before OmniCore 1.18.1 each instance also
  carried the module's `config` here. Nothing should have been reading
  it, and it's gone.)

### `GET /api/<instanceId>`

Call this once per instance, every time you refresh. This is where the
actual content comes from.

```json
{
  "title": "Weather",
  "content": [
    { "type": "text", "emphasis": "primary", "value": "17°C" },
    { "type": "text", "emphasis": "secondary", "value": "Cloudy" },
    { "type": "pair", "label": "Humidity", "value": "62%" }
  ],
  "updated": "2026-08-26T18:30:00.000Z"
}
```

An envelope can also carry **`"data-source"`** (OmniCore 1.19.8): one
line saying where the data came from, such as `"data-source": "Environment
Canada"`. It's there only when the module named a source. Show it however
suits your theme (a small line at the foot of the tile, a tooltip, the back
of a flipped tile); some services allow their data to be shown only with
credit, so a theme that has room for it should show it. A change of source
changes the ETag, the same as a change of content.

How much of a module's content comes back is the widget's size, the most
important decision your theme makes -- the whole of §4 is about it. `title` here is
already the resolved one (the instance's label if it has one, otherwise
whatever the module called itself) -- you don't need to reconcile it with
anything from `/identity`.

**Every response carries an `ETag` header, and it's the cheapest way to
know whether anything actually changed.** You're polling every few
seconds, and most of those answers are identical to the one before -- a
calendar feed that regenerates a few times a day, an idle machine
reporting the same CPU figure, a disk that hasn't moved. The tag is
built from the content alone, deliberately ignoring `updated` (which is
a fresh timestamp on every single call and would otherwise make the tag
useless):

```js
const response = await fetch(`/api/${instance.id}`);
const tag = response.headers.get("ETag");

if (tag === lastTag[instance.id]) {
  return; // same reading as last time -- nothing to redraw
}

lastTag[instance.id] = tag;
```

This matters most if your theme **animates on new data** -- flipping a
tile, sliding a number, fading something in. Without a signal from
OmniCore you'd have to diff your own rendered output to avoid animating
on every poll forever. The tag gives you the answer directly.

If you also want to skip downloading the body, send the tag back and
OmniCore will answer `304 Not Modified` with nothing in it:

```js
const response = await fetch(url, {
  headers: lastTag[id] ? { "If-None-Match": lastTag[id] } : {},
});

if (response.status === 304) {
  return; // unchanged, and no body was sent
}
```

**Only ask for that if you're ready to handle a 304.** OmniCore never
sends one unless you send `If-None-Match` first, precisely so that a
theme which knows nothing about any of this keeps getting plain 200s
forever. If your fetch code treats a non-OK response as a failed tile --
a very reasonable thing to write -- then adding the header without
handling the 304 would make your own tiles go blank.

### `GET /time`

Not tied to any instance -- call it whenever your theme wants to show the
current time itself, with no module involved at all (a corner clock baked
into your own layout, say):

```json
{ "timestamp": "2026-09-06T18:30:00.000Z", "timezone": "America/Regina" }
```

This is the same snapshot a Clock-style module receives through
`omni.time()` on the server side -- you're just reaching it directly,
since it's read-only data with nothing to configure and nothing for a
module to usefully sit in front of. See §3's note on `time` blocks for
how to actually tick this forward between calls.

---

## 3. The Content Contract

Everything you receive arrives under **the Content Contract (TCC)**, the
agreement that makes a theme written by you work with a module written by
somebody else. It has one rule, and you are one half of it:

> The module describes **what it has**. You decide **how it looks**.

Colors, layout, animation, what to show and what to leave out: all yours.
The module's side of the bargain is that it never tries to make those
decisions for you. Your side is that you never assume what a module will
send.

A module says what it has in **Recognized Content Blocks (RCBs)**, block
types OmniCore knows by name. There are ten you might see:

```js
{ type: "text",       value, emphasis: "primary" | "secondary" | "body" }
{ type: "quote",      value }
{ type: "pair",       label, value, emphasis: "primary" | "secondary" }
{ type: "image",      url, alt, fit: "cover" | "contain" }
{ type: "background", url }
{ type: "progress",   value: 0..1, label }
{ type: "time",       kind: "clock", timestamp, timezone }
{ type: "time",       kind: "timer", timestamp, position, counting, running, duration }
{ type: "graphdata",  points: [ { x, y } ], unit }
{ type: "event",      start, end, summary }
{ type: "qr",         value, label, svg }
```

**You are not required to render every type differently.** A minimal theme
could treat every block the same way and just print its `text` field --
that would work, just plainly.

**You must have a fallback for types you don't recognise.** New block
types get added to OmniCore over time. A module using one you've never
heard of should still show _something_ rather than nothing -- every block
carries a `text` field precisely for this:

```js
function renderBlock(block) {
  if (block.type === "text") {
    /* ... */
  }
  if (block.type === "pair") {
    /* ... */
  }
  // ... your known types ...

  // Anything else -- including types that don't exist yet
  return block.text ? escapeHtml(block.text) : "";
}
```

Skip this and your theme silently breaks the moment OmniCore ships a new
block type. This is the single most common way a theme goes stale.

**`image` vs `background` mean different things.** An `image` is content
that belongs inside that specific tile. A `background` is a picture meant
for the whole dashboard, offered up as a candidate -- nominated by the user
in your `instance` setting (§5), not decided by you or by the module. A
`background` block should never render inside a tile.

**Image URLs are already safe to use directly.** OmniCore has proxied them
before you ever see them -- `block.url` points back at OmniCore itself, not
wherever the module actually got the picture from. Just put it in an `<img
src>` or a CSS `background-image`; there's nothing else to do.

**`time` blocks keep ticking on your page, and OmniCore does the ticking
for you.** Nothing on the server keeps a clock running between your polls
-- a module only runs when asked -- so since 2.1.0 OmniCore puts its
**clock engine** on your page (`window.omniClock`, there before your own
scripts run). You never do the arithmetic, never read a time zone, and
never turn a time into 12 or 24 hours:

```js
// Read a block for what to draw, with its widget's settings (its
// themeConfig from /identity, or what the Advanced Editor sent)
const reading = omniClock.read(block, instance.themeConfig);

// A clock: hours (0-23), hour (as shown), minutes, seconds, seconds2
// ("07"), meridiem ("PM", or "" in 24-hour), time ("8:41"), text
// ("8:41 PM"), year, month, day, weekday, weekdayName, monthName.
// A timer: position, counting, running, done, duration, fraction,
// days, hours, minutes, seconds, text ("2:59").

// And when to redraw: on every second, or every minute for a face
// without seconds. Returns a function that stops it.
const stop = omniClock.tick(() => redrawClocks(), { every: "second" });
```

Hand it the newest block after every poll: that's its new starting point,
so a clock never drifts for long, and it turns over on OmniCore's seconds,
so every clock on the page turns together. Nothing new comes over the
network every second. A tick isn't new data, either: don't treat one as a
change worth an animation.

There are two kinds: a **`clock`** (what time it is somewhere) and a
**`timer`** (how much time: a stopwatch counting up, a countdown counting
down, a song's progress counting up with a `duration`; it stops at its
end). How you draw them is yours: your `clockFaces` in `editor.json` (§5)
say which ways you have, and each widget's `themeConfig.clockFace` says
which one it picked. A theme with no faces for a kind shows `block.text`,
which already reads in the widget's 12 or 24 hours.

**`graphdata` hands you raw points; how they become a chart is entirely
your call** -- bars, a line, dots, whatever fits your theme. There's no
`kind` to branch on the way `time` has one.

**`qr` blocks arrive already drawn.** A module only sends `value` (what
the code holds) and maybe a `label` (what scanning it does); OmniCore
adds `svg`, a complete drawing of the code. Your job is placement and
size, nothing else. When there's no drawing, print `text`, never `value`:
since 2.0.0 a module can give `text` words of its own (a `fallback`) when
its code holds something that shouldn't be read out, like a Wi-Fi
password:

```js
if (block.type === "qr") {
  // No drawing (value empty or too long for a QR code) -- show the text
  if (!block.svg) return block.text ? escapeHtml(block.text) : "";

  return (
    '<div class="qr">' +
    block.svg +
    (block.label ? "<div>" + escapeHtml(block.label) + "</div>" : "") +
    "</div>"
  );
}
```

**Insert `svg` as markup, as-is -- it's the one field built for that.**
It's safe because OmniCore generates it from the code's squares alone:
the module's text is never inside it, and anything a module tries to
send as `svg` is replaced before you see it. Everything else a block
carries still gets escaped like always, `label` and `text` included.

**Give it room, and leave its colours alone.** The drawing has a
`viewBox` and no fixed size, so it fills whatever box you give it; make
that box square and as large as the tile allows, because a phone reads a
big coarse code from much further away than a small one. It's black on
white with a blank border on purpose -- many scanner apps can't read an
inverted code, and none can read one without that border. You can
restyle `.omni-qr-dark` and `.omni-qr-light`, but test it with a real
phone if you do.

**`event` blocks are raw calendar data, and the calendar is yours to
draw.** A module hands you one block per event and nothing else -- no
"today", no grid, no idea which ones matter:

```js
{ type: "event", start: "2026-09-15T09:00:00.000Z",
                 end:   "2026-09-15T11:00:00.000Z", summary: "Team standup" }

{ type: "event", start: "2026-09-20", end: "2026-09-22", summary: "Eid holiday" }
```

You get everything inside the window the module reads, which may be far
more than you intend to show. Grouping events into days, laying out a
month or a week, marking today, deciding how many fit -- all yours. Use
the device's own clock for "now"; a module can't tell you that, and
`GET /time` gives you OmniCore's if you'd rather use the server's.

**Read the shape of the date before you touch it.** A full ISO instant
is a specific moment. A bare `YYYY-MM-DD` is an all-day event: a whole
calendar day with no time and no timezone in it at all.

```js
function readEventDate(value) {
  const bare = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  // All-day -- build a LOCAL date from the parts
  if (bare) {
    return new Date(Number(bare[1]), Number(bare[2]) - 1, Number(bare[3]));
  }

  return new Date(value); // a real instant
}
```

**`new Date("2026-09-20")` is the trap.** JavaScript reads a bare date
string as UTC midnight, which is the evening of the 19th anywhere west
of UTC -- so an all-day event quietly renders on the wrong day for a good
chunk of the world, and looks perfectly fine wherever you tested it.
Take the string apart and build a local date, as above.

**`end` is always there, and for all-day events it's the last day the
event is actually on** -- inclusive, so a three-day holiday starting the
20th ends on the 22nd, not the 23rd. An event with no duration has `end`
equal to `start`.

---

## 4. Sizes -- a share of each module's pieces

### What a size is

Every widget has some amount of space. A module can produce more content
than fits, less content than a large widget could show, or anything in
between -- and it has no idea, on its own, which is true for any given
widget.

Since OmniCore 2.1.0 every module says what its **pieces** are: a value, a
picture, a clock, an event, each with its block type, in the order its user
cares about. **A widget's size is a percentage of those pieces**, from 1 to
100. OmniCore turns it into a number of pieces the same way for every
module (the percentage of all of them, rounded up, at least one), and the
module sends those, most important first. 100 is everything; 1 is the one
piece that matters most.

**What a piece is belongs to the module, not to you.** A weather module's
pieces are its readings, a world clock's are its clocks, a calendar's
events are one list. You never learn what a piece means -- only how many
came back, of which types, and that the first is the one to show biggest.

### Your sizes, or a percentage

You decide how people size widgets in your theme, in your `editor.json`
(§5):

- **A percentage, as it is.** Leave `sizes` out and every widget gets a
  Size from Least to All, saved as a number from 1 to 100. Good for a
  theme where a widget can be any size: it grows with its share.
- **Sizes of your own.** Name them (Small, Wide, Large...) and give each a
  `percent`. People pick a name; the module is asked for that percentage.
  Your page lays the widget out by its name.

Either way you just call `/api/<instanceId>`: OmniCore knows the widget's
size, so you never send one.

### If your theme has no size concept at all

Perfectly valid -- some layouts don't have this notion. Don't ship an
`editor.json` (§5): your theme isn't editable, OmniCore offers no size for
it, and every module sends everything. To ask for less, say the percentage
yourself:

```
GET /api/weather-3f2a91bc?percent=30
```

(Until OmniCore 2.1.0 a theme sent a count of pieces, `?count=`, and before
that a 1--100 "richness". Neither is read any more.)

---

## 5. Settings -- face-wide and per-instance

**You never build a settings UI.** You declare what you need, and OmniCore
renders a form from the declaration -- in the admin face and in the setup
wizard, using the exact same renderer every other theme and module use.
This is what keeps every settings page looking consistent no matter who
wrote it.

### `settings.json` -- one set, for the whole face

```json
{
  "settings": [
    {
      "key": "accent",
      "label": "Accent colour",
      "type": "select",
      "options": ["Blue", "Red", "Green"],
      "default": "Blue"
    },
    {
      "key": "background",
      "label": "Background",
      "type": "select",
      "options": ["Solid colour", "Wallpaper"],
      "default": "Solid colour"
    },
    {
      "key": "wallpaperColor",
      "label": "Colour",
      "type": "color",
      "default": "#1d1d1d",
      "showWhen": { "key": "background", "equals": "Solid colour" }
    },
    {
      "key": "wallpaper",
      "label": "Wallpaper from",
      "type": "instance",
      "provides": "background",
      "showWhen": { "key": "background", "equals": "Wallpaper" }
    }
  ]
}
```

Available `type`s: `text`, `url`, `number`, `password`, `boolean`,
`select` (needs `options`), `color`, `location`, `instance`, `priority`
(a reorderable list -- stores an array, in the user's order), `slider`
(unreleased, after 2.0.2: words under a track and no numbers, stores a
whole number from 0 to 100), `brightness` (unreleased, after 2.0.2: the
Appearance tab's Picture brightness control, stores -50 to 50), `direction`
(unreleased, after 2.0.2: a dial for which way a gradient runs, stores 0
to 359 degrees) and `picture` (unreleased, after 2.0.2: a picture of the
user's own, in your own settings.json only).

**A `slider`** is for a choice that's a feel rather than a figure, like how
fast something moves:

```json
{ "key": "speed", "label": "Auto Scroll Speed", "type": "slider",
  "labels": ["Slower", "Slow", "Fast"], "default": 50 }
```

The words go under the track, evenly (the first under the left end, the
last under the right), and the user never sees a number. Your theme gets
`themeConfig.speed` as a whole number from 0 to 100, 50 when nothing was
picked and there's no `default`, and turns it into whatever it means.

**A `brightness`** is OmniCore's own Picture brightness control, for a picture
of yours:

```json
{ "key": "wallpaperBrightness", "label": "Wallpaper brightness", "type": "brightness" }
```

The user sees the setting's name with a reading beside it (**Original**, "20%
darker", "15% brighter") and the slider under them, exactly as on the
Appearance tab. You get `themeConfig.wallpaperBrightness` as a whole number from -50
(50% darker) to 50 (50% brighter), 0 when nothing was picked and there's no
`default`. Use it the way OmniCore does on its own backdrop:

```css
filter: brightness(calc((100 + var(--brightness)) / 100));
```

**A `direction`** is which way a gradient runs, picked on a dial:

```json
{ "key": "gradientDirection", "label": "Direction", "type": "direction",
  "default": 135, "colours": ["backgroundColor", "backgroundColor2"] }
```

The user sees a round dial filled with the gradient, with a knob on its
edge where it runs to, and the direction in words beside the name ("Top
left to bottom right", or the degrees in between). The knob snaps to the
eight compass directions; the arrow keys step 45°. `colours` (optional)
names your two colour settings, so the dial shows the real gradient and
follows them. You get `themeConfig.gradientDirection` as whole degrees
from 0 to 359, counted the way CSS counts them, so it goes straight in:

```js
const angle = config.gradientDirection; // 180 (top to bottom) when nothing was picked and there's no default
backdrop.style.background = `linear-gradient(${angle}deg, ${config.backgroundColor}, ${config.backgroundColor2})`;
```

**A `picture`** is a picture of the user's own, uploaded on the face's theme
page (JPEG, PNG or WebP, up to 20 MB):

```json
{ "key": "wallpaperPicture", "label": "Your picture", "type": "picture" }
```

You get `themeConfig.wallpaperPicture` as the picture's address on your
face's own server (`"/theme-picture/picture-1a2b3c4d5e6f.jpg"`), ready for
an `<img>` or a CSS `url()`, or `""` when none has been picked. OmniCore
keeps the file, and deletes it once nothing uses it (the setting cleared or
given another picture, or the face deleted). Only your own settings.json
can have one, for now: in `editor.json`'s `perWidget` it's skipped.

**On the face's theme page** (unreleased, after 2.0.2) your settings sit
beside a live copy of the face, in boxes. Two things in settings.json shape
that page, and nothing else:

- **`group`** puts a setting in a box with that name. Boxes come in the
  order each group first appears; settings without one share a box. Keep
  them few and plain: "Tiles", "Background", "Motion".
- **`swatches`** on a `select` draws its choices as colour chips rather
  than words, each named on hover and for a screen reader:

```json
{ "key": "accent", "label": "Accent colour", "type": "select", "group": "Tiles",
  "options": ["Blue", "Teal"], "swatches": { "Blue": "#0078d7", "Teal": "#00b294" } }
```

  On a `color` it gives the colour wheel quick picks. Every colour box in
  OmniCore opens OmniCore's own colour wheel (the one in Appearance's
  Background) instead of the browser's picker, and the preview follows it
  as it's dragged:

```json
{ "key": "tileCustom", "label": "Custom colour", "type": "color", "default": "#0078d7",
  "swatches": { "Blue": "#0078d7", "Teal": "#00b294", "Green": "#107c10" } }
```

  A setting named the same as its box ("Rows" in a box called Rows) leaves
  its name, and its help's ⓘ, to the box's heading.

The page is compact on its own: `help` goes behind an ⓘ by the setting's
name, a `boolean` is a switch at the end of its name's line, and a `select`
with two to six short choices (up to 14 letters each) is a row of buttons.
So short option names pay off: "Accent | Vivid | Overall" sits in a row,
"Wallpaper's vivid colour" makes it a dropdown. A setting named the same as
its box ("Background" in Background) leaves its name to the box. What your
theme receives doesn't change: still the option's text.

The copy of the face beside them is your page, opened small, and its
`<html>` carries `data-omnicore-preview`. Numbers and words are only noise
at that size, so consider drawing a simpler version there: the look your
settings change (colours, sizes, the wallpaper, motion), without the data.
It also saves asking every module for content no one can read.

```js
const preview = document.documentElement.hasAttribute("data-omnicore-preview");
```

The copy also shows the page's settings **as they change, before Save**,
if you listen for them. OmniCore tidies them exactly as Save would and
hands them over in the same shape as `/identity`'s `themeConfig`:

```js
window.addEventListener("omnicore:preview-settings", (event) => {
	const config = event.detail.themeConfig;
	applyMySettings(config); // repaint; lay out again if the shape changed
});
```

Repaint what you can on the spot rather than reloading: the user is moving
a slider and watching. Keep using these settings when you re-read
`/identity` while previewing (the saved ones haven't changed yet), and note
that `window.omniPreviewSettings` holds the latest, should your page start
after one arrived. A theme that doesn't listen shows the change after Save,
when the face reloads.

**`showWhen: { key, equals }`** hides a field unless another field on the
same form currently has a matching value (`equals` can be a string or an
array of strings). It's how you avoid showing a gradient's second colour
picker when the background isn't set to a gradient -- the field simply
doesn't render until it's relevant, and updates live as the user changes
the controlling field. (Unreleased, after 2.0.2: it grows into place, and
shrinks away, rather than jumping; and a field that follows one that's
hidden is hidden too, so `showWhen` can chain: your own picture, under
"Wallpaper from", under "Background: Wallpaper". List the field after the
one it follows.)

**The `instance` type** is how you get a reference to one of the face's
own modules -- most commonly for wallpaper. `provides: "background"`
restricts the list to modules that actually declared they can supply one
(see the module guide), so a user picking a wallpaper source never sees
something like a Docker status module offered as an option.

Give it **`picture`** (unreleased, after 2.0.2), the key of one of your
`picture` settings, and the list offers **Your own picture** after the
widgets, and no **None**: someone who asked for a wallpaper wants one. You
get the instance's id, or `"picture"` when they picked their own (then use
that picture setting). Nothing usable stored (nothing picked yet, or that
widget was taken off the face) arrives as the first widget that can supply
one, or `"picture"` when none can. Show the picture setting only with it:

```json
{ "key": "wallpaper", "label": "Wallpaper from", "type": "instance",
  "provides": "background", "picture": "wallpaperPicture" },
{ "key": "wallpaperPicture", "label": "Your picture", "type": "picture",
  "showWhen": { "key": "wallpaper", "equals": "picture" } }
```

The values you get back arrive in `themeConfig` from `/identity`, already
resolved against your `default`s.

### `editor.json` -- what can be changed about each widget

This is entirely optional (OmniCore 2.1.0, in place of
`instance-settings.json`). It's how sizing (§4) reaches the user without
your theme ever writing anything, and it makes your face editable in the
**Advanced Editor**:

```json
{
  "sizes": [
    { "name": "Small", "percent": 10, "shape": [1, 1] },
    { "name": "Medium", "percent": 30, "shape": [2, 2] },
    { "name": "Wide", "percent": 50, "shape": [4, 2] },
    { "name": "Large", "percent": 100, "shape": [4, 4] }
  ],
  "defaultSize": "Wide",
  "hide": true,
  "order": true,
  "perWidget": [],
  "clockFaces": [
    { "name": "Digital", "kinds": ["clock", "timer"] },
    { "name": "Analog", "kinds": ["clock"] }
  ],
  "answers": ["play", "pause", "show", "try"]
}
```

| Key           | What it says                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `sizes`       | Optional. Your sizes, each with a `name` and the share of a module's pieces it shows (`percent`, 1 to 100). `shape` (wide, tall, in whole cells) only draws a little picture of the size on its button. Left out: every widget gets a percentage of its own (§4). |
| `defaultSize` | Where a new widget starts: one of your sizes, or with none, a percentage. Left out: the first size, or 50.                    |
| `hide`        | `true` when your theme offers a way to hide a widget (it keeps running, off the screen). Without it you decide what to show.  |
| `order`       | `true` when people may rearrange the widgets.                                                                                  |
| `perWidget`   | Settings you offer on every widget, declared like any setting (a colour, say), in the picked widget's pane. A `showWhen` looks at the same widget's settings, so a widget's own colour can appear only when it picks Custom. They can't be called `size`, `hidden`, `clockFace` or `clockHours`. |
| `clockFaces`  | The ways you draw a `time` block (since 2.1.0), each with a `name` and the `kinds` it draws (`"clock"`, `"timer"`). Only a widget whose pieces show time gets a **Clock face**, from the faces that draw its kind; the first is where it starts, and the pane shows no choice when there's only one. A widget with a clock also gets **24 or 12 hours**, whatever your faces: every face draws both, since the clock engine turns the time into them. You get both in the widget's `themeConfig` (`clockFace`, `clockHours`). A face that isn't right is left out, with a line in the log. |
| `answers`     | What your page answers in the Advanced Editor besides drawing itself: `"play"`, `"pause"`, `"show"`, `"try"` (below). Left out: none. |

Each instance gets its own values, which arrive as `instance.themeConfig`
in `/identity`: `size` (one of your names, or a number), `hidden` (`true`
or `false`) and your keys. **`/identity` lists the instances in the face's
order** for your theme, as the editor saved it, so draw them in the order
you're given. A module that doesn't want a widget by default (a wallpaper
source, say) starts hidden when you offer hiding; a size you no longer have
becomes your default.

**A file that's there but wrong counts as no file at all**: your theme
isn't editable, and OmniCore's log says what's wrong (a size without a
percent, two sizes with one name, a `defaultSize` you don't have). It's
never half editable. Keys from before it was settled (`layout`, `tiles`,
`span`, `fits`, `fetches`) are no longer read.

**None of this is theme-wide.** A face using two instances of the same
module -- two weather widgets, say -- can have completely different sizes
for each, because the values live per instance, not per theme.

**Every field applies to every widget.** Some modules can show their data
in more than one shape (a calendar's month grid and agenda list, say), but
you never learn which one a widget is showing, and you don't need to: size
the widget, and the module fits its content to its share. A `widgets` key
on one of your fields means nothing and is ignored.

### In the Advanced Editor -- your page draws the face

The Advanced Editor (click the copy of the face on its theme page, or
Create Dashboard's Arrange step, before Review) shows **your own page**,
drawing the face, in a window in the middle. Around it
OmniCore puts the list of widgets (to rearrange, when you allow `order`),
the picked widget's settings (its size, Hidden and your per-widget
settings) and the hidden ones. OmniCore never knows how your theme lays
anything out, scrolls, flips or spins: you draw, it holds the controls.

Your page is opened with `?omnicore-edit`, and OmniCore marks it before
anything runs:

```js
const editing = document.documentElement.hasAttribute("data-omnicore-edit");
```

In the editor, don't call `/api` for your widgets. Everything comes from
`window.omniEdit`, which OmniCore's script gives your page:

```js
omniEdit.on("draw", ({ widgets, order }) => {
  // widgets: one per widget, in order, shaped like /identity's instances
  // (id, module, label, themeConfig) plus what /api would answer:
  // title, content (placeholder blocks), percent and count
  drawFace(widgets);
});
```

`draw` comes whenever anything changes -- a size, the order, a setting -- so
the face follows straight away. `content` is made of placeholders: a block
of each piece's type, with names and `███` where a value goes. Draw them
with the same code you draw real ones with. A hidden widget comes with
`themeConfig.hidden` set: leave it out of the face, as you would on the
wall.

**Say which widget each element is**, with `data-omni-widget="<id>"` on the
element. That's all you say: clicking it picks that widget in the editor,
and OmniCore draws the editor's marks on top of your finished face, like a
pen on a page: an outline round every copy of the picked widget, and a
fainter one round the one under the pointer. It measures the marked
elements itself (where they are, how big, how round their corners) as
they move, so the outline follows your widget whatever you do with it.
**Draw no selection of your own**: which widget is picked is the editor's
business, so your page is never told. To have the outline hug a
different shape (the dial inside a square tile, say), mark that element
instead. If some widgets can't be reached (behind others, say), give them
`pointer-events: none`.

The rest is what you list in `answers`:

```js
// "play" and "pause": your motion (a belt that scrolls, a ring that turns)
omniEdit.on("play", () => startMoving());
omniEdit.on("pause", () => stopMoving());
omniEdit.motion({ canPlay: true, playing: false }); // say so whenever it changes

// "show": bring one widget into view
omniEdit.on("show", ({ id }) => scrollTo(id));

// "try": would you take this order and these sizes? Asked before a
// change is made, so the list skips a place you can't take, and a size
// or Hidden you'd refuse is greyed out
omniEdit.on("try", ({ widgets, order }) => ({ ok: fits(widgets) }));
```

A theme that doesn't answer `try` takes everything. An answer that doesn't
come in a moment counts as yes, so a slow page never holds the editor up.
Without `play` and `pause` there are no buttons under the face; without
`show` Previous and Next are left out.

**In Create Dashboard the face isn't made yet.** Your page draws a draft
of it, on the port the face will get, and nothing about it is saved until
Finish. `/identity` works as always, with the theme settings picked so far;
its widgets are called `wizard-instance-0`, `wizard-instance-1`... by their
places in the wizard, which is also what a setting of yours that names a
widget holds there. Nothing runs for a draft: `/api` answers each widget
with a line saying it shows once the face is made. Draw what you can (your
wallpaper, say) and carry on without the rest.

---

## 6. The reload script -- don't write your own

OmniCore automatically injects a small script into every HTML page you
serve, right before `</body>`. **You don't add it, and you can't remove
it.** It listens for a `face-changed` push and reloads the page when
something about the face changes -- a setting saved in the admin face, a
theme switch, anything.

This is deliberate: if themes had to remember to add this themselves, a
theme author forgetting it would leave a display permanently stuck, with
no way for the user to recover except walking up to it. Making it
automatic means every theme gets this behaviour whether the author thought
about it or not.

**Practically, this means:** don't build your own polling-and-reload logic
for settings changes -- it already happens. Your job is just to read
`/identity` and `/api/*` fresh each time your own page loads or refreshes
on its own schedule (§7); you don't need to detect settings changes
yourself.

### The fade in, and when to start your entrance

Since v2, OmniCore also adds a curtain right after your `<body>`: when a
face is opened (from a link, by its address, or for the first time), it
fades in from black, or from Beige Cream when OmniCore's own pages have
black text on their Default background. Not on a reload, which
is also how the script above refreshes a face, so a wall display never
flashes.

If your theme has an entrance of its own (tiles flying in, say), start it
when the curtain has lifted, not on load, or it plays hidden behind it.
OmniCore says when:

```js
function intro() {
	// your entrance
}

if (document.documentElement.hasAttribute("data-omnicore-revealed")) {
	intro();
} else {
	window.addEventListener("omnicore:revealed", intro, { once: true });
}
```

`omnicore:revealed` fires on `window` once the curtain is gone, about half
a second after the page opens, and `data-omnicore-revealed` is set on
`<html>` at the same moment, for a script that runs later. On a reload
there's no curtain, and the signal comes as soon as the page's scripts
have run.

Would rather do the whole entrance yourself, from black? Say so in
`theme.json`:

```json
{ "name": "My theme", "coreFade": false }
```

OmniCore then doesn't fade your face in, and the signal comes straight
away. Leaving a face still fades out. Leave `coreFade` out (or `true`) to
keep OmniCore's fade: a theme that says nothing gets it, so existing themes
keep working.

**Have something to fetch before you're worth looking at** (a wallpaper,
your first data)? Ask the curtain to wait (unreleased, after 2.0.2):

```json
{ "name": "My theme", "curtainWaits": true }
```

and tell OmniCore when you're ready:

```js
// The wallpaper has loaded and the tiles have their first content
window.omniReady();
```

The curtain stays down until then and lifts from there, so the first thing
anyone sees is your face as it's meant to look, not a wallpaper popping in
after it. It never waits more than 3 seconds: if your fetch is slow or
fails, or you forget to call it, the face is shown anyway. `omnicore:revealed`
still comes once the curtain has lifted, so an entrance that starts on it
plays after the wait. `omniReady()` is always there and harmless when
nothing is waiting (a reload, reduced motion), so call it every time.

With reduced motion turned on in the device's settings, there's no
curtain at all, and the signal comes straight away. Consider skipping your
own entrance then too (`matchMedia("(prefers-reduced-motion: reduce)")`).

---

## 7. Refreshing content

Nothing pushes new module data to you automatically -- only _face changes_
(settings, theme switches) trigger the automatic reload in §6. Actual data
-- a temperature ticking up, a new notification -- is on you to poll.

A simple approach:

```js
async function refresh() {
  const results = await Promise.all(
    identity.instances.map(async (instance) => {
      const response = await fetch(`/api/${instance.id}`);
      return { instance, data: await response.json() };
    }),
  );
  // render results
}

refresh();
setInterval(refresh, 5000);
```

Fetch every instance in parallel, not one after another -- a slow module
shouldn't hold up tiles that have nothing to do with it. Five seconds is a
reasonable interval; there's no requirement to match it exactly.

**Handle a fetch failing.** A module can be down, or an instance can have
been removed from the face entirely. Show something -- Tessera renders a
plain "Not responding" tile rather than leaving a gap.

---

## 8. What a theme must never do

**Never write anything, with one narrow exception you don't need to touch
yourself.** There is exactly one write endpoint reachable from a dashboard
face -- `POST /select-theme` -- and it exists solely for OmniCore's own
built-in fallback screen (shown automatically when a face has no valid
theme set). You will never call this from your own theme's code; it isn't
part of the theme contract, and it stops working the moment a real theme
is active. If you're curious why it exists at all rather than requiring a
login, `docs/ARCHITECTURE.md` §9 covers the reasoning.

**Never assume a module exists.** A face can have any combination of
instances, including none. Render an empty state gracefully rather than
assuming at least one tile will always be there.

**Never assume a block type will be present**, and always have the
plain-text fallback from §3.

**Never hardcode colors or sizing that ignore the user's own settings.**
If you declare an accent colour setting, use it -- don't ship a theme where
half the UI respects settings and half is hardcoded regardless.

---

## 9. A minimal complete theme

Enough to actually run -- one size, no settings, renders every block type
with a plain fallback:

```html
<!-- themes/minimal/index.html -->
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      body {
        background: #111;
        color: #fff;
        font-family: sans-serif;
        padding: 24px;
      }
      .tiles {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
      }
      .tile {
        background: #0078d7;
        padding: 16px;
        width: 200px;
        min-height: 120px;
      }
      .tile h3 {
        margin: 0 0 8px 0;
        font-size: 14px;
        opacity: 0.8;
      }
    </style>
  </head>
  <body>
    <h1 id="title"></h1>
    <div class="tiles" id="tiles"></div>

    <script>
      function escapeHtml(text) {
        return String(text).replace(
          /[&<>"]/g,
          (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
        );
      }

      function renderBlock(block) {
        if (block.type === "text") {
          return `<div>${escapeHtml(block.value)}</div>`;
        }
        if (block.type === "pair") {
          return `<div>${escapeHtml(block.label)}: ${escapeHtml(block.value)}</div>`;
        }
        if (block.type === "image") {
          return `<img src="${block.url}" style="max-width:100%">`;
        }
        // background blocks belong on the page, not in a tile -- skip
        if (block.type === "background") return "";

        // Unknown type: fall back to plain text
        return block.text ? `<div>${escapeHtml(block.text)}</div>` : "";
      }

      async function refresh(identity) {
        const results = await Promise.all(
          identity.instances.map(async (instance) => {
            const response = await fetch(`/api/${instance.id}`);
            return { instance, data: await response.json() };
          }),
        );

        document.getElementById("tiles").innerHTML = results
          .map(
            ({ instance, data }) => `
				<div class="tile">
					<h3>${escapeHtml(data.title || instance.module)}</h3>
					${(data.content || []).map(renderBlock).join("")}
				</div>
			`,
          )
          .join("");
      }

      async function start() {
        const identity = await (await fetch("/identity")).json();
        document.getElementById("title").textContent = identity.title || "";

        await refresh(identity);
        setInterval(() => refresh(identity), 5000);
      }

      start();
    </script>
  </body>
</html>
```

No sizes, no settings, no Advanced Editor -- but it satisfies the
full theme contract: it fetches `/identity`, fetches every instance, falls
back gracefully on unknown block types, and never writes anything.
Everything in §4 and §5 is additive on top of this.

---

## 10. Checklist before you call it done

- [ ] Fetches `/identity` once, and reads `title` (not `name`) for any
      on-screen heading
- [ ] Fetches every instance's data from `/api/<instanceId>`, with a
      `?percent=` only when it has no `editor.json` and wants less than
      everything
- [ ] Has a real fallback for block types it doesn't specifically handle
- [ ] Never renders a `background` block inside a tile
- [ ] Settings are declared in `settings.json` / `editor.json`, never built
      as custom UI
- [ ] If it has a size concept, `editor.json` declares it (with `hide` if
      hiding a widget is possible), each size with its `percent`
- [ ] With an `editor.json`, the page draws itself from `omniEdit`'s
      `draw` when opened with `?omnicore-edit`, marks each widget with
      `data-omni-widget`, and lists in `answers` only what it answers
- [ ] Handles a failed instance fetch without breaking the rest of the page
- [ ] Handles zero instances without breaking
- [ ] Doesn't attempt to write anything, and doesn't try to reimplement the
      reload behaviour §6 already gives it for free
- [ ] An entrance animation, if it has one, starts on `omnicore:revealed`
      (§6), or `"coreFade": false` is in `theme.json`

---

## 11. Getting it in front of anyone

A theme on your own machine only helps you. Getting it into the
Marketplace means:

1. Push it to a public repo -- its own, or a subfolder of one with several
   themes or modules in it.
2. Open a pull request against the registry repo, adding one entry that
   names your repo, the commit to pin, and a `path` if it's not at the
   repo's root.

Full details -- the entry's exact shape, why it pins a commit rather than a
branch, how one repo can hold several themes -- are in
`docs/ARCHITECTURE.md` §5b, and in the registry repo's own README.
