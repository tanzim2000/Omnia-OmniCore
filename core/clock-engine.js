// core/clock-engine.js
// OmniCore's clock engine (since 2.1.0): what keeps a `time` block ticking
// on a theme's page, so no theme has to do that arithmetic itself.
//
// Nothing server-side ticks (docs/Architecture.md): a module says what
// instant it is once, when it's asked, and the page is the only thing
// alive in between. So this script is put on every theme page, with the
// rest of OmniCore's client script (face-loader.js), and does the ticking
// there, in the browser, from the block the theme already has. Nothing
// new comes over the network every second: a poll only sets the engine's
// starting point again, like setting a watch.
//
// A theme draws each clock its own way (its `clockFaces`, editor-file.js)
// and asks the engine what to draw:
//
//   omniClock.read(block, settings)
//       What a `time` block reads right now, or null for anything else.
//       `settings` is the widget's theme settings (its themeConfig): the
//       engine reads its 12 or 24 hours from there (clockHours), so a
//       theme never has to. true works too, for 12-hour.
//
//       A clock reads as
//         { kind: "clock", hours (0-23), hour (as shown: 1-12 in 12-hour,
//           0-23 otherwise), minutes, seconds, meridiem ("AM"/"PM", or ""
//           in 24-hour), hour12, time ("20:41" or "8:41"), text ("20:41"
//           or "8:41 PM"), seconds2 ("07"), year, month (1-12), day,
//           weekday (0 Sunday to 6), weekdayName, monthName, timezone }
//       A timer reads as
//         { kind: "timer", position (seconds now), counting ("up" or
//           "down"), running, done (at its end), duration (or null),
//           fraction (0 to 1 of its duration, or null), days, hours,
//           minutes, seconds, text ("3d 4h", "1:02:03" or "2:59") }
//
//   omniClock.tick(callback, { every: "second" | "minute" })
//       Calls back on every second (or every minute, for a face with no
//       seconds), on OmniCore's seconds rather than the screen's own, so
//       every clock on the page turns over together. Returns a function
//       that stops it.
//
// How it keeps time: the first time it's handed a block, it notes when,
// on the page's steady clock (performance.now, which a change to the
// screen's clock doesn't move), and counts on from the block's instant.
// A theme hands it the newest block after every poll, and that one is
// the new starting point: a clock never drifts for long, and the time
// zone's own rules (daylight saving) come from the browser, at every
// moment, not just at a poll.
//
// The text stand-in OmniCore puts on every block (envelope.js) says the
// same as `text` here, frozen at the moment it was made.

const CLOCK_SCRIPT = `<script>
(function () {
	if (window.omniClock) return;

	// When each block was first seen, on this page's steady clock
	var seen = new WeakMap();

	// How far OmniCore's clock is ahead of this page's, from the newest
	// block seen, so ticks land on OmniCore's seconds
	var ahead = 0;

	// One formatter per time zone, kept: made once, used every second
	var formatters = {};

	var DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
	var MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

	function pad(number) {
		return (number < 10 ? "0" : "") + number;
	}

	// When a block was first handed over, on the steady clock
	function anchorOf(block) {
		var at = seen.get(block);
		if (at === undefined) {
			at = performance.now();
			seen.set(block, at);
			var then = Date.parse(block.timestamp);
			if (isFinite(then)) ahead = then - Date.now();
		}
		return at;
	}

	// Seconds since a block's instant, counted on this page
	function elapsedOf(block) {
		var at = anchorOf(block);
		return Math.max(0, (performance.now() - at) / 1000);
	}

	// The instant a clock reads now, in milliseconds
	function instantOf(block) {
		var then = Date.parse(block.timestamp);
		if (!isFinite(then)) return Date.now() + ahead;
		return then + elapsedOf(block) * 1000;
	}

	// A formatter for a zone, or for the browser's own when the name
	// isn't one there is
	function formatterFor(zone) {
		var key = zone || "";
		if (!formatters[key]) {
			var options = { hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" };
			try {
				formatters[key] = new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: zone }, options));
			} catch (error) {
				formatters[key] = new Intl.DateTimeFormat("en-US", options);
			}
		}
		return formatters[key];
	}

	function readClock(block, hour12) {
		var parts = {};
		formatterFor(block.timezone).formatToParts(new Date(instantOf(block))).forEach(function (part) {
			if (part.type !== "literal") parts[part.type] = Number(part.value);
		});

		var hours = parts.hour % 24;
		var hour = hour12 ? (hours % 12 || 12) : hours;
		var meridiem = hour12 ? (hours < 12 ? "AM" : "PM") : "";
		var time = (hour12 ? String(hour) : pad(hours)) + ":" + pad(parts.minute);
		var weekday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();

		return {
			kind: "clock",
			hours: hours,
			hour: hour,
			minutes: parts.minute,
			seconds: parts.second,
			seconds2: pad(parts.second),
			meridiem: meridiem,
			hour12: hour12,
			time: time,
			text: time + (meridiem ? " " + meridiem : ""),
			year: parts.year,
			month: parts.month,
			day: parts.day,
			weekday: weekday,
			weekdayName: DAY_NAMES[weekday],
			monthName: MONTH_NAMES[parts.month - 1],
			timezone: block.timezone || ""
		};
	}

	// A timer now: from where it was at its instant, counting up or down
	// while it runs, stopping at its end (0 down, its duration up). The
	// same sums as the text stand-in (envelope.js timerPosition).
	function readTimer(block) {
		var start = Math.max(0, Number(block.position) || 0);
		var duration = Number(block.duration) > 0 ? Number(block.duration) : null;
		var elapsed = block.running ? elapsedOf(block) : 0;
		var down = block.counting === "down";
		var position = down ? Math.max(0, start - elapsed) : (duration === null ? start + elapsed : Math.min(duration, start + elapsed));
		var done = down ? position <= 0 : duration !== null && position >= duration;

		// Counting down, a second shows until it's fully gone (3:00 until
		// 2:59.0); counting up, once it's done
		var whole = down ? Math.ceil(position) : Math.floor(position);
		var days = Math.floor(whole / 86400);
		var hours = Math.floor((whole % 86400) / 3600);
		var minutes = Math.floor((whole % 3600) / 60);
		var seconds = whole % 60;
		var text = days >= 1
			? days + "d " + hours + "h"
			: (hours > 0 ? hours + ":" + pad(minutes) : String(minutes)) + ":" + pad(seconds);

		return {
			kind: "timer",
			position: position,
			counting: down ? "down" : "up",
			running: Boolean(block.running) && !done,
			done: done,
			duration: duration,
			fraction: duration === null ? null : Math.max(0, Math.min(1, position / duration)),
			days: days,
			hours: hours,
			minutes: minutes,
			seconds: seconds,
			text: text
		};
	}

	function read(block, settings) {
		if (!block || block.type !== "time") return null;
		var hour12 = settings === true || Boolean(settings && (settings.clockHours === "12-hour" || settings.hour12 === true));
		if (block.kind === "clock") return readClock(block, hour12);
		if (block.kind === "timer") return readTimer(block);
		return null;
	}

	// Calls back on every second or minute of OmniCore's clock
	function tick(callback, options) {
		var every = options && options.every === "minute" ? 60000 : 1000;
		var timer = null;
		var stopped = false;

		function next() {
			if (stopped) return;
			var now = Date.now() + ahead;
			timer = setTimeout(function () {
				if (stopped) return;
				try {
					callback();
				} finally {
					next();
				}
			}, every - (now % every) + 5);
		}

		next();
		return function stop() {
			stopped = true;
			clearTimeout(timer);
		};
	}

	window.omniClock = { version: 1, read: read, tick: tick };
})();
</script>`;

module.exports = { CLOCK_SCRIPT };
