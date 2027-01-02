# Changelog

## Unreleased

Work since 2.0.2, not released yet

### Added

- **A slider setting for modules and themes.** A setting declared as `"type": "slider"` is a slider with words under it (its `labels`, spread evenly from the left end to the right end) and no numbers anywhere the user can see. The module or theme gets a whole number from 0 to 100 and decides what it means: how fast, how much, how long. It looks like the sliders on the Appearance tab, in a widget's settings, a face's theme settings and the setup wizards alike, and a screen reader says the word nearest the knob. Anything stored outside 0 to 100 is held to it, and anything that isn't a number counts as not set, so the default applies (the middle, when there's none). Documented in `docs/Building modules.md` and `docs/Building theme.md`.
- **A brightness setting for modules and themes.** A setting declared as `"type": "brightness"` is the same control as Picture brightness on the Appearance tab: its name with the reading beside it (Original, or how much darker or brighter) and the slider under them, from 50% darker to 50% brighter. The module or theme gets a whole number from -50 to 50 (Original is 0) and can hand it to the browser's brightness filter the way OmniCore does for its own backdrop. The reading follows the knob, and a screen reader says the same words. Anything stored outside the range is held to it.
- **A theme can have the curtain wait for it.** A theme that says `"curtainWaits": true` in its theme.json keeps OmniCore's curtain down until it calls `window.omniReady()`, so a face opens on its wallpaper and its first data instead of having them pop in after. It never waits more than 3 seconds. Themes that don't ask are unchanged. Documented in `docs/Building theme.md`.
- **A face's theme page, laid out for a wide screen.** A live copy of the face on the left, with the theme's name and Change theme under it; the theme's settings on the right, in boxes, in columns, so a landscape screen is used rather than one long column. The copy is the face itself, so after Save it shows what was saved; it isn't counted as a screen and gets no notifications. A theme is told it's the copy (`data-omnicore-preview` on its page), so it can draw just its look without the data. The settings are compact: help behind an ⓘ, switches at the end of their line, a few short choices as a row of buttons. On a narrow screen it's one column, the face first.
- **The theme page shows changes live, and keeps its place.** The copy of the face shows each change as it's made, before Save, for a theme that listens (`omnicore:preview-settings`, documented in `docs/Building theme.md`); the face's real screens change only on Save. The page scrolls as any page does: in landscape the copy and the theme's name float in place as the settings go by, in portrait the copy floats at the top, and Save floats at the bottom, as the Back button does.
- **One colour wheel for every colour.** Every colour box in OmniCore opens the colour wheel from Appearance's Background, in a pop-up, instead of the browser's own picker: the same on every device, with Brightness, the colour's code, and quick picks when the setting has some (`"swatches"` on a colour setting). A preview follows it as it's dragged; Cancel puts back what was there.
- **A new Save button, everywhere.** Every Save in OmniCore now shows what's happening on the button itself: it spins while saving, turns green with a tick when saved, and shakes red with what went wrong when it fails, keeping everything typed. A page that exists to be saved (a face's theme, its name, a widget) then goes back to the page before. A screen reader hears each step. The status lines under Save buttons are gone.
- **Settings files can group settings and colour choices.** `"group"` puts a setting in a box of that name on the face's theme page, and `"swatches"` draws a list's choices as colour chips. Documented in `docs/Building theme.md`.
- **Drop-downs in glass.** With a mouse, in Chrome and Edge 135 and newer, a drop-down's list is a pane of the same frosted glass as the pop-ups, with rounded rows, a tick by the one picked, and a chevron that turns over while it's open. On a touch screen the phone's own picker stays, as it's easier to use there; Firefox keeps its plain list.
- **Settings grow in and out.** A setting that appears because of another (picking Custom shows its colour, say) grows into place instead of jumping, and shrinks away when it goes; a whole box on a theme page fades. Nothing moves while a page opens, or with reduced motion turned on. On every settings page, the widget pages and the wizard alike. A setting that depends on one that's hidden is hidden too, so they can chain (a wallpaper's own picture, under Wallpaper from, under Background).
- **A direction setting for modules and themes.** A setting declared as `"type": "direction"` is a round dial filled with the gradient, with a knob on its edge where the gradient runs to, and the direction in words beside its name ("Top left to bottom right"). It snaps to the eight compass directions, says the degrees in between, and the arrow keys step it 45°. The module or theme gets whole degrees from 0 to 359, the way CSS counts them, ready for `linear-gradient()`. Given its two colour settings (`"colours"`), the dial shows the real gradient. Documented in `docs/Building modules.md` and `docs/Building theme.md`.
- **A new Location page, round a globe.** Everything on one screen, with nothing to scroll: where OmniCore is on the left, Place search on the right, and in the middle a window onto a glass globe, turned to the place, its country lit yellow and the place itself pinged. The globe sways gently; its window lets a little of the background picture through. Change place slides up under Place search (folding it into one line): search, pick a match and the globe turns to it, then Use this place saves it (Cancel or Escape puts it all back). Enter coordinates squeezes the globe's window and slides in under it; the place is named for you, by Nominatim with only the two numbers, or as "Somewhere in" its country, and can be renamed from its card. Try a city search opens the same box to try the services, saving nothing. The map is Natural Earth's, kept in OmniCore, so drawing the globe fetches nothing from anywhere else. Nothing on it reloads the page: Look again really asks again, and the globe turns to the answer (or says "Same place"); Automatically and the switch change the box in place.
- **A picture setting for themes.** A theme's setting declared as `"type": "picture"` takes a picture of your own (JPEG, PNG or WebP, up to 20 MB), chosen on the face's theme page and shown in the preview at once. OmniCore keeps it and gives the theme its address; it's deleted once nothing uses it (cleared, swapped, or its face deleted). A wallpaper-style setting can offer it as **Your own picture** after the widgets, with no None (`"picture"` on an `instance` setting): with nothing picked it shows the first widget that can give a picture, or your own when none can. Documented in `docs/Building theme.md`.
- **The Advanced Editor.** Clicking the copy of a face on its theme page (it dims and says Advanced Editor, like Settings' Background box) opens the face itself, drawn by its own theme, in a window in the middle of the screen, with floating panes around it: Back, Undo and Save on top; the face's widgets in their order on the left, to drag or move with the arrows when the theme lets widgets be rearranged; the picked widget on the right, its Size (the theme's sizes as buttons, each with a little picture of its shape, or a slider from Least to All), Hidden and anything else the theme offers on each widget; the hidden ones along the bottom. Pick a widget in the list or on the face. Every change shows on the face at once, with each widget's pieces as placeholders, so OmniCore asks no module for anything. A theme that says so can refuse a place or a size it can't take (that row says Can't go here, and that size is greyed out), and play, pause and step through its motion with the buttons under the face. It works in a Codespace too, where every port has an address of its own; so does the live preview on a face's theme page. Full screen makes the window the whole screen; Ctrl+Z undoes. Nothing changes until Save. Each theme keeps its own order, and its page gets the widgets in that order. A widget's own page now says what it is in the theme and opens the Advanced Editor, rather than holding its size itself. A theme without an editor.json has nothing to edit, so its copy isn't a link. How a theme draws itself in it (`?omnicore-edit`, `window.omniEdit`, `data-omni-widget`) is in `docs/Building theme.md`.
- **Create Dashboard arranges the face, on the face itself.** For a theme that can be edited, a new Arrange step comes after the theme's settings and before Review: the Advanced Editor, with the face being made drawn by its theme in the middle. Size, hide and put the widgets in order there; it's kept with everything else, and nothing is saved until Finish, as before. A widget's own step no longer has an "In <theme>" part with its size. Getting Started's first dashboard starts every widget at the theme's default size; change it afterwards in the Advanced Editor. The face shown is a draft, held only in memory on the port the face will get, so its address is already right when Finish takes you there: no module runs for it, nothing about it is written, and it goes at Finish, at Cancel, when the tab is closed, or after 20 minutes left alone. How a theme draws a draft is in `docs/Building theme.md`.
- **Create Dashboard's review says everything that's about to be made.** Three boxes: this face, with whether it gets an Inport (and for which widgets); the theme's settings, in the theme's own groups, only the ones that apply to the answers given, said in words (a colour as its swatch and name, a direction as "Top left to bottom right", a slider as its nearest word, a picture as Your own picture); and the widgets, in the order they'll be in, each with its size or Hidden. A theme that lays its widgets out itself shows no sizes; one with no settings gets no box for them.
- **Clocks tick on every theme page, and each one can have a face and 12 or 24 hours.** OmniCore's clock engine (`window.omniClock`) is on every theme page: a theme asks it what a `time` block reads right now (hours, minutes, seconds and the date, or a timer's position) and when to redraw, and it keeps the clock going between polls, daylight saving included, with nothing new coming over the network every second. A theme lists the ways it draws time in its `editor.json` (`clockFaces`), and in the Advanced Editor a widget that shows time gets a **Clock face** from those, and a widget with a clock gets **24-hour or 12-hour**. Modules never format a time; the engine turns it into the widget's hours, and so does the plain-text version a theme with no clock faces shows. Documented in `docs/Building theme.md`.
- **A module can ask where OmniCore is.** `omni.location()` gives the same place a location setting gets on "Use OmniCore's location", without a setting of its own, or nothing when OmniCore has no location. A module's `label` function can ask it too, and `omni.time()`, from a second argument.

### Changed

- **A time piece says which kind of time it is, and there are two kinds.** A module's time pieces say `"kind": "clock"` or `"kind": "timer"` in its Info order, so OmniCore knows before the module runs which widgets show a clock; one without a kind counts as a mistake, and its widget says it needs updating. `timer` (how much time, counting up or down, with an optional length) replaces the three kinds that were only ever reserved, `countdown`, `stopwatch` and `position`, which no module sent.
- **A module says what its pieces are, and a widget's size is a share of them.** This breaks every module and theme written for 2.0. Every module now declares its pieces in its Info order: a `priority` setting whose options each have a `name` and a block `type` (`text`, `pair`, `image`, `event` and the rest), a list such as events or containers being one piece with an `upTo` (a number, or one of the module's own number settings). A module without one isn't supported by OmniCore 2.1: its widgets say "Needs updating for OmniCore 2.1", without it being called, and the log says so once. A widget's size, to OmniCore, is a percentage of its module's pieces, and OmniCore turns it into a count the same way for every module (the percentage of all the pieces, rounded up, never less than 1). The module is called with that count (`async function (config, count, omni)`) and `omni.pieces`, the names of the pieces it covers in the user's order, and sends those. The 1 to 100 richness is gone, and so are `omni.share()` and `omni.visible()`; `omni.version` is now 2. An Info order with a single piece isn't drawn, as there's nothing to put in order. The built-in Guest Wi-Fi widget's pieces are the code, the network's name and how to join, in the order you pick. Documented in `docs/Building modules.md`, `docs/Building theme.md` and `docs/Architecture.md`.
- **Only modules and themes made for OmniCore 2.1.0 or later install.** Since modules now say what their pieces are and themes say what can be changed in `editor.json`, anything whose Registry entry says an older `minOmniCore` is refused rather than installed to break. The Marketplace marks it **Made for OmniCore** and its version, in red, and its page says only its author can fix that (not "Needs OmniCore", since a newer OmniCore wouldn't help). An entry without `minOmniCore` still installs. Every module and theme in the built-in Registry has been rebuilt for 2.1.0 and says so; Windows 8 is replaced there by Tessera.
- **A theme says what can be changed about each widget in `editor.json`.** It replaces `instance-settings.json`, which isn't read any more, so every theme with sizes needs one. It gives the theme's sizes, each with the share of a module's pieces it shows (`percent`) and, if it likes, its shape for the size's button; or no sizes, and every widget gets a Size slider of its own, saved as a percentage. It also gives the default size, whether a widget can be hidden or the widgets rearranged, any settings the theme offers on every widget, and what its page answers in the Advanced Editor (`answers`: play, pause, show, try). OmniCore draws the controls for it: the Advanced Editor, in Settings and in Create Dashboard's Arrange step. A wrong file counts as none, with a line in the log saying what's wrong. Hiding is its own setting now, not a size: a widget that was hidden before shows again, at the default size, until it's hidden again. OmniCore works out each widget's share itself, from its size, so an editable theme just asks `/api/<widget>` (a hidden widget gets everything); a theme with no `editor.json` can ask for a share with `?percent=`. Documented in `docs/Building theme.md` and `docs/Architecture.md`.

- **The Advanced Editor marks the picked widget itself, on top of the face.** Like a pen on a finished page: OmniCore draws an outline round the picked widget, and a fainter one round the widget under the mouse, over everything the theme drew, and the outlines follow the widgets as the face moves. A theme only says which element is which widget (`data-omni-widget`, as before); it's no longer told which one is picked (`picked` is gone from the `draw` message) and draws no selection of its own. Tessera's own ring is gone. Documented in `docs/Building theme.md` and `docs/Architecture.md`.

### Fixed

- **A theme's per-widget settings can depend on each other.** In the Advanced Editor, a setting the theme offers on every widget that only applies to some of its answers (`showWhen`) now shows or hides by that widget's own answer, in Settings and in Create Dashboard's Arrange step alike. Before, Settings showed every such setting all the time, and Arrange went by the first widget's answer for all of them. A widget's own page leaves settings that don't apply out of its line about the theme.
- **Create Dashboard's lists stay where you scrolled them.** Adding or removing a module, or picking a theme, no longer throws each list back to its top.
- **Create Dashboard's On this face follows along.** Setting up each module in turn, the list scrolls to the one being set up, rather than leaving it off the bottom.
- **The guides stop pointing at a theme that's gone.** Architecture, Building modules and Building theme still used the old `windows8` theme as their example. Where a real one helps they now use Tessera, and elsewhere they speak in general terms.
- **The Getting Started pages fill their sliders.** A slider or brightness setting on Getting Started's first dashboard now shows its filled track and its reading as it moves, as everywhere else.

## v2.0.2

After upgrading from 1.x, dashboards and the Updates page left open move on to OmniCore 2 by themselves

### Fixed

- **A wall display comes back by itself after upgrading from 1.x.** A dashboard reloads itself when its live connection to OmniCore comes back after a restart. After an upgrade from 1.x, OmniCore 2 starts Getting Started, and its gate turned that connection away too, so the browser gave up on it for good: the screen stayed on 1.x's page, and nothing on it said OmniCore 2 was waiting to be set up. The connection is now let through, and the dashboard reloads into "Please connect to your OmniCore with a browser to get started". 1.x's welcome page (the face picker on port 4000) has no way to reload itself, so a screen showing it still needs reloading by hand (or the server restarted) after the upgrade.
- **The Updates page sees the upgrade finish.** 1.x's Updates page watches OmniCore restart by asking it which version is running. Getting Started's gate answered "being set up", which the page took for "still down", so it said "Restarting..." for five minutes and then that it was taking too long, though the upgrade had worked. It's now answered, and the page says the upgrade is done.

### Changed

- **A release proves it can be upgraded to before anyone hears of it.** 2.0.2 is the first release made this way. Before it's published, the newest release of the major before (1.20.1) and the newest of this one (2.0.1) each install it with their own updater, on a real Docker, with a dashboard to keep; it's published only if the dashboard comes across, the new version is healthy, and pages left open move on, and once the maintainer has approved it. Only then is the version announced to installs. Run against 2.0.0, the same check fails the way upgrading to it did.

### Notes

- **A script that waits for OmniCore before opening a browser should wait on `/health`.** A kiosk set up to start its browser once `http://localhost:4000` answers (with `wget` or `curl -f`, say) waits forever while Getting Started is on, because every page answers 423 ("being set up") until it's done, and the screen stays black. `http://localhost:4000/health` answers 200 whenever OmniCore is up, setup or not.

## v2.0.1

Upgrading from 1.x to 2 works: in 2.0.0 every upgrade was put back

### Fixed

- **Upgrading to OmniCore 2 no longer puts 1.x back.** After an upgrade, OmniCore 2 starts Getting Started for its new steps (the admin PIN, mostly), and while that's waiting it turned away everything that wasn't the device doing the setup, Docker's health check included. Docker then called the new version unhealthy, and the update did what it's built to do: put the old version back, with your data as it was. So in 2.0.0 every upgrade from 1.x ended back on 1.x, after a few minutes of trying. The health check is now always answered, setup or not. Nothing needs doing on 1.x: it offers 2.0.1 now, and pressing Upgrade there installs it. A fresh 2.0.0 install was also shown as unhealthy by Docker until Getting Started was finished; that's gone too.

### Notes

- **Every 2.x release brings the "Welcome to OmniCore 2" page.** 1.x offers the newest 2.x and reads that version's own `docs/upgrades/<version>.md`, so 2.0.1 has one (the same page as 2.0.0's), and a test holds every later 2.x release to it.

## v2.0.0

OmniCore 2: a settings home of four tabs under a notch, turned with a wheel, in frosted glass lit by one light; a picture, a GIF or a video behind OmniCore's pages under frosted glass; pages that fade from one to the next; a city search that finds small places, from the service you pick; Info order lists you drag into place; and Network Management, with OmniCore looking after the server's Wi-Fi, a Network page, and a Guest Wi-Fi widget

### Added

- **Settings is four tabs, picked with a wheel.** **General** (setting up this machine: **Location**, **Network** and **Security**, each a box opening a page of its own, **Saved keys**, and **Factory reset**, glowing red so it reads as careful before anyone reads it), **Appearance** (Frosted glass and Background on top; the tab's Save and Cancel with the profile, Typography, and a small square box with the **Back button** and **Depth** switches underneath), **Resources** (Manage Faces, the Marketplace, Installed Resources) and **About** (the version, the address, the updates and the release notes). A black notch hangs from the top edge, shaped like a drop of water, with "settings" in it, white whatever the font colour, so it reads over any background; the tip of its right ear is a third of the way across the screen. Near the top right, with some room above it, is the **island**. First, the **wheel**: a ribbed drum turning in a slot, like an old radio's tuning wheel, with the four tab names printed round it and the one you're on under two amber pointers. Drag it, scroll on it, or pick it and use Left and Right: the tabs move with it, and swiping the tabs turns it. It clicks softly at each tab, and a flick coasts on to the next. Where it stops curving on the left is two thirds of the way across. Beside it, the **signal lamp**, which shows the Wi-Fi and opens the Network page. On a phone held upright the notch is in the middle of the top edge and the island at the bottom, above the home bar, where a thumb reaches it, with the sign-out button at the top. Everything saves as it changes, as before.
- **Settings scrolls sideways, never up and down.** The four tabs lie side by side on one strip. A trackpad's sideways swipe moves it, as do a mouse's tilt wheel, Shift and the wheel, and the Left and Right keys. The ordinary up and down wheel never changes tab: it scrolls whatever is under it, like the release notes, and stops there. Scrolling on past the end of a tab goes into the next one, and the wheel turns to whichever tab is in the middle of the screen. Let go between two tabs and it snaps: on to the next tab the way you were going, or back if you only nudged it. Picking a tab on the wheel glides there. The picture behind the page pans along as the strip moves, so the glass crosses different parts of it. The address follows the tab (`/#appearance`), and Settings opens again on the last tab you were on, without any movement.
- **Boxes of different sizes, on a grid that fits the screen.** Each tab's boxes sit on two rows that fit the window's height, in columns a sixth of the boxes' width, wide and narrow, tall and short, rather than in even halves. A tab with more boxes than fit gets wider, to the right, not taller. The two rows share the height fairly, so one tall box can't squeeze the row under it to nothing. On a short window a box with more in it than fits scrolls inside itself. A list of search matches is never cut off by the box it opens from. On a phone held upright it's one column up and down per tab, scrolling under the notch rather than over it, and a sideways swipe moves a whole tab. General is Location Service wide on top, Saved keys and the search box under it, and Place search two rows tall beside them. General and Appearance are only as tall as their boxes, in the middle of the screen: each row as tall as its tallest box, the boxes of a row ending level, rather than stretched to the bottom (on a screen too short for that, they fill it as before). Resources and System fill the screen.
- **Updates on the About tab, all of them.** What the last check found, **Check now**, and **Update now**, followed right there through the download, OmniCore restarting and the new version coming up (or being put back). The release notes are under them: what a newer version brings, what's in this one, and on a development build what isn't released yet. They load after the page has opened, so Settings never waits on GitHub. The notes take the room left on the screen and scroll inside it, each part on its own, so the tab itself doesn't scroll.
- **Pages fade from one to the next.** Leaving a page fades it out to the Default background's colour (black, or Beige Cream with black text), and the next page fades in from it, on every page OmniCore draws and on faces. Leaving Settings slides its notch and its island up first. Not on a reload, so a wall display that refreshes never flashes, and not for a link opened in a new tab. If the next page doesn't come within a few seconds, the old one comes back.
- **A theme can start its entrance when the face has faded in.** OmniCore fires `omnicore:revealed` once the curtain has lifted, so a theme's own entrance (tiles flying in, say) doesn't play hidden behind it. A theme that would rather do the whole entrance itself says `"coreFade": false` in its `theme.json`. A theme that says nothing keeps working as it did. Documented in `docs/Building theme.md`.
- **Glass you can believe in, lit by one light.** Every box, button and text box is lit from the top left, the same light as the Settings wheel's drum, so the glass and the drum look like parts of one thing. A box is a slab of frosted glass with a thickness: an edge that's bright at the top left corner and fades round the far sides, a bevel, a soft shine where the light lands, the fine grain real frosted glass has, and two shadows falling to the bottom right. Buttons stand up out of the glass and press down into it; text boxes are pressed in. On Beige Cream the shade and the shadows are a warm brown rather than grey. On the Settings home the wheel and the signal lamp are set into a board of polished walnut (see below).
- **Settings can have depth.** A **Depth** switch on the Appearance tab, off to start with: every frosted box blurs what's behind it again as it moves, which is heavy on a slower machine. On, the picture is far away, the boxes near and the island nearer still: move the pointer across the screen, or tilt a phone, and they shift against each other as if seen from another angle, and as the wheel turns the strip the boxes trail it a little and settle. It shows at once and is kept with Save, in the profile. An iPhone asks once, the first time the wheel is touched, before it shares its tilt. Nothing moves with reduced motion.
- **A new Default look.** With nothing else picked, OmniCore's pages are pure black (#000000) with white text, as before, and Beige Cream (#EEDEC5) with black text rather than light grey.
- **A picture, a GIF, a video or a colour behind OmniCore's pages.** On the **Appearance** tab, click the Background's preview (it dims and says **Change background**; on a touch screen it says **Change** in its corner). A pop-up opens with a live preview, a piece of glass on it to judge the text by, and three choices:
  - **Picture:** a picture (JPEG, PNG, WebP), an animated GIF or WebP, or a looping video (MP4, WebM) without sound, up to 50 MB. It's looked at on this device first, then kept in OmniCore's data folder, shown by OmniCore itself and never sent anywhere. It's checked by what it really is, not its name, and SVG is refused.
  - **Colour:** one colour from a colour wheel of OmniCore's own (the same on every device), with a Brightness slider, a few ready-made colours and a box for a code like #1e2a44. Arrow keys work on the wheel.
  - **Default:** the pages' own colour. A picture in use is deleted.

  Nothing changes until **Use**. It goes behind Settings, the setup wizard, the welcome screen and an Inport's page; a face keeps its theme's own background, and the About face its own. Nothing changes for anyone who doesn't pick one.
- **Text stays readable over any picture or colour, and the picture stays as it is.** The glass does the work, not a veil over the picture: **Dim** darkens the boxes, not what's behind them. One **Auto** switch, at the top of the Frosted glass box and on to start with, looks after **Blur**, **Tint strength** and **Dim**: it moves Dim first, then Blur, then Tint strength, each only as far as the text needs to read clearly (a contrast of 4.5 or more against what's behind the glass), and back down when it needs less. Move one of the three yourself and it's **Pinned**: Auto leaves it alone and moves the others. Press **Pinned** to let Auto have it back, or turn Auto off and on to free all three. With Auto off, all three are yours. When the text may be hard to read with what's set, the box says so.
- **Picture brightness**: a slider from 50% darker to 50% brighter, **Original** in the middle being the picture as it is. Never automatic. A bright new picture starts a little darker; the slider shows how much. With a colour behind the pages it's **Colour brightness**, and brighter mixes white into the colour, so even black gets lighter.
- **Save and Cancel for the Appearance tab.** Everything set on the tab (the glass, Font colour, Text size, the Back button's corner) shows at once, but nothing is kept until **Save**. **Cancel**, or leaving the page, puts it all back as it was. They're in a box of their own with no heading, where Appearance Mode was, and are there only while something isn't saved; the box says whether everything is saved, and nothing says "Saved." any more (only a save that fails says so). When the text may be hard to read, it's said in that box too, so no box changes height for it. The background and the font are still kept from their own pop-ups.
- **Light and Dark mode are gone.** The font colour picks the everyday colours instead: White gets the dark set, Black the light set. On the Default background that means black or Beige Cream, picked with **Font colour** on the Appearance tab, shown at once and kept with Save. The round Light / Dark / Device switch is gone from the welcome face and the sign-in page, the Appearance Mode box from Settings, and a browser's earlier pick doesn't count any more. The About face follows the font colour too, with its own colours. Appearance profiles come next.
- **The wizards have their own addresses on port 3999.** Create Dashboard, the face wizard, is at `3999/create-dashboard` (its old address still arrives there), and Getting Started will be at `3999/getting-started`. The port on its own isn't an address any more: it says there's nothing there, and that if OmniCore sent you there, it's a bug.
- **Getting Started.** A new install, or one this version brings steps to, is set up once, from one device. Every screen first says "Please connect to your OmniCore with a browser to get started", with the server's address under it to type on another device (in Docker, OmniCore can't see the server's own address: set `OMNICORE_ADDRESS` in the compose file) and a QR code for OmniSync. On a server that's on no network at all it says "This server isn't on a network yet. Connect it to Wi-Fi or a cable, and this screen updates by itself." **Okay** there, or OmniSync scanning the code: the device that does it does the setup, at `3999/getting-started`, and every other screen says "OmniCore is being set up on another device", with **Use this screen instead** (which asks for the admin PIN once there is one). The device that was doing the setup notices within a few seconds and says "Another device took over setting up OmniCore", with the same Use this screen instead to take it back. A device that goes quiet for a quarter of an hour lets go. The wizard is drawn in the device's own dark or light, one step at a time, each Next sliding the next step in like a sheet of paper: Welcome to Omnia, Admin PIN (the PIN, then the same again, then 5 recovery questions, which a development build can skip), Wi-Fi, Location, Updates (a minor update is installed there and then, a major one is offered to read and take or turn down; a development build, which doesn't update itself, asks "Are you a developer?" instead), Your look, in three pages (the Appearance tab's own boxes, one page each: the Background, then the Frosted glass, then the Typography, making the first appearance profile, with the page shown in it from then on), Resources ("OmniCore is an empty shell without resources so let's get you some!", with **Go to Marketplace** and **Skip**), your first dashboard (**Name your first dashboard**, with **Skip creating dashboard**, which asks first; **Pick a theme**, with the Marketplace a button away; **Add widgets to your dashboard**, Create Dashboard's two lists across the whole screen; **Set up your widgets**, a page for each widget with its settings, the same form as Create Dashboard's; the theme's own settings, when it has any; and **Review your dashboard**, whose **Create dashboard** makes it), then Done! and Settings. On a screen wider than it is tall, a theme's settings are two columns of fields, and the review is two boxes side by side (the dashboard, and its widgets) with its buttons under them, in Getting Started and in Create Dashboard alike. From the second page of Your look and of the first dashboard on, **Back** goes back a page, sliding the other way, keeping what was set. The Marketplace opens inside the wizard, Settings' own Marketplace over the whole screen, its own Back button going back to the wizard; coming back from it on Resources with something installed moves on. A first run has no modules and no themes: they all come from there. On a development build, Resources first offers **Import from a folder**: a resources repo laid out like Omnia-Essentials (`modules/`, `themes/`), each module and theme linked in rather than copied, so what's changed there is what OmniCore runs. Each step is recorded as it's done, so a reload, or a restart for an update, carries on where it was (a page reloaded halfway through a step, by picking a font say, comes back at that page), and a later version that adds or reworks a step shows only that step.
- **An admin PIN, not an account.** OmniCore has a 4-digit admin PIN and nothing else: no username, no password. It's asked for on the **PIN dial**, a dial like a rotating combination lock in brushed metal: the PIN is typed into its middle, the ring turns to each digit under the pointer at the top (it's only for show, it can't be turned by hand), and the lights under it go green for each digit entered, yellow for those to come, the next one a little bigger, and red for a wrong PIN. Backspace takes the last digit back; the arrow keys do nothing. The PIN is checked as soon as its last digit is in. Making a PIN shows two rows of lights: the PIN, then the same again. The dial is wherever the PIN is asked for: the screen before Getting Started, Settings' sign-in, the Security page and the Network page's Show password. A phone brings up its number pad.
- **Recovery questions, and Forgot PIN?** The PIN comes with 5 recovery questions, each picked from a list or written yourself. **Forgot PIN?**, under every dial that asks for the PIN, asks 3 of them, picked at random each time; all 3 right, and a new PIN can be set. Answers ignore capitals and extra spaces, and like the PIN they're kept only as hashes. Deleting `data/admin.json` on the host still works as a last resort.
- **A Security page,** from a new **Security** box on the General tab: **Change PIN** (the PIN you have now, then the new one twice) and **Change recovery questions** (after the PIN; a question left as it was, with its answer left empty, keeps its answer).
- **Factory reset,** a box on the General tab: after the PIN, it says what's erased (the PIN and recovery questions, every dashboard, installed modules and themes, appearance profiles, the location, saved keys, every setting and saved Wi-Fi passwords), asks about the Wi-Fi when OmniCore looks after it (**Keep** the network the server is on now, with its saved password, and forget every other one, or **Forget it**, every network, for giving the server away), and then **Erase OmniCore**. On a screen wider than it is tall, what's erased sits beside the Wi-Fi and the buttons. It's all or nothing: anything OmniCore couldn't erase stops it before anything changes, and the page says which folder. Nothing is kept and no copy is made. Every page OmniCore has open anywhere (dashboards, the welcome page, Settings, the About face) is torn down at once and says "OmniCore is being reset", then opens the setup once OmniCore is back as new. The setup screen then says "OmniCore was reset" until somebody presses Okay. OmniCore starts itself again as new, under `npm start` too (it runs as a small watcher that starts it again), and a torn-down page that hears nothing back within 5 seconds says so and keeps trying.
- **The setup code for OmniSync.** The QR code on the screen before Getting Started is readable by OmniSync alone (encrypted, like the Wi-Fi takeover's): where the server is on the home network, and a one-time code that changes every ten minutes and as soon as it's used. OmniSync sends it back to start the setup, with the admin PIN once there is one, as Okay would. Described for whoever builds OmniSync in `docs/OmniSync-setup.md`, "The setup code".
- **A Location page,** from the **Location** box on the General tab: the title in a box, then **Location Service** and **Place search** side by side, with **Try a city search** at the end of Place search, under the services it tries. Each saves as it changes, as before, and Back goes to General. The Location Service never has to scroll inside a box that's too short for it any more.
- **Appearance profiles.** How OmniCore's own pages look (the background, the glass, the font colour, the font and its size, the Back button's corner) is now a profile: one `.ocap` file, kept on the server so every device sees the same list. Each device uses one, and changing a profile changes it on every device using it. The Appearance tab names the profile this device uses, and **Profiles** opens the list: Use, Rename, Make default, Export and Delete, and **Import an .ocap** and **New profile** (a copy of this device's). The first time this version starts, your current look becomes your first profile ("My look"), so nothing changes on your screens; a fresh install starts with "Default", black with white text.
- **Profiles are signed.** An `.ocap` carries its maker's signature. Change a single byte (a setting or the picture) and OmniCore refuses it, so a profile can't be altered and passed off as its maker's; the list says "Made on this OmniCore" or whose signature it carries. An `.ocap` is an ordinary tar file, so anyone can look inside one. A profile from someone else is never trusted as it is: its settings are checked before anything is drawn with them.
- **The Appearance tab stays still.** Save and Cancel keep their room in the saving box while there's nothing to save, unseen, so the tab's rows no longer reshape when they appear. The line saying whether it's all saved is in their row, on its left, so the saving box is no taller than the Typography box beside it needs.
- **Default is black with white text.** A profile always has a picture or a colour, so the Default in Change background is now the colour black, with white text.
- **The welcome face, redone.** Its title and the line under it ("Welcome!", "Choose your dashboard.") sit in a box of glass at the top, like a widget's page, so they read over any background, a busy picture included. The faces are in a pane of glass of the same width under it, with **Create a new face** under that. Only the Settings button is left in the top-right corner, and the thin frame around the list has gone: the pane is its edge.
- **Save is easier to read over a picture.** Over a picture or a colour the green button (Save, Install) is solid green with white words, rather than a see-through green that came out olive over a warm picture. On the Default background it's as it was.
- **Light glass under black text.** With black text, the glass's tint is a pale version of the colour (three quarters of the way to white), so picking Black no longer turns the glass dark and muddy, and Auto works the glass out as it will really look.
- **Font colour: White or Black**, in a strip in the Typography box beside the font's. Each choice is an "Aa" on a piece of your own background through your glass, so you see how it reads before you pick it. It stays as picked. When you change the glass or the background (a slider, the tint, Auto, a new picture) and the text couldn't be read even with every free slider as far as it goes (Dim, then Blur, then Tint strength to 100%), OmniCore switches it for you. You can always switch it back; the next change checks again. When it may be hard to read, the Frosted glass box says so. Only the text changes with it (the text, its grey, red and green words): everything made of glass, boxes, buttons, tabs, input boxes, the Back button, looks the same either way. On the Default background it picks the page's colour too: white text on black, black text on Beige Cream, each "Aa" shown on its own.
- **The boxes of a row end level.** The boxes of a tab's second row end level with each other.
- **Info balloons (the ⓘ) are always black with white words**, whatever the font colour or what's behind them.
- **Page titles the Metro way.** A page's own title ("settings" at the top, a face's name) is large, thin, lower case and set close, as Windows Phone wrote its screen titles, flat with no shadow or glow. Over a picture or a colour it's white or black by the background itself at its brightness, never by the font colour (which is for text on the glass). A glass button that isn't in a box (Create a new face) gets the glass's tint and Dim like a box.
- **Frosted glass.** Every box on OmniCore's pages is now frosted glass: what's behind it is blurred, by an amount you pick. Over a picture the glass gets a thin light edge along the top and a little more colour. With the plain background it looks as it did.
- **Pop-ups are frosted glass too**: a question, the font picker, an Info order list. The same fill, tint and light edge as the boxes, with a little shade and never less than 16px of blur, so what's behind a pop-up can't be read through it.
- **Everything you can point at fades.** A box, a button, a row or a colour choice glows or lights up over a moment rather than all at once, and fades back. With reduced motion turned on nothing grows or shrinks; colours still fade. The glow of a box at the top of a tab isn't cut off in a straight line any more.
- **A tint for the glass**: a colour laid over every box, as much of it as you like (up to 100%, a solid colour), from a few colours, a colour picker, or the picture's own: **Dominant**, the colour that covers most of the picture, or **Vibrant**, its most eye-catching colour (a small orange sun on a grey-blue sky, say). Both are worked out once, when the picture is picked, so nothing changes colour while a video plays. They're only there with a picture: over a colour they'd only tint the glass with the colour already behind it. Every change shows at once.
- **Place search: pick where a city search looks.** Every "Search for a city" box (the Location Service, a widget's location setting, the setup wizard) asks the service picked on the **General** tab. A **Primary** is asked first, and a **Secondary** when the Primary finds nothing, can't be reached, refuses its key, or needs a key that isn't saved. The Secondary can be None. Seven services: Open-Meteo, Nominatim (OpenStreetMap) and Photon need nothing; GeoNames needs a free account's username; LocationIQ, Geoapify and Geocode.maps.co each need an API key. A fresh install asks Open-Meteo, then Nominatim, so a village like Bekkestua, which Open-Meteo doesn't know, is found without signing up for anything.
- **Picking a service that needs a key asks for it**, the way a weather service does: "Do you have a GeoNames username?" No, or Cancel, puts the choice back. The question says what the service is like and what it costs, and links to where a key comes from. A key is asked for then and only then: there's no box to type one in ahead of time. **Saved keys**, under the Location Service, lists the ones saved, each with **Change** and **Remove**. A saved key is never shown again, never sent back to a page, and only ever sent to its own service.
- **Place search says when the choice won't work as it reads**, such as a Primary that needs a key with none saved ("GeoNames has no key saved, so every search goes straight to Nominatim"). **Try a city search**, at the end of the box, tries a search with what's picked, and saves nothing.
- **The matches float.** In every "Search for a city" box the matches drop down under the search box as a glass list over the page, so nothing on the page moves. The list measures the room it has when it opens: it takes what's left between the search box and the bottom of the window (or of the box it's shown in), never more than about five rows, and scrolls inside itself past that. With too little room below it opens upwards. So the page never scrolls because of it. It closes when one is picked, on Escape, or on a click anywhere else.
- **Under the matches: who found them, and why.** A small line credits the service that answered, linked, with "© OpenStreetMap contributors" for the ones built on OpenStreetMap (several only allow their results to be shown with it). When the Secondary was asked, another line says why ("Open-Meteo found nothing, so Nominatim (OpenStreetMap) was asked."). The credit stays after a place is picked.
- **Only what you type leaves the machine**, to the service picked, and only when Search is pressed, never while typing. Each answer is kept for a day, so the same search twice is one request, and Nominatim and Geocode.maps.co are never asked more than once a second, as their rules ask.
- **Info order rows can be dragged.** Every Info order list (what a widget shows first) can be put in order by dragging its rows, as well as with the arrows. With a mouse, drag a row from anywhere on it. On a touch screen, drag it by the six dots at its left, so a finger brushing the list still scrolls the page.
- **A long Info order opens in a pop-up.** A list of more than four items is one button saying the order in short form ("Temperature, Condition, Alert and 8 more") that opens the whole list in a pop-up. Drag the rows or use the arrows, then Done keeps the new order and Cancel leaves it as it was. Nothing is saved until the page's Save. On a widget's page and in the setup wizard; Weather's six lists, Disk Space's and System Stats' are all buttons.
- **A short Info order gets a box of its own** on a widget's page, beside the settings, with its rows right there to drag. Four items or fewer.
- **Reduced motion is respected.** With it turned on in the device's settings, an animated picture shows a still frame, a video doesn't play, tabs change without sliding, and pages change without fading. A video also pauses while its tab is hidden.
- **Work not released yet has a place in the changelog.** `CHANGELOG.md` can start with a `## Unreleased` section, written like any release. The docs site shows it above the releases, under "In progress", undated and not counted as a release; a development build's System tab shows it under "Not released yet". When the version is picked, its heading becomes the version.

- **The background fades in.** A picture or video that takes a moment to load fades in once it's ready, rather than popping in over the Default colour; one the browser already has is simply there. Changing the background (a picture, a colour, Default) reloads the page, and the old background used to vanish first: now it stays on top and fades into the new one. No fade with reduced motion.
- **Pictures in the Marketplace.** Every listing has an icon, the picture its registry entry gives it in a new `icon` field, or a tile in a colour of its own with its first letter when there's none or it won't load. A registry can have a `banner`, a picture for itself: the built-in registry's goes across the top of the Marketplace, each registry's shows beside its name under Sources, and the **Marketplace** tile on the Resources tab crossfades every registry's banner (one stays still; reduced motion shows just the first). Every picture is fetched by OmniCore, never by your browser, the way screenshots always were. OmniCore 1.x ignores both fields, so the registry can carry them for everyone. On a phone a listing's Install button sits under its description.
- **Network Management: OmniCore looks after the server's Wi-Fi.** It reads the host's Wi-Fi through a short-lived copy of itself on the host's network, started from its own image (nothing is downloaded, which matters most with no internet), the way updates already work. wpa_supplicant and NetworkManager are supported. Its tools are in the image; without Docker access, or from source, nothing changes and the Network box says why.
- **When the Wi-Fi is gone, every screen says so.** OmniCore checks the internet once a minute. If the Wi-Fi itself is gone (no connected card and no cable) for 30 seconds, every face shows **Wi-Fi disconnected** over everything, and pauses. A Wi-Fi that's connected but has no internet is never dropped, and a working cable is left alone. Nothing is said in the first 90 seconds after starting. `OMNICORE_NETWORK_WATCH=off` turns it off.
- **Manual Setup, on the server's own screen.** Under the message: the networks around, a password box and Connect, typed on a keyboard plugged into the server. It's drawn like the rest of OmniCore, in the font and text size picked in Settings, with the same rows, buttons and password box as the Network page. It only works while the Wi-Fi is disconnected, when only the server's own screen can reach it, and it's a page of its own in a frame, so a theme can't see what's typed. Joining is safe: the old settings are kept beside the new ones, and if the new network doesn't reach the internet within a minute, everything is put back. A WPA/WPA2 password is stored in the server's settings as the key worked out from it, never as typed.
- **OmniSync first.** With a Wi-Fi card that can run a network of its own, the server starts a setup hotspot and shows a QR code that only OmniSync can read: the hotspot's name and password are never shown in words. OmniSync sends the home Wi-Fi back, encrypted for that server and that round only. **Set up manually**, under the code, turns the hotspot off and opens Manual Setup. A round lasts ten minutes, then the server gives its old network a minute to come back before starting a new round with new details. A card that can't run a hotspot goes straight to Manual Setup. OmniSync isn't out yet; the formats it uses are in `docs/OmniSync-setup.md`.
- **The signal lamp.** What the Wi-Fi is doing, as an old signal lamp: a cast-iron housing with four bolts, a steel bezel and a hood, and coloured glass with the Wi-Fi mark painted on the inside, lit from behind like a filament. Green with three arcs for a strong signal, two for a medium one; amber with one arc for a weak one; amber, flashing slowly like a bulb warming up, while a network is being joined; red with "!" while the Wi-Fi is connected but the internet isn't there; unlit smoked glass with an Ethernet port when OmniCore can't read this server's Wi-Fi (or it's on a cable). On the Settings home it's in the island, always showing the Wi-Fi, and opens the Network page. Everywhere else, every face and a theme's page too, it pops into the top-right corner when the Wi-Fi changes: red for as long as the internet is down, green for a few seconds when it's back, and on dashboards the signal for a few seconds when the Wi-Fi comes back after being disconnected. Every touch goes through it. A theme can hide it (`.omni-net-lamp { display: none }`) and show the network its own way: `<html>` still carries `data-omnicore-network`, and the `omnicore:network` event still fires.
- **The island is set into walnut.** The Settings home's wheel and signal lamp sit in a board of polished walnut rather than a tray of dark glass: the drum sunk into a slot cut in it, the lamp in a round hole. The wood is real (a scanned walnut, ambientCG's Wood067, free for any use), lit as a surface rather than laid on as a picture: a rounded edge that catches the light along the top, a small cut edge down into each opening, soft light on the grain from the top left, and a sharp reflection off the clear coat. The drum's metal takes on the dark wood around it. Wood is wood whatever the picture behind the page, so the island looks the same on every background. It's drawn once for its size, not on every frame.
- **The timer is a moon.** What counts down in the bottom-left corner (the welcome face opening its only dashboard, a notification's time left) is a real moon, waning from full to new: full when the time starts, half at halfway, a thin crescent at the end. Its surface is NASA's (the Lunar Reconnaissance Orbiter's maps, from the Scientific Visualization Studio's CGI Moon Kit), lit live as the Sun swings round it: the craters along the edge of the light cast real shadows, the night side keeps a faint earthshine, and on a dark background it has a soft glow. It's lit a few times a second, not on every frame. A profile can have a **kitchen timer** instead (`timerStyle: "kitchen"`): a plastic kitchen timer floating as if stuck to a fridge, its dial going back to 0 under a red pointer with a red band for the time left. Its dial goes to 300 seconds, so anything longer is timed by the moon. Each has a version for a dark background and one for a light one, picked by what's really under the timer: the picture or the video at its brightness, the colour, or the page's own colour (a notification's by its light or dark layer). A video is looked at again every few seconds, and the timer only switches when its corner is clearly the other way. A control to pick between them comes later.
- **The Marketplace in a masonry.** Every listing is a card: its icon, name, author and a short description (never more than three lines) in the middle; under them, one chip each for what it really does (runs in the background, takes input, sends notifications), only those it does; and a footer along the bottom edge with the OmniCore it needs on the left and its button on the right. The cards go into three columns on a wide screen and two on a narrower one, each into whichever column is shortest, so they close up whatever their height; on a phone they're the rows they always were. The button says **Install** (standing out), **✓ Installed** (quiet, a green outline), **Update** (amber, when the registry has a newer reviewed version of one that's installed) or, greyed out, **Install** or **Update** with "Needs OmniCore 1.19.8" in red beside it. The licence is on the listing's own page, not the card. The count of items is gone from the search bar, and the search looks at a listing's name and author only, not its description or chips. An author's page lays out its listings the same way.
- **The Network page,** from a new **Network** box on the General tab: the Wi-Fi now (its name, signal, band, link speed, address, card and who looks after it), **Known networks**, and **Networks around** to join another one, as safely as Manual Setup. Each known network has **Edit**: its password and security (for the network the server is on, a new password is tried first, and the old one comes back if it doesn't work within a minute), **Join automatically** on or off, and **Forget**. Which network wins is OmniCore's job, not a setting: every network that joins automatically has the same priority, so the strongest signal wins, and one with Join automatically off is never joined automatically. When OmniCore can't change the Wi-Fi here (no Docker access, no Wi-Fi tools, a Wi-Fi it can't drive), the Network box isn't a button: it's a plain box that says why, on the home screen, and nowhere else repeats it.
- **Wi-Fi passwords kept, encrypted, and Show password.** OmniCore keeps the password of every network joined through it, once the join works, and of any typed in Edit. Each is sealed on its own with AES-256-GCM and a key made for this server, in `data/network-passwords.json` and `data/network-passwords.key` (both readable by OmniCore's own user only); only the sealed list is kept in memory. A known network whose password OmniCore has gets **Show password**: after the admin PIN, on the PIN dial, a window with the password and a QR code any phone camera reads to join. Forgetting a network forgets its password too.
- **The Guest Wi-Fi widget, built into OmniCore.** A QR code your guests scan to join the Wi-Fi: the network the server is on, or another known network picked in its settings. **Add a network around you**, under the list, adds one the server doesn't use, like a guest network: pick it and type its password, and the server joins it just long enough to check the password, comes back to its own network, and keeps it as a known network that doesn't join automatically. With more room it adds the network's name and a line saying what to do. The password can be shown under the code too (off unless you turn it on). It's built in rather than in a Registry because it needs a saved password, and those never leave OmniCore: the widget only ever puts it inside the code. With no saved password, or no Wi-Fi, it says so.
- **Widgets built into OmniCore.** A widget can now ship inside OmniCore itself: it's offered with the installed modules when you add a widget, but isn't listed under Installed Resources, can't be removed, and updates with OmniCore. Guest Wi-Fi is the first. Nothing changes for modules from a Registry.
- **A `qr` block can say what to print instead of its contents.** A theme that can't draw a QR code prints what's in it, which is fine for a link. A module whose code holds something that shouldn't be read out sends a `fallback`, and the theme prints that. Documented in `docs/Building modules.md` and `docs/Building theme.md`.
- **The Marketplace shows a resource's licence**, the one its author gave it, under Source on its page ("No licence stated" for an entry that doesn't say). Registry entries have a `license` field for it.

### Changed

- **OmniCore is AGPL-3.0-only, and says so everywhere.** The licence file said AGPL-3.0, `package.json` said ISC and the README said MIT; now all three say AGPL-3.0-only. `LICENSING.md` explains it in plain words, with one addition: a module, face or theme is its own work, under whatever licence its author picks, open or closed, free or paid. The docs are all rights reserved, with their code examples free to copy (0BSD). `TRADEMARKS.md` says what you can do with the names Omnia, OmniCore and the rest. Contributions come under a Contributor Licence Agreement (`CLA.md`), agreed to with one comment on a first pull request (`CONTRIBUTING.md`). The About page says it's free software under the AGPL, and the licence files are in the image.
- **A module or theme made for OmniCore 1.x keeps installing on 2.x.** A registry entry's `minOmniCore` used to mean "this major version only", so `1.19.8` meant 1.x and nothing after. OmniCore 2.0.0 would have refused every module listed, though nothing they use changed. Now it means "this version or later", as far back as the oldest OmniCore whose resources this one still runs (1.0.0: everything). Only a change that really breaks what modules and themes rely on will raise that.
- **Typography** (until 2.0.0 Text Size & Typography): its note, "Dashboards are unaffected", sits beside the size stepper, with Font colour and the font under both, and the saving box beside it gives up its empty room, so the note fits on one line.
- **Tab titles are just the page's name**: "Settings", "Marketplace", a widget's own name, and "Omnia" for a face with no theme, with no dash and "OmniCore" after them.
- **Ordinary text shows the arrow, not the text cursor.** The text cursor is only where you can type.
- **The current location is one line**: the place's name, then its coordinates a little apart in a quieter colour, without the long dash between them.
- **No settings page of its own any more.** Updates, Place search and Background and glass, which each had a page, are on the tabs. Their old addresses open the right place: `/updates` About, `/place-search` the Location page, `/background` Appearance.
- **No version pill.** The version is on the About tab, with the updates.
- **The OmniCore box on the About tab is one button**, to System info (the About face), and says the address other devices use to reach Settings and the faces (`192.168.1.50:3000`, say) instead of the port. Opened from another device, the page works the address out from the one the browser used. Opened on the server itself it can't, since from inside Docker OmniCore only sees the container's own address, so `OMNICORE_ADDRESS` in the compose file can say it (an IP or a name, without the port). The README and `docker-compose.yml` say how.
- **The Back button's corner is chosen in the Background box**, rather than in a box of its own: a **Back button: Top left | Bottom right** switch at the bottom of the box, with the button drawn in its corner on the preview. Frosted glass has the big space on the Appearance tab, with its Tint colours on a row of their own and the sliders two to a row, and Background is smaller beside it. What a background can be is behind an ⓘ by its heading (shown after the pointer rests on it a moment, on keyboard focus, or with a tap), as is what Match the background does, so the tab fits a laptop screen without scrolling.
- **Toggles, not checkboxes.** Every on/off choice on OmniCore's own pages is a toggle: a glass track with a knob that slides across, green when on, at the end of its row. That's "Let OmniCore know where it is", Auto dim, and any on/off setting a module has, on a widget's page and in the setup wizard. It's still a checkbox underneath, so keyboards and screen readers treat it as an on/off switch.
- **One slider everywhere.** Every slider (blur, tint strength, brightness, Dim, the colour wheel's Brightness) is the same: a thin glass track filled up to a round knob that glows when it's pointed at or held. Before, they were the browser's own slider with only the colour changed.
- **The corner button on the Settings home shows a sign-out icon**, and says "Sign out" on hover and to a screen reader, since that's what it does there. Every other page keeps the arrow.
- **A row you can click glows like a button**: a face in the Faces list, Widgets and Theme on a face's page. It only turned grey before. The corner button glows too.
- **The font picker's results are plain rows**, lit on hover, rather than a pile of little boxes.
- **"Go back" and "I understand" before a source is added are see-through glass with a green tint**, not a solid green block. The Marketplace's search strip is the same glass as every other box.
- **Setting the location happens in its box.** "Set it myself" opens the city search, the place's name and its coordinates right in the Location Service box, with **Save location**, rather than in a pop-up.
- **The About face has a look of its own.** Its own background and colours, dark or light as picked in this browser (or the device's own), rather than the background and frosted glass from Settings. The Back button, the page fade, and the Wi-Fi drawer and takeover are still OmniCore's own, the same as on every other page.
- **Every other page OmniCore draws is built from one set of elements:** Settings, the wizard, the welcome face, an Inport's page, the pick-a-theme screen and Manual Setup, with nothing drawn its own way. The Default UI page in the docs shows each one. A few spacings moved by a few pixels where two pages drew the same thing slightly differently, and a quick double tap on an Inport's page no longer selects a button's words, the same as on its list of branches.
- **An image built by hand is a development build.** Running the image workflow from the Actions tab (the throwaway `:dev` image) used to give the image the branch's name as its version: "v2", which OmniCore read as 2.0.0, so every module counted as compatible and the update notes looked for a version that wasn't there. It now gets `dev`, like a build from a clone: the source's version with the dev badge, no update checks, and the notes from its own `CHANGELOG.md`, which is now part of the image, including what isn't released yet.

### Fixed

- **Create Dashboard names every widget in the list beside its settings.** A widget with no label of its own was a blank row there; it's called by its module's name now ("Weather 2" for the second), as on the step before.
- **Every page has an icon on its browser tab.** No page named one, so the browser asked for `/favicon.ico` and got an error. It's a stand-in for now (a charcoal tile with a ring), in `core/favicon.svg`, easy to swap.
- **`omni.fetch` keeps at most 500 answers.** Its cache was never trimmed, so a module whose address changes every time (a timestamp in it, say) made it grow forever. When it's full, the answer used least recently goes.
- **Saving the location no longer sends all of OmniCore's settings back to the page.** It sent the whole settings file in its answer. Nothing secret was in it before, but the place search keys now are, so the answer is only the location that was saved.
- **The setup wizard shows the chosen font.** The wizard's page asked its own port for the font, but that port never served it, so the wizard was always in the system font.
- **Release notes show code as code.** A name written between backticks in the notes (`CHANGELOG.md`, say) was shown with the backticks around it. It's now drawn like code, as on the docs site.
- **No empty button under an update's message.** After "Nothing was installed" (or any message without something to press), an empty outlined button showed under it. It's hidden now.

### Notes

- **Getting it:** an install on 1.20 or later is offered 2.0.0 on its Settings page, with what's changing, and upgrades in one press: a copy of the data first, `docker-compose.yml` changed to the new image (`:2`) once 2.0.0 is running, and the old version back on its own, with its data, if 2.0.0 doesn't start properly. An install on anything older first updates itself to 1.20 as usual. Without the Docker socket, change `:1` to `:2` in `docker-compose.yml` and run `docker compose pull && docker compose up -d`.
- **The next major version is offered on the About tab:** a row at the top of the Updates box ("OmniCore 3 is here!"), the same pop-up as 1.20's box.
- **Nothing stored changed, but the admin password is gone.** 2.0.0 brings no data steps: settings only gained new ones, which start from their defaults. The admin password from 1.x is deleted the first time 2.0.0 starts, and Getting Started asks for a PIN and recovery questions, as on a new install.
- **There's no limit on wrong PINs or wrong answers for now,** anywhere (the Network page's limit on wrong passwords went with the password). A 4-digit PIN can be guessed by someone who keeps trying; a slow-down or lockout is planned (BACKLOG).
- **Network Management needs the Docker socket,** the one updates already use. Without it, OmniCore never touches the Wi-Fi, and the Network box says why.
- Google isn't one of the place search services. Its terms want results shown on a Google Map and limit how long they're kept, and a picked place stays in the settings for as long as it's set. A Google choice saved while trying a development build counts as unknown: the default Primary is asked, and no Secondary.
- Updating to it needs nothing done by hand: the settings carry over, and the new ones (place search, the background, the glass) start out looking and working as before.

## v1.20.1

The version at the top of Settings says when a new major version is out, and release notes show code as code

### Changed

- **"OmniCore 2 is here!"** While a new major version is out, the version at the top of Settings says so (with its number), and pressing it opens what's changing, the same as the box under it. An ordinary update waiting at the same time isn't mentioned there: it installs by itself anyway.

### Fixed

- **Release notes show code as code.** A name written between backticks in the notes (`docker-compose.yml`, say) was shown with the backticks around it, on the Updates page. It's now drawn as code.

## v1.20.0

Getting ready for OmniCore 2: a new major version is offered on the Settings home with what's changing, and installed from there in one press, with a backup of your data and nothing to change by hand

### Added

- **A new major version is offered on the Settings home.** When OmniCore 2.0.0 (or any next major version) is released, a box at the top of Settings says so. Pressing it opens what's changing and why, in a window that scrolls. **Upgrade** can only be pressed once you've read it all the way to the end; until then, pointing at it says why (and on a phone, the reason is written under it). Updates within the same major version still install by themselves, as before; a major version never does.
- **Upgrading does everything itself.** Your data is copied to `data/backups/before-<version>` first. The new version is downloaded and switched in, the same way Update now works, and if it doesn't start properly the version you had comes back on its own, with that copy of your data. Once the new version is running, the image line in your `docker-compose.yml` is changed to it (a copy of the file is kept beside it), so `docker compose up -d` keeps the new version. If OmniCore can't reach that file, the window says so before you upgrade, with the one line to change.
- **A new version brings your data up to date when it starts.** If a version changes how something is stored, it converts your data the first time it starts, step by step, before anything reads it. OmniCore notes which version last did this (`data/data-version.json`). An older major version refuses to start on data a newer one has converted, rather than damaging it.

### Changed

- **Node 24.** The image, the dev container and the build all run on Node 24, the current long-term support version. Node 20, used until now, stopped getting security fixes in April 2026. The dev container also brings npm up to date, so the "New major version of npm available" notice stops.
- **Without the Docker socket, updates are off.** The comment beside that line in `docker-compose.yml` says what removing it means: OmniCore tells you about updates and new major versions, but can't install them.

## v1.19.9

Four fixes found while testing the Weather module: a widget's page keeps its module's name, Save takes you back, the Save and Remove capsule stays on screen, and red buttons glow red

### Fixed

- **A widget's page is headed with its module's name.** The heading followed the widget's label, so a weather widget's page said "Quincy" with OmniCore's location and "Weather" with coordinates typed in. It now always says "Weather". The label still follows the widget's settings in the Label box, on the tile, and in the browser tab, so two weather widgets can still be told apart.
- **Save takes you back to the face's widgets.** After a save, "Saved. Already in effect." shows for a moment and the page goes back to the list of widgets. If the save fails, the page stays, with what was typed, and says why.
- **The Save and Remove capsule stays at the bottom of the screen.** A widget's page now fills the window like the setup wizard: the capsule is always in view, and long settings scroll inside their own box instead of pushing it off the screen. On a phone held upright the boxes scroll together, and the capsule leaves room for the Back button beside it. On a phone held sideways there's less space around the boxes, so the settings get more room.
- **Red buttons glow red.** Delete face, and the red button in a pop-up that asks first, lit up with the ordinary white glow when pointed at. They now glow red, like Remove in the capsule.

## v1.19.8

Delete a face from its page, choices that ask before they're taken, and what a weather source needs: headers, a credit line, and a reason when a call fails

### Added

- **A face can be deleted.** A face's page has a new box, **This face**, beside Manage resources: just two buttons, no heading. On a phone held upright it comes straight after the face's details. **Open face** opens the face itself in a new tab. **Delete face** asks first, saying how many widgets go with it, then deletes the face, its widgets and everything they saved. Any screen showing it goes to the welcome page, and anything its widgets were doing in the background stops. The face's number is free again, so the next face made gets it.
- **A choice can ask before it's taken.** A module's setting can name options that need something first, such as a weather service that needs an API key. Picking one asks "Do you have an API key?" in a pop-up. No puts the choice back; Yes asks for the key and saves it into the module's key setting. Nothing is asked when the key is already there. Works on a widget's page and in the setup wizard. Documented for module authors (`ask`) in `docs/Building modules.md`.
- **A widget can say where its data came from.** A module can return `data-source` next to its title ("Environment Canada"), and OmniCore passes it to the theme, which shows it however it likes. Some services only allow their data to be shown with credit; this is how the credit reaches the screen. Documented in `docs/Building modules.md`, `docs/Building theme.md` and `docs/Architecture.md`.
- **Modules can send headers with their network calls** (`headers` in `omni.fetch`), such as an API key a service wants in a header. Calls with different headers are cached apart, so two widgets with two keys never see each other's answers.
- **A failed network call says why.** `omni.fetch` now gives a module the service's status when a call fails (401, 404, 500, or 0 when nothing answered), so a widget can say "Invalid API key" instead of just "Not reachable".
- **Question pop-ups for every page.** The pop-up that asks "Are you sure?" now lives in the shared Default UI, along with a new one that asks for something to be typed in. The admin pages and the setup wizard all have them, and they're described on the Default UI page of the docs site.

### Changed

- **Every network call from a module says it comes from OmniCore**, unless the module says otherwise. Some services (MET Norway, the US National Weather Service) refuse calls that don't say who they're from.
- **A key field in the setup wizard hides what's typed**, as it already did on a widget's page.

## v1.19.7

Notifications in frosted glass with room for two links, widgets that name themselves, a Refresh box of their own, and Light / Dark / Device on the welcome face

### Added

- **A Light / Dark / Device button.** The round button in the top-right of the sign-in page used to flip between light and dark only. It now steps through three choices, Light, then Dark, then Device, and shows the one in force: a sun, a moon or a monitor. Device forgets this browser's choice, so it follows the system's own setting again.
- **The welcome face has it too**, in its top-right corner, with a round **Settings** button (a gear) beside it that opens OmniCore's settings, asking you to sign in first if you haven't. Pressing either one stops the countdown to the only face, like any other touch.
- **A widget can be named by its settings.** A module can suggest a label worked out from a widget's settings, so a weather widget is called "Regina" instead of "Weather" and is renamed when its city changes. The label you type on the widget's page still wins; clear it and the widget follows its settings again. A module that suggests nothing is called by its name, as before. Documented for module authors in `docs/Building modules.md`.
- **A number setting can show its unit beside the box**, on one line: "Distance [ 5 ] km".
- **A notification can carry two links.** A module passes `links: [ ... ]` (or `link` and `links` together), and each gets its own QR box, stacked one above the other. The same address twice is shown once, and past two the rest are left off. `link` on its own works as before. Documented in `docs/Building modules.md`.

### Changed

- **A notification is laid out like a page.** The module's name sits on top in its own box, in large light letters like a page's heading, instead of a small bold bar. Under it are the message on the left, with its title in bold and its text, lists and tables lined up on the left rather than centred, and its QR codes on the right (under the message, side by side, on a screen taller than it is wide).
- **Its boxes are frosted glass.** Whatever is on the screen shows through them, blurred, with no glow and no shine across the top. In dark mode the glass is tinted a little black, in light mode a little grey, so the text stays readable over a bright picture. The screen behind is still blurred.
- **A QR box is just the code and its address.** The title above the code is gone, and the address under it stays on one line: one too long to fit ends in "..." instead of wrapping. It's still plain text, nothing to click.
- **A face's page has two columns that end level.** Notifications moved up under the Name and Title box, so there's no row of its own across the bottom any more. The Dark and Light buttons grow to fill their box and sit in the middle of it.
- **The Modules button is now Widgets** ("8 widgets"), in a box titled **Manage resources** with the Theme button, both a little taller. Only this button's wording changed; the page it opens is the same.
- **"Refresh every" has a box of its own** on a widget's page, titled Refresh, under the theme's box (or under the module's settings when the theme has nothing to set). It reads "Refresh every [ 15 ] minutes" for every module, on one line, whatever the module called it. OmniCore finds it by itself: any module whose setting is called `refreshMinutes` gets this, with nothing for its author to do.
- **A refresh can't go under a minute.** 0, a negative number or an empty box isn't saved, and the widget uses its module's default instead. One already saved under a minute is treated the same way, so a typo can't make a widget call its service on every screen refresh.
- **A new widget starts with no label of its own**, on a face's page and in the setup wizard, so it can follow its settings. It still shows the module's name until a module suggests something better. The wizard numbers two of the same module ("Weather 2") in its own lists, so they can be told apart while you set them up.

## v1.19.6

The Welcome page shows every face, and the Marketplace says what a module does before you install it

### Fixed

- **The Welcome page cut off the first face.** With more faces than fit in its list, the top of the list was pushed out of the box where it couldn't be scrolled to, so Face 001 was half hidden and couldn't be reached. The list now starts at the top when it's full, and still sits in the middle when there are only a few.
- **The "pick a theme" screen could do the same** with more themes than fit on the screen. It now grows and scrolls instead.

### Changed

- **The Marketplace says what a module does beyond its tile.** Under a listing's description, small tags say whether it **runs in the background**, **takes input** (so its face gets an Inport) or **sends notifications**, and which **OmniCore** it needs ("OmniCore 1.19.0 or newer"). A listing's own page says the same in a **Good to know** box, one sentence each. When the OmniCore you're running is too old for something, its tag says "Needs OmniCore 1.19.0" in red, its Install button can't be pressed (installing it would only be refused), and its page says why. Searching the Marketplace for "background" or "notifications" finds the listings that do that.
- **A listing's Source line** reads "pinned at ..." after a comma instead of a long dash.

### Notes

- **The new facts come from the registry**, not from the module's own files: three new optional fields on a registry entry, `background`, `inport` and `notifies`, each `true` or left out. The registry entry is the part that gets reviewed, so a module can't hide that it runs in the background by not mentioning it. Documented in `docs/Building modules.md` and the Omnia-Registry README. An older OmniCore ignores them.

## v1.19.5

A face's page that says what the face is, tidier Faces and Updates pages, and a face with no theme that opens

### Changed

- **A face's page tells you what the face is.** Its first box is split in two. The top one lists the face's facts: its **Face ID** (001), its **Outport** (4001), what it's **Showing on** (how many screens have it open right now, OmniViews and browser tabs alike, kept current every few seconds while the page is open), its **Inport** (2001), and the Inport's **branches** (one for each module on the face that takes input). A face with nothing taking input says "Inport: None" instead. The box under it holds the Modules and Theme buttons.
- **The Faces page has no boxes around its heading or its button.** "Faces" is the page's heading, like on Settings and Updates, the faces are the list under it, and **Create a new face** sits at the foot of the page where the Save | Remove capsule sits on other pages, at the same width, as an ordinary button.
- **On the Updates page, release notes scroll inside their own box**, so a long changelog doesn't make the page as long as itself, and the version and its buttons stay in view.
- **A development build's Updates page is one column**, whatever the screen: the Running box on top and the notes under it. A release's page is side by side, as before.
- **A development build's About page says "Development build"** where a release says "All systems healthy", and the OmniCore card shows just the number ("1.19.5"), centred like the cards beside it. If something is actually wrong, the red "Something isn't right" still shows instead, dev build or not.
- **The setup steps in the README point at the latest release**, not at v1.0.0.

### Fixed

- **A face with no theme couldn't be opened in Settings.** Its page crashed. It opens now and says "No theme"; its theme page says the face hasn't been given one yet and offers **Choose a theme**.
- **The "pick a theme" screen didn't update itself.** A display showing a face with no theme kept showing the picker after a theme was chosen in Settings, until someone reloaded it. It now swaps itself for the theme, the same way a theme's page redraws itself when anything about its face changes.

### Notes

- **"All systems healthy"** is the same check Docker uses to decide whether OmniCore is alive (`/health`): can OmniCore read its list of faces. It says nothing about modules, the network or disk space.
- **Nothing new in the shared theme** (`core/ui-theme.js`): the new pieces (`.facts`, `.bento-column`, `.dock-button`) belong to the Settings pages, in `core/admin-face.js`.

## v1.19.4

Faces by their number, a dev build that says what it is, and fonts that change when you pick them

### Changed

- **A face is called by its number, not its port.** A face nobody has named is "Face 001", not "Face 4001": 4001 is its Outport, and 001 is the face. A face's page says "Outport 4001", and "Inport 2001" after it when the face has something taking input, where it used to say "Running on port 4001". The faces list, the welcome page, the setup wizard (its suggested name and its ID line), an Inport's page and what a theme is told the face is called all follow. A face saved as "Face 4001" by an earlier version is shown as "Face 001" without anything being rewritten; a name you chose yourself is left as it is.
- **A module's Save and Remove are one capsule**, the same as the wizard's Cancel | Back | Next, under the settings: **Save | Remove**. Remove is red and glows red when you point at it, and still asks before removing anything. It used to be two separate full-width buttons, the second one saying "Remove from this face".
- **A development build says which version it is.** Run from the source rather than from a release image, OmniCore used to call itself "OmniCore dev". It now shows the version the source says it is, "OmniCore 1.19.4", with a small `dev` label after it: on Settings, on the Updates page, and on the About page. Its Updates page leaves out everything about checking for updates (the last check, how long it's been running, Check now), since a dev build has nothing to compare with, and shows what's in it from its own CHANGELOG.md instead of saying release notes couldn't be fetched.

### Fixed

- **A new font didn't show until the browser was closed.** Every font was served from the same address, and a browser that had already loaded one kept drawing it after another was picked, even though the new file had been downloaded. The address now changes with each font saved, so a new font shows as soon as the page reloads. On every page, on dashboards' notifications too.
- **Release notes on the Updates page could be cut short.** They were read up to the first capital letter Z, and the oldest version's notes couldn't be found at all.

### Notes

- **New in the shared theme, `core/ui-theme.js`**: `.badge`, a small outlined label (the `dev` one); and on the capsule, `.dock button.danger` for a red section with a red glow, and a faded look for a section that can't be pressed (Save while it's saving).

## v1.19.3

A chosen font now shows on the page

### Fixed

- **A font picked in Settings almost never showed.** Google sends a font as several files, one per alphabet, with the accented-letters file (`latin-ext`) first and the one with the ordinary letters (`latin`) second. OmniCore saved the first, which holds a handful of accented letters (Ł, Š, Ž and a few more) and no a to z, A to Z or 0 to 9. The browser used the chosen font for those few characters and its normal font for everything else, which is why a font looked like it had changed two letters, and why words had odd gaps. OmniCore now saves the `latin` file: English, French, Spanish, German and the other languages that fit in Latin-1. A font made only for another alphabet still installs, as before, from its first file.
- **Upgrading: pick your font again.** A font saved by an earlier version is the wrong file, and OmniCore doesn't replace it by itself. On Settings, choose the font again (or Reset, then choose it). Nothing else needs doing.

### Notes

- **The About page's "Omnia" wordmark was never affected.** Its font (Adamina) is sent as a single file, so the first file was the right one.
- Letters outside Latin-1 (Polish, Turkish, Vietnamese) and other alphabets (Bangla, Cyrillic, Arabic) still use the browser's normal font, as they did before. Saving more than one file per font is a bigger change, left for if it's wanted.

## v1.19.2

One box for every page, a new Marketplace, and light or dark per browser

### Changed

- **Light or dark is chosen per browser now, not for the whole server.** Picking light on your phone no longer turns the TV's input face light too. Each browser keeps its own choice in a small cookie, and a browser that hasn't chosen follows its device's own light/dark setting. The Appearance tile on Settings has a third choice, **Device**, to go back to following the device. The choice covers every OmniCore page that browser opens on this server; dashboards still look however their theme draws them.
- **The sign-in page has a small round light/dark switch** in its top-right corner, so the page can be read in the light you want before you've signed in. The first-run setup screen has it too, since it's the same page.
- **Password boxes have a Show / Hide button** inside their right end: on the sign-in and setup pages, and on any password setting a module or theme asks for.
- **Each face has its own look for notifications**, light or dark, on the face's page in a new Notifications box. It's saved as soon as you pick one, and the face's screen redraws itself. Dark unless changed, including for faces made before this version. Per face rather than per browser because a face's screen is usually a TV or a tablet on the wall that nobody signs in on.

- **The Marketplace is redesigned.** A header with the title and Sources, then a bar with the search box, the Modules / Themes switch and how many items there are ("9 items available", or "2 of 9 shown" while searching). That bar stays pinned at the top as you scroll, frosted so the listings passing under it are blurred out. Each listing is now one row: its name, "by" its author and what it does on the left, its button on the right. As many columns as fit: one on a phone, two on a laptop, three on a wide screen. The page scrolls as a whole, instead of the list scrolling inside a box. A search that matches nothing says so.
- **Installed is a green button-shaped label** ("✓ Installed"), next to the plain glass Install buttons. In dark mode it's a calmer green than before; in light mode it's flat, a lighter green with white text, instead of a heavy dark green that was hard to read. The green "Go back" when adding a source follows it. Green status text and switches that are turned on keep their brighter green.
- **When the registry can't be reached**, the Marketplace says so in a red-edged box with a **Retry** button, under its usual header. A listing's own page and an author's page show the same box.
- **A listing's own page, an author's page and Sources use the same boxes as everything else.** A listing's page has the name, author and short description at the top with its button, then the longer description, then what it emits and its source side by side, then any screenshots. The small "← Marketplace" link at the top is gone; the floating back button already goes there. An author's page shows only the groups they have, with the same rows as the Marketplace. On Sources, each registry is one line, and the address box and Add source share a row.
- **The Modules / Themes switch and the location switch on Settings look the same**: the shared switch, without the separate outlined buttons the admin pages used to draw over it.

- **Every box on OmniCore's own pages is now one thing: a segment.** The same box used to be written three times under two names: `.card` in the shared theme, `.tile` in the admin pages, and another `.tile` in the wizard, each with the same colour, border and corners but slightly different padding. It's one `.segment` now, in `core/ui-theme.js`, so changing how every box looks (its colour, its corners) is one change in one file. A segment is either plain (a container) or `.segment.clickable` (the whole box is a link or button, and glows or lifts on hover).
- **Frosted glass is one setting**: `--segment-blur` in `core/ui-theme.js`. It's `none`, flat as before; set it to a blur such as `blur(0.75em)` and every segment frosts over the background. The About page's own boxes follow it too.
- **The About page's small fact boxes are called `.card`** (they were `.stat`, which sounded like a statistic). They stay in the About page's own stylesheet, so that page can still change its look on its own.
- **Padding and corner rounding are in `em`, not pixels**, everywhere in OmniCore's own pages. At the default text size nothing moves; with a larger text size set, the space around the text grows with it instead of staying the same.
- **List items have the same padding as every other box**: the faces on the welcome screen, Installed Resources, an input face's list, and the font picker's results are a few pixels taller. Marketplace listings have the same background as the other boxes now, where they used to be outlines only.

### Fixed

- **Install did nothing on an author's page.** The page had the buttons but not the script behind them. It now uses the same one as the Marketplace and a listing's own page.

### Upgrading

- **If your server was set to light, each browser starts on its device's setting once.** The old server-wide setting (`uiMode` in `data/settings.json`) isn't read any more, so every browser starts by following its device. Pick Light on Settings in each browser you want light; it stays that way from then on. An old `uiMode` left in `data/settings.json` does nothing and can stay.
- **A screen with no light/dark setting of its own follows its device too**: OmniCore's no-theme screen and input faces on a TV or tablet. Most kiosk browsers are dark or light by their system setting; if one comes up in the wrong one, open Settings in that browser once and pick it.

### Notes

- **New pieces in the shared theme, `core/ui-theme.js`**: the round light/dark switch (`.mode-switch`), the password box with its Show / Hide button (`passwordField()`), and the stylesheet carrying both palettes when a browser follows its device (dark first, light inside a `prefers-color-scheme` query, so nothing flashes on load). Every OmniCore web server reads the browser's choice once per request with `rememberUiMode`.
- **Two pieces moved into the shared theme, `core/ui-theme.js`**, so a later change of colours or style reaches every page at once: the coloured buttons (`.btn-glossy`, `-green`, `-neutral`), which lived in the admin pages, and a `.toolbar` row (a search box, a switch, a count) for any list that needs one. The green button reads its own colours (`--success-button-*`), separate from `--success`.

## v1.19.1

Update now, and every admin page in the same look

### Added

- **Update now.** When a check has found a newer OmniCore, the Updates page offers to install it straight away instead of waiting up to six hours. It asks first, in a pop-up, then follows the whole thing: downloading, restarting, and the new version coming up. It ends with "Updated to 1.19.1" or, if the new version didn't start properly, "went back to 1.19.0", and a Sign in button, since a restart signs everyone out. It's the same install the six-hourly one does, and only one can run at a time: pressing it twice, two tabs, or the timer firing mid-update all just follow the one already running. Without the Docker socket, or on a development build, the button is there but can't be pressed, with the reason under it.
- **`GET /version`** on the admin face, open without signing in: the version, a new id each time OmniCore starts, and Docker's health verdict. It's how the Updates page tells that OmniCore came back, and as what.

### Changed

- **Every page under a face is tiles now**, like Settings: a module's settings, Add a module, and Change theme were still the old plain blocks. A module's settings page has a tile for the module, one for its settings, one for the theme's settings for it ("In Windows 8"), and Save and Remove side by side. So are sign-in, "not found" and the marketplace's leftovers.
- **Removing a module from a face asks in OmniCore's own pop-up**, not the browser's grey box.
- **Room for the back button.** Set to top-left, it no longer sits on the page title: every page starts below it. At bottom-right, the last tile on a page scrolls clear of it.
- **A button that can't be pressed looks like it**: faded, no glow.
- **Signing in returns to the page you asked for**, not always to Settings.
- **A failed update rolls back sooner, and a slow one isn't mistaken for failed.** It used to wait out the full 90 seconds even after Docker had already called the new version unhealthy; it now rolls back as soon as Docker says so. The window itself is now 150 seconds, so a version that takes a little over a minute to come up gets the health checks at 90 and 120 seconds too, and it looks once more before giving up.
- **Stopping OmniCore is instant.** It ignored Docker's polite "please stop" and sat through the ten-second wait before being killed, on every stop, restart and update. An update now takes about ten seconds less.

### Fixed

- **After a self-update, `docker compose up -d` failed with "container name already in use".** The new container was made without Compose's labels, so Compose couldn't see it as its own. It now gets them, and everything else set for it in `docker-compose.yml` that used to be dropped: environment variables, other labels (a reverse proxy's, say), extra hosts, devices, limits, every network it was on, a changed command or user. The old container is removed once the new one is healthy, so only one is ever left for Compose to find. The update that brings an install _to_ 1.19.1 is still done by the older version, the old way; if `docker compose up -d` complains once after it, the one-time fix is `docker stop omnicore && docker rm omnicore && docker compose up -d` (your data is in the volumes, not the container).
- **A failed update could leave a second OmniCore container behind**, which Compose would then start in place of the real one. Everything that can fail now happens before the new container is made, and it's removed again if starting the swap fails.
- **An update failed whenever Docker Hub refused to send the helper image** ("429 Too Many Requests"). The copy already on the machine is used instead.
- **The security fix from 1.19.0 wasn't in 1.19.0.** Its `package-lock.json` still held the old `qs`, `proxy-addr` and `@grpc/grpc-js`. It's in this one.
- **The image is built from the lock file exactly** (`npm ci`), and the build fails if any dependency can't load. npm can cut an install short and still report success; that used to mean an image that couldn't start.
- **The ARM image no longer needs emulation to build.** Libraries are installed on the build machine's own CPU and copied into the ARM image; nothing runs inside it during the build. Node crashing under the emulator ("Illegal instruction") had failed the build, and setting the emulator up meant a download from Docker Hub, whose limit on anonymous downloads failed the v1.19.0 build. The publish workflow no longer sets QEMU up at all.
- **If the new version wouldn't even start, OmniCore stayed down.** The swap stopped at the first failing step, leaving the old version stopped (so Docker never restarted it, not even after a reboot). Any failure after the old version stops now puts it back, as far as the swap had got.
- **A stalled download blocked updates until a restart.** Downloads now give up after 20 minutes; nothing has been swapped by then.
- **The helper assumed Docker's socket was at `/var/run/docker.sock` on the host.** It now uses whatever OmniCore itself was given (rootless Docker and colima put it elsewhere).
- **A page on another port could press admin buttons.** The session cookie only keeps other _websites_ out; every face on the same machine counts as the same site, and dashboard faces run a theme's script. The admin face now refuses any POST that isn't sent as JSON, which a page on another port can't send without permission.
- **The theme page had no back button**, and Change theme went back two steps instead of one.

### Notes

- **When a new version is tagged but its image isn't published yet**, Update now says so instead of claiming you're up to date.
- The rollback no longer keeps the failed container as `-failed`: its last 200 log lines are copied into the helper container's log (`docker logs omnicore-updater-…`), which is kept until the next update. A successful update no longer keeps `-previous` either; the health check decides, then one container is left.
- Checked against a real Docker, through the real page in a browser: an update with Compose's labels, a second network, extra hosts and a reverse-proxy label all carried over, and `docker compose up -d` finding nothing to do afterwards; a version that wouldn't start put back in 9 seconds; an unhealthy one in 18; and Docker Hub refusing the helper image.

## v1.19.0

Notifications say where they're from, and a round of fixes

### Added

- **A source box on every notification.** A small box above the message says where it came from. OmniCore fills in the module's name; a module can pass `source` to say something more useful (ntfy shows its server, `ntfy.sh`). The space for a module icon is there, unused until modules can have one.
- **Tables in notifications.** The usual Markdown table, with bold, italic and code working inside cells. At most 6 columns and 11 rows, the header counting as one; anything past that is left off and a line under the table says how much was. Table text is half of OmniCore's font size.
- **Emoji fonts, always.** The overlay's font list always ends with the emoji fonts for Apple, Windows, Linux and Android, whatever font the install has picked. A display with none of them installed still shows boxes.
- **A notification can have no title.** It then shows just its description, in full colour. It needs a title, a description, or both.

### Changed

- **The overlay looks the same on every theme.** It used to borrow the theme's font and size, and the Default UI colours it asked for didn't exist on a theme's page, so on top of a theme it was a plain square box. It now carries OmniCore's own colours, font and font size with it. Theme faces serve OmniCore's downloaded font for this.

### Fixed

- **Security warnings in three libraries OmniCore uses**, all patched by updating them: `qs` (moderate; a crafted address could tie the server up), `proxy-addr` (critical, but only when running behind a trusted proxy, which OmniCore doesn't set up) and `@grpc/grpc-js` (high, through the Docker library; OmniCore talks to Docker over its local socket). `npm audit` now finds nothing.
- **Saving a background module's settings several times quickly could leave two copies running.** With the first copy slow to stop, a third save started its copy before the first had finished stopping. Each run now waits for every run before it.
- **A stray `null`, or a field with no key, in a module's or theme's settings file crashed things.** The settings pages wouldn't open, and the module's tile failed too. Such entries, and choices in `options` that aren't text or numbers, are now skipped with a line in the log. Applies to `settings.json`, `input.json` and `instance-settings.json`.
- **`showWhen` couldn't depend on a checkbox.** A checkbox's value is always "on", ticked or not. The settings page now compares whether it's ticked, so `{ "key": "notify", "equals": true }` works, in the admin face and the setup wizard.

### Notes

- A module that sends untitled notifications needs OmniCore 1.19.0; older versions drop them. The updated ntfy module does this and requires 1.19.0.

## v1.18.2

Notifications show up in a browser

### Changed

- **Every display showing a face now gets its notifications,** a plain browser tab included. Until now only an OmniView did, and since OmniView isn't built yet, nothing ever showed one: a background module like `ntfy` raised notifications that no screen drew. A browser now draws the same overlay as before (Markdown, the QR pane for a link, priority deciding how long it stays). Two tabs on the same face both show it.
- **Notifications held while nobody was watching** (when the install holds them) now go to the next display that opens, not only the next OmniView. The first one to connect gets them; they aren't shown again on the one after.

### Notes

- Core still records whether a display is an OmniView. When OmniView is built it'll get a kind of notification of its own, and the browser overlay will be switched off for it then.

## v1.18.1

Widget types stay on the module's side

### Changed

- **Themes no longer know anything about widget types.** 1.18.0 let a theme tag its per-tile settings (`instance-settings.json`) with widget types, so a month grid could get different size steps from an agenda list, and told the theme each tile's `widgetType`. Both are gone. A theme naming `month-view` is a theme knowing about one particular module, which is the exact line richness exists to keep. A theme sizes a tile and asks for a richness; each of the module's widget types decides what fits at that richness, the same as every module already does. A `widgets` key in a theme's settings is now ignored, and every theme field shows on every tile.
- **`/identity` no longer includes each instance's module `config`.** It carried the module's own settings to every display: which widget type it shows, and anything else, a password field included. No theme read it, and the theme guide already said not to.

### Notes

- If a theme was updated for 1.18.0 to tag its instance settings, it doesn't need undoing; the tags are just ignored.

## v1.18.0

One module, more than one way to show it

### Added

- **Widget types.** A module can now offer more than one shape for the same data: a calendar's month grid and agenda list, say. It lists them in `module.json` (`widgets`, two or more, each with an id, a name and an optional description). An instance is still just a module plus its settings; which widget type it shows is one more setting, `widgetType`, which the module reads to decide what to draw. Modules that list no widget types are untouched and look exactly as before.
- **A widget picker** at the top of an instance's settings, in the admin face and in the setup wizard's per-module step: one button per widget type, with its description underneath. The form below shows only the settings for the picked type, and switches as soon as you pick another. Only modules with a choice get the row.
- **Per-widget-type settings.** Each field in such a module's `settings.json` says which widget types it belongs to (`widgets: [ids]` or `"all"`). Values for the types not picked are kept, so switching back finds them as they were. A field that doesn't say, or says something unusable, is left out with a line in the log rather than breaking the module.
- **Themes can size each widget type differently.** A field in a theme's `instance-settings.json` can carry the same `widgets` tag, naming widget types or whole modules by id. Untagged theme fields still apply to everything, so existing themes are unaffected. `/identity` now tells a theme each instance's `widgetType` and sends it only the theme settings that fit it.
- The Modules list, and the wizard's lists, name the widget type an instance shows ("Calendar · Month View").

### Fixed

- **Settings made in the setup wizard were stored as typed, not cleaned.** A number came out as text, a checkbox could come out as the string `"true"`, and a setting the module doesn't declare was kept. The wizard now saves through the same cleaning the admin face's Save uses.
- **An empty number box was saved as 0**, in the admin face (and now would have been in the wizard). It's now left unset, so the module's default applies. Theme settings likewise.
- **"Set coordinates here" with the boxes left empty was saved as 0, 0**, a real spot in the Atlantic, in the admin face. It's now saved as manual with no coordinates, which a module receives as no location.
- **A module's or theme's name could break the setup wizard's page.** The wizard writes every installed module and theme into a script on the page, and a name containing `</script>` ended that script early. Those are now written so only the script reads them.

### Notes

- A module that uses widget types needs OmniCore 1.18.0. Set `minOmniCore` accordingly, or treat a missing `config.widgetType` as the first type.
- No published module uses widget types yet.

## v1.17.0

Richer notifications, and knowing how current everything is

### Added

- **Markdown in notifications.** A notification's description can now use a small Markdown subset: bold, italic, code, bulleted and numbered lists, and a subtitle (`#`). Core renders it (`core/markdown.js`) after escaping everything the module wrote, so no module can put its own HTML on a display. Links are deliberately not part of it, because nothing on a display can be clicked; `[text](url)` shows exactly as typed.
- **Links as QR codes.** A notification can carry `link: { url, title }`. The overlay then shows the message and, beside it, a pane with a QR code for the link, its title above and the address printed below, for a phone to pick up. On a portrait screen the pane sits underneath. Only `http` and `https` links are shown, and never one with a username and password in it. The code is drawn by Core's own QR engine, the same one behind the `qr` block.
- **Installed Resources shows how current everything is.** Each module and theme now shows its version (the date of the commit installed, since modules and themes have no version numbers of their own), when it was last updated here, and what the last check found: up to date, an update waiting (with why, usually "needs OmniCore 1.x"), or not from the Marketplace. Commit hashes are deliberately not shown. Dates are shown in the viewer's own time zone.
- **One "Check now" for every module and theme.** It checks the registry and installs whatever can be installed, then reports what it updated and what is waiting. It's the same check that already runs every six hours; pressing it while one is running joins that one instead of starting a second.
- **"Get more modules"** on the Add a module page, leading to the Marketplace. Before, there was no way there from the place you'd look for one.

### Fixed

- **A module update didn't take effect until OmniCore restarted.** Node keeps every file it has loaded, so an updated module sat on disk while the old code kept running. Installing an update now makes Node forget the old copy (including when the module's folder is a symlink, the usual way to develop one) and restarts any of the module's background instances onto the new code, old `stop` before new `start`. A new `start` that never finishes can't hold the install, or the checks after it, open: the install waits up to 15 seconds for the restart and then carries on.
- **The overlay's waiting line had no limit.** Several modules raising notifications at once could keep a display covered for an hour. At most ten now wait their turn; past that the oldest are dropped, and the next one shown says how many were skipped.
- **Times on the Updates page were in the server's time zone,** usually UTC inside a container. They're now shown in the viewer's own.

### Notes

- A skipped update was only ever written to the log. The last check's result, including what it skipped and why, is now kept in `data/update-checks.json` next to OmniCore's own, so the page can show it.
- The commit date is asked of GitHub's API at install time, best effort. If GitHub can't be reached the install still goes ahead, and the date is filled in on a later check.

## v1.16.1

### Fixed

- **An instance joining a shared connection that was already open never saw its start.** Core only reopened a shared connection when the set of interests changed or the member that opened it left. So a second instance wanting a topic already being streamed or any instance restarted by a settings change while another kept the connection open joined midway, and missed whatever the service sends only at the start of a connection. For ntfy that's the replay of recent messages, and the tile sat on "Connecting…" until something new happened to be published. A connection is now reopened whenever someone joins who wasn't there when it opened, so every member starts from the beginning. Joins only happen when an instance starts (boot, being added, a settings change), so this costs a reconnect at those moments and none otherwise. Someone leaving still never reopens it.

### Notes

- Found while building `ntfy`, the first module to use shared connections. `ntfy` needs this release, and says so in the registry.

## v1.16.0

Modules can now keep running between requests

### Added

- **Background modules.** Until now every module ran only when a display asked for its tile, answered, and stopped. A module can now say `"background": true` in its `module.json` and export a `start` (and optionally a `stop`) next to its usual function, the same way `onInput` sits next to it for input faces. Declared outright rather than guessed from whether a `start` happens to exist, so it can be read without running the module's code and shown in a marketplace listing one day, before anyone installs it. Both halves are required: the flag without a `start` is logged and the module treated as an ordinary one, and a `start` without the flag is never called.
- **`core/background.js` runs them.** One run per instance, started when OmniCore boots and when an instance is added, stopped when it's removed, and restarted with the new settings when its settings change. Changing only the label restarts nothing. Whatever `start` returns is handed back to `stop`, so a module never keeps its own list of instances. On a restart the new run's `start` waits for the old run's `stop` to finish, so the two never run side by side, and the swap on the list of what's running happens in one step, so two saves landing together can't leave a second copy behind that nothing would ever stop. Both are covered by tests.
- **`core/shared-connections.js`: one connection per server, shared.** Three instances of one module on one server open one connection between them, not three, which matters on the modest machine a home server usually is. An instance joins with a `key` (the server) and an `interest` (a topic); Core calls the module's own `open` with every interest at once, reopens it when the set changes, closes it when the last instance leaves, and reconnects after a drop with a doubling wait capped at a minute. The connection is opened by the most recently joined instance's `open`, and reopened when that instance leaves, so changing a password takes effect even when the topics stay the same. A burst of joins on boot settles into one open. Core owns the bookkeeping and knows no protocol: two different modules never share, even to the same server. Built generic on purpose.
- **`omni.notify()`**, for background runs only. The notification system shipped in v1.14.0 with nothing able to call it; this is the first way in. Not on a tile call's `omni`, since a tile runs on every poll and would raise the same notification every few seconds.
- **`omni.memory`**, an in-memory scratch space per instance, shared between its tile function and its background run how what the background half heard reaches the tile. Not on disk: a message stream would otherwise be written out on every message, for data that's caught up again from the server on the next start anyway. Gone on restart, and when the instance is removed.
- **`omni.signal`**, aborted when an instance stops. Pass it to a `fetch` and that request ends on its own.

### Changed

- **An unhandled promise rejection is now logged instead of stopping OmniCore.** Background code runs its own callbacks long after Core has handed over control, where nothing of Core's is waiting to catch anything, and one forgotten `.catch()` in one module shouldn't blank every display in the house. A plain uncaught exception still stops the process, deliberately: at that point nothing can say what state things were left in.

### Notes

- **Core cleans up after a stopped instance by itself**: its signal is aborted, every shared connection it joined is left, and `notify`, `connections.join` and writes to `memory` and `storage` do nothing from then on so a timer firing one last time can't recreate data that removing the instance just deleted. `stop` is only needed for things a module set up entirely on its own, like a `setInterval`.
- **A module that fails to start costs only its background work.** Its tile still renders, and it gets another try the next time its face changes or OmniCore restarts never in a loop.
- **A module using any of this needs `minOmniCore: "1.16.0"`** in its registry entry. An older OmniCore ignores the flag and only ever calls the tile function.
- Nothing ships using it yet. `ntfy` is next.

## v1.15.0

A new block type for things meant to be scanned and the first one where OmniCore draws the content itself rather than only passing it along.

### Added

- **A new `qr` block type**: `{ type: "qr", value, label }`. A module says what the code should hold a link, usually and optionally what scanning it does. It never builds the code itself: encoding a QR code is identical for every module and fiddly enough (error correction, masking, picking the smallest size the data fits) that nobody should write it twice, so OmniCore does it on the way out and hands the theme a ready-made `svg` beside the `value`.
- **`core/qr.js`, Core's own QR engine**, deliberately separate from the Content Contract plumbing so anything else in Core that wants a scannable code on a screen can call it directly. Built on `qrcode-generator` one small dependency with no dependencies of its own which does the encoding; turning the result into SVG is Core's. Neighbouring squares are merged into single rectangles, so a typical link comes out around 2.5 KB rather than hundreds of separate shapes, and finished drawings are remembered by value, since a tile asks for the same code on every poll and the machine this runs on isn't fast.
- **Text is encoded as UTF-8.** The library's default reads one byte per character, which turns a Bangla name or an emoji into a code that scans as garbage. Checked end to end before release: Bangla, emoji, plain links, and a 1,200-character value were all rendered in Chromium, screenshotted, and decoded back to exactly what went in.

### Security

- **`svg` is only ever OmniCore's.** A theme inserts it into its page as raw markup, so any `svg` a module sends is discarded and replaced otherwise a module could put whatever HTML it liked on somebody's dashboard. Core's drawing is built from the encoder's grid of squares alone, and the module's text never appears inside it, not even as a title or accessibility label. Both halves are covered by tests, one of them over real HTTP.

### Notes

- **Black on white, with a four-square border, whatever the theme looks like.** Many scanner apps can't read an inverted code, and all of them need that blank margin to find the edges. A theme can restyle it through `.omni-qr-dark` and `.omni-qr-light`, but the default is the one that scans.
- **A value too big for any QR code** (past roughly 2,300 characters) gets `svg: null` rather than an error. The block still arrives, and its `text` still carries the value.
- **A theme that doesn't know `qr` yet shows its `text` instead**: the value, or `label: value`. For a link that's genuinely usable somebody can type it in and it's the same fallback that let `event` ship in v1.13.0 without breaking a single installed theme.
- Nothing emits `qr` yet. `ntfy` will, for scan-to-subscribe.

## v1.14.1

### Fixed

- **A symlinked theme was invisible to OmniCore**, so a face reported "no theme is installed" while the theme sat in `themes/` the whole time. `listThemes()` only counted an entry that `isDirectory()` reported true for, and Node deliberately reports a symlink as neither a file nor a directory it does not follow the link just to answer that. `listModules()` has resolved symlinks from the start; themes never got the same treatment. Since linking a repo into `themes/` or `modules/` is the local development setup `Building modules.md` actually documents, anyone following it found their modules listed and their theme missing, with nothing anywhere explaining the difference. A dangling link, or one pointing at a plain file, is still excluded exactly as it would be with no symlink involved.

## v1.14.0

Notifications: a message that appears over whatever a display is showing, holds, and goes away again.

### Added

- **Notifications are Core's, not a theme's.** Everything else on screen travels under the Content Contract, where a module says what it has and a theme decides how it looks. This deliberately breaks that rule, for the same reason the reload-on-change script does: a theme that forgot to implement it, or implemented it badly, would be a theme that silently swallows the one message somebody actually needed to see. The overlay's shape, timing and animation are all Core's, and no theme has to know it exists.
- **Five priorities, five durations.** 1 holds for 10 seconds, 2 for 15, 3 for 30, 4 for 45, 5 for a minute. A more urgent message is not louder or bigger, it simply stays long enough that somebody walking past has a chance to read it everything else about it is identical, so priority never becomes a way to shout. An unrecognised priority becomes 3 rather than failing, since a notification that didn't show because its priority said "high" is worse than one that showed for thirty seconds.
- **Only an OmniView ever sees one.** A display says what it is when it connects to `/events`; OmniView announces itself, an ordinary browser tab doesn't, and never thinks to. So a face opened in a normal browser receives nothing not because Core checks and refuses, but because a plain browser never asks. Notification settings are gated the same way and answer 404 to anything else, since a setting visible somewhere it cannot apply is worse than one that isn't there.
- **Nothing runs while nobody is watching.** A module only runs when something asks it to, and a sleeping OmniView asks for nothing, so notifications stop happening on their own no scheduler to pause and nothing to switch off. What happens to one raised in the meantime is a setting: dropped by default, since arriving to twenty stale notifications from overnight is worse than having missed them, or held for the next OmniView that connects, up to a ceiling so a module stuck in a loop cannot fill anything.
- **The overlay is built from the Default UI's own tokens**, including the same draining amber lamp the welcome face's auto-advance timer uses. "Time is running out on this thing on screen" already had a look in OmniCore and should not grow a second one. Bottom-left, which the back button setting has always reserved for exactly this. Reduced-motion is honoured: the notification still arrives, holds and leaves, only the scaling stops.

### Notes

- OmniView does not exist yet, so this is Core's half of a contract rather than something testable end to end today. The overlay renders on the fallback page, which is what makes it visible at all for now.
- Queued rather than stacked. Two notifications on top of each other is two nobody reads.

## v1.13.1

Themes can now tell a genuinely new reading apart from the same one arriving again without giving up anything for themes that don't know how.

### Added

- **Content tagging on `/api/<instanceId>`.** Every response carries an `ETag` standing for what the tile is showing. A face polls every few seconds forever and most answers are identical to the last one; until now nothing in the response said so, and each theme had to work it out for itself by diffing its own rendered output. Matters most for a theme that animates on new data flipping a tile, sliding a number where every poll would otherwise look like a change worth animating.
- **`304 Not Modified`, but only when asked for.** Send `If-None-Match` and OmniCore skips the body entirely. Send nothing and you get the full `200` you always got. That opt-in is deliberate: a theme written before this existed reasonably treats a non-OK response as a dead tile, so an uninvited `304` would blank a tile whose data was fine. Every theme currently in the wild is such a theme, `windows8` included.

### Fixed

- **The smoke suite failed for anyone developing a module the documented way.** Its precondition test checked the repo's own `modules/` folder to decide whether anything needed installing, but the suite runs against a temporary directory instead. Those are normally the same shape the repo's copy is empty and gitignored so looking at the wrong one went unnoticed for a long time. Symlink a module repo into `modules/` to work on it, which is the local setup `Building modules.md` describes, and that folder looks populated: the test concludes there's nothing to install, the temp directory it actually reads from stays empty, the wizard finds no installed modules and silently drops the instance it was asked to create, and four tests downstream fail on a face with nothing on it. It now checks the directory the suite actually uses.

### Notes

- The tag excludes `updated`, which is a fresh timestamp on every call by design including it would make every tag unique and the whole feature pointless for exactly the modules that poll fastest.
- The tag is computed before image proxying. Proxying rewrites an image URL to a stable `/api/<instance>/image/<n>` path that stays identical even when the picture behind it changes, so tagging the proxied form would have reported "nothing changed" every time Bing published a new wallpaper.
- This saves bytes on the wire and gives themes a change signal. It does **not** skip running the module OmniCore still has to call it to find out whether anything changed.

## v1.13.0

First release with a block type for calendar data and a matching decision that OmniCore has no opinion on what a calendar looks like.

### Added

- **A new `event` block type**: `{ type: "event", start, end, summary }`, for modules that read calendars. A module reports raw events only, inside whatever window it reads no notion of "today", no grid, no week or month because it can't know whether the display is drawing a month grid, a week strip, or an agenda list, and the theme already knows the device's own date. Which events actually belong on screen stays entirely the theme's decision.
- **`start` and `end` carry their own timezone signal.** A full ISO instant is a specific moment; a bare `YYYY-MM-DD` is a whole calendar day with no time or timezone attached at all what an all-day event genuinely is. The shape of the string says which one it is, so there's no separate `allDay` flag for a module and a theme to keep in sync with each other.
- A theme that hasn't been updated to draw `event` blocks isn't left with nothing: it falls back to a plain readable line the same way every other block type does, e.g. "Sep 20 – Sep 22 Eid holiday".

## v1.12.3

Finishes moving the admin face onto the bento layout introduced in v1.12.0, and fixes several real bugs found in the process.

### Added

- The wizard's Add Modules and Theme steps now link out to Marketplace directly, since an install with no resources yet the normal first run previously left both steps with an empty list and no way out.
- Every remaining admin page still built on the pre-bento .panel layout is now on bento and tile: the per-face Theme, Modules, and detail pages, the Faces list, Installed Resources, and Updates.

### Fixed

- A list holding more content than its max-height squeezed every row below its own content height instead of scrolling, since flex children shrink by default. This was clipping every row's text on the per-face Modules page.
- The Installed Resources page's back button did nothing when reached from the About face, since the script calling faceUrl() was missing the helper that defines it.
- The wizard's bare root (port 3999 with no path) was a dead "Cannot GET /"; it now redirects to /faces/new.

## v1.12.2

Polish for the wizard rebuild that shipped in v1.12.0.

### Fixed

- A large gap between a step's content and the navigation dock, caused by the status line reserving space for an error message on top of spacing the layout already provided elsewhere it now collapses to nothing when there's nothing to say, and is only ever as tall as its own text otherwise.
- Cancel pointed at the wizard's own root, which has no route at all, the same class of dead link diagnosed earlier for the About face. It now goes to the admin face's Faces list.
- Available modules had a glow on hover but no coloured background or border, unlike On this face, which had all three. Both now use the identical treatment, green for adding a module and red for removing one.

## v1.12.1

The v1.12.0 tag went out with a stale package.json version and no changelog entry of its own, so this corrects both. See v1.12.0 below for what that release actually shipped nothing here beyond the correction itself.

## v1.12.0

Settings and the setup wizard both rebuilt, and brought onto one shared component library rather than two separate ones.

### Added

- **Settings is now a grid of tiles rather than one long column**, everything on one screen with nothing behind a tab or a scroll. Location Service, Appearance Mode, Back Button Position, Text Size and the font picker each get their own tile; landscape switches to a wider grid on screen orientation rather than a pixel threshold, since a phone can report more CSS pixels than an older desktop monitor.
- **The font picker and manual location entry now open in floating panels** instead of expanding inside their tiles, so a long list of search results can't shove the rest of the layout around. Font search results render live in their own real typeface, fetched from Google for the results actually shown safe since the search itself is already an online-only action, and separate from the guarantee that the one font someone actually installs works with no internet afterward.
- **The version tile links through to a real Updates page**, showing what's running, when it was last checked, when it started, and release notes for both the running and offered versions. A manual check only ever checks; applying an update stays the scheduler's job, so no button anywhere can swap a container mid-click. A failed check is reported as a failure, never as if everything were up to date.
- **The resource update check shows real progress** instead of running silently for thirty seconds: a live countdown for the deliberate startup delay, a spinner during the registry fetch, and a genuine per-item bar when something is actually being installed.
- **The setup wizard is rebuilt on the same shared components as Settings**, closing out something flagged as future work back when the wizard was first split onto its own port. Its own ~300-line stylesheet is gone. The module picker and per-module settings steps now split the screen in two and divide by orientation vertically in landscape, horizontally in portrait filling the space rather than sizing to content, since a wizard step is one task to focus on rather than a page to scan. Long lists inside them scroll within their own space instead of growing the whole page.
- **A capsule navigation dock** for the wizard's Cancel/Back/Next/Finish, replacing separate buttons: one continuous pill, a fixed width so the page doesn't shift underfoot between steps, with Back hidden rather than shown disabled on the first step.

### Fixed

- A stale duplicate `.glass` rule in admin-face.js, left over from before the shared component library existed, was silently overriding the real one and forcing every button to full width.
- The corner-position picker used a flat black background regardless of theme, which read fine in dark mode by accident and as a muddy, disabled-looking patch in light mode.
- The version pill's text was inheriting the browser's native button colour rather than the theme's, readable in light mode only by coincidence.
- The update-available indicator dot rendered unconditionally; only the text next to it was ever actually conditional on an update existing.
- The test suite could silently write real faces and modules into local project folders instead of its own sandbox, which happened more than once during this work.

## v1.11.1

Small fix for the About face. Neither the back button nor the version tile worked at all. The script wiring both up ran before the back button existed in the page, since it sat above the button in the HTML; the resulting error on its first line silently killed the rest of the script, including the version tile's own listener right below it. Fixed by putting the button before the script, with a defensive null check added as a second line of defence against the same class of mistake recurring.

## v1.11.0

The About face became what it should be: the centre of the ecosystem rather than a placeholder.

### Added

- **Real system facts on the About face.** Health, OmniCore version, how many resources are installed, how many dashboards exist, the host OS, and the container runtime (correctly reporting Podman when that is what is actually there, rather than assuming Docker). Every one of them fails soft: a fact OmniCore cannot read leaves its tile out entirely rather than showing a blank, since a blank says nothing useful and an empty tile is a lie.
- **A stylesheet as a real file.** `core/about-face.css`, served at `/about.css`, so this page's look can be changed without touching any JavaScript. Landscape is the same elements given room once there is any, not a second design.
- **The Omnia wordmark in Adamina**, fixed rather than following the UI font setting, because a wordmark that changes typeface is not a wordmark. Downloaded once and served locally like every other font here, so it works with no internet; falls back to a system serif until then, which still reads correctly.
- A Donate button, present but inert for now.

### Changed

- The plain "Back to Settings" button is now the same floating back button used everywhere else, wired with the cross-port helper since this face lives on its own port.
- The version reads as "1.11.0" rather than "v1.11.0" under an "OmniCore" label, since the label already says what the number belongs to.

### Fixed

- Comments across four files said OmniVision where they meant OmniView. OmniVision is the ecosystem's camera and sensor layer; OmniView is the display client that reads the face registry. Corrected everywhere, including the test suite.
- `package.json` still said 1.10.0 after v1.10.1 was tagged; the patch bump never made it into the file.

## v1.10.0

### Added

- **An About face, on port 1303.** Deliberately its own face rather than a route on the admin face: it holds no state and needs no configuration, and requiring a login to read what OmniCore even is would be a strange requirement for exactly the page meant to answer that for someone who hasn't set an account up yet. Unauthenticated, same trust model as the welcome face. Shows the running version, links to the real repo, and links back to Settings using the same cross-port trick the setup wizard already relies on, since it lives on a completely different port.
- The Settings page's About button is enabled now instead of disabled.

## v1.9.1

Small addition, mostly to make the next self-update test actually visible: OmniCore now shows its own version at the bottom of Settings. Nothing anywhere previously surfaced which version was actually running short of checking Docker directly.

## v1.9.0

Groundwork for actually leaving OmniCore running unattended.

### Added

- **A smoke test suite that gates publishing.** Nothing reaches GHCR unless 23 tests pass first, which matters because every install with auto-update on would pull a broken release down within six hours with nobody watching. Real HTTP against real running servers rather than checks that each file merely loads: the Installed Resources crash that prompted this only threw once the route actually ran. Reintroducing that exact bug was used to confirm the gate genuinely fails rather than being decorative. No new dependencies; Node 22's built-in test runner.
- **The registry install path is now tested end to end** for the first time. Every module and theme in the registry is downloaded and installed, then one is actually run. Every previous development session used the local symlink workflow, so marketplace.js's real download-extract-install code had never been exercised.
- **`GET /health` on the welcome face, and a real Docker HEALTHCHECK.** Deliberately a capability check, not just "the process answered": it reads the faces store, so a running-but-broken OmniCore reports unhealthy. This closes a real gap, since `restart: unless-stopped` only fires when a process genuinely dies and never notices one that is hung but alive.
- **Self-update now rolls itself back.** After swapping in a new version, the helper container watches Docker's own health status for 90 seconds. If the new version never reports healthy, it puts the previous one back automatically and parks the failed container under a `-failed` name for investigation. Previously a swap that half-worked could leave OmniCore down with nothing bringing it back, and rollback was a manual command someone had to know to run.

### Notes

- An image with no healthcheck at all is accepted rather than rolled back. An older OmniCore predating this release is not a broken one, and rolling back every such update would be worse than the problem it solves.
- Helper containers are no longer auto-removed. When an update goes wrong their logs are the only record of what happened, and they would otherwise vanish exactly when they are most needed. They are cleaned up on the following update instead.
- The test suite reaches the real registry over the network. A GitHub or registry outage can therefore block a good release, which is an accepted tradeoff: a local fixture would only prove the fixture works, not the actual install path.

## v1.8.0

Settings > Appearance. Everything built over the last four releases is finally reachable.

### Added

- **An Appearance page** in Settings, controlling how OmniCore's own screens look: light or dark, text size, which corner the back button sits in, and which font to use. Dashboard faces are deliberately untouched by all of it, since their appearance belongs to whichever theme they run.
- **A font picker.** Search Google Fonts, click one, and it downloads and applies. There is also a way back to the system font, which deletes the downloaded file rather than leaving it as dead weight.
- Every change saves and applies immediately, because the page you are looking at is the thing being changed; seeing the new setting is the confirmation.

### Notes

- Text size is clamped between 12 and 24 pixels on the way in. The value goes straight into a CSS declaration, and an absurd number would make the admin UI unusable to fix itself with.
- Settings are saved as a patch of only what changed, so two settings changed in quick succession cannot clobber each other.
- Font search is debounced. A request per keystroke would hammer the catalogue for results nobody has finished asking for.

## v1.7.1

Font support for OmniCore's own UI. No picker yet, that lands next; this is the machinery under it.

### Added

- **Google Fonts, downloaded rather than linked.** Picking a font fetches it once and stores it in `data/`, and every page serves it from its own origin at `/ui-font.woff2`. Nothing is ever requested from Google's CDN when a page renders. Two reasons: the admin UI has to work with no internet, since the screen you use to fix a broken network should not itself need the network; and a CDN link would tell Google who is looking and from where on every single page load, which is the same reason the image proxy already exists.
- **No API key.** Both endpoints used are the keyless ones Google's own font picker calls from a browser, consistent with how `weather` uses Open-Meteo.
- **`GET /fonts/search`, `POST /fonts`, `DELETE /fonts`** on the admin face. A search that cannot reach Google returns an error rather than an empty list, since an empty list reads as "no font matches that" and sends someone hunting for a typo that is not there.

### Notes

- Only the regular weight is downloaded. The UI uses one weight throughout, and pulling every weight of a large family would mean megabytes of glyphs nothing renders.
- Google serves woff2 only to callers it believes can handle it, decided from the User-Agent, so the request identifies as a current browser. Asking as anything older returns TTF, several times the size for the same glyphs.

## v1.7.0

The setup wizard moved to its own face, and the welcome face became a pure picker.

### Added

- **Face:3999, the setup wizard.** It used to share port 4000 with the face picker. Splitting it out is what lets 4000 be safe to leave open on a wall display or hand to OmniVision: nothing on 4000 can create, change, or delete anything any more. Reached from Settings > Faces > Create a new face. Looks exactly as it did before; this split is about routing, not appearance.
- **Auto-advance on the welcome face.** Visiting 4000 now does one of three things. With no faces at all it goes straight to the wizard rather than showing an empty picker. With exactly one face it shows the picker and starts a 30 second timer to that face, since there was never a real choice to make. With several it shows the list and no timer, because there is nothing safe to guess at.
- **The timer is a small amber lamp under a domed glass lens**, fixed bottom left, draining like a pie chart losing its slice so the redirect is never a surprise. Any interaction at all cancels it, since someone who touched the screen is deciding for themselves. The floating back button deliberately never offers bottom left, so the two can never collide.

### Changed

- Port 3999 is now exposed in both compose files.
- The admin face's Faces page links to the wizard, and no longer tells anyone to go to port 4000 to create a face, which stopped being true in this release.

## v1.6.2

Second stage of the Default UI refactor. Still no visible change for anyone using OmniCore today, on purpose.

### Changed

- **The admin face now draws from the shared stylesheet.** Its own 405 line stylesheet had every colour hardcoded; all of them are now CSS variables, so light mode reaches the admin UI rather than stopping at the two small pages converted last time. Semantic colours (the reds for warnings, greens for success, greys for disabled buttons) became real variables too, with genuinely different values per mode: the same red that reads clearly on black is far too pale to read on a near white page.
- **A floating back button on every admin screen that has somewhere to go.** Eleven screens got one, each pointing at its actual parent rather than relying on browser history. The settings home and the sign in screen deliberately have none, since there is nothing above them. Its corner follows the `backButtonCorner` setting.

## v1.6.1

First stage of the Default UI refactor (docs/planning/default-ui-architecture.md, not in this repo). No visible change yet, on purpose, see below.

### Added

- **`core/ui-theme.js`.** One shared stylesheet for every page OmniCore renders itself, replacing four separate hand-written copies of the same black background and glass button look that had already drifted apart from each other. Dark and light palettes, both fully driven by CSS custom properties. A downloaded font gets served locally at `/ui-font.woff2` rather than fetched from Google's CDN on every page load, so the admin UI stays usable without live internet.
- **Four new settings**, defaults only for now: `uiMode`, `uiFontFamily`, `uiFontSize`, `backButtonCorner`. No settings UI exists yet to change them; that's a later stage.

### Changed

- `fallback-page.js` and `input-face-page.js` now draw from `ui-theme.js` instead of carrying their own CSS. Verified end to end afterward, not just that they still compile: dark mode glows on card hover, light mode zooms instead, and a real tap plus a real number submission on an input face both still reach storage correctly.

## v1.6.0

Input faces can now take a number! Not just a tap,

### Added

- **The `number` control type.** A module's `input.json` can now declare a number field alongside (or instead of) a button. Each number control gets its own submit rather than one shared across the page: two number controls mean two independent facts, and pairing each with its own button keeps which-value-goes-where obvious. `onInput` receives `{ key, value }` for these, still just `{ key }` for a button. An empty or non-numeric field submits nothing at all, since that's a slip rather than an event worth recording.

### Fixed

- A symlinked module (the normal setup for developing one locally against a separate repo, like Omnia-Essentials) never showed up in the "add a module" list. Node's own Dirent type reports a symlink as neither a directory nor a file, and the module list only checked for a directory. Fixed: a symlink now gets resolved and included if it actually points at a real folder, and correctly excluded if it's broken or points at a plain file instead.

## v1.5.0

OmniCore now knows what time it is, on its own! The missing piece before any Clock module can be built against it rather than reaching for `Date` directly.

### Added

- **`omni.time()`.** One place establishing what time OmniCore thinks it is: a raw instant plus this machine's own resolved IANA zone, the same reasoning `location-service.js` already follows for location. Infrastructure, not a module: no settings, no marketplace listing, nothing shows on any dashboard just because this exists.
- **`GET /time` on every dashboard face.** The same snapshot, reachable by a theme directly with no module in between, for ambient chrome a theme wants to own itself (a corner clock baked into the theme's own markup, say).
- **Every building guide covers this now.** `Architecture.md`, `Building modules.md`, and `Building theme.md` all document `omni.time()` and `GET /time`, including, in the theme guide specifically, how to actually tick a `time` block forward locally between polls, since nothing on the server keeps it running for you.

## v1.4.0

Modules can now remember things and take physical input, built in core ahead of the module itself.

### Added

- **`omni.storage`.** A module instance can now write, not just read: one JSON file per instance, whole-file-in, whole-file-out, isolated so an instance can never reach another's data. Nothing before this let a module remember anything across calls at runtime.
- **Input faces.** A module declares a physical control (a button, for now) in a new `input.json`, and gets its own port (`5001+`) rendered entirely by OmniCore itself, a plain page with no theme involved, ever. A tap reaches the module through a new `onInput` export, the same way a display call reaches its existing one.
- **The `time` and `graphdata` block types.** `time` carries one instant plus a `kind` (`clock` ships now; `countdown`, `stopwatch`, `position` are reserved shape for later). `graphdata` carries a plain series of points, with no `kind` split, since bar/line/dot is purely a theme's rendering choice over the same data.

### Fixed

- Two instances of the same module created in the same batch (the setup wizard bundling several at once) could be handed the same input-face port. Port assignment within one batch now accounts for ports already claimed earlier in that same batch, not just what's already on disk.

## v1.3.0

OmniCore can now update itself.

### Added

- **Self-update.** Every six hours, OmniCore checks whether a newer release exists on the same major version line and, if the Docker socket is available, pulls and applies it automatically, recreating its own container with the new image using the same ports, same data, and same restart policy.
- **A one-command rollback.** The container being replaced isn't deleted; it's stopped and kept under a different name. If an update ever turns out bad, `docker start omnicore-previous` (then removing the broken one) undoes it without reaching for a backup.
- **Checking for an update never requires the socket, applying one does.** Someone who removed the `docker.sock` line from `docker-compose.yml` still gets told a new version exists in the logs; OmniCore just can't act on it for them, exactly as promised when that line was introduced.

### Security

- Applying an update launches a short-lived helper container (the official `docker:cli` image) with its own socket access, because a container cannot safely stop and replace itself from the inside; it would be killed partway through its own first step. The helper exists only to run three commands and removes itself immediately after.

## v1.2.0

Installed modules and themes can now update themselves.

### Added

- **`minOmniCore`.** A registry entry can now declare the oldest OmniCore it actually works on. Nothing gets a version number of its own: the commit already pinned in `ref` is the version, and pointing `ref` at a new commit is how an update ships. `minOmniCore` only answers the narrower question of what a given commit needs to run. Declaring too low a floor is the one way this can go wrong: it means an update that assumes a newer OmniCore reaches an install that can't actually support it.
- **OmniCore remembers what it installed.** Until now, whether something was "installed" was decided purely by a folder existing, with no record of which commit was actually inside it. A new local record fixes that, which is what makes "has the registry moved past what I have?" answerable for the first time.
- **Silent updates.** Every six hours (and once, thirty seconds after startup), OmniCore compares what's installed against the registry and quietly installs anything newer that its `minOmniCore` allows. Anything the running OmniCore doesn't meet the floor for is left alone rather than forced on, which is what `minOmniCore` is actually for.

### Changed

- Installing or updating a module or theme now checks `minOmniCore` first and refuses outright if this OmniCore is too old, rather than installing something that might not work.

## v1.1.0

Installing OmniCore no longer means building it yourself.

> **Still no auto-update.** This release lays the groundwork for it (published images, a version each install can actually report), but OmniCore does not yet update itself or check whether it is out of date. That lands next. What changes today is that a future update will have somewhere to arrive from.

### Added

- **Published images.** Every tagged release is now built and pushed to GitHub's container registry automatically, for both 64-bit PCs and ARM boards like the Raspberry Pi. Installing is now a download rather than a build, which takes the slowest and most failure-prone step out of a first-time setup entirely.
- **A version each install knows about itself.** The release tag is baked into the image at build time and readable at runtime. Until now a running OmniCore had no idea which version it was; it could only read what the source _claimed_, which says nothing about what was actually built. Answering "am I out of date?" is impossible without this, so it comes first.
- **A separate development setup.** `docker-compose.dev.yml` builds from local source with its own storage, so working on OmniCore can't disturb a real install running on the same machine. Local builds report their version as `dev` rather than impersonating a release.

### Changed

- **The default install pulls instead of builds.** `docker-compose.yml` now fetches a published image, pinned to the major version line: bug fixes and new features arrive on their own, but a version 2 (which by definition may break existing dashboards) never arrives without someone deciding it should. Pin an exact version instead if you would rather nothing move at all.
- **The default install can update itself.** The compose file grants OmniCore access to Docker's control socket, which is what allows a container to replace its own image. Removing that single line leaves OmniCore fully working; it simply reports available updates instead of applying them, and you update by hand.

### Security

- Granting Docker socket access is effectively granting root on the host machine. That is a real cost, taken deliberately: OmniCore is heading toward shipping as its own system image, where this level of control is the norm rather than an exception. Anyone uncomfortable with that tradeoff can delete one line and lose nothing but the automatic part of updating.

## v1.0.0

First release meant for actual use, not just active development.

> **Early software.** The architecture is settled enough to build on, not enough to promise it won't change. There is no auto-update path yet: a future breaking change means reinstalling by hand, not a silent upgrade. If that's a dealbreaker for your use case, wait for a later release; if you're fine with that tradeoff, this is genuinely usable today.

### Added

- **User-orderable content.** A new `priority` settings field type lets someone reorder what a module shows, instead of the module author deciding once for everyone. Modules with distinct fields (weather, disk space, system stats) use it directly; modules that emit a list of like rows (calendar, Docker, notifications) scale row count with richness instead, since there's nothing to reorder.
- **The Marketplace.** Browse, search, and install modules and themes from a reviewed registry, right from the admin face. Installs download one pinned commit, never a branch, so reviewed-safe code can't change under anyone after the fact. Multiple registry sources are supported, with a deliberately serious warning before adding a third-party one.
- **Detail pages and author pages.** Each module and theme gets its own page (full description, what it emits, source, screenshots; schema built, empty for now) fetched from the module's own manifest at the exact pinned commit, escaped throughout. Author pages group everything one person has published.
- **The `omni` module API.** Modules no longer `require()` into `core/`. Everything they may use (network fetching, the richness helpers) arrives as one object handed to them. This is what makes future sandboxing possible without rewriting every module.
- OmniCore now ships bare. The 8 original modules and the `windows8` theme moved to their own repo, installed like anything else through the Marketplace.
- **Docker packaging.** `docker compose up` is now a real install path for someone with no programming background: Docker Desktop, one command, done. The README leads with this instead of source-build instructions.

### Fixed

- A block that paired a name with a value (`{ type: "pair", label, value }`) could have its label silently folded into the value string by a module trying to match one theme's look. Labels and values are now always sent separately; a theme decides what to do with each.
- A downloaded archive's extraction only checked that an entry's _path_ stayed inside the install folder, missing that a symlink can have a perfectly safe path while pointing somewhere else on the machine entirely. Found by deliberately building a malicious archive and attacking the installer with it. Fixed: only plain files and directories survive extraction.
- Moving a staged download into its final folder with `fs.rename()` failed with `EXDEV` whenever the OS temp directory and the project lived on different filesystems, true in some real environments though not the one this was built in. Falls back to copy-then-delete.
- The image proxy's `remember`/`lookup` functions silently took two positional arguments where the code calling them assumed one opaque key, caught by testing the marketplace screenshot proxy end to end rather than trusting the function's own comment.

### Security

- Every field fetched from an unreviewed `module.json`/`theme.json` is escaped before it can reach HTML, verified by rendering a real page with a deliberately malicious payload (a live `<script>` tag) and confirming it never executes.
- Screenshot images are proxied through OmniCore's own server rather than loaded directly, so viewing the Marketplace never leaks a visitor's IP to a third party the way a bare `<img src>` would.
- A screenshot's "shown in this theme" field is a bare theme id, built into a link server-side, never a URL an unreviewed author controls.
