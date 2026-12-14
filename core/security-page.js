// core/security-page.js
// Settings' Security page (/security), from the Security box on the
// General tab: the admin PIN and its recovery questions.
//
//   PIN                  Change PIN: the PIN now (with Forgot PIN?), then
//                        the new one, then the same again
//   Recovery questions   Change recovery questions: the PIN first, then
//                        the 5 questions as they are, any of which can be
//                        changed. A question left as it was, with its
//                        answer left empty, keeps the answer it had.
//
// Every route here is behind Settings' sign-in. The PIN and questions
// themselves are in admin-auth.js; the dial and the questions' boxes are
// the central theme's (PIN_SCRIPT in ui-theme.js).

const auth = require("./admin-auth");

const PAGE_PATH = "/security";

// The same layout as Factory reset: the title in a box over the two
// boxes, in the middle of the screen
const PAGE_BODY = `
	<div class="bento">
		<div class="segment">
			<h1>Security</h1>
			<p class="lede">The admin PIN, and the recovery questions for the day it's forgotten.</p>
		</div>
		<div class="bento-row two top">
			<div class="segment" id="sec-pin-box">
				<h2>PIN</h2>
				<p class="hint">The 4-digit PIN for Settings, Getting Started and showing a saved Wi&#8209;Fi password.</p>
				<div id="sec-pin-flow" hidden>
					<p class="lede" id="sec-pin-words"></p>
					<div id="sec-pin-dial"></div>
				</div>
				<div class="buttons">
					<button type="button" class="glass" id="sec-pin-change">Change PIN</button>
					<button type="button" class="glass" id="sec-pin-cancel" hidden>Cancel</button>
				</div>
				<p class="status" id="sec-pin-status" role="status"></p>
			</div>
			<div class="segment" id="sec-questions-box">
				<h2>Recovery questions</h2>
				<p class="hint">5 questions for a forgotten PIN. Forgot PIN? asks 3 of them, picked at random each time.</p>
				<div id="sec-questions-flow" hidden>
					<div id="sec-questions-dial"></div>
					<div id="sec-questions-form" hidden>
						<div id="sec-questions"></div>
					</div>
				</div>
				<div class="buttons">
					<button type="button" class="glass" id="sec-questions-change">Change recovery questions</button>
					<button type="button" class="glass" id="sec-questions-save" hidden>Save</button>
					<button type="button" class="glass" id="sec-questions-cancel" hidden>Cancel</button>
				</div>
				<p class="status" id="sec-questions-status" role="status"></p>
			</div>
		</div>
	</div>`;

function pageScript() {
	return `
	(function () {
		async function postJson(address, body) {
			var response = await fetch(address, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(body || {})
			});
			var answer = await response.json().catch(function () { return {}; });
			return { ok: response.ok, answer: answer };
		}

		function say(id, text, bad) {
			var line = document.getElementById(id);
			line.textContent = text || "";
			line.className = "status" + (bad ? " bad" : "");
		}

		// --- Change PIN -------------------------------------------------------
		var pinFlow = document.getElementById("sec-pin-flow");
		var pinWords = document.getElementById("sec-pin-words");
		var pinChange = document.getElementById("sec-pin-change");
		var pinCancel = document.getElementById("sec-pin-cancel");

		function pinDone(text) {
			pinFlow.hidden = true;
			pinCancel.hidden = true;
			pinChange.hidden = false;
			say("sec-pin-status", text || "");
		}

		pinChange.addEventListener("click", function () {
			say("sec-pin-status", "");
			pinChange.hidden = true;
			pinCancel.hidden = false;
			pinFlow.hidden = false;
			pinWords.textContent = "First, the PIN you have now.";
			var current = null;
			OmniPin.mount(document.getElementById("sec-pin-dial"), {
				forgot: true,
				onPin: async function (pin) {
					var reply = await postJson("/security/check", { pin: pin });
					if (!reply.ok) return reply.answer.error || "That isn't the PIN.";
					current = pin;
					// Right: the new one, twice
					setTimeout(function () {
						pinWords.textContent = "Now the new PIN, then the same again.";
						OmniPin.mount(document.getElementById("sec-pin-dial"), {
							rows: 2,
							labels: ["New PIN", "Again"],
							onPin: async function (fresh) {
								var saved = await postJson("/security/pin", { current: current, pin: fresh });
								if (!saved.ok) return saved.answer.error || "That didn't work.";
								setTimeout(function () { pinDone("Your PIN is changed."); }, 400);
								return null;
							}
						}).focus();
					}, 400);
					return null;
				}
			}).focus();
		});
		pinCancel.addEventListener("click", function () { pinDone(""); });

		// --- Recovery questions -------------------------------------------------
		var questionsFlow = document.getElementById("sec-questions-flow");
		var questionsDial = document.getElementById("sec-questions-dial");
		var questionsForm = document.getElementById("sec-questions-form");
		var questionsChange = document.getElementById("sec-questions-change");
		var questionsSave = document.getElementById("sec-questions-save");
		var questionsCancel = document.getElementById("sec-questions-cancel");
		var form = null;
		var pinForQuestions = null;

		function questionsDone(text) {
			questionsFlow.hidden = true;
			questionsForm.hidden = true;
			questionsSave.hidden = true;
			questionsCancel.hidden = true;
			questionsChange.hidden = false;
			pinForQuestions = null;
			say("sec-questions-status", text || "");
		}

		questionsChange.addEventListener("click", function () {
			say("sec-questions-status", "");
			questionsChange.hidden = true;
			questionsCancel.hidden = false;
			questionsFlow.hidden = false;
			questionsDial.hidden = false;
			OmniPin.mount(questionsDial, {
				forgot: true,
				onPin: async function (pin) {
					var reply = await postJson("/security/questions/open", { pin: pin });
					if (!reply.ok) return reply.answer.error || "That isn't the PIN.";
					pinForQuestions = pin;
					setTimeout(function () {
						questionsDial.hidden = true;
						questionsForm.hidden = false;
						questionsSave.hidden = false;
						form = OmniPin.questions(document.getElementById("sec-questions"), {
							list: ${JSON.stringify(auth.QUESTION_LIST)},
							existing: reply.answer.questions
						});
						var first = questionsForm.querySelector("select");
						if (first) first.focus();
					}, 400);
					return null;
				}
			}).focus();
		});

		// The shared Save button (omniSave): it says Saved, or what went
		// wrong; a box of a bigger page, so it stays here, and closes the
		// form once Saved has shown
		questionsSave.addEventListener("click", function () {
			var problem = form.problem();
			if (problem) { say("sec-questions-status", problem, true); return; }
			say("sec-questions-status", "");

			function failed(words) {
				var error = new Error(words);
				error.say = String(words).replace(/\\.$/, "");
				return error;
			}

			omniSave(questionsSave, async function () {
				var reply;
				try {
					reply = await postJson("/security/questions", { pin: pinForQuestions, questions: form.values() });
				} catch (error) {
					throw failed("Couldn't reach OmniCore");
				}
				if (!reply.ok) throw failed(reply.answer.error || "That didn't work");
			}).then(function (done) {
				if (done) setTimeout(function () { questionsDone("Your recovery questions are changed."); }, 1800);
			});
		});
		questionsCancel.addEventListener("click", function () { questionsDone(""); });
	})();`;
}

// The routes, on the admin face after sign-in. `page` is the admin face's
// page(), so the Security page looks like the rest of Settings.
function attach(app, { page }) {
	app.get(PAGE_PATH, (req, res) => {
		res.send(page("Security", PAGE_BODY, pageScript(), "centered", "/"));
	});

	// Whether a PIN is the PIN (the first step of Change PIN)
	app.post("/security/check", (req, res) => {
		if (!auth.verify((req.body || {}).pin)) {
			res.status(401).json({ error: "That isn't the PIN." });
			return;
		}
		res.json({ ok: true });
	});

	app.post("/security/pin", (req, res) => {
		const body = req.body || {};
		const result = auth.changePin(body.current, body.pin);
		res.status(result.error ? 400 : 200).json(result);
	});

	// The questions as they are (not their answers), after the PIN
	app.post("/security/questions/open", (req, res) => {
		if (!auth.verify((req.body || {}).pin)) {
			res.status(401).json({ error: "That isn't the PIN." });
			return;
		}
		res.setHeader("Cache-Control", "no-store");
		res.json({ questions: auth.questionTexts() });
	});

	app.post("/security/questions", (req, res) => {
		const body = req.body || {};
		const result = auth.changeQuestions(body.pin, body.questions);
		res.status(result.error ? 400 : 200).json(result);
	});
}

module.exports = { attach, PAGE_PATH };
