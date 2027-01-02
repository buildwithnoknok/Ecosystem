<!--
SPDX-FileCopyrightText: 2026 noknok (Christopher Houben)
SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Build your own product on your brain

From a brain in its box to your own script running on it, and back. You need: a noknok brain, the noknok app,
a computer with Python 3 and git, and a public GitHub repository of your own. Nothing is published to other
people and nobody reviews it. Works with brain software (`code.py`) 0.91 and newer; tested with 0.131.

Your product gets full access to the brain. Only install code that you wrote or have read.

## 1. Get the files

```
git clone https://github.com/buildwithnoknok/poc
cd poc
```

## 2. Pair your computer with the brain (once)

A brain takes orders only from devices it is paired with: your phone, and now your computer (up to 4).
Pairing works only while the brain is in setup mode, so do it **before** the app setup:

1. The brain must be in setup mode: it is when it is new, or after a factory reset (in the app, or hold the
   product's button or knob while you plug it in). A factory reset forgets the WiFi, the product, its settings and all pairings.
2. Connect the computer to the WiFi `noknok-setup-xxxx`. It has no internet; stay connected if the computer complains.
3. Run:
   ```
   python tools/dev_install.py --pair
   ```
   The key is stored in the folder `.noknok-pair` in your user folder. Keep it private: whoever has it can
   control the brain on your WiFi.
4. Connect the computer to your normal WiFi again and set the brain up with the noknok app, with any product.

## 3. Allow your GitHub source (once)

The brain installs only from the published noknok products until you name your own source. Connect the brain to
the computer by USB and open its serial console with a terminal program (Windows: PuTTY, with the COM port from the Device
Manager; Linux and macOS: `screen /dev/ttyACM0` or `screen /dev/tty.usbmodem*`). Press `Ctrl-C`, then any key, until you see `>>>`.
Press `Ctrl-E`, paste this with **your** GitHub name, then press `Ctrl-D`:

```python
import noknok, os
with noknok.writable():
    with open("/settings.toml", "a") as f:
        f.write('\nNOKNOK_DEV_SOURCES = "https://raw.githubusercontent.com/YOUR-NAME/"\n')
print(os.getenv("NOKNOK_DEV_SOURCES"))
```

It prints your address. Unplug the brain and plug it in again. The setting stays, also after a factory reset. Do this
only once: the same name twice in `settings.toml` is an error. To change it later, use the drive:

- `import noknok; noknok.set_usb_drive(True)` in the console, then unplug and plug in: the brain shows up as a USB
  drive and you can edit `settings.toml`.
- **Set it back when you are done:** change `NOKNOK_USB_DRIVE = 1` to `0` in that file, eject the drive, unplug and
  plug in. While the drive is visible the brain cannot save anything, so it cannot install a product either.

## 4. Make your product

In your own repository, make a folder, for example `my-light`, with two files. Start from the smallest product:

- `product.py`: copy [`scripts/src/button_light.py`](https://github.com/buildwithnoknok/poc/blob/main/scripts/src/button_light.py) and change it
- `manifest.json`: copy [`manifests/button-light.json`](https://github.com/buildwithnoknok/poc/blob/main/manifests/button-light.json),
  give it an own `id` (ends with `-v1`) and `name`, and keep **one** entry in `files`:
  ```json
  { "dest": "product.py", "url": "https://raw.githubusercontent.com/YOUR-NAME/YOUR-REPO/main/my-light/product.py",
    "version": "1.0.0", "required": true, "size": 0, "sha256": "" }
  ```

What a product can do: [authoring-products.md](authoring-products.md). Every manifest field: [product-manifest.md](product-manifest.md).
Building with an AI assistant: give it [llms.txt](agent-guide/llms.txt).

## 5. Install it

Fill in size and checksum, push, install:

```
python tools/validate_product.py --fix-hashes --folder PATH/TO/my-light
```

commit and push your repository, then

```
python tools/dev_install.py --brain noknok-xxxx.local --manifest https://raw.githubusercontent.com/YOUR-NAME/YOUR-REPO/main/my-light/manifest.json
```

`--brain` is the brain's name or its IP address (both are in the app). The brain restarts and runs your product after
about a minute. If a file does not download or compile, it keeps the product it had.

The validator may name a missing `README.md` with `--folder`: you need that only to publish. `dev_install.py` does not ask for it.

**Changed it?** Same three steps. GitHub can serve the old file for up to 5 minutes after a push; the tool then says that
size / sha256 do not match, and nothing is installed. Wait and repeat the command.

## 6. Try a change without a push

For quick tries, run the script straight from the console: `Ctrl-C`, any key, `Ctrl-E`, paste the whole `product.py`, `Ctrl-D`.
You see its `print` output and its errors at once. `Ctrl-C` stops it. Nothing is saved: after a restart the installed
product runs again. The app does not reach the brain during such a try, and there is no WiFi. It works for a product of one file.

**Or edit the file on the brain.** The file then stays there, WiFi and app connection work, and you need no push:

1. In the console: `import noknok; print(noknok.set_usb_drive(True)); print(noknok.store().get("pslot")["n"])`. The last line
   is the active folder: 0 = `data/p0`, 1 = `data/p1`. It can change with every install. Unplug and plug in: the drive `CIRCUITPY` appears.
2. **First stop the product** (`Ctrl-C`, any key, until you see `>>>`), then copy your file over `product.py` in that folder and
   eject the drive. If the product runs while you copy, the brain can restart in the middle, read a half-written file and stop the
   product after three tries (alert E6). Then unplug and plug in.
3. Press `Ctrl-D` at `>>>`: your version starts. Repeat steps 2 and 3 for every change.
4. When you are done, set `NOKNOK_USB_DRIVE = 0` in `settings.toml` and add the line `NOKNOK_SLOT_CHECK = 0`, eject, unplug and plug in.
   Without that line the brain takes your file for a damaged one and downloads the original again.

The app still shows the name and the settings page of the product that was installed. Installing a product, or a newer version of it, replaces
your file. For a product that should stay, use step 5, and take the `NOKNOK_SLOT_CHECK` line out again.

Without a brain at all: the simulator, see [Logic test](authoring-products.md#logic-test-a-new-product--a-test_-function).

## 7. Your phone and your product

The phone still controls the brain (update, restart, factory reset, change the product). The app knows only the published
products, so it cannot show a settings page for yours: the defaults from your manifest count.

## 8. Back to a noknok product

Choose any product in the app, as always. Your computer stays paired and your source stays allowed. A factory reset
forgets the pairings. To remove your source too, delete its line in `settings.toml` (step 3).

## If it does not work

| The tool says | Do this |
|---|---|
| This computer is not paired with the brain | Step 2. Pairing ends with every factory reset |
| The brain is not in setup mode | `--pair` works only while the WiFi `noknok-setup-xxxx` is open |
| Your brain only accepts products from the published poc repo | Step 3 |
| Cannot reach a brain | Same WiFi? Try the IP address instead of the name |
| size / sha256 do not match | Run `--fix-hashes` and push; just pushed: wait 5 minutes |

Want everybody to have it? [Publish it](https://github.com/buildwithnoknok/poc#contributing-a-product-makers).
