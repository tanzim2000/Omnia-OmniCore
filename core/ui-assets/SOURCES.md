# Where these pictures come from

The pictures in this folder are what some of OmniCore's own elements are
drawn from. `core/ui-assets.js` serves them at `/omni-ui/<name>`, and only
the ones it names. None of them is OmniCore's own work, so each is listed
here with where it's from and the terms it comes with.

## The moon: moon-albedo.jpg, moon-normal.png, moon-horizon.png

What the timer's moon is drawn from (`TIMER_SCRIPT` in `core/ui-theme.js`).

- **From:** NASA's Scientific Visualization Studio, the CGI Moon Kit,
  made from the Lunar Reconnaissance Orbiter's maps:
  https://svs.gsfc.nasa.gov/4720. The colour map
  (`lroc_color_poles_4k.tif`) and the elevation map (`ldem_4_uint.tif`).
- **Terms:** NASA's imagery is in the public domain. NASA asks to be
  credited, and isn't to be shown as endorsing anything.
- **Credit:** Moon surface: NASA's Scientific Visualization Studio, CGI
  Moon Kit (LRO data).
- **What was done to it:** the side of the moon we see, baked into a disc
  512 pixels across: its colour, which way the ground faces (the sphere
  plus the terrain's slopes), and how high the ground to the west rises,
  for the shadows. Nothing in these is lit; the timer lights them.
- **To make them again:** download those two maps into a folder, then
  ```
  python3 scripts/ui-assets/bake-horizon.py <folder>
  python3 scripts/ui-assets/bake-moon.py <folder> 0.3
  ```
  The second writes the three pictures here.

## The walnut: wood-color.jpg, wood-normal.jpg, wood-rough.jpg

What the Settings home's island is cut from (`TRAY_SCRIPT` in
`core/ui-theme.js`).

- **From:** ambientCG, "Wood067" at 1K: https://ambientcg.com/a/Wood067.
  Its colour, normal (OpenGL) and roughness maps.
- **Terms:** CC0 1.0, a public domain dedication. No credit is needed;
  this line is a thank-you.
- **What was done to it:** nothing but the names. The tray lights it
  itself.
