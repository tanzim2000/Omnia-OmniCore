# Building a module for OmniCore

> © 2026 Tanzim Ahmed. All rights reserved. You may read and link to this
> document and quote short passages with credit. Its code examples are
> 0BSD: copy them into your own work freely. See
> [LICENSING.md](https://github.com/tanzim2000/Omnia-OmniCore/blob/main/LICENSING.md).

This is a practical guide to writing a module. If you want the reasoning
behind the design rather than instructions for using it, read
`docs/ARCHITECTURE.md` first -- this guide assumes you've either read that or
don't need to.

By the end of this you'll have a working module, understand pieces and the
count well enough to use them properly, and know the handful of rules that
keep a module playing fairly with themes it's never seen.

---

## 1. The shape of a module

A module is a folder under `modules/`. At minimum:

```
modules/my-module/
└── index.js
```

`index.js` exports exactly one function:

```js
module.exports = async function (config, count, omni) {
  return {
    title: "My Module",
    content: [
      /* blocks -- see §3 */
    ],
    updated: new Date().toISOString(),
  };
};
```

That's it. No routes, no HTML, no imports of Express. OmniCore finds your
folder, calls your function, and does everything else -- routing, caching
your response's images, handing your output to whichever theme is
displaying it.

**`config`** is your module's settings for this particular instance,
already resolved against your schema's defaults (§4). If you declared no
settings, this is `{}`.

**`count`** is how many of your pieces this widget shows: a whole number of
1 or more. You say what your pieces are; OmniCore works out how many of
them the widget's size comes to. This is the part most guides for
tile-based systems skip, and it's the part that matters most here -- §2 is
entirely about it.

**`omni`** is the only way to reach anything OmniCore provides -- network
fetching, storage, whatever gets added later. Never
`require("../../core/...")`; a module that reaches for core files by
relative path breaks the moment it's installed anywhere other than
exactly where OmniCore's own layout expects, which after installation
is never guaranteed. See §7 for the one you'll actually use.

You return a `title` (shown as the tile's heading unless the instance has
its own label, which wins), a `content` array of blocks, and an `updated`
timestamp.

---

## 2. Pieces and the count -- the one thing to actually understand

### The problem it solves

A dashboard has widgets of different sizes. A naive design would let each
theme trim your content to fit -- cut rows until it stops overflowing. That
produces bad results: information gets sliced off arbitrarily, and the theme
has no idea which of your pieces matter most.

### The agreement

**You say what your pieces are. The user says which matter most. The
widget's size says how many of them it shows.**

A piece is one thing you can show: a value, a picture, a clock, a progress
bar, an event. Usually it's one block (§3), and every piece says which type
of block it is. You declare your pieces in your **Info order**, a
`priority` setting (§4) whose options are pieces, each with a `name` and a
`type`:

```json
{
  "key": "fieldOrder",
  "label": "Info order",
  "type": "priority",
  "options": [
    { "name": "Next time", "type": "text" },
    { "name": "Next prayer", "type": "text" },
    { "name": "Later prayers", "type": "pair", "upTo": 4 }
  ],
  "default": ["Next time", "Next prayer", "Later prayers"]
}
```

`type` is one of the block types: `text`, `quote`, `pair`, `image`,
`background`, `progress`, `qr`, `time`, `graphdata`, `event`.

A `time` piece also says which kind of time it is, `clock` or `timer`
(§3): `{ "name": "Clock", "type": "time", "kind": "clock" }`. It's a type
of data, like `type`, so a theme and the Advanced Editor know before your
module runs that the widget shows a clock: that's what gets it a Clock
face and 12 or 24 hours. A time piece without a kind counts as a mistake,
like any other here.

A **list** -- events, containers, clocks, prayers -- is one piece that can
be there several times. `upTo` says how many at most: a whole number, or
the key of one of your own `number` settings, so the user picks
(`"upTo": "maxEvents"`). A list counts as many pieces as it can be there.

**This is required.** A module that doesn't say what its pieces are isn't
supported by OmniCore 2.1: it isn't called, its widget says "Needs updating
for OmniCore 2.1", and the log says so once.

Why in the Info order rather than `module.json`? Because the user puts the
pieces in order there, and because a module's pieces can depend on its
settings. A weather module with three sources, each giving different
readings, has three Info orders, each shown only for its source
(`showWhen`), and the one shown for the widget is the one that counts. The
same goes for widget types (`widgets` tags, below).

### How much a widget gets

A widget's size, to OmniCore, is a percentage: how much of your pieces it
shows, from 1 to 100. A theme with sizes of its own (Small, Wide...)
translates each one to a percentage; you never learn which. OmniCore turns
the percentage into your count, one rule for every module:

```
count = the percentage of all your pieces, rounded up, never less than 1
```

So 30% of 10 pieces is 3, and 1% of anything is your first piece, the one
that matters most. With the Info order above, Later prayers counts 4, so
there are 6 pieces: 50% is 3, the next time, the next prayer and one later
prayer.

Every time OmniCore calls your function it hands you `count` and
`omni.pieces`: the names of the pieces the count covers, **in the user's
order**, a list's name as many times as it's there:

```js
omni.pieces; // ["Next prayer", "Next time", "Later prayers"]
```

Send exactly those, in that order:

```js
const content = [];
let later = 0;

for (const name of omni.pieces) {
  if (name === "Next time") {
    content.push({ type: "text", emphasis: content.length ? "secondary" : "primary", value: formatTime(next) });
  } else if (name === "Next prayer") {
    content.push({ type: "text", emphasis: content.length ? "secondary" : "primary", value: nextName });
  } else if (name === "Later prayers" && comingUp[later]) {
    const prayer = comingUp[later++];
    content.push({ type: "pair", label: prayer.name, value: formatTime(prayer.time) });
  }
}
```

Position is importance: the first piece is the one worth reading from across
a room, and it survives even the smallest widget. When a list has fewer
things than it could (two events this week, not ten), send what there is.

### Why this split works across themes with nothing in common

**Neither side ever learns the other's vocabulary.** You never find out
whether 30% came from a tile called "Medium" or from a theme where every
widget has a slider. The theme never finds out what your pieces mean, only
how many there are and of which types, most important first. That's what
lets one module work correctly in a theme with four named sizes and in
another with a percentage on every widget.

It also lets OmniCore's Advanced Editor show your widget in any theme
without calling you at all: it hands the theme a placeholder block of each
of your pieces' types.

### What if you send more?

Nothing stops you -- a module that always returns everything regardless of
`count` still runs. But it will overflow small widgets (themes trim as a
safety net, so nothing actually breaks the layout, but the trimming is
blind and will cut your content wherever it happens to run out of room,
which usually isn't where you'd choose). Honouring the count is the module
contract. It's the standard your module will be judged against.

(Until OmniCore 2.1.0 the theme sent a 1--100 "richness" instead, and
every module turned it into a count its own way, through `omni.share()`
and `omni.visible()`. All three are gone. A module that declares its pieces
needs OmniCore 2.1.0 or later: say `minOmniCore: 2.1.0` in its Registry
entry.)

---

## 3. The Content Contract

Everything you send travels under **the Content Contract (TCC)**, the
agreement that makes a module written by you work with a theme written by
somebody else. It has one rule:

> You describe **what you have**. The theme decides **how it looks**.

No colors, no sizes, no HTML, no sentences with the label baked in. That
decision belongs entirely to the theme, and honouring it is what lets any
theme render your module without knowing what your module does.

You say what you have in **Recognized Content Blocks (RCBs)** -- block
types OmniCore knows by name. There are ten:

```js
{ type: "text",       value, emphasis: "primary" | "secondary" | "body" }
{ type: "quote",      value }
{ type: "pair",       label, value, emphasis: "primary" | "secondary" }
{ type: "image",      url, alt, fit: "cover" | "contain" }
{ type: "background", url }
{ type: "progress",   value: 0..1, label }
{ type: "time",       kind: "clock", timestamp, timezone }
{ type: "time",       kind: "timer", timestamp, position, counting: "up" | "down", running, duration }
{ type: "graphdata",  points: [ { x, y } ], unit }
{ type: "event",      start, end, summary }
{ type: "qr",         value, label, fallback }
```

Field-by-field specifications for every RCB, including which fields are
required, live in `docs/Architecture.md` under The Content Contract. What
follows here is the practical side: which one to reach for, and the
mistakes worth not making.

**`text` is a status line, not prose.** A number, a word, an error. If
you're sending an actual quotation, that's a `quote`, which exists
precisely so a theme can draw it as a pull-quote rather than as something
that looks like an error message.

**Never fold a label into a value.** `{ type: "pair", label: "Humidity",
value: "62%" }` is right; `{ type: "text", value: "Humidity 62%" }` is not.
The second looks identical in one theme and is broken in every other one --
no theme can hide that label, restyle it, or lay it out differently,
because by the time it arrives it is just a sentence. If your content has a
name and a value, send both, separately, every time. Use `emphasis:
"primary"` to say which one leads; what that looks like is the theme's
business.

**`image` vs `background`** -- both carry a picture, but they mean different
things. An `image` is content that belongs inside your tile. A `background`
is a picture meant to sit behind _everything on the dashboard_, not just
your tile -- a theme may offer to use it as wallpaper. Use whichever matches
what you're actually providing; a wallpaper-style module (Bing's picture of
the day, say) should emit both, since it's simultaneously a tile's content
and a candidate for the page background.

**Image URLs are handled for you.** Just put a real, reachable URL in
`block.url`. OmniCore proxies it -- fetching and caching it server-side --
so the display never talks to wherever your image actually came from. You
don't do anything differently; this happens automatically to every `image`
and `background` block.

**`time` is one instant plus a `kind`.** `timestamp` is always a raw ISO
string -- never decompose it into `{ hour, minute }` yourself, since a
theme needs the real instant to tick from and a decomposed local time is
genuinely ambiguous during a DST transition. Never format it either: no
12 or 24 hours, no seconds or not. That's the user's choice, per widget,
and OmniCore's clock engine turns the time into it on the theme's page.

- **`clock`** (+ `timezone`, an IANA name): what time it is somewhere.
  Send `omni.time().timestamp` and the zone of the place the user picked.
- **`timer`**: how much time. `position` is how many seconds at
  `timestamp`; `counting` is `"up"` or `"down"`; `running` says whether
  it's moving; `duration`, optional, is its whole length. A stopwatch
  counts up with no duration, a countdown counts down (to a date, send
  the seconds left), a song's progress counts up with its duration. It
  stops at its end: 0 going down, its duration going up. (Before 2.1.0
  these were three reserved kinds, `countdown`, `stopwatch` and
  `position`, which no module ever sent.)

Send a time once per call; the theme keeps it ticking between polls.

**`graphdata` is a series, nothing about how to draw it.** `points` is
just `{ x, y }` pairs in order; whether a theme turns that into a bar
chart, a line, or dots is entirely its call, which is why there's no
`kind` the way `time` has one -- one shape covers every rendering.

**`event` says what's on and when -- nothing about a calendar.** Emit one
block per event and let the theme decide what to do with them:

```js
{ type: "event", start: "2026-09-15T09:00:00.000Z",
                 end:   "2026-09-15T11:00:00.000Z", summary: "Team standup" }

{ type: "event", start: "2026-09-20", end: "2026-09-22", summary: "Eid holiday" }
```

Don't write strings like `"in 3 days"`. You can't know whether the theme
is drawing a month grid, a week strip, or a list -- and it already knows
the device's own date. Events are a list piece (§2): say `upTo` how many
at most (a setting of yours, so the user picks), and when the count cuts
the list short, send the soonest ones.

**A timed event uses a full ISO instant; an all-day event uses a bare
`YYYY-MM-DD`.** The shape of the string is how you say which it is --
there's no `allDay` flag. Never write an all-day event as an instant:
midnight UTC is the previous evening west of UTC, so the event shows up
on the wrong day. Keep the date as year/month/day the whole way through
and format it yourself rather than going via `toISOString()`.

**Always send `end`, even when your source didn't.** A theme shouldn't
have to handle a missing one. If the event has no duration, send `end`
equal to `start`. If you're reading ICS, note that its all-day `DTEND`
is _exclusive_ -- a holiday running the 20th to the 22nd is written as
`DTEND:20260923` -- so step it back a day before emitting, since `end`
here means the last day the event is actually on.

**`qr` is what goes in the code, never the code itself.** Send the
link (or whatever text) as `value`, and optionally a `label` saying what
scanning it does. OmniCore encodes it and hands the theme a finished
drawing -- you don't need a QR library, and you can't supply your own
drawing either: anything you put in an `svg` field is thrown away,
because a theme inserts that field into its page as raw markup.

```js
{ type: "qr", value: "https://ntfy.sh/GitHub", label: "Scan to subscribe" }
```

A theme that can't draw a code prints what's in it instead, which is fine
for a link. If your code holds something that shouldn't be read out as
text, send a `fallback` (since OmniCore 2.0.0): the words a theme prints in
its place. A code holding a Wi-Fi login would send the network's name.

```js
{ type: "qr", value: "WIFI:T:WPA;S:Home;P:secret;;", label: "Join Home", fallback: "Home" }
```

Keep `value` short where you can. A short link makes a small, coarse
code that a phone picks up from across a room; a long one makes a dense
code that needs the phone held close. Past roughly 2,300 characters it
won't fit in a QR code at all -- the block still arrives, and the theme
shows the text instead.

**A block's `text` field is optional and you can usually skip it.**
OmniCore derives a plain-text fallback for any block that doesn't supply
one -- that's what lets a theme render a block type it's never heard of
(new types get added over time) without breaking. You only need to set
`text` yourself if the derived version wouldn't make sense.

### If you don't want to think in blocks yet

You can return the older flat shape instead, and OmniCore converts it for
you:

```js
return {
  title: "My Module",
  primary: "72°F",
  secondary: "Partly cloudy",
  details: [
    { label: "Humidity", value: "58%" },
    { label: "Wind", value: "12 mph" },
  ],
  updated: new Date().toISOString(),
};
```

This is a fine way to get started, but it has no way to express which
piece matters most, images, or anything beyond one number and a list of pairs. Move to `content`
blocks once you want more than that.

### Saying where the data came from

If your data comes from a service, name it (OmniCore 1.19.8):

```js
return {
  title: "Weather",
  content: [ /* blocks */ ],
  updated: new Date().toISOString(),
  "data-source": "Environment Canada",
};
```

`data-source` sits next to `title`, not in `content`: it's a fact about
the whole widget, not one more thing to show in it. Keep it to the
service's name as it asks to be credited, one line. A theme decides how to
show it, and some services only allow their data to be shown with credit,
so if yours is one of them, this is how the credit reaches the screen.

---

## 4. Settings

If your module needs configuration -- an API region, a city, a refresh
interval -- declare it. Don't build your own settings UI; OmniCore renders
one from your declaration, which is what keeps every module's settings page
looking the same.

`modules/my-module/settings.json`:

```json
{
  "settings": [
    {
      "key": "refreshMinutes",
      "label": "Refresh every",
      "type": "number",
      "default": 15,
      "help": "Minutes between calls. Lower means more calls."
    },
    {
      "key": "units",
      "label": "Units",
      "type": "select",
      "options": ["Celsius", "Fahrenheit"],
      "default": "Celsius"
    }
  ]
}
```

Available `type`s: `text`, `url`, `number`, `password`, `boolean`, `select`
(needs `options`), `color`, `location`, `instance`, `priority`, `slider`
(unreleased, after 2.0.2: words under a track and no numbers; you get a
whole number from 0 to 100), `brightness` (unreleased, after 2.0.2: the
Appearance tab's Picture brightness control; you get -50 to 50),
`direction` (unreleased, after 2.0.2: a dial for which way a gradient
runs; you get 0 to 359 degrees, as CSS counts them, 180 being top to
bottom). A theme can also have `picture`; a module can't, for now.

A `slider` is for a choice that's a feel rather than a figure:

```json
{ "key": "speed", "label": "Scroll speed", "type": "slider",
  "labels": ["Slower", "Slow", "Fast"], "default": 50 }
```

The user sees only the words, spread evenly under the track. Your module
gets `config.speed` as a whole number from 0 (the left end) to 100 (the
right end), 50 when nothing was picked and there's no `default`. What it
means is yours to decide, and to change later without asking anyone.

**A `brightness`** is OmniCore's own Picture brightness control, for a picture
of yours:

```json
{ "key": "wallpaperBrightness", "label": "Wallpaper brightness", "type": "brightness" }
```

The user sees the setting's name with a reading beside it (**Original**, "20%
darker", "15% brighter") and the slider under them, exactly as on the
Appearance tab. You get `config.wallpaperBrightness` as a whole number from -50
(50% darker) to 50 (50% brighter), 0 when nothing was picked and there's no
`default`. Use it the way OmniCore does on its own backdrop:

```css
filter: brightness(calc((100 + var(--brightness)) / 100));
```

Every field can carry `default`, `help` (a one-line explanation shown under
the field), and `showWhen: { key, equals }` to hide it unless another field
has a matching value -- useful for "only show this when that mode is on."
`equals` can be one value or a list of them. For a checkbox (`boolean`),
use `true` or `false`: `{ "key": "notify", "equals": true }` shows the field
only while that box is ticked.

A field that isn't an object with a `key` -- a stray `null` left by a hand
edit, say -- is skipped with a line in OmniCore's log, and so is a choice in
`options` that isn't text or a number. The rest of your settings keep
working; nothing you get wrong in this file can stop a settings page from
opening.

Your function receives the resolved values as `config[key]`, with defaults
already filled in for anything unset.

A `number` field can also carry `unit`, a word to show beside the box:
`"unit": "km"` draws it as a short box with "km" after it, on one line,
instead of a box the full width of the page. It needs OmniCore 1.19.7; an
older one just leaves the word off.

### Choices that ask first -- `ask`

Some choices only work with something the person has to bring, like an API
key for a service that needs one. A `select` can name those options in
`ask`, and picking one asks first, in a pop-up (OmniCore 1.19.8):

```json
{
  "key": "source",
  "label": "Source",
  "type": "select",
  "options": ["Open-Meteo", "OpenWeatherMap"],
  "default": "Open-Meteo",
  "ask": {
    "OpenWeatherMap": {
      "question": "Do you have an OpenWeatherMap API key?",
      "text": "It's free: sign up at openweathermap.org.",
      "into": "owmKey",
      "prompt": "Your OpenWeatherMap API key",
      "placeholder": "Paste it here"
    }
  }
},
{
  "key": "owmKey",
  "label": "OpenWeatherMap API key",
  "type": "password",
  "showWhen": { "key": "source", "equals": "OpenWeatherMap" }
}
```

- **No** puts the choice back to what it was.
- **Yes** asks for the key in a second pop-up (`prompt` is its title,
  `placeholder` the grey text in its box), and writes the answer into the
  setting `into` names. Cancelling that pop-up puts the choice back too.
- When `into` already holds something, nothing is asked: the key is there.
- Without `into`, the question is all there is, and Yes simply takes the
  choice.

Only `question` is required. `into` has to name another setting in the
same file, best a `password` with a `showWhen` on the choice, so the key
can still be seen and changed later. An `ask` for an option the select
doesn't have, or on anything but a `select`, is dropped with a line in the
log. Works on a widget's page and in the setup wizard. An older OmniCore
just takes the choice without asking.

### The refresh setting -- call it `refreshMinutes`

Most modules that fetch something let the user say how often: pass it to
`omni.fetch` as `cacheSeconds: config.refreshMinutes * 60` (see section 7).
Call that setting `refreshMinutes`, a `number`, and OmniCore takes it from
there:

- It's drawn in a box of its own on the widget's page, titled **Refresh**,
  worded the same for every module: **Refresh every [ 15 ] minutes**. You
  don't add a `unit` or worry about the wording; your `label` is replaced,
  and your `help` line is kept under it, so use that to say something
  useful ("the picture only changes once a day").
- It's never under a minute. A box left empty, or 0, or a negative number
  isn't saved, and your module gets your `default` instead (or 1, if your
  default is under a minute). It decides how often OmniCore calls out to
  the internet for your widget, so a typo mustn't be able to make it call
  on every screen refresh.

Any other name is an ordinary number setting with none of this. Since
OmniCore 1.19.7; older versions show it among your other settings.

### The `priority` type -- letting the user order your content

A `priority` setting is a list the user puts in order. Your **Info order**
is one (§2): its options are your pieces, each `{ "name", "type" }`, and
every module has one.

You get `config.fieldOrder` back as an array of names in the user's order,
already reconciled against your `options` -- names you no longer declare are
dropped, and ones you have since added are appended. You never have to
handle a stale order yourself. `omni.pieces` is the top of it, as far as
the count goes, so you rarely need to read it.

How OmniCore draws it depends on how many `options` you declare. One:
nothing at all, since there's nothing to put in order. Two to four: the
rows, right there to drag, in a box of their own on the widget's page. More
than four: a button with the order in short form, which opens the whole
list in a pop-up. Nothing to do on your side either way; the `label` you
give is the box's heading or the pop-up's title, and your `help` is shown
with it.

When every row you emit is the same kind of thing -- one event, one
container, one message -- make the rows one list piece with an `upTo`
rather than one piece each. The user can still put the summary before or
after the list:

```json
"options": [
  { "name": "Running", "type": "text" },
  { "name": "Containers", "type": "pair", "upTo": "maxContainers" }
]
```

`modules/docker-status` does this.

### The `location` type

If your module needs coordinates, declare a field of type `location` rather
than asking the user to type in latitude/longitude yourself:

```json
{ "key": "location", "label": "Location", "type": "location" }
```

You'll receive `config.location` as either `{ latitude, longitude, label }`
or `null`. You never find out whether that came from OmniCore's own IP-based
detection, a city the user searched for, or coordinates typed in by hand --
and you shouldn't try to. **Always handle the `null` case** -- it means
location services are off, or nothing could be determined. Return a normal
envelope explaining that; don't throw.

```js
if (!config.location) {
  return {
    title: "My Module",
    content: [
      { type: "text", emphasis: "primary", value: "—" },
      { type: "text", emphasis: "secondary", value: "No location" },
    ],
    updated: new Date().toISOString(),
  };
}
```

### Widget types -- more than one shape for the same data

Some modules have one set of data that can sensibly be shown in more than
one way. A calendar can be a month grid or an agenda list; both read the
same calendar, they only differ in what the tile looks like. Rather than
writing two modules, offer **widget types**.

List them in `module.json` (§6), at least two:

```json
"widgets": [
	{ "id": "month-view", "name": "Month View", "description": "A full grid for the whole month" },
	{ "id": "agenda-view", "name": "Agenda View" }
]
```

`id` is letters, digits, `-` and `_`. `name` is what the user sees on the
button. `description` is optional, shown under the name. A list with only
one entry offers no choice, so OmniCore treats the module as having no
widget types at all (and says so in the log).

What changes once you do:

- **The user picks one per instance.** The instance's settings page (and
  the setup wizard) shows a row of buttons at the top, one per widget
  type. A module without widget types never shows that row.
- **Your function is told which was picked**, as `config.widgetType`. It
  is always one of your ids. Nothing picked yet means your first one; so
  does a stored id you've since renamed or removed. There's no second
  export and no separate function per type: read the value and branch.
  `start` gets it the same way, in its `config`.
- **Every field in `settings.json` must say which widget types it's for**,
  with `widgets`: a list of ids, or `"all"`. The form only shows the
  fields for the picked type. Your function still receives **every**
  field's value whichever type is picked, defaults filled in as usual,
  and the user's values for the other types are kept, so switching back
  finds them as they were left.
- **A field without a `widgets` tag is dropped**, with a line in
  OmniCore's log saying which and why. So is one whose tag isn't a list
  of ids or `"all"`, and one listing only ids you don't declare. An id
  you don't declare, listed next to ones you do, is just ignored (and
  logged). Nothing about this ever throws: the rest of your settings
  still work.
- **`widgetType` is OmniCore's key.** Don't declare a setting of your own
  with that name; it's dropped too.

The settings:

```json
{
  "settings": [
    {
      "key": "source",
      "label": "Calendar address",
      "type": "url",
      "default": "",
      "widgets": "all"
    },
    {
      "key": "weekNumbers",
      "label": "Week numbers",
      "type": "boolean",
      "default": false,
      "widgets": ["month-view"]
    },
    {
      "key": "days",
      "label": "Days ahead",
      "type": "number",
      "default": 7,
      "widgets": ["agenda-view"]
    }
  ]
}
```

And the function:

```js
module.exports = async function (config, count, omni) {
  // Always one of the ids in module.json -- the first one if nothing
  // has been picked. On an OmniCore older than 1.18.0 it's missing,
  // and this falls through to the first type too.
  if (config.widgetType === "agenda-view") {
    return agenda(config, count, omni);
  }

  return month(config, count, omni);
};
```

Widget types are your module's business alone. Your output is still
blocks, and a theme draws them without ever learning which widget type
made them. That includes size: the widget gets a share of its pieces, the
same as for any module. When widget types show different pieces, give each
its own Info order with a `widgets` tag; the one for the widget's type is
the one that counts. **Every widget type has to cope with every count**: a
Month View asked for 1 piece can't draw a month, so its first piece should
be something that does fit (today's date and the next event, say).

Widget types need **OmniCore 1.18.0** or later. On anything older the
picker never appears and `config.widgetType` is never set, so either set
`minOmniCore` to at least `1.18.0` in the registry, or treat a missing
value as your first type (the example above already does).

### What a widget is called -- suggesting a label

Every widget has a Label, its tile's title. The user can type one on the
widget's page. Until they do, it's your module's name ("Weather"), which
is a poor name for two weather widgets showing two cities.

Hang a `label` function on your main one to suggest a better name, worked
out from the widget's settings:

```js
module.exports = async function (config, count, omni) { ... };

// "Regina", or nothing (and then the module's name is used)
module.exports.label = function (config) {
  return config.location ? config.location.label : "";
};
```

It gets the same `config` your tile function gets: defaults filled in, and
a `location` field already turned into `{ latitude, longitude, label }`
(or `null`). Since 2.1.0 it also gets a second argument with the part of
`omni` that needs no widget: `time()` and `location()` (below), so a name
can come from where OmniCore is. Return a short line of text, or `""` to
suggest nothing. It's called whenever OmniCore shows the widget's name, so
keep it quick and don't fetch anything in it: anything slower than a
moment is ignored.

The label the user types always wins. When they clear it, the widget goes
back to your suggestion, so a weather widget whose city changes is renamed
with it. A function that throws, or returns something that isn't text,
costs only its suggestion: the module's name is used. A suggestion is kept
to one line of at most 60 characters. Needs OmniCore 1.19.7; older versions
ignore it and use the module's name.

Your suggestion names the tile, not the page: since OmniCore 1.19.9 the
widget's page is always headed with your module's own name ("Weather"),
and the suggestion shows in its Label box and the browser tab.

---

## 5. System time, storage, input, and running in the background

### System time

Need the current time? Call `omni.time()` rather than `new Date()` or
`Intl` directly:

```js
const { timestamp, timezone } = omni.time();
```

`timestamp` is an ISO instant; `timezone` is this machine's own resolved
IANA zone (not a location's -- resolve that yourself if you need a
different one, the way World Clock does). Going through here rather than
calling `Date` yourself is what keeps "what time is it" answerable from
one place, the same reasoning `omni.fetch` already gives you for the
network.

That zone is only what the machine says. OmniCore usually runs in a
container, and a container's zone is usually UTC, whatever the wall
clock where it stands says. For "here", ask where OmniCore is instead:

```js
const here = await omni.location(); // { latitude, longitude, label } or null
```

The same place a `location` setting gets on "Use OmniCore's location"
(since 2.1.0), without a setting of your own: `null` when OmniCore has no
location. World Clock's "This machine" looks up that place's zone, as it
does for a city, and names the clock after it.

Every module up to this point is stateless -- fetch or compute, format,
respond, forget. If yours needs to remember something across calls
(a running total, a log of events someone triggers), you need both of
the pieces below.

### Storage

```js
const data = omni.storage.read(); // {} if you've never saved anything
omni.storage.write({ ...data, count: (data.count || 0) + 1 });
```

One JSON file, whole-file-in, whole-file-out -- read the current value,
change it in memory, write the whole thing back. You never see a path or
an ID; `omni.storage` already knows which instance it belongs to, and
there's no way to reach any other instance's data through it. Deleting
the instance deletes this with it.

### Input faces

If your module needs a physical action -- someone actually tapping a
button -- rather than just settings someone fills in once, declare it in
`modules/my-module/input.json`:

```json
{
  "controls": [
    { "key": "count", "type": "button", "label": "Count" },
    {
      "key": "amount",
      "type": "number",
      "label": "Amount",
      "submitLabel": "Add"
    }
  ]
}
```

Two types are available: `button` (one tappable button) and `number` (a
number field with its own submit). A `number` control also accepts
`placeholder` and `submitLabel`, both optional. Declaring either gets
your instance its own port, rendered as **OmniCore's own plain page -- a
black background, glass controls, no theme involved.** You say what the
controls are; you don't get a say in how they look, same as everywhere
else in OmniCore.

A tap reaches you through a second export, alongside the one you already
have:

```js
module.exports = async function (config, count, omni) { ... }; // display
module.exports.onInput = async function (payload, omni) { ... }; // NEW
```

`payload` is `{ key }` for a button, or `{ key, value }` for a number.
This is where you actually call `omni.storage.write(...)`; your display
function reads the same storage back to decide what to show. A module
with no `input.json` simply takes no input -- nothing else about it is
any different.

Your module doesn't get a port of its own. Input arrives at the Inport
of whichever face your module was placed on -- face `001` uses port
`2001`, alongside its dashboard on `4001` -- and several modules on one
face share it, told apart by path. None of that is something a module
has to know or handle: you declare your controls, you handle `onInput`,
and OmniCore does the rest.

Throwing from `onInput` costs you one failed tap, the same way throwing
from your display function costs you one dead tile -- prefer returning
normally and let a caller retry, but it won't take anything else down.

### Running in the background

Everything so far only runs when a display asks for your tile: called,
answer, gone. That's right for nearly every module, and it's what keeps
a dashboard cheap. It's wrong for anything that has to _hear_ about
something the moment it happens -- a message stream, a mailbox that
pushes new mail. For those, your module can keep running between
requests. Needs OmniCore v1.16.0 or newer.

Say so in `module.json`, outright:

```json
{ "name": "My Stream", "background": true }
```

and add a `start`, plus a `stop` if you need one, next to your usual
function -- the same way `onInput` sits next to it:

```js
module.exports = async function (config, count, omni) { ... }; // the tile, as always
module.exports.start = async function (config, omni) { ... };     // NEW
module.exports.stop = async function (handle) { ... };            // NEW, optional
```

Both are needed. A module that says `"background": true` but has no
`start` is treated as an ordinary module (and OmniCore logs why); a
module with a `start` but no flag never has it called.

**When they're called.** `start` runs once per instance: when the
instance is added, every time OmniCore starts, and again whenever its
settings change -- only once the old run's `stop` has finished, with the
new settings. Changing only the label doesn't restart anything. Removing
the instance calls `stop`. Whatever `start` returns is what `stop` is
given back, so return whatever you'll need to shut down -- you never keep
a list of your own instances.

**`start` sets things up and returns -- promptly.** Open your connection,
set your timer, and return. Don't run your listening loop inside `start`
and await it: until `start` returns, OmniCore has no handle to give `stop`,
and the instance counts as still starting.

**The `omni` that `start` gets** has everything your tile function's
does, plus three things only background work has any use for:

| Member                                                          | What it does                                                                                                                                                                           |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `signal`                                                        | Aborted the moment this instance stops. Pass it to the plain `fetch(url, { signal: omni.signal })` -- not `omni.fetch`, which is shared and cached -- and that request ends by itself. |
| `notify({ source, title, description, priority, link, links })` | Shows a notification on every display showing this face (a browser tab included). Priority 1 to 5 sets how long it stays up. See below for the rest.                                   |
| `connections.join({ ... })`                                     | Joins a connection shared with your module's other instances on the same server. See below.                                                                                            |

Your tile function doesn't get `notify`. It runs every time a display
polls, so anything it raised would be raised again every few seconds.

**What a notification can say.** It needs a `title`, a `description`, or
both. `title` is plain text. `description` may use a small Markdown subset:
`**bold**`, `*italic*`, `` `code` ``, `- lists`, `1. numbered lists`,
`# a subtitle`, and tables. That's all of it -- no links, images or HTML;
anything else shows exactly as you wrote it. Emoji just work: the overlay
always has emoji fonts to fall back on.

A table is the usual Markdown one -- a header row, a row of dashes, then
rows -- shown at half of OmniCore's font size so it fits. At most 6
columns and 11 rows, the header counting as one; anything past that is
left off, and a line under the table says how much was. Write a `|` that
belongs inside a cell as `\|`.

Nothing on a display can be clicked, so to point somewhere pass a link
instead: the overlay shows a QR code for it beside the message, with the
address printed underneath on one line (cut short with "..." if it's too
long to fit). A link is an address, `"https://..."`, or `{ url, title }`;
the title is kept but isn't shown on screen. Pass `link` for one, or
`links: [ ... ]` for up to two, which stack one above the other (two
needs OmniCore 1.19.7; an older one shows only `link`). The same address
twice is shown once. Only `http` and `https` links are shown, and never one
with a username and password in it.

**Where it came from.** Every notification has a box on top saying where
it's from, in large letters like a page's heading. OmniCore fills it with your module's name. Pass
`source` -- a short line of plain text -- to say something more useful
than that: ntfy names the server it heard the message on, `ntfy.sh`. It's
read by everyone in the room, so never put anything private in it, nor in
the title or description.

```js
omni.notify({
  source: "GitHub",
  title: "Build failed",
  description: "**main** is red after `a1b2c3`",
  priority: 5,
  links: [
    "https://github.com/me/app/actions",
    "https://github.com/me/app/commit/a1b2c3",
  ],
});
```

An untitled notification (`title` left out) shows just its description,
which needs OmniCore 1.19.0. Older versions drop a notification without a
title, so set `minOmniCore` to `1.19.0` if you rely on it.

**Getting what you heard onto the tile: `omni.memory`.** Your tile
function and your `start` run separately, so they need somewhere to
meet. That's `omni.memory` -- the same object for both halves of the
same instance:

```js
// The tile function first -- assigning module.exports replaces it, so
// anything attached before this line would be thrown away
module.exports = async function (config, count, omni) {
  const { messages = [] } = omni.memory.read();
  // ...turn them into blocks
};

module.exports.start = async function (config, omni) {
  omni.memory.write({ messages: [] }); // start fresh
  // ...later, when something arrives:
  omni.memory.read().messages.unshift(message);
};
```

`memory.read()` hands you the live object, so changing it is enough;
`memory.write(data)` replaces it. It lives in memory only -- gone when
OmniCore restarts, gone when the instance is removed. If something has
to survive a restart, that's `omni.storage`. Set up what you need in
`start` rather than trusting what's already there: when settings
change, `start` runs again and finds whatever the previous run left.

**Sharing one connection.** If three of your instances talk to the same
server, they shouldn't open three connections. Join a shared one
instead, and OmniCore keeps exactly one open per server for your module:

```js
omni.connections.join({
  key: config.server, // instances with the same key share
  interest: config.topic, // what this instance wants from it
  open({ interests, emit, drop, signal }) {
    // Open ONE connection for every interest at once. Call emit(event,
    // interest) for each thing that arrives, and drop(error) if the
    // connection is lost -- OmniCore waits and reopens it for you.
    // Return a function that closes it, if `signal` can't do that alone.
  },
  onEvent(event) {
    // Called with each event meant for THIS instance
  },
});
```

Everything that decides _how_ you connect -- the server, and a login if
there is one -- belongs in `key`. The connection is opened with the
`open` of whichever instance joined most recently, so two instances with
different passwords under one key would end up sharing one password.
`interest` is only for what you want once connected.

You never call `open` yourself. OmniCore calls it when the first
instance joins, again with the new list whenever the set of interests
changes, again whenever an instance joins a connection that's already
running (so it gets the connection's start -- a replay of recent messages,
say -- like everyone else), and closes the connection when the last
instance leaves. Whatever the connection sends at its start, expect it
more than once: every member sees it again on each reopen. After
a drop it waits one second, then two, then four, up to a minute,
before trying again. Two different modules never share a connection,
even to the same server.

**What OmniCore cleans up for you.** When an instance stops, its
`signal` is aborted, every connection it joined is left, and `notify`,
`connections.join` and any write to `memory` or `storage` quietly do
nothing from then on. So you only
need `stop` for things you set up entirely yourself -- a `setInterval`,
say.

**Failing.** A `start` that throws costs that instance its background
work, logged, and nothing else -- its tile still renders. It gets
another try the next time its face changes or OmniCore restarts, not in
a loop. Inside your own callbacks, though, nothing of OmniCore's is
waiting to catch you: a rejected promise is logged, but a plain
exception thrown from a timer stops the whole process. Catch your own
errors there.

**Go easy.** This runs on a home server, all day, whether anyone is
looking or not. Prefer one held-open connection to polling, never poll
faster than the data actually changes, and keep what you put in memory
bounded -- the last ten messages, not every one ever received.

---

## 6. `module.json`

Optional, but worth having:

```json
{
  "name": "Bing Wallpaper",
  "description": "Bing's picture of the day",
  "provides": ["background", "image"],
  "tile": false
}
```

| Field         | Meaning                                                                                                                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`        | Readable name, shown wherever your module appears in settings. Falls back to the folder name if you skip this.                                                                                                                                          |
| `description` | One line.                                                                                                                                                                                                                                               |
| `provides`    | Which RCBs you can emit. Read at runtime: a settings field can filter on it, which is what lets a theme's wallpaper picker offer only modules that provide `background` and _not_ offer, say, a Docker status module. Only list what you actually emit. |
| `tile`        | Set to `false` if your module is meant to work invisibly -- feeding a background, say, with nothing worth putting on screen itself. Instances of it start hidden by default; the user can still turn a tile on for it if they want to.                  |
| `background`  | Set to `true` if your module keeps running between requests and exports a `start`. See "Running in the background" in §5. Only an exact `true` counts.                                                                                                  |
| `widgets`     | The widget types your module offers, if it can show its data in more than one shape: a list of `{ id, name, description }`, two or more. Leave it out otherwise. See "Widget types" in §4.                                                              |

### `provides` here, `emits` in the registry

The same list appears twice, in two files, under two names. This catches
people out, so it is worth being precise about which is which:

|                  | `provides`                                                                               | `emits`                                                   |
| ---------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Lives in         | `module.json`, in your module                                                            | `registry.json`, in Omnia-Registry                        |
| Read by          | OmniCore at runtime                                                                      | The marketplace listing                                   |
| Effect           | **Functional.** Settings fields filter on it, so it changes what the UI offers.          | **Descriptive.** Rendered as tags so a listing is honest. |
| Getting it wrong | A wallpaper picker offers a module that cannot supply a wallpaper, or hides one that can | A listing misdescribes the module                         |

Keep them in step, and keep both honest to the same standard:

- **List every RCB you can send on any path, including failure paths.** If
  your only `text` block is the "Not reachable" state, you still emit
  `text`. Leaving it out describes your happy path rather than your
  module.
- **It is about which RCBs, never how many blocks.** Forty `pair` blocks
  is still just `pair`.

Neither field is a substitute for `minOmniCore` in the registry. If you
use an RCB that an older OmniCore has never heard of, the version is what
stops that install taking the update; `emits` only describes it.

### What the Marketplace tells people before they install

Besides `emits`, your registry entry can carry three facts the listing
shows as tags, with a sentence each on its own page. Each is `true` or
left out (only an exact `true` counts):

| Registry field | Set it when your module...                                                     | The listing says         |
| -------------- | ------------------------------------------------------------------------------ | ------------------------ |
| `background`   | keeps running while OmniCore is on (`"background": true` in your module.json)  | Runs in the background   |
| `inport`       | takes input (it has an `input.json`)                                           | Takes input              |
| `notifies`     | can raise notifications on its face's screens                                  | Sends notifications      |

`minOmniCore` is shown on every listing as well ("OmniCore 1.19.0 or
newer"), in red when the OmniCore looking at it is too old to install it.

These are in the registry rather than your `module.json` because the
registry entry is what gets reviewed: a module can't hide that it runs in
the background by leaving it unsaid. Shown from OmniCore 1.19.6.

---

## 7. Calling the network

**Use `omni.fetch` instead of calling `fetch()` yourself.**

```js
const { data, stale, status } = await omni.fetch(url, {
  cacheSeconds: 300, // default 300 -- how long a cached answer stays fresh
  timeoutSeconds: 10, // default 10 -- give up after this long
  as: "json", // default "json"; use "text" for non-JSON responses
  key: "custom-key", // optional -- defaults to the URL (plus headers)
  headers: { "User-Agent": "MyModule (me@example.com)" }, // optional
});
```

This one call gets you three things you would otherwise have to build
yourself, and every module gets them for free:

- **Caching.** A dashboard polls every few seconds. Without this, that's
  hundreds of calls an hour to whatever API you're using -- a fast way to
  get your users rate-limited, or banned, by a free service. Set
  `cacheSeconds` to something sane for how often your data actually
  changes: weather every 10 minutes, prayer times every few hours.
- **Timeouts.** Plain `fetch()` waits forever if a service hangs. This one
  gives up after `timeoutSeconds` so a dead API doesn't leave a tile
  hanging indefinitely.
- **Stale-beats-nothing.** If the service is briefly unreachable,
  `omni.fetch` hands back the last good answer instead of nothing, and
  sets `stale: true` so you know. On a wall display, a twenty-minute-old
  temperature reads better than a blank tile -- use `stale` to append
  something like "(last known)" if you want to be transparent about it.

**Headers** (OmniCore 1.19.8). `headers` adds request headers: an API
key a service wants in a header rather than the URL, an `Accept` or
`Accept-Language`, or a User-Agent. Every call already says it comes from
OmniCore; a service that wants to know who to contact (MET Norway and the
US National Weather Service refuse requests that don't say) gets your own
`User-Agent` instead, which replaces OmniCore's. Calls to the same URL with
different headers are cached apart, so two widgets with two API keys never
see each other's answers.

**Status** (OmniCore 1.19.8). When a call fails, `status` says how: the
service's own HTTP status (`401` is usually a wrong API key, `404` a wrong
address, `429` too many calls), or `0` when nothing answered at all. It's
there even when `stale` hands back an older answer, and missing when the
call worked. Use it to tell people something they can act on:

```js
if (!data) {
  const reason = status === 401 || status === 403 ? "Invalid API key" : "Not reachable";
  // ...
}
```

`data` is `null` if nothing has ever succeeded. Always check for that:

```js
if (!data) {
  return {
    title: "My Module",
    content: [
      { type: "text", emphasis: "primary", value: "—" },
      { type: "text", emphasis: "secondary", value: "Not reachable" },
    ],
    updated: new Date().toISOString(),
  };
}
```

---

## 8. Failure is a return value, not an exception

If your function throws, OmniCore catches it, and the user sees one dead
tile rather than the whole face breaking -- but that's a safety net, not a
design pattern to lean on. **Prefer returning a real envelope that explains
what's wrong**, the way the examples above do. It's more informative and
it's what a well-behaved module does.

Things worth explicitly handling rather than letting throw:

- The API you depend on being unreachable
- A `location` field that came back `null`
- Settings that don't add up to something usable (a blank required field,
  say)

---

## 9. Two ground rules

**Never render.** No HTML, no inline styles, no assumptions about color or
layout. The moment a module bakes in appearance, no theme can restyle it,
and "any theme renders any module" -- the entire point of the split -- stops
being true for yours.

**Never touch the server.** No `require("express")`, no defining routes, no
reading files outside your own settings. OmniCore owns all of that. Modules
are trusted backend code -- nothing stops you technically, the same way
nothing stops any Node script from doing whatever it wants -- but doing so
breaks the architecture and won't be accepted anywhere modules get
distributed from.

---

## 10. A complete example

A module counting down to a date you set, with four pieces the user can put
in any order:

```js
// modules/countdown/index.js

module.exports = async function countdown(config, count, omni) {
  const title = config.label || "Countdown";

  if (!config.targetDate) {
    return {
      title,
      content: [{ type: "text", emphasis: "primary", value: "No date set" }],
      updated: new Date().toISOString(),
    };
  }

  const target = new Date(config.targetDate);
  const msRemaining = target - new Date();

  if (msRemaining <= 0) {
    return {
      title,
      content: [{ type: "text", emphasis: "primary", value: "Today" }],
      updated: new Date().toISOString(),
    };
  }

  const days = Math.ceil(msRemaining / (1000 * 60 * 60 * 24));
  const hours = Math.floor((msRemaining / (1000 * 60 * 60)) % 24);

  // Each piece as its block. The first one sent is the biggest.
  const piece = {
    Days: (first) => ({ type: "text", emphasis: first ? "primary" : "secondary", value: days + "d" }),
    "Counting to": (first) => ({ type: "text", emphasis: first ? "primary" : "secondary", value: config.label || "days to go" }),
    Hours: () => ({ type: "pair", label: "Hours", value: String(hours) }),
    Target: () => ({ type: "pair", label: "Target", value: target.toLocaleDateString() }),
  };

  return {
    title,
    content: omni.pieces.map((name, index) => piece[name](index === 0)),
    updated: new Date().toISOString(),
  };
};
```

```json
// modules/countdown/settings.json
{
  "settings": [
    {
      "key": "targetDate",
      "label": "Target date",
      "type": "text",
      "default": "",
      "help": "YYYY-MM-DD"
    },
    {
      "key": "label",
      "label": "What's it counting down to?",
      "type": "text",
      "default": ""
    },
    {
      "key": "pieceOrder",
      "label": "Info order",
      "type": "priority",
      "options": [
        { "name": "Days", "type": "text" },
        { "name": "Counting to", "type": "text" },
        { "name": "Hours", "type": "pair" },
        { "name": "Target", "type": "pair" }
      ],
      "default": ["Days", "Counting to", "Hours", "Target"]
    }
  ]
}
```

```json
// modules/countdown/module.json
{
  "name": "Countdown",
  "description": "Days remaining until a date you set"
}
```

Four pieces, in the user's order, as many as the widget's size allows. No
network calls, no location, nothing exotic -- just the pattern applied.

---

## 11. Checklist before you call it done

- [ ] Function signature is `(config, count, omni)`
- [ ] Nothing in the file does `require("../../core/...")` -- everything
      comes through `omni`
- [ ] Your Info order says what your pieces are: a `priority` setting
      whose options each have a `name` and a block `type`, a list with an
      `upTo`; one per source or widget type when those show different
      pieces
- [ ] You send the pieces in `omni.pieces`, in that order, and the first
      one still makes sense on its own
- [ ] Every path returns a valid envelope, including failure cases --
      nothing relies on throwing
- [ ] Outbound HTTP goes through `omni.fetch`, with a `cacheSeconds` that
      matches how often your data actually changes; if the user chooses it,
      the setting is called `refreshMinutes`
- [ ] If two of your widgets would look the same, a `label` function
      names them from their settings (a city, a topic)
- [ ] No HTML, no styling, no layout decisions anywhere in your output
- [ ] No label folded into a value string -- anything with a name and a
      value goes out as a `pair`, both halves separate
- [ ] `module.json` exists with an honest `provides` list if you emit
      `image` or `background`
- [ ] Settings are declared in `settings.json`, not asked for any other way
- [ ] A `location` field's `null` case is handled, if you use one
- [ ] If you run in the background: `"background": true` in `module.json`,
      a `start`, a `stop` for anything you set up yourself, errors caught
      in your own callbacks, memory kept bounded, and `minOmniCore` set to
      at least `1.16.0` in the registry
- [ ] If you offer widget types: at least two in `module.json`, a
      `widgets` tag on every field in `settings.json`, your function
      branching on `config.widgetType`, every widget type still making
      sense with a count of 1, and `minOmniCore` at least `1.18.0` (or a
      missing `widgetType` handled as your first type)

---

## 12. Getting it in front of anyone

A module on your own machine only helps you. Getting it into the
Marketplace means:

1. Push it to a public repo -- its own, or a subfolder of one with several
   modules or themes in it.
2. Open a pull request against the registry repo, adding one entry that
   names your repo, the commit to pin, and a `path` if it's not at the
   repo's root.

Full details -- the entry's exact shape, why it pins a commit rather than a
branch, how one repo can hold several modules -- are in
`docs/ARCHITECTURE.md` §5b, and in the registry repo's own README.
