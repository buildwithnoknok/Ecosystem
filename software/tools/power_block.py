#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""power_block.py - compute a product manifest's `power` block from modules.json (DEV-214).

The `power` block holds the product's plain power figures; the app turns them into a charger
recommendation (DEV-363: no margin or rounding in the manifest). It is computed, never
hand-written: brain base + every module in `modules_required` and `modules_optional` (x count;
DEV-360: the charger must also be enough when every optional module is fitted), using the
per-module `power` values in modules.json. Spec: software/product-manifest.md, section `power`.

  python software/tools/power_block.py path/to/manifest.json            print the block
  python software/tools/power_block.py --write path/to/manifest.json    write it into the manifest
  python software/tools/power_block.py --check path/to/*.json           exit 1 if a block is stale
  Options: --registry PATH (default: modules.json next to this folder),
           --thirdparty PATH (default: thirdparty-boards.json next to it; a board without a
           `power` entry counts as 0 mA and makes the block an estimate)

Rules (product-manifest.md):
  min_v   highest module min_v, never below the USB floor 4.75 V
  typ_a   brain + sum(module typ x count), rounded UP to 0.01 A
  peak_a  brain + sum(module peak x count), rounded UP to 0.01 A
  (DEV-363) no `supply` any more: the charger recommendation is the app's job. recommend() below is
          the reference of the rule the app uses (product-manifest.md, "Where rounding happens"):
          a = peak_a x 1.25 rounded up to 1 / 1.5 / 2 / 3 A; 3 A with a USB module (DEV-486:
          the PicoHub powers its USB port only from a charger that ANNOUNCES at least 1.5 A on
          USB-C, and many "5 V / 2 A" chargers do not; one with 5 V / 3 A or USB-PD does);
          above 3 A: rounded up to 0.5 A steps. pd = required above 3 A, recommended with a USB
          module, else no. --check accepts a manifest that still carries an old `supply`.
  estimate  true when any value used is not measured (measured = null), or a module type has
          no power values (it then counts as 0 mA and is named in computed_from).
Standard library only. Writing changes only the `power` block; the rest of the file keeps its
layout. Bump the product's `version` when its manifest changes (poc rule).
"""

import argparse
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REGISTRY = os.path.join(HERE, "..", "modules.json")
DEFAULT_THIRDPARTY = os.path.join(HERE, "..", "thirdparty-boards.json")
USB_FLOOR_V = 4.75
STEPS_A = (1, 1.5, 2, 3)
USB_MIN_A = 3          # DEV-486


def _up(ma, step_ma=10):
    """mA -> A, rounded UP to step_ma (integer maths, no float rounding surprises)."""
    return (-(-int(math.ceil(ma)) // step_ma) * step_ma) / 1000.0


def compute(manifest, registry, thirdparty=None):
    """The power block for one manifest (a dict) from the registry (a dict). Third-party
    boards (DEV-251) take an optional `power` from thirdparty-boards.json `boards`."""
    mods = dict((thirdparty or {}).get("boards", {}))
    mods.update(registry.get("modules", {}))
    brain = registry.get("brain_power") or {}
    typ = brain.get("typ_ma", 0)
    peak = brain.get("peak_ma", 0)
    min_v = USB_FLOOR_V
    estimate = brain.get("measured") is None
    missing, usb = [], False
    for r in (manifest.get("modules_required") or []) + (manifest.get("modules_optional") or []):
        if not isinstance(r, dict):
            continue
        t, n = str(r.get("type", "")), int(r.get("count", 1) or 1)
        if t.startswith("usb_"):
            usb = True
        p = (mods.get(t) or {}).get("power")
        if not p:
            missing.append(t)
            estimate = True
            continue
        typ += p.get("typ_ma", 0) * n
        peak += p.get("peak_ma", 0) * n
        if p.get("min_v") is not None:
            min_v = max(min_v, p["min_v"])
        if p.get("measured") is None:
            estimate = True
    src = "modules.json power, registry %s" % registry.get("registry_version", "?")
    if missing:
        src += "; no values for: %s (counted as 0 mA)" % ", ".join(sorted(set(missing)))
    return {"min_v": min_v, "typ_a": _up(typ), "peak_a": _up(peak),
            "estimate": estimate, "computed_from": src}


def has_usb_module(manifest):
    """True when a required or optional module is a USB module (type usb_*)."""
    return any(isinstance(r, dict) and str(r.get("type", "")).startswith("usb_")
               for r in (manifest.get("modules_required") or []) + (manifest.get("modules_optional") or []))


def recommend(peak_a, usb):
    """The charger the app recommends (DEV-363: the app rounds, the manifest does not).
    Reference of the rule in product-manifest.md; the app (Dart) must give the same results.
    Returns {"v": 5, "a": A, "pd": "required" | "recommended" | "no"}."""
    need = peak_a * 1.25
    a = next((s for s in STEPS_A if s >= need - 1e-9), None)
    if a is None:
        a, pd = math.ceil(need * 2) / 2.0, "required"
    else:
        if usb:
            a = max(a, USB_MIN_A)
        pd = "recommended" if usb else "no"
    return {"v": 5, "a": _num(float(a)), "pd": pd}


def _num(x):
    """1.0 -> 1, 1.5 -> 1.5 (manifests read 2 A, not 2.0 A)."""
    return int(x) if isinstance(x, float) and x.is_integer() else x


def block_json(block):
    b = dict(block)
    for k in ("min_v", "typ_a", "peak_a"):
        b[k] = _num(b[k])
    return json.dumps(b, ensure_ascii=False)


def _value_span(raw, key):
    """(start, end) of the JSON value of a top-level-ish "key": {...} in raw, or None."""
    m = re.search(r'"%s"\s*:\s*\{' % re.escape(key), raw)
    if not m:
        return None
    i, depth, in_str = m.end() - 1, 0, False
    while i < len(raw):
        ch = raw[i]
        if in_str:
            if ch == "\\":
                i += 1
            elif ch == '"':
                in_str = False
        elif ch == '"':
            in_str = True
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return m.start(), i + 1
        i += 1
    raise ValueError("unbalanced braces after %r" % key)


def write_block(raw, block):
    """The manifest text with its power block set (replaced, or added before the last })."""
    text = '"power": ' + block_json(block)
    span = _value_span(raw, "power")
    if span:
        new = raw[:span[0]] + text + raw[span[1]:]
    else:
        end = raw.rstrip().rfind("}")
        body = raw[:end].rstrip()
        nl = "\r\n" if "\r\n" in raw else "\n"
        ind = re.search(r'\n([ \t]+)"', raw)
        ind = ind.group(1) if ind else "  "
        new = body + "," + nl + ind + text + nl + raw[end:]
    if {k: v for k, v in json.loads(new).items() if k != "power"} != \
            {k: v for k, v in json.loads(raw).items() if k != "power"}:
        raise ValueError("internal: writing the power block changed another field")
    return new


def main(argv=None):
    ap = argparse.ArgumentParser(description="Compute a manifest's power block (DEV-214, DEV-363).")
    ap.add_argument("manifests", nargs="+")
    ap.add_argument("--registry", default=DEFAULT_REGISTRY)
    ap.add_argument("--thirdparty", default=DEFAULT_THIRDPARTY)
    g = ap.add_mutually_exclusive_group()
    g.add_argument("--write", action="store_true", help="write the block into each manifest")
    g.add_argument("--check", action="store_true", help="exit 1 if a manifest's block is stale")
    a = ap.parse_args(argv)
    with open(a.registry, encoding="utf-8") as f:
        registry = json.load(f)
    thirdparty = {}
    if a.thirdparty and os.path.isfile(a.thirdparty):
        with open(a.thirdparty, encoding="utf-8") as f:
            thirdparty = json.load(f)
    bad = 0
    for path in a.manifests:
        with open(path, encoding="utf-8", newline="") as f:
            raw = f.read()
        m = json.loads(raw)
        if "modules_required" not in m:          # not a product manifest (e.g. catalog.json): skip
            print("skip  %s (no modules_required: not a product manifest)" % path)
            continue
        block = json.loads(block_json(compute(m, registry, thirdparty)))
        if a.check:
            have = {k: v for k, v in (m.get("power") or {}).items() if k != "supply"}   # DEV-363: legacy
            if have != block:
                print("STALE %s: power should be %s" % (path, json.dumps(block)))
                bad += 1
            else:
                print("ok    %s" % path)
        elif a.write:
            new = write_block(raw, block)
            if new != raw:
                with open(path, "w", encoding="utf-8", newline="") as f:
                    f.write(new)
                print("wrote %s: %s" % (path, block_json(block)))
            else:
                print("ok    %s (unchanged)" % path)
        else:
            print('"power": ' + block_json(block))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
