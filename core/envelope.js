// core/envelope.js
// Turns whatever a module returned into content blocks.
//
// THE CONTENT CONTRACT
//
// A module describes WHAT it has, never how it should look. It returns a
// list of blocks:
//
//   { type: "text",       value, emphasis: "primary"|"secondary"|"body" }
//   { type: "quote",      value }
//   { type: "pair",       label, value, emphasis?: "primary"|"secondary" }
//   { type: "image",      url, alt, fit: "cover"|"contain" }
//   { type: "background", url }
//   { type: "progress",   value: 0..1, label }
//   { type: "qr",         value, label?, fallback? }
//
// A "pair" is a NAME and a VALUE kept apart. A module always sends both;
// whether a theme draws the name, hides it, or puts it elsewhere is the
// theme's decision. A module must never fold a label into a value string —
// that is a module deciding how it looks, which is exactly what the split
// exists to prevent. `emphasis` says which pair matters most; what that
// looks like is still the theme's call.
//
// "image" is a picture the tile should show. "background" is a picture
// meant to sit behind something — the module says what the picture is FOR,
// and the theme decides where that ends up.
//
// "qr" is something to be scanned. The module sends only what the code
// should hold; OmniCore draws the code itself and hands the theme an
// `svg` alongside it (see withQrDrawing below, and core/qr.js). A theme
// that can't draw one prints what's in it instead, unless the block has a
// `fallback`: the words to print in its place. That's for a code holding
// something that shouldn't be read out as text, like a Wi-Fi login.
//
// Every block also carries a `text` string: its plain-text rendering. A
// theme that has never heard of a block type falls back to that and still
// looks fine. That fallback is what lets the type list grow without
// breaking themes people already installed.
//
// Modules may also return the older flat shape — title, primary, secondary
// and details — and OmniCore converts it here. So a module only moves to
// blocks when it needs something the flat shape can't express, and themes
// only ever deal with blocks.

const qr = require("./qr");

// Every type of block there is. A module's pieces are each one of these
// (core/pieces.js), so a theme always knows what it's being handed.
const BLOCK_TYPES = ["text", "quote", "pair", "image", "background", "progress", "qr", "time", "graphdata", "event"];

// The kinds of `time` block (since 2.1.0): a `clock` says what time it is
// somewhere; a `timer` says how much time, counting up or down (what were
// countdown, stopwatch and position before 2.1.0, never sent by any
// module). A module's time pieces say which kind they are (pieces.js).
const TIME_KINDS = ["clock", "timer"];

// How long a timer is right now, in seconds, worked out the same way as
// OmniCore's clock engine on a theme's page (clock-engine.js): from where
// it was at `timestamp`, counting up or down while it runs, and stopping
// at its end (0 going down, its duration going up). `now` is a Date.
function timerPosition(block, now) {
	const start = Math.max(0, Number(block.position) || 0);
	const duration = Number(block.duration) > 0 ? Number(block.duration) : null;
	const then = Date.parse(block.timestamp);
	const elapsed = block.running && Number.isFinite(then) ? Math.max(0, (now.getTime() - then) / 1000) : 0;

	if (block.counting === "down") return Math.max(0, start - elapsed);
	const up = start + elapsed;
	return duration === null ? up : Math.min(duration, up);
}

// A timer in words, as a theme with no timer face shows it: "3d 4h" from a
// day on, then "H:MM:SS", then "M:SS"
function timerWords(seconds) {
	const whole = Math.max(0, Math.floor(seconds));
	const days = Math.floor(whole / 86400);
	if (days >= 1) return `${days}d ${Math.floor((whole % 86400) / 3600)}h`;
	return formatDuration(whole);
}

// Formats a count of seconds as "M:SS", or "H:MM:SS" once it's over an
// hour — shared by every `time` kind that has to show elapsed or
// remaining seconds as a fallback.
function formatDuration(totalSeconds) {
	const seconds = Math.max(0, Math.round(Number(totalSeconds) || 0));
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const secs = seconds % 60;

	const paddedSecs = String(secs).padStart(2, "0");

	if (hours > 0) {
		return `${hours}:${String(minutes).padStart(2, "0")}:${paddedSecs}`;
	}

	return `${minutes}:${paddedSecs}`;
}

// ---------------------------------------------------------------------
// Event dates
//
// An `event` block carries its dates in one of two deliberately different
// shapes, and which one it is carries real meaning:
//
//   "2026-09-15T09:00:00.000Z"  an INSTANT — a specific moment
//   "2026-09-20"                a DATE — a whole calendar day, no time
//
// An all-day event genuinely has no time and no timezone attached. The
// bare form is how it says so, and it must never be turned into an
// instant: `new Date("2026-09-20")` is read by JavaScript as UTC
// midnight, which is the evening of the 19th anywhere west of UTC — the
// event would land on the wrong day. So the bare form is taken apart by
// hand and rebuilt as a local date, where a calendar day belongs.
function readEventDate(value) {
	if (typeof value !== "string") {
		return null;
	}

	const dateOnly = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

	if (dateOnly) {
		return {
			allDay: true,
			date: new Date(
				Number(dateOnly[1]),
				Number(dateOnly[2]) - 1,
				Number(dateOnly[3])
			)
		};
	}

	const instant = new Date(value);

	if (Number.isNaN(instant.getTime())) {
		return null;
	}

	return { allDay: false, date: instant };
}

function isSameDay(a, b) {
	return (
		a.getFullYear() === b.getFullYear() &&
		a.getMonth() === b.getMonth() &&
		a.getDate() === b.getDate()
	);
}

function formatDay(date) {
	return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatClock(date) {
	return date.toLocaleTimeString("en-US", {
		hour: "numeric",
		minute: "2-digit"
	});
}

// When an event happens, as plainly as it can be said.
//
// This is only ever the FALLBACK rendering — a theme that understands
// `event` blocks does its own thing with the raw dates and never sees
// this. So it aims at "readable in one line", not at completeness.
function describeWhen(start, end) {
	const startDay = formatDay(start.date);

	if (start.allDay) {
		// One day, or a span. A multi-day all-day event reports the last
		// day it's actually on, so the two ends can be printed as-is.
		if (!end || isSameDay(start.date, end.date)) {
			return startDay;
		}

		return `${startDay} – ${formatDay(end.date)}`;
	}

	const startTime = formatClock(start.date);

	// An event with no duration — the feed gave no end at all
	if (!end || end.date.getTime() === start.date.getTime()) {
		return `${startDay}, ${startTime}`;
	}

	if (isSameDay(start.date, end.date)) {
		return `${startDay}, ${startTime} – ${formatClock(end.date)}`;
	}

	return `${startDay}, ${startTime} – ${formatDay(end.date)}, ${formatClock(
		end.date
	)}`;
}

// Give a block a plain-text form if it doesn't already have one.
// `options.hour12`: a clock reads as 12-hour ("8:36 PM"), as the widget is
// set in its theme (clockHours); otherwise 24-hour ("20:36"), the way a
// module means every time it sends.
function withFallbackText(block, options = {}) {
	if (block.text) {
		return block;
	}

	let text = "";

	if (block.type === "text" || block.type === "quote") {
		text = String(block.value === undefined ? "" : block.value);
	} else if (block.type === "pair") {
		text = block.label + ": " + block.value;
	} else if (block.type === "image" || block.type === "background") {
		text = block.alt || "";
	} else if (block.type === "progress") {
		text = Math.round(Number(block.value) * 100) + "%";
	} else if (block.type === "time") {
		// A raw instant, in whichever IANA zone the module resolved —
		// see docs/Architecture.md. Every `kind` shares one `timestamp`;
		// what else there is to say depends on which kind it is. Frozen at
		// the moment it's made: a theme that draws clocks ticks them with
		// OmniCore's clock engine (clock-engine.js) instead.
		const instant = new Date(block.timestamp);

		if (block.kind === "clock") {
			const format = {
				hour: "numeric",
				minute: "2-digit",
				hourCycle: options.hour12 ? "h12" : "h23"
			};

			try {
				text = new Intl.DateTimeFormat("en-US", { ...format, timeZone: block.timezone }).format(instant);
			} catch (error) {
				// An invalid or missing IANA zone name shouldn't take the
				// whole tile down — fall back to the system's own zone.
				text = new Intl.DateTimeFormat("en-US", format).format(instant);
			}
		} else if (block.kind === "timer") {
			// Where it is now, of its whole length when it has one. Counting
			// down, a second shows until it's fully gone (3:00 until
			// 2:59.0), as any countdown reads; counting up, once it's done.
			const position = timerPosition(block, new Date());
			const now = timerWords(block.counting === "down" ? Math.ceil(position) : Math.floor(position));
			text = Number(block.duration) > 0 ? `${now} / ${timerWords(block.duration)}` : now;
		}
	} else if (block.type === "graphdata") {
		// The fallback for a theme with no chart support is the most
		// recent value, not the shape of the whole series — a theme that
		// can't draw a graph still shouldn't show nothing.
		const points = Array.isArray(block.points) ? block.points : [];
		const latest = points[points.length - 1];

		text =
			latest === undefined
				? "No data"
				: String(latest.y) + (block.unit ? " " + block.unit : "");
	} else if (block.type === "event") {
		// One event. The fallback is a single readable line — a theme
		// that can't draw a calendar should still be able to list what's
		// on, the same way one that can't draw a chart still shows a
		// number.
		const summary = block.summary || "(no title)";
		const start = readEventDate(block.start);
		const end = readEventDate(block.end);

		// A block with an unreadable start is still worth showing by
		// name; dropping it entirely would be worse than saying less.
		text = start ? `${describeWhen(start, end)}: ${summary}` : summary;
	} else if (block.type === "qr") {
		// A theme that can't draw the code can still print what's in it.
		// For a link — which is what a QR code nearly always holds — that
		// is genuinely usable: somebody can type it in by hand.
		// A `fallback` says what to print instead (a Wi-Fi login prints the
		// network's name, not the line of code it's written in)
		const value = String(block.value === undefined ? "" : block.value);
		text =
			typeof block.fallback === "string"
				? block.fallback
				: block.label
					? block.label + ": " + value
					: value;
	}

	return { ...block, text: text };
}

// Attach OmniCore's own drawing to every `qr` block.
//
// Whatever `svg` a block arrived with is always replaced, never kept,
// and that's not tidiness. A theme inserts `svg` straight into its page
// as markup, so a module able to supply its own would be a module able
// to put any HTML it liked onto somebody's dashboard. The only thing
// that ever travels in that field is Core's drawing, which is built from
// geometry and never contains the module's text — see core/qr.js.
//
// `svg` is null when there's nothing drawable: an empty value, or one
// too long for any QR code to hold. The theme falls back to `text`.
function withQrDrawing(block) {
	if (block.type !== "qr") {
		return block;
	}

	return { ...block, svg: qr.toSvg(block.value) };
}

// Convert the flat envelope into blocks
function fromFlat(envelope) {
	const blocks = [];

	if (envelope.primary !== undefined && envelope.primary !== "") {
		blocks.push({
			type: "text",
			emphasis: "primary",
			value: String(envelope.primary)
		});
	}

	if (envelope.secondary) {
		blocks.push({
			type: "text",
			emphasis: "secondary",
			value: String(envelope.secondary)
		});
	}

	for (const detail of envelope.details || []) {
		blocks.push({
			type: "pair",
			label: String(detail.label),
			value: String(detail.value)
		});
	}

	return blocks;
}

// The blocks for an envelope, whichever shape the module used.
// `options.hour12`: clocks in their text read as 12-hour (withFallbackText).
function toBlocks(envelope, options = {}) {
	const blocks = Array.isArray(envelope.content)
		? envelope.content
		: fromFlat(envelope);

	return blocks.filter(Boolean).map((block) => withFallbackText(block, options)).map(withQrDrawing);
}

// Replace external picture URLs with paths back to OmniCore, and hand the
// real URL to `remember` so the proxy can find it again.
//
// The browser never sees where an image really came from, and OmniCore
// will only ever fetch URLs a module actually returned — which is what
// stops the proxy becoming an open relay for arbitrary addresses.
function proxyImages(blocks, instanceId, remember) {
	return blocks.map((block, index) => {
		const isPicture = block.type === "image" || block.type === "background";

		if (!isPicture || !block.url) {
			return block;
		}

		remember(instanceId + ":" + index, block.url);

		return {
			...block,
			url: "/api/" + encodeURIComponent(instanceId) + "/image/" + index
		};
	});
}

module.exports = { BLOCK_TYPES, TIME_KINDS, toBlocks, proxyImages, timerPosition };