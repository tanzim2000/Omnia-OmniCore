// core/face-drafts.js
// A face before it's made (since 2.1.0). Create Dashboard's Arrange step
// shows the face being made in the Advanced Editor (editor-page.js), and
// there the theme draws it, so the theme needs a face to draw: this is
// one, held only in memory, served on the port the face will get
// (face-loader.js startDraft), with every widget's pieces as placeholders.
//
// Nothing about it is written anywhere, and nothing runs for it: no
// module is called, so Create Dashboard still saves nothing until Finish.
// Its widgets are called "wizard-instance-0", "wizard-instance-1"... by
// their place in the wizard, the same names the wizard's theme settings
// already use for a setting that names a widget (a wallpaper, say), so
// the theme finds them.
//
//   openDraft(given)          resolves to { token, port, widgets }, or
//                             { error }; given is what the wizard holds:
//                             { name, title, theme, themeConfig,
//                               instances, token }. With the token of a
//                             draft still open, that draft is changed
//                             instead (the same port) and its frame
//                             reloads.
//   closeDraft(token)         stops it; its port is free again
//
// `widgets` is one per instance, in the wizard's order: { total, content },
// its pieces as placeholders (editor-page.js widgetPlaceholders).
//
// A draft no one has asked anything of for a while is closed (the wizard
// tab was closed without Cancel), and only a few are open at once.

const crypto = require("crypto");
const faceStore = require("./face-store");
const themeLoader = require("./theme-loader");
const { listModules } = require("./module-loader");
const { cleanConfig, readManifest } = require("./module-config");
const { startDraft, stopDraft, refreshDraft, draftAskedAt } = require("./face-loader");
const { widgetPlaceholders } = require("./editor-page");

// Open drafts, by token: { face, seen }
const drafts = new Map();

// How long a draft lasts with nothing asked of it, and how many at once
const IDLE_MS = 20 * 60 * 1000;
const MOST = 4;

// The face object a draft serves, from what the wizard holds
function draftFace(given, port) {
	const theme = given.theme;
	const installed = listModules();

	const instances = (Array.isArray(given.instances) ? given.instances : [])
		.map((instance, index) => ({ instance: instance || {}, index }))
		.filter(({ instance }) => installed.includes(instance.module))
		.map(({ instance, index }) => ({
			id: `wizard-instance-${index}`,
			module: instance.module,
			label: typeof instance.label === "string" ? instance.label : "",
			config: cleanConfig(instance.module, instance.config || {}),
			themeConfigs: { [theme]: themeLoader.cleanInstanceConfig(theme, instance.themeConfig || {}) }
		}));

	return {
		id: port,
		name: typeof given.name === "string" ? given.name : "",
		title: typeof given.title === "string" ? given.title : "",
		theme,
		instances,
		themeConfigs: { [theme]: themeLoader.cleanConfig(theme, given.themeConfig || {}) },
		orders: {}
	};
}

// Every widget's pieces as placeholders, one per instance the wizard sent
function placeholdersFor(given) {
	return (Array.isArray(given.instances) ? given.instances : []).map((instance) => {
		const own = instance || {};
		let name = typeof own.label === "string" ? own.label.trim() : "";
		if (!name) {
			try {
				name = readManifest(own.module).name || own.module;
			} catch (error) {
				name = String(own.module || "");
			}
		}
		return widgetPlaceholders(own.module, own.config || {}, name);
	});
}

async function openDraft(given) {
	const asked = given || {};

	if (!asked.theme || !themeLoader.listThemes().some((theme) => theme.id === asked.theme)) {
		return { error: "A theme is required" };
	}

	// One still open: the same port, with what's changed
	const open = asked.token && drafts.get(asked.token);
	if (open) {
		Object.assign(open.face, draftFace(asked, open.face.id));
		open.seen = Date.now();
		refreshDraft(open.face.id);
		return { token: asked.token, port: open.face.id, widgets: placeholdersFor(asked) };
	}

	// No more than a few at once: the one asked of longest ago goes
	if (drafts.size >= MOST) {
		const oldest = [...drafts.entries()].sort((a, b) => a[1].seen - b[1].seen)[0];
		await closeDraft(oldest[0]);
	}

	// The port this face will get. Another program on the machine may
	// hold it, so a few after it are tried too.
	for (let tries = 0; tries < 5; tries++) {
		const port = faceStore.nextDashboardPort();
		faceStore.holdPort(port);

		const face = draftFace(asked, port);
		if (await startDraft(face)) {
			const token = crypto.randomBytes(12).toString("hex");
			drafts.set(token, { face, seen: Date.now() });
			return { token, port, widgets: placeholdersFor(asked) };
		}

		// Something else has it: kept held a while, so the next try (and
		// no face made meanwhile) passes it by
		setTimeout(() => faceStore.releasePort(port), IDLE_MS).unref();
	}

	return { error: "There's no free port for the face right now" };
}

async function closeDraft(token) {
	const draft = drafts.get(token);
	if (!draft) return false;

	drafts.delete(token);
	await stopDraft(draft.face.id);
	faceStore.releasePort(draft.face.id);
	return true;
}

// Close any draft left alone too long: nothing asked of its port, and
// nothing changed, for IDLE_MS. `now` is for the tests.
async function sweep(now) {
	const at = now === undefined ? Date.now() : now;
	for (const [token, draft] of [...drafts.entries()]) {
		const last = Math.max(draft.seen, draftAskedAt(draft.face.id));
		if (at - last > IDLE_MS) await closeDraft(token);
	}
}

setInterval(() => {
	sweep().catch(() => {});
}, 60 * 1000).unref();

module.exports = { openDraft, closeDraft, sweep, IDLE_MS, MOST };
