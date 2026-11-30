// core/reset-note.js
// What a factory reset (factory-reset.js) leaves behind on purpose: one
// small note, so that once OmniCore has started again as new, its first
// screen can say the reset happened, and how it went.
//
//   data/reset-note.json   { at, wifi, wifiLeft }
//
//     at        when it was erased (milliseconds)
//     wifi      "kept" (the network it was on), "forgot" (every one) or
//               "untouched" (OmniCore doesn't look after the Wi-Fi)
//     wifiLeft  how many Wi-Fi networks couldn't be forgotten (0 normally)
//
// Never a network's name, or anything else from before: the screen it's
// shown on is the one before Getting Started, which anyone can open. The
// note goes as soon as somebody starts setting OmniCore up (Okay, on that
// screen: getting-started.js).
//
// And the boot id: a fresh random id every time OmniCore starts. Screens
// torn down by a reset ask for it (network-status.js) to tell the
// OmniCore that's come back as new from the one that was erasing.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const paths = require("./paths");

const BOOT_ID = crypto.randomBytes(8).toString("hex");
const BOOT_PATH = "/omnicore-boot";

function notePath() {
	return path.join(paths.dataDir(), "reset-note.json");
}

function write(note) {
	fs.mkdirSync(path.dirname(notePath()), { recursive: true });
	fs.writeFileSync(notePath(), JSON.stringify(note, null, "\t"));
}

// The note, or null
function read() {
	try {
		const note = JSON.parse(fs.readFileSync(notePath(), "utf-8"));
		return note && typeof note === "object" ? note : null;
	} catch (error) {
		return null;
	}
}

function clear() {
	fs.rmSync(notePath(), { force: true });
}

// GET /omnicore-boot, on every port (the gate answers it first): the boot
// id, readable from any page (Access-Control-Allow-Origin), since the
// screens asking are on other ports, and it says nothing but "started at
// some point". Express middleware.
function bootRoute(req, res, next) {
	if (req.path !== BOOT_PATH) return next();
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Cache-Control", "no-store");
	res.json({ boot: BOOT_ID });
}

module.exports = { BOOT_ID, BOOT_PATH, notePath, write, read, clear, bootRoute };
