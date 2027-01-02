# OmniCore: Architecture & Contracts

> © 2026 Tanzim Ahmed. All rights reserved. You may read and link to this
> document and quote short passages with credit. Its code examples are
> 0BSD: copy them into your own work freely. See
> [LICENSING.md](https://github.com/tanzim2000/Omnia-OmniCore/blob/main/LICENSING.md).

This is the reference for how OmniCore works and the rules anything plugging
into it must follow. It assumes no prior knowledge of the project.

If you are picking this up after a long gap, read _The three-way split_ and
_The module agreement_ first. Almost every design decision in the codebase
follows from those two.

---

## 1. What OmniCore is

OmniCore is the engine behind **Omnia**, a smart home dashboard that runs
entirely on hardware you own. It serves one or more dashboards, each on its
own port, assembles the data they display, and hands it to whichever theme
is rendering them.

Nothing leaves your network except calls a module makes to a service you
explicitly configured.

OmniCore is one of three planned parts:

| Part         | What it does                                  | Status         |
| ------------ | --------------------------------------------- | -------------- |
| **OmniCore** | Serves faces and their data. This repository. | In development |
| **OmniView** | Display client; puts a face on a screen.      | Not started    |
| **OmniSync** | Planned.                                      | Not started    |

---

## 2. The three-way split

Everything in OmniCore follows from separating three concerns that most
dashboard software tangles together:

- **Modules** fetch or measure data. They have **no opinion about how it
  looks** and produce no markup.
- **Themes** decide how everything looks. They **never run on the server**.
- **Faces** are the dashboards themselves. two ports, a theme, and the module
  instances on it.

The payoff: **any theme can display any module without knowing what that
module does**, and installing either is dropping a folder in place.

The rule that keeps it honest, and which the whole codebase defends:

> If an element looks crooked, that is the theme's fault, never the
> module's. A module says _what it has_; a theme decides _how it appears_.

---

## 3. Core concepts

### Face

A dashboard served on its own port. **The port number is its ID.**

| Attribute      | Meaning                                                            |
| -------------- | ------------------------------------------------------------------ |
| `id`           | the last 3 digits of the port. Fixed at creation, never editable.  |
| `name`         | How the admin recognises it. Blank falls back to `Face:<port>`.    |
| `title`        | Cosmetic. What a theme displays, if it displays one. May be blank. |
| `theme`        | Which theme renders it.                                            |
| `instances`    | The module instances on it.                                        |
| `themeConfigs` | Theme settings, keyed by theme id.                                 |

`name` and `title` are deliberately different things. `name` is an
administrative label; `title` is decoration on the screen itself.

**Ports carry meaning:**

| Port    | Purpose                                                                                                                                             |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `1303`  | The About face. What OmniCore is and real system facts; its version tile shows a dot when an update is ready (Settings' About tab has it). Unauthenticated.                        |
| `3000`  | The admin face. Settings, faces, installed resources. OmniCore's own UI; no third-party code ever runs here.                                        |
| `3999`  | The wizards, each at its own address: `/getting-started` (Getting Started) and `/create-dashboard` (Create Dashboard, the face wizard). `3999/` on its own isn't an address: anything that sends someone there is a bug. |
| `4000`  | The control face. Face creation, and the registry OmniView will read.                                                                               |
| `4001+` | Outports; one per dashboard face, assigned automatically in order.                                                                                  |
| `2001+` | Inports; one per dashboard face that has something taking input. Paired to its face by ID: face `001` is Outport `4001` and Inport `2001`. See §5c. |

`1303` deliberately sits outside every other range: the About face holds
no state, needs no configuration, and is the one page meant to answer
"what is this?" for someone who has not set up an account yet.

### Instance

**One use of a module on one face.** The same module can appear many times
with different settings, two weather tiles for two cities.

```json
{
  "id": "weather-3f2a91bc",
  "module": "weather",
  "label": "Regina",
  "config": { "units": "Celsius" },
  "themeConfigs": { "mindoms8": { "size": "Wide" } }
}
```

- `config` belongs to the **module**. Theme-agnostic. Never touched by a theme.
  For a module that offers more than one widget type, it also holds
  `widgetType`: which one this instance shows (see "Widget types" in §7).
  That's a setting like any other, not a different kind of instance.
- `themeConfigs` belongs to **themes**, keyed by theme id, so two themes
  never collide and switching themes never damages the other's settings.

### Module

A folder whose `index.js` exports **one function**. It is given settings,
how much room there is, and a small object of things it's allowed to use --
never `require()` into `core/` directly (see §5a). It does not register
routes, does not touch Express, and renders nothing.

A module usually arrives from the marketplace rather than being bundled --
see §5b.

### Theme

A folder in `themes/` of **static files**. OmniCore serves it and never
executes it, so a theme downloaded from anywhere can only render data the
face already exposes.

A theme usually arrives from the marketplace too (see §5b).

---

## 4. Repository layout

```
core/            OmniCore itself
modules/         installed modules (gitignored see §5b)
themes/          installed themes (gitignored see §5b)
data/            per-install data (gitignored)
docs/            these docs, and the words behind the Default UI page
scripts/         tools for working on OmniCore, not part of it (the docs site builder)
test/            the test suite (npm test)
start.OmniCore   entry point
```

OmniCore ships bare. A fresh clone has no modules and no themes. Both
folders exist (kept alive by a tracked `.gitkeep`) but are otherwise empty
until the Marketplace puts something in them.

### `core/` file by file

| File                       | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `face-store.js`            | Reads/writes `data/faces.json`. Creating and deleting faces, instances, port assignment. The only thing that touches face data on disk. Also how a face is named for people: by its ID ("Face 001"), never its port, with its ports written out as "Outport 4001 · Inport 2001".                                                                                                                                                                                                                                                                                                                                              |
| `face-loader.js`           | Starts a face as an Express server on its port. Owns `/identity`, `/api/:instanceId`, theme serving, client-script injection.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `face-events.js`           | Server-Sent Events. Pushes `face-changed` to displays, and `face-deleted` (which sends them to the welcome face) when a face is deleted. Holds the client script that gets injected into theme pages (and the fallback screen). Counts a face's open connections, which is how many screens are showing it (`displayCount`, the "Showing on" line on a face's page). The copy of the face on its theme page in Settings connects with `?client=preview` (the page itself is opened with `?omnicore-preview`): it isn't counted, gets no notifications and doesn't release held ones, but reloads with the face.                                                                                                                                                                                                                                                                                                                               |
| `notifications.js`         | Notifications: who receives one, how long it stays, and the overlay that draws it (frosted boxes: the source on top, the Markdown body, a QR box for each of up to two links, a capped waiting line).                                                                                                                                                                                                                                                                                                                                                                                                            |
| `markdown.js`              | The small Markdown subset a notification's description is rendered from, tables included. Escapes everything first; no links.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `schema-fields.js`         | Cleans a list of fields read from a module's or theme's JSON: drops a `null`, a field with no key, a choice that isn't text. Used wherever those files are read.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `ask-first.js`             | A select setting whose options ask before they're taken (an API key, say): cleans `ask` for schema-fields.js, and the browser script that asks in a pop-up and puts the choice back on a No.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `qr.js`                    | Turns a string into a QR code SVG. Used for `qr` content blocks and for a notification's link.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `built-in.js`              | Widgets that ship inside OmniCore (`core/built-in/`), offered beside installed modules but never listed as installed. Their folder always wins over a module folder of the same name, and only they may have a `settings.js`. See §5e. |
| `network-passwords.js`     | Saved Wi-Fi passwords, each sealed with AES-256-GCM, for the Guest Wi-Fi widget and the Network page. What a Wi-Fi QR code holds. See Network Management in §8. |
| `fallback-page.js`         | The built-in "pick a theme" screen shown when a face has no usable theme. Not part of any theme. Carries the same live connection as a theme page, so it swaps itself for a theme picked in Settings and is counted as a screen.                                                                                                                                                                                                                                                                                                                                                                                 |
| `control-face.js`          | Port 4000. Face registry API, and the welcome face: its title in a box of glass, the faces in a pane under it, the Settings button in the corner.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `admin-face.js`            | Port 3000. All settings UI, built from the Default UI's segments. Renders every settings form from declared schemas. The settings home's four tabs (with `settings-home.js`), including the updates and Update now on the About tab, and the Location page (`/location`).                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `admin-auth.js`            | The admin PIN (4 digits since 2.0.0: no account, no username, no password), its 5 recovery questions and Forgot PIN?'s steps, and sessions. scrypt hashing, constant-time comparison, in-memory sessions. An old password in `admin.json` is deleted when first read. |
| `pin-recovery.js`          | Forgot PIN?'s three requests (`/omnicore-pin/forgot`, `answers`, `reset`), answered on every port before anything else, through Getting Started's gate. |
| `security-page.js`         | Settings' Security page (`/security`), from the General tab's Security box: Change PIN and Change recovery questions. |
| `factory-reset.js`         | Factory reset (`/factory-reset`), from the General tab's box: after the PIN, and only if everything can go, tears down every open page, keeps or forgets the Wi-Fi as asked, erases everything in the data, modules and themes folders, then stops OmniCore with code 75 so it starts again as new. |
| `server-address.js`        | The server's address on the home network, for the setup screen: `OMNICORE_ADDRESS`, the Wi-Fi card's address, or the machine's own outside Docker; and whether it's on no network at all. |
| `setup-pairing.js`         | The setup screen's OmniSync code (`/omnicore-pair/code`, `/omnicore-pair/claim`): a one-time code in an encrypted QR code, which does what Okay does. See `docs/OmniSync-setup.md`. |
| `dev-import.js`            | A development build's Import from a folder (Getting Started's Resources step): a resources repo's modules and themes linked into OmniCore, not copied. |
| `reset-note.js`            | The one file a factory reset leaves (`data/reset-note.json`), for the setup screen's "OmniCore was reset", and the boot id (`/omnicore-boot`) torn-down pages wait on. |
| `module-loader.js`         | Finds modules, loads their function. **The module contract is documented here.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `module-config.js`         | Reads a module's `module.json` and `settings.json` (through `schema-fields.js`). Applies defaults, cleans submitted values. Spots the refresh setting (`refreshMinutes`) and holds it to a floor of a minute.                                                                                                                                                                                                                                                                                                                                                                                                    |
| `instance-label.js`        | What a widget is called: the label the user typed, else the module's suggestion from its settings (`module.exports.label`), else the module's name. Used by the tile's title and every page that names a widget.                                                                                                                                                                                                                                                                                                                                                                                                 |
| `module-fetch.js`          | Shared HTTP helper for modules: caching (at most 500 answers, the least recently used forgotten first), timeouts, stale fallback, in-flight deduplication, request headers (an OmniCore User-Agent by default), and the status of a failed call.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `module-api.js`            | Builds the object a module actually receives: `fetch`/`storage`/`time`/`memory`. The one seam a module reaches OmniCore through.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `background.js`            | Starts and stops the modules that keep running between requests, one run per instance, kept in line with the faces on disk. See §5d.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `shared-connections.js`    | One live connection per server, shared by every instance of a module that needs it. Owns opening, closing and reconnecting; knows no protocol. §5d.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `module-storage.js`        | Read/write for one module instance's own persisted data. See §5c.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `input-face-loader.js`     | Starts/stops one server per instance that declares an `input.json` -- one instance, one port, unlike `face-loader.js`. See §5c.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `input-face-page.js`       | Renders an Inport's default page. Not a theme, and not meant to be one -- OmniCore's own UI, same as `fallback-page.js`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `marketplace.js`           | Fetches the registry, downloads a pinned commit, verifies it, places it. Never executes anything it downloads.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `priority.js`              | The `priority` field type's reconciliation (`normalize`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `pieces.js`                | What a module can show: its pieces, from its Info order (`declared`), a percentage turned into a count (`countFor`), the names a count covers (`wanted`), and placeholder blocks for the Advanced Editor (`placeholders`). |
| `priority-ui.js`           | How a `priority` setting is drawn and moved, on a widget's page and in the wizard: rows to drag, or a button and a pop-up for more than four.                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `slider-field.js`          | The `slider` field type: holds its value to 0..100 (`sliderValue`) and draws it, with its words under the track, for the admin face and the wizards (`sliderFieldHtml`). |
| `brightness-field.js`      | The `brightness` field type: holds its value to -50..50 (`brightnessValue`), says it in words (`brightnessWords`: Original, or how much darker or brighter) and draws it like Picture brightness on the Appearance tab, for the admin face and the wizards (`brightnessFieldHtml`). The backdrop's Picture brightness takes its range from here. |
| `direction-field.js`       | The `direction` field type (unreleased, after 2.0.2): holds its value to whole degrees 0..359 (`directionValue`, going round), says it in words (`directionWords`: one of eight compass directions, or the degrees) and draws its dial, for the admin face and the wizards (`directionFieldHtml`). The dial itself is run by `CONTROLS_SCRIPT`. |
| `picture-field.js`         | The `picture` field type (unreleased, after 2.0.2), for a theme's own settings: takes an uploaded JPEG, PNG or WebP (`receive`), keeps it in data/theme-pictures under a new random name, hands the theme its address (`pictureValue`, `/theme-picture/<name>`, served by every face and Settings: `attachPictureRoute`), deletes it once no face uses it (`removeUnused`) and draws it on a face's theme page (`pictureFieldHtml`). |
| `widget-form.js`           | A widget's settings and a theme's, as a form in the browser (`WIDGET_FORM_SCRIPT`, `widgetForm(context)`), with the modules and themes it's drawn from (`formModules`, `formThemes`): one copy for Create Dashboard and Getting Started's first dashboard. Everything it does stays inside the element it's drawn in, so a page can hold several (`data-widget-form`). |
| `widget-types.js`          | Widget types: a module offering more than one shape for its data. Reads and checks the declarations, the `widgets` tags, and draws the picker.                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `theme-loader.js`          | Finds themes, reads their manifest, settings and `editor.json` (through `editor-file.js`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `editor-file.js`           | A theme's `editor.json`: checked (a wrong file is logged and counts as none), turned into each widget's settings, and each widget's percentage worked out from its size. |
| `editor-page.js`           | The Advanced Editor: the theme's own page drawing the face in a view window, with the list, the picked widget's settings and the hidden ones around it, to size, hide and rearrange its widgets. One script for Settings' page and Create Dashboard's Arrange step (`EDITOR_SCRIPT`), and each widget's pieces as placeholders (`widgetPlaceholders`). |
| `face-drafts.js`           | A face before it's made: Create Dashboard's draft of the face for Arrange, held in memory and served on the port the face will get, with nothing run and nothing written. |
| `envelope.js`              | Normalises whatever a module returned into content blocks. Swaps image URLs for proxy paths.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `icon.js`                  | The browser tab's icon, the same on every page and port: `ICON_LINK` in every page's head, `attachIconRoute` on every server (`/favicon.svg`, and `/favicon.ico` for pages that name none). The picture is `core/favicon.svg`, a stand-in until OmniCore has its own. |
| `image-proxy.js`           | Fetches images on the display's behalf so a display only ever talks to your server.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `location-service.js`      | One place that knows where OmniCore is. Resolves `location` settings before a module sees them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `place-search.js`          | Looking places up by name, for every "Search for a city" box: seven services, a Primary then a Secondary, answers kept a day, keys never sent back to a page.                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `location-page.js`         | The Location page (unreleased, after 2.0.2): three columns round a window onto a globe (`GLOBE_SCRIPT` in ui-theme.js), Change place sliding up under Place search, Enter coordinates under the globe, named by `nameAt` in place-search.js. |
| `place-search-ui.js`       | The browser half: draws the matches, the note when the Secondary was asked, and the credit line, on all three pages that search.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `backdrop.js`              | The picture behind OmniCore's own pages and the frosted glass over it: checks a file by its first bytes, keeps it in `data/backdrop/`, serves it on every port, works out the glass that keeps text readable (one Auto for Blur, Tint strength and Dim, pins, the font colour as the last resort: `solveGlass`).                                                                                                                                                                                                                                                                                                                                                                                                     |
| `page-motion.js`           | Page fades: the curtain every page starts with, which links and `omniGo()` fade out, which arrivals fade in (never a reload), and the `omnicore:revealed` signal for a theme's entrance.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `settings-home.js`         | The settings home's frame: the notch, the island (the wheel and Wi-Fi) and the four tabs, the sideways strip they lie on (snapping, the Left and Right keys, the tab in view, the sideways grid), the picture panning along, the remembered tab.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `time-service.js`          | One place that knows what time OmniCore thinks it is. Read-only; reachable by a module through `omni.time()` and by a theme directly at `GET /time`.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `settings-store.js`        | OmniCore's own install-wide settings (`data/settings.json`), with the look (the font, the background, the glass) from the appearance profile the browser asking uses (`profiles.js`). `readStoredSettings` is the file alone.
| `profiles.js`              | Appearance profiles: the `.ocap` file (a signed tar holding `profile.json`, its signature, the picture and the font), reading and checking one, the cache its files are sent from, each browser's pick (a cookie), and making, copying, importing and removing them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `paths.js`                 | Resolves where `data/`, `modules/` and `themes/` actually live. Honours `OMNICORE_*_DIR` overrides, which is what lets the test suite use a sandbox.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `content-tag.js`           | Builds the `ETag` standing for a tile's content, so a theme can tell new data from the same data again. See Content tagging in §8.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `about-face.js`            | Port 1303. What OmniCore is and real system facts. Its version tile shows a dot when an update is ready. Unauthenticated by design. Its pill under the wordmark says "All systems healthy" (the `/health` check), or "Development build" on a dev build.                                                                                                                                                                                                                                                                                                                                                                   |
| `system-info.js`           | Reads the real facts the About face reports: host OS, container runtime, resource counts. Every one fails soft rather than showing a blank.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `wizard-face.js`           | Port 3999. The wizards: Getting Started (`/getting-started`) and Create Dashboard (`/create-dashboard`, the face wizard, on its own port since v1.12.0; `/faces/new` until 2.0.0, which still arrives there). |
| `getting-started.js`       | Getting Started's datasheet (which steps were done, by id and version) and the one device doing it: the gate on every port and the screen before Getting Started. |
| `getting-started-page.js`  | Getting Started's page and routes on 3999/getting-started: its steps, one sheet at a time. |
| `major-offer.js`           | What's offered when a new major version is out (its document and OmniCore's own closing part), for Settings and Getting Started. |
| `face-links.js`            | The cross-port link helper. A face on one port cannot assume the host name another is reached on, so links are resolved in the browser. Also the port numbers other faces link to (welcome, wizard, admin).                                                                                                                                                                                                                                                                                                                                                                                                      |
| `ui-theme.js`              | The shared component library behind the admin face, wizard, fallback page and input faces: colours, buttons (glass, and the coloured `.btn-glossy` ones), the `.toolbar` row, the password box with Show / Hide, the round corner button, the `.badge` label, the `.dock` capsule (with `.danger` for a red section), and `.segment`, the one box every page is built from (frosted glass, on since v2: `--segment-blur`, with the picture behind it from `backdrop.js`; since 2.0.0's lit glass, lit by one light from the top left, the same as the Settings wheel's drum: the `--lit-*` variables, from each palette's `lit*` colours, give every box its edge, bevel, sheen, grain and shadows, every button its raised look and every text box its pressed-in one), and pop-ups (`.modal`, the same glass). Every checkbox is drawn as a toggle and every slider the same way (`CONTROLS_SCRIPT` keeps a slider's filled part up to date). Hovers fade rather than snap: a clickable box carries its glow at rest, transparent, and every control fades its colours. Its colours are the font colour's set, for the whole install (white text, the dark set; black text, the light set): there is no Light or Dark mode since 2.0.0. Never a dashboard theme. **Every page OmniCore draws is built only from these elements**, with no looks of its own (`test/central-theme.test.js` fails on any, a style a page script makes included: a page switches classes and sets CSS variables, nothing more); each page's own layout is a body class (`.settings-page`, `.wizard-page`, `.welcome-page`, `.centred-page`). The one exception is Face:1303, the About face, which never loads this stylesheet and has its own look (`about-face.css`), with only Core's Back button (`backButtonStyles()`), page fade, signal lamp and takeover on it. Since 2.0.0 it also has the drawn elements: the timer (`OmniTimer`, a moon or a kitchen timer), the signal lamp (`OmniLamp`), the masonry (`OmniMasonry`) and the walnut tray (`OmniTray`). |
| `ui-assets.js`             | Serves the pictures those drawn elements are made from (the moon's surface, the walnut) at `/omni-ui/<name>`, on every face's server that draws OmniCore's own pages. Only the files it names, nothing else in the folder. Where they come from and how to make them again: `core/ui-assets/SOURCES.md`. |
| `font-service.js`          | The UI font setting. Searches Google Fonts, downloads the chosen one once, then serves it locally so it works with no internet.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `install-store.js`         | What is installed, at which pinned commit, and when that commit was made (`data/installed.json`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `update-store.js`          | The record of update checks (`data/update-checks.json`): when last checked, what was offered.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `version.js`               | The running version, from `OMNICORE_VERSION` baked into the image; a build without it, or an image built by hand from the Actions tab (it gets `dev`, since v2), is a dev build. For showing only, a dev build reads its number from `package.json` and is marked with a `dev` badge; nothing is ever compared against that number.                                                                                                                                                                                                                                                                                                                                                         |
| `resource-scheduler.js`    | Checks the registry for newer versions of installed modules and themes, and installs compatible ones. Also behind "Check now" on Installed Resources.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `core-update-scheduler.js` | The same job for OmniCore itself, every six hours.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `core-updater.js`          | Performs a core self-update: pulls the new image, swaps the container, and rolls back automatically if the new version isn't healthy. One update at a time. A new major version too: a backup first, the next major's image, the data put back on a rollback, `docker-compose.yml` kept in step. See §10.                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `upgrades.js`              | Brings the data up to date with the version running, when OmniCore starts: `data/data-version.json`, the conversion steps, and refusing data from a newer major version. See §10. |
| `upgrade-notes.js`         | A new major version's document (`docs/upgrades/<version>.md` at its tag), fetched and drawn safely for the Settings home's pop-up. See §10. |

### The docs site

The docs are also published as a website, on GitHub Pages: every `.md` in
`docs/` (and `README.md`, `BACKLOG.md`), a Default UI page with a live
sample of every element in `core/ui-theme.js`, and `CHANGELOG.md` drawn as
a timeline, with search across all of it. `scripts/build-docs.js` builds
it (`npm run docs`, into `_site/`, which is never committed), and the
"Publish docs site" workflow rebuilds and publishes it on every push to
`main` that touches a doc. None of it is part of OmniCore: nothing in
`scripts/` or `docs/` is in the image, and publishing the site never
changes the version.

The home page is the README, with the version from `package.json` beside
its title and a **Set it up** button that jumps to the README's setup
section, found by its heading ("Setting it up..."). Rename that heading to
something that doesn't start with "Set it up" or "Setting it up" and the
button falls back to the README's first section.

| File                        | Responsibility                                                                                                                                                                                                                                          |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/build-docs.js`     | Finds every page, builds the side nav, and writes the site and its search index. A new `.md` in `docs/` gets a page by itself.                                                                                                                          |
| `scripts/docs/markdown.js`  | One Markdown file to a page: heading links named the way GitHub names them, links between docs pointed at their pages, and a file name written as code linked to its page or to the file on GitHub.                                                     |
| `scripts/docs/layout.js`    | The frame every page shares: the top bar, Dark / Light / Device (as icons), search (`/` or Ctrl K / ⌘K), the side nav, the breadcrumb, "On this page" on wide screens with the section being read marked, and a Copy button on every code block. Drawn with `ui-theme.js` itself. |
| `scripts/docs/catalogue.js` | The Default UI page.                                                                                                                                                                                                                                    |
| `scripts/docs/changelog.js` | The changelog timeline. A release is dated by its git tag, or by the day it was added to `CHANGELOG.md` before it's tagged. A `## Unreleased` section goes on top, under "In progress", undated and not counted.                                                                                                                             |
| `scripts/release/upgrade-test.sh` | The real upgrade from one released version to a candidate image, as an install makes it, checked end to end. Run by the release workflow; see "Releasing" in §10. |
| `docs/ui-elements.js`       | The words behind the Default UI page: a name, a description, a sample and the markup for every element, and what every colour is for. **Add an entry here whenever an element is added to `ui-theme.js`:** `test/docs-site.test.js` fails until you do. |

### `data/` -- never committed

| File                               | Contents                                                                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `faces.json`                       | Every face, its instances, and all their settings.                                                                                    |
| `admin.json`                       | The admin PIN's salt and hash, and the 5 recovery questions as written, each with its answer's salt and hash. A 1.x file holding a password is deleted the first time 2.0.0 reads it. |
| `settings.json`                    | OmniCore's own settings (location service, place search and its keys).                                                                                           |
| `backdrop/`                        | The picture behind OmniCore's own pages, and its still frame, when one is set (§8, Background and glass). Nothing else is ever served from here.                 |
| `faces/<faceId>/<instanceId>.json` | One instance's own persisted data -- see §5c. Absent entirely for the overwhelming majority of instances, which never write anything. |

---

## 5. The module agreement

**Every module must follow this. It is the contract the marketplace holds
modules to.**

### The function

```js
module.exports = async function (config, count, omni) {
  return {
    title: "Weather",
    content: [
      /* blocks */
    ],
    updated: new Date().toISOString(),
  };
};
```

- `config` -- this instance's settings, already resolved against the
  defaults declared in `settings.json`. Location fields arrive as real
  coordinates.
- `count` -- how many of its pieces this widget shows: a whole number of 1
  or more, worked out by OmniCore from the widget's size. See below.
  **Mandatory to honour.** `omni.pieces` names them, in the user's order.
- `omni` -- the only way to reach OmniCore. See §5a; never `require("../../core/...")`.
- Returns an envelope. `title` may be overridden by the instance's label:
  the one the user typed, or else the module's own suggestion
  (`module.exports.label(config)`, see `core/instance-label.js`).
- The envelope may also carry **`data-source`** (since 1.19.8): one line
  saying where the data came from, `"Environment Canada"`, next to `title`
  rather than in `content`. It isn't a block, so a module that sends it
  stays a pairs-only (or text-only) module. OmniCore passes it to the theme
  untouched apart from tidying it to one line of at most 100 characters,
  and leaves it out entirely when there's none. Showing it is the theme's
  job; a service that asks for credit gets it there.

### Pieces and the count

**A module says what its pieces are, the user says which matter most, and
the widget's size says how many of them it shows** (since 2.1.0;
`core/pieces.js`). Position is importance: the first piece is the one worth
reading from across a room, and it survives even the smallest widget.

**The agreement.** Every module declares its pieces in its **Info order**:
a `priority` setting whose options each have a `name` and a `type`, one of
the block types (`core/envelope.js`, `BLOCK_TYPES`). A list (events,
containers, clocks) is one piece with an `upTo`: a whole number, or the key
of one of the module's own number settings. `core/schema-fields.js` reads
the options into the names the Info order always had, plus `pieces`; a
declaration with anything wrong keeps its names but loses `pieces`, with a
line in the log. **A module without one isn't supported by 2.1**: `/api`
answers "Needs updating for OmniCore 2.1" for its widgets without calling
it, logged once per module. It lives in settings.json rather than
module.json because the user orders the pieces there, and because a
module's pieces can follow its settings: one Info order per source or per
widget type (`showWhen`, `widgets`), and the first shown one that says what
its pieces are counts.

- A clock might have two pieces: the time (`time`), then the date (`text`).
- A world clock's pieces are its clocks: one `time` piece (`"kind":
  "clock"`), up to four.
- `prayer-times`: the next time and its name (`text`), then later prayers
  (`pair`, up to four).
- A calendar's events are one `event` piece, up to its own setting.

**The count.** A widget's size, to OmniCore, is a percentage of its
module's pieces (1 to 100; a theme with named sizes gives each one in its
`editor.json`). OmniCore turns it into a count, one rule for every module:
the percentage of all the pieces, rounded up, never less than 1, a list
counting as many times as it can be there. The module is called with the
count and `omni.pieces`, the names it covers in the user's order (a list's
name repeated), and sends those. A module never learns what theme is
asking or what that theme calls its sizes, and a theme never learns what
any module's content means, only how many pieces of which types came back.

Where the percentage comes from: an editable theme's widget's size
(`core/editor-file.js`, `percentFor`; a hidden widget gets 100, since a
theme may still use it off screen), or, for a theme with no `editor.json`,
`?percent=` on its request (`pieces.percentOf`; missing or unreadable is
100). An editable theme's `?percent=` is ignored.

Until 2.1.0 the theme sent a count itself (`?count=`), and before that a
1--100 **richness** that each module turned into a count its own way,
through `omni.share()` and `omni.visible()`. None of them is read any more;
`omni.version` went from 1 to 2.

### The Content Contract (TCC)

**The Content Contract is the agreement about what a module is allowed to
say and what a theme is allowed to assume.** It is the single most
load-bearing thing in OmniCore: modules and themes are written by
different people who never talk to each other, ship on their own
schedules, and are installed in combinations nobody tested. TCC is what
makes that safe.

It has exactly one rule, and everything below follows from it:

> A module describes **what it has**. A theme decides **how it looks**.
> Neither is allowed to do the other's job.

A module that writes `"Humidity 62%"` has decided how it looks. A theme
that assumes a module will only ever send three blocks has decided what
the module has. Both break the contract, and both fail in ways that only
show up on somebody else's dashboard.

#### Recognized Content Blocks (RCBs)

Everything a module says, it says as blocks. A **Recognized Content
Block** is a block type OmniCore knows by name: it has a defined shape, a
defined meaning, and a plain-text fallback OmniCore can generate for it.

There are **ten RCBs** today. `time` additionally splits into two
`kind`s, `clock` and `timer`; only `clock` is sent by a module so far.

| RCB          | Carries                              | Emitted by                                               |
| ------------ | ------------------------------------ | -------------------------------------------------------- |
| `text`       | A short status line                  | `weather`, `disk-space`, most modules' error states      |
| `quote`      | A quotation                          | nothing yet                                              |
| `pair`       | A name and its value, kept apart     | `weather`, `system-stats`, `disk-space`, `docker-status` |
| `image`      | A picture that is content            | `bing-wallpaper`                                         |
| `background` | A picture that is a surface          | `bing-wallpaper`                                         |
| `progress`   | A fraction of something complete     | nothing yet                                              |
| `time`       | One instant, plus what to do with it | `world-clock`                                            |
| `graphdata`  | A series of points                   | nothing yet (`Tally`, planned)                           |
| `event`      | One calendar event                   | `calendar`                                               |
| `qr`         | Something to be scanned              | nothing yet                                              |

Each is specified below: its fields, which are required, and what the
field actually means.

---

##### `text`

A short line worth reading on its own. Status, a number, an error.

| Field      | Required | Type   | Meaning                                 |
| ---------- | -------- | ------ | --------------------------------------- |
| `type`     | yes      | string | `"text"`                                |
| `value`    | yes      | string | The line itself                         |
| `emphasis` | no       | enum   | `"primary"`, `"secondary"`, or `"body"` |

`emphasis` ranks importance, not appearance. `primary` means _this is the
thing worth seeing from across a room_; what that looks like is the
theme's call entirely.

`text` is for a status line, not for prose. A genuine quotation is a
`quote`, not a `text` that happens to be long.

##### `quote`

A quotation, as content in its own right.

| Field   | Required | Type   | Meaning       |
| ------- | -------- | ------ | ------------- |
| `type`  | yes      | string | `"quote"`     |
| `value` | yes      | string | The quotation |

Separate from `text` because a theme may reasonably want to draw a
quotation completely differently: pull-quote styling, a different
typeface, quotation marks it adds itself. A theme cannot make that
decision if the quotation arrives indistinguishable from an error
message.

##### `pair`

A name and its value, kept as two separate things.

| Field      | Required | Type   | Meaning                      |
| ---------- | -------- | ------ | ---------------------------- |
| `type`     | yes      | string | `"pair"`                     |
| `label`    | yes      | string | The name (`"Humidity"`)      |
| `value`    | yes      | string | The value (`"62%"`)          |
| `emphasis` | no       | enum   | `"primary"` or `"secondary"` |

**A module must never join them.** `{ label: "Humidity", value: "62%" }`
is right; `{ type: "text", value: "Humidity 62%" }` is not. The second
looks identical in one theme and is broken in every other one: no theme
can hide that label, restyle it, move it, or lay it out in a column,
because by the time it arrives it is just a sentence.

`emphasis` marks the pair worth reading first. What that means visually
stays the theme's decision, **including whether the label is drawn at
all.**

##### `image`

A picture that is content: the thing the tile is showing.

| Field  | Required | Type   | Meaning                                     |
| ------ | -------- | ------ | ------------------------------------------- |
| `type` | yes      | string | `"image"`                                   |
| `url`  | yes      | string | A real, reachable URL. OmniCore proxies it. |
| `alt`  | no       | string | Description, and the plain-text fallback    |
| `fit`  | no       | enum   | `"cover"` or `"contain"`                    |

The module supplies a real URL; OmniCore rewrites it to a path back to
itself before any theme sees it, so the display only ever talks to your
own server. See Image proxying in §8.

##### `background`

A picture meant to sit behind everything, rather than be looked at
directly.

| Field  | Required | Type   | Meaning                                      |
| ------ | -------- | ------ | -------------------------------------------- |
| `type` | yes      | string | `"background"`                               |
| `url`  | yes      | string | A real, reachable URL. Proxied the same way. |

Same picture, different meaning from `image`. The module says which one
it means; the theme decides whether to honour it. A theme with no concept
of a background is free to ignore it entirely.

##### `progress`

A fraction of something complete.

| Field   | Required | Type   | Meaning                              |
| ------- | -------- | ------ | ------------------------------------ |
| `type`  | yes      | string | `"progress"`                         |
| `value` | yes      | number | `0` to `1`. Not a percentage string. |
| `label` | no       | string | What is being measured               |

A fraction, not a rendering. Whether it becomes a bar, a ring, a gauge or
just a number is the theme's decision. A theme that cannot draw any of
those falls back to the percentage as text and still reads correctly.

##### `time`

One instant, plus a `kind` saying what else there is to say about it.

| Field       | Required | Type   | Meaning                              |
| ----------- | -------- | ------ | ------------------------------------ |
| `type`      | yes      | string | `"time"`                             |
| `kind`      | yes      | enum   | `clock` or `timer`, below            |
| `timestamp` | yes      | string | ISO instant: when the module checked |

Each `kind` adds its own fields (two kinds since 2.1.0):

```
{ type: "time", kind: "clock", timestamp, timezone }
{ type: "time", kind: "timer", timestamp, position, counting, running, duration }
```

| Kind    | Extra fields                                    | Means                          |
| ------- | ----------------------------------------------- | ------------------------------ |
| `clock` | `timezone` (IANA name)                          | What time it is somewhere      |
| `timer` | `position`, `counting`, `running`, `duration`?  | How much time, counting a way  |

A `timer`'s `position` is its seconds at `timestamp`; `counting` is
`"up"` or `"down"`; `running` says whether it moves; `duration`, when it
has one, is its whole length, so a face can show how far through it is.
It stops at its end: 0 going down, `duration` going up. A stopwatch counts
up with no duration, a countdown counts down, a song's progress counts up
with its duration. Before 2.1.0 these were three reserved kinds
(`countdown` with a `target` instant, which couldn't say "paused with
three minutes left", `stopwatch` and `position`), never sent by any
module, so merging them broke nothing.

`timestamp` is always a raw ISO instant, **never** a decomposed
`{ hour, minute, ... }`. Two concrete reasons, not just preference: a
decomposed local wall-clock time is genuinely ambiguous once a year
during a DST "fall back" (it happens twice, and decomposed fields cannot
say which), and a theme needs a real `Date` for any tick arithmetic
anyway, which a raw ISO string parses into natively. Nor is it ever
formatted: 12 or 24 hours is the user's choice for each widget
(`clockHours`, below), and a module always means the plain instant.

A module's time pieces say their kind in its Info order (`"kind":
"clock"`), so OmniCore knows before the module runs which widgets show a
clock (`pieces.js` `timeKinds`).

**Nothing server-side keeps ticking a `time` block between polls.** A
module only runs when asked; the page is the only thing alive
continuously. So OmniCore puts its **clock engine** (`core/clock-engine.js`,
`window.omniClock`) on every theme page, before the theme's own scripts:
it notes when a block arrived, on the page's steady clock, counts on from
the block's instant, and starts again from each newer block a poll brings.
The zone's rules (daylight saving) come from the browser at every moment.
A theme asks it `omniClock.read(block, themeConfig)` for what to draw
(hours, minutes, seconds, the date, in the widget's 12 or 24 hours; or a
timer's position, parts and fraction) and `omniClock.tick(callback)` for
when. Nothing new comes over the network every second.

**How a theme draws time is its own.** It lists its ways in editor.json's
`clockFaces`, each with the kinds it draws. The Advanced Editor offers a
widget whose pieces show time a Clock face from those that draw its kind
(the first is where it starts) and, for a clock, 24 or 12 hours; a theme
is handed both in the widget's `themeConfig` (`clockFace`, `clockHours`;
`editor-file.js` `clockSettings`). OmniCore never draws a clock itself.

The text stand-in (`block.text`) reads a clock in the widget's hours too
("20:36", or "8:36 PM"), and a timer as where it's got to ("2:59 / 10:00",
"1d 4h"), frozen at the moment it's made.

##### `graphdata`

A series of points. Not a graph.

| Field    | Required | Type   | Meaning                                |
| -------- | -------- | ------ | -------------------------------------- |
| `type`   | yes      | string | `"graphdata"`                          |
| `points` | yes      | array  | `{ x, y }` pairs                       |
| `unit`   | no       | string | What is being counted (`"cigarettes"`) |

`x` is a timestamp or a label; `y` is the value at that point. There is
deliberately no `kind` split the way `time` has one: bar, line, or a row
of dots are rendering choices over the identical points, so one shape
covers all of them.

##### `event`

One calendar event. The theme owns the calendar.

| Field     | Required | Type   | Meaning                           |
| --------- | -------- | ------ | --------------------------------- |
| `type`    | yes      | string | `"event"`                         |
| `start`   | yes      | string | ISO instant, or bare `YYYY-MM-DD` |
| `end`     | yes      | string | Same two shapes. Always present.  |
| `summary` | yes      | string | What the event is                 |

```
{ type: "event", start: "2026-09-15T09:00:00.000Z",
                 end:   "2026-09-15T11:00:00.000Z", summary: "Team standup" }

{ type: "event", start: "2026-09-20", end: "2026-09-22", summary: "Eid holiday" }
```

One block per event, and **no notion of "today" anywhere in it**. A
module cannot know what the display is drawing, and the theme already
knows the device's own date, so which events belong on screen is the
theme's decision alone. A calendar module returns everything inside
whatever window it reads and stops there: it does not count, rank, slice,
or pre-format events.

**`start` and `end` come in two shapes, and the difference is the
point.** A full ISO instant is a specific moment. A bare `YYYY-MM-DD` is
a whole calendar day with no time and no timezone attached, which is what
an all-day event genuinely is. The shape of the string is the only
signal; there is no `allDay` flag to keep in sync with it.

This is not cosmetic. Writing an all-day event as an instant (midnight
UTC, say) pins a timezone-less thing to a timezone, and it lands on the
wrong day for anyone west of UTC: `2026-09-20T00:00:00Z` is the evening
of the 19th in Regina. Themes must not run a bare date through anything
that resolves it as an instant, `new Date("2026-09-20")` included, since
that parses as UTC midnight and reintroduces exactly the bug the bare
form avoids. Split it on the hyphens and build a local date.

**`end` is always present, and for all-day events it is inclusive:** the
last day the event is actually on. ICS itself uses an exclusive end for
all-day events, so a module reading one corrects it before emitting, and
themes never see the raw convention. An event with no duration reports
`end` equal to `start`.

##### `qr`

Something to be scanned. The module says what goes in it; OmniCore draws the code.

| Field   | Required | Type   | Meaning                                                |
| ------- | -------- | ------ | ------------------------------------------------------ |
| `type`  | yes      | string | `"qr"`                                                 |
| `value` | yes      | string | What the code holds -- a link, usually. Any text works |
| `label` | no       | string | What scanning it does (`"Scan to subscribe"`)          |
| `fallback` | no    | string | What a theme that can't draw the code prints instead (since 2.0.0) |
| `svg`   | --       | string | **Added by OmniCore.** Never sent by a module          |

```
{ type: "qr", value: "https://ntfy.sh/GitHub", label: "Scan to subscribe" }
```

A theme that can't draw the code prints the block's `text`, which is the
`label` and the `value` ("Scan to subscribe: https://ntfy.sh/GitHub"):
for a link, that's genuinely usable. A code holding something that
shouldn't be read out (a Wi-Fi login, with its password) sends a
`fallback`, and `text` is that instead. The Guest Wi-Fi widget's is the
network's name.

This is the first RCB where OmniCore adds content rather than only
checking it. Encoding a QR code -- error correction, masking, picking the
smallest size that fits -- is identical for every module and fiddly
enough that nobody should write it twice, so it lives in Core
(`core/qr.js`) and happens on the way out. What reaches the theme carries
a ready-drawn `svg` next to the `value` the module sent.

**`svg` is only ever Core's.** A theme inserts it into its page as
markup, so whatever `svg` a module sends is discarded and replaced every
time -- a module able to supply its own would be a module able to put any
HTML it liked onto somebody's dashboard. Core's drawing is built from the
encoder's grid of squares alone; the module's text never appears inside
it, not even as a title. That is the property that makes it safe to
insert, and it must not be traded away for anything, accessibility
labels included -- a theme that wants one builds it from `text`, escaped,
outside the SVG.

**Black on white with a four-square border, whatever the theme looks
like.** Many scanner apps can't read an inverted code, and all of them
need the blank margin to find the edges. Both are baked into the drawing.
A theme can restyle it through `.omni-qr-dark` and `.omni-qr-light` if it
has a good reason; the default is the one that scans.

**`svg` is `null` when there's nothing to draw** -- an empty `value`, or
one too long for any QR code to hold (roughly 2,300 characters of plain
text). The block still arrives, and `text` still carries the value.

`value` is encoded as UTF-8, so non-Latin text and emoji scan correctly.
The drawing has a `viewBox` and no fixed size: it scales to whatever box
the theme gives it without blurring.

#### The `text` fallback is what lets TCC grow

**Every block carries a `text` string:** its plain-text rendering.
OmniCore fills this in automatically for every RCB if the module does not
supply one.

A theme that has never heard of a block type falls back to that string
and still looks reasonable. **This is the single mechanism that lets new
RCBs be added without breaking themes people already installed.** When
`event` was added in v1.13.0, every existing theme kept working on the
day it shipped, rendering events as readable lines, with no update and no
coordination.

It is also why a module never has to ask what a theme supports, and could
not ask even if it wanted to: the data only flows one way. The fallback
makes the question unnecessary.

#### `emits` in the registry

A registry entry declares which RCBs a module actually sends:

```json
"emits": ["event", "text", "pair"]
```

**This is a declaration, not a request.** Nothing enforces it and nothing
reads it at install time to decide anything. It exists so the marketplace
can describe a module honestly, and so a reviewer can tell at a glance
whether a module is doing something a theme might not expect.

Two rules, both easy to get wrong:

- **List every RCB the module can send on any path, including failure
  paths.** A module whose only `text` block is its "Not reachable" state
  still emits `text`. Leaving it out is inaccurate: it describes the
  happy path rather than the module.
- **`emits` is about which RCBs, never how many blocks.** A module that
  sends forty `pair` blocks still just emits `pair`.

`emits` does not replace `minOmniCore`. If a module uses an RCB that a
given OmniCore is too old to know, the version is what protects the
install; `emits` only describes.

### Failing gracefully

**Always return a valid envelope, even on failure.** A tile that says
"Not reachable" is more useful than one that vanishes.

```js
return {
  title: "Weather",
  content: [
    { type: "text", emphasis: "primary", value: "—" },
    { type: "text", emphasis: "secondary", value: "Not reachable" },
  ],
  updated: new Date().toISOString(),
};
```

OmniCore catches a module that throws and shows one dead tile rather than
breaking the face -- but relying on that is worse than handling it.

### `module.json`

```json
{
  "name": "Bing Wallpaper",
  "description": "Bing's picture of the day",
  "provides": ["background", "image"],
  "tile": false
}
```

| Field         | Meaning                                                                                                                             |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `name`        | Readable name. Falls back to the folder name.                                                                                       |
| `description` | One line, shown in pickers.                                                                                                         |
| `provides`    | Block types this module can emit. Lets OmniCore offer only modules that could do a job -- a wallpaper picker shouldn't list Docker. |
| `tile`        | `false` means it works behind the scenes and shouldn't get a tile by default.                                                       |
| `background`  | `true` means it keeps running between requests and exports a `start`. See §5d. Only an exact `true` counts.                         |

### Using the network

Modules that call an outside service **must** go through `omni.fetch`,
never a bare `fetch()`:

```js
const { data, stale } = await omni.fetch(url, {
  cacheSeconds: 600,
  timeoutSeconds: 10,
  as: "json", // or "text"
});
```

It gives you caching, timeouts, stale-fallback when a service is briefly
down, and deduplication when several faces ask at once. A dashboard polling
every few seconds would otherwise become hundreds of calls an hour against
somebody else's free API.

When `stale` is true, **say so** -- append "(last known)" or similar rather
than presenting old data as current.

---

### 5a. What `omni` actually is

A module never reaches into `core/`. Everything it may use arrives as one
object, built fresh per call in `core/module-api.js`:

| Member                            | What it does                                                                                |
| --------------------------------- | ------------------------------------------------------------------------------------------- |
| `version`                         | Which shape of this object a module was written against.                                    |
| `fetch(url, options)`             | The shared HTTP helper -- caching, timeouts, stale fallback. See "Using the network" above. |
| `storage.read()` / `.write(data)` | This instance's own persisted data. See §5c.                                                |
| `time()`                          | `{ timestamp, timezone }` -- what time OmniCore thinks it is right now. See §5c.            |
| `location()`                      | `{ latitude, longitude, label }` or `null` -- where OmniCore is (since 2.1.0), awaited.     |
| `memory.read()` / `.write(data)`  | This instance's in-memory scratch space, shared by its tile and its background run. §5d.    |

A background module's `start` gets the same object plus `signal`,
`notify` and `connections` -- see §5d. Those three are deliberately not on
the object a tile call gets.

This is deliberately not `require("../../core/module-fetch")`. Three
things follow from handing capabilities to a module instead of letting it
reach for them:

- **A module doesn't care where it's installed.** A relative `require`
  only resolves if the module sits exactly where OmniCore's own layout
  expects -- a fact about OmniCore leaking into someone else's repo. This
  object works the same regardless.
- **The surface is one small, named thing**, not a set of file paths a
  module could poke around beyond. What a module may use is exactly what
  this table lists.
- **It can be made smaller later.** A module that can `require` its way
  into `core/module-fetch` can equally `require("fs")` and read
  `data/admin.json` -- nothing stops it. A restricted build can instead
  hand a module a smaller `omni` -- a `fetch` that refuses, say -- without
  changing a single well-behaved module. This is the seam any future
  sandboxing hangs off; `require`-into-core would have made that much
  harder to retrofit.

---

### 5b. The marketplace

OmniCore ships bare. Every module and theme beyond nothing arrives
through `core/marketplace.js`, which does exactly three things and
nothing more: fetch a registry, download a pinned commit, verify it
before it touches `modules/` or `themes/`.

**The registry** is one JSON file -- by default the project's own,
overridable per-install with a `registryUrl` setting. Getting an entry
listed there means a pull request against that repo was reviewed and
merged; review has already happened before any of this code runs.

```json
{
  "id": "weather",
  "name": "Weather",
  "repo": "https://github.com/someone/omnicore-weather",
  "path": "modules/weather",
  "ref": "a1b2c3d",
  "author": "someone",
  "license": "MIT"
}
```

`license` is the licence the author gave the resource, as an SPDX name
(`MIT`, `0BSD`, `GPL-3.0-only`...). A resource is its own work, not part
of OmniCore (LICENSING.md, "Resources are their own works"), so this is
the author's licence, and the Marketplace shows it under Source on the
resource's page. An entry without one says "No licence stated"; it still
installs. New entries in the registry are expected to have it.

`icon` (since 2.0.0) is a picture of the resource, an https:// address,
square, shown on its listing and at the top of its own page. An entry
without one, or whose picture won't load, gets a tile in a colour of its
own (always the same for the same name) with its first letter. New
entries are expected to have one. The registry itself may have a
`banner`, one https:// address beside `modules` and `themes`: the
Marketplace shows the built-in registry's across its heading, the Sources
page shows each registry's beside its name, and the Settings home's
Marketplace tile crossfades every registry's (`/marketplace/banners`,
asked for once the page is open). A module's screenshots stay in its own
`module.json`, as before. OmniCore 1.x reads neither field, so a registry
can carry them without breaking an older install.

None of these addresses reaches the browser. `safeImageUrl` keeps only an
https:// address; the page then gets `/marketplace/screenshot/<key>`, a
key the image proxy remembered for it (`pictureSrc` in admin-face.js), and
OmniCore fetches the picture itself. That route says `nosniff` and
`sandbox`, so somebody else's file served from OmniCore's address is only
ever drawn as a picture.

`minOmniCore` is the oldest OmniCore the entry works on
(`checkCompatibility` in `marketplace.js`). It fits when the running
OmniCore is at least that version, and that version is no older than
`OLDEST_RESOURCES`: the oldest OmniCore whose modules and themes this one
still runs. That's 2.1.0, the first where a module says what its pieces
are and a theme says what can be changed about each widget in
`editor.json` (it was 1.0.0 until then: 2.0.0 changed only OmniCore's own
pages). Raise it only when OmniCore breaks what resources rely on (the
`omni` object, the data blocks, the theme contract), to the first version
with the new way. Until v2 it was a caret range (the same major
version only), which tied resources to OmniCore's own version number and
would have refused every listed module on 2.0.0. An entry without the
field is never refused, and a development build, with no version of its
own, never finds an entry too new for it (one made for an OmniCore older
than `OLDEST_RESOURCES` is still refused there).

`ref` is always a **commit**, never a branch. If it pointed at a branch,
reviewed-safe code could turn malicious in a later push and every
existing install would silently receive it. Pinning means changing what
an entry serves needs its own pull request, reviewed the same way.

`path` is optional and names a subfolder -- the same repo can hold several
modules or themes (a studio publishing ten themes from one repo), each
getting its own registry entry. Empty means the repo root, which is every
entry until this is used.

**Installing never executes anything.** A tarball is downloaded,
extracted into an isolated staging folder, checked for the one file that
makes it a real module (`index.js`) or theme (`index.html`), and only
then moved into place. A failed check leaves nothing behind under
`modules/` or `themes/` -- nothing is written there until every check has
passed.

**Extraction rejects anything that isn't a plain file or directory.**
Path safety alone is not enough here: an archive entry can have a
perfectly safe _name_ -- `icon.png`, say -- while being a symlink that
_points_ somewhere else on the machine entirely. This was found by
attacking the installer during development, not theorised in advance;
see §13.

---

### 5c. System time, storage, and Inports

**System time -- `omni.time()`**

A module reads what time OmniCore thinks it is through `omni.time()`
rather than calling `Date`/`Intl` itself -- one place establishing it, the
same reasoning `location-service.js` already follows for location.

```js
const { timestamp, timezone } = omni.time();
```

`timestamp` is the instant, right now; `timezone` is this machine's own
resolved IANA zone. Infrastructure, not a module -- no `settings.json`, no
marketplace listing, nothing appears on a dashboard just because this
exists. Read-only: the ability to _change_ the system's time is a real
security question of its own, deliberately parked rather than folded in
here.

A theme can reach the exact same snapshot directly, with no module in
between, at `GET /time` on its own face -- for ambient chrome a theme
wants to own itself (a taskbar-style corner clock baked into the theme,
say). This is a narrow, deliberate exception to "a theme only ever sees
what a face hands it through a module" -- the data itself is trivial and
carries no configuration, so there's nothing for a module to usefully
sit in front of.

Every module before this was stateless -- fetch or compute, format,
respond, forget. `config` persists, but only in one direction: an admin
fills a form once and the module reads the same unchanged value back on
every call. Nothing let a module write a new fact into existence itself,
at runtime, from inside its own code -- until a module needed to remember
that someone tapped a button.

**Storage -- `omni.storage`**

```js
const data = omni.storage.read(); // -> {} if nothing's ever been saved
omni.storage.write({ ...data, taps: [...data.taps, Date.now()] });
```

One JSON file per instance, at `data/faces/<faceId>/<instanceId>.json` --
whole-file-in, whole-file-out, exactly the same discipline `faces.json`
itself is held to. `faceId` and `instanceId` are never something a
module supplies or sees; `omni.storage` arrives already pointed at the
right file, the same way `config` arrives already resolved. There is no
way to reach another instance's data through this object.

Deleting an instance deletes its storage file with it -- nothing a module
saved outlives the instance that saved it.

**Input faces**

A module that needs a physical action -- a button someone actually taps --
declares one in `modules/<id>/input.json`, the same pattern
`settings.json` already uses for its own schema:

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

Two control types today:

| Type     | Renders as                         | `onInput` receives |
| -------- | ---------------------------------- | ------------------ |
| `button` | One tappable button                | `{ key }`          |
| `number` | A number field plus its own submit | `{ key, value }`   |

A `number` control accepts `placeholder` and `submitLabel` alongside
`label`, all optional. Each gets its own submit rather than one shared
across the page: two number controls mean two independent facts, and
pairing each with its own button keeps which-value-goes-where obvious.
An empty or non-numeric field submits nothing at all rather than sending
a null through, since that's a slip rather than an event worth recording.

A module with no `input.json` simply takes no input -- nothing else
about it changes.

Input is reached at the **Inport** of whichever face the module sits on.
A face is one ID and two ports: face `001` means Outport `001` (port
`4001`, the dashboard) and Inport `001` (port `2001`, its input). The
pairing is arithmetic, never allocated -- `4001` is always paired with
`2001`, and nothing has to remember that.

Several modules on the same face share that one Inport and are told
apart by path: `/<instance-id>` for a module's page, and
`POST /<instance-id>/input` for a tap. The Inport's root serves the one
module's page directly when a face has exactly one taking input, and
offers a choice when it has several -- a picker holding a single option
is just a tap someone has to make for no reason.

An Inport only listens if its face actually has something taking input.
A face of weather and wallpaper tiles has no reason to hold an open,
unauthenticated port waiting for input that can never arrive, so it
doesn't -- and starts listening the moment an input-capable module is
added, without a restart.
**OmniCore renders the page itself -- a plain black page with one glass
button per control, no theme involved at all.** A module says what
controls exist; it never says how a tap looks or feels, the same
separation that governs every other block type. This may open up to
themes later; it doesn't today.

A tap reaches the module through a second export, alongside the display
function every module already has:

```js
module.exports = async function (config, count, omni) { ... }; // existing
module.exports.onInput = async function (payload, omni) { ... }; // new
```

`payload` is `{ key }` for a button, or `{ key, value }` for a number --
which control was activated, and what was typed into it. `onInput` is
where a module actually calls `omni.storage.write(...)`; the display
function reads that same file back to build whatever it shows. Both
arrive through the same `omni`, scoped to the same instance, which is
the whole mechanism connecting "someone tapped the button" to "the tile
shows one more point."

**Trust.** Unauthenticated, same model as a dashboard face today -- anyone
on the network can reach the port and tap the button. Not solved
per-feature: a dedicated auth service is planned to cover Inports
and the control face (port 4000) together, rather than bolting something
on for just this one.

### 5d. Background modules

Every module up to v1.16.0 runs only when asked: a display wants a tile,
OmniCore calls the module, the module answers, and nothing of it runs
until the next request. That's what keeps twenty tiles cheap, and it's
still how nearly every module works.

It can't work for anything that has to be _told_ something happened --
a message stream, pushed mail -- since that needs a connection held open
whether or not a display is looking. So a module can now opt into
running in the background.

**Declared, never guessed.** `module.json` says `"background": true`, and
`index.js` exports `start` (and optionally `stop`) as properties of the
module function, the same convention `onInput` already set. Both are
required: the flag without a `start` is logged and the module treated as
ordinary; a `start` without the flag is never called. Saying it in the
manifest means it can be read without running any of the module's code,
and shown to someone before they install it.

```js
module.exports = async function (config, count, omni) { ... }; // the tile
module.exports.start = async function (config, omni) { ... };     // returns a handle
module.exports.stop = async function (handle) { ... };            // optional
```

**Lifecycle** -- owned by `core/background.js`, which keeps one run per
instance and lines it up with the faces on disk:

| When                          | What happens                                         |
| ----------------------------- | ---------------------------------------------------- |
| OmniCore starts               | Every background instance on every face is started   |
| An instance is added          | It's started (wizard or admin face)                  |
| An instance's settings change | Stopped; once `stop` finishes, started with new ones |
| Only its label changes        | Nothing                                              |
| An instance is removed        | It's stopped                                         |

`start` gets the same resolved `config` the tile function gets (defaults
filled in, locations turned into coordinates). Whatever it returns is
handed back to `stop`. `start` is expected to set up and return
promptly, not to run its listening loop itself. On a restart the
bookkeeping swaps the old run for the new one in one step, so two saves
arriving together can never leave two copies of one instance on the
list -- and the new run's `start` then waits until the old run's `stop`
has finished, so the two never actually run side by side. That holds for
any number of saves in a row: stopping a run that hasn't started yet
waits for whatever it was waiting on, so a third run can't start while
the first is still stopping (fixed in 1.19.0).

**What a background run's `omni` adds** to the usual one:

| Member                                                          | What it does                                                                       |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `signal`                                                        | An `AbortSignal`, aborted when the instance stops (for the plain `fetch`)          |
| `notify({ source, title, description, priority, link, links })` | Raises a notification on every display showing this face (`core/notifications.js`) |
| `connections.join({ key, interest, open, onEvent })`            | Joins a shared connection -- see below; returns `{ leave }`                        |

`notify` exists only here. A tile call runs on every poll, so a
notification raised from one would repeat every few seconds. A
notification raised while no display is connected follows the install's
own setting: dropped by default, or held for the next one to connect.

A notification needs a `title`, a `description`, or both. `description`
is rendered by Core from a small Markdown subset (bold, italic, code,
lists, a subtitle, tables -- `core/markdown.js`), with everything the
module wrote escaped before any Markdown is read, so the overlay can insert
the result as markup. A table is cut to 6 columns and 11 rows (header
included) and its text set at half of Core's font size. Links are
deliberately not part of it: a `link` (an address or `{ url, title }`),
or up to two in `links`, is shown instead as QR codes drawn by
`core/qr.js`, one box each, stacked beside the message (side by side under
it on a portrait screen), each with its address on one line under the code.
`readLinks` puts `link` first, drops what can't be shown and repeats, and
stops at two (`MOST_LINKS`); the payload carries `links`, and `link` as the
first of them for anything written before there could be two. The overlay shows one notification at a time and keeps
at most ten waiting; past that the oldest waiting are dropped, and the next
one shown says how many.

Every notification has a source box on top saying where it came from,
drawn like a page's heading (light weight, 1.75em).
`background.js` passes the module's name with every `notify`, and that's
what shows unless the module gives a `source` of its own (ntfy gives its
server's address). A module can't leave the box empty.

The overlay carries the Default UI's look with it -- font and font size
from the install's settings, and light or dark from the face's own
`notificationMode` (set on the face's page; dark when missing), each time
a page is served -- as its own `--omni-note-*` values, because a theme's
page has none of the Default UI's. Per face, not per browser like the rest
of the Default UI, because a face's screen is usually one nobody signs in
on. Emoji fonts are always at the end of its font lists. Theme
faces serve `/ui-font.woff2` for this, like OmniCore's own pages.

Its boxes are frosted glass rather than the Default UI's segments:
see-through and blurred, tinted a little black in dark mode and a little
grey in light (`NOTE_GLASS`), with a thin border and no glow or sheen. An
OmniCore page sits on a plain background, but a notification sits on
whatever a theme drew, so it needs a tint of its own to stay readable over
a photo, and nothing in it can be pressed, so it has none of a button's
glow.

**`omni.memory`** is how the two halves of one instance meet. The tile
function and the background run are separate calls; both are handed the
same in-memory object for that instance. Not persisted -- gone on restart
and when the instance is removed -- because what a background module
hears is usually caught up again from its server on the next start, and
writing every message to disk would be wasted work on this hardware.
Anything that must survive a restart belongs in `omni.storage`.

**Shared connections** (`core/shared-connections.js`). Three instances of
one module pointed at the same server open one connection between them,
not three. An instance joins a pool named by `key` (usually the server's
address) with an `interest` (a topic, a channel). OmniCore alone calls the
module's `open`, passing every member's interest at once, and calls it
again whenever the set of interests changes -- after a short settle, so a
burst of joins on boot costs one open. The module reads the connection
and calls `emit(event, interest)` to route each event to the members that
want it, or `drop(error)` when it's lost; OmniCore then reopens it after
1s, 2s, 4s... up to a minute. It's also reopened whenever a member joins
that wasn't there when it opened, so a newcomer gets whatever the service
sends at the start of a connection (a replay of recent messages, say)
instead of joining midway; someone leaving never reopens it. The `open`
used is the one from whichever member joined most recently, and the
connection is reopened when the member it came from leaves -- that's how a changed password takes effect
even though the topics didn't change. Anything that decides how to
connect (server, login) therefore belongs in the `key`. The last member leaving closes it. Pools are
keyed by module _and_ key, so two modules never share a connection even
to the same server. OmniCore owns the bookkeeping; it knows nothing about
any protocol.

**Cleanup and failure.** When an instance stops, Core aborts its `signal`,
leaves every pool it joined, and makes `notify`, `connections.join` and
writes to `memory` and `storage` do nothing -- so a timer firing one last
time can't recreate what removing the instance just deleted, and `stop` is
only needed for what a module set up by itself.
A `start` that throws costs that instance its background work and nothing
else; it's retried on the next sync, never in a loop. Because background
code runs callbacks long after Core handed over control, OmniCore now
logs an unhandled promise rejection instead of exiting on it
(`start.OmniCore`). A plain uncaught exception still stops the process,
deliberately.

**Updates.** A module's code is loaded once per OmniCore process, same as
before. A marketplace update to a background module takes effect, like
any other module's, on the next OmniCore restart.

### 5e. Built-in widgets (since 2.0.0)

Nearly every widget belongs in a Registry, where it's updated on its own,
removed, and written by anyone. A built-in widget is for the rare one that
needs something only Core should ever hold. The first is Guest Wi-Fi,
which draws a code from a saved Wi-Fi password (see Network Management in
§8): a module from a Registry would have to be handed the password.

A built-in widget is an ordinary module folder (`module.json`, `index.js`,
its settings) in `core/built-in/`, named `omnicore-<something>`. Everything
that draws, configures and names modules works on it unchanged, through
`built-in.js`'s `folderOf()`. What's different:

- **Offered, not installed.** `listAvailable()` (adding a widget to a face)
  has the installed modules and then the built-in widgets; `listModules()`
  stays installed modules only, so Installed Resources and updates never
  see one. It can't be removed, and updates with OmniCore.
- **Settings that change.** It can have a `settings.js` instead of
  `settings.json`: a function returning `{ settings: [...] }`, run each
  time the form is drawn, so a choice can list something that changes. A
  module from a Registry never gets this: its code isn't run just to draw a
  form (a test checks).
- **Nothing stands in for it.** Its folder always wins over a module folder
  of the same name.

## 6. The theme agreement

**Every theme must follow this.**

### A theme is static files only

OmniCore serves a theme's folder; it never executes it. This is structural,
not a rule of etiquette -- a theme has no server side, so the only data it
can reach is what a face hands it.

### Files

| File                     | Required | Purpose                                                       |
| ------------------------ | -------- | ------------------------------------------------------------- |
| `index.html`             | yes      | The page itself.                                              |
| `theme.json`             | no       | `{ name, description, coreFade, curtainWaits }`. Falls back to folder name; `coreFade: false` turns off Core's fade in, `curtainWaits: true` holds the curtain until the theme calls `omniReady()` (3 s at most) (§6 of Building theme.md). |
| `settings.json`          | no       | Settings for the whole face.                                  |
| `editor.json`            | no       | What can be changed about each widget (its size, hiding, the theme's per-widget settings) and what the theme answers in the Advanced Editor (since 2.1.0, in place of `instance-settings.json`). |

### What a theme fetches

| Endpoint                           | Gives you                                                                                                                                    |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /identity`                    | The face: `id`, `name`, `title`, `theme`, `themeConfig`, and `instances[]` each with their own `themeConfig`. Never a module's own `config`. |
| `GET /api/<instanceId>`            | That instance's envelope: `{ title, content, updated }`: as many of the module's pieces as the widget's size comes to. Without an `editor.json`, `?percent=N` (1 to 100; none for everything). |
| `GET /events`                      | Server-Sent Events. OmniCore pushes `face-changed` when anything about the face changes.                                                     |

A theme **only ever sees blocks.** OmniCore converts anything a module
returned into the block format before it reaches you, so there is one code
path regardless of how a module chose to express itself.

### Rendering blocks

Handle the types you know; **fall back to `block.text` for anything you
don't**. That fallback is not optional -- it is what keeps your theme working
when a newer block type appears.

```js
function renderBlock(block) {
  if (block.type === "text") {
    /* ... */
  }
  if (block.type === "pair") {
    /* ... */
  }
  // ...
  return block.text ? "<div>" + escape(block.text) + "</div>" : "";
}
```

`background` blocks are **page-level** and should never be drawn inside a
tile.

### Sizing, and the Advanced Editor

A theme declares what can be changed about each widget in `editor.json`
(since 2.1.0; `core/editor-file.js`):

```json
{
  "sizes": [
    { "name": "Small", "percent": 10, "shape": [1, 1] },
    { "name": "Wide", "percent": 50, "shape": [4, 2] }
  ],
  "defaultSize": "Wide",
  "hide": true,
  "order": true,
  "perWidget": [],
  "answers": ["play", "pause", "show", "try"]
}
```

`sizes` is the theme's translation of OmniCore's percentage into names of
its own; without it every widget gets a Size slider, saved as a number from
1 to 100. `shape` only draws the size's picture on its button. `answers`
lists what the theme's page answers in the editor besides drawing itself.

The theme says what can be edited; OmniCore draws every control for it,
the same in every theme: **the Advanced Editor** (`core/editor-page.js`).
It's in two places, from the same code (`EDITOR_SCRIPT`: the panes drawn
from one set of data, `advancedEditorHtml`, and made to work,
`advancedEditor`):

- **Settings**: `/faces/:id/editor`, reached by clicking the copy of the
  face on its theme page. Back, Undo and Save sit in a pane on top.
- **Create Dashboard**: its Arrange step, after the theme's settings and
  before Review, for a theme with an `editor.json` (below).

**The theme draws itself in it**: the middle is a view window with the
theme's own page, opened with `?omnicore-edit` (OmniCore marks it
`<html data-omnicore-edit>`). Floating panes sit around it: the widgets in
their order on the left, as Info order rows to drag or move with the
arrows (when the theme allows `order`); the picked widget's controls on
the right (its Size, the theme's sizes as buttons with their shapes or a
slider, and Hidden when the theme offers hiding, both drawn by the editor
itself, then its per-widget settings, drawn by the page as any settings
are); the hidden ones along the bottom.

OmniCore never models how a theme lays anything out. It talks to the page
over a `MessageChannel` it hands the frame (`{ type: "omnicore:edit" }`),
which OmniCore's client script turns into `window.omniEdit`
(`core/face-events.js`):

| Message | Way      | What it says |
| ------- | -------- | ------------ |
| `draw`  | to theme | Every widget, shaped like `/identity`'s instances plus `title`, `content` (placeholder blocks, `pieces.placeholders`), `percent` and `count`; the order. Sent after every change. Never which widget is picked. |
| `mark`  | to OmniCore's script | Which widget is picked. Not handed to the theme: OmniCore's script in the face's page draws the editor's marks round every element marked `data-omni-widget` for it, on top of the face, in the browser's top layer and a closed shadow root (`EDITOR_MARKS_CSS` in `ui-theme.js`), measuring them every frame while a mark shows; a fainter mark follows the pointer. Picking sends only this, so the face isn't drawn again. |
| `try`   | to theme | Would it take this order and these sizes? Answered `{ ok }`. Used to skip a place in the list and grey out a size or Hidden it would refuse. No answer within 800 ms is yes. Only when it `answers` try. |
| `play`, `pause` | to theme | Its motion. Only when it answers them; it reports `omniEdit.motion({ canPlay, playing })`. |
| `show`  | to theme | Bring one widget into view (Previous and Next). |
| `picked`| from the page | A click on an element marked `data-omni-widget="<id>"`; sent by OmniCore's script, not the theme. |

Nothing is called for real data in the editor: each module's pieces arrive
as placeholders of their types (`widgetPlaceholders`), so a module is never
asked for anything. Save stores every widget's values under the theme's key
and the order in `face.orders[themeId]`, so each theme keeps its own. A
widget's own page says what it is in the theme and goes to the editor; it
no longer saves the theme's part. They come back through `/identity` as
each instance's `themeConfig` (`size`, `hidden` and the theme's keys), with
the instances in the face's order for that theme (`instancesInOrder` in
`face-store.js`).

The page's address for the face's port is worked out in the browser, as
every cross-port link is (`face-links.js`), and the face's page takes the
line only from the page holding it on the same machine: the same host, or
in a Codespace, where every port has a host of its own, the same Codespace
(`sameMachine` in the client script; the theme page's live preview uses it
too).

**Create Dashboard's Arrange step.** The wizard commits nothing until
Finish, so there's no face yet for the theme to draw. It asks for a
**draft** of it (`core/face-drafts.js`, `POST 3999/drafts`): a face object
held only in memory, served by `face-loader.js` (`startDraft`) on the port
the face will get, which `face-store.js` holds meanwhile (`holdPort`) so no
other face is given it. Its widgets are named `wizard-instance-0`,
`wizard-instance-1`... by their places in the wizard, the names a theme
setting that names a widget already uses there. Nothing runs and nothing is
written for it: `/api` answers every widget with "Shows once the face is
made" without calling its module, and there's no `/select-theme` and no
notification settings. Coming back to Arrange with something changed asks
again with the draft's token: the same draft changes on the same port, and
its frame reloads. Finish sends the token and the arranged order; the draft
is closed just before the face is made, so the face takes its port, and the
order is saved as the face's for that theme. Cancel and the tab going
(`pagehide`, `sendBeacon` to `POST 3999/drafts/:token/close`) close it too,
and a draft nothing has asked anything of for 20 minutes is closed; at most
four are open at once. A widget's own step in the wizards has no theme part
any more; Getting Started's first dashboard starts every widget at the
theme's defaults.

**Create Dashboard's review** (`renderReviewStep` in `wizard-face.js`) is
three boxes (`.wizard-review`): this face (its name, title, theme, ID, and
whether it gets an Inport, naming the widgets whose module has an
`input.json`: `formModules` marks them `input`); the theme's settings that
apply with the answers given (a `showWhen` that holds, along the chain), in
the theme's groups, each answer in words (a colour as its swatch and name, a
direction as `direction-field.js` names it, a brightness as
`brightnessWords` says it, a slider as its nearest word); and the widgets,
in the order Arrange put them, each with its size in the theme or Hidden.
A theme with no `editor.json` gets no sizes there; one with no settings, no
box for them.

- **No `editor.json`**: the theme isn't editable. No size field appears,
  it lays everything out itself, and it asks with `?percent=`.
- **A wrong one** (a size without a percent, two sizes with one name, a
  `defaultSize` that isn't a size) counts as none, with one line in the log
  saying what's wrong. A theme is never half editable. `layout` and
  `tiles`, from before the file was settled, are said once in the log and
  otherwise ignored.

A module declaring `tile: false` starts new instances hidden, when the
theme offers hiding. A size the theme no longer has (renamed, or "Hidden"
from before 2.1.0, when hiding was a size) becomes its default.

### Themes must not write

**No theme has a write endpoint available to it.** Anything a theme needs
remembered is a setting, configured in the admin face, and arrives through
`/identity`.

This was a deliberate reversal. An earlier version let a theme POST its tile
sizes back, which put an unauthenticated write endpoint on a port where
untrusted marketplace code runs. Sizing moved into settings instead, and
`/tile-state` was removed entirely.

**One write endpoint does remain on dashboard faces: `POST /select-theme`.**
The built-in fallback screen uses it when a face has no theme set yet.
It is narrow -- it can only set the theme, on that one face -- and is only
meaningfully reachable before a theme is configured. But it is on an
unauthenticated port, and it is not reached through any theme.

Do not describe dashboard faces as having no writes. They have exactly one,
and it should be the last one added unless they gain a trust model first.

### The injected client script

OmniCore injects a small script into every theme HTML page on the way out.
It listens on `/events` and reloads the page on `face-changed`, and reloads
after a reconnection in case a change was missed while disconnected.

**`/events` must always answer.** EventSource tries again after a dropped
connection, but never after a refused one (any answer that isn't a 200
event stream). So nothing may stand in front of it: Getting Started's gate
lets it through (since 2.0.2), or a display left open across an upgrade
would never reload into the new version.

**Injection is deliberate, not a convention** -- a theme physically cannot
ship without it, so an unattended display can always be changed remotely and
will always recover after OmniCore restarts.

Themes should also **re-read `/identity` periodically** and re-apply their
settings if they changed. If a push is ever missed, the display corrects
itself rather than sitting stale until somebody reloads it by hand.

### The network (since 2.0.0)

The same injection brings the **signal lamp** in the corner and the
**takeover** (`core/network-status.js`). A theme doesn't draw either, but it
can hear about the network: `<html>` carries `data-omnicore-network`
(`online`, `no-internet` or `disconnected`), and the window gets an
`omnicore:network` event with `{ state }` whenever that changes. A theme
that wants to show it its own way can hide Core's lamp
(`.omni-net-lamp { display: none }`). The takeover can't be hidden: it's
how a screen nobody can reach any more says why.

---

## 7. Settings schemas

Modules and themes both **declare** their settings. OmniCore renders the
form. **Neither ever ships a settings UI** -- that is what keeps every
settings page consistent no matter who wrote the thing.

```json
{
  "settings": [
    {
      "key": "topic",
      "label": "Topic",
      "type": "text",
      "default": "GitHub",
      "help": "Which topic to show messages from"
    }
  ]
}
```

### Field types

| Type       | Renders as                                           | Notes                                                                                       |
| ---------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `text`     | text input                                           |                                                                                             |
| `url`      | url input                                            |                                                                                             |
| `number`   | number input                                         | Converted to a real number on save.                                                         |
| `password` | password input                                       |                                                                                             |
| `boolean`  | checkbox                                             |                                                                                             |
| `select`   | dropdown                                             | Needs `options: []`.                                                                        |
| `color`    | colour picker                                        | Stores `#rrggbb`.                                                                           |
| `location` | "use OmniCore's location" / manual, with city search | Resolved to coordinates before the module runs.                                             |
| `instance` | dropdown of instances on this face                   | Filter with `provides: "background"` to only offer modules that can supply that block type. |
| `priority` | reorderable list                                     | Needs `options: []`. Stores an **array**, in the user's order. See below.                   |
| `slider`   | slider with words under it, no numbers               | Optional `labels: []` (spread evenly under the track). Stores a whole number **0 to 100**, which the user never sees; `default` is 0 to 100, or the middle (50). See below. |
| `brightness` | Picture brightness's own slider, with its reading  | Stores a whole number **-50 to 50**: 50% darker to 50% brighter, 0 being Original; `default` is -50 to 50, or Original. See below. |
| `direction` | a dial filled with the gradient, a knob on its edge | Stores whole degrees **0 to 359**, as CSS's `linear-gradient()` counts them; `default` is any number (gone round), or 180 (top to bottom). Optional `colours: [from, to]` names two colour settings the dial shows. See below. |
| `picture`  | a picture of your own: Choose a picture, Remove      | A theme's own settings.json only. Stores the file's name; the theme gets its address (`/theme-picture/<name>`) or `""`. See below. |

### Conditional fields

```json
{ "showWhen": { "key": "background", "equals": ["Solid colour", "Gradient"] } }
```

The field is shown only when another field has one of those values, updating
live as the controlling field changes. Since after 2.0.2, a field following
one that's hidden itself is hidden too, so they chain; fields are gone
through in page order, so a field is listed after the one it follows. When the controlling field is a
checkbox, `equals` is `true` or `false` and the page compares whether it's
ticked (a checkbox's `.value` is always `"on"`).

### Slider fields (unreleased, after 2.0.2)

```json
{ "key": "speed", "label": "Auto Scroll Speed", "type": "slider",
  "labels": ["Slower", "Slow", "Fast"], "default": 50 }
```

For a choice that's a feel rather than a figure: how fast, how much, how
long. The user drags along a track with words under it (the first under the
left end, the last under the right, the others spread evenly between) and
never sees a number. The module or theme gets a whole number from 0 to 100
and decides what that means; changing that meaning later never asks the
user anything. Whatever is stored is held to 0..100 on the way in and on
the way out, and anything that isn't a number is treated as not set, so
the default applies. A screen reader says the word nearest the knob.
`core/slider-field.js` cleans, holds and draws it, for the admin face and
the wizards alike; the look is the central theme's (`.slider-words`).

### Brightness fields (unreleased, after 2.0.2)

```json
{ "key": "wallpaperBrightness", "label": "Wallpaper brightness", "type": "brightness" }
```

The same control as Picture brightness on the Appearance tab, for a theme's
or module's own picture: the setting's name with its reading beside it
(**Original**, "20% darker", "15% brighter"), and the slider under them,
from 50% darker to 50% brighter. The value is a whole number from -50 to
50, Original (0) when nothing was picked and there's no `default`, held to
that range on the way in and out. It's meant for the browser's
`brightness()` filter, the way OmniCore uses it on its own backdrop:
`brightness(calc((100 + value) / 100))`. The reading and what a screen
reader says follow the knob (`CONTROLS_SCRIPT`). `core/brightness-field.js`
cleans, holds and draws it; because its name sits in the control, with the
reading, the form leaves out the usual label above it.

### Direction fields (unreleased, after 2.0.2)

```json
{ "key": "gradientDirection", "label": "Direction", "type": "direction",
  "default": 135, "colours": ["backgroundColor", "backgroundColor2"] }
```

Which way a gradient runs. The setting's name with the direction in words
beside it (one of eight, "Top left to bottom right", or the degrees in
between), and a round dial filled with the gradient, with a knob on its
edge where it runs to. Dragging snaps to a compass direction within 8° of
one; the arrow keys step 45°, Shift with them 1°. The value is whole
degrees from 0 to 359, counted as CSS counts them, so a theme puts it
straight into `linear-gradient()`; anything outside goes round (360 is 0).
`colours`, when it names two settings, makes the dial show the real
gradient and follow them as they change; otherwise it's drawn in the
glass's own white. `core/direction-field.js` cleans, holds and draws it;
`CONTROLS_SCRIPT` runs the dial on every page that draws settings.

### Picture fields (unreleased, after 2.0.2)

```json
{ "key": "wallpaperPicture", "label": "Your picture", "type": "picture" }
```

A picture of the user's own, for a theme: only a theme's settings.json can
have one (schema-fields.js skips it anywhere else, with a line in the log).
On a face's theme page it's the picture in the shape of a screen, with
Choose a picture and Remove; the file is sent the moment it's chosen
(`POST /faces/:id/theme/picture`, as it is, like the Settings background),
so the preview shows it at once, and nothing on the face changes until
Save. `core/picture-field.js` keeps it in data/theme-pictures under a new
random name (so a face's browser can keep it forever), and the setting
stores that name. The theme is handed its address on the face's own server,
`/theme-picture/<name>`, or `""`. A picture is deleted once no face's
settings name it: on Save when it was cleared or swapped, when its face is
deleted, and, for one uploaded and never saved, an hour later.

An `instance` setting can name a picture setting in the same list
(`"picture": "wallpaperPicture"`). Its list then offers **Your own
picture** (stored as `"picture"`) after the widgets, and no **None**; with
the face's widgets in hand (`applyDefaults(themeId, stored, instances)`),
theme-loader.js turns anything it can't use (nothing picked yet, or that
widget gone) into the first widget that can supply what it asks for, or
`"picture"` when none can.

### Settings that come and go (unreleased, after 2.0.2)

A field hidden or shown by `showWhen` grows into place and shrinks away
(`omniReveal` in `CONTROLS_SCRIPT`: height, spacing and opacity with a
small drop, about 240 ms in and 180 ms out); a whole box on a face's theme
page fades, the boxes being laid out again in between. Nothing moves while
a page draws its first state, or with reduced motion. `hidden` is set at
once, so anything that checks it sees the new state; a leaving field stays
drawn (`.leaving`) until it has gone.

### The Save button (unreleased, after 2.0.2)

Every colour box (`input[type=color]`) opens OmniCore's own colour wheel
in a pop-up (`pickColour`, in `DIALOG_SCRIPT`, catching a click, Enter or
Space before the browser opens its picker): the same `.wheel-row` as
Appearance's Background, with the setting's `swatches` as quick picks. The
box follows the wheel as it's dragged (`input` events), Done sends
`change`, Cancel puts back what was there.

Every Save goes through `omniSave(button, save, { back })`, in
`CONTROLS_SCRIPT`: the button spins while saving (`.saving`) and can't be
pressed twice, turns green with a tick drawn in when saved (`.saved`), and
shakes red saying "Couldn't save" (or the error's own `say`) when it
fails (`.failed`). Saved with somewhere to go `back` to, it goes there
with the page fade (a face's theme page goes to the face, a face's name to
the faces, a widget to the face's widgets); otherwise it turns back into
Save (Appearance's glass, Security's questions: boxes of a bigger page).
A screen reader hears each step on `.save-said`. No page writes "Saved"
under its own Save button any more.

### A face's theme page (unreleased, after 2.0.2)

`/faces/:id/theme` scrolls as any page does, and some things float over
it: in landscape (`.theme-layout`) the left side (`.theme-side`, sticky)
while the settings scroll by; in portrait the copy of the face, pinned at
the top; and Save (`.floating-save`, fixed) at the bottom, as the Back
button floats. On the left: a copy of the face, its own page in a frame at 1920 x
1080 scaled to the box (`?omnicore-preview`, see `face-events.js`), its
`<html>` marked `data-omnicore-preview` for the theme to draw a simpler
version. It shows the page's settings live: each change is posted to
`POST /faces/:id/theme/preview` (tidied and filled with defaults exactly
as Save would, saving nothing), and the answer is sent to the frame with
`postMessage`; the face takes it only from the page holding it, on its
own hostname, and passes it to the theme as the `omnicore:preview-settings`
event (kept in `window.omniPreviewSettings`). Then
the theme's name and Change theme. On the right: the theme's settings in a
box for each `group` its settings.json names, in the order each first
appears (settings without one share a box, called Settings when there are
others), in `.masonry` columns, then Save. A box whose settings are all
hidden by `showWhen` is hidden, and the columns are laid out again. Under
70em it's one column, the face first.

The settings are drawn compact (`renderFields(..., "compact")`): help
behind an ⓘ by the name, an on/off switch at the end of its name's line, a
select with two to six short choices (14 letters each, 32 in all, none that
asks first) as a row of buttons, and a select with `swatches` as colour
chips. Buttons and chips keep the choice in a hidden input
(`CHOICES_SCRIPT`), so saving and `showWhen` read it like a dropdown. A
setting named like its box leaves the name to the box's heading. Widget
pages and the wizards draw settings as before.

```json
{ "key": "accent", "label": "Accent colour", "type": "select", "group": "Tiles",
  "options": ["Blue", "Teal"], "swatches": { "Blue": "#0078d7", "Teal": "#00b294" } }
```

### Priority fields

A `priority` field is a list the user reorders. It is how a module hands the
_ordering_ of its content to the person looking at the wall, while keeping
ownership of what that content means.

```json
{
  "key": "fieldOrder",
  "label": "Info order",
  "type": "priority",
  "options": [
    { "name": "Temperature", "type": "pair" },
    { "name": "Condition", "type": "text" },
    { "name": "Humidity", "type": "pair" }
  ],
  "default": ["Temperature", "Condition", "Humidity"]
}
```

Options that are pieces (`{ name, type }`, §5) make it the module's Info
order; options that are plain names make it an ordinary ordered list. The
stored value is an **array** of names, not a string. OmniCore reconciles it
against `options` on both load and save, so an order stored before a module
gained or lost an item is repaired rather than rejected: unknown names are
dropped, missing ones are appended at the end. A module can therefore change
what it offers without invalidating anybody's saved settings.

How it's drawn depends on its length (`core/priority-ui.js`, since v2).
One item: nothing, only its value is kept, as there's nothing to put in
order. Two to four items: the rows themselves, numbered, each with a grip to drag
it by and up/down arrows; on a widget's page that list gets a box of its own
beside the settings, carrying the field's `showWhen` and widget types so it
hides as a whole. More than four: one button with the order in short form
("Temperature, Condition, Alert and 8 more") that opens the whole list in a
pop-up, kept with Done or thrown away with Cancel. Dragging uses pointer
events: a mouse drags a row from anywhere on it, a finger only by its grip,
so a finger brushing the list still scrolls. The wizard is sent the same
drawing functions as source, so both pages draw the same thing.

Either way the chosen order lives in a hidden input, so every existing save
handler collects it the same way it collects a text box -- there is no
special case in the collection code.

**This does not change the module/theme line.** A theme still learns
nothing about what a share of pieces buys; a module still decides what its
own content means. The user simply gets a say in which parts of it are
worth the smallest widget.

### Widget types

A module can offer more than one **widget type**: a different shape for
the same data, a calendar's month grid and agenda list, say. It lists
them in `module.json` (`widgets: [{ id, name, description }]`, two or
more). A module that lists none has exactly one, named after itself, and
nothing below applies to it. `core/widget-types.js` holds all of it.

- **An instance is still a module plus its settings.** The widget type is
  one more setting, `config.widgetType`, picked from a row of buttons at
  the top of the instance's settings (and the wizard's per-module step).
  Changing it later is just saving a setting.
- **Core resolves it before the module runs.** The module always receives
  one of its declared ids: the stored one, or its first if nothing usable
  is stored (never picked, or renamed since). It's how the module knows
  which shape to draw; it branches on the value. No new export.
- **Every field of such a module's `settings.json` carries a `widgets`
  tag**, a list of ids or `"all"`. The form shows only the fields for the
  picked type; every field's value is still stored and still passed to
  the module, so switching back loses nothing. An untagged or malformed
  field, or one listing only undeclared ids, is dropped with a logged
  warning, the same fail-loud-in-the-log, fail-safe-on-the-dashboard rule
  as an unreadable `settings.json`.
- **Themes know nothing about widget types.** A theme never learns which
  one a tile shows: not through `/identity` (which carries no module
  `config` at all, since 1.18.1) and not through its own settings, where
  a `widgets` tag is ignored and taken off. Sizing stays what it always
  was: the widget gets a share of its module's pieces, and each of the
  module's widget types decides what its pieces are (an Info order each,
  tagged with `widgets`). That's the module/theme line sizing exists to
  hold. (1.18.0 briefly let a
  theme tag its instance settings per widget type; it was taken out
  because a theme naming `month-view` is a theme knowing about one
  module.)
- **Only plain ids reach a page.** Ids are letters, digits, `-` and `_`;
  `data-widgets` is only written when every id in the tag passes that
  check. A module without widget types, and every theme, has any stray
  `widgets` tag removed, so its form is exactly what it was.
- **The form filtering is the browser's job.** Every one of the module's
  fields is on the page, marked
  `data-widgets="a|b"`; the picker hides the rest with a class, so it
  can't fight a `showWhen` that hides with `style.display`. The wizard is
  handed the same functions' source, not a copy of them.

### Where values are stored

| Kind                        | Stored in                        |
| --------------------------- | -------------------------------- |
| Module settings             | `instance.config`                |
| Theme settings for the face | `face.themeConfigs[themeId]`     |
| Theme settings per instance | `instance.themeConfigs[themeId]` |
| OmniCore's own settings     | `data/settings.json`             |

Anything not declared in a schema is discarded on save.

---

## 8. Services OmniCore provides

### Location

Weather, prayer times, sunrise -- all need to know where they are. Rather
than each module working it out, OmniCore establishes it once.

- **Settings → Location service.** On by default. Automatic (IP-based, via
  `ipwho.is` over HTTPS) or manual with city search.
- **Settings → Location → Place search** (since v2; on the General tab
  until 2.0.0's General tab) picks where every "Search for a
  city" box looks places up: the Location Service, a widget's location
  setting and the setup wizard all go through `/geocode` and
  `place-search.js`. A **Primary** is asked first; a **Secondary** (or
  None) when the Primary finds nothing, can't be reached, refuses its key,
  or needs a key that isn't saved. Default: Open-Meteo, then Nominatim,
  both without a key. The others: Photon (no key), GeoNames (a username),
  LocationIQ, Geoapify and Geocode.maps.co (an API key each). Google
  isn't offered: its terms want results shown on a Google Map and limit
  how long they're kept, and a picked place stays in the settings. A
  Google choice saved by an early v2 build counts as unknown (the
  default Primary, or no Secondary).
  - Only the typed words leave the machine, to the service picked, when
    Search is pressed: never as someone types (Nominatim forbids that).
  - Answers are kept for a day. Nominatim and Geocode.maps.co are never
    asked twice within a second.
  - A key is asked for when its service is picked, and only then (the
    question says what the service costs and links to where a key comes
    from). **Saved keys**, on the same tab, lists the ones saved, each
    with Change and Remove.
  - Keys live in `settings.json` (`placeSearchKeys`). No page and no
    answer ever carries one back; Settings only says whether one
    is saved.
  - The matches float: a glass list under the search box, over the page
    (`place-search-ui.js` lifts the box it's in above its neighbours
    while it's open). It measures the room it has (the window, made
    smaller by any box around it that scrolls on its own) and is never
    taller than that, opening upwards when there's too little room below,
    so the page never scrolls because of it. It closes on a pick, Escape
    or a click elsewhere.
  - Under the matches: a note when the Secondary was asked and why, and
    the credit for whoever answered, linked, plus "© OpenStreetMap
    contributors" for the ones built on OpenStreetMap. Several services
    only allow their results to be shown with it.
- A settings field of `type: "location"` is resolved to
  `{ latitude, longitude, label }` **before the module runs**, or `null`.
- Modules never implement location logic. They receive it or receive
  nothing.

**Honest scope of the guarantee:** themes are genuinely sandboxed -- with no
server side, a theme has no path to a location OmniCore doesn't expose.
Modules are trusted backend code -- a module _could_ call a geolocation
service itself. This service makes the right thing the easy path. Being
reviewed into the registry (§5b) and receiving `omni` rather than raw
`require` access (§5a) both narrow this over time; neither is a sandbox
today, and shouldn't be described as one.

### Background and glass

Since v2, a picture, an animation, a video or one colour can go behind
OmniCore's own pages (Settings, Appearance tab): the admin face, the setup
wizard, the welcome face, an Inport's page and a face with no theme.
A face with a theme keeps its theme's background, and the About face
(Face:1303) its own (`about-face.css`). With none picked, the
Default: the pages' own colour, black (`#000000`) with white text
and Beige Cream (`#eedec5`) with black text (`DEFAULT_DARK` and
`DEFAULT_LIGHT` in `ui-theme.js`; the page fade uses the same two). The
font colour picks which: there is no Light or Dark mode since 2.0.0.

- **Changing it:** the Background box's preview is a button that opens
  Change background, a pop-up with a live preview and three choices,
  Picture, Colour (a colour wheel drawn on a canvas, so it's the same on
  every device; a Brightness slider, swatches, a `#code`) and Default.
  Nothing is sent until Use.

- **Accepted:** JPEG, PNG, WebP; GIF, animated WebP and animated PNG;
  MP4 and WebM, played muted and looping. Up to 50 MB. Checked by its
  first bytes (`sniff` in `core/backdrop.js`), not its name; SVG and
  everything else is refused.
- **Picking one** is three requests, so a big file goes as it is rather
  than as text in JSON: `POST /background/upload` (the file, kept aside as
  `pending-…`), `POST /background/still` (a still frame the page drew), and
  `POST /background/use` (JSON: put it in place). The two raw uploads are
  the only admin POSTs that aren't JSON; `application/octet-stream` can't be
  sent from another port without asking first either.
- **A colour** is `POST /background/colour` (`useColour`):
  `backgroundKind: "colour"`, the colour in `backgroundColor` and
  `backgroundVibrant`, and its own luminance as its darkest, brightest and
  overall brightness, so Auto and the tint treat it like a picture. Default
  is `POST /background/plain`. Either deletes a picture that was in use.
- **Worked out once, in the browser, when a file is picked:** its dominant
  colour (the four most common, averaged) and its vibrant one (of the
  colours covering at least half a percent of it, the most saturated and
  bright), how dark its darker parts and how bright its brighter parts are
  (10th and 90th percentile of luminance), how bright it is overall, and
  the still frame. Not live, so nothing changes colour while a video plays.
  A picture picked by an earlier v2 build, without the vibrant colour and
  overall brightness, gets them the first time the Appearance tab opens
  (`POST /background/about`).
- **Drawn** by `backdropHtml()` as the first thing in `<body>`: a layer
  fixed to the screen, behind everything (the picture, or a
  `.omni-colour`), as it is, at the Picture brightness picked
  (`pictureBrightness`, -50 to +50, 0 being Original). A bright new picture
  starts darker (`startingBrightness`). Since Phase A there's no veil over
  the picture. A colour can't be multiplied brighter (black stays black),
  so over a colour, brighter mixes white in (`--colour-lift`, up to half)
  and darker multiplies (`--colour-brightness`); `solveGlass` is told it's
  a colour (`colour: true`) and works it out the same way.
- **Reduced motion** shows the still frame and never starts the video. A
  hidden tab pauses the video.
- **It fades in** (`BACKDROP_SCRIPT`, on every page with `backdropHtml()`,
  the Default included). A picture or video still loading is hidden
  (`.omni-waiting`, the Default colour shows) and fades in once ready; one
  the browser already has is simply there. Changing the background
  reloads the page, so just before the reload
  `omniKeepBackdrop()` keeps a copy of what's behind the page in
  `sessionStorage` (the picture or colour, its size and place, and its
  brightness, as they look then). The next page puts the copy
  on top of its own background (`.omni-backdrop-was`) and fades it away
  once its own is ready, at most 4 seconds later. A copy more than 10
  seconds old is ignored. No fade with reduced motion.
- **Served** at `/backdrop/<name>` on every port that draws the Default
  UI, before any sign-in (the sign-in page shows it too). Only the current
  picture and its still are served; a new one is a new name, so it can be
  cached for good.
- **The glass:** every `.segment` (and a pop-up, the dock, the floating
  Back button, a glass button outside any box) blurs what's behind it
  (`--glass-blur`, 0 to 40 px, 20 by default) and can carry a tint: a
  colour laid over its fill at up to 100%, picked from a few presets or a
  colour picker, or the picture's Dominant or Vibrant colour (a picture's
  only: over a colour or the Default they're none, and the page doesn't
  offer them). **Dim**
  (0 to 100%) is darkness added to the tint; the two are one colour,
  `--glass-tint` (`tintWithDim`). Over a picture the glass gets a fuller
  fill (a whisper of white, whatever the font colour), a
  thin light edge and a little more colour (`--glass-saturate`). With the
  plain background and no tint, it looks as it always did.
- **Keeping the text readable** (`solveGlass`, sent as it is to the
  Appearance tab with `GLASS_MODEL`, so the page shows exactly what will be
  saved): the text has to reach a contrast of 4.5 against the worst part of
  the picture through the glass, its brightest tenth under white text, its
  darkest under black. Blur draws both towards the picture's overall
  brightness (up to halfway at 40 px), so it helps with bright spots and
  busy detail and does nothing on an even one. Each layer is laid over the
  one below on each colour value, as the browser does. **One Auto**
  (`glassAuto`) moves Dim (from nothing), then Blur, then Tint strength
  (from their defaults, never below), each up to its limit before the next
  and only as far as needed; a slider that can't help counts as at its
  limit. A slider moved by hand is **pinned** (`glassPinned`) and keeps its
  value (`glassBlur`, `glassTintStrength`, `glassDim`); Auto off uses all
  three as set. **Font colour** (`fontColour`: white or black, white to
  start with) is kept as picked and drawn as it is (`solveGlass` never
  switches it). When the glass or the background changes
  (`POST /background/glass` with `recheck`, a new picture or colour),
  `recheckFont` asks `fontToKeep`: if the text can't be read even with
  Auto's free sliders as far as they go, and the other colour reads
  better (its sliders starting again from where they start), it's
  switched and saved. Picking the font colour sends no `recheck`, so it's
  never undone straight away. The page does the same as it goes.
- **Saving the Appearance tab:** the glass, Font colour, Text size and
  the Back button's corner show at once on the page and are sent only on
  **Save** (`POST /background/glass` with every value and `recheck`,
  unless the last thing done was picking the font colour; then
  `POST /appearance` for Text size and the corner, if they changed).
  **Cancel** puts the page back as it was saved; leaving the page keeps
  nothing. Save and Cancel are in the tab's saving box (`.tab-actions`,
  no heading) only while something differs
  from what's saved, keeping their room while they're hidden
  (`.buttons.keeps-room`), so the saving box never changes height and
  the tab's rows never reshape; the warning that text may be hard to
  read is said there too, so the Frosted glass box never changes height.
- **A page's title on the background** (`onPictureText`, sent as it is
  to the Appearance tab too): white or black by the background's overall
  brightness at its brightness slider, never the font colour
  (`--on-picture-fg`), flat with no shadow. Page titles outside a box
  are Metro style in `uiStyles`: large, thin, lower case, set close.
- **Glass stays glass** over a picture or a colour (`overPicturePalette`
  in `uiStyles`): every fill, edge, sheen, input box and track is the dark
  palette's, whatever the font colour; only the text's own colours (the
  text, its grey, a red or green word, a green button's word) are the
  font colour's set. The green button itself is solid there (`SOLID_GREEN`,
  white words), so it reads over a warm picture. With the Default
  background, the font colour's whole palette (white text, the dark set
  on black; black text, the light set on Beige Cream), Blur and Tint
  strength as set by hand, and no Dim. A page's title on the picture,
  with no glass under it, gets `--on-picture-fg`.
- **No Light or Dark mode** (since 2.0.0, ahead of appearance profiles):
  the font colour is what picks the everyday colours (`colourSet()` in
  `ui-theme.js`, from `glassFor(settings).set`), for the whole install.
  The `omnicore_ui_mode` cookie an older build set is never read, and
  nothing asks the device (`prefers-color-scheme`). On the Default
  background both palettes wait in the stylesheet under `:root.font-white`
  and `:root.font-black`, with their hover rules (`setRules`), so picking
  the font colour on the Appearance tab shows the whole page in it at
  once by a class. The About face follows `colourSet()` with its own
  colours (`data-mode`), and the page fade's colour is
  `curtainColour()`. `uiStyles({ forceSet })` still forces one set, for
  the docs site and Manual Setup.

### Getting Started (3999/getting-started)

The first-time wizard, on Face:3999 beside Create Dashboard. Two files:
`getting-started.js` (the datasheet, and the one device doing it, shared
by every port) and `getting-started-page.js` (the page and its routes).

- **The datasheet:** `data/getting-started.json`, one record per step,
  by id with the step's version (`{ steps: { location: { version: 1,
  at } }, holder }`). A step with no record, or an older version's, is
  still to do; a later version that reworks a step bumps its version and
  everyone sees it once, filled in with what's already set. A step about
  something OmniCore can check for itself (`check`: the admin PIN
  exists) is checked for real. Welcome and Done (`frame`) are never a
  reason on their own to run it. A step that may be skipped
  (`skippable`: Resources, First dashboard) counts as done when skipped.
- **One device at a time:** `gate`, on every port's app right after
  `rememberProfile`. While a step is left (`needed()`), every page shows
  only the screen before Getting Started (`connectPage`): "Please connect
  ... to get started", the server's address (`server-address.js`), the
  OmniSync code (`setup-pairing.js`) and Okay, asked for again every 5
  seconds (a new code, the address once there is one, "This server isn't
  on a network yet" when it's on none, the page itself once somebody
  started); or, while another device has it, "being set up on another
  device" and Use this screen instead. Both post to
  `/getting-started/claim` on whatever port they're on (the gate answers
  it), and both ask for the admin PIN on the PIN dial once there is one.
  The device that claims it gets a token in a cookie (`omnicore_setup`,
  HttpOnly), its fingerprint kept in the datasheet so it survives a
  restart; claiming replaces the fingerprint, so the device before is let
  go. Its pages go to 3999/getting-started; anyone else's other requests
  get 423. The wizard posts to `/getting-started/alive` every `ALIVE_MS`
  (3 seconds): a 423 means another device took over, and the page reloads
  into the screen before Getting Started, which says "Another device took
  over setting up OmniCore" to a browser whose cookie no longer matches.
  Forgot PIN?'s requests (`pin-recovery.js`) and the OmniSync code's
  (`/omnicore-pair/`) are answered by the gate first, on every port, even
  while everything else is locked. Claiming with the PIN signs the device
  in to Settings too. The device doing the setup may open Settings'
  Marketplace (`3000/marketplace...`), which the wizard shows inside
  itself; nothing else of Settings.
  The Wi-Fi takeover's routes, the picture and the font stay open. So,
  first of all, do three exact addresses an update leans on
  (`OPEN_EXACT`), because a new version starts Getting Started for its
  own steps, so the setup is going on right when they're needed:
  `/health` (Docker's health check: the update decides by it whether the
  new version came up; refused in 2.0.0, so every upgrade from 1.x was
  rolled back, fixed in 2.0.1), `/version` (the update page follows the
  restart with it) and `/events` (a screen reloads itself when it
  reconnects; a browser never tries again after a refusal, so in 2.0.1 a
  wall display stayed on 1.x's page). Since 2.0.2 for the last two. A
  device quiet for `IDLE_MS` (15 minutes) is let go. Done lets go too.
  `OMNICORE_GETTING_STARTED=off` turns the gate off, for the test suite.
- **The page:** every sheet the plan needs, one shown at a time; Next
  records the step (`POST /getting-started/step`) and slides the next one
  in. Drawn with `uiStyles({ device: true })` and `pageStart({ plain:
  true })`: the Default background following the device's own dark or
  light setting, nothing behind it. Steps: Welcome (fades in, room for the
  Omnia logo), Admin PIN (the PIN dial with two rows, then the 5 recovery
  questions, `OmniPin.questions`; both saved together by `POST
  /getting-started/pin`, once; the device making them is signed in), Wi-Fi (how OmniCore is connected, from `network-page.js now()`;
  changing it is Settings, Network), Location (the General tab's rules,
  `locationFromBody` in `location-service.js`), Updates (a minor update
  installed there and then, followed through the restart; a major one
  offered with its document, `major-offer.js`, read to the end before
  Upgrade), Your look (three pages, `look`, `look-glass` and `look-type`:
  the Appearance tab's Background, Frosted glass and Typography boxes one
  at a time, `appearancePane(...).parts` in `admin-face.js`, with their
  routes from `attachAppearanceRoutes` under `/getting-started`; one step
  in the datasheet, recorded after the third; Next on each does what its
  Save does,
  `window.omniAppearanceSave`; arriving at it reloads the page into the
  appearance profile's own look, and every step after is drawn in it),
  Resources (`modules`: Go to Marketplace and Skip, no Next; the
  Marketplace is Settings' own page in a frame over the wizard,
  `.gs-market`, opened with `?in=getting-started`: its own Back button
  posts `{ omnicore: "market-back" }` to the wizard, which closes it, and
  coming back with something installed moves on; on a development build, Import from a
  folder first, `POST /getting-started/modules/link`, `dev-import.js`),
  First dashboard (`first-dashboard`, `dash-theme`, `dash-widgets`, then
  pages the script makes as it goes, `dash-widget-0` and on, one per
  widget, and `dash-theme-settings` when the theme has settings of its
  own, then `dash-review`; recorded after the review: a name, with Skip
  creating dashboard, which asks first and passes over all of them; a
  theme from those installed; the widgets, in Create Dashboard's two
  lists; each widget's settings and the theme's, drawn by Create
  Dashboard's own form, `widget-form.js`; a review, whose Create dashboard
  makes it with the same `createDashboard` as Create Dashboard's
  `POST /faces`), Done (recorded at once, then Settings). From a step's
  second page on there's Back (`back()`, the slide the other way), never
  into a step already done: a page that keeps things of its own (a
  widget's form) keeps them on Back as on Next.
  The page on screen is kept in the address (`#look-type`), so a reload
  halfway through a step (a new font reloads the page) comes back at that
  page. On a development build the recovery questions have a Skip (the
  PIN alone, `createAdmin(pin, null, { withoutQuestions: true })`, only
  on a dev build; Forgot PIN? then says to delete `data/admin.json`), and
  Updates is "Are you a developer?" with Okay, since a dev build doesn't
  update itself.
  Resources and First dashboard can be skipped (`skippable`); a first run
  has no modules and no themes. The terms
  join after Updates once they're written.

### The admin PIN and the PIN dial

Since 2.0.0 OmniCore has a 4-digit admin PIN and nothing else
(`admin-auth.js`). `data/admin.json` holds the PIN's scrypt hash and the
5 recovery questions, each as written with its answer's hash. Answers are
compared as `normalAnswer` makes them: trimmed, inner spaces made one,
lower case, NFKC. A 1.x file holding a password is deleted the first time
it's read, so Getting Started asks for a PIN.

- **Forgot PIN?** (`pin-recovery.js`, answered on every port):
  `POST /omnicore-pin/forgot` picks 3 of the 5 questions with a fair
  shuffle (`crypto.randomInt`) and returns them with an id;
  `/omnicore-pin/answers` checks all three (every one, so the time taken
  doesn't say which was wrong) and returns a token; `/omnicore-pin/reset`
  sets the new PIN with that token, once. Both stay open for 10 minutes,
  in memory.
- **The Security page** (`security-page.js`, `/security`): Change PIN
  (`/security/check`, then `/security/pin`) and the recovery questions
  (`/security/questions/open` after the PIN, then `/security/questions`;
  a question left as it was with no answer keeps its answer).
- **No limit on wrong tries** for now, anywhere: see BACKLOG.

**The PIN dial** is the central theme's (`PIN_CSS`, `PIN_SCRIPT` and
`pinDial()` in `ui-theme.js`; described in `docs/ui-elements.js`). A page
puts `pinDial(id)`'s empty box where it wants one, and its script calls
`OmniPin.mount(box, { rows, labels, forgot, onPin })`; `onPin(pin)`
returns nothing when it worked or the words for why not, and the lights
go red. `OmniPin.ask()` is the same in a pop-up, `OmniPin.forgot()` is
Forgot PIN? on its own, and `OmniPin.questions()` draws the 5 questions.
What's typed is kept in a real, unseen text box over the middle
(`inputmode="numeric"`), so a phone brings up its number pad and
Backspace works there too; the arrow keys are turned off and the cursor
kept at the end. The dial is the one element in the central theme with a
look of its own: brushed metal and fixed light colours, the same whatever
the background or the font colour.

### Factory reset

`factory-reset.js`, from the Factory reset box on the General tab
(`/factory-reset`, behind the sign-in). The page asks for the PIN on the
dial (`POST /factory-reset/check`, which also says what the Wi-Fi question
can offer: `{ canChange, ssid }`), then shows what's erased beside the
Wi-Fi question and the buttons (`.bento-row.two`: side by side in
landscape, stacked upright). `POST /factory-reset { pin, wifi }`:

0. **All or nothing.** `whatCantBeErased()` walks the data, modules and
   themes folders: deleting what's in a folder takes permission to change
   it (and to look in the ones under it). Any it can't change: 409,
   naming them, with nothing erased and the Wi-Fi untouched. Otherwise
   202, and `erase()`:
1. Every page is told first: `network-status.broadcastReset()` sends
   `omnicore-reset` down the stream every page of every face carries. The
   page clears its timers, empties itself, drops every style but the
   overlay's, and shows "OmniCore is being reset" (`.omni-net-takeover
   .omni-reset`). It then asks the welcome port for `/omnicore-boot`
   (`reset-note.js`, a random id per start, answered by the gate on every
   port with `Access-Control-Allow-Origin: *`) until the id changes, and
   opens the welcome address. A dashboard's own stream (`face-events.js`)
   only closes, so it doesn't reload a face that's gone.
2. The Wi-Fi, through `network-page.js`: every known network but the
   current one is forgotten; with Forget, the current one too, last
   (`forget(ssid, deps, { evenCurrent: true })`, the one caller allowed
   to). Keep holds on to the current network's saved password.
3. `sweep()`: everything in the three folders goes (the folders stay,
   Docker volumes), each item tried again a few times, the folders checked
   empty and swept again until they are.
4. The kept password is saved again, under a new key, and the reset note
   (`data/reset-note.json`: when, what became of the Wi-Fi, how many
   networks couldn't be forgotten; never a name) is written.
5. One last sweep (keeping those), then `process.exit(RESTART_CODE)`
   (75). `start.OmniCore` runs OmniCore as a child of a small watcher
   (`OMNICORE_RUNNING` tells the two apart), which starts it again on that
   code and passes any other on, so it starts again as new under `npm
   start` as well as in Docker. The screen before Getting Started says
   "OmniCore was reset" from the note, which goes when somebody claims the
   setup. A torn-down page gives each `/omnicore-boot` check 5 seconds,
   so a request that hangs while OmniCore is down can't keep it waiting.

### Appearance profiles (`.ocap`)

Since 2.0.0 there's no Light or Dark mode: how OmniCore's own pages look
is an **appearance profile**, and a profile is one `.ocap` file (OmniCore
Appearance Profile) in `data/profiles/<id>.ocap` (`profiles.js`).

- **What it holds:** everything about the look (`KEYS`): the background
  (a picture, an animation, a video or a colour, never nothing), Picture
  brightness, the glass (Auto, its pins, Blur, tint, Tint strength, Dim),
  the font colour, the font itself and its size, and the Back button's
  corner. Everything else stays in `settings.json`.
- **The file:** an ordinary tar file, so any tar reader opens it:
  `profile.json` (its format and version, its name, when it was made and
  changed, its maker's public key, the settings, and every file in it
  with its size and SHA-256), `signature` (the maker's Ed25519 signature
  of `profile.json`, byte for byte), the picture and its still frame
  (`backdrop-….jpg`), and `font.woff2`. Written and read by `profiles.js`
  itself (`writeTar`, `readIndex`), so reading `profile.json` never reads
  past a 50 MB video, and nothing can be unpacked anywhere else.
- **Signed:** a profile whose signature doesn't match, or whose files
  don't match their fingerprints, or that has a file it doesn't list, or
  no signature, is refused. So nobody can change a profile (a setting or
  the picture) and pass it off as its maker's. A copy of a file is still
  authentic: stopping that needs licences, later, in the Registry. This
  OmniCore signs with its own key (`data/ocap-signing-key.pem`, made when
  first needed); a profile changed here is signed again with it. The
  Profiles pop-up shows "Made on this OmniCore", or the signer's
  fingerprint (`fingerprint`, like `C1A4 610D 37B8 6ED8`).
- **Never trusted as it is:** a profile can come from anyone, so every
  setting is checked as it's read (`cleanValues`): the font's name and
  every colour held to strict shapes (they go into CSS), numbers brought
  into range, a picture checked by its first bytes against its name, and
  a profile with no picture and no colour refused.
- **Read once, then from memory:** `load` checks a profile from end to
  end the first time it's read (and again whenever its file changes),
  and puts its picture and font in the cache
  (`data/cache/ocap/<id>-<digest>/`), where they're sent from
  (`/backdrop/…`, `/ui-font.woff2`). The cache can be deleted whenever.
- **Each browser its own:** the `omnicore_profile` cookie (ten years,
  every port) names the profile a browser uses; `rememberProfile`, on
  every port's app before any route, runs the request as that profile, so
  `readSettings()` gives the profile's look and `writeSettings()` saves
  the look into it (and the rest into `settings.json`). A browser with no
  pick, or a pick that's gone, gets the default (`defaultProfile` in
  `settings.json`, or the oldest). Changing a profile changes it on every
  device using it.
- **The first one:** at boot (`start.OmniCore`, `ensure`), when there's
  no profile that can be used, one is made from the settings as they
  are: an install from before profiles keeps its look ("My look"); a
  fresh one is black with white text ("Default"). The Default background
  of an older install becomes its colour (black, or Beige Cream with
  black text). With no profile at all (only in tests), the pages use
  `settings.json` as before.
- **The Profiles pop-up** (the Appearance tab's saving box, Profiles):
  every profile with Use, Rename, Make default, Export and Delete, and
  Import an .ocap and New profile (a copy of this device's). Routes:
  `GET /profiles`, `POST /profiles/use`, `/new`, `/rename`, `/default`,
  `/delete`, `GET /profiles/:id/export`, and `POST /profiles/import`
  (the file as it is, `application/octet-stream`). The last profile
  can't be deleted.

### The settings home and page fades

Since v2 the settings home (`GET /` on the admin face) is four tabs on one
page, switched by a small script (`settings-home.js`): **General**
(setting up this machine, since 2.0.0's General tab: Location, Network and
Security on the first row, each a box opening its own page, then Saved
keys wide and Factory reset, glowing red (`.tile-danger`), on the second;
on a phone in that order. Location Service and Place search, which were
on it until then, are on the Location page, `/location`. General and
Appearance are
`.pane-centred`: only as tall as their boxes, each row as tall as its
tallest box, in the middle of the screen, lifted by `--lift` to make up
for the notch and island's room above; on a screen too short for that,
`rows()` adds `.home-fill` and they fill it like the other tabs),
**Appearance** (Frosted glass, Background with a Back button: Top left |
Bottom right switch, the tab's saving box, Typography), **Resources** (what
goes on the dashboards: Manage Faces wide on top, Installed Resources under
it, the Marketplace tall on the right; on a phone in that order) and
**About** (OmniCore itself: the version and the address, and the updates,
on the first row; the release notes in what's left. It was System from
2.0.0's PIN step until its General tab, with Network, Security and Factory
reset on it, and `/#system` still arrives on About).

Above them, since 2.0.0's test run, a black notch hangs from the top edge
(the top corners curve outward, drawn by two small quarter circles) with
the page's heading in it, white whatever the font colour. Split the width
in three: the tip of the notch's right ear is on the first line. Near the
top right, with some room above, is the island (`islandHtml`): the wheel
and the signal lamp, set into a board of polished walnut. The wood is a
canvas (`.island-tray`) drawn by `OmniTray` (`TRAY_SCRIPT` in
`ui-theme.js`) from a scanned walnut's colour, normal and roughness maps
(`/omni-ui/wood-*.jpg`, see `core/ui-assets/SOURCES.md`): each pixel lit as
a surface, a rounded edge along the outline, a short cut edge down into
each opening, and a clear coat's reflection. It's the same on every
background, and drawn once for its size (again when that changes), not on
every frame.

- The wheel, whose left end stops curving on the second line. Its drum
  (`.wheel-drum`, a `role="slider"`) is a canvas drawn by `OmniWheel`
  (`WHEEL_SCRIPT` in `ui-theme.js`, like the PIN dial: its own fixed
  colours, the page's font): gunmetal rims with ribs, a satin band with a
  dial's scale and the four names, and a still light, so turning moves
  the ribs and names under the shine. It's one with the strip: the strip's
  `scroll` sets the drum (`wheel.set(position())`, where `position()` is
  the strip's place in tabs), and turning the drum (drag, the wheel over
  it, Left/Right/Home/End on it) moves the strip (`leftAt`) with snapping
  held off (`holding`, and `html.wheel-turning` for a phone's scroll
  snapping); let go, and `show()` glides to the tab it was flicked toward.
  Past either end it stiffens and eases back. A short burst of filtered
  noise clicks at each tab (Web Audio, made on the page, nothing loaded).
  Without the script it's four plain links (`.wheel-links`).
- The signal lamp (`.island-lamp`, `lampHtml` in `ui-theme.js`): a link
  to the Network page, always showing the Wi-Fi. `ISLAND_LAMP_SCRIPT`
  reads `/network/now` once for where it rests (green with three or two
  arcs, amber with one), and the network client changes it while
  something happens (amber and flashing while a network is joined, red
  with no internet) and puts it back after. When OmniCore can't change
  the Wi-Fi here, or the server is on a cable, it's unlit with an
  Ethernet port, and not a link.

On a phone held upright (under 42em) the notch is in the middle of the top
edge and the island at the bottom, above the home bar, and the sign-out
button moves to the top. The corner button signs out here (`/logout`), so
it shows a sign-out icon. Leaving, the notch and the island go up before
the page fades.

- The tabs lie side by side on one strip that scrolls sideways
  (`.home-panes`, `overflow-x: auto`), never up and down. Only sideways
  movement moves it: a trackpad's sideways swipe, a tilt wheel, Shift and
  the wheel (the browser turns that sideways by itself), a finger. The
  ordinary up and down wheel is left alone, for whatever scrolls up and
  down under it, and never changes tab, even when that thing reaches its
  end. (Until the v2 test run the script turned the wheel sideways once a
  box was at its end; a box that ran out mid-scroll threw you into the
  next tab.) Left and Right change tab (`keydown` on the page), unless
  they're busy: in a text box, a list, a slider, a pop-up, or with a
  modifier key (the wheel, a slider, has its own keys). The script marks
  the tab under the middle of the screen on the wheel, the address and
  `localStorage`, and pans the picture (`--pan`, 0 to 1 along the strip,
  three quarters of a screen in all). `--pan` is set on the picture, not
  the page, and registered as not passed down (`@property`): it changes on
  every frame while the strip moves, and on the page it made the browser
  work out every box's styles again each time. Picking a tab on the wheel glides
  there (`scrollTo`), or jumps with reduced motion.
- Snapping, on a wide screen (`settle`): once the strip has been still for
  140ms between two tabs, and no finger is on the screen, it glides on to
  the next tab the way it was pushed, or back to the nearest one if it
  moved less than 48px (`NUDGE`). A tab wider than the screen can rest
  anywhere inside it. Pushing it again in the middle of a glide stops the
  glide and takes over. A phone uses the browser's own scroll snapping
  instead.
- The address follows the tab (`/#appearance`, pointing at the tab's
  heading, which is only shown without the script), and the last tab is
  kept in `localStorage`. The tab is picked before the tabs are drawn, so
  opening or reloading doesn't move.
- Without the script, the four tabs are one long page, and the wheel's
  links go down it.
- The boxes sit on a sideways grid (`grid-auto-flow: column dense`): two
  rows that fit the screen, and
  columns a sixth of the boxes' width (70em at most) that go on to the
  right. So the first six columns are the screen, and a tab with more
  boxes is wider, not taller; each tab is at least a screen wide. A box
  says its width (`c2` to `c6`) and row (`row1`, `row2`, or `r2` for both).
- The two rows share the height fairly (`rows()`, set as
  `grid-template-rows` on the grid). The script measures the height each
  row's boxes want (`measuring`: for a moment every box at its natural
  height). If both fit, the first row gets what it wants and the second
  the rest. If not, a row that wants less than half gets all it wants,
  and the other row the rest; if both want more than half, half each.
  Before the script runs, the stylesheet's own rows apply (the first as
  tall as it needs, never leaving the second less than 10em). Measured
  again on a resize, when something in a box changes size
  (`ResizeObserver`), opens or closes (`MutationObserver`), and once the
  fonts have arrived.
- A box is never taller than its place; one with more in it scrolls
  inside itself (`box-scroll`, set by the script only then, since a box
  that scrolls cuts off what sticks out of it). A box with a search list
  open (`float-open`) is left out of that and never cuts the list off
  (`overflow: visible`): the list is limited by the window's edge only.
- Each tab starts 3em higher than it looks, with that room given back as
  padding, so a glowing box in the first row isn't cut off where the strip
  begins.
- A phone held upright: one column per tab, up and down, and a sideways
  swipe snaps to the next tab. Here the tabs start right under the
  heading (no 3em), so boxes scrolling up go out of sight at the
  heading's lower edge instead of sliding over the heading and the Back
  button. It's a clean edge, not a fade: a fade (a mask) would stop the
  boxes' frosted glass from blurring the picture behind.
- Most of it is on the tabs. Saved keys is on General, with a box for each
  page of its own: Location (since after 2.0.2 three columns on one
  screen round a window onto a globe: Where OmniCore is, the globe, and
  Place search with Change place sliding up under it; see
  `location-page.js`), Network, Security and
  Factory reset. Background and Frosted glass are on Appearance; the updates
  on About: what the last check found, Check now, Update now followed
  through OmniCore restarting, and the release notes, which load after the
  page has opened (`GET /updates/notes`) so Settings never waits on
  GitHub. On About (not on a phone held upright) the notes take the room
  left on the screen and scroll inside it, so the tab doesn't. The old
  addresses open their place: `/place-search` the Location page,
  `/background` Appearance, `/updates` About.
- About's OmniCore box is a link to System info (the About face, 1303). It
  shows the address other devices use: `OMNICORE_ADDRESS` from the compose
  file when it's set (an IP or a name, checked, without the port);
  otherwise the page fills in the address the browser used, unless that's
  localhost, in which case it says to set `OMNICORE_ADDRESS`. Inside
  Docker OmniCore can't find the server's own address.
- Settings save as they change, as before: a choice when it's picked, a
  slider when it's let go, a key when it's typed into its question.

Every page fades out to its base colour and the next fades in
(`page-motion.js`): Settings, the wizard, the welcome face, About, Inports,
and faces (the curtain goes right after the theme's `<body>`). A page
fades in only when arrived at by a link, an address or first opening
(the navigation type is `navigate`), never on a reload or back and forward,
so a refreshing wall display doesn't flash. Leaving fades on a click on an
ordinary link, or `omniGo(address)` from a script, never for a new tab, a
download or a `#` on the same page; if the next page doesn't come within
five seconds the old one comes back. Leaving the settings home slides the
notch up first. A theme hears `omnicore:revealed` when the curtain has
lifted, and can turn Core's fade in off with `"coreFade": false`. A
theme that says `"curtainWaits": true` (unreleased, after 2.0.2) holds the
curtain down (`html.omni-holding`) until it calls `window.omniReady()`,
for `READY_MAX_MS` (3 seconds) at most, and it lifts from there; on every
other page `omniReady()` exists and does nothing.

### Network Management (since 2.0.0)

OmniCore reads and, later, changes the **host's** Wi-Fi, which a container
can't see. It does it the way updates work: it starts a short-lived copy of
itself (`core/network-helper.js`, `runOnHost`) from **its own image**, so
nothing is downloaded, which matters most when there's no internet. The
helper gets the host's network (`NetworkMode: host`), the host's processes
(`PidMode: host`), `NET_ADMIN` and `NET_RAW` (never privileged), and the
host's files **read-only** at `/opt/omnicore-net/host`. It runs one shell
script, prints what it found in `@@` sections, and is removed.

The tools (`wpa_cli`, `nmcli`, `iw`) are in the image in an Alpine of their
own at `/opt/omnicore-net`, unpacked for the target architecture on the
build machine (the Dockerfile's `network-tools` stage) so the final stage
still only copies, and run with `chroot` into it.

`probe()` (`GET /network/probe` on the admin face) reports the system,
who looks after the Wi-Fi (`wpa_supplicant` or `networkmanager` are
supported; `iwd` and `other` aren't yet), each Wi-Fi card's network,
signal, byte counters, the networks it already knows are nearby, and
whether its radio can run a hotspot, alone or alongside a connection.
`?raw=1` adds what the helper printed. Of wpa_supplicant's settings file
the script reads only counts and the control socket's folder: it never
prints a line of it, since that's where the passwords are (a test checks).
Without Docker access it answers `{ available: false, reason: "no-docker" }`;
an OmniCore without the tools (from source, or before 2.0.0), `"no-tools"`.

**Watching.** `core/network-watcher.js` asks github.com (any answer counts;
nothing in 8 seconds doesn't) once a minute, and every 30 seconds while
something's wrong. Only when that fails does it look at the Wi-Fi: a
connected card or a plugged-in cable means **no-internet**, neither means
**disconnected**; an OmniCore that can't look says no-internet. Nothing bad
is said in the first 90 seconds after starting, and a bad state only once
it has lasted 30 (checked every 10 meanwhile); good news at once.
`OMNICORE_NETWORK_WATCH=off` turns it off.

**Showing.** Every face's server, of every kind, has
`/omnicore-network/events` (`networkStatus.attach(app, kind)`; on the admin
face before sign-in, since the takeover is for every screen), and every
page gets the same client (`pageStart()` and `clientBundle()`). The stream
carries only the state and the signal's bars, never a network's name. The
one exception is the admin face's own stream (`attach(app, "admin")`): how a
join is going (`setup` events, with the network's name) and the setup
page's view (`setup-mode`) go only there, for the setup page and the
Network page. A theme's page is on another port and can't open it.

- **no-internet**: the signal lamp, red with "!", in the top-right corner
  of every face, until it's back; then green for four seconds.
- **disconnected**: the takeover on every face, "Wi-Fi disconnected"; no
  lamp.
- **disconnected to online**: the takeover fades, then on dashboard faces
  only (the server sends it to `kind: "dashboard"` streams) the lamp shows
  the Wi-Fi's signal for four seconds.

On the Settings home the island's own lamp changes instead of one popping
into the corner. The lamp lets every touch through.

**Manual Setup** (`core/network-setup.js`). Under the takeover's message,
a list of the networks around (a fresh scan), a password box, and Connect.
It's a page of its own on the admin face (`/omnicore-network/setup`), shown
in a frame: the takeover is on a theme's pages too, whose JavaScript isn't
trusted, and a different port is a different origin, so a theme can't read
what's typed. Its CSP lets only this server's own faces frame it. Every
route answers 409 unless the Wi-Fi is disconnected, which is what stands
in for signing in: then only the server's own screen can reach it. It takes
JSON only.

Joining, safely:
- **wpa_supplicant:** the helper gets the settings file's folder writable
  (and nothing else). It keeps the file as it was beside it
  (`.omnicore-before`), takes out any entry with the same name, appends the
  new one, and sends wpa_supplicant SIGHUP to read it again. The name is
  written in hex. A WPA/WPA2 password is stored as the key `wpa_passphrase`
  works out (PBKDF2-SHA1, 4096 rounds, the name as salt), never as typed;
  only a WPA3-only network gets the password itself. Once the card has
  joined, udhcpc is nudged (SIGUSR2 then SIGUSR1) for a new address.
- **NetworkManager:** a connection of its own (`omnicore-<name in hex>`),
  brought up with `nmcli`, which also gets the address.
- **Then** up to a minute for the internet. Online: kept (the copy is
  removed), and the watcher looks at once. Not: everything put back (the
  copy restored and wpa_supplicant told; or the connection deleted), and the
  page says why ("Check the password", or "has no internet").

Every step reaches the page as a `setup` event on the network stream.
WEP and username-and-password (802.1X) networks are listed but can't be
joined yet; hidden networks can't be typed in yet.

**The Network page** (`core/network-page.js`), from the Network box on the
General tab (on Resources, then System, until 2.0.0's General tab), after sign-in like the rest of Settings: the Wi-Fi now (its
name, signal, band, link speed, address, card, and who looks after it),
**Known networks**, and **Networks around** to join another.
Joining is Manual Setup's `connect()`, so it's just as safe: a network that
doesn't reach the internet within a minute is undone and the old one comes
back. Meanwhile the watcher says nothing bad (`networkSetup.busy()`): the
Wi-Fi drops for a moment while it switches, and that's no outage. The phone
or computer the page is open on may lose the server while it
switches, so the last step is kept (`GET /network/join`) and the page asks
for it when its stream comes back.

**Which network wins** is OmniCore's job, not a setting
(`network-setup.js`, `SET_FLAGS`). Every network that joins automatically has
the same priority (50), so with several around the strongest signal wins;
one with **Join automatically** off is `disabled=1` (NetworkManager:
`autoconnect no`) and never joined automatically. Whenever OmniCore writes
the file, every network that joins automatically is put back at 50. The network
being joined gets 99, only while it's tried; once it works it goes back to
50 without wpa_supplicant being told, so the server stays on it until
wpa_supplicant next reads its settings (telling it would make it let go of
the network for a moment and pick again).

Known networks are read by name and Join automatically only: the ssid and
`disabled` lines of each network in wpa_supplicant's file (never anything
else; a test runs the script against a pretend file, and the scripts are run
under BusyBox too, as on the server), or NetworkManager's Wi-Fi connections
and their `connection.autoconnect` (not its hotspots). Each row has **Edit**
(`POST /network/edit`, `edit()`): Join automatically, and a new password and
security when one is typed. For a network the server isn't on, its entry is
rewritten (`WPA_EDIT`; with NetworkManager `nmcli connection modify`) and
wpa_supplicant told. For the network it's on, Join automatically is written
without telling wpa_supplicant, and a new password is tried like a join
(`connect()`, put back if it doesn't work within a minute; with
NetworkManager the old connections for that name go once it has worked).
**Forget**, at the bottom of
Edit, takes the network out of the file the same way joining takes out an
older entry, and tells wpa_supplicant; with NetworkManager it deletes the
connections for that name. The network the server is on can't be forgotten
(join another first). Nothing here works while the Wi-Fi is disconnected:
the takeover's setup has the card then.

When OmniCore can't change the Wi-Fi (no Docker access, no Wi-Fi tools in
the image, or a Wi-Fi it can't drive), the Network box on the General tab
isn't a button: it's a plain box whose line says why. What's plain at once
(the tools, Docker's socket) or was found out before (`ability()`) decides
how it's drawn; otherwise it's drawn as a button and asks
(`GET /network/ability`), turning into the plain box if the answer is no.
Only a lasting answer is kept (`lasting` from `changeable()`): a helper
that failed once changes nothing. The page, opened anyway, is one box.

**OmniSync first** (`core/network-hotspot.js`, `core/omnisync.js`). When
the Wi-Fi is disconnected and the card can run a network of its own (what the
probe says of its radio), the core assumes OmniSync: it starts a setup
hotspot with a name and password made up for the round, and the setup page
shows a QR code holding them, encrypted, with a "Set up manually" button
under it. The name and password are never on the page in words. OmniSync
joins the hotspot and sends the home Wi-Fi, encrypted for this server and
this round only (X25519, HKDF-SHA256, AES-256-GCM), to
`10.42.0.1:3000/omnicore-network/omnisync`; OmniCore turns the hotspot off
and joins it the way Manual Setup does. The formats, for whoever builds
OmniSync, are in `docs/OmniSync-setup.md`. A card that can't, or a hotspot
that doesn't come up, goes straight to Manual Setup; "Set up manually" turns
the hotspot off first (the card can't run a network and scan at once), and
the list is only answered while the hotspot is off (409 otherwise).

The page asks `GET /omnicore-network/mode` what to show (`starting`,
`omnisync` with the QR code's SVG, `resting`, `joining`, `manual`), and is
told to ask again by a `setup-mode` event. The same rules as Manual Setup:
open only while disconnected, JSON only.

- **wpa_supplicant:** paused (SIGSTOP) so it doesn't fight over the card.
  A radio that can run a network alongside a connection gets a second
  interface (`omni0`, type `__ap`); otherwise the card itself is switched
  to access point. 10.42.0.1/24 on it, `hostapd` (WPA2, channel 6), and
  `dnsmasq --port=0` for addresses only, no DNS, so nothing like Pi-hole on
  the server is in the way. Afterwards all of it is undone, and
  wpa_supplicant unpaused (SIGCONT) and told to look again (SIGHUP).
- **NetworkManager:** `nmcli device wifi hotspot` (a connection named
  `omnicore-hotspot`, also 10.42.0.1), deleted afterwards.

**Rounds.** While the hotspot runs, the server can't get back to its old
network by itself, so a round lasts ten minutes, timed by the helper's own
script (`sleep` then undo), so it still ends if OmniCore stops in the
middle. Then everything is put back and the old network gets a minute
(`resting`); still disconnected, a new round with a new name, password,
session and QR code. Stopping a round (the Wi-Fi back, "Set up manually",
OmniSync's reply) sends the helper SIGTERM, and its trap puts things back.
A hotspot helper is labelled `omnicore.helper=hotspot`, and one left over
from before is removed when OmniCore starts, with the Wi-Fi put back.

**Kept passwords** (`core/network-passwords.js`). The server's own
Wi-Fi settings never hold a password as typed, so OmniCore keeps its own
copy, for Show password and guests: every network joined through it
(Manual Setup, OmniSync, the Network page, the widget's check), saved once
the join has worked (a join that fails saves nothing, and a failure to save
never stops a join), and any password typed in Edit. Each password is sealed on its own with
AES-256-GCM, a fresh 12-byte nonce every time, with the network's name and
security type as additional data, so an entry moved onto another name
won't open. `data/network-passwords.json` holds the list (names, types,
sealed passwords) and `data/network-passwords.key` the 32-byte key, made
the first time one is saved; both mode 600. Only the sealed list is held
in memory: a password is opened when it's needed and let go.

The key sits beside the list because OmniCore has to open a password by
itself to draw a guest's code, with nobody there to type anything. So it
protects against anything that gets the list alone (a copied folder, a
backup without the key, a file shown on screen while fixing something),
not against someone with the whole disk. A lost key leaves the names,
marked "Can't be opened any more", to be added again.

A known network whose password OmniCore has gets **Show password**
(`POST /network/show-password`): it asks for the admin PIN again, on the
PIN dial in a pop-up (`OmniPin.ask`, checked by `admin-auth.verify`), then
shows a window with the password and a QR code holding it (Core's own
drawing, the format below) that any phone camera reads to join. There's
no limit on wrong PINs for now (BACKLOG). Forgetting a network also
forgets its password.

**The Guest Wi-Fi widget** (`core/built-in/omnicore-guest-wifi/`) is the
first widget built into OmniCore (§5e), because it needs a kept password
and those never leave Core. Its settings pick the network (the known
networks whose password OmniCore has, listed as they are when the form
opens, or "The network the server is on", the default) and whether to show
the password as text under the code (off). Under the list, **Add a network
around you** (a `wifi-add` setting, which only a built-in widget may have)
opens a window: the networks around, a password, then a **check**
(`POST /network/check`, `connect()` with `check: true`). The server joins
the network with the TRY priority, and as soon as the card has joined (no
internet needed: a guest network may keep the server off it) it's kept
with Join automatically off, wpa_supplicant is told so it goes back to the
networks it joins automatically (NetworkManager: back to the connection the
card was on), the DHCP client is nudged once it's on one of them, and the
page hears "checked". The watcher holds its tongue meanwhile, as during a
join. A wrong password puts everything back and keeps nothing. Once
checked, the network is added to the list and picked; Save keeps it. It returns a `qr` block holding `WIFI:T:WPA;S:<name>;P:<password>;;`
(`T:nopass` for an open network; WPA3 says WPA too), with `\`, `;`, `,`,
`:` and `"` escaped, and the network's name as its `fallback`, so a theme
that can't draw the code never prints the password. More room adds the
name, then a line saying what to do. With no saved password, or no
Wi-Fi, it says so in words. The server's own network is looked up through
the probe and remembered for five minutes, and told at once when OmniCore
joins one.

The lamp in the corner pops in (a little larger, settling to its size)
and fades out; with reduced motion it only fades.

### Image proxying

A theme requests `/api/<instanceId>/image/<n>`. OmniCore fetches the real
URL and relays it, so a **display only ever talks to your own server** --
not to Bing or any other CDN.

**OmniCore never accepts a URL in the path.** The caller asks by instance
and block index, and OmniCore looks up what that module actually returned.
Accepting a URL would make it an open relay anything on your network could
point anywhere. Responses are checked to actually be images, cached, and
size-capped.

### Content tagging

Every `/api/<instanceId>` response carries an **`ETag`** standing for the
content it contains, so a theme can tell a genuinely new reading apart
from the same one arriving again. A face polls every few seconds forever;
most of those answers are identical to the one before.

The tag is built from `title` and `content` and **deliberately excludes
`updated`**, which is a fresh timestamp on every call by design -- include
it and every tag is unique, which is exactly useless for the modules that
poll fastest.

It's also built from the blocks **before image proxying**, which is a
real distinction rather than an implementation detail. Proxying rewrites
an image URL to a stable path (`/api/<instance>/image/0`) that is
identical whether or not the picture behind it changed -- so tagging the
proxied form would report "nothing changed" every time Bing published a
new wallpaper. The original URLs are the thing that actually moves.

**A short answer is only ever sent when asked for.** OmniCore returns
`304 Not Modified` if, and only if, the request carried a matching
`If-None-Match`. A theme that has never heard of any of this sends no
such header and receives the full body with a `200` exactly as it always
did -- the `ETag` is an extra header it's free to ignore.

That opt-in is load-bearing, not politeness. A theme written before this
existed reasonably treats any non-OK response as a dead tile, so an
uninvited `304` would blank a tile whose data was perfectly fine. Every
theme in the wild is such a theme.

### Live updates

A face resolves **everything per request** -- its theme, its name, its
instances and their settings. Nothing is decided at startup. That is what
lets any of it be edited while OmniCore keeps running.

Saving a change persists it, updates the running face, and pushes
`face-changed` over SSE so every display showing it reloads itself. No
restart, and nobody has to be standing in front of the screen.

The same goes for a module update. Installing one -- by hand from the
Marketplace, by the six-hourly check, or by "Check now" on Installed
Resources -- swaps the module's folder on disk, tells Node to forget the
copy it had loaded (`module-loader.forgetModule`), and restarts any of its
background instances onto the new code (`background.restartModule`, old
`stop` before new `start`). Tiles need nothing more: they load the module
on every request. Themes are static files, read from disk each time.

**How current is everything?** Installed Resources shows, per module and
theme: its version -- the date of the commit installed, since modules and
themes have no version numbers and the registry pinning a newer commit is
the update -- when it was last updated here, and whether the last check
found it up to date, waiting (usually on a newer OmniCore), or nothing to
compare against because it wasn't installed from the Marketplace. The
commit date comes from GitHub's API at install time, best effort; one that
couldn't be fetched is filled in on a later check. The last check's
result, including what it skipped and why, is kept in
`data/update-checks.json` next to OmniCore's own.

---

## 9. Security posture

Worth being explicit, because several decisions only make sense in this
light.

| Surface                     | Trust                                                                                                                                                                                                                                                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Themes**                  | Untrusted. Static files, no server side, no write endpoints. Structurally sandboxed.                                                                                                                                                                                                                                |
| **Modules**                 | Reviewed before listing (§5b), then trusted like any dependency you'd install -- full Node access, narrowed only by what `omni` actually hands over (§5a).                                                                                                                                                          |
| **Admin face (3xxx)**       | Behind login. Where essentially everything is written; a POST must be JSON (or, on the two background upload routes only, `application/octet-stream`), so a page on another port (a theme's script) can't send one. Open reads: `GET /version` (version, a per-start id, Docker's health verdict), so the About tab can follow an update through the restart that signs everyone out; the UI font; and the background picture, which the sign-in page shows. |
| **Control face (4000)**     | Unauthenticated. Face creation and city lookup live here. Worth revisiting.                                                                                                                                                                                                                                         |
| **Dashboard faces (4001+)** | Unauthenticated. Serves data, `GET /time`, and static files, plus one write: `POST /select-theme`, used by the no-theme fallback screen.                                                                                                                                                                            |
| **Inports (2001+)**         | Unauthenticated. One write: `POST /<instance-id>/input`, reaching a module's `onInput`. Not yet solved -- see §5c; planned to be covered by the same future auth work as the control face. Because an Inport belongs to a face rather than an instance, that auth will cover every module behind it at once.        |

Passwords are salted scrypt hashes compared in constant time. Sessions are
random tokens in an `HttpOnly`, `SameSite=Strict` cookie, held in memory so
a restart signs everyone out.

**Everything is plain HTTP.** Run it behind a VPN or reverse proxy, never on
an untrusted network.

---

## 10. Running it

Requires Node 24 (Node 20 and 22 still work).

```bash
npm install
node start.OmniCore
```

1. **Port 4000** -- the setup wizard. Name and title, theme, module picker,
   per-module settings, theme settings, review, finish. Nothing is written
   until Finish, so Cancel leaves nothing behind.
2. **Port 3000** -- sign in with the admin PIN, then edit anything directly.

The wizard is for **setting a face up**; the admin face is for **changing
one thing afterwards**. A wizard is the wrong shape for editing.

### Releasing (since 2.0.2)

**A release is a push to `main` that changes `version` in `package.json`**
(with its `## vX.Y.Z` entry in `CHANGELOG.md`), **approved by a person**.
Nobody types `git tag`. "Release OmniCore" (`.github/workflows/Release
OmniCore.yml`) runs on every push to `main`, and stops at its first step
when the version already has a tag, so ordinary commits release nothing.
For a version with no tag it:

1. runs the whole test suite;
2. builds the candidate image (this machine's kind only, kept on the
   runner, with its real version inside);
3. **proves the upgrade**, once for each way people make it: from the
   newest release of the major before (a major upgrade, 1.20.1 to 2.0.2)
   and from the newest earlier release of this one (an update, 2.0.1 to
   2.0.2). `scripts/release/upgrade-test.sh` starts the old released
   image from a private registry on the runner, with a real compose file,
   gives it a face with a widget, and has the old version's own updater
   install the candidate. It passes when the helper ends without putting
   the old version back, the candidate is healthy, `/health`, `/version`
   and `/events` answer, the face came across, the compose file is on the
   new major (major upgrades), and `docker compose up -d` again stays on
   the candidate;
4. **waits for approval**: the publishing job is in GitHub's `release`
   environment, which has a Required reviewer, so GitHub holds it until
   that person presses Approve ("Review deployments", in the Actions tab
   or GitHub's phone app). A version changed by accident is never
   published without that click. GitHub would make a missing environment
   itself, with no approval, so the first step checks that it exists and
   requires a reviewer, and stops otherwise. (Set up once: repo Settings,
   Environments, New environment `release`, Required reviewers, with
   "Prevent self-review" off so the maintainer can approve their own
   release, and Deployment branches limited to `main`);
5. publishes the images (`:2.0.2`, `:2.0`, `:2`, `:latest`, both kinds of
   machine);
6. **creates the tag `v2.0.2`, last**, on the commit that was tested;
7. makes the GitHub release page from the CHANGELOG entry (not needed by
   OmniCore, which reads its notes from `CHANGELOG.md` at the tag).

**Why the tag is last.** Installs learn about versions from this repo's
tags (`fetchReleaseTags`), not from the images, and an install's updater
can't be changed once it's out. When a pushed tag started the publishing,
a release that then failed was announced anyway, and Upgrade downloaded
whatever the major's tag still was: 2.0.0 went out like that, and every
1.x install that pressed Upgrade was rolled back (fixed in 2.0.1; 2.0.1's
own miss, pages left open, in 2.0.2). Now a run that fails anywhere
publishes nothing and announces nothing. The fix is another push; the
version still has no tag, so it tries again.

Run by hand (Actions, Run workflow), it's a dry run: everything but
publishing and tagging, to try a release first or to check the upgrade to
one already out. Ticking Publish releases a version with no tag by hand,
still with the approval.
`Publish Container Image.yml` makes development images only (`:dev`, by
hand). Main only: a fix for an older major would need its own way out,
since this moves `:latest`.

The upgrade test runs anywhere with Docker:
`scripts/release/upgrade-test.sh 1.20.1 omnicore-candidate:2.0.2 2.0.2`,
after building the candidate with
`docker buildx build --platform linux/amd64 --build-arg OMNICORE_VERSION=v2.0.2 -t omnicore-candidate:2.0.2 --load .`.
Run against the published 2.0.0, it fails with the same helper log a real
server gave.

### Updating OmniCore itself

Two ways in, one way through. Every six hours `core-update-scheduler.js`
checks GitHub's release tags for a newer version of the same major and
installs it. Settings' About tab (admin face, `/#about`) offers **Update
now** for the same install, started on purpose; the button appears only
once a check has found something, and asks first. Both call
`coreUpdater.applyUpdate()`, which lets one update run at a time: a second
request -- the other path, a double-click, another tab -- is told one is
already under way.

The swap needs the Docker socket. Without it (or on a development build)
the button is shown but can't be pressed, with the reason and the manual
command under it.

What happens:

1. Pull the image the container was started from (`:1`). Same image ID as
   the one running means nothing to do -- including a release that's been
   tagged but whose image hasn't been published yet, which the page says.
2. Make the helper image (`docker:cli`) ready -- the copy already on the
   machine will do if Docker Hub refuses the download.
3. Create `<name>-incoming` from the new image as a copy of the old
   container: the whole host side (volumes, ports, restart policy, extra
   hosts, limits...), every network, and whatever someone set by hand --
   environment variables, labels, command, user -- told apart from what
   the old image set by comparing with it. Never `OMNICORE_VERSION`,
   which belongs to the image. **Compose's own labels** come along too;
   without them `docker compose up -d` can't see the container as its own
   and fails with "container name already in use".
4. A helper container stops the old one, renames, starts the new one, and
   watches Docker's health verdict. Healthy: the old container is
   removed. Anything else -- a failed step, unhealthy, not healthy within
   150 seconds -- puts the old one back as far as the swap had got, copies
   the new one's last log lines into the helper's log, and removes the new
   one. Either way exactly one OmniCore container is left -- two carrying
   Compose's labels confuse Compose. The helper container and its log are
   kept until the next update.

The page follows along: `/updates/progress` while this OmniCore is still
answering, then the open `GET /version` until a different start of
OmniCore (`bootId`) answers -- the new version once Docker calls it
healthy, or the old one back after a rollback. The page asking is the
OLD version's, and the new one answers it, so `/version` has to stay
open and keep its shape (`version`, `bootId`, `health`) for good: 1.x's
page is what follows an upgrade to 2, through Getting Started's gate.

### A new major version (since 1.20.0)

A major version (2.0.0 on 1.x) is never installed by the scheduler. The
same check (`checkForUpdate`) also finds the newest release of the **next**
major (`nextMajor`, kept in `update-checks.json`), and Settings offers it:
in 1.20, a box at the top of the Settings home and "OmniCore 2 is here!" on
the version pill; from 2.0, a row at the top of the About tab's Updates box
("OmniCore 3 is here!", not a box of its own, since the tab's six columns
are full). It opens a pop-up with
that version's document,
`docs/upgrades/<version>.md` fetched from GitHub **at its release tag**
(`upgrade-notes.js`, which draws its Markdown itself and escapes
everything first; a version without one shows its CHANGELOG entry),
followed by OmniCore's own closing part: the backup, and what happens to
`docker-compose.yml`. **Upgrade** can be pressed only once the document has
loaded, this OmniCore can install updates (the Docker socket, not a
development build), and the document has been scrolled to its end. Until
then it's `aria-disabled` rather than `disabled`, so its title (the reason)
shows on hover; on a phone the reason is also written under it.

Upgrading (`POST /updates/major/apply`, then `coreUpdater.applyMajorUpgrade`)
is Update now with three additions, through the same one-at-a-time lock and
the same progress the Updates page follows:

1. **The data is copied first**, to `data/backups/before-<version>`
   (`backupData`), in the data volume itself.
2. **The other image**: the same name with the new major as its tag
   (`majorImageRef`: `:1` becomes `:2`). The new container is made from it,
   so later updates follow the new major.
3. **The helper gets more**: OmniCore's own volumes (`VolumesFrom`, so the
   data and the backup, at the same paths, and the Docker socket) and the
   folder of each `docker-compose.yml`, found from Compose's label
   `com.docker.compose.project.config_files`. If the new version isn't
   healthy, `restore_data` puts the copy back before the old version
   starts. Once it is healthy, `edit_compose` (`composeEditScript`) changes
   the one line naming the old image to the new one, after copying the file
   to `docker-compose.yml.before-<version>`, rewriting it in place so it
   keeps its owner. A line that doesn't say the image plainly is left
   alone. Before offering the upgrade, `checkComposeFile` runs the same
   check in a short-lived helper, and the pop-up says whether the file will
   be changed or which line a person needs to change.

When the new version starts, `core/upgrades.js` brings the data up to date
before anything reads it: `data/data-version.json` says which version last
did, and every step (`STEPS`) for a version after that and no later than
the running one runs in order, the file moving on after each. Data with no
version file counts as 1.0.0 if OmniCore's own files are there, and as the
running version if the folder is new. Data from a newer **major** version
is refused (`DataFromNewerVersion`) and OmniCore doesn't start, so forcing
an old image onto new data can't damage it. A failed step stops OmniCore
too; during an upgrade that makes the helper put the old version back,
with its data.

---

## 11. Tessera, as a worked example

Tessera (id `mindoms8`, in the Omnia-Essentials repo) is the theme
OmniCore is built alongside, so it is worth knowing how it satisfies each
part of the theme agreement. Live tiles in four sizes sit on a grid of
square cells, as many rows as its Rows setting, filled column by column:
each tile takes the first place it fits, leaving no hole behind it, and the
grid runs across the screen as a belt. Medium and Wide get more of a
module's pieces than they show at once, so their content rolls from page to
page.

**Its `editor.json`** gives its four sizes, each with its share of a
module's pieces and its shape in cells, hiding, rearranging, and
everything the Advanced Editor can ask of a page (`play`, `pause`, `show`,
`try`). Its `layout.js` takes each size's shape from that file, so nothing
about a size is written twice, and its page pages through whatever
arrives, a few pieces at a time:

| Size   | Shape | Share of pieces | Items per page |
| ------ | ----- | --------------- | -------------- |
| Small  | 1 x 1 | 10%             | 1              |
| Medium | 2 x 2 | 50%             | 3              |
| Wide   | 4 x 2 | 75%             | 5              |
| Large  | 4 x 4 | 100%            | 10             |

In the Advanced Editor it draws the same grid from `omniEdit`'s `draw`,
placeholders and all, answers `try` with the same packing (an order that
would leave a tile with no place is refused), plays and pauses its belt,
and scrolls a tile into view for `show`.

**Its own settings** (`settings.json`, in grouped boxes on the theme page):
the tile colour, how many rows the belt has, the background (none, a
colour, a gradient with a direction, or a wallpaper from a widget or a
picture of your own, with its brightness), and motion: _Auto Scroll
Speed_, _Gentle motion_ and _Simplify animation_ (which swaps the 3D motion
for a flat sliding card).

### The animations

Three, chosen by _why_ a tile is changing, not by what it contains:

| Motion           | When                                   | What it is                                                |
| ---------------- | -------------------------------------- | --------------------------------------------------------- |
| **Depth Swivel** | New data arrived                       | Recess, 180° turn, return -- three non-overlapping phases |
| **Prism Roll**   | Paging through content that didn't fit | One 90° turn, next face already perpendicular             |
| **Sliding card** | Whenever _Simplify animation_ is on    | Flat, from left or right at random                        |

A tile is a **box with real depth**, not a flat card. Depth equals the
tile's height, so every face around the rotation axis is the same shape as
the front -- that is what makes it read as a solid block tumbling rather
than paper flipping, and why a blank side face is glimpsed mid-swivel.

Three things about this were learned the hard way and are easy to undo by
accident:

- **Durations live only in CSS**, derived from a single `--speed`
  multiplier. The script never counts to a duration of its own; it waits
  for `animationend`/`transitionend`, with a fallback that reads the
  duration the browser actually resolved. An earlier version kept the
  number in both CSS and JS, they drifted, and animations were being cut
  off halfway.
- **Never set an inline `transform` on an animating element.** Inline
  styles outrank CSS animations, so the keyframes silently do nothing.
- **Simplify mode removes the whole 3D setup together** -- perspective,
  `preserve-3d`, and the faces' own transforms. Neutralising only part of
  it pushed the front face toward the viewer and made every tile render
  oversized.

---

## 12. State of things

### Working

Faces, themes, modules, instances. The full settings system, including
`priority` fields. Location service. Image proxying. Live push updates.
Admin login. The setup wizard.

The **marketplace**: browse, one-click install from a reviewed registry,
and the module API split (`omni`) that made modules independent of
OmniCore's own layout. OmniCore ships bare -- nothing bundled -- and the
eight modules and one theme it launched with now live in their own
repo, installed like anything else would be.

**Background modules** (v1.16.0): a module can keep running between
requests, started and stopped with its instance, sharing one connection
per server with its other instances and raising notifications. See §5d.
`ntfy` (formerly `ntfy-bridge`) is the first: it listens to its topics
over one shared stream per server, notifies only on messages that arrive
while it's running, and keeps a tile of three facts: how many came in the
window, when the latest came, and its priority.

**v2** (2.0.0, December 2026; 2.0.1 made upgrading from 1.x work): the settings home in four
tabs under a notch, with Updates, Place search and Background and glass on
the tabs rather than pages of their own; a picture, an animation or a
video behind OmniCore's pages under frosted glass; page fades, with a
signal for a theme's entrance; place search from seven services; Info
order lists dragged into place; Network Management (the takeover, the
signal lamp, Manual Setup, OmniSync's hotspot, the Network page, saved
passwords and the Guest Wi-Fi widget). See "The settings home and page
fades", "Background and glass", "Location" and "Network Management" in §8,
§5e, and the CHANGELOG.

**Widget types** (v1.18.0): a module can offer more than one shape for
its data, picked per instance from a row of buttons at the top of its
settings. Themes never learn which shape a tile shows; each shape copes
with whatever count it's given. See "Widget types" in §7. World
Clock (in Omnia-Essentials) is the first module to use them.

All of those modules honour the count (since 2.1.0). Those with distinct
fields (`weather`, `disk-space`, `system-stats`) let the user order them
with a `priority` setting; `docker-status` makes each container a piece,
and `calendar` sends its whole date range as one, since there is nothing
meaningful to reorder. `prayer-times`, `bing-wallpaper`, `ntfy` and
`world-clock` put their own pieces in their own order.

### Not built yet

- **Auto start/shutdown.**
- **OmniView** -- the display client.

### Known gaps

- The calendar module skips repeating events (RRULE). Expanding them
  correctly is genuinely hard, and a subtly wrong recurring event on a wall
  display is worse than an absent one.
- Forgot PIN? needs the recovery questions. Without them, delete
  `data/admin.json` on the host to start over.
- `data/faces.json` has changed format several times with no migration
  path. Expect to delete it after an upgrade during development.

---

## 13. Lessons worth not relearning

Things that cost real debugging time in this project:

- **Never duplicate a duration between CSS and JS.** A guessed timeout that
  drifted from the stylesheet cut animations off midway. Listen for
  `animationend` / `transitionend` instead.
- **Inline styles beat CSS animations.** Setting `element.style.transform`
  silently defeats a `@keyframes` animation on the same property.
- **Half-applying a 3D setup is worse than not touching it.** Neutralising
  a container's transform while leaving `perspective` and child
  `translateZ` in place magnified everything.
- **A container Compose didn't create is invisible to Compose.** Compose
  finds its containers by their `com.docker.compose.*` labels, not by
  name. The self-updater made replacements without them, so the next
  `docker compose up -d` tried to create a second `omnicore` and failed on
  the name. And the reverse: two containers carrying the labels (a
  leftover `-incoming`) and Compose picks one and deletes the other.
- **npm can fail and still say it succeeded.** A dropped connection during
  `npm install` can end with "Exit handler never called" and exit code 0,
  leaving `node_modules` half empty. The image build loads every
  dependency right after installing, so that fails the build instead of
  publishing an image that can't start.
- **`scrollHeight` only measures overflow past the _bottom_ edge.**
  Centred flex content overflows both ends, so overflow detection
  under-measured by roughly half.
- **Syntax-checking the server file is not enough.** The JavaScript written
  _into_ a page is a separate program; extract and check it too.
- **Two ways to do one thing is one too many.** A "hide this tile"
- **A safe-looking path can still hide an unsafe target.** A downloaded
  archive's extraction filter checked that every entry's own path stayed
  inside the destination -- and missed that a symlink's own path can be
  entirely safe while what it _points to_ is anywhere on the machine.
  Found by deliberately attacking the installer before anyone else could;
  fixed by rejecting anything that isn't a plain file or directory.
- **`fs.rename()` assumes one filesystem.** Moving a download from the
  OS temp directory into place worked everywhere it was tested, then
  failed with `EXDEV` the first time source and destination happened to
  be different mounts -- true on Codespaces, not true in the sandbox this
  was built in. A same-filesystem move is not guaranteed; fall back to
  copy-then-delete when the OS says no.
  checkbox alongside a "Hidden" size was redundant and confusing.
