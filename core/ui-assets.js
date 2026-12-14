// core/ui-assets.js
// Pictures (and a map) the central theme's elements are drawn from, served on every
// port that draws OmniCore's pages or a face (each face has its own
// server), so an element can ask its own page's server for them.
//
// They live in core/ui-assets/ and are part of OmniCore, not of a
// profile or a theme:
//
//   moon-albedo.jpg    the timer's moon: the colour of the near side
//   moon-normal.png    which way the ground faces at each point (the
//                      sphere and its real terrain), and in its alpha how
//                      much of each pixel is moon
//   moon-horizon.png   how high the ground to the west of each point
//                      rises (0-20 degrees), for the shadows along the
//                      edge of the light
//   wood-color.jpg     the island's walnut tray: the wood's colour,
//   wood-normal.jpg    its fine relief,
//   wood-rough.jpg     and how glossy each spot is
//   world-110m.json    the Location page's globe (unreleased, after
//                      2.0.2): the world's countries, Natural Earth's
//   globe-lib.js       and what draws them on a globe and finds which
//                      country a place is in (d3-geo, topojson-client)
//
// Where they come from (and how the moon's were made) is in
// core/ui-assets/SOURCES.md. Only these names are served: nothing else in
// the folder, and nothing outside it.

const path = require("path");

const FOLDER = path.join(__dirname, "ui-assets");

const FILES = {
	"moon-albedo.jpg": "image/jpeg",
	"moon-normal.png": "image/png",
	"moon-horizon.png": "image/png",
	"wood-color.jpg": "image/jpeg",
	"wood-normal.jpg": "image/jpeg",
	"wood-rough.jpg": "image/jpeg",
	"world-110m.json": "application/json",
	"globe-lib.js": "text/javascript"
};

// Where a page asks for them: /omni-ui/<name>
const UI_ASSETS = "/omni-ui/";

function attachUiAssetsRoute(app) {
	app.get(UI_ASSETS + ":name", (req, res, next) => {
		const type = FILES[req.params.name];
		if (!type) return next();
		// They only change with an OmniCore update, which restarts it
		res.set("Cache-Control", "public, max-age=604800");
		res.type(type);
		res.sendFile(path.join(FOLDER, req.params.name));
	});
}

module.exports = { UI_ASSETS, attachUiAssetsRoute };
