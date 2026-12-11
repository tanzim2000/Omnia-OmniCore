// test/admin-pin.test.js
// In short: The admin PIN, its recovery questions, and the PIN dial
//
// Since 2.0.0 OmniCore has a 4-digit admin PIN (core/admin-auth.js), asked
// for on the PIN dial (the central theme's, ui-theme.js), with 5 recovery
// questions for a forgotten PIN.
//
//   - a PIN is exactly 4 digits, and only its hash is kept
//   - an install's old password is deleted the first time it's looked at,
//     so Getting Started asks for a PIN
//   - the questions: 5, different, each with an answer; answers ignore
//     capitals and extra spaces and are kept only as hashes
//   - Forgot PIN?: 3 of the 5 at random, a new pick each time; all 3
//     right allows one new PIN; a wrong one doesn't say which
//   - Forgot PIN?'s requests are answered on every port, even while
//     Getting Started has every page locked
//   - Settings' Security page: Change PIN and the recovery questions
//   - the dial: its script parses, its metal look is its own, and it's in
//     every page that asks for the PIN

const helpers = require("./helpers");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const { resetState, waitForPort, signIn, TEST_PIN, TEST_QUESTIONS } = helpers;
const paths = require("../core/paths");
const auth = require("../core/admin-auth");
const theme = require("../core/ui-theme");

function adminFile() {
	return path.join(paths.dataDir(), "admin.json");
}

function questions(answers) {
	return [1, 2, 3, 4, 5].map((n, i) => ({ question: `Question ${n}?`, answer: answers ? answers[i] : `answer ${n}` }));
}

// --- The PIN -------------------------------------------------------------------------

test("PIN: exactly 4 digits, made once, and only its hash is kept", () => {
	resetState();
	for (const wrong of ["123", "12345", "12a4", " 1234", "", null, 1234]) {
		assert.equal(auth.isPin(wrong), false, String(wrong));
	}
	assert.equal(auth.isPin("0000"), true);

	assert.match(auth.createAdmin("12345", questions()).error, /4 digits/);
	assert.equal(auth.isSetUp(), false);
	assert.deepEqual(auth.createAdmin("0407", questions()), { ok: true });
	assert.equal(auth.isSetUp(), true);
	assert.match(auth.createAdmin("1111", questions()).error, /already set/);

	const saved = fs.readFileSync(adminFile(), "utf-8");
	assert.ok(!saved.includes("0407"), "never the PIN as typed");
	assert.ok(!saved.includes("answer 1"), "never an answer as typed");
	assert.ok(saved.includes("Question 1?"), "the questions as written");
	assert.deepEqual(Object.keys(JSON.parse(saved)).sort(), ["pin", "questions"]);

	assert.equal(auth.verify("0407"), true);
	assert.equal(auth.verify("0408"), false);
	assert.equal(auth.verify("407"), false);
});

test("PIN: an install's old password is gone for good", () => {
	resetState();
	// admin.json as 1.x and 2.0.0's first steps wrote it
	const salt = crypto.randomBytes(16).toString("hex");
	fs.writeFileSync(adminFile(), JSON.stringify({ username: "tanzim", salt, hash: crypto.scryptSync("old-password-123", salt, 64).toString("hex") }));

	assert.equal(auth.isSetUp(), false, "no PIN yet");
	assert.equal(fs.existsSync(adminFile()), false, "the password deleted");
	assert.equal(auth.verify("1234"), false);
	assert.deepEqual(auth.createAdmin("1234", questions()), { ok: true }, "and a PIN can be made");
});

test("PIN: changed only after the PIN there is now", () => {
	resetState();
	auth.createAdmin("1234", questions());
	assert.match(auth.changePin("1111", "5678").error, /isn't the PIN/);
	assert.match(auth.changePin("1234", "567").error, /4 digits/);
	assert.deepEqual(auth.changePin("1234", "5678"), { ok: true });
	assert.equal(auth.verify("5678"), true);
	assert.equal(auth.verify("1234"), false);
});

// --- Recovery questions ---------------------------------------------------------------

test("questions: five, each different, each with an answer", () => {
	resetState();
	assert.match(auth.createAdmin("1234", questions().slice(0, 4)).error, /Set 5/);
	const same = questions();
	same[3].question = " question 1? ";
	assert.match(auth.createAdmin("1234", same).error, /different/);
	const blank = questions();
	blank[2].answer = "   ";
	assert.match(auth.createAdmin("1234", blank).error, /Question 3 needs an answer/);
	const empty = questions();
	empty[0].question = "";
	assert.match(auth.createAdmin("1234", empty).error, /Question 1 needs a question/);
	assert.equal(auth.isSetUp(), false, "nothing made");

	// A list to pick from, all different
	assert.ok(auth.QUESTION_LIST.length >= auth.QUESTION_COUNT);
	assert.equal(new Set(auth.QUESTION_LIST).size, auth.QUESTION_LIST.length);
});

test("questions: capitals and extra spaces don't count", () => {
	assert.equal(auth.normalAnswer("  Dhaka "), "dhaka");
	assert.equal(auth.normalAnswer("New   York"), "new york");
	assert.equal(auth.normalAnswer("CAFÉ"), auth.normalAnswer("café"));
});

test("questions: changed after the PIN; one left as it was keeps its answer", () => {
	resetState();
	auth.createAdmin("1234", questions());
	assert.deepEqual(auth.questionTexts(), ["Question 1?", "Question 2?", "Question 3?", "Question 4?", "Question 5?"]);

	const rows = auth.questionTexts().map((question) => ({ question, answer: "" }));
	rows[1] = { question: "A brand new one?", answer: "Fresh" };
	assert.match(auth.changeQuestions("9999", rows).error, /isn't the PIN/);
	const noAnswer = rows.map((row) => ({ ...row }));
	noAnswer[2] = { question: "Changed, without an answer?", answer: "" };
	assert.match(auth.changeQuestions("1234", noAnswer).error, /Question 3 needs an answer/, "a new question needs its answer");
	assert.deepEqual(auth.changeQuestions("1234", rows), { ok: true });
	assert.equal(auth.questionTexts()[1], "A brand new one?");

	// The kept answers still work, and so does the new one: every question
	// asked, by picking each in turn
	const saved = JSON.parse(fs.readFileSync(adminFile(), "utf-8"));
	assert.equal(saved.questions.length, 5);
	const answers = { "Question 1?": "answer 1", "A brand new one?": "fresh", "Question 3?": "Answer 3", "Question 4?": "answer 4", "Question 5?": "answer 5" };
	const asked = auth.startRecovery();
	const checked = auth.checkRecovery(asked.id, asked.questions.map((question) => answers[question]));
	assert.ok(checked.token, "kept and new answers both right");
});

// --- Forgot PIN? -------------------------------------------------------------------------

test("questions: a development build's Getting Started can skip them; Forgot PIN? then says what to do", async () => {
	resetState();
	assert.deepEqual(auth.createAdmin("2468", null, { withoutQuestions: true }), { ok: true });
	assert.equal(auth.verify("2468"), true);
	assert.deepEqual(auth.questionTexts(), []);
	assert.match(auth.startRecovery().error, /No recovery questions were set\. On the server, deleting data\/admin\.json lets you set a new PIN\./);

	// The wizard's Skip, beside Change the PIN, only on a development build
	const { SHEETS, pinSheet } = require("../core/getting-started-page");
	assert.ok(SHEETS["admin-pin"].toString().includes("isDevBuild"));
	assert.ok(pinSheet(true).includes('<button type="button" class="glass" id="gs-questions-skip" hidden>Skip</button>'));
	assert.ok(!pinSheet(false).includes("gs-questions-skip"));
	const source = fs.readFileSync(path.join(__dirname, "..", "core", "getting-started-page.js"), "utf-8");
	assert.ok(source.includes('const without = body.skipQuestions === true && require("./version").isDevBuild();'), "a release never saves a PIN without them");
});

test("forgot: 3 of the 5, at random, in the order they were set", () => {
	resetState();
	auth.createAdmin("1234", questions());

	const seen = new Set();
	for (let i = 0; i < 40; i++) {
		const asked = auth.startRecovery();
		assert.equal(asked.questions.length, 3);
		assert.equal(new Set(asked.questions).size, 3, "three different ones");
		const order = asked.questions.map((question) => Number(question.match(/\d/)[0]));
		assert.deepEqual(order, [...order].sort((a, b) => a - b));
		seen.add(asked.questions.join("|"));
	}
	assert.ok(seen.size > 1, "a new pick each time");

	// Picked the same way as a fair shuffle: with a fixed "random", the
	// pick is the same every time
	const fixed = () => 0;
	assert.deepEqual(auth.startRecovery(fixed).questions, auth.startRecovery(fixed).questions);
});

test("forgot: all three right allows one new PIN; a wrong answer doesn't say which", () => {
	resetState();
	auth.resetRecoveries();
	auth.createAdmin("1234", questions());
	const asked = auth.startRecovery();
	const right = asked.questions.map((question) => "  ANSWER " + question.match(/\d/)[0] + " ");

	const one = [...right];
	one[1] = "nope";
	const wrong = auth.checkRecovery(asked.id, one);
	assert.equal(wrong.error, "Those answers don't match.");
	assert.equal(wrong.token, undefined);
	assert.match(auth.checkRecovery(asked.id, right.slice(0, 2)).error, /all the questions/);
	assert.match(auth.checkRecovery("made-up", right).error, /run out/);

	// The same questions stay open for another go
	const checked = auth.checkRecovery(asked.id, right);
	assert.match(checked.token, /^[0-9a-f]{64}$/);
	assert.match(auth.checkRecovery(asked.id, right).error, /run out/, "used once");

	assert.match(auth.resetPin("made-up", "5678").error, /run out/);
	assert.match(auth.resetPin(checked.token, "56").error, /4 digits/);
	assert.deepEqual(auth.resetPin(checked.token, "5678"), { ok: true });
	assert.equal(auth.verify("5678"), true);
	assert.match(auth.resetPin(checked.token, "0000").error, /run out/, "one new PIN, no more");
});

// --- Over HTTP ---------------------------------------------------------------------

async function post(port, address, body, cookie) {
	const response = await fetch(`http://127.0.0.1:${port}${address}`, {
		method: "POST",
		headers: { "Content-Type": "application/json", cookie: cookie || "" },
		body: JSON.stringify(body || {})
	});
	return { status: response.status, body: await response.json().catch(() => ({})), headers: response.headers };
}

let cookie = "";

test("boots the admin face and the welcome face", async () => {
	resetState();
	auth.resetRecoveries();
	require("../core/admin-face")();
	require("../core/control-face")();
	await waitForPort(3000);
	await waitForPort(4000);
	cookie = await signIn(3000);
});

test("forgot, over HTTP: answered on every port, even while Getting Started locks everything", async () => {
	const answersFor = (asked) => asked.questions.map((question) => TEST_QUESTIONS.find((row) => row.question === question).answer);

	// Signed out, on the welcome face's port
	const asked = await post(4000, "/omnicore-pin/forgot");
	assert.equal(asked.status, 200);
	assert.equal(asked.body.questions.length, 3);
	assert.equal(asked.headers.get("cache-control"), "no-store");
	assert.equal((await post(4000, "/omnicore-pin/answers", { id: asked.body.id, answers: ["a", "b", "c"] })).status, 403);
	const checked = await post(4000, "/omnicore-pin/answers", { id: asked.body.id, answers: answersFor(asked.body) });
	assert.equal(checked.status, 200);
	assert.equal((await post(4000, "/omnicore-pin/reset", { token: checked.body.token, pin: "8642" })).status, 200);
	assert.equal(auth.verify("8642"), true);

	// While Getting Started is on, nothing else gets through, but these do
	process.env.OMNICORE_GETTING_STARTED = "on";
	try {
		const gettingStarted = require("../core/getting-started");
		fs.rmSync(gettingStarted.datasheetPath(), { force: true });
		assert.equal(gettingStarted.needed(), true);
		assert.equal((await post(3000, "/faces", {})).status, 423);
		const again = await post(3000, "/omnicore-pin/forgot");
		assert.equal(again.status, 200);
		const right = await post(3000, "/omnicore-pin/answers", { id: again.body.id, answers: answersFor(again.body) });
		assert.equal((await post(3000, "/omnicore-pin/reset", { token: right.body.token, pin: TEST_PIN })).status, 200);
	} finally {
		process.env.OMNICORE_GETTING_STARTED = "off";
	}
	assert.equal(auth.verify(TEST_PIN), true);
	assert.equal((await post(3000, "/omnicore-pin/nothing")).status, 404);
	assert.equal((await fetch("http://127.0.0.1:3000/omnicore-pin/forgot")).status, 405);
});

test("Security: a box on the General tab, and its page", async () => {
	const home = await (await fetch("http://127.0.0.1:3000/", { headers: { cookie } })).text();
	assert.ok(home.includes('href="/security" data-tile="security"'));
	assert.ok(home.includes("Your PIN and recovery questions"));

	const page = await (await fetch("http://127.0.0.1:3000/security", { headers: { cookie } })).text();
	assert.ok(page.includes("<h1>Security</h1>"));
	assert.ok(page.includes(">Change PIN</button>") && page.includes(">Change recovery questions</button>"));
	assert.ok(page.includes("window.OmniPin"), "the dial's script");
	const securityPage = require("../core/security-page");
	assert.ok(!/—/.test(fs.readFileSync(path.join(__dirname, "..", "core", "security-page.js"), "utf-8").split("const PAGE_BODY")[1]), "no em dashes in its words");
	assert.equal(securityPage.PAGE_PATH, "/security");

	const signedOut = await fetch("http://127.0.0.1:3000/security");
	assert.ok((await signedOut.text()).includes("sign-in-dial"), "behind the sign-in");
});

test("Security: Change PIN and the recovery questions, each after the PIN", async () => {
	assert.equal((await post(3000, "/security/check", { pin: "0000" }, cookie)).status, 401);
	assert.equal((await post(3000, "/security/check", { pin: TEST_PIN }, cookie)).status, 200);
	assert.equal((await post(3000, "/security/pin", { current: "0000", pin: "1357" }, cookie)).status, 400);
	assert.equal((await post(3000, "/security/pin", { current: TEST_PIN, pin: "1357" }, cookie)).status, 200);
	assert.equal(auth.verify("1357"), true);

	assert.equal((await post(3000, "/security/questions/open", { pin: TEST_PIN }, cookie)).status, 401);
	const open = await post(3000, "/security/questions/open", { pin: "1357" }, cookie);
	assert.deepEqual(open.body.questions, TEST_QUESTIONS.map((row) => row.question));
	assert.ok(!JSON.stringify(open.body).includes("answer"), "never the answers");

	const rows = open.body.questions.map((question) => ({ question, answer: "" }));
	rows[4] = { question: "Something only I know?", answer: "Yes" };
	assert.equal((await post(3000, "/security/questions", { pin: "1357", questions: rows }, cookie)).status, 200);
	assert.equal(auth.questionTexts()[4], "Something only I know?");

	// Not signed in: nothing
	const stranger = await post(3000, "/security/pin", { current: "1357", pin: "2468" });
	assert.equal(stranger.body.ok, undefined, "the sign-in page, not an answer");
	assert.equal(auth.verify("1357"), true);
});

// --- The dial --------------------------------------------------------------------------

test("dial: its script parses, and offers what the pages use", () => {
	new Function(theme.PIN_SCRIPT);
	for (const name of ["mount", "ask", "forgot", "questions"]) {
		assert.match(theme.PIN_SCRIPT, new RegExp(`${name}: `), name);
	}
	assert.equal(theme.pinDial("x-dial"), '<div class="pin-dial" id="x-dial"></div>');
	assert.equal(theme.pinDial('bad"><script>'), '<div class="pin-dial" id="badscript"></div>', "an id can't break out");
	assert.ok(!/—/.test(theme.PIN_SCRIPT), "no em dashes in its words");
});

test("dial: the ring turns the short way round, and the keys it ignores", () => {
	// The same sum as the script's: from where the ring is to a digit
	function change(angle, digit) {
		const target = -digit * 36;
		return ((((target - angle) % 360) + 540) % 360) - 180;
	}
	assert.equal(change(0, 1), -36, "one step");
	assert.equal(change(0, 9), 36, "9 is one step the other way from 0");
	assert.equal(change(-36 * 8, 1), -108, "8 to 1: three steps one way, not seven the other");
	assert.ok(Math.abs(change(-36 * 2, 7)) <= 180);
	assert.ok(theme.PIN_SCRIPT.includes("var change = ((((target - angle) % 360) + 540) % 360) - 180;"), "the script does the same");

	assert.match(theme.PIN_SCRIPT, /\/\^\(Arrow\|Home\|End\|Page\)\/\.test\(event\.key\)\) event\.preventDefault\(\)/, "arrow keys do nothing");
	assert.match(theme.PIN_SCRIPT, /input\.inputMode = "numeric"/, "a phone's number pad");
});

test("dial: its own fonts, Antonio on the ring and Bebas Neue in the middle, each with its licence", () => {
	const css = theme.PIN_CSS;
	assert.equal((css.match(/@font-face/g) || []).length, 2);
	assert.match(css, /font-family: "OmniCore Dial Ring";\s*src: url\(data:font\/woff2;base64,/);
	assert.match(css, /font-family: "OmniCore Dial Digit";\s*src: url\(data:font\/woff2;base64,/);
	assert.match(css, /\.pin-num \{[^}]*font-family: var\(--pin-ring-font\)/);
	assert.match(css, /\.pin-digit \{[^}]*font-family: var\(--pin-digit-font\)/);
	const fonts = path.join(__dirname, "..", "core", "fonts");
	for (const file of ["pin-dial-antonio.woff2", "pin-dial-bebas-neue.woff2"]) {
		const size = fs.statSync(path.join(fonts, file)).size;
		assert.ok(size > 0 && size < 4096, `${file}: only the digits, ${size} bytes`);
	}
	assert.match(fs.readFileSync(path.join(fonts, "OFL-Antonio.txt"), "utf-8"), /Antonio Project Authors[\s\S]*SIL Open Font License, Version 1\.1/);
	assert.match(fs.readFileSync(path.join(fonts, "OFL-Bebas-Neue.txt"), "utf-8"), /Bebas Neue Project Authors[\s\S]*SIL Open Font License, Version 1\.1/);
});

test("dial: metal of its own, the lights green, yellow and red", () => {
	const css = theme.PIN_CSS;
	// Its colours are its own, not the page's: no glass, and the same
	// whatever the font colour
	const lock = css.slice(css.indexOf(".pin-lock {"), css.indexOf(".pin-rows"));
	assert.ok(!/var\(--(glass|segment|fg)/.test(lock), "the lock takes nothing from the page");
	assert.match(css, /--pin-green: #/);
	assert.match(css, /--pin-yellow: #/);
	assert.match(css, /--pin-red: #/);
	assert.match(css, /\.pin-light\.current \{ transform: scale/, "the next one bigger");
	// Its size in rem or vw, never em: an em in --pin-size would be worked
	// out against each part's own text size, putting the numbers on the rim
	const size = css.match(/--pin-size: ([^;]+);/)[1];
	assert.ok(!/\d(\.\d+)?em\b/.test(size), `--pin-size is ${size}`);
	assert.match(css, /\.pin-dial\.pin-wrong \.pin-light/);
	assert.ok(theme.uiStyles({ forceSet: "dark" }).includes(".pin-lock {") && theme.uiStyles({ forceSet: "light" }).includes(".pin-lock {"));
	const dark = theme.uiStyles({ forceSet: "dark" });
	const light = theme.uiStyles({ forceSet: "light" });
	assert.equal(dark.slice(dark.indexOf("THE PIN DIAL")), light.slice(light.indexOf("THE PIN DIAL")), "the same dial with either font colour");
});
