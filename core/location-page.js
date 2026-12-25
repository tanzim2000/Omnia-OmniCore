// core/location-page.js
// The Location page (unreleased, after 2.0.2): where OmniCore is, and
// where a search for a city looks, on one screen, around a window onto a
// glass globe.
//
//   Left     the page's heading, and Where OmniCore is: the switch,
//            Automatically | Set it myself, the place (with Rename, when
//            it's set by hand) and Change place (or Look again, when it's
//            worked out).
//   Middle   the globe (GLOBE_SCRIPT in ui-theme.js): the place, its
//            country lit and the place pinged, its name at the bottom.
//            Under it, Enter coordinates slides in when asked for,
//            squeezing the window from the bottom.
//   Right    Place search (placeSearchPanel in admin-face.js). Change
//            place folds it into a slim bar, saying its two services, and
//            slides up under it: a search, its matches, Enter coordinates,
//            Cancel and Use this place.
//
// Picking a match (or showing typed coordinates) turns the globe to it;
// nothing is saved until Use this place, which says Saved on the button
// (omniSave) and folds the box away. Cancel, or Escape, puts everything
// back, the globe too. Place search's Try a city search opens the same box
// to try the services out: nothing can be saved from it.
//
// Typed coordinates are named for you: the town there, from Nominatim's
// reverse lookup, sent only the two numbers (GET /location/name, see
// nameAt in place-search.js). Without one: "Somewhere in <country>" from
// the globe's own map, or "Out at sea". A place set by hand can be renamed
// from its card.
//
// Nothing on the page reloads it. Look again asks the lookup service
// afresh (POST /location/worked-out with fresh) and the globe turns to the
// answer, or pings the same place again, the button saying "Same place".
// Automatically does the same. The switch folds the rest of the box away,
// or grows it back.
//
// Everything it's drawn from is the central theme's (ui-theme.js, "The
// Location page" and "The globe"); this file only puts the page together.

const { GLOBE_SCRIPT } = require("./ui-theme");

// The numbers the card shows: three places, about 100 m
function coordinates(place) {
	return place ? Number(place.latitude).toFixed(3) + ", " + Number(place.longitude).toFixed(3) : "";
}

// The page's body and its script.
//
//   settings   OmniCore's settings (readSettings())
//   current    what getLocation() says now: worked out or set by hand,
//              or null
//   places     placeSearchPanel(settings): its placeBox and script
//   escape     the page's HTML escaping
function locationPage(settings, current, places, escape) {
	const enabled = Boolean(settings.locationEnabled);
	const manual = settings.locationMode === "manual";

	// The place set by hand, if there is one, kept even while it's worked
	// out automatically, so Set it myself can go straight back to it
	const byHand =
		settings.latitude !== null && settings.latitude !== undefined && settings.longitude !== null && settings.longitude !== undefined
			? { name: settings.locationLabel || "Unnamed", latitude: Number(settings.latitude), longitude: Number(settings.longitude) }
			: null;
	const detected = !manual && current ? { name: current.label || "Unnamed", latitude: current.latitude, longitude: current.longitude } : null;
	const shown = enabled ? (manual ? byHand : detected) : null;

	const data = { enabled, mode: manual ? "manual" : "auto", manual: byHand, detected };

	const body = `
	<script src="/omni-ui/globe-lib.js"></script>
	<div class="location-layout">
		<div class="location-column">
			<div class="segment">
				<h1>Location</h1>
				<p class="lede">Where OmniCore is, for the modules that need it, and where a search for a city looks.</p>
			</div>

			<div class="segment location-where" id="location-service">
				<h2>Where OmniCore is</h2>
				<label class="option">
					<input type="checkbox" role="switch" id="enabled"${enabled ? " checked" : ""}>
					<span>Let OmniCore know where it is</span>
				</label>

				<div class="tabs" id="location-mode-tabs"${enabled ? "" : " hidden"}>
					<button type="button" class="tab-btn${manual ? "" : " active"}" data-value="auto">Automatically</button>
					<button type="button" class="tab-btn${manual ? " active" : ""}" data-value="manual">Set it myself</button>
				</div>

				<div class="inset" id="place-card"${enabled ? "" : " hidden"}>
					<div class="inset-text">
						<div class="inset-label" id="place-kind">${manual ? "SET BY YOU" : "WORKED OUT"}</div>
						<div class="inset-value"><span id="place-name">${escape(shown ? shown.name : manual ? "Not set yet" : "Couldn't work it out")}</span><span class="coords" id="place-coords">${coordinates(shown)}</span></div>
					</div>
					<button type="button" class="glass" id="rename-place"${manual && byHand ? "" : " hidden"}>Rename</button>
				</div>

				<button type="button" class="glass glass-block" id="change-place"${enabled && manual ? "" : " hidden"}>Change place</button>
				<button type="button" class="glass glass-block" id="look-again"${enabled && !manual ? "" : " hidden"}>Look again</button>

				<p class="lede">Used by weather and prayer-time modules to know where you are. Turn it off and OmniCore never looks one up and never hands one out.</p>
			</div>
		</div>

		<div class="globe-column" id="globe-column">
			<div class="globe-window" id="globe">
				<canvas class="globe-canvas" aria-hidden="true"></canvas>
				<div class="globe-tag" aria-live="polite"><div class="globe-city"></div><div class="globe-country"></div></div>
			</div>
			<div class="segment globe-coords slide-in" id="coords-box" inert>
				<h2>Enter coordinates</h2>
				<div class="coords-row">
					<div class="field">
						<label for="coord-lat">Latitude</label>
						<input type="number" step="any" min="-90" max="90" id="coord-lat" placeholder="50.445">
					</div>
					<div class="field">
						<label for="coord-lon">Longitude</label>
						<input type="number" step="any" min="-180" max="180" id="coord-lon" placeholder="-104.619">
					</div>
					<button type="button" class="glass" id="coord-show">Show it on the globe</button>
				</div>
			</div>
		</div>

		<div class="place-column" id="place-column">
			${places.placeBox}
			<div class="segment place-change slide-in" id="place-change" inert>
				<h2 id="change-title">Change place</h2>
				<div class="search-row">
					<input type="text" id="place-query" placeholder="Search for a city" autocomplete="off" aria-label="Search for a city">
					<button type="button" class="glass medium" id="place-find">Search</button>
				</div>
				<div class="place-results" id="place-results" aria-live="polite"></div>
				<div class="place-change-end">
					<button type="button" class="glass glass-block" id="enter-coords" aria-pressed="false">Enter coordinates</button>
					<div class="buttons">
						<button type="button" class="glass" id="change-cancel">Cancel</button>
						<button type="button" class="glass" id="change-use">Use this place</button>
					</div>
				</div>
			</div>
		</div>
	</div>`;

	const script = `
	${GLOBE_SCRIPT}
	(function () {
		var DATA = ${JSON.stringify(data).replace(/</g, "\\u003c")};
		var mode = DATA.mode;
		// Set it myself picked with no place set yet: the box opens, and
		// Cancel puts Automatically back
		var switching = false;
		var tryOnly = false;
		var picked = null;

		var globe = OmniGlobe.mount(document.getElementById("globe"));
		var column = document.getElementById("place-column");
		var middle = document.getElementById("globe-column");
		var changeBox = document.getElementById("place-change");
		var coordsBox = document.getElementById("coords-box");
		var searchFull = document.querySelector("#place-search .place-search-full");
		var results = document.getElementById("place-results");
		var query = document.getElementById("place-query");
		var useButton = document.getElementById("change-use");
		var enterCoords = document.getElementById("enter-coords");
		var cancelButton = document.getElementById("change-cancel");
		var enabled = document.getElementById("enabled");

		// A place's own name: the start of its label ("Regina" out of
		// "Regina, Saskatchewan, Canada"), for under the globe
		function shortName(label) {
			return String(label || "").split(",")[0].trim() || "Unnamed";
		}

		function savedPlace() {
			if (!DATA.enabled) return null;
			return mode === "manual" ? DATA.manual : DATA.detected;
		}

		function numbers(place) {
			return place ? place.latitude.toFixed(3) + ", " + place.longitude.toFixed(3) : "";
		}

		// The globe back on what's saved, or the words for why there's none
		function showSaved() {
			var place = savedPlace();
			if (place) {
				globe.show({ name: shortName(place.name), latitude: place.latitude, longitude: place.longitude });
			} else {
				globe.show(null, !DATA.enabled ? "Location is off" : mode === "manual" ? "No place set yet" : "Couldn't work it out");
			}
		}

		// Show or hide part of the page. With animate, it grows in or folds
		// away (omniReveal, in the central theme's CONTROLS_SCRIPT)
		function reveal(id, show, animate) {
			var element = document.getElementById(id);
			if (window.omniReveal) omniReveal(element, show, animate);
			else element.hidden = !show;
		}

		// The card, and which button is under it. Everything but the switch
		// folds away while location is off.
		function card(animate) {
			var place = savedPlace();
			var on = DATA.enabled;
			document.getElementById("place-kind").textContent = mode === "manual" ? "SET BY YOU" : "WORKED OUT";
			document.getElementById("place-name").textContent = place ? place.name : mode === "manual" ? "Not set yet" : "Couldn't work it out";
			document.getElementById("place-coords").textContent = numbers(place);
			document.getElementById("rename-place").hidden = !(mode === "manual" && DATA.manual);
			reveal("location-mode-tabs", on, animate);
			reveal("place-card", on, animate);
			reveal("change-place", on && mode === "manual", animate);
			reveal("look-again", on && mode !== "manual", animate);
			document.querySelectorAll("#location-mode-tabs .tab-btn").forEach(function (tab) {
				tab.classList.toggle("active", tab.dataset.value === mode);
			});
		}

		// The two places are the same when they're within about 50 m
		function samePlace(a, b) {
			return Boolean(a && b && Math.abs(a.latitude - b.latitude) < 0.0005 && Math.abs(a.longitude - b.longitude) < 0.0005);
		}

		// Where OmniCore works out it is (POST /location/worked-out). Fresh
		// asks the lookup service again, rather than using the answer it got
		// a little while ago. Resolves to the place, or null.
		function workOut(fresh) {
			return fetch("/location/worked-out", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ fresh: Boolean(fresh) })
			}).then(function (response) {
				if (!response.ok) throw new Error("Couldn't look");
				return response.json();
			}).then(function (answer) {
				return answer && answer.place ? answer.place : null;
			});
		}

		// A button's words for a moment, then its own again
		function flash(button, words, own) {
			button.textContent = words;
			setTimeout(function () {
				button.textContent = own;
				button.disabled = false;
			}, 1600);
		}

		// Everything POST /location keeps, with what's changing
		function post(change) {
			var manual = DATA.manual || {};
			var body = Object.assign({
				locationEnabled: enabled.checked,
				locationMode: mode,
				locationLabel: manual.name || "",
				latitude: manual.latitude === undefined ? "" : manual.latitude,
				longitude: manual.longitude === undefined ? "" : manual.longitude
			}, change || {});
			return fetch("/location", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(body)
			}).then(function (response) {
				if (!response.ok) throw new Error("Couldn't save");
			});
		}

		// --- Change place: the box sliding up, and folding back ------------

		function open(asTry) {
			tryOnly = asTry;
			picked = null;
			document.getElementById("change-title").textContent = asTry ? "Try a city search" : "Change place";
			useButton.hidden = asTry;
			enterCoords.hidden = asTry;
			cancelButton.textContent = asTry ? "Close" : "Cancel";
			results.innerHTML = '<p class="empty">' + (asTry
				? "Nothing is saved: this only shows what the services find."
				: "Type a city and press Search.") + "</p>";
			query.value = "";
			column.classList.add("changing");
			changeBox.inert = false;
			if (searchFull) searchFull.inert = true;
			setTimeout(function () { query.focus(); }, 300);
		}

		function close(keep) {
			column.classList.remove("changing");
			changeBox.inert = true;
			if (searchFull) searchFull.inert = false;
			squeeze(false);
			if (!keep) {
				if (switching) {
					switching = false;
					mode = "auto";
					card();
				}
				showSaved();
			}
		}

		// Enter coordinates: the window squeezes from the bottom and the box
		// slides in under it, opened to just its height
		function squeeze(on) {
			var room = coordsBox.scrollHeight;
			middle.style.setProperty("--coords-height", room + "px");
			globe.squeeze(on, on ? room + 14 : 0);
			middle.classList.toggle("coords", on);
			enterCoords.setAttribute("aria-pressed", on ? "true" : "false");
			coordsBox.inert = !on;

			if (on) {
				// Starting from what's shown now
				var from = picked || savedPlace();
				document.getElementById("coord-lat").value = from ? from.latitude : "";
				document.getElementById("coord-lon").value = from ? from.longitude : "";
				setTimeout(function () { document.getElementById("coord-lat").focus(); }, 300);
			}
		}

		// --- Searching ------------------------------------------------------

		function search() {
			var typed = query.value.trim();
			if (typed.length < 2) return;
			results.innerHTML = '<p class="empty">Searching…</p>';

			fetch("/geocode?q=" + encodeURIComponent(typed))
				.then(function (response) { return response.json(); })
				.then(function (answer) {
					var found = answer && Array.isArray(answer.places) ? answer.places : [];
					results.innerHTML = found.length ? "" : '<p class="empty">Nothing found by that name.</p>';

					found.forEach(function (place) {
						var row = document.createElement("button");
						row.type = "button";
						row.className = "result";
						var name = document.createElement("strong");
						name.textContent = shortName(place.label);
						var more = document.createElement("small");
						var rest = String(place.label).split(",").slice(1).join(",").trim();
						more.textContent = (rest ? rest + " · " : "") + Number(place.latitude).toFixed(3) + ", " + Number(place.longitude).toFixed(3);
						row.appendChild(name);
						row.appendChild(more);
						row.addEventListener("click", function () {
							results.querySelectorAll(".result").forEach(function (other) {
								other.classList.toggle("picked", other === row);
							});
							picked = { name: place.label, latitude: Number(place.latitude), longitude: Number(place.longitude) };
							if (!tryOnly) globe.show({ name: shortName(place.label), latitude: picked.latitude, longitude: picked.longitude });
						});
						results.appendChild(row);
					});

					// Why the Secondary was asked, and whose matches these are
					if (answer && answer.note) results.insertAdjacentHTML("beforeend", '<p class="place-note">' + placeText(answer.note) + "</p>");
					results.insertAdjacentHTML("beforeend", placeCredit(answer && answer.credit));
				})
				.catch(function () {
					results.innerHTML = '<p class="empty">Search failed.</p>';
				});
		}

		// Typed coordinates, named for you: the town there, or the country
		// from the globe's map, or out at sea
		function showCoordinates() {
			var latBox = document.getElementById("coord-lat");
			var lonBox = document.getElementById("coord-lon");
			var latitude = Number(latBox.value);
			var longitude = Number(lonBox.value);

			if (latBox.value === "" || !isFinite(latitude) || Math.abs(latitude) > 90) { latBox.focus(); return; }
			if (lonBox.value === "" || !isFinite(longitude) || Math.abs(longitude) > 180) { lonBox.focus(); return; }

			results.querySelectorAll(".result").forEach(function (row) { row.classList.remove("picked"); });
			var button = document.getElementById("coord-show");
			button.disabled = true;

			fetch("/location/name?latitude=" + encodeURIComponent(latitude) + "&longitude=" + encodeURIComponent(longitude))
				.then(function (response) { return response.json(); })
				.catch(function () { return {}; })
				.then(function (answer) {
					var country = globe.countryAt(latitude, longitude);
					var name = answer && answer.name
						? answer.name + (answer.country ? ", " + answer.country : "")
						: country ? "Somewhere in " + country : "Out at sea";
					picked = { name: name, latitude: latitude, longitude: longitude };
					globe.show({ name: shortName(name), latitude: latitude, longitude: longitude });
				})
				.then(function () { button.disabled = false; });
		}

		// --- What the buttons do ---------------------------------------------

		document.getElementById("change-place").addEventListener("click", function () { open(false); });
		var tryOpen = document.getElementById("try-open");
		if (tryOpen) tryOpen.addEventListener("click", function () { open(true); });
		document.getElementById("place-find").addEventListener("click", search);
		query.addEventListener("keydown", function (event) {
			if (event.key === "Enter") { event.preventDefault(); search(); }
		});
		cancelButton.addEventListener("click", function () { close(false); });
		enterCoords.addEventListener("click", function () { squeeze(!middle.classList.contains("coords")); });
		document.getElementById("coord-show").addEventListener("click", showCoordinates);
		[document.getElementById("coord-lat"), document.getElementById("coord-lon")].forEach(function (box) {
			box.addEventListener("keydown", function (event) {
				if (event.key === "Enter") { event.preventDefault(); showCoordinates(); }
			});
		});

		document.addEventListener("keydown", function (event) {
			if (event.key !== "Escape" || !column.classList.contains("changing")) return;
			// A pop-up open on top (a key being asked for) closes first
			if (document.querySelector(".modal-backdrop:not([hidden])")) return;
			close(false);
		});

		useButton.addEventListener("click", function () {
			if (!picked) { query.focus(); return; }
			var place = picked;
			omniSave(useButton, function () {
				return post({ locationEnabled: true, locationMode: "manual", locationLabel: place.name, latitude: place.latitude, longitude: place.longitude });
			}).then(function (saved) {
				if (!saved) return;
				DATA.manual = { name: place.name, latitude: place.latitude, longitude: place.longitude };
				mode = "manual";
				switching = false;
				card();
				setTimeout(function () { close(true); }, 900);
			});
		});

		document.getElementById("rename-place").addEventListener("click", function () {
			askDialog({
				title: "Name this place",
				placeholder: "Home",
				value: DATA.manual ? DATA.manual.name : "",
				confirm: "Rename"
			}).then(function (name) {
				name = (name || "").trim();
				if (!name || !DATA.manual) return;
				return post({ locationLabel: name }).then(function () {
					DATA.manual.name = name;
					card();
					showSaved();
				});
			});
		});

		// Look again: asks the lookup service afresh, and the globe turns to
		// what it says. The same place pings again, and the button says so.
		// Nothing on the page reloads.
		var lookAgain = document.getElementById("look-again");
		lookAgain.addEventListener("click", function () {
			var before = DATA.detected;
			lookAgain.disabled = true;
			lookAgain.textContent = "Looking…";
			workOut(true)
				.then(function (place) {
					DATA.detected = place;
					card(true);
					showSaved();
					flash(lookAgain, !place ? "Couldn't work it out" : samePlace(before, place) ? "Same place" : "Found it", "Look again");
				})
				.catch(function () {
					flash(lookAgain, "Couldn't look", "Look again");
				});
		});

		// Automatically: saved, then worked out afresh, the globe turning to
		// it. No reload.
		function toAutomatic() {
			mode = "auto";
			card(true);
			lookAgain.disabled = true;
			lookAgain.textContent = "Looking…";
			post({ locationMode: "auto" })
				.then(function () { return workOut(true); })
				.then(function (place) {
					DATA.detected = place;
					card(true);
					showSaved();
					lookAgain.textContent = "Look again";
					lookAgain.disabled = false;
				})
				.catch(function () {
					flash(lookAgain, "Couldn't look", "Look again");
				});
		}

		// The switch: saved, and the rest of the box folds away or grows
		// back in place. Turned on while worked out, it works the place out
		// first (the answer from a little while ago will do).
		enabled.addEventListener("change", function () {
			var on = enabled.checked;
			enabled.disabled = true;
			post({ locationEnabled: on })
				.then(function () {
					DATA.enabled = on;
					if (on && mode === "auto") {
						return workOut(false).then(function (place) { DATA.detected = place; });
					}
				})
				.then(function () {
					card(true);
					showSaved();
				})
				.catch(function () {
					// Not saved: the switch goes back to how it was
					enabled.checked = !on;
				})
				.then(function () { enabled.disabled = false; });
		});

		document.querySelectorAll("#location-mode-tabs .tab-btn").forEach(function (tab) {
			tab.addEventListener("click", function () {
				var wanted = tab.dataset.value;
				if (wanted === mode) return;

				if (wanted === "auto") {
					toAutomatic();
					return;
				}

				// Set it myself: back to the place set by hand, if there is
				// one; otherwise straight to choosing one
				mode = "manual";
				card();
				if (DATA.manual) {
					post({ locationMode: "manual" });
					showSaved();
				} else {
					switching = true;
					open(false);
				}
			});
		});

		// Place search folded: its two services, as they're picked now
		function summarise() {
			var primary = document.getElementById("primary");
			var secondary = document.getElementById("secondary");
			var line = document.getElementById("place-summary");
			if (!primary || !line) return;
			var name = function (select) {
				return select.options[select.selectedIndex].textContent.replace(/\\s*\\(.*\\)\\s*$/, "");
			};
			line.textContent = name(primary) + (secondary && secondary.value !== "none" ? ", then " + name(secondary) : "");
		}
		["primary", "secondary"].forEach(function (id) {
			var select = document.getElementById(id);
			if (select) select.addEventListener("change", function () { setTimeout(summarise, 0); });
		});
		summarise();

		showSaved();
	})();
	`;

	return { body, script };
}

module.exports = { locationPage };
