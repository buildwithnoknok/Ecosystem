#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""Self-test of power_block.py and the manifest schema's `power` block (DEV-214).

  python -I software/tools/test_power_block.py

The schema half uses the poc repo's validator (standard library JSON-schema subset): a poc clone
next to Ecosystem, or NK_POC=path. Without one those tests are skipped (CI checks poc out).
"""

import glob
import json
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SOFTWARE = os.path.join(HERE, "..")
sys.path.insert(0, HERE)
import power_block as pb  # noqa: E402

POC = os.environ.get("NK_POC") or os.path.join(SOFTWARE, "..", "..", "poc")
HAVE_POC = os.path.isfile(os.path.join(POC, "tools", "validate_product.py"))
if HAVE_POC:
    sys.path.insert(0, os.path.join(POC, "tools"))
    import validate_product as vp  # noqa: E402


def load(name):
    with open(os.path.join(SOFTWARE, name), encoding="utf-8") as f:
        return json.load(f)


REG = load("modules.json")
TPR = load("thirdparty-boards.json")
SCHEMA = load("product-manifest.schema.json")

MAXI_TYPES = ("usb_leds_16x", "led_button", "knob", "buzzer", "display")
MAXI = {"modules_required": [{"type": t, "count": 1} for t in MAXI_TYPES]}


def block(m, reg=REG):
    return json.loads(pb.block_json(pb.compute(m, reg, TPR)))


class PowerBlock(unittest.TestCase):
    def test_smart_lamp_maxi_example(self):
        # product-manifest.md worked example: 0.51 A typ, 1.19 A peak -> 5 V / 3 A, PD recommended (USB module, DEV-486)
        b = block(MAXI)
        self.assertEqual(b["typ_a"], 0.51)
        self.assertEqual(b["peak_a"], 1.19)
        self.assertEqual(b["min_v"], 4.75)
        self.assertNotIn("supply", b)                                    # DEV-363: the app rounds
        self.assertEqual(pb.recommend(b["peak_a"], pb.has_usb_module(MAXI)), {"v": 5, "a": 3, "pd": "recommended"})
        self.assertIs(b["estimate"], True)
        self.assertIn("registry %s" % REG["registry_version"], b["computed_from"])

    def test_i2c_only_small_product(self):
        b = block({"modules_required": [{"type": "led_button", "count": 1}]})
        self.assertEqual(pb.recommend(b["peak_a"], False), {"v": 5, "a": 1, "pd": "no"})

    def test_count_multiplies(self):
        one = block({"modules_required": [{"type": "led_button", "count": 1}]})
        ten = block({"modules_required": [{"type": "led_button", "count": 10}]})
        self.assertAlmostEqual(ten["peak_a"] - one["peak_a"], 0.45)

    def test_optional_modules_count(self):
        # DEV-360: the charger must be enough with every optional module fitted
        b = [{"type": "buzzer", "count": 1}]
        d = [{"type": "display", "count": 1}]
        self.assertEqual(block({"modules_required": b, "modules_optional": d}),
                         block({"modules_required": b + d}))

    def test_usb_module_gets_at_least_3_a(self):
        m = {"modules_required": [{"type": "usb_leds_16x", "count": 1}]}
        r = pb.recommend(block(m)["peak_a"], pb.has_usb_module(m))
        self.assertEqual(r["a"], 3)
        self.assertEqual(r["pd"], "recommended")

    def test_above_3_a_needs_pd(self):
        r = pb.recommend(block({"modules_required": [{"type": "usb_leds_16x", "count": 4}]})["peak_a"], True)
        self.assertEqual(r["pd"], "required")
        self.assertGreater(r["a"], 3)
        self.assertEqual(r["a"] * 2, int(r["a"] * 2))                   # 0.5 A steps

    def test_recommend_table(self):
        # DEV-363: the rule the app implements (app/lib/services/power_supply.dart has the same table)
        for peak, usb, a, pd in ((0.1, False, 1, "no"), (0.8, False, 1, "no"), (0.81, False, 1.5, "no"),
                                 (1.2, False, 1.5, "no"), (1.21, False, 2, "no"), (1.6, False, 2, "no"),
                                 (1.61, False, 3, "no"), (2.4, False, 3, "no"), (2.41, False, 3.5, "required"),
                                 (0.3, True, 3, "recommended"), (2.0, True, 3, "recommended"),
                                 (3.0, True, 4, "required")):
            with self.subTest(peak=peak, usb=usb):
                self.assertEqual(pb.recommend(peak, usb), {"v": 5, "a": a, "pd": pd})

    def test_block_is_plain_sums(self):
        # DEV-363 acceptance: the manifest figures equal brain + sum of module values, no margin
        bp = REG["brain_power"]
        mods = REG["modules"]
        typ = bp["typ_ma"] + sum(mods[t]["power"]["typ_ma"] for t in MAXI_TYPES)
        peak = bp["peak_ma"] + sum(mods[t]["power"]["peak_ma"] for t in MAXI_TYPES)
        b = block(MAXI)
        self.assertEqual(b["typ_a"], -(-typ // 10) * 10 / 1000)
        self.assertEqual(b["peak_a"], -(-peak // 10) * 10 / 1000)

    def test_catalog_is_skipped(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "catalog.json")
            raw = '{"catalog_version": 1, "products": []}\n'
            with open(p, "w", encoding="utf-8") as f:
                f.write(raw)
            self.assertEqual(pb.main(["--write", p]), 0)
            self.assertEqual(pb.main(["--check", p]), 0)
            with open(p, encoding="utf-8") as f:
                self.assertEqual(f.read(), raw)

    def test_check_accepts_a_legacy_supply(self):
        import tempfile
        m = dict(MAXI, id="x-v1")
        m["power"] = dict(block(MAXI), supply={"v": 5, "a": 2, "pd": "recommended"})
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "m.json")
            with open(p, "w", encoding="utf-8") as f:
                json.dump(m, f)
            self.assertEqual(pb.main(["--check", p]), 0)
            self.assertEqual(pb.main(["--write", p]), 0)
            with open(p, encoding="utf-8") as f:
                self.assertNotIn("supply", json.load(f)["power"])

    def test_all_measured_is_not_an_estimate(self):
        reg = json.loads(json.dumps(REG))
        reg["brain_power"]["measured"] = "bench"
        b = block({"modules_required": [{"type": "usb_leds_16x", "count": 1}]}, reg)
        self.assertIs(b["estimate"], False)

    def test_unknown_module_is_named_and_an_estimate(self):
        b = block({"modules_required": [{"type": "msa311", "count": 1, "thirdparty": True}]})
        self.assertIs(b["estimate"], True)
        self.assertIn("no values for: msa311", b["computed_from"])

    def test_display_min_v_stays_at_usb_floor(self):
        self.assertEqual(block({"modules_required": [{"type": "display"}]})["min_v"], 4.75)

    def test_write_adds_then_replaces_and_keeps_the_rest(self):
        raw = '{\n  "id": "x-v1",\n  "files": [1, 2]\n}\n'
        b = pb.compute(MAXI, REG, TPR)
        once = pb.write_block(raw, b)
        self.assertEqual(json.loads(once)["files"], [1, 2])
        self.assertEqual(json.loads(once)["power"]["peak_a"], 1.19)
        self.assertEqual(pb.write_block(once, b), once)                 # idempotent
        self.assertTrue(once.startswith('{\n  "id": "x-v1",\n  "files": [1, 2],\n  "power": {'))

    def test_registry_power_entries_are_well_formed(self):
        entries = [("brain", REG["brain_power"])] + [
            (k, v["power"]) for k, v in REG["modules"].items() if "power" in v]
        self.assertGreaterEqual(len(entries), 7)
        for name, p in entries:
            with self.subTest(module=name):
                self.assertEqual(set(p), {"min_v", "typ_ma", "peak_ma", "measured"})
                self.assertLessEqual(p["typ_ma"], p["peak_ma"])


@unittest.skipUnless(HAVE_POC, "no poc clone (set NK_POC)")
class Schema(unittest.TestCase):
    def manifests(self):
        out = []
        for p in sorted(glob.glob(os.path.join(POC, "manifests", "*.json"))):
            if not p.endswith("catalog.json"):
                with open(p, encoding="utf-8") as f:
                    out.append((os.path.basename(p), json.load(f)))
        self.assertTrue(out)
        return out

    def test_old_manifests_without_power_still_validate(self):
        for name, m in self.manifests():
            m.pop("power", None)
            with self.subTest(manifest=name):
                self.assertEqual(vp.schema_errors(m, SCHEMA, SCHEMA), [])

    def test_a_legacy_supply_still_validates(self):
        for name, m in self.manifests():
            m["power"] = dict(block(m), supply={"v": 5, "a": 2, "pd": "recommended"})
            with self.subTest(manifest=name):
                self.assertEqual(vp.schema_errors(m, SCHEMA, SCHEMA), [])

    def test_every_manifest_with_a_computed_power_block_validates(self):
        for name, m in self.manifests():
            m["power"] = block(m)
            with self.subTest(manifest=name):
                self.assertEqual(vp.schema_errors(m, SCHEMA, SCHEMA), [])

    def test_bad_power_blocks_fail(self):
        _, m = self.manifests()[0]
        good = block(m)
        for bad in (dict(good, supply={"v": 5, "a": 2, "pd": "maybe"}),
                    dict(good, min_v=3.3),
                    dict(good, extra=1),
                    {k: v for k, v in good.items() if k != "estimate"}):
            with self.subTest(bad=bad):
                self.assertTrue(vp.schema_errors(dict(m, power=bad), SCHEMA, SCHEMA))


if __name__ == "__main__":
    unittest.main(verbosity=1)
