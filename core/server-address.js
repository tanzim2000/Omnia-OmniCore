// core/server-address.js
// The server's address on the home network: what another device types to
// reach OmniCore, and what the setup screen's OmniSync code points to.
//
// Where it comes from, first found wins:
//
//   1. OMNICORE_ADDRESS, in the compose file: an IP (192.168.1.50) or a
//      name (omnia.local). Inside Docker, OmniCore can't see the server's
//      own address (all it sees is the container's, 172.something, which
//      no other device can use), so this is how it's told.
//   2. The Wi-Fi card's address, when OmniCore looks after the Wi-Fi
//      (network-page.js asks the host, through the helper).
//   3. Outside Docker ("npm start" on the machine itself), the machine's
//      own addresses.
//
// And whether the server is on no network at all, which OmniCore can only
// tell outside Docker: no address of its own but the machine's loopback.
// The setup screen then says so instead of asking for a browser nobody
// could point at it.

const fs = require("fs");
const os = require("os");

// How long an answer is kept: the setup screen asks every few seconds
const KEEP_MS = 15 * 1000;
let kept = null;

// OMNICORE_ADDRESS, made safe: a plain IP or name, or null. Anything that
// isn't is ignored.
function given() {
	const raw = String(process.env.OMNICORE_ADDRESS || "")
		.trim()
		.replace(/^[a-z]+:\/\//i, "")
		.replace(/\/.*$/, "")
		.replace(/:\d+$/, "");
	return /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(raw) ? raw : null;
}

// Running in a container (Docker writes this file into every one)
function inContainer() {
	return fs.existsSync("/.dockerenv");
}

// The machine's own IPv4 addresses, not its loopback
function ownAddresses() {
	const found = [];
	for (const list of Object.values(os.networkInterfaces())) {
		for (const entry of list || []) {
			if ((entry.family === "IPv4" || entry.family === 4) && !entry.internal) found.push(entry.address);
		}
	}
	return found;
}

// The Wi-Fi card's address, through the helper, or null. Never longer
// than a few seconds: the setup screen mustn't wait on it.
async function wifiAddress(deps) {
	try {
		const networkPage = deps.networkPage || require("./network-page");
		const quick = networkPage.ability();
		if (quick && quick.canChange === false) return null;
		const now = await Promise.race([networkPage.now(), new Promise((resolve) => setTimeout(() => resolve(null), 4000))]);
		return now && now.card && now.card.connected && now.card.address ? now.card.address : null;
	} catch (error) {
		return null;
	}
}

// { address, offline }: the address (or null when OmniCore can't tell),
// and true only when it's sure the server is on no network
async function find(deps = {}) {
	if (!deps.fresh && kept && Date.now() - kept.at < KEEP_MS) return kept.answer;

	let answer;
	const env = deps.given !== undefined ? deps.given : given();
	if (env) {
		answer = { address: env, offline: false };
	} else {
		const wifi = await wifiAddress(deps);
		if (wifi) {
			answer = { address: wifi, offline: false };
		} else if (!(deps.inContainer !== undefined ? deps.inContainer : inContainer())) {
			const own = (deps.ownAddresses || ownAddresses)();
			answer = own.length ? { address: own[0], offline: false } : { address: null, offline: true };
		} else {
			answer = { address: null, offline: false };
		}
	}

	kept = { at: Date.now(), answer };
	return answer;
}

// For the tests: ask afresh next time
function forget() {
	kept = null;
}

module.exports = { find, forget, given, inContainer, ownAddresses };
