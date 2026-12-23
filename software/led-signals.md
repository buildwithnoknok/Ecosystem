# Light Signals (family LED table)

Every noknok device speaks the same light language: **one pattern has one meaning**, whatever the
product. All patterns work on a single one-colour LED. Colour is a bonus, never needed to understand
a signal. **Off means healthy**, so a finished product stays dark.

This page is the standard. A device shows these signals once its firmware supports them; see its changelog.

## The brain (controller)

| Pattern | Name | Meaning | What to do |
|---|---|---|---|
| off | normal | everything is fine, the product runs | nothing |
| double blink, about every 2 s | **waiting** | the brain waits for you: it is ready to be set up, or a module needs an update | open the noknok app |
| solid on | **busy** | installing or updating | do not unplug |
| one long blink (1 s) every 4 s | **attention** | the product runs, but something needs you, for example a module is missing | open the noknok app |
| fast blink, about 5 times a second | **stopped** | the product stopped after repeated errors. A short burst at start-up: a problem was found, the start goes on | open the noknok app |
| three quick flashes, then dark | **reset accepted** | the factory reset has started, you can let go of the button | wait for the restart |

Where you see it:

- **On the brain's own LED.** Boards with an RGB LED show red, or white if the board's colour order is not known.
- **On LED modules, in red** (noknok LED Button, noknok LEDs), only in these cases:
  - "waiting" when a module needs an update. During setup the LED modules stay dark.
  - "busy" only while module firmware is being installed. During the rest of an installation they stay dark.
  - "attention" as one single red blink (1 s) before the product starts. While the product runs, its LED modules
    belong to the product and do not keep blinking; only the brain's own LED repeats the signal.
  - "stopped" and "reset accepted", like the brain's own LED. After a restart "stopped" can take about a minute to
    appear on them.

"Busy" does not blink on purpose. An installation can hold up the program for a moment, and a blinking LED would
freeze in any state. A frozen "off" would look healthy in the middle of an installation.

## The modules (status LED)

| Pattern | Meaning |
|---|---|
| off | healthy, normal operation |
| brief flash | power-on, booted |
| solid on | running, waiting for the brain |
| double blink, about every 2 s | waiting for firmware (no valid app) |
| slow pulse, about once a second | firmware update running |
| fast blink, about 5 times a second | error or fault |

Which module firmware shows which pattern is described in [Firmware Updates (I2C Bootloader)](firmware-update.md)
and in each module's own documentation.

## The noknok PicoHub power LED

The PicoHub has its own red LED for its power manager. It reports power only: see its
[status LED table](https://github.com/buildwithnoknok/module-I2C-picohub-MOD-0011/blob/main/firmware/readme.md#status-led-d4). Its
"double blip" (limited power) looks like "waiting". The two never share an LED.

## Reserved

| Pattern | Reserved for |
|---|---|
| one long, two short, then a pause (0.8 s on, then 2 × 0.2 s on, repeated) | **identify**: "this is the device you picked in the app" |

## Rules for your own products and modules

- Do not give one of these patterns another meaning.
- Need a new signal? Propose it here first, so that it stays unique across the family.
- On the brain, a product may use the LED itself. The signals then stay silent on that LED.
