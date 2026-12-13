#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""build_agent_guide.py - generate the maker agent guide (DEV-174).

The agent guide (software/agent-guide/) lets a maker's AI agent build a noknok product from
one URL. Only the intro (llms.txt, README.md) and the workflow (recipes.md) are written by
hand. Everything else is GENERATED here from the sources, so it cannot drift:

  modules.md     module API reference, read from the docstrings and signatures in
                 brain-Pico software/noknok.py, noknok_usb.py, noknok_feeds.py,
                 noknok_thirdparty.py and noknok_tp_*.py (parsed with ast, never imported)
  llms-full.txt  everything in one file an agent loads with one fetch: llms.txt,
                 recipes.md, authoring-products.md, product-manifest.md, modules.md, the
                 manifest schema, roles.md, thirdparty-boards.json and four complete
                 example products from the poc repo (manifest + script)

Usage (from the Ecosystem repo root; brain-Pico and poc cloned next to it):
  python software/tools/build_agent_guide.py           write the two files
  python software/tools/build_agent_guide.py --check   exit 1 if they are out of date (CI)
  Options: --brain DIR (brain-Pico/software), --poc DIR (poc repo root)

Standard library only. The output carries no date and no commit id, only the source
versions, so a rebuild from unchanged sources gives byte-identical files.
"""

import argparse
import ast
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SOFTWARE = os.path.dirname(HERE)                       # Ecosystem/software
ECO = os.path.dirname(SOFTWARE)                        # Ecosystem
GUIDE = os.path.join(SOFTWARE, "agent-guide")
RAW = "https://raw.githubusercontent.com/buildwithnoknok/"

# Example products put into llms-full.txt, in this order: smallest first. Each one shows a
# pattern a maker needs (settings, a list of identical modules, USB + I2C, display + feeds).
EXAMPLES = [
    ("button-light", "button_light", "smallest product: one LED Button, app settings"),
    ("whack-a-mole", "whack_a_mole", "a list of 10 identical LED Buttons, knob, buzzer"),
    ("breathing-guide", "breathing_guide", "USB module (LEDs 16x) + I2C modules, settings"),
    ("bus-stop-board", "bus_stop_board", "Display + public data feed (needs internet)"),
]

# (heading, source file, conductor attribute, manifest type, classes, skip methods)
# Methods in skip are for the brain itself (setup, role wizard, firmware updates), not products.
_BRAIN_ONLY = {"role_cue", "identify", "version", "find"}
MODULES = [
    ("noknok Buzzer", "noknok.py", "c.buzzer", "buzzer", ["NoknokBuzzer"], _BRAIN_ONLY),
    ("noknok Knob", "noknok.py", "c.knob", "knob", ["NoknokKnob", "KnobStatus"], _BRAIN_ONLY),
    ("noknok LED Button", "noknok.py", "c.ledbutton", "led_button",
     ["NoknokLedButton", "LedButtonStatus"], _BRAIN_ONLY),
    ("noknok Display", "noknok.py", "c.display", "display",
     ["NoknokDisplay", "DisplayInfo", "Bitmap"], _BRAIN_ONLY),
    ("noknok LEDs (8x, USB)", "noknok_usb.py", "c.leds", "usb_leds", ["NoknokLEDs"],
     _BRAIN_ONLY | {"usb_stats"}),
    ("noknok LEDs 16x (USB)", "noknok_usb.py", "c.leds16", "usb_leds_16x", ["NoknokLEDs16"],
     _BRAIN_ONLY | {"usb_stats"}),
    ("noknok PicoHub (the board the brain sits on)", "noknok.py", "c.picohub", None,
     ["NoknokPicoHub", "PicoHubError"], _BRAIN_ONLY),
]

# Conductor / Settings: only what a product calls. The rest is the brain's own machinery.
CONDUCTOR_API = ["enumerate", "enumerate_all", "enumerate_usb", "load_roles", "by_uid",
                 "sleep", "check_factory_reset"]
SETTINGS_API = ["defaults", "get", "set", "update", "all", "info", "on_change", "reset"]
FEEDS_API = ["attach", "departures", "weather", "power_price", "clock_ok", "local_hm",
             "Feeds", "FeedError"]
THIRDPARTY_API = ["attach", "assign", "pullup_warnings", "ThirdPartyModule", "UnknownDevice"]
# Driver hooks that noknok_thirdparty.attach() calls; a product never does.
_TP_HOOKS = {"identify", "setup", "verify"}


# --- reading sources ------------------------------------------------------------------------
def _read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


class Source:
    """One parsed brain library file (ast only; nothing is imported or executed)."""

    def __init__(self, path):
        self.name = os.path.basename(path)
        self.tree = ast.parse(_read(path), self.name)
        self.top = {n.name: n for n in self.tree.body
                    if isinstance(n, (ast.ClassDef, ast.FunctionDef))}

    def version(self):
        for n in self.tree.body:
            if isinstance(n, ast.Assign) and any(
                    isinstance(t, ast.Name) and t.id == "__version__" for t in n.targets):
                return ast.literal_eval(n.value)
        return None

    def doc(self):
        return ast.get_docstring(self.tree) or ""


def _sig(fn, drop_self=True):
    args = fn.args
    a = ast.unparse(args)
    if drop_self and args.args and args.args[0].arg in ("self", "cls"):
        a = a.split(",", 1)[1].strip() if "," in a else ""
    deco = [ast.unparse(d) for d in fn.decorator_list]
    if "property" in deco:
        return fn.name + "  (property)"
    return "%s(%s)" % (fn.name, a)


def _const(node):
    """Public UPPERCASE class constants with a simple literal value."""
    out = []
    for n in node.body:
        if isinstance(n, ast.Assign) and len(n.targets) == 1 and isinstance(n.targets[0], ast.Name):
            name = n.targets[0].id
            if name.isupper() and not name.startswith("_"):
                try:
                    v = ast.literal_eval(n.value)
                except ValueError:
                    continue
                if isinstance(v, (int, float, str)):
                    out.append("%s = %r" % (name, v))
    return out


def _fn_block(fn, level="####"):
    d = ast.get_docstring(fn)
    if not d:                                      # self-explaining getter: signature only
        return "%s `%s`\n" % (level, _sig(fn))
    return "%s `%s`\n\n%s\n" % (level, _sig(fn), d)


def _class_block(cls, skip=(), only=None, level="###"):
    lines = ["%s class `%s`\n" % (level, cls.name)]
    d = ast.get_docstring(cls)
    if d:
        lines.append(d + "\n")
    consts = _const(cls)
    if consts:
        lines.append("Constants: " + ", ".join("`%s`" % c for c in consts) + "\n")
    methods = {m.name: m for m in cls.body if isinstance(m, ast.FunctionDef)}
    names = only if only is not None else [
        m.name for m in cls.body if isinstance(m, ast.FunctionDef)
        and not m.name.startswith("_") and m.name not in skip]
    for name in names:
        if name not in methods:
            raise SystemExit("build_agent_guide: %s.%s not found (API renamed? update the "
                             "list in build_agent_guide.py)" % (cls.name, name))
        lines.append(_fn_block(methods[name], level + "#"))
    return "\n".join(lines)


def _need(src, name):
    if name not in src.top:
        raise SystemExit("build_agent_guide: %s not found in %s (renamed? update "
                         "build_agent_guide.py)" % (name, src.name))
    return src.top[name]


# --- modules.md -----------------------------------------------------------------------------
def build_modules(brain, stamp):
    nk = Source(os.path.join(brain, "noknok.py"))
    usb = Source(os.path.join(brain, "noknok_usb.py"))
    feeds = Source(os.path.join(brain, "noknok_feeds.py"))
    tp = Source(os.path.join(brain, "noknok_thirdparty.py"))
    srcs = {"noknok.py": nk, "noknok_usb.py": usb}

    out = [
        "<!--\nSPDX-FileCopyrightText: 2026 noknok (Christopher Houben)\n"
        "SPDX-License-Identifier: CC-BY-SA-4.0\n-->\n",
        "# noknok module API reference (generated)\n",
        "GENERATED by `software/tools/build_agent_guide.py` from the docstrings in the brain "
        "library (brain-Pico `software/`). Do not edit by hand: fix the docstring and rebuild.\n",
        stamp + "\n",
        "A product never creates module objects itself. `Conductor.enumerate()` (I2C only) or "
        "`enumerate_all()` (I2C + USB) fills one list per module type on the Conductor; an "
        "empty list means none was found. Every `read()` can return `None` on a bus hiccup: "
        "guard it.\n",
        "| Module | List on the Conductor | Manifest `type` |",
        "|---|---|---|",
    ]
    for title, _f, attr, mtype, _c, _s in MODULES:
        out.append("| %s | `%s` | %s |" % (title, attr, "`%s`" % mtype if mtype else
                                         "none (not a module in the manifest)"))
    out.append("")
    out.append("`c.picohub` is one object or `None`, not a list.\n")

    out.append("## Conductor (`from noknok import Conductor`)\n")
    out.append(_class_block(_need(nk, "Conductor"), only=CONDUCTOR_API))
    out.append("## Settings (`c.settings`)\n")
    out.append("The values the customer changes in the app (manifest `config_schema`). "
               "See authoring-products.md, \"Settings\".\n")
    out.append(_class_block(_need(nk, "Settings"), only=SETTINGS_API))

    for title, fname, attr, mtype, classes, skip in MODULES:
        out.append("## %s - `%s`\n" % (title, attr))
        for cname in classes:
            out.append(_class_block(_need(srcs[fname], cname), skip=skip))

    out.append("## Public data feeds (`import noknok_feeds`)\n")
    out.append(feeds.doc() + "\n")
    for name in FEEDS_API:
        node = _need(feeds, name)
        out.append(_class_block(node, level="###") if isinstance(node, ast.ClassDef)
                   else _fn_block(node, "###"))

    out.append("## Third-party Qwiic / Stemma QT boards (`import noknok_thirdparty`)\n")
    out.append(tp.doc() + "\n")
    for name in THIRDPARTY_API:
        node = _need(tp, name)
        out.append(_class_block(node, skip=_TP_HOOKS, level="###")
                   if isinstance(node, ast.ClassDef) else _fn_block(node, "###"))
    for fname in sorted(os.listdir(brain)):
        if fname.startswith("noknok_tp_") and fname.endswith(".py") and fname not in (
                "noknok_tp_info.py", "noknok_tp_rpc.py"):
            drv = Source(os.path.join(brain, fname))
            for node in drv.tree.body:
                if isinstance(node, ast.ClassDef) and not node.name.startswith("_"):
                    out.append("### `%s` (%s)\n" % (node.name, fname))
                    out.append(_class_block(node, skip=_TP_HOOKS, level="####"))
    return "\n".join(out).rstrip() + "\n"


# --- llms-full.txt --------------------------------------------------------------------------
def _section(title, url, body, fence=None):
    head = "\n\n" + "=" * 78 + "\nFILE: %s\nSOURCE: %s\n" % (title, url) + "=" * 78 + "\n\n"
    if fence:
        body = "```%s\n%s\n```" % (fence, body.rstrip())
    return head + body.rstrip() + "\n"


def build_full(poc, modules_md, stamp):
    eco = RAW + "Ecosystem/main/software/"
    parts = [_read(os.path.join(GUIDE, "llms.txt")).rstrip() + "\n\n" + stamp + "\n"]
    for name, url in [
        ("agent-guide/recipes.md", eco + "agent-guide/recipes.md"),
        ("authoring-products.md", eco + "authoring-products.md"),
        ("product-manifest.md", eco + "product-manifest.md"),
    ]:
        parts.append(_section(name, url, _read(os.path.join(SOFTWARE, name))))
    parts.append(_section("agent-guide/modules.md", eco + "agent-guide/modules.md", modules_md))
    for name, fence in [("product-manifest.schema.json", "json"), ("roles.md", None),
                        ("thirdparty-boards.json", "json")]:
        parts.append(_section(name, eco + name, _read(os.path.join(SOFTWARE, name)), fence))
    for pid, script, why in EXAMPLES:
        m = os.path.join(poc, "manifests", pid + ".json")
        # DEV-364 (ADR-015): scripts/<script>.py is a one-line stub of the precompiled product;
        # the source a maker writes (and submits) is scripts/src/<script>.py.
        rel = "scripts/src/%s.py" % script
        if not os.path.exists(os.path.join(poc, *rel.split("/"))):
            rel = "scripts/%s.py" % script
        s = os.path.join(poc, *rel.split("/"))
        parts.append(_section("example %s: manifest (%s)" % (pid, why),
                              RAW + "poc/main/manifests/%s.json" % pid, _read(m), "json"))
        parts.append(_section("example %s: product source (%s)" % (pid, rel),
                              RAW + "poc/main/" + rel, _read(s), "python"))
    return "".join(parts)


def build_stamp(brain, poc):
    def ver(f):
        return Source(os.path.join(brain, f)).version() or "?"
    reg = json.loads(_read(os.path.join(SOFTWARE, "modules.json")))
    tpr = json.loads(_read(os.path.join(SOFTWARE, "thirdparty-boards.json")))
    cat = json.loads(_read(os.path.join(poc, "manifests", "catalog.json")))
    return ("Built from: noknok.py %s, noknok_usb.py %s, noknok_feeds.py %s, "
            "noknok_thirdparty.py %s, module registry %s, third-party registry %s, "
            "poc catalog %s." % (ver("noknok.py"), ver("noknok_usb.py"), ver("noknok_feeds.py"),
                                 ver("noknok_thirdparty.py"), reg.get("registry_version", "?"),
                                 tpr.get("registry_version", tpr.get("version", "?")),
                                 cat.get("catalog_version", "?")))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--brain", default=os.path.join(ECO, "..", "brain-Pico", "software"))
    ap.add_argument("--poc", default=os.path.join(ECO, "..", "poc"))
    ap.add_argument("--check", action="store_true", help="fail if the files are out of date")
    a = ap.parse_args()
    for d in (a.brain, a.poc):
        if not os.path.isdir(d):
            print("build_agent_guide: %s not found (clone it, or pass --brain / --poc)" % d)
            return 2

    stamp = build_stamp(a.brain, a.poc)
    modules_md = build_modules(a.brain, stamp)
    full = build_full(a.poc, modules_md, stamp)

    stale = []
    for name, text in (("modules.md", modules_md), ("llms-full.txt", full)):
        path = os.path.join(GUIDE, name)
        old = _read(path) if os.path.exists(path) else None
        if old != text:
            stale.append(name)
            if not a.check:
                with open(path, "w", encoding="utf-8", newline="\n") as f:
                    f.write(text)
    size = len(full.encode("utf-8"))
    print("llms-full.txt: %d KB, about %dk tokens" % (size // 1024, size // 4000))
    if a.check:
        if stale:
            print("OUT OF DATE: %s. Run python software/tools/build_agent_guide.py and "
                  "commit the result." % ", ".join(stale))
            return 1
        print("agent guide up to date")
    else:
        print("written: %s" % (", ".join(stale) or "nothing changed"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
