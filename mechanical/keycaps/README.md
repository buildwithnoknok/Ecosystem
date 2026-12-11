# noknok LED Button - simple keycap

Two versions, same footprint, height and Cherry MX socket (18.8 x 18.8 x 7.8 mm):
- **flat**: flat top, straight skirt, 0.4 mm top chamfer (about 1.2 g)
- **dome**: top edges rounded with a 7 mm radius, about 1.1 g. Built to print WITHOUT supports: no surface is steeper
  than 45 degrees from vertical when it lies on its top. So the curve runs out into a 45 degree slope onto a small
  flat top, and the corners get tighter (not rounder) toward the top. Shell 1.2 mm at the skirt, 2 to 2.7 mm toward
  the top (the glow is a little dimmer at the edges than in the middle).
License: design CC BY-SA 4.0 (`keycap.js` is the CAD source), build script MIT.
Both follow the open [noknok keycap envelope](../keycap-envelope.md) (skirt max 18.8 x 18.8 mm), so they also fit a
**sunk** LED Button in the [Housing Configurator](../housing-configurator/), which imports `keycap.js` for its heights
and shows the flat keycap in its *Boards + cables* view.

| File | What |
|------|------|
| `keycap.js` | Parametric JSCAD design, upright (open in https://jscad.app to change parameters; `domeR` 0 = flat, 7 = dome) |
| `build.mjs` | Writes both STLs to `out/` already flipped for printing, and prints the height check |
| `out/ledbutton_keycap.stl` | Flat version, ready to slice |
| `out/ledbutton_keycap_dome.stl` | Dome version, ready to slice |

## Print
The STLs are already in print orientation: top face on the bed, skirt up. No supports for either version (checked:
no downward face steeper than 45 degrees). The dome stands on its smaller flat top; if it lifts, add a brim. 0.2 mm layers, 0.4 mm nozzle. Use **white or translucent** PLA/PETG so the
SK6812 backlight shows through the 1.2 mm top.

## Fit (why the numbers)
- MX socket copied from the bus stop board totem keycap (rev 8, print-proven cross from the "cheese keycap V2"):
  cross 4.15 x 1.35, **3.0 mm deep** in a d5.5 post, 0.35 mm lead-in. The shallow socket lets the cross bottom
  out, so the cap always seats at the same height. A deeper socket let the cap slide down and stick (bus stop rev 7).
- Skirt inside 16.4 mm clears the 15.9 x 15.7 switch body.
- In the standard noknok housing (cover top 5.7 mm above the PCB) the skirt stays 0.9 mm above the cover at full
  4 mm travel. In a sunk housing the skirt dips into the keycap well instead (heights and sink math:
  [keycap envelope](../keycap-envelope.md)).

## Rebuild
Uses the Housing Configurator's libraries (run `npm install` there once):
```powershell
cd $HOME\noknok\repos\Ecosystem\mechanical\keycaps
$env:NODE_PATH = "..\housing-configurator\node_modules"; node build.mjs
```
After changing a height in `keycap.js`, also run `npm run build` and `npm test` in `../housing-configurator/`:
the configurator builds the keycap well from these numbers.
