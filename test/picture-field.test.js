// test/picture-field.test.js
// In short: The picture setting: a theme's picture of your own
//
// A theme setting declared as "type": "picture", and an instance setting
// that offers "Your own picture" (unreleased, after 2.0.2). See
// core/picture-field.js.
//
//   - Only a theme's own settings can have a picture; an instance setting's
//     "picture" has to name one of them
//   - A picture is sent from the theme page as it is (JPEG, PNG or WebP
//     only), kept under a new name, and served by the face and Settings
//   - Saved, the setting keeps the file's name; the theme is handed its
//     address, or "" for none
//   - A picture goes once nothing uses it: cleared or swapped on Save, its
//     face deleted, or never saved and an hour old
//   - An instance setting with a picture has no None and offers Your own
//     picture; nothing usable stored becomes the first widget that can
//     give one, or the picture when none can
//
// The module and the theme here are written by the test.

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const { resetState, waitForPort, signIn, modulesDir, themesDir } = helpers;
const faceStore = require("../core/face-store");
const themeLoader = require("../core/theme-loader");
const { usableFields } = require("../core/schema-fields");
const picture = require("../core/picture-field");

const ADMIN = 3000;
const MODULE = "pf-wallpaper";
const OTHER = "pf-plain";
const THEME = "pf-theme";
let cookie;
let face;

// The smallest PNG: a 1 by 1 picture
const PNG = Buffer.from(
	"89504e470d0a1a0a0000000d4948445200000001000000010806000000" +
		"1f15c4890000000d49444154789c6360000002000154a24f0f0000000049454e44ae426082",
	"hex"
);

const SETTINGS = [
	{ key: "background", type: "select", label: "Background", options: ["None", "Wallpaper"], default: "Wallpaper" },
	{ key: "wallpaper", type: "instance", label: "Wallpaper from", provides: "background", picture: "wallpaperPicture" },
	{ key: "wallpaperPicture", type: "picture", label: "Your picture", showWhen: { key: "wallpaper", equals: "picture" } }
];

function writeFixtures() {
	for (const [id, provides] of [[MODULE, ["background"]], [OTHER, []]]) {
		const moduleDir = path.join(modulesDir, id);
		fs.mkdirSync(moduleDir, { recursive: true });
		fs.writeFileSync(path.join(moduleDir, "module.json"), JSON.stringify({ name: id, description: "For the test", provides }));
		fs.writeFileSync(path.join(moduleDir, "index.js"), "module.exports = async function () { return { content: [] }; };\n");
	}

	const themeDir = path.join(themesDir, THEME);
	fs.mkdirSync(themeDir, { recursive: true });
	fs.writeFileSync(path.join(themeDir, "index.html"), "<html><body></body></html>");
	fs.writeFileSync(path.join(themeDir, "theme.json"), JSON.stringify({ name: "PF Theme" }));
	fs.writeFileSync(path.join(themeDir, "settings.json"), JSON.stringify({ settings: SETTINGS }));
	fs.writeFileSync(
		path.join(themeDir, "editor.json"),
		JSON.stringify({
			layout: "tiles",
			tiles: { flow: "columns", rows: 4 },
			sizes: [{ name: "Small", span: [1, 1], fits: 1 }],
			perWidget: [{ key: "own", type: "picture", label: "Not here" }]
		})
	);
}

test.after(() => {
	for (const id of [MODULE, OTHER]) fs.rmSync(path.join(modulesDir, id), { recursive: true, force: true });
	fs.rmSync(path.join(themesDir, THEME), { recursive: true, force: true });
	fs.rmSync(picture.folder(), { recursive: true, force: true });
});

async function post(address, body, type) {
	const response = await fetch(`http://127.0.0.1:${ADMIN}${address}`, {
		method: "POST",
		headers: { cookie, "Content-Type": type || "application/json" },
		body: type ? body : JSON.stringify(body)
	});
	return { status: response.status, body: await response.json().catch(() => null) };
}

function filesKept() {
	try {
		return fs.readdirSync(picture.folder()).sort();
	} catch (error) {
		return [];
	}
}

// --- What a settings file can say ----------------------------------------------

test("only a theme's own settings can have a picture", () => {
	const fields = [{ key: "p", type: "picture" }];

	assert.deepEqual(usableFields("A module", fields), [], "a module's: skipped");
	assert.deepEqual(usableFields("A theme", fields, { pictures: true }), fields, "a theme's: kept");

	writeFixtures();
	assert.ok(themeLoader.readSchema(THEME).some((field) => field.type === "picture"), "settings.json");
	assert.deepEqual(themeLoader.readInstanceSchema(THEME).map((field) => field.key), ["size"], "editor.json's perWidget: skipped");
});

test("an instance setting's picture has to name one of the list's pictures", () => {
	const [kept] = usableFields("A theme", [
		{ key: "w", type: "instance", picture: "p" },
		{ key: "p", type: "picture" }
	], { pictures: true });
	assert.equal(kept.picture, "p");

	const [dropped] = usableFields("A theme", [
		{ key: "w", type: "instance", picture: "colour" },
		{ key: "colour", type: "color" }
	], { pictures: true });
	assert.ok(!("picture" in dropped), "not a picture setting: taken off");
});

// --- Which widget, with no None -------------------------------------------------------

test("nothing usable stored: the first widget that can give a picture, or the picture", () => {
	writeFixtures();
	const plain = { id: "plain-1", module: OTHER };
	const first = { id: "wall-1", module: MODULE };
	const second = { id: "wall-2", module: MODULE };

	const pick = (stored, instances) => themeLoader.applyDefaults(THEME, { wallpaper: stored }, instances).wallpaper;

	assert.equal(pick(undefined, [plain, first, second]), "wall-1", "nothing picked yet");
	assert.equal(pick("gone-9", [plain, first, second]), "wall-1", "that widget was taken off the face");
	assert.equal(pick("plain-1", [plain, first]), "wall-1", "one that can't give a picture");
	assert.equal(pick("wall-2", [plain, first, second]), "wall-2", "what was picked, when it's there");
	assert.equal(pick("picture", [plain, first]), "picture", "your own picture");
	assert.equal(pick(undefined, [plain]), "picture", "no widget can: your own picture");
	assert.equal(pick("", undefined), "", "without the face's widgets (the wizard), left as it is");
});

// --- On the real pages ------------------------------------------------------------------

test("the theme page: Your own picture after the widgets, no None, and the picture's control", async () => {
	resetState();
	writeFixtures();
	face = faceStore.createFace("", "", THEME, [{ module: OTHER, label: "Clock" }, { module: MODULE, label: "Bing" }]);

	require("../core/admin-face")();
	await waitForPort(ADMIN);
	cookie = await signIn(ADMIN);

	const html = await (await fetch(`http://127.0.0.1:${ADMIN}/faces/${face.id}/theme`, { headers: { cookie } })).text();
	const select = html.slice(html.indexOf('data-key="wallpaper"'), html.indexOf("</select>", html.indexOf('data-key="wallpaper"')));

	assert.ok(!select.includes(">None<"), "no None");
	assert.ok(select.includes(">Bing</option>"), "the widget that can give a picture");
	assert.ok(!select.includes(">Clock</option>"), "not one that can't");
	assert.ok(select.indexOf("Bing") < select.indexOf('<option value="picture"'), "Your own picture comes after the widgets");
	assert.ok(select.includes(">Your own picture</option>"));
	assert.ok(/<option value="[^"]+" selected>Bing/.test(select), "nothing picked yet: the first widget is");

	assert.ok(html.includes('class="picture-field" data-upload="/faces/' + face.id + '/theme/picture"'));
	assert.ok(html.includes("No picture yet"));
	assert.ok(html.includes('data-type="picture" value=""'));
});

test("a picture is sent as it is, kept under a new name, and served", async () => {
	const kept = await post(`/faces/${face.id}/theme/picture`, PNG, "application/octet-stream");
	assert.equal(kept.status, 200);
	assert.match(kept.body.name, /^picture-[0-9a-f]{12}\.png$/);
	assert.equal(kept.body.url, "/theme-picture/" + kept.body.name);
	assert.deepEqual(filesKept(), [kept.body.name]);

	const served = await fetch(`http://127.0.0.1:${ADMIN}${kept.body.url}`);
	assert.equal(served.status, 200);
	assert.match(served.headers.get("content-type"), /image\/png/);
	assert.match(served.headers.get("cache-control"), /immutable/, "a new picture is a new name");

	const text = await post(`/faces/${face.id}/theme/picture`, Buffer.from("not a picture at all, just words"), "application/octet-stream");
	assert.equal(text.status, 400);
	assert.match(text.body.error, /JPEG, PNG and WebP/);

	const elsewhere = await fetch(`http://127.0.0.1:${ADMIN}/theme-picture/..%2Ffaces.json`);
	assert.equal(elsewhere.status, 404, "only its own pictures");
	assert.equal((await fetch(`http://127.0.0.1:${ADMIN}/theme-picture/picture-000000000000.png`)).status, 404);
});

test("saved: the name is kept, the theme gets the address, and the face serves it", async () => {
	const kept = await post(`/faces/${face.id}/theme/picture`, PNG, "application/octet-stream");
	const saved = await post(`/faces/${face.id}/theme`, { background: "Wallpaper", wallpaper: "picture", wallpaperPicture: kept.body.url });
	assert.equal(saved.status, 200);

	const stored = faceStore.findFace(face.id).themeConfigs[THEME];
	assert.equal(stored.wallpaperPicture, kept.body.name, "the name, not the address");
	assert.equal(stored.wallpaper, "picture");

	const given = themeLoader.applyDefaults(THEME, stored, faceStore.findFace(face.id).instances);
	assert.equal(given.wallpaperPicture, kept.body.url, "the theme gets the address");

	const { startFace } = require("../core/face-loader");
	await startFace(faceStore.findFace(face.id));
	const identity = await (await fetch(`http://127.0.0.1:${face.id}/identity`)).json();
	assert.equal(identity.themeConfig.wallpaperPicture, kept.body.url);
	assert.equal(identity.themeConfig.wallpaper, "picture");
	assert.equal((await fetch(`http://127.0.0.1:${face.id}${kept.body.url}`)).status, 200, "the face serves it");

	// Anything that isn't one of OmniCore's pictures isn't kept
	await post(`/faces/${face.id}/theme`, { wallpaper: "picture", wallpaperPicture: "https://example.com/x.jpg" });
	assert.equal(faceStore.findFace(face.id).themeConfigs[THEME].wallpaperPicture, "");
});

test("a picture goes once nothing uses it", async () => {
	// One saved, then swapped for another: the first goes on Save
	const first = await post(`/faces/${face.id}/theme/picture`, PNG, "application/octet-stream");
	await post(`/faces/${face.id}/theme`, { wallpaper: "picture", wallpaperPicture: first.body.url });
	const second = await post(`/faces/${face.id}/theme/picture`, PNG, "application/octet-stream");
	await post(`/faces/${face.id}/theme`, { wallpaper: "picture", wallpaperPicture: second.body.url });
	assert.ok(!filesKept().includes(first.body.name), "swapped: the first is gone");
	assert.ok(filesKept().includes(second.body.name));

	// One never saved stays an hour, in case Save is still to come
	const unsaved = await post(`/faces/${face.id}/theme/picture`, PNG, "application/octet-stream");
	picture.removeUnused();
	assert.ok(filesKept().includes(unsaved.body.name), "fresh: kept for now");
	const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
	fs.utimesSync(path.join(picture.folder(), unsaved.body.name), old, old);
	picture.removeUnused();
	assert.ok(!filesKept().includes(unsaved.body.name), "an hour on: gone");
	assert.ok(filesKept().includes(second.body.name), "the saved one stays, however old");

	// Cleared on Save: gone
	await post(`/faces/${face.id}/theme`, { wallpaper: "picture", wallpaperPicture: "" });
	assert.ok(!filesKept().includes(second.body.name), "cleared: gone");

	// The face deleted: its picture goes with it
	const last = await post(`/faces/${face.id}/theme/picture`, PNG, "application/octet-stream");
	await post(`/faces/${face.id}/theme`, { wallpaper: "picture", wallpaperPicture: last.body.url });
	assert.ok(filesKept().includes(last.body.name));
	const response = await fetch(`http://127.0.0.1:${ADMIN}/faces/${face.id}`, { method: "DELETE", headers: { cookie } });
	assert.equal(response.status, 200);
	assert.ok(!filesKept().includes(last.body.name), "its face deleted: gone");
});
