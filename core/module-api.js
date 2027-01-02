// core/module-api.js
// What a module is handed when OmniCore calls it.
//
// A module never reaches into OmniCore. It receives everything it may use
// as one object:
//
//     module.exports = async function (config, count, omni) { ... }
//
// `count` (since 2.1.0, in place of richness) is how many of its pieces
// the widget shows: a whole number, worked out by OmniCore from the
// widget's size (a percentage of the pieces the module declared in its
// Info order) the same way for every module. `omni.pieces` says which
// pieces that covers, by name, in the user's order. See core/pieces.js.
//
// This is deliberately the opposite of letting a module `require` its way
// into core/. Three things follow from it, and all three matter once
// modules come from other people's repositories.
//
// A MODULE STOPS CARING WHERE IT LIVES
//
// `require("../../core/module-fetch")` only resolves if the module sits
// exactly two folders below core/. That is a fact about OmniCore's layout
// leaking into somebody else's repository. A module written against this
// object has no relative paths at all, so it works the same wherever it
// is installed — and can be tested on its own with a hand-made object.
//
// THE SURFACE IS ONE THING, NOT A SET OF PATHS
//
// Everything a module may use is listed in this file. Nothing is reachable
// that isn't here. That makes the promise to module authors small enough
// to actually keep: this object is the contract, and `version` says which
// shape of it they were given.
//
// IT CAN BE MADE SMALLER LATER
//
// This is the part that matters most. With `require`, a module that can
// reach core/module-fetch can equally reach `fs` and read data/admin.json,
// and nothing in OmniCore is in a position to stop it. Because the module
// is instead HANDED its capabilities, a restricted build can hand over a
// smaller object — fewer helpers, a fetch that only allows certain hosts,
// whatever turns out to be right — without changing a single module that
// plays fair. Sandboxing becomes something OmniCore can do TO a module
// rather than something it has to trust modules not to defeat.

const { fetchCached } = require("./module-fetch");
const moduleStorage = require("./module-storage");
const { readSystemTime } = require("./time-service");

// Where OmniCore is (since 2.1.0), for a module to use without a location
// setting of its own: the same place a location setting on "Use
// OmniCore's location" gets, as { latitude, longitude, label }, or null
// when OmniCore has none (location services off, or the lookup failed).
// Required when asked, so a module that never asks never loads it.
async function omniCoreLocation() {
	const found = await require("./location-service").getLocation();
	return found ? { latitude: found.latitude, longitude: found.longitude, label: found.label || "" } : null;
}

// Every instance's in-memory scratch space, keyed by "<faceId>:<instanceId>".
// See `memory` below. Lives exactly as long as this OmniCore process does.
const memories = new Map();

function memoryKey(faceId, instanceId) {
	return faceId + ":" + instanceId;
}

// Forget the memory of every instance on a face that isn't in `keepIds`
// any more. Called whenever a face's instances change (see
// core/background.js), which is how a removed instance's memory goes
// with it -- the same promise storage makes, just for the in-memory kind.
function forgetRemovedMemories(faceId, keepIds) {
	const prefix = faceId + ":";
	const keep = new Set(keepIds);

	for (const key of memories.keys()) {
		if (key.startsWith(prefix) && !keep.has(key.slice(prefix.length))) {
			memories.delete(key);
		}
	}
}

// Bumped when the shape below changes in a way modules would notice, so a
// module can say what it was written against. Additions don't count —
// only changes that could break somebody.
//
//   1   the first version
//   2   2.1.0: a module is called with a count, not a richness, and
//       visible() and share() are gone; it says what its pieces are in
//       its Info order (core/pieces.js), and `pieces` names the ones a
//       call is for
const API_VERSION = 2;

// Build the object handed to one module call.
//
// It's built per call rather than shared so that a future restricted
// build can hand different modules different objects — a module allowed
// to reach the network and one that isn't need not receive the same
// `fetch`.
//
// faceId and instanceId identify which instance this call is for — the
// only reason they're needed at all is `storage` below, which has to be
// pointed at that exact instance's own file and no other. Everything
// else this object hands out is already instance-agnostic.
function makeModuleApi(faceId, instanceId, call) {
	return {
		version: API_VERSION,

		// The pieces this call is for, by name, in the user's Info order:
		// as many as `count`, a list piece as many times as it's wanted
		// (["Temperature", "Condition"], or ["Events", "Events", "Events"]).
		// Empty when OmniCore isn't asking for content (a background
		// module's start, a tap). See core/pieces.js.
		pieces: Array.isArray(call && call.pieces) ? call.pieces.slice() : [],

		// Fetch a URL through OmniCore's shared cache.
		//
		// Going through here rather than calling out directly is what lets
		// OmniCore hold the timeout, decide how long an answer stays good,
		// and keep a stale copy to hand back when a service is down. It is
		// also the only reason a dashboard with twenty tiles doesn't make
		// twenty times the requests.
		//
		//   fetch(url, { cacheSeconds })  ->  { data, stale }
		fetch: fetchCached,

		// This instance's own persisted data — the first capability a
		// module can WRITE through, not just read. Every module using this
		// gets exactly its own file; there is no way to reach another
		// instance's data through this object, on purpose.
		//
		//   storage.read()      -> whatever this instance last saved, or {}
		//   storage.write(data) -> overwrite it, whole file, no partial merge
		storage: {
			read: () => moduleStorage.readInstanceData(faceId, instanceId),
			write: (data) =>
				moduleStorage.writeInstanceData(faceId, instanceId, data)
		},

		// What time OmniCore thinks it is, right now: the machine's own
		// clock and its own resolved IANA zone — not a location's zone,
		// which a module resolves itself if it needs a different one (see
		// World Clock). One snapshot per call; nothing here ticks on its
		// own, same as everything else a module can reach.
		//
		//   time() -> { timestamp, timezone }
		time: readSystemTime,

		// Where OmniCore is, for a module that works with "here" without a
		// location setting of its own (World Clock's "This machine"):
		// { latitude, longitude, label }, or null when OmniCore has no
		// location. Awaited; the lookup behind it is cached.
		//
		//   location() -> Promise<{ latitude, longitude, label } | null>
		location: omniCoreLocation,

		// This instance's scratch space in memory -- shared between every
		// part of the same instance, gone when OmniCore restarts.
		//
		// It exists for the background modules (see core/background.js):
		// the part running in the background receives something, and the
		// tile function, which runs separately every time a display asks,
		// needs to see it. Both are handed this same object, so whatever
		// one puts in, the other reads.
		//
		// Storage could do that too, but storage is a file on disk. A
		// message stream would be written out on every message, for data
		// that's caught up again from the server on the next start anyway.
		// This is for exactly that: things worth sharing, not worth keeping.
		//
		//   memory.read()      -> the live object ({} the first time). Change
		//                         its properties and the change is visible
		//                         everywhere straight away.
		//   memory.write(data) -> replace it entirely
		memory: {
			read() {
				const key = memoryKey(faceId, instanceId);

				if (!memories.has(key)) {
					memories.set(key, {});
				}

				return memories.get(key);
			},
			write(data) {
				memories.set(memoryKey(faceId, instanceId), data);
			}
		}
	};
}

module.exports = { makeModuleApi, forgetRemovedMemories, omniCoreLocation, API_VERSION };