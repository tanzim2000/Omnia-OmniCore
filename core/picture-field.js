// core/picture-field.js
// The picture setting (unreleased, after 2.0.2): a picture of your own,
// uploaded from a face's theme page, which OmniCore keeps and hands to
// the theme. Tessera's "Your own picture" wallpaper is one.
//
//     {
//         "key": "wallpaperPicture",
//         "label": "Your picture",
//         "type": "picture"
//     }
//
// Only a theme's own settings (settings.json) can have one, for now: a
// module's settings, or a theme's per-widget settings, skip it with a
// line in the log (schema-fields.js).
//
// WHAT THE THEME GETS
//
// The picture's address on the face's own server, "/theme-picture/<name>",
// to put in an <img> or a CSS url() as it is; or "" when none has been
// picked (or it's gone). JPEG, PNG and WebP pictures are taken, up to
// MAX_BYTES. GIFs and videos aren't: a theme expects a picture here.
//
// HOW IT'S KEPT
//
// Like the Settings background (backdrop.js): the file in a folder of its
// own (data/theme-pictures), under a new random name each time, which is
// what the face's settings keep. A new picture is a new name, so the face
// can tell its browser to keep one forever.
//
// A picture is deleted once nothing uses it any more: when the setting is
// cleared or given another picture (Save), and when its face is deleted.
// One uploaded and never saved (a page closed before Save) is deleted an
// hour later, the next time anything is tidied.
//
// HOW IT'S DRAWN
//
// On a face's theme page: the picture small, in the shape of a screen, or
// "No picture yet", with Choose a picture and Remove. Choosing sends the
// file straight away (POST /faces/:id/theme/picture), so the preview can
// show it at once; nothing changes on the face until Save. In the
// wizard, which can't take a file, it says where to pick one later.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const paths = require("./paths");

// Big enough for a photo from any phone, small enough to stay quick
const MAX_BYTES = 20 * 1024 * 1024;

// An upload that was never saved is kept this long, then deleted
const UNSAVED_MS = 60 * 60 * 1000;

// Names this file writes, and the only ones it will serve or delete
const NAME = /^picture-[0-9a-f]{12}\.(jpg|png|webp)$/;

// Where the theme finds one, on its face's own server
const URL_PREFIX = "/theme-picture/";

function folder() {
	return path.join(paths.dataDir(), "theme-pictures");
}

// What kind of picture, from its first bytes: JPEG, PNG or WebP, or null
function sniff(buffer) {
	const { sniff: sniffFile } = require("./backdrop");
	const found = sniffFile(buffer);
	if (!found || found.kind !== "picture" || found.type === "image/gif") return null;
	return found;
}

// A picture someone picked. Kept straight away (a pending one is simply
// one no face uses yet). Returns { name, url } or { error }.
function receive(buffer) {
	if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
		return { error: "Nothing arrived." };
	}

	if (buffer.length > MAX_BYTES) {
		return { error: "That picture is bigger than 20 MB." };
	}

	const found = sniff(buffer);
	if (!found) {
		return { error: "That isn't a picture OmniCore can use here. JPEG, PNG and WebP work." };
	}

	fs.mkdirSync(folder(), { recursive: true });
	const name = `picture-${crypto.randomBytes(6).toString("hex")}.${found.ext}`;
	fs.writeFileSync(path.join(folder(), name), buffer);

	// A good moment to clear away old uploads nobody saved
	removeUnused();

	return { name, url: URL_PREFIX + name };
}

// The file's name from what a form or a file holds: the name itself, or
// the address the theme was given ("/theme-picture/<name>"). Null when
// it's neither, or the file isn't there any more.
function pictureName(value) {
	if (typeof value !== "string" || !value) return null;
	const name = value.startsWith(URL_PREFIX) ? value.slice(URL_PREFIX.length) : value;
	if (!NAME.test(name)) return null;
	return fs.existsSync(path.join(folder(), name)) ? name : null;
}

// What the theme is handed for a stored value: the address, or ""
function pictureValue(stored) {
	const name = pictureName(stored);
	return name ? URL_PREFIX + name : "";
}

// Every picture a face's settings name, for any of its themes. Read off
// the values themselves (anything shaped like one of these names), so a
// theme that has since been removed still keeps its pictures until its
// face is deleted.
function namesUsed(faces) {
	const used = new Set();

	for (const face of faces || []) {
		for (const config of Object.values((face && face.themeConfigs) || {})) {
			for (const value of Object.values(config || {})) {
				const name = typeof value === "string" ? pictureName(value) || (NAME.test(value) ? value : null) : null;
				if (name) used.add(name);
			}
		}
	}

	return used;
}

// Delete the pictures no face uses: straight away when they're among
// `dropped` (a setting just cleared or changed, a face just deleted), and
// otherwise once they're an hour old (an upload nobody saved).
function removeUnused(dropped) {
	const { readFaces } = require("./face-store");
	const used = namesUsed(readFaces());
	const now = Date.now();
	const goingNow = new Set((dropped || []).map(pictureName).filter(Boolean));

	let names = [];
	try {
		names = fs.readdirSync(folder());
	} catch (error) {
		return;
	}

	for (const name of names) {
		if (!NAME.test(name) || used.has(name)) continue;
		const file = path.join(folder(), name);

		try {
			if (goingNow.has(name) || fs.statSync(file).mtimeMs + UNSAVED_MS < now) fs.unlinkSync(file);
		} catch (error) {
			// Gone already
		}
	}
}

// The pictures a face's settings name now, so the caller can pass them to
// removeUnused once they've changed or the face is gone
function namesOf(face) {
	return Array.from(namesUsed(face ? [face] : []));
}

// Serves the pictures, on every face's server and on Settings (for the
// theme page). Only names this file writes, and only ones that exist.
function attachPictureRoute(app) {
	app.get(URL_PREFIX + ":name", (req, res) => {
		const name = pictureName(req.params.name);

		if (!name) {
			res.status(404).end();
			return;
		}

		// A new picture is a new name, so this one can be kept forever
		res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
		res.sendFile(path.join(folder(), name), (error) => {
			if (error && !res.headersSent) res.status(404).end();
		});
	});
}

// The control on a face's theme page: the picture (or "No picture yet"),
// Choose a picture and Remove, and the hidden input the form reads.
//
//   field    the setting
//   value    what the theme would be handed (the address, or "")
//   owner    "theme", for data-scope
//   escape   the page's own HTML escaping
//   upload   where a chosen file is sent
function pictureFieldHtml(field, value, owner, escape, upload) {
	const url = pictureValue(value);
	const name = field.label || field.key;

	return (
		`<div class="picture-field${url ? " has-picture" : ""}" data-upload="${escape(upload)}">` +
		`<div class="picture-frame">` +
		`<img class="picture-shown" alt="" src="${escape(url)}"${url ? "" : " hidden"}>` +
		`<span class="picture-none"${url ? " hidden" : ""}>No picture yet</span>` +
		`</div>` +
		`<div class="buttons">` +
		`<button type="button" class="glass medium" data-picture-choose>${url ? "Choose another" : "Choose a picture"}</button>` +
		`<button type="button" class="glass medium" data-picture-remove${url ? "" : " hidden"}>Remove</button>` +
		`</div>` +
		`<input type="file" accept="image/jpeg,image/png,image/webp" data-picture-file hidden aria-label="${escape(name)}">` +
		`<input type="hidden" data-key="${escape(field.key)}" data-scope="${escape(owner)}" data-type="picture" value="${escape(url)}">` +
		`<p class="hint picture-said" aria-live="polite"></p>` +
		`</div>`
	);
}

module.exports = {
	MAX_BYTES,
	NAME,
	URL_PREFIX,
	folder,
	receive,
	pictureName,
	pictureValue,
	namesOf,
	removeUnused,
	attachPictureRoute,
	pictureFieldHtml
};
