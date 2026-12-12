// test/release.test.js
// In short: Releasing: the upgrade proven, your approval, the tag last
//
// Since 2.0.2, a release is made by .github/workflows/Release OmniCore.yml
// from a push to main that changes package.json's version, and it creates
// the version tag itself, last. Before, a pushed tag started the
// publishing, so a version was announced to every install (OmniCore reads
// the repo's tags to find new versions) before anything was known about
// it: that's how 2.0.0, which no 1.x install could upgrade to, went out.
//
// These hold the order in place: tests and the real upgrade
// (scripts/release/upgrade-test.sh) before publishing, a person's approval
// (the "release" environment) before publishing, publishing before the
// tag, and nothing else that publishes a version or listens for tags.
// The workflow itself runs on GitHub, so it's read here as text.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const WORKFLOWS = path.join(ROOT, ".github", "workflows");
const RELEASE = fs.readFileSync(path.join(WORKFLOWS, "Release OmniCore.yml"), "utf8");
const DEV = fs.readFileSync(path.join(WORKFLOWS, "Publish Container Image.yml"), "utf8");
const SCRIPT = path.join(ROOT, "scripts", "release", "upgrade-test.sh");

// A workflow's `on:` block, as text: up to the next top-level key
function onBlock(text) {
	const rest = text.slice(text.indexOf("\non:\n") + 5);
	return rest.slice(0, rest.search(/\n[a-z]/));
}

// One job of the release workflow, as text: from its name to the next job
function job(name) {
	const start = RELEASE.indexOf(`\n  ${name}:\n`);
	assert.ok(start > -1, `the release workflow has a ${name} job`);
	const rest = RELEASE.slice(start + 1);
	const next = rest.slice(name.length + 4).search(/\n  [a-z]+:\n/);
	return next === -1 ? rest : rest.slice(0, next + name.length + 4);
}

test("a push to main or a hand run starts it, never a tag", () => {
	const on = onBlock(RELEASE);
	assert.match(on, /push:\n\s+branches:\n\s+- main\n/);
	assert.match(on, /workflow_dispatch:/);
	assert.doesNotMatch(on, /tags:/, "a tag announces a version: it can't be what starts one");

	// One at a time, never cut off halfway through publishing
	assert.match(RELEASE, /concurrency:\n\s+group: release\n\s+cancel-in-progress: false/);
});

test("it releases only a version with no tag yet, and a hand run is a dry run", () => {
	const decide = job("decide");
	assert.ok(decide.includes('git rev-parse -q --verify "refs/tags/v$version"'), "looks for the version's tag");
	assert.ok(decide.includes("fetch-depth: 0"), "with the tags checked out");
	assert.ok(decide.includes('if [ "$PUBLISH" = "true" ]'), "a hand run publishes only when asked");
	assert.match(onBlock(RELEASE), /publish:[\s\S]*default: false/, "and isn't asked by default");
	assert.ok(decide.includes("CHANGELOG.md has no"), "and only with its CHANGELOG entry");
});

// GitHub makes an environment named in a job by itself, with no approval,
// when it doesn't exist. So the approval is only as real as this check.
test("no release unless the release environment needs a reviewer", () => {
	const decide = job("decide");
	const check = decide.indexOf('environments/release"');
	assert.ok(check > -1, "asks GitHub about the environment");
	assert.ok(decide.includes('index("required_reviewers")'), "for a required reviewer");
	assert.ok(decide.includes('if ! answer="$(gh api'), "an environment GitHub won't show stops it");
	assert.ok(decide.includes('[ "$reviewers" = "null" ]'), "and so does one with no reviewer");
	assert.match(decide, /permissions:\n\s+contents: read\n\s+actions: read\n/, "allowed to read the environment's settings");
	assert.ok(check < decide.indexOf('echo "release=$release"'), "before anything says to release");
});

test("the upgrade is proven from the major before and from this one", () => {
	const decide = job("decide");
	assert.ok(decide.includes("newest $((major - 1))"), "the newest release of the major before");
	assert.ok(decide.includes('newest "$major"'), "the newest earlier release of this one");

	const upgrade = job("upgrade");
	assert.ok(upgrade.includes("fromJSON(needs.decide.outputs.froms)"));
	assert.ok(upgrade.includes("fail-fast: false"), "every way of upgrading reports");
	assert.ok(upgrade.includes("scripts/release/upgrade-test.sh"));
	assert.ok(upgrade.includes("OMNICORE_VERSION=v${{ needs.decide.outputs.version }}"), "the candidate says its real version");
	assert.ok(upgrade.includes("push: false"), "the candidate is never published");
});

test("publishing waits for the tests, the upgrade and your approval, and the tag comes last", () => {
	const publish = job("publish");
	assert.match(publish, /needs: \[decide, test, upgrade\]/);
	assert.ok(publish.includes("if: needs.decide.outputs.release == 'true'"));

	// A changed version is never published without a person saying so:
	// GitHub holds the job until a reviewer of "release" approves it
	assert.match(publish, /environment:\n\s+name: release\n/);

	const images = publish.indexOf("- name: Build and push");
	const tag = publish.indexOf("git push origin \"v$VERSION\"");
	assert.ok(images > -1 && tag > -1);
	assert.ok(tag > images, "the images are there before anyone hears of them");
	assert.ok(publish.indexOf("Make sure it isn't released yet") < images, "and nobody tagged it meanwhile");
	assert.ok(publish.includes("OMNICORE_VERSION=v${{ env.VERSION }}"));
	assert.ok(publish.includes("contents: write") && publish.includes("packages: write"));
});

test("nothing else publishes a version or listens for tags", () => {
	for (const file of fs.readdirSync(WORKFLOWS)) {
		const text = fs.readFileSync(path.join(WORKFLOWS, file), "utf8");
		assert.doesNotMatch(onBlock(text), /^\s+tags:/m, `${file} doesn't start on a tag`);
	}

	// The development image: by hand, ":dev" and a development build only
	assert.match(DEV, /\non:\n\s+workflow_dispatch:\n/);
	assert.match(DEV, /type=raw,value=dev\n/);
	assert.doesNotMatch(DEV, /type=semver|value=latest/);
	assert.match(DEV, /^\s*OMNICORE_VERSION=dev$/m);
});

test("the upgrade test is a working script that checks what 2.0.0 and 2.0.1 missed", () => {
	const stat = fs.statSync(SCRIPT);
	assert.ok(stat.mode & 0o111, "it can be run");
	execFileSync("bash", ["-n", SCRIPT]);

	const script = fs.readFileSync(SCRIPT, "utf8");
	assert.ok(script.includes('"$PUBLISHED:$FROM"'), "the old version as released");
	assert.ok(script.includes("applyMajorUpgrade") && script.includes("applyUpdate"), "installed by the old version's own updater");
	assert.ok(script.includes('docker wait "$HELPER"'), "the helper's verdict counts");
	assert.ok(script.includes("/health"), "Docker's health check (2.0.0)");
	assert.ok(script.includes("/version") && script.includes("/events"), "what the old version's open pages wait on (2.0.1)");
	assert.ok(script.includes(".before-$CANDIDATE"), "the compose file kept in step");
	assert.ok(script.includes('"faces":1'), "the data came across");
	assert.ok(script.includes("trap cleanup EXIT"), "it cleans up after itself");
});
