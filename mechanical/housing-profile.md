# noknok Housing Profile — Open Spec (`housing.json`)

The **housing profile** is a small, machine-readable description of everything a
3D-printed housing needs to know about a module: its footprint, mounting holes,
connector positions, and what the lid must provide on the top face (a hole, a
window, a grille, …).

Each noknok module repo carries its own profile at **`mechanical/housing.json`**.
Third-party boards (Qwiic / STEMMA QT sensors) have no noknok repo, so their
profiles live here in [`thirdparty-profiles/`](thirdparty-profiles/), one file per
board, named after its type in `software/thirdparty-boards.json`.

[`housing-list.json`](housing-list.json) lists the boards the
[housing configurator](housing-configurator/) offers and points to each profile
(§9). The configurator reads the list and the profiles from GitHub when the page
opens. To add a board: write its profile, add one line to the list. No
configurator code changes and no new build.

This document is the authoritative spec for the file format.

---

## 1. Units & coordinate system

- **All dimensions are millimetres (mm).** Never centimetres, never inches.
- **Origin = bottom-left corner of the PCB** (the real board, also when it is not whole-cm), looking at the module from the
  **top** (component/interaction side).
- **X → right, Y → up.** So a 20 × 20 mm board spans X `0…20`, Y `0…20`.
- The UI snap grid (default 10 mm) is a *placement convenience only* and is
  independent of these real dimensions — a module's geometry never changes if
  the grid resolution changes.

---

## 2. Field reference

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `schema` | string | ✔ | Spec version. Currently `"noknok-housing/1"`. |
| `module` | string | ✔ | Official module name, lowercase-kebab (e.g. `noknok-buzzer`). |
| `repo` | string | ✔ (noknok) | GitHub repo name the module lives in. Not used for third-party boards. |
| `bus` | string | ✔ | `"I2C"` or `"USB"`. Drives which cable-channel type is routed. |
| `footprint` | object | ✔ | `{ "w": <mm>, "h": <mm> }`. The real board size. noknok modules must be whole-cm per the PCB guideline (the configurator places them on a 5 mm grid, the tiles stay whole cm); a third-party board may be any size and is centred in the next full-cm tile (25.4 × 17.78 → 30 × 20). |
| `pcb_thickness` | number | ✔ | Board thickness in mm (standard noknok board = `1.6`). |
| `clearance_top` | number \| null | ✔ | Height of the tallest component **above** the PCB → pocket/lid depth. `null` = not yet measured. |
| `clearance_bottom` | number \| null | ✔ | Height of anything **below** the PCB (bottom connectors, etc.) → standoff height. `null` = not yet measured. |
| `mounting` | object | ✔ | `{ "screw": "M2.5", "holes": [ … ] }`. See §3. |
| `connectors` | array | ✔ | Connector list for cable routing. See §4. |
| `top_feature` | object \| null | ✔ | What the lid must provide over this module. `null` = blank lid. See §5. |
| `outline` | object | – | Only for a non-rectangular board: `{ "shape": "circle", "x", "y", "dia" }` inside the `footprint` box (e.g. the round USB LEDs 16x). `footprint` stays the bounding square the grid uses. |
| `keepouts` | array | – | Zones no housing feature may touch: `{ "id", "x", "y", "w", "h", "side", "note" }` (e.g. the display's FPC fold, the PicoHub's plugged-in Pico). The configurator draws a keepout as a dotted outline on the module tile. |
| `keep_away` | array | – | Hint for the designer, e.g. a temperature sensor next to a warm board: `{ "module": <key in housing-list.json>, "distance": <mm>, "note" }`. The configurator shows the note when the two tiles are closer than that; it does not forbid it. |
| `board`, `source` | string | – | Third-party boards: the exact product (and revision), and the link to the maker's design files the numbers come from. |
| `variants` | array | – | Alternative housings for the same board (e.g. a dome tile): `{ "id", "configurator_module", "tile", "dome_mount", "clearance_top", "note" }`. `dome_mount` = `d58` or `d44`, the collars the configurator can build; the board is centred in `tile`. |
| `notes` | string | – | Free text: measurement caveats, estimates, TODOs. |

---

## 3. `mounting`

```jsonc
"mounting": {
  "screw": "M2.5",                 // ecosystem-wide fastener
  "holes": [
    { "x": 2.25, "y": 2.25,  "dia": 2.5 },
    { "x": 17.75, "y": 17.75, "dia": 2.5 }
  ]
}
```

Hole centres are `(x, y)` from the origin, `dia` = drill diameter (Ø2.5 mm NPTH,
per the PCB mechanical guideline). Two diagonal holes on 20 × 20 modules; four on
40 × 40. These feed the housing's standoff/boss positions.

Third-party boards may have other holes: give the real `dia` (2–6) and the
configurator scales the locating peg and the post to it. `"front_post": false` on a
hole leaves out the post on the component side when a part sits too close to the
hole; the back post and peg stay.

---

## 4. `connectors`

```jsonc
"connectors": [
  { "type": "JST-SH-I2C", "edge": "W", "x": 3.1,  "y": 4.5,  "role": "chain" },
  { "type": "JST-SH-I2C", "edge": "E", "x": 16.9, "y": 15.5, "role": "chain" }
]
```

| Key | Values | Meaning |
|-----|--------|---------|
| `type` | `JST-SH-I2C`, `USB-C` | Connector kind → sets channel width. |
| `edge` | `N`, `E`, `S`, `W`, `-` | `-` = inside the board area, ignored by the configurator. The others: which board edge the connector faces. **This is the load-bearing field for routing** — exact `x`/`y` is secondary. |
| `x`, `y` | mm | Connector centre from origin. |
| `side` | `bottom` (default), `top` | Board side the sockets are on; `top` = the side facing the lid. All sockets of a board must be on the same side. |
| `support` | `false` (optional) | No support column under this socket. Use it when the board has four posts already or the socket is not the standard 2.95 mm JST-SH height. |
| `role` | `chain`, `external`, `power` | `chain` = routed to a neighbour bay; `external` = must reach the housing outer wall (USB-C ports, power in). |
| `label` | string (optional) | Short name shown next to the connector arrow in the configurator (e.g. `POWER`, `HOST` on the PicoHub), so users can tell same-looking ports apart. 2D only; nothing is engraved. |

---

## 5. `top_feature`

What the housing lid must open up over the module so the user can interact with it.

```jsonc
"top_feature": {
  "type": "round_hole",       // see enum below
  "shape": "circle",          // "circle" | "rect"
  "x": 10, "y": 10,           // feature centre, mm from origin
  "dia": 7,                   // for shape "circle"
  "w": 0, "h": 0,             // for shape "rect"
  "depth": "through",         // "through" | <mm recess depth>
  "verified": false           // true once physically confirmed
}
```

`type` enum:

| `type` | Used by | What the lid gets |
|--------|---------|-------------------|
| `none` | closed modules | nothing (solid lid) |
| `round_hole` | knob | round shaft hole |
| `window` | display | rectangular window / recess |
| `button` | LED Button | press opening (or thin flex membrane). The configurator can **sink** a `button` module (see below). |
| `light_window` | LEDs | light-transmissive window / diffuser slot |
| `grille` | buzzer | pattern of sound holes |
| `port` | USB hubs, PowerHub | edge cut-out for external ports (not supported by the configurator) |

`none` needs no other fields. A `grille` takes `nx`, `ny`, `pitch`, `hole` (default
5 × 5 of ø1.7 at 2.5 mm). A round grille (`dia`) can have a
`"shield": { "wall": 1.0, "gap": 0.3 }`: a ring of inner diameter `dia` that hangs from
the lid down to `gap` above the board, so the sensor under it sees room air instead of
the warm air inside the box (TMP102).

**Sunk `button` (configurator V9).** A module whose `top_feature` is `button` (an MX switch) can be placed
2 to 8 mm deeper in the box. This is a per-placement setting in the configurator, not a profile field: the profile
stays as it is. The configurator then uses a 25 x 25 mm tile (the board centred), a 20.2 x 20.2 mm cover opening and
a keycap well, and adds the sink to `clearance_top`. The keycap must stay inside the
[noknok keycap envelope](keycap-envelope.md). All other modules keep their whole-cm tiles; the configurator places
them on a 5 mm grid.

---

## 6. Versioning

The `schema` string is bumped (`noknok-housing/2`, …) on any breaking change.
The configurator reads `schema` and skips a profile it doesn't understand (unknown
schema, opening type or connector, missing or impossible numbers); it then keeps the
version built into the page, if there is one.

## 7. Licensing

Housing profiles are mechanical design data → **CC BY-SA 4.0**, same as the rest
of the hardware in each module repo (`LICENSE-hardware`). No separate header is
carried inside the JSON so the files stay strictly valid JSON.

---

## 8. Minimal example (buzzer, 20 × 20 I2C)

```json
{
  "schema": "noknok-housing/1",
  "module": "noknok-buzzer",
  "repo": "module-I2C-buzzer",
  "bus": "I2C",
  "footprint": { "w": 20, "h": 20 },
  "pcb_thickness": 1.6,
  "clearance_top": null,
  "clearance_bottom": null,
  "mounting": {
    "screw": "M2.5",
    "holes": [
      { "x": 2.25,  "y": 2.25,  "dia": 2.5 },
      { "x": 17.75, "y": 17.75, "dia": 2.5 }
    ]
  },
  "connectors": [
    { "type": "JST-SH-I2C", "edge": "W", "x": 3.1,  "y": 4.5,  "role": "chain" },
    { "type": "JST-SH-I2C", "edge": "E", "x": 16.9, "y": 15.5, "role": "chain" }
  ],
  "top_feature": {
    "type": "grille", "shape": "circle", "x": 10, "y": 10, "dia": 12,
    "depth": "through", "verified": false
  },
  "notes": "clearance_top/bottom pending physical measurement; connector x/y and top_feature position transcribed from the Ecosystem PCB guideline — regenerate exact values from KiCad before production."
}
```

---

## 9. The list: `housing-list.json`

What the configurator offers, in this order. It holds no board dimensions.

```jsonc
{
  "format": 2,
  "modules": [
    { "key": "buzzer", "name": "buzzer", "profile": "https://raw.githubusercontent.com/buildwithnoknok/module-I2C-buzzer/main/mechanical/housing.json" },
    { "key": "tmp102", "name": "TMP102 temp.", "short": "TMP102", "group": "third-party", "profile": "thirdparty-profiles/tmp102.json" },
    { "key": "usbled16dome", "name": "USB LEDs 16x +dome", "variant": "dome", "profile": "https://raw.githubusercontent.com/buildwithnoknok/module-usb-led-16x/main/mechanical/housing.json" }
  ]
}
```

| Key | Meaning |
|-----|---------|
| `key` | Stable id, stored in saved designs: never change or reuse it. Third-party boards use their type name from `software/thirdparty-boards.json`. |
| `name`, `short` | Name on the button; optional shorter text for a small tile. |
| `group` | `third-party` puts it under its own heading. |
| `profile` | Link to the profile: relative to the list, or a file in a public `buildwithnoknok` repo. Other sites are refused. |
| `sockets` | `top` or `bottom`, only for a profile whose connectors have no `side` yet (PicoHub). |
| `variant` | Use this entry of the profile's `variants` (the dome versions). |
| `builtin` | The geometry is in the configurator's code: only the old PicoHub. |

`format` goes up when an older page would misread the list; a page that does not know
the format uses its built-in copy. Format 2 added `variant`.

After a change run `npm test` in `housing-configurator/`. The change is live as soon as
it is on `main`; run `npm run build` too, so that the offline copy inside the page follows.
