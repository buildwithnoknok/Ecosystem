# noknok Housing Configurator

A browser-based tool that generates a 3D-printable housing for a set of noknok modules.
You place modules on a 2D grid, shape a box around them, and the tool builds **one uniform
box** — a front (top) cover and a back (bottom) cover — and exports it as STL. Runs 100 %
client-side (no server, no backend), so it's hosted directly on GitHub Pages.

- **Live tool:** <https://buildwithnoknok.github.io/configurator/>
- **How-to guide:** <https://buildwithnoknok.github.io/housing-configurator/>

## What it makes

A single monolithic box of uniform height:

- **Front + back cover** with a payload opening in the front for each module (buzzer grille,
  knob shaft, button, LED window, display window).
- **Per-module retention** at the M2.5 mounting holes: a front post and a back post clamp the
  PCB, with a short (1.6 mm) centred peg that locates the board and pulls out cleanly on
  disassembly. A **collar** (well-wall around the opening) retains recessed boards whose mount
  holes sit under the payload opening (e.g. the LED button), so no post blocks the opening.
- **Support columns** under the JST-SH sockets so the board is braced at all four corners.
- **USB-C power slot** — an open U-notch at the cover parting line; the plug is fitted to the
  module first and only the bare cable is laid into the slot before closing.
- **Cover latches** — flexing snap arms (tapered base) on user-picked walls; press from outside
  to release. Nothing internal is trapped.
- **Boards + cables view** — a toggle in the 3D preview draws each PCB, every JST-SH / USB-C socket at its
  real height and a cable lane in front of it (JST 6 mm, USB-C 25 mm). A socket touching the box or another
  module is red; a lane that runs into something is amber (the user judges the cable). Display only, never
  in the STL. Sizes: `CONN3D` in `main.js`.
- **Cable hooks** — **mushrooms** on the bottom cover, placed on empty in-box tiles (toggle to "cable
  hook" mode; click a tile to add, click again to remove). A wide base, a strong stem, and a thick cap
  whose lip catches a cable wrapped or tucked around the stem. Radially symmetric (no orientation) and a
  solid of revolution, so it's strong and prints **without support** — the base narrows going up, the
  stem is vertical, and the only overhang is the cap's ~45° underside cone. These are an **assembly aid**
  for holding cable slack while the box is closed; the cable may loosen afterwards, which is fine.
- **2 mm clearance** between each module and the outer wall for easy assembly.
- **Edge rounding** (slider, 0-5 mm, default 3) rounds the box's upright outer corners; the inner
  cavity corners follow at radius - 1.5 mm, so the wall stays 1.5 mm thick. The front face's top edge
  and the back face's bottom edge get a smaller round (0.8 x radius, max 1.5 mm, the plates are only
  1.2 / 2 mm). That round ends in a short 45 deg chamfer at the face, so the face-down print has no
  overhang over 45 deg. 5 mm is the cap: a corner tile's latch window starts 5.1 mm from the outer
  corner. Only convex corners are rounded; inside corners of an L-shaped box stay sharp. Saved in the
  design file; files from before load square (0). Joined boxes: use the same value on both.
  Tuning: `EDGE` in `main.js`. Not print-validated yet.
- **Engraved text labels** on the top cover (built-in single-stroke font, bold, 0.8 mm deep),
  along a chosen module edge; the labelled tiles are reserved so no module can sit under the text.
  Mirrored in the print build so they read correctly on the face-down-printed cover.

- **noknok branding** — the noknok logo is **debossed** on the top cover. One square 1×1 logo is **on by
  default** (dropped into a spare tile) but **opt-out**. In *logo* mode pick a field size and click an empty
  tile (the field grows up and to the right): the square "nok/nok" mark at **1×1 or 2×2 cm**, or the one-line
  "noknok" wordmark at **2×1 or 3×1 cm**. Drag a logo to move it; click it to select it, then **rotate**
  (90° steps, the field turns with it) or **remove** it with the *Selected* buttons. Not a hard gate: a
  design with no free tile just goes un-branded. The marks are flattened vectors of
  `brand/logo/noknok-square-blackpurple.svg` and `noknok-horizontal-blackpurple.svg` (`LOGO` / `LOGO_H` in
  `logo-data.js`, regenerated via `logo-data.gen.mjs` with the brand repo next to this one). Sizes: `LOGO_KINDS`.
- **Save / load** — the 2D layout can be saved to a `.json` file (plain text: modules, box shape,
  power/latch, dovetails, cable openings, labels, cable mushrooms, logos, the extras below) and loaded back
  later to keep editing or to share a design. Loading is tolerant — it rejects non-noknok files and skips
  any module key the build doesn't recognise. Files from before the extras load as they were. Since V9 the
  file is version 2 (5 mm grid); version 1 files open only in the V8 snapshot.
- **Kept after a reload** — the current design is also kept in the browser (`localStorage`, key `KEEP_KEY`; nothing
  is uploaded) after each change and restored on the next visit. **Start new** clears it, after a question. There is
  one kept design per browser: with two tabs open, the last change wins. If it uses a module that is not available
  (only in the live list, and that did not load), it is restored without it, a note says so, and the kept design
  stays unchanged until the module is back or you choose *continue without them*. If the browser blocks or has no
  room for it, the tool works as before and says so.

## 5 mm grid (V9, 2026-12-11)

Everything snaps to a **5 mm grid** (`GRID` in `main.js`; it was 10 mm up to V8): modules, the box outline
(click 5 mm cells), labels, logos, cable hooks and wall screws. So two modules can sit **5 mm apart**, which
is often enough for two facing Qwiic plugs (check the cable lanes in *Boards + cables*).

- **Wall features span 2 segments** (`SPAN`, 10 mm): USB-C slot 9, latch, dovetail 6, ear 10, vent set 8.4,
  foot 9, cable opening 8. A feature is centred on the grid point between its two segments; where you click
  on a segment picks the pair (left half = this and the previous segment, right half = this and the next).
  A wall that is only 5 mm long is refused with a plain message ("too short"). A new feature replaces any
  feature it overlaps; click a feature again to remove it.
- **Labels** stay 10 mm deep (2 cells). **Logos** keep their sizes in mm (1x1 cm = 2 x 2 cells), **cable
  hooks** take 2 x 2 cells.
- **Module tiles stay whole cm** (20 x 20, 40 x 30 ...); only their position moves in 5 mm steps. The one
  exception is a sunk LED Button (25 x 25, below).
- **Design files are version 2.** A file saved with V8 or earlier (version 1, 10 mm grid) is refused with a
  pointer to the V8 snapshot: open it there (`V8/index.html`, or `git checkout housing-configurator-v8`).
  There is no automatic conversion.

## Sunk LED Button (keycap well, 2026-12-11)

Select an LED Button and move the **sink** slider (0 = the normal housing, or 2 to 8 mm). The board then sits
deeper in the box and the keycap grows out of the box instead of floating above a visible switch. A sunk LED
Button:

- takes a **25 x 25 mm** tile (board centred), so a neighbour must leave room; sinking is refused with a
  message when it does not fit;
- gets a **20.2 x 20.2 mm** cover opening plus a **keycap well**: a 1.2 mm tube from the cover down to 1 mm below
  the pressed keycap skirt, then a 45 degree step in to the collar that presses the board onto its back posts
  (the mount holes sit inside the well, so there are no front posts);
- makes the box only as much taller as the stack needs (a box with a taller module already has room).

Sink 5 = skirt level with the cover, sink 7 = switch hidden (skirt 2.1 mm inside the well). Any keycap inside
the open [noknok keycap envelope](../keycap-envelope.md) (skirt max 18.8 x 18.8) fits. The default keycap
(`../keycaps/keycap.js`) is imported at build time for the heights and shown on every LED Button (sunk or not)
in *Boards + cables*. Tuning: `WELL` and `KEYCAP` in `main.js`. Inner walls through the well are refused.

## Extras (optional, 2026-12-10)

Ideas from the Room Guard housing. None of them changes a box that doesn't use them (`test/compare.mjs`).
Not print-validated yet. Tuning constants in `main.js`: `VENT`, `FOOT`, `EAR`, `INNER`, `MOUNT`.

- **Vents** (wall click, *Extras*) — three upright slots with round ends per vent set (2 wall segments, 10 mm), 1.6 mm
  wide at 2.8 mm pitch, from above the bottom cover's locating wall to 1 mm under the front plate. Upright
  so the face-down print only bridges the 1.6 mm slot ends.
- **Foot** (wall click) — a rail on the outside of the wall, 9 mm wide, 2.5 mm deep, full box height (it
  prints like the dovetail rail), with a 1 mm deep round pocket for an 8 mm self-adhesive felt glider. Put
  feet on one side to stand the box on that side.
- **Ear** (wall click) — a screw tab on the **bottom cover**, flush with the back face, 10 mm out from the
  wall, 3.2 mm thick, hole 3.6 mm countersunk from the top (3.5 mm screws). Above the bottom plate it keeps
  0.3 mm off the top cover's wall. Screw the bottom cover to the wall from outside, then click the top
  cover on.
- **Inner wall** (wall mode *inner wall*, click a dashed grid line inside the box) — 1.2 mm thick, hangs
  from the top cover down to 0.3 mm above the bottom plate, to split the box into air chambers (e.g. a
  temperature sensor away from the PicoHub). Refused where it would cut through a board or a module (board
  + 0.3 mm). Where its line reaches a straight outer wall it runs on into that wall, and the bottom
  cover's locating wall is gapped there; where it meets another inner wall the two overlap. At an inside
  corner of an L-shaped box it stops at the grid point (a ~2 mm gap). An inner wall carries **vents**, a
  **power slot** (a 5 mm cable notch from the bottom edge) or a **cable opening** (most of the segment).
  Latches, dovetails, feet and ears only work on the outside walls. A wall that a later module move puts
  in the way of a board turns red and blocks Generate until it is removed.
- **Wall screw** (cell mode, *🔩 wall screw*) — a countersunk hole in the **bottom plate**, 3.5 mm, head
  6.8 mm, countersunk from the INSIDE so the head sits flush under the boards. Anywhere in the box on a
  5 mm snap, also under a module, but not under anything standing on the bottom plate (posts, socket
  columns, cable hooks, latch arms; 0.6 mm margin) and not within 0.4 mm of the box edge (`mountProblem()`).
  Screw the empty bottom cover to the wall, press the boards on, click the top cover on. A hole that
  becomes invalid later turns red and blocks Generate.

Modules can't overlap. The **Download STL** button exports both covers; **top cover** / **bottom
cover** buttons export each on its own (they're also separate disconnected bodies in the combined
file, so a slicer's "Split to objects/parts" separates them for printing individually or in
different colours).

## Joining two boxes (dovetails + cable openings)

Two separately-printed boxes can be joined side by side. You design each box on its own and match the
feature positions yourself (the 5 mm grid keeps that simple). All three are **wall clicks** under
*Join to another box*:

- **Male dovetail** — a vertical trapezoidal rail fused to the *outside* of a wall. Prints as a clean
  vertical rail (the undercut is horizontal, so no supports).
- **Female dovetail** — a solid boss grown *inward* from the wall (it reserves that tile, so no module
  sits there), with the matching groove carved in and cut up **through the top plate** so the other
  box's rail drops in from above.
- **Cable opening** — most of a wall segment removed at the floor line, up to a FIXED `OPEN_TOP_Z` =
  11 mm above the table (not the box's own height), so a tall and a low box get matching holes. Lay the
  cable in, then close the covers.

Fit (print 2026-10-30): the plain 0.35 mm groove clearance slid apart too easily, so the groove now has
two vertical **crush ribs** on its flanks near the wide end, TAPERED from r 0.3 at the entry (top, ~no
interference) to `DT.rib` r 0.5 at the bottom (~0.15–0.2 mm), so the squeeze builds up gradually; they deform on insertion, which forgives printer size error, and stop `DT.ribTop` below the top for a free
start. Tune `DT.rib` only. The female boss reaches `DT.bossDepth` 3.25 past the wall (was 6.5): ~2.9 mm
solid behind the groove.

**Assembly:** put the male rail on one box and the female groove at the mirror position on the other,
then **slide the second box straight down** onto the first. The dovetail locks the boxes against pulling
apart sideways; they lift straight up to separate (no tools, nothing to break). Line up a cable opening
on each box to route wiring between them — keep joins off the power/latch walls. Dovetail dimensions
live in the `DT` constant in `main.js` (neck/tip widths, depth, print clearance) and want a test print
to tune the slide fit.

## noknok Dome Mount ø58 and ø44 (bayonet tops)

Two dome sizes, one per LED module: **USB LEDs +dome** (the 40 × 40 8-LED board, 70 × 70 tile, ø58 dome)
and **USB LEDs 16x +dome** (the round ø40 16-LED board, 50 × 50 tile, ø44 dome). Since 2026-10-04 the lid
locks with a **3-lug bayonet: drop it in where the slots line up, twist 30° clockwise, it clicks.** It
replaced the jam-jar thread, which did not fit on the first print: the female thread prints upside down in
the top cover, its teeth sag, and a 0.4 mm gap can't absorb that. A bayonet is much more forgiving across
printers. These are published interfaces: a lid with the same tube, lugs path and cone fits.

How it works (all parts print **without support**):
- **Top cover** (prints plate-down): a bore through the plate with a **45° countersink** at the outer face,
  a collar ring below the plate and **3 lugs** pointing inward (45° chamfered top, flat underside, a small
  detent bump). On the ø44 the collar continues down to a **45° seat** that presses the board's r 19–20
  edge band onto the back posts — it replaces the old flat clamp lip, which was a hanging ledge and strung.
- **Lid** (prints tube-down): a bored tube with 3 vertical entry slots and 3 grooves. The lid's 45° cone
  sits in the countersink — that centres it and is its stop. The groove floor ramps up over the twist,
  pulling the lid down into the countersink; the bump drops into a dimple at the end (the click).
- **Top shape:** the globe rises to 45° and then continues as a **45° cone to a point** (no flat,
  overhanging top — the round top strung on the print). The ø44 lid is ~41 mm tall.

| Parameter | ø58 (USB LEDs) | ø44 (USB LEDs 16x) |
|---|---|---|
| Lid light bore ø / tube OD | 57.6 / 63.6 mm (clears the board corners) | 38 / 44 mm (no LED shaded) |
| Cover bore ø / countersink ø at the face | 64.4 / 66.4 mm | 44.8 / 46.8 mm |
| Lugs | 3 × 15°, 1.8 mm deep, twist 30° | same |
| Radial clearance | 0.4 mm (tube vs bore); ramp slack 0.8 → 0.15 mm | same |
| Lid globe ø | 69 mm | 49 mm |
| Board retention | back posts + pegs | **45° seat** at 9.0 mm below the face (clearance_top 7.8) |
| Inner diffuser | – | optional, separate print (see below) |

**Inner diffuser (ø44, optional):** **⬇ inner diffuser** exports a smaller cone-topped globe in 0.8 mm
walls on a short tube with a flat flange. Print it in thin white filament, drop it into the bore before
the lid: the flange rests on the seat chamfer and the lid's tube end clamps it as you twist. It makes the
whole inner shell glow evenly behind a honeycomb lid. Leaving it out changes nothing else.

The tool exports, for whichever dome(s) are in the design: **⬇ reference dome lid** (`referenceDome`,
print translucent), **⬇ honeycomb dome lid** (`referenceDomeHoney`, hex holes sized from the globe, any
filament) and **⬇ inner diffuser** (`domeDiffuser`). Sizes live in `DOMES`, the bayonet tuning in `BAYO`
(clearance, lug size, twist, ramp slack, detent bump) in `main.js`. Not print-validated yet — the click
(`BAYO.bump`) and the ramp slack are the numbers to tune.

**Open:** on the ø58 the 8x module's USB-C and JST plug overmolds rise to about the PCB front, right where
the collar and the lid tube sit (this was already true of the old thread ring). Check before printing one.

## Bottom-cover locating wall

The bottom cover carries a low **1.4 mm × 2 mm wall** just inside the top cover's walls (0.25 mm gap). It
centres the two halves, stiffens the flat bottom plate and closes the seam. It is interrupted at latches,
USB-C cable notches, cable openings and female dovetails. Tuning: `BOX.locWall`.

## Module library

The list of modules is **not in the code**. [`../housing-list.json`](../housing-list.json) lists the boards
and points to each one's **housing profile** (spec: [`../housing-profile.md`](../housing-profile.md)): the
module repo's `mechanical/housing.json`, or a file in [`../thirdparty-profiles/`](../thirdparty-profiles/) for
third-party boards. The page starts with the copy built into `app.js`, then loads the live list from GitHub,
so a new board shows up without a new build. Offline, or when a profile is broken, the built-in copy is used.
A module that is already placed keeps its geometry until the page is reloaded (a restored design gets the live
list's geometry too, unless you change it before the list has loaded).

noknok modules: buzzer, knob, LED button (20 × 20), USB LEDs (40 × 40, +dome 70 × 70), USB LEDs 16x
(round ø40 in a 40 × 40 tile, +dome 50 × 50), display (40 × 30), **PicoHub** (80 × 40, the noknok PicoHub
MOD-0011 with a Pico 2 W plugged in), **PicoHub OLD** (60 × 40, the earlier passive Pico carrier). The dome
versions are `variants` in the LED modules' profiles; their collars are code (`DOMES`). Only PicoHub OLD is still
defined in `main.js` (`BUILTIN`).

Third-party boards (dimensions from the makers' published board files, PIR lens and MSA311 measured on real boards, **not test-printed yet**):

| Board | Tile | Lid |
|---|---|---|
| PIR sensor (Soldered PIR with easyC V1.1.0) | 40 × 30 | ø23 opening, the lens comes through and stands about 11 mm proud |
| MSA311 motion (Adafruit 5309) | 30 × 20 | closed; clamped between posts so bumps reach it |
| VEML7700 light (Adafruit 4162, version with sockets) | 30 × 20 | ø8 opening over the sensor |
| TMP102 temperature (SparkFun SEN-16304) | 30 × 30 | air holes, with a ring that keeps the box's warm air away from the sensor |

They sit centred in their tile and get pegs sized to their own holes. The profiles are for boards without a
soldered pin header. Copies of these boards can differ: check size and holes first. All openings are in the front
cover, so stand the box up if a PIR sensor should look into the room. Keep the TMP102 away from the PicoHub (the
tool shows a hint below 20 mm).

PicoHub specifics: the plugged-in Pico is drawn as a dotted outline (`keepouts`), the two USB-C ports are
named POWER and HOST on the tile (connector `label`, 2D only), and the whole board is under a vent grille.
Its USB-C ports are on the TOP side of the board (`connTop`), so a power slot clicked on the wall a port
faces becomes a 12.5 × 7 mm PLUG opening at the port's height (the cable plugs in from outside) instead of
the low cable notch used for the other USB modules (the wall may be up to one cell beyond the port). Its
top-side JST plugs need ~1 cm in front of the board: the designer adds an empty cell there with box mode
where needed (no automatic bay, Christopher's call). A `connTop` board skips the +5 mm cable plenum and
the 1.2 mm seat (nothing is underneath): back posts = `clearance_bottom` (3.5, the Pico socket pin tails).

**Grip pegs (all modules):** each back-post locating peg carries 3 vertical crush ribs (`PEG_RIB`,
~0.15 mm interference in a ø2.5 hole), so a board pressed onto its posts stays put while the next module
is wired in, and still pulls off by hand.

## Files

- `index.html` — the page shell (UI + styling).
- `main.js` — app code + parametric geometry (**edit this**).
- `profile.js` — checks a profile and turns it into a module entry.
- `housing-list-data.js` — GENERATED by `housing-list.gen.mjs`: the built-in copy of the list and the profiles.
- `test/` — `run.mjs` (boards, layouts, live list), `extras.mjs` (vents, feet, ears, inner walls, wall
  screws, logo sizes; probes the solids at known points), `grid5.mjs` (5 mm grid, features on 2 segments,
  sunk LED Button and its well, keycap travel), `keep.mjs` (design kept after a reload) and `compare.mjs` (before/after), in plain Node.
- `build.mjs` — the esbuild script behind `npm run build` / `npm run dev`. It adds this folder's
  `node_modules` as `nodePaths`, because `../keycaps/keycap.js` lives outside this folder and must still find
  `@jscad/modeling`.
- `logo-data.js` — GENERATED by `logo-data.gen.mjs` from the brand repo's logo SVGs.
- `app.js` — the **built bundle** (three.js + JSCAD + app), committed so the tool is self-contained.
- `package.json` — deps + build script.
- `V1/ … V8/` — frozen version snapshots (also `git tag housing-configurator-v1 … -v8`). V8 = the last 10 mm
  grid version: the fallback for old design files.

## Build

Libraries are bundled with esbuild — **no CDN at runtime**, so it works offline and on GitHub Pages.
After changing `main.js`:

```
npm install      # first time only
npm run build    # refreshes housing-list-data.js (needs internet) and regenerates app.js (minified)
npm test         # third-party boards, sample layouts, live list, extras, 5 mm grid + sunk button
node test/compare.mjs <git-ref>   # every module of that version must still give the same solid
node test/grid5.mjs <dir>         # also writes the test boxes as STL into <dir>
```

`npm run dev` runs a watching dev server. To deploy: copy `index.html` + `app.js` to the website
repo's `configurator/` folder and commit.

## Status

**V9** — the 5 mm grid and the sunk LED Button (2026-12-11). Started 2026-07-05 (V1 fixed grid → V2
drag-and-drop → V3/V4 snap-together tiles → V5/V6 monolithic box → V7 box-joining → V8 extras →
**V9 5 mm grid**). `compare.mjs d125c44` (V8): all 57 test boxes give the same solid as on the 10 mm grid.

## License

Unlike the rest of this repository (hardware/docs = CC BY-SA 4.0), the configurator is
**software → MIT** (`SPDX-License-Identifier: MIT`, declared in the source).
