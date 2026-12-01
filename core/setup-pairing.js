// core/setup-pairing.js
// The screen before Getting Started, and OmniSync: where this OmniCore is
// on the home network, and the code that lets OmniSync start the setup.
//
// While Getting Started is waiting for somebody, the screen before it
// (getting-started.js, connectPage) shows the server's address to type on
// another device, and a QR code only OmniSync reads (omnisync.js, "setup":
// encrypted, so a phone's own camera finds nothing in it). OmniSync scans
// it and sends the one-time code back here, which does what Okay does on
// the screen: that phone is now the device doing the setup. Once there's
// an admin PIN, OmniSync has to send it too, as Use this screen instead
// asks for it.
//
// The code changes every ten minutes, and as soon as it's used.
//
//   GET  /omnicore-pair/code    { state, address, offline, qr }: whether
//                               somebody is setting it up (holderState);
//                               the address, if OmniCore knows it
//                               (server-address.js);
//                               whether the server is on no network at all;
//                               the QR code as SVG, or null with no address
//   POST /omnicore-pair/claim   { session, code, pin } → { ok, token, wizard }
//                               and the setup's cookie
//
// Both only while Getting Started is waiting for somebody: otherwise 404.
// The gate (getting-started.js) answers them first, on every port.

const omnisync = require("./omnisync");
const serverAddress = require("./server-address");
const { WELCOME_PORT, WIZARD_PORT } = require("./face-links");

const PATH = "/omnicore-pair/";
const CODE_PATH = PATH + "code";
const CLAIM_PATH = PATH + "claim";
const CODE_MS = 10 * 60 * 1000;

let current = null;

// The code on the screen now, a new one when it's old or was used
function pairing() {
	if (!current || Date.now() - current.at > CODE_MS) {
		current = { session: omnisync.randomText(12), code: omnisync.randomText(8), at: Date.now() };
	}
	return current;
}

// For the tests: a new one next time
function forget() {
	current = null;
}

// A host the page itself was opened at, when it's one another device
// could use (not this machine's own name for itself)
function usableHost(host) {
	const name = String(host || "").trim().toLowerCase();
	if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(name)) return null;
	if (name === "localhost" || name.startsWith("127.") || name === "0.0.0.0") return null;
	return name;
}

function handle(req, res, next) {
	if (!req.path.startsWith(PATH)) return next();
	const gettingStarted = require("./getting-started");
	res.setHeader("Cache-Control", "no-store");

	if (!gettingStarted.needed() || process.env.OMNICORE_GETTING_STARTED === "off") {
		res.status(404).json({ error: "OmniCore is already set up." });
		return;
	}

	if (req.method === "GET" && req.path === CODE_PATH) {
		serverAddress.find().then((found) => {
			const host = found.address || usableHost(req.query && req.query.host);
			const qr = host ? require("./qr").toSvg(omnisync.setupQrText(pairing(), host, WELCOME_PORT)) : null;
			res.json({ state: gettingStarted.holderState(req), address: found.address, offline: found.offline, qr });
		});
		return;
	}

	if (req.method === "POST" && req.path === CLAIM_PATH) {
		require("./pin-recovery").readBody(req, (body) => {
			const now = pairing();
			if (!body.session || body.session !== now.session || body.code !== now.code) {
				res.status(403).json({ error: "That code isn't the one on the screen. Scan it again." });
				return;
			}
			const result = gettingStarted.claim(body.pin);
			if (result.error) {
				res.status(403).json({ error: result.error });
				return;
			}
			// Used: the screen shows a new one
			forget();
			res.setHeader("Set-Cookie", result.cookies);
			const host = req.headers.host ? String(req.headers.host).replace(/:\d+$/, "") : "";
			res.json({ ok: true, token: result.token, wizard: host ? `http://${host}:${WIZARD_PORT}/getting-started` : null });
		});
		return;
	}

	res.status(404).json({ error: "There's nothing at this address." });
}

module.exports = { PATH, CODE_PATH, CLAIM_PATH, handle, pairing, forget, usableHost };
