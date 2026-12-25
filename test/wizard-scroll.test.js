// test/wizard-scroll.test.js
// In short: Create Dashboard's lists stay where they're scrolled
//
// Create Dashboard (core/wizard-face.js, on 3999) draws each step afresh.
// Before 2.1.0 that put every list back at its top each time something was
// added, removed or picked, and On this face never followed the module
// being set up down the list.
//
//   - draw() keeps each list's scroll while the step stays the same kind
//     (every module's settings step counts as one kind, so On this face
//     carries over from one module to the next)
//   - On a module's settings, On this face scrolls just enough to show
//     the one being set up
//   - The page's script still parses, and the file no longer claims a
//     stylesheet of its own

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const { resetState, waitForPort } = helpers;
const WIZARD = 3999;
const source = fs.readFileSync(path.join(helpers.root, "core", "wizard-face.js"), "utf-8");

let html;

test.before(async () => {
	resetState();
	require("../core/wizard-face")();
	await waitForPort(WIZARD);
	html = await (await fetch(`http://127.0.0.1:${WIZARD}/create-dashboard`)).text();
});

// The page's own script: the one with draw() in it
function wizardScript() {
	const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
	return scripts.find((script) => script.includes("function draw()")) || "";
}

test("the wizard's script is sent, and parses", () => {
	const script = wizardScript();
	assert.ok(script, "the page has draw()");
	assert.doesNotThrow(() => new Function(script), "the wizard's script parses");
});

test("draw() keeps every list where it was scrolled while the step is the same kind", () => {
	const script = wizardScript();
	const draw = script.slice(script.indexOf("function draw()"), script.indexOf("window.addInstance"));

	assert.ok(script.includes('const SCROLLERS = ".list-fill, .segment-scroll";'), "both kinds of list are kept");
	assert.ok(draw.includes("const kept = kind === drawnKind ? scrollsNow() : [];"), "read before the step is drawn again, only for the same kind of step");
	assert.ok(draw.indexOf("scrollsNow()") < draw.indexOf('getElementById("content").innerHTML = content'), "read before the old lists are thrown away");
	assert.ok(draw.indexOf("box.scrollTop = kept[index]") > draw.indexOf('getElementById("content").innerHTML = content'), "put back once the new ones are in");
	assert.ok(draw.includes("drawnKind = kind;"));

	// Every module's settings step is one kind, so On this face carries over
	const kind = script.slice(script.indexOf("function stepKind()"), script.indexOf("const SCROLLERS"));
	assert.ok(kind.includes('return "settings";'), "every module's settings step is the same kind");
	assert.ok(!/step\s*\+|String\(step\)/.test(kind), "the kind isn't the step's number");
});

test("on a module's settings, On this face scrolls to the one being set up", () => {
	const draw = wizardScript().slice(wizardScript().indexOf("function draw()"), wizardScript().indexOf("window.addInstance"));
	assert.ok(draw.includes('document.querySelector("#content .picked.current")'));
	assert.ok(draw.includes('current.scrollIntoView({ block: "nearest" })'), "just enough to show it, no jump to the top or middle");
	assert.ok(draw.indexOf("scrollIntoView") > draw.indexOf("box.scrollTop = kept[index]"), "after the list is put back where it was");
});

test("the wizard no longer claims a stylesheet of its own", () => {
	assert.ok(!source.includes("deliberately still its own stylesheet"));
	assert.ok(source.includes("test/central-theme.test.js checks that"));
});
