# Release Record (`release.json`)

A **noknok release** is one tested set with one number: the brain image, CircuitPython and the firmware of every module.
The **release record** is the file that lists all of its parts. A brain that is brought to release 2.0.0 ends up with
exactly these parts, and it remembers the number.

> **State, 2 Jan 2027:** the first release, [2.0.0](releases/2.0.0/release.json), is published and signed. The app checks the signature and orders the
> update; brains with code.py 0.95 or newer install it. A brain that has never been brought to a release takes module versions from each module's own
> [`firmware/index.json`](firmware-index.md). From code.py 0.140 on (comes with release 2.1.0) it uses the signed record of the release its image was built for instead.

## The file

Shortened to one entry per list:

```json
{
 "format": 1,
 "noknok": "2.0.0",
 "circuitpython": "11.0.0",
 "brain": {
  "esp32s3": {
   "version": "0.90",
   "size": 1700000,
   "sha256": "<64 hex digits>",
   "url": "https://github.com/buildwithnoknok/brain-Pico/releases/download/<tag>/<file>"
  }
 },
 "bootloaders": {
  "CH32V003": {
   "version": "1.2.0",
   "layout": 2,
   "size": 2984,
   "crc32": "5b0f52d3",
   "sha256": "<64 hex digits>",
   "url": "https://raw.githubusercontent.com/buildwithnoknok/module-I2C-bootloader/<commit>/firmware/bin/noknok_stage1.bin"
  }
 },
 "modules": {
  "buzzer": {
   "bus": "i2c",
   "version": "3.6.0",
   "layout": 2,
   "size": 3048,
   "crc32": "7a9ab395",
   "sha256": "<64 hex digits>",
   "url": "https://raw.githubusercontent.com/buildwithnoknok/module-I2C-buzzer/<commit>/firmware/bin/buzzer_firmware.bin"
  }
 }
}
```

| Field | Meaning |
| --- | --- |
| `format` | Version of this file format, `1`. A brain refuses any other. |
| `noknok` | The release number, always three parts. |
| `circuitpython` | The oldest CircuitPython this release runs on. |
| `severity` | Optional, for the app: `security` = the app shows a stronger notice and may send a notification. Missing = `normal`. |
| `notes` | Optional, for the app: what is new, plain text, at most 400 characters. |
| `min_app` | Optional: the oldest noknok app that can start this release, three parts. An older app asks for an app update first. |
| `downloads` | Optional: the images a customer copies to the brain **by hand** (recovery, wipe). One entry per content: `platform`, `version`, `tag` of the [brain-Pico release](https://github.com/buildwithnoknok/brain-Pico/releases), `files` (every name it has there), `size`, `sha256`. |
| `brain` | One image per platform: `esp32s3`, `pico2w`. Brain code and CircuitPython are one image. |
| `bootloaders` | The current bootloader per chip family. Matched to a module by `layout`, never by name. |
| `modules` | Every module type, with the same type names as in the [product manifest](product-manifest.md). |
| `version` | The version the part reports itself. Modules and bootloaders have three parts, the brain has two or three. |
| `bus` | `i2c` or `usb` (modules only). |
| `layout` | The [flash layout](firmware-index.md) the image is linked for. `null` only for USB apps, which have one layout so far. |
| `size`, `sha256` | Of the file at `url`. A part that does not match is never installed. |
| `crc32` | Modules and bootloaders only: what the brain's firmware cache compares. |
| `url` | Must never serve other bytes later: a raw URL with a **commit**, or a GitHub release file with a **tag**. A branch (`main`) or `latest` is refused. |

The brain ignores the optional fields. They are part of the signed file, so nobody can turn a release into a
"security update" on the way.

A hand-copied image never passes the brain's signature check. That is why its sha256 is in the signed record: a job in
brain-Pico compares the files on GitHub with it [every day](https://github.com/buildwithnoknok/brain-Pico/blob/main/tools/image/README.md#are-the-published-images-still-ours).

The whole file stays **under 8 KB**, because the brain reads it in one piece. With today's 7 modules, 2 bootloaders and 2
brain images it is about 3.8 KB. The signature is a separate file next to it, `release.json.sig`
([how it is made](https://github.com/buildwithnoknok/brain-Pico/blob/main/tools/signing/README.md)). A brain with the
noknok image refuses a record without a good one from code.py 0.140 on; older ones only with `NOKNOK_REQUIRE_SIGNED = 1`.

## Rules

- **Within a major number everything stays backward compatible.** Breaking changes come only with a new major.
- **A newer part is left alone.** A new module with newer firmware than the release keeps it.
- **The number is written last,** after every part is installed and read back. A power cut before that leaves the old
  number, and the next try continues with the parts that still differ.
- **A module that cannot be updated does not hold up the rest** (code.py 0.141+). It may have an old bootloader, or its flash keeps failing. The
  other modules and the brain software are updated. The brain does not claim the release then: `hello.release` keeps the old number, and
  `updates.get` names the module in `behind`. Once it is flashed by cable or replaced, the next module check stores the number. If the new
  software could not work with the module's old firmware, the release is refused before anything is changed.
- **Another flash layout is never installed.** If a module does not say which layout it has, its image is not installed.
- A brain that was never brought to a release reports `unknown` in `hello.release`. It runs its product as before. From code.py 0.140 on it stores the
  number of its own image's release as soon as every module matches it.

## What a product declares

A product names the oldest release it runs on, `"noknok": "2.1"`. See [`noknok` in the product manifest](product-manifest.md#noknok--the-release-a-product-needs).

## Build and check

A real release comes out of the workflow [`brain-release`](https://github.com/buildwithnoknok/brain-Pico/blob/main/tools/image/README.md#release-of-the-whole-set-dev-227)
of brain-Pico, which builds the brain images and calls this tool. By hand it needs Python 3 and git, nothing else.

```
python software/tools/release_record.py build --release 2.0.0 --circuitpython 11.0.0 --brain esp32s3.json --brain pico2w.json --out software/releases/2.0.0/release.json
python software/tools/release_record.py check --complete software/releases/2.0.0/release.json
```

`build` takes every module and bootloader from [`modules.json`](modules.json) at the newest commit of its repository,
downloads each binary, compares it with its index and writes the record. A `--brain` file holds one image: `platform`,
`version`, `size`, `sha256`, `url`. `--downloads downloads.json` adds the hand-copied images; brain-Pico
`tools/image/check_images.py list` writes that file from the build. `check` downloads every part again and compares size and hashes.

**A repair** (2.0.1) starts from a published record instead of `main`: `build ... --base software/releases/2.0.0/release.json` takes every module and
bootloader from there, and `--take knob@<commit>` takes one part anew. **Taking a release back:** `release_record.py withdraw software/releases 2.1.0`
moves its folder to `software/releases/withdrawn/` and writes `newest.json`. Its number is never used again. Both step by step:
[brain-Pico `tools/image`](https://github.com/buildwithnoknok/brain-Pico/blob/main/tools/image/README.md#repair-a-release-dev-59).

Published records live in `software/releases/<number>/release.json`.

**`software/releases/newest.json`** tells the app which record to look at: `{"format": 1, "newest": ["3.0.0", "2.10.0"]}`, the
newest number of each major. Write it with `release_record.py newest software/releases`, in the same commit as the
record **and** its signature; CI fails when it does not match the folders (`newest ... --check`). It is not signed: a wrong one can hide a release, but the app and the brain only accept
a record with a good signature and with the number they asked for.

A CI job checks each of them on every change, and
once a week builds a trial record from the current parts. A second one, `signatures`, checks
`release.json.sig` with the brain's own code: a wrong or missing signature fails.
