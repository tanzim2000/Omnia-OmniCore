// core/admin-auth.js
// The admin PIN, its recovery questions, and who is signed in.
//
// Since 2.0.0 OmniCore has an admin PIN and nothing else: 4 digits, no
// account, no username. When OmniCore comes as an operating system, the
// system's own users will decide who can do what (and several admins come
// then). The password installs had before is gone: the first time this
// version looks at data/admin.json and finds a password in it, the file is
// deleted, and Getting Started asks for a PIN, as on a new install.
//
// With the PIN come 5 recovery questions, for a forgotten PIN. Forgot
// PIN? asks 3 of them, picked at random each time; all 3 right, and a new
// PIN can be set. The questions are kept as written; the answers only as
// hashes, like the PIN. An answer ignores capitals and extra spaces:
// "Dhaka" and " dhaka " are the same answer.
//
// data/admin.json:
//
//   { "pin": { "salt": "…", "hash": "…" },
//     "questions": [ { "question": "…", "salt": "…", "hash": "…" }, … 5 ] }
//
// Nothing is stored as typed, only a scrypt hash. scrypt is deliberately
// slow and memory-hungry, which is what makes guessing a stolen hash
// slow. Each PIN and answer gets its own random salt, so the same PIN on
// two installs still gives two different hashes. (A 4-digit PIN has only
// 10,000 possibilities, so the hash slows guessing down; it can't stop it.
// There's no limit on wrong tries for now: see BACKLOG.md.)
//
// Forgot everything? Deleting data/admin.json on the host makes Getting
// Started ask for a new PIN and questions.
//
// Sessions are kept in memory only, so restarting OmniCore signs everyone
// out. For a home server that's a reasonable trade.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const paths = require("./paths");

function adminPath() {
	return path.join(paths.dataDir(), "admin.json");
}

const SESSION_COOKIE = "omnicore_session";

// How long a PIN is, how many recovery questions are set, and how many of
// them Forgot PIN? asks
const PIN_LENGTH = 4;
const QUESTION_COUNT = 5;
const QUESTIONS_ASKED = 3;

// The longest question or answer kept
const MAX_TEXT = 200;

// How long a Forgot PIN? stays open: its questions can be answered, and
// once they are, a new PIN can be set, for this long
const RECOVERY_MS = 10 * 60 * 1000;

// The questions OmniCore offers. Anyone can write their own instead, and
// a question only you know the answer to is much harder to guess than
// these are.
const QUESTION_LIST = [
	"What was the name of your first pet?",
	"What street did you grow up on?",
	"What was your childhood nickname?",
	"What was the name of your first school?",
	"What was your favourite food as a child?",
	"What was the first concert you went to?",
	"What was the first video game you played?",
	"What was the make of your first car?",
	"What's your oldest cousin's first name?",
	"What city were you in on your 18th birthday?",
	"What was the name of your best friend as a child?",
	"What's the name of the town where your parents met?"
];

// Live session tokens. Lost on restart, by design.
const sessions = new Set();

// Forgot PIN? in progress, by id: { indices, at } while the questions are
// being answered. And the PIN resets the right answers allowed, by token.
const recoveries = new Map();
const resets = new Map();

// --- Reading and writing data/admin.json ---------------------------------------

// What's in data/admin.json, or null when there's no PIN. A file from
// before 2.0.0 holds a password instead: it's deleted here, for good.
function readAdmin() {
	let saved;
	try {
		saved = JSON.parse(fs.readFileSync(adminPath(), "utf-8"));
	} catch (error) {
		return null;
	}

	if (!saved || !saved.pin || !saved.pin.hash) {
		try {
			fs.rmSync(adminPath(), { force: true });
		} catch (error) {
			// Left where it is: it's still never read as a PIN
		}
		return null;
	}

	return saved;
}

function writeAdmin(admin) {
	fs.mkdirSync(path.dirname(adminPath()), { recursive: true });
	const temporary = `${adminPath()}.new`;
	fs.writeFileSync(temporary, JSON.stringify(admin, null, "\t"));
	fs.renameSync(temporary, adminPath());
}

// Has the admin PIN been made yet?
function isSetUp() {
	return readAdmin() !== null;
}

// --- Hashing -------------------------------------------------------------------------

// Hash something with the given salt. 64 bytes out, as hex.
function hashWith(text, salt) {
	return crypto.scryptSync(String(text), salt, 64).toString("hex");
}

// A new { salt, hash } for something typed
function sealed(text) {
	const salt = crypto.randomBytes(16).toString("hex");
	return { salt, hash: hashWith(text, salt) };
}

// Whether something typed matches a stored { salt, hash }. Compared in
// constant time: a normal === returns sooner on an early mismatch, and
// that difference in time can give the hash away.
function matches(text, stored) {
	if (!stored || !stored.salt || !stored.hash) return false;
	const attempt = Buffer.from(hashWith(text, stored.salt), "hex");
	const kept = Buffer.from(stored.hash, "hex");
	return attempt.length === kept.length && crypto.timingSafeEqual(attempt, kept);
}

// --- The PIN ---------------------------------------------------------------------------

// Exactly 4 digits, 0 to 9
function isPin(value) {
	return typeof value === "string" && new RegExp(`^[0-9]{${PIN_LENGTH}}$`).test(value);
}

const NOT_A_PIN = `A PIN is ${PIN_LENGTH} digits.`;

// Check a PIN against the stored one
function verify(pin) {
	const admin = readAdmin();
	if (!admin || !isPin(pin)) return false;
	return matches(pin, admin.pin);
}

// --- Recovery questions ---------------------------------------------------------------

// An answer the way it's compared: capitals and extra spaces don't count
// (and letters that can be typed two ways, like "é", are made one way)
function normalAnswer(text) {
	return String(text || "")
		.normalize("NFKC")
		.trim()
		.replace(/\s+/g, " ")
		.toLowerCase();
}

// A question the way it's kept: spaces tidied, nothing else changed
function tidyQuestion(text) {
	return String(text || "").trim().replace(/\s+/g, " ");
}

// The questions as sent ([{ question, answer }, … 5]): what's wrong with
// them in words, or null when they're fine. `keep` (Settings) is the
// questions already stored: a row with the same question and no answer
// keeps the answer it had.
function questionsProblem(rows, keep) {
	if (!Array.isArray(rows) || rows.length !== QUESTION_COUNT) {
		return `Set ${QUESTION_COUNT} recovery questions.`;
	}

	const seen = new Set();
	for (let i = 0; i < rows.length; i++) {
		const row = rows[i] || {};
		const question = tidyQuestion(row.question);
		const answer = normalAnswer(row.answer);
		const number = i + 1;

		if (!question) return `Question ${number} needs a question.`;
		if (question.length > MAX_TEXT) return `Question ${number} is too long.`;
		if (seen.has(question.toLowerCase())) return "Each question has to be a different one.";
		seen.add(question.toLowerCase());

		if (answer.length > MAX_TEXT) return `The answer to question ${number} is too long.`;
		const kept = keep && keep[i] && keep[i].question === question;
		if (!answer && !kept) return `Question ${number} needs an answer.`;
	}

	return null;
}

// The questions as they're stored: each with its answer hashed, or, in
// Settings, the stored answer kept when none was given
function sealQuestions(rows, keep) {
	return rows.map((row, i) => {
		const question = tidyQuestion(row.question);
		const answer = normalAnswer(row.answer);
		if (!answer && keep && keep[i] && keep[i].question === question) return keep[i];
		return { question, ...sealed(answer) };
	});
}

// --- Making and changing ---------------------------------------------------------------

// Make the admin PIN and its recovery questions. Only works once:
// there's no way to overwrite them through this, which stops anyone who
// reaches the setup later from taking OmniCore over.
// `withoutQuestions`: the PIN alone (a development build's Getting
// Started can skip them); Forgot PIN? then has nothing to ask
function createAdmin(pin, questions, options = {}) {
	if (isSetUp()) return { error: "The admin PIN is already set." };
	if (!isPin(pin)) return { error: NOT_A_PIN };

	if (options.withoutQuestions) {
		writeAdmin({ pin: sealed(pin), questions: [] });
		return { ok: true };
	}

	const problem = questionsProblem(questions);
	if (problem) return { error: problem };

	writeAdmin({ pin: sealed(pin), questions: sealQuestions(questions) });
	return { ok: true };
}

// A new PIN, after the current one (Settings, Security)
function changePin(current, next) {
	const admin = readAdmin();
	if (!admin) return { error: "There's no admin PIN yet." };
	if (!verify(current)) return { error: "That isn't the PIN." };
	if (!isPin(next)) return { error: NOT_A_PIN };

	admin.pin = sealed(next);
	writeAdmin(admin);
	return { ok: true };
}

// The questions as written, without their answers (Settings, Security,
// after the PIN)
function questionTexts() {
	const admin = readAdmin();
	return admin && Array.isArray(admin.questions) ? admin.questions.map((row) => row.question) : [];
}

// New recovery questions, after the PIN (Settings, Security). A question
// left as it was, with no answer typed, keeps its answer.
function changeQuestions(pin, rows) {
	const admin = readAdmin();
	if (!admin) return { error: "There's no admin PIN yet." };
	if (!verify(pin)) return { error: "That isn't the PIN." };

	const keep = Array.isArray(admin.questions) ? admin.questions : [];
	const problem = questionsProblem(rows, keep);
	if (problem) return { error: problem };

	admin.questions = sealQuestions(rows, keep);
	writeAdmin(admin);
	return { ok: true };
}

// --- Forgot PIN? -------------------------------------------------------------------------

// Old Forgot PIN?s and resets let go
function forgetOld(now) {
	for (const [id, entry] of recoveries) if (now - entry.at > RECOVERY_MS) recoveries.delete(id);
	for (const [token, at] of resets) if (now - at > RECOVERY_MS) resets.delete(token);
}

// 3 of the 5 questions, picked at random: { id, questions }, the id to
// send back with the answers. Opening Forgot PIN? again picks again.
function startRecovery(random) {
	const admin = readAdmin();
	if (!admin || !Array.isArray(admin.questions) || admin.questions.length < QUESTIONS_ASKED) {
		return { error: "No recovery questions were set. On the server, deleting data/admin.json lets you set a new PIN." };
	}

	const now = Date.now();
	forgetOld(now);

	// A fair shuffle (Fisher-Yates), then the first 3, put back in the
	// order they were set in
	const pick = random || ((below) => crypto.randomInt(below));
	const order = admin.questions.map((row, i) => i);
	for (let i = order.length - 1; i > 0; i--) {
		const j = pick(i + 1);
		[order[i], order[j]] = [order[j], order[i]];
	}
	const indices = order.slice(0, QUESTIONS_ASKED).sort((a, b) => a - b);

	const id = crypto.randomBytes(16).toString("hex");
	recoveries.set(id, { indices, at: now });
	return { id, questions: indices.map((i) => admin.questions[i].question) };
}

// The answers to a Forgot PIN?'s questions, in the order they were asked.
// All right: { token } that allows one new PIN. Otherwise { error },
// never saying which answer was wrong. The questions stay open, so a
// mistyped answer can be fixed.
function checkRecovery(id, answers) {
	const now = Date.now();
	forgetOld(now);

	const entry = recoveries.get(String(id || ""));
	const admin = readAdmin();
	if (!entry || !admin) return { error: "These questions have run out. Press Forgot PIN? again." };
	if (!Array.isArray(answers) || answers.length !== entry.indices.length) {
		return { error: "Answer all the questions." };
	}

	// Every answer is checked, even after a wrong one, so the time taken
	// doesn't say which one it was
	let right = true;
	entry.indices.forEach((index, i) => {
		if (!matches(normalAnswer(answers[i]), admin.questions[index])) right = false;
	});
	if (!right) return { error: "Those answers don't match." };

	recoveries.delete(String(id));
	const token = crypto.randomBytes(32).toString("hex");
	resets.set(token, now);
	return { token };
}

// The new PIN, after the right answers. Anyone already signed in stays
// signed in: they got in with the PIN before, and Forgot PIN? can be used
// from inside Settings too (its Security page).
function resetPin(token, pin) {
	const now = Date.now();
	forgetOld(now);

	if (!resets.has(String(token || ""))) return { error: "This has run out. Press Forgot PIN? again." };
	if (!isPin(pin)) return { error: NOT_A_PIN };

	const admin = readAdmin();
	if (!admin) return { error: "There's no admin PIN yet." };

	admin.pin = sealed(pin);
	writeAdmin(admin);
	resets.delete(String(token));
	return { ok: true };
}

// For the tests: nothing half done
function resetRecoveries() {
	recoveries.clear();
	resets.clear();
}

// --- Sessions -----------------------------------------------------------------------------

function createSession() {
	const token = crypto.randomBytes(32).toString("hex");
	sessions.add(token);
	return token;
}

function destroySession(token) {
	sessions.delete(token);
}

// Pull a named cookie out of the request
function readCookie(req, name) {
	const header = req.headers.cookie || "";

	for (const part of header.split(";")) {
		const separator = part.indexOf("=");
		if (separator === -1) continue;

		if (part.slice(0, separator).trim() === name) {
			return part.slice(separator + 1).trim();
		}
	}

	return null;
}

function isLoggedIn(req) {
	const token = readCookie(req, SESSION_COOKIE);
	return token !== null && sessions.has(token);
}

// Send the session cookie. HttpOnly means page JavaScript can't read it,
// which blocks a whole class of token theft. SameSite=Strict means the
// browser won't attach it to requests coming from other sites.
// The sign-in cookie, as a Set-Cookie value
function sessionCookie(token) {
	return SESSION_COOKIE + "=" + token + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800";
}

function setSessionCookie(res, token) {
	res.setHeader("Set-Cookie", sessionCookie(token));
}

function clearSessionCookie(res) {
	res.setHeader(
		"Set-Cookie",
		SESSION_COOKIE + "=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"
	);
}

module.exports = {
	PIN_LENGTH,
	QUESTION_COUNT,
	QUESTIONS_ASKED,
	QUESTION_LIST,
	isSetUp,
	isPin,
	normalAnswer,
	createAdmin,
	verify,
	changePin,
	questionTexts,
	changeQuestions,
	startRecovery,
	checkRecovery,
	resetPin,
	resetRecoveries,
	createSession,
	destroySession,
	isLoggedIn,
	readCookie,
	setSessionCookie,
	sessionCookie,
	clearSessionCookie,
	SESSION_COOKIE
};
