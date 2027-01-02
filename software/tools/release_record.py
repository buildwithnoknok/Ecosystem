#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright 2026 noknok (Christopher Houben)
"""release_record.py - build and check a noknok release record, release.json (DEV-395).

A release record lists every part of one noknok release: the brain image per platform, the module
firmware and the module bootloaders, each with version, size, sha256 and a URL that never changes.
Format and rules: software/release-record.md.

  python software/tools/release_record.py build --release 2.0.0 --circuitpython 11.0.0 \\
         [--brain entry.json ...] [--severity security] [--notes TEXT] [--min-app 1.31.0] --out release.json
      Reads modules.json, takes each module repo's firmware/index.json at the newest commit of its
      main branch, downloads every binary, checks it against the index and writes the record.
      --brain: one file per platform, {"platform": "esp32s3", "version", "size", "sha256", "url"}.

  python software/tools/release_record.py check release.json [...] [--offline] [--complete]
      Checks the format and, without --offline, downloads every part and compares size, sha256 and
      crc32. --complete: every module type of modules.json and both brain platforms must be there.
      Exit code 1 on any error.

      --base OLD.json: a repair. Every module and bootloader comes from that record, main is not read.
      --take NAME or NAME@COMMIT: except this one: from its index at the newest main, or at that commit.

  python software/tools/release_record.py newest software/releases [--check]
      Writes newest.json: the newest record of each major number, for the noknok app.
      --check: writes nothing, exit code 1 if the file there does not name the published records.

  python software/tools/release_record.py withdraw software/releases 2.1.0
      Takes a bad release back: moves its folder to software/releases/withdrawn/ and writes newest.json.

  Options: --registry PATH (default: modules.json next to this folder)

The tool does not sign. The signature is a separate file, release.json.sig, made by a person.
Standard library only.
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.request
import zlib
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
REGISTRY = os.path.join(HERE, "..", "modules.json")
FORMAT = 1
WITHDRAWN = "withdrawn"                     # folder next to the published records (DEV-59)
MAX_NOTES = 400                             # what is new, shown by the app
MAX_RECORD = 8 * 1024                       # the brain refuses a bigger one
PLATFORMS = ("esp32s3", "pico2w")
RAW_MAIN = re.compile(r"^https://raw\.githubusercontent\.com/([\w.-]+)/([\w.-]+)/main/")
FIXED = (re.compile(r"^https://raw\.githubusercontent\.com/[\w.-]+/[\w.-]+/[0-9a-f]{40}/[\w./+-]+$"),
         re.compile(r"^https://github\.com/[\w.-]+/[\w.-]+/releases/download/(?!latest/)[\w.+-]+/[\w.+-]+$"))
DOWNLOAD = "https://github.com/buildwithnoknok/brain-Pico/releases/download/%s/%s"
SEMVER = re.compile(r"^\d{1,4}\.\d{1,4}\.\d{1,4}$")
VERSION = re.compile(r"^\d{1,4}\.\d{1,4}(\.\d{1,4})?$")     # the brain code counts 0.88, 0.89, ...


class RecordError(Exception):
    pass


# -- network (replaced by the self-test) ---------------------------------------------------

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "noknok-release-record"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def head_commit(owner, repo):
    out = subprocess.run(["git", "ls-remote", "https://github.com/%s/%s" % (owner, repo),
                          "refs/heads/main"], capture_output=True, text=True, timeout=60, check=True)
    sha = out.stdout.split()[0] if out.stdout.split() else ""
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise RecordError("%s/%s: no main branch" % (owner, repo))
    return sha


# -- build ---------------------------------------------------------------------------------

def pin(url, commit):
    """The same file at a fixed commit: a URL under main serves other bytes after the next push."""
    if not RAW_MAIN.match(url):
        raise RecordError("not a raw main URL: %s" % url)
    return url.replace("/main/", "/%s/" % commit, 1)


def part_from_index(name, index_url, commit=None):
    m = RAW_MAIN.match(index_url)
    if not m:
        raise RecordError("%s: index is not a raw main URL" % name)
    commit = commit or head_commit(*m.groups())
    idx = json.loads(fetch(pin(index_url, commit)))
    for k in ("version", "url", "size", "crc32"):
        if idx.get(k) is None:
            raise RecordError("%s: index has no %s" % (name, k))
    m2 = RAW_MAIN.match(idx["url"])
    if not m2 or m2.groups() != m.groups():
        raise RecordError("%s: the binary is not in the repo of its index" % name)
    url = pin(idx["url"], commit)
    data = fetch(url)
    crc = "%08x" % zlib.crc32(data)
    if len(data) != idx["size"] or crc != str(idx["crc32"]).lower():
        raise RecordError("%s: the binary does not match its index (size %d/%s, crc32 %s/%s)"
                          % (name, len(data), idx["size"], crc, idx["crc32"]))
    return {"version": idx["version"], "layout": idx.get("layout"), "size": len(data),
            "crc32": crc, "sha256": hashlib.sha256(data).hexdigest(), "url": url}


def numbers(version):
    return tuple(int(x) for x in str(version).split("."))


def taken(take):
    """["knob", "buzzer@<commit>"] -> {"knob": None, "buzzer": "<commit>"}"""
    out = {}
    for t in take:
        name, at, commit = t.partition("@")
        if name in out or (at and not re.fullmatch(r"[0-9a-f]{40}", commit)):
            raise RecordError("%s: give each part once, as name or name@<full commit>" % t)
        out[name] = commit or None
    return out


def build(release, circuitpython, registry, brains=(), severity=None, notes=None, min_app=None, downloads=(), base=None, take=()):
    jobs = {("modules", t): e["index"] for t, e in registry["modules"].items()}
    for chip, e in registry.get("bootloader", {}).get("stage1", {}).items():
        if isinstance(e, dict) and e.get("index"):
            jobs[("bootloaders", chip)] = e["index"]
    take, old = taken(take), {}
    if take and not base:
        raise RecordError("parts can only be named for a repair, together with the release it starts from")
    if base:                                # DEV-59: unfinished work on main must not get into a repair
        if numbers(base["noknok"])[0] != numbers(release)[0] or numbers(base["noknok"]) >= numbers(release):
            raise RecordError("release %s cannot start from %s" % (release, base["noknok"]))
        wrong = set(take) - {n for _, n in jobs}
        if wrong:
            raise RecordError("no such part: %s" % ", ".join(sorted(wrong)))
        jobs = {j: url for j, url in jobs.items() if j[1] in take}
        old = {(g, n): dict(p) for g in ("modules", "bootloaders") for n, p in base[g].items() if n not in take}
    with ThreadPoolExecutor(8) as ex:
        parts = dict(zip(jobs, ex.map(lambda j: part_from_index(j[1], jobs[j], take.get(j[1])), jobs)))
    parts.update(old)
    rec = {"format": FORMAT, "noknok": release, "circuitpython": circuitpython,
           "brain": {}, "bootloaders": {}, "modules": {}}
    rec.update({k: v for k, v in (("severity", severity), ("notes", notes), ("min_app", min_app)) if v})
    for (group, name), p in sorted(parts.items()):
        if group == "modules":
            p = {"bus": "usb" if name.startswith("usb_") else "i2c", **p}
        rec[group][name] = p
    for b in brains:
        b = dict(b)
        plat = b.pop("platform", None)
        if plat in rec["brain"]:
            raise RecordError("brain image %s given twice" % plat)
        rec["brain"][plat] = {k: b.get(k) for k in ("version", "size", "sha256", "url")}
    if downloads:
        rec["downloads"] = list(downloads)
    return rec


def dumps(rec):
    return json.dumps(rec, indent=1, ensure_ascii=True) + "\n"


# -- check ---------------------------------------------------------------------------------

def problems(rec, size, registry=None, online=True):
    """Every problem of one record as text; [] = good. `registry` given = must be complete."""
    if not isinstance(rec, dict):
        return ["not a JSON object"]
    out = []
    if size > MAX_RECORD:
        out.append("record is %d bytes, the limit is %d" % (size, MAX_RECORD))
    if rec.get("format") != FORMAT:
        out.append("format is not %d" % FORMAT)
    for k in ("noknok", "circuitpython"):
        if not SEMVER.match(str(rec.get(k))):
            out.append("%s is not a version like 2.0.0" % k)
    if rec.get("severity", "normal") not in ("normal", "security"):
        out.append("severity must be normal or security")
    if not isinstance(rec.get("notes", ""), str) or len(rec.get("notes", "")) > MAX_NOTES:
        out.append("notes must be text of at most %d characters" % MAX_NOTES)
    if "min_app" in rec and not SEMVER.match(str(rec["min_app"])):
        out.append("min_app is not a version like 1.31.0")
    extra = set(rec) - {"format", "noknok", "circuitpython", "brain", "bootloaders", "modules",
                        "severity", "notes", "min_app", "downloads"}
    if extra:
        out.append("unknown field(s): %s" % ", ".join(sorted(extra)))
    good = []
    layouts = set()
    for group in ("brain", "bootloaders", "modules"):
        if not isinstance(rec.get(group), dict):
            out.append("no %s list" % group)
            continue
        for name, e in rec[group].items():
            w = "%s %s" % (group, name)
            before = len(out)
            if not isinstance(e, dict):
                out.append(w + ": not an entry")
                continue
            if group == "brain" and name not in PLATFORMS:
                out.append(w + ": unknown platform")
            if not (VERSION if group == "brain" else SEMVER).match(str(e.get("version"))):
                out.append(w + ": bad version")
            if type(e.get("size")) is not int or e["size"] <= 0:
                out.append(w + ": bad size")
            if not re.fullmatch(r"[0-9a-f]{64}", str(e.get("sha256"))):
                out.append(w + ": bad sha256")
            if not any(f.match(str(e.get("url"))) for f in FIXED) or ".." in str(e.get("url")):
                out.append(w + ": the url must name a commit or a release tag, never a branch")
            if group != "brain":
                if not re.fullmatch(r"[0-9a-f]{8}", str(e.get("crc32"))):
                    out.append(w + ": bad crc32")
                lay = e.get("layout")
                if "layout" not in e or not ((type(lay) is int and lay > 0)
                                             or (lay is None and e.get("bus") == "usb")):
                    out.append(w + ": no flash layout")
            if group == "modules" and e.get("bus") not in ("i2c", "usb"):
                out.append(w + ": bus must be i2c or usb")
            if group == "bootloaders":
                if e.get("layout") in layouts:
                    out.append(w + ": two bootloaders for layout %s" % e.get("layout"))
                layouts.add(e.get("layout"))
            if len(out) == before:
                good.append((w, e))
    files = rec.get("downloads", [])        # DEV-433: images customers copy by hand; the brain ignores this list
    if not isinstance(files, list):
        out.append("downloads is not a list")
        files = []
    for i, e in enumerate(files):
        w, before = "downloads %d" % (i + 1), len(out)
        if not isinstance(e, dict) or set(e) != {"platform", "version", "tag", "files", "size", "sha256"}:
            out.append(w + ": needs exactly platform, version, tag, files, size, sha256")
            continue
        if e["platform"] not in PLATFORMS:
            out.append(w + ": unknown platform")
        if not VERSION.match(str(e["version"])):
            out.append(w + ": bad version")
        if type(e["size"]) is not int or e["size"] <= 0:
            out.append(w + ": bad size")
        if not re.fullmatch(r"[0-9a-f]{64}", str(e["sha256"])):
            out.append(w + ": bad sha256")
        names = e["files"] if isinstance(e["files"], list) else []
        if not names or not all(re.fullmatch(r"[A-Za-z0-9][\w.-]*", str(x)) for x in names + [e["tag"]]):
            out.append(w + ": bad tag or file name")
        if len(out) == before:
            good += [("%s %s" % (w, n), dict(e, url=DOWNLOAD % (e["tag"], n))) for n in names]
    if registry is not None:
        have = rec.get("modules") if isinstance(rec.get("modules"), dict) else {}
        out += ["modules %s: missing" % t for t in sorted(set(registry["modules"]) - set(have))]
        have = rec.get("brain") if isinstance(rec.get("brain"), dict) else {}
        out += ["brain %s: missing" % p for p in PLATFORMS if p not in have]
    if online:
        with ThreadPoolExecutor(8) as ex:
            for r in ex.map(lambda g: check_part(*g), good):
                out += r
    return out


def check_part(w, e):
    try:
        data = fetch(e["url"])
    except Exception as ex:
        return ["%s: download failed (%s)" % (w, ex)]
    out = []
    if len(data) != e["size"]:
        out.append("%s: size is %d, the record says %d" % (w, len(data), e["size"]))
    if hashlib.sha256(data).hexdigest() != e["sha256"]:
        out.append("%s: sha256 does not match" % w)
    if "crc32" in e and "%08x" % zlib.crc32(data) != e["crc32"]:
        out.append("%s: crc32 does not match" % w)
    return out


def older_parts(rec, folder):
    """Parts that are older than in a release that was public, withdrawn ones too: a brain never goes back to an
    older version, so these would silently stay as they are."""
    out = []
    for top in (folder, os.path.join(folder, WITHDRAWN)):
        for n in sorted(os.listdir(top)) if os.path.isdir(top) else ():
            path = os.path.join(top, n, "release.json")
            if not SEMVER.match(n) or not os.path.isfile(path) or numbers(n)[0] != numbers(rec["noknok"])[0]:
                continue
            with open(path, encoding="utf-8") as f:
                was = json.load(f)
            for g in ("brain", "bootloaders", "modules"):
                out += ["%s %s is older than %s in release %s: it needs a higher version" % (p, e["version"], was[g][p]["version"], n)
                        for p, e in sorted(rec[g].items()) if p in was[g] and numbers(e["version"]) < numbers(was[g][p]["version"])]
    return out


def withdraw(folder, number):
    """The signed record moves aside: brains and apps do not find it any more, the number stays used and the daily
    image check still knows its files."""
    there, aside = os.path.join(folder, number), os.path.join(folder, WITHDRAWN, number)
    if not SEMVER.match(number) or not os.path.isfile(os.path.join(there, "release.json")):
        raise RecordError("release %s is not published" % number)
    if os.path.exists(aside):
        raise RecordError("release %s was withdrawn before" % number)
    os.makedirs(os.path.dirname(aside), exist_ok=True)
    shutil.move(there, aside)
    write_newest(folder)


def write_newest(folder):
    with open(os.path.join(folder, "newest.json"), "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(newest(folder)) + "\n")


def newest(folder):
    """The content of newest.json: the newest published release number of each major."""
    best = {}
    for n in os.listdir(folder):
        if SEMVER.match(n) and os.path.isfile(os.path.join(folder, n, "release.json")):
            v = tuple(int(x) for x in n.split("."))
            best[v[0]] = max(best.get(v[0], v), v)
    return {"format": FORMAT, "newest": ["%d.%d.%d" % best[m] for m in sorted(best, reverse=True)]}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("build")
    b.add_argument("--release", required=True)
    b.add_argument("--circuitpython", required=True)
    b.add_argument("--brain", action="append", default=[])
    b.add_argument("--severity", choices=("normal", "security"))
    b.add_argument("--notes")
    b.add_argument("--min-app")
    b.add_argument("--downloads", action="append", default=[], help="downloads.json of brain-Pico tools/image/check_images.py list")
    b.add_argument("--base", help="release.json of the release a repair starts from")
    b.add_argument("--take", action="append", default=[], help="with --base: a part to take anew, NAME or NAME@COMMIT")
    b.add_argument("--out", required=True)
    n = sub.add_parser("newest")
    n.add_argument("folder")
    n.add_argument("--check", action="store_true")
    w = sub.add_parser("withdraw")
    w.add_argument("folder")
    w.add_argument("number")
    c = sub.add_parser("check")
    c.add_argument("files", nargs="+")
    c.add_argument("--offline", action="store_true")
    c.add_argument("--complete", action="store_true")
    for p in (b, c):
        p.add_argument("--registry", default=REGISTRY)
    a = ap.parse_args(argv)
    if a.cmd == "newest" and a.check:
        try:
            with open(os.path.join(a.folder, "newest.json"), encoding="utf-8") as f:
                there = json.load(f)
        except (OSError, ValueError) as ex:
            there = "not readable: %s" % ex
        good = there == newest(a.folder)
        print("newest.json: %s" % ("OK" if good else "FAIL\n  is %s\n  should be %s" % (there, newest(a.folder))))
        twice = [x for x in os.listdir(a.folder) if os.path.exists(os.path.join(a.folder, WITHDRAWN, x))]
        if twice:
            print("FAIL: withdrawn numbers are never used again: %s" % ", ".join(sorted(twice)))
        return 0 if good and not twice else 1
    if a.cmd == "newest":
        write_newest(a.folder)
        print(newest(a.folder))
        return 0
    if a.cmd == "withdraw":
        try:
            withdraw(a.folder, a.number)
        except (RecordError, OSError) as ex:
            print("NOT WITHDRAWN: %s" % ex)
            return 1
        print("%s withdrawn. newest.json: %s. Commit and push both changes together." % (a.number, newest(a.folder)["newest"]))
        return 0
    with open(a.registry, encoding="utf-8") as f:
        registry = json.load(f)
    if a.cmd == "build":
        try:
            brains = [json.load(open(p, encoding="utf-8")) for p in a.brain]
            downloads = [e for p in a.downloads for e in json.load(open(p, encoding="utf-8"))]
            base = json.load(open(a.base, encoding="utf-8")) if a.base else None
            rec = build(a.release, a.circuitpython, registry, brains, a.severity, a.notes, a.min_app, downloads, base, a.take)
        except (RecordError, OSError, ValueError, subprocess.SubprocessError) as ex:
            print("NOT BUILT: %s" % ex)
            return 1
        text = dumps(rec)
        bad = problems(rec, len(text), online=False)
        if bad:
            print("NOT BUILT:\n  " + "\n  ".join(bad))
            return 1
        with open(a.out, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
        print("%s: noknok %s, %d bytes" % (a.out, a.release, len(text)))
        for g in ("brain", "bootloaders", "modules"):
            for n, e in rec[g].items():
                print("  %-11s %-13s %s" % (g, n, e["version"]))
        for e in rec.get("downloads", []):
            print("  %-11s %-13s %s" % ("downloads", e["platform"], " ".join(e["files"])))
        for p in PLATFORMS:
            if p not in rec["brain"]:
                print("  note: no brain image for %s" % p)
        return 0
    fails = 0
    for p in a.files:
        with open(p, "rb") as f:
            data = f.read()
        try:
            rec = json.loads(data)
        except ValueError as ex:
            bad = ["not JSON: %s" % ex]
        else:
            bad = problems(rec, len(data), registry if a.complete else None, not a.offline)
        print("%s: %s" % (p, "FAIL\n  " + "\n  ".join(bad) if bad else "OK"))
        fails += bool(bad)
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
