# noknok keycap envelope (LED Button)

An open spec for keycaps used on the **noknok LED Button** (Cherry MX-style switch). Any keycap that stays inside
this envelope fits every noknok housing made with the [Housing Configurator](housing-configurator/), including a
**sunk** LED Button, where the keycap grows out of the box instead of floating above a visible switch.

The default noknok keycaps (flat and dome) live in [`keycaps/`](keycaps/) and follow this spec. You may design,
print and sell your own (CC BY-SA 4.0, like the rest of this folder).

## 1. The envelope

| Rule | Value | Why |
|---|---|---|
| Skirt footprint below the cover line | **max 18.8 x 18.8 mm**, square or round (round: max diameter 18.8) | fits the 20.2 mm cover opening with 0.7 mm per side |
| Cover opening (made by the configurator) | **20.2 x 20.2 mm** | always the same, whatever keycap you use |
| Gap per side | **0.7 mm** | 0.4 mm rubbed on a tilted press (bus stop board totem keycap, rev 8) |
| Stem socket | Cherry MX cross | the switch on the board |
| Skirt bottom at rest | **10.6 mm above the PCB** (front face) | sets where the keycap sits in the well |
| Travel | **4.0 mm** | full press of the MX switch |

Above the cover line the keycap may be any size and shape: only the part that dips into the well must stay
inside 18.8 x 18.8.

## 2. Heights (mm above the LED Button PCB front face)

| What | Height |
|---|---|
| MX switch housing top | 11.6 |
| MX stem (cross) top | 15.2 |
| Keycap skirt bottom at rest | 10.6 |
| Keycap skirt bottom pressed (rest - 4.0) | 6.6 |
| Cover top, normal (not sunk) LED Button | 5.7 (clearance 4.5 + plate 1.2) |
| Well floor of a sunk LED Button | 5.6 = 1 mm below the pressed skirt |

The default noknok keycap seats at a fixed height because its stem socket is only 3.0 mm deep: the cross bottoms
out. If your keycap uses a deeper socket, it must still put the skirt bottom at 10.6 at rest.

## 3. Sunk LED Button (what the configurator builds)

Select an LED Button in the configurator and set **sink** (0 = normal housing, or 2 to 8 mm). The board then
sits that much deeper in the box and the LED Button takes a 25 x 25 mm tile instead of 20 x 20.

Under the 20.2 opening a **well** hangs from the cover: a 1.2 mm thick tube down to 1 mm below the pressed skirt,
then a 45 degree step in to the collar that presses the board onto its posts. The well hides the inside of the box,
keeps dust out and guides the skirt.

**Sink math.** With a sink of `s` mm the cover top sits `5.7 + s` above the PCB, so:

- skirt at rest = `10.6 - (5.7 + s)` = `4.9 - s` relative to the cover top (negative = inside the well)
- skirt pressed = `0.9 - s` relative to the cover top
- switch housing top = `5.9 - s` relative to the cover top

| Sink | Skirt at rest | What you see |
|---|---|---|
| 0 (normal) | 4.9 above the cover | the keycap floats, the switch shows below it |
| **5 mm** | level with the cover (-0.1) | skirt flush with the box |
| **7 mm** | 2.1 mm inside the well | switch top 1.1 mm below the cover: **switch hidden**, the keycap grows out of the box |
| 8 mm (max) | 3.1 mm inside the well | the lowest the configurator allows |

At any sink the skirt never reaches the well floor: at full press it stops 1 mm above it.

Box height: the board needs that much more room above it. In a box with a tall module (PicoHub) the room is
already there; in a flat box the box grows by about the sink depth.

## 4. Check your own keycap

1. **Footprint:** measure the skirt (calipers, outside) at its widest point below the line where it meets the cover.
   Max 18.8 mm square, or 18.8 mm diameter for a round skirt. Include any lip, texture or elephant foot from the
   first layer.
2. **Rest height:** put the keycap on an LED Button (no housing) and measure from the PCB front face to the skirt
   bottom. Expect 10.6 mm (10.4 to 10.8 is fine).
3. **Travel:** press it fully. The skirt must not touch anything on the board, and the keycap must come back up
   by itself.
4. **In the box:** print a small test box with a sunk LED Button (sink 7) and press the keycap straight and on
   each edge. It should travel the full 4 mm without rubbing the well.

A keycap outside the envelope still works on a normal (not sunk) LED Button if its skirt clears the switch, but it
will rub or jam in a sunk well.

## Source

- Keycap CAD: [`keycaps/keycap.js`](keycaps/keycap.js) (the numbers above come from it)
- Configurator: `WELL` and `KEYCAP` in [`housing-configurator/main.js`](housing-configurator/main.js)
- LED Button: <https://github.com/buildwithnoknok/module-I2C-ledbutton>

License: CC BY-SA 4.0.
