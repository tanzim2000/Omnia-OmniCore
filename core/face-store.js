// core/face-store.js
// Faces are runtime data, not folders. This handles reading and writing
// the persisted face records in data/faces.json.
//
// A face has four attributes: id (its port number), name, theme, and
// instances. An instance is one use of a module on that face:
//
//     { id, module, label, config }
//
// The same module can appear many times with different settings — two
// weather instances for two cities, each its own tile.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const paths = require("./paths");
const { readInputSchema } = require("./module-config");
const moduleStorage = require("./module-storage");

function dataPath() {
	return path.join(paths.dataDir(), "faces.json");
}

// Port range rules:
// 3xxx = admin faces (built in, never user-modifiable)
// 4000 = the OmniView welcome face
// 4001+ = dashboard faces (auto-assigned by OmniCore)
// 2001+ = input faces, paired to a dashboard face by its ID
//
// A Face is one ID and two ports. Face 001 means Outport 001 (port
// 4001) and Inport 001 (port 2001) -- the last three digits are the
// face's real ID, and the leading digit only says which half of the
// pair a port belongs to. The pairing is arithmetic, never allocated:
// 4001 is always paired with 2001 and nothing has to remember that.
//
// This replaced a pool of separately-allocated input ports, one per
// module instance, which meant tracking which were taken, finding the
// next free one, and avoiding collisions when several were handed out
// in a single batch before anything was written to disk. None of that
// bookkeeping has anything to answer any more.
const DASHBOARD_PORT_START = 4001;
const OUTPORT_PREFIX = 4000;
const INPORT_PREFIX = 2000;

// A face's ID is the shared last-three-digits of its port pair.
function faceIdFromPort(port) {
	return port % 1000;
}

// The two ports a face ID resolves to. Pure arithmetic in both
// directions -- nothing is looked up, stored, or reserved.
function outportFor(faceId) {
	return OUTPORT_PREFIX + faceIdFromPort(faceId);
}

function inportFor(faceId) {
	return INPORT_PREFIX + faceIdFromPort(faceId);
}

// A face's number as people see it: its ID, three digits ("001"), never
// the port ("4001"). Outports run 4001 to 4999, so 001 to 999.
function faceNumber(faceId) {
	return String(faceIdFromPort(faceId)).padStart(3, "0");
}

// What a face is called until someone names it
function defaultFaceName(faceId) {
	return "Face " + faceNumber(faceId);
}

// The name to show for a face. Before v1.19.4 a face nobody had named
// was saved as "Face 4001", which is its Outport rather than its ID. A
// name that is exactly that is shown as the default ("Face 001") without
// rewriting anything on disk, so a name someone chose is never touched.
function faceLabel(face) {
	const name = (face.name || "").trim();

	if (!name || name === "Face " + face.id) {
		return defaultFaceName(face.id);
	}

	return name;
}

// The ports a face answers on, for people: "Outport 4001", plus its
// Inport when the face has something taking input ("Outport 4001 ·
// Inport 2001"). An Inport that isn't listening isn't mentioned.
function portsLine(face) {
	const outport = "Outport " + outportFor(face.id);

	return faceTakesInput(face)
		? outport + " \u00b7 Inport " + inportFor(face.id)
		: outport;
}

function readFaces() {
	// A fresh install has no data folder yet — that's not an error,
	// it just means no faces have been created
	if (!fs.existsSync(dataPath())) {
		return [];
	}

	const raw = fs.readFileSync(dataPath(), "utf-8");
	return JSON.parse(raw).faces;
}

function writeFaces(faces) {
	fs.mkdirSync(path.dirname(dataPath()), { recursive: true });
	fs.writeFileSync(dataPath(), JSON.stringify({ faces }, null, "\t"));
}

function findFace(id) {
	return readFaces().find((face) => face.id === id) || null;
}

// Ports held for a face before it's made: Create Dashboard's draft of
// the face it's making (face-drafts.js) shows on the port the face will
// get. Only in memory: held for as long as the draft is open, and never
// given to another face meanwhile.
const heldPorts = new Set();

function holdPort(port) {
	heldPorts.add(port);
}

function releasePort(port) {
	heldPorts.delete(port);
}

// Find the next free dashboard port (4001, 4002, 4003...), passing over
// any held for a face still being made. `own` is one the asker holds
// itself, which counts as free.
function nextDashboardPort(own) {
	const usedPorts = readFaces().map((face) => face.id);

	let port = DASHBOARD_PORT_START;
	while (usedPorts.includes(port) || (heldPorts.has(port) && port !== own)) {
		port++;
	}
	return port;
}

// Does this face have anything that actually takes input?
//
// What decides whether a face's Inport is listening at all. A face whose
// modules are all display-only (weather, a wallpaper, disk space) has no
// reason to hold an open, unauthenticated port waiting for input that
// can never arrive -- so it doesn't. The port number still exists in the
// arithmetic sense, it just isn't bound to anything.
//
// Re-asked whenever a face's instances change, so adding an
// input-capable module to a face that had none starts its Inport, and
// removing the last one stops it again.
function faceTakesInput(face) {
	if (!face) {
		return false;
	}

	return face.instances.some(
		(instance) => readInputSchema(instance.module).length > 0
	);
}

// Create a new dashboard face and persist it.
//
// Instances can be supplied up front — the setup wizard builds the whole
// face in the browser and commits it in one go, so abandoning the wizard
// leaves nothing behind. IDs are generated here, never trusted from input.
function createFace(name, title, theme, instances) {
	const faces = readFaces();
	const id = nextDashboardPort(); // the port number IS the face's ID

	const face = {
		id: id,
		// name is how the ADMIN recognises this face. Blank falls back to
		// "Face 001": the face's ID, which is always unique.
		name: name && name.trim() ? name.trim() : defaultFaceName(id),
		// title is cosmetic — what a theme displays, if it displays one at
		// all. Blank is fine and means no heading.
		title: title || "",
		theme: theme,
		// Theme settings are kept per theme, not just per face, so
		// switching away and back doesn't lose how you had it set up
		themeConfigs: {},
		// Whatever a theme wants to remember for itself — tile sizes, and
		// anything else it decides. Kept apart from themeConfigs, which the
		// admin owns and OmniCore validates against a schema.
		themeStates: {},
		// Light or dark for notifications shown on this face's screen.
		// A face made before v1.19.2 has none, which counts as dark.
		notificationMode: "dark",
		instances: buildInstances(instances)
	};

	faces.push(face);
	writeFaces(faces);
	return face;
}

// Update a face's own attributes. Instances are handled separately below.
function updateFace(id, changes) {
	const faces = readFaces();
	const face = faces.find((candidate) => candidate.id === id);

	if (!face) {
		return null;
	}

	// id is fixed — it's the port the face runs on
	if (changes.name !== undefined) {
		face.name = changes.name.trim() ? changes.name.trim() : defaultFaceName(face.id);
	}
	if (changes.title !== undefined) face.title = changes.title;
	if (changes.theme !== undefined) face.theme = changes.theme;

	// Only the two real choices are kept; anything else is ignored
	if (changes.notificationMode === "light" || changes.notificationMode === "dark") {
		face.notificationMode = changes.notificationMode;
	}

	writeFaces(faces);
	return face;
}

// The ID carries the module name so it's recognisable when you see it in a
// URL, plus random characters so two instances of the same module never
// collide — including after one is removed and another added.
function newInstanceId(moduleId) {
	return moduleId + "-" + crypto.randomBytes(4).toString("hex");
}

// Builds a batch of instances for a brand-new face, before any of them
// are written to disk.
//
// An instance no longer carries a port of its own. Input is reached at
// its face's single Inport, by path -- so there is nothing here to
// allocate, nothing to accumulate as it goes, and no way for two
// instances in the same batch to collide over the same number.
function buildInstances(rawInstances) {
	return (rawInstances || []).map((instance) => ({
		id: newInstanceId(instance.module),
		module: instance.module,
		label: instance.label || "",
		config: instance.config || {},
		themeConfigs: instance.themeConfigs || {}
	}));
}

// Add a module to an existing face. Returns the new instance.
function addInstance(faceId, moduleId, label, config, themeConfigs) {
	const faces = readFaces();
	const face = faces.find((candidate) => candidate.id === faceId);

	if (!face) {
		return null;
	}

	const instance = {
		id: newInstanceId(moduleId),
		module: moduleId,
		label: label || "",
		config: config || {},
		// Per-theme settings, keyed by theme id. Whether this instance shows
		// at all is one of these — every theme spells "hidden" its own way.
		themeConfigs: themeConfigs || {}
	};

	face.instances.push(instance);
	writeFaces(faces);
	return instance;
}

function updateInstance(faceId, instanceId, changes) {
	const faces = readFaces();
	const face = faces.find((candidate) => candidate.id === faceId);

	if (!face) {
		return null;
	}

	const instance = face.instances.find(
		(candidate) => candidate.id === instanceId
	);

	if (!instance) {
		return null;
	}

	if (changes.label !== undefined) instance.label = changes.label;
	if (changes.config !== undefined) instance.config = changes.config;

	// A theme's per-instance settings, kept under that theme's own key.
	// Switching themes leaves the other theme's choices alone, and none of
	// this ever touches the module's own config above.
	if (changes.themeId && changes.themeConfig !== undefined) {
		if (!instance.themeConfigs) {
			instance.themeConfigs = {};
		}
		instance.themeConfigs[changes.themeId] = changes.themeConfig;
	}

	writeFaces(faces);
	return instance;
}

function removeInstance(faceId, instanceId) {
	const faces = readFaces();
	const face = faces.find((candidate) => candidate.id === faceId);

	if (!face) {
		return null;
	}

	const removed = face.instances.find(
		(instance) => instance.id === instanceId
	);

	if (!removed) {
		return null;
	}

	face.instances = face.instances.filter(
		(instance) => instance.id !== instanceId
	);

	writeFaces(faces);

	// Nothing an instance saved should outlive it — same reasoning as
	// deleting a face's own record, just at the per-instance file level.
	moduleStorage.deleteInstanceData(faceId, instanceId);

	// Handed back so the caller (admin-face.js) can stop a running input
	// face server — face-store.js only owns the data, never a running
	// server, so it can't stop one itself.
	return removed;
}

// Delete a face for good: its record, every widget on it, and everything
// those widgets saved. Returns the face that was deleted, or null when
// there's no such face.
//
// Only the data. Stopping the face's servers and whatever its widgets run
// in the background is the caller's job (admin-face.js), the same split
// as removeInstance: face-store.js never owns a running server.
//
// The face's number is free again afterwards, so the next face made gets
// it: numbers are ports, and ports are reused rather than left as gaps.
function deleteFace(faceId) {
	const faces = readFaces();
	const face = faces.find((candidate) => candidate.id === faceId);

	if (!face) {
		return null;
	}

	writeFaces(faces.filter((candidate) => candidate.id !== faceId));

	// Every widget's own saved data lives in one folder per face
	moduleStorage.deleteFaceData(faceId);

	return face;
}

// Save a face's settings for one particular theme
function updateThemeConfig(faceId, themeId, config) {
	const faces = readFaces();
	const face = faces.find((candidate) => candidate.id === faceId);

	if (!face) {
		return null;
	}

	if (!face.themeConfigs) {
		face.themeConfigs = {};
	}

	face.themeConfigs[themeId] = config;

	writeFaces(faces);
	return face;
}

// A face's widgets in the order they go in for one theme: the order the
// Advanced Editor saved for that theme (face.orders[themeId], since 2.1.0),
// then any widget it doesn't name (added since) in the order they were
// added. Each theme keeps its own order, so switching themes and back
// finds it as it was.
function instancesInOrder(face, themeId) {
	const instances = face.instances || [];
	const saved = ((face.orders || {})[themeId] || []).filter((id) =>
		instances.some((instance) => instance.id === id)
	);

	return saved
		.map((id) => instances.find((instance) => instance.id === id))
		.concat(instances.filter((instance) => !saved.includes(instance.id)));
}

// What the Advanced Editor saves, all at once: each widget's settings in one
// theme (widgets: { instanceId: themeConfig }, already tidied) and, when
// given, the order for that theme (instance ids). Ids that aren't this
// face's are left out.
function updateLayout(faceId, themeId, widgets, order) {
	const faces = readFaces();
	const face = faces.find((candidate) => candidate.id === faceId);

	if (!face) {
		return null;
	}

	for (const instance of face.instances) {
		if (!widgets || widgets[instance.id] === undefined) continue;
		if (!instance.themeConfigs) instance.themeConfigs = {};
		instance.themeConfigs[themeId] = widgets[instance.id];
	}

	if (Array.isArray(order)) {
		const known = face.instances.map((instance) => instance.id);
		if (!face.orders) face.orders = {};
		face.orders[themeId] = order.filter((id, index) => known.includes(id) && order.indexOf(id) === index);
	}

	writeFaces(faces);
	return face;
}

module.exports = {
	instancesInOrder,
	updateLayout,
	readFaces,
	findFace,
	nextDashboardPort,
	holdPort,
	releasePort,
	faceIdFromPort,
	faceNumber,
	defaultFaceName,
	faceLabel,
	portsLine,
	outportFor,
	inportFor,
	faceTakesInput,
	updateThemeConfig,
	createFace,
	updateFace,
	addInstance,
	updateInstance,
	removeInstance,
	deleteFace
};