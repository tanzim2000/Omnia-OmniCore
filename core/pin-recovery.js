// core/pin-recovery.js
// Forgot PIN?: the three requests behind it, answered on every port.
//
// Every PIN dial that asks for the PIN has a Forgot PIN? button (the
// dial, and the pop-up it opens, are the central theme's: PIN_SCRIPT in
// ui-theme.js). It can be pressed by someone who isn't signed in, and
// while Getting Started is on, when every other page is locked, so these
// are answered before anything else on every port: Getting Started's gate
// (getting-started.js) hands them here first.
//
//   POST /omnicore-pin/forgot    3 of the 5 questions, picked at random
//                                → { id, questions }
//   POST /omnicore-pin/answers   { id, answers } → { token } when all
//                                three are right
//   POST /omnicore-pin/reset     { token, pin } → { ok }, the new PIN set
//
// The questions and answers themselves are in admin-auth.js.

const auth = require("./admin-auth");

const PATH = "/omnicore-pin/";

// A small JSON body, read by hand: this runs before a port's own
// express.json(). Shared with Getting Started's gate.
function readBody(req, done) {
	// Already read (a port whose JSON reader ran first)
	if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
		done(req.body);
		return;
	}
	let text = "";
	req.setEncoding("utf8");
	req.on("data", (piece) => {
		text += piece;
		if (text.length > 16384) req.destroy();
	});
	req.on("end", () => {
		try {
			done(JSON.parse(text || "{}") || {});
		} catch (error) {
			done({});
		}
	});
}

// Express middleware: answers the three requests, lets everything else by
function handle(req, res, next) {
	if (!req.path.startsWith(PATH)) return next();
	if (req.method !== "POST") {
		res.status(405).json({ error: "Send this with POST." });
		return;
	}

	res.setHeader("Cache-Control", "no-store");
	const what = req.path.slice(PATH.length);

	readBody(req, (body) => {
		let result;
		if (what === "forgot") result = auth.startRecovery();
		else if (what === "answers") result = auth.checkRecovery(body.id, body.answers);
		else if (what === "reset") result = auth.resetPin(body.token, body.pin);
		else {
			res.status(404).json({ error: "There's nothing at this address." });
			return;
		}

		if (result.error) {
			res.status(what === "answers" ? 403 : 409).json({ error: result.error });
			return;
		}
		res.json(result);
	});
}

module.exports = { PATH, handle, readBody };
