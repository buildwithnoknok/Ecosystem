#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Self-test of release_record.py without a network (DEV-395).  python software/tools/test_release_record.py"""
import copy
import hashlib
import json
import os
import sys
import tempfile
import zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import release_record as rr   # noqa: E402

COMMIT = "a" * 40
RAW = "https://raw.githubusercontent.com/buildwithnoknok/%s/%s/firmware/%s"
fails = 0
files = {}


def check(name, ok, extra=""):
    global fails
    print("  %-70s %s %s" % (name, "PASS" if ok else "FAIL", "" if ok else extra))
    fails += not ok


def publish(repo, data, **kw):
    idx = {"version": "1.2.3", "url": RAW % (repo, "main", "app.bin"), "layout": 2,
           "size": len(data), "crc32": "%08x" % zlib.crc32(data)}
    idx.update(kw)
    files[RAW % (repo, COMMIT, "index.json")] = json.dumps(idx).encode()
    files[RAW % (repo, COMMIT, "app.bin")] = data
    return {"index": RAW % (repo, "main", "index.json")}


def fake_fetch(url):
    return files[url]                       # KeyError = a URL that is not pinned


rr.fetch = fake_fetch
rr.head_commit = lambda owner, repo: COMMIT
REG = {"modules": {"knob": publish("knob", b"knob firmware"),
                   "usb_leds": publish("leds", b"leds firmware", layout=None)},
       "bootloader": {"stage1": {"CH32V003": publish("boot", b"boot"), "_withdrawn": "text"}}}
IMG = {p: ("image " + p).encode() for p in rr.PLATFORMS}
BRAINS = []
for p, d in IMG.items():
    u = "https://github.com/buildwithnoknok/brain-Pico/releases/download/brain-0.90/%s.bin" % p
    files[u] = d
    BRAINS.append({"platform": p, "version": "0.90", "size": len(d),
                   "sha256": hashlib.sha256(d).hexdigest(), "url": u})

rec = rr.build("2.0.0", "11.0.0", REG, BRAINS)


def bad(change, registry=REG, online=True, size=1000):
    r = copy.deepcopy(rec)
    change(r)
    return rr.problems(r, size, registry, online)


check("a record built from the published parts is good", bad(lambda r: None) == [], bad(lambda r: None))
check("every URL is pinned to a commit", all("/main/" not in e["url"] for g in ("modules", "bootloaders") for e in rec[g].values()))
check("bus and layout are filled in", rec["modules"]["knob"]["bus"] == "i2c" and rec["modules"]["knob"]["layout"] == 2
      and rec["modules"]["usb_leds"]["bus"] == "usb")
check("a comment in the registry is not a bootloader", list(rec["bootloaders"]) == ["CH32V003"])


def one(name, change, word, **kw):
    b = bad(change, **kw)
    check(name, len(b) == 1 and word in b[0], b)


one("wrong size fails", lambda r: r["modules"]["knob"].update(size=5), "size is")
one("wrong sha256 fails", lambda r: r["modules"]["knob"].update(sha256="0" * 64), "sha256 does not match")
one("wrong crc32 fails", lambda r: r["modules"]["knob"].update(crc32="0" * 8), "crc32 does not match")
one("wrong brain image hash fails", lambda r: r["brain"]["pico2w"].update(sha256="0" * 64), "sha256 does not match")
one("a branch URL fails", lambda r: r["modules"]["knob"].update(url=RAW % ("knob", "main", "app.bin")), "never a branch")
one("a 'latest' release URL fails", lambda r: r["brain"]["pico2w"].update(
    url="https://github.com/buildwithnoknok/brain-Pico/releases/latest/download/x.bin"), "never a branch")
one("an I2C module without a layout fails", lambda r: r["modules"]["knob"].update(layout=None), "no flash layout")
one("a missing module type fails", lambda r: r["modules"].pop("knob"), "knob: missing")
one("a missing brain image fails", lambda r: r["brain"].pop("esp32s3"), "esp32s3: missing")
one("a record over 8 KB fails", lambda r: None, "limit", size=8193)
one("an unknown field fails", lambda r: r.update(note="x"), "unknown field")
one("a file that is gone fails", lambda r: r["modules"]["knob"].update(url=RAW % ("knob", "b" * 40, "app.bin")), "download failed")
check("severity, notes and min_app are allowed", bad(lambda r: r.update(
    severity="security", notes="Closes a gap.", min_app="1.31.0")) == [])
check("build writes them, and leaves them out when not given", "severity" not in rec and rr.build(
    "2.0.0", "11.0.0", REG, severity="security")["severity"] == "security")
HAND = {"platform": "pico2w", "version": "0.99", "tag": "brain-0.99", "files": ["noknok-brain-recovery.uf2"], "size": 5,
        "sha256": hashlib.sha256(b"image").hexdigest()}
files[rr.DOWNLOAD % ("brain-0.99", "noknok-brain-recovery.uf2")] = b"image"
check("DEV-433: images customers copy by hand are allowed", bad(lambda r: r.update(downloads=[dict(HAND)])) == [],
      bad(lambda r: r.update(downloads=[dict(HAND)])))
check("build writes them", rr.build("2.0.0", "11.0.0", REG, downloads=[HAND])["downloads"] == [HAND])
one("a replaced image fails", lambda r: r.update(downloads=[dict(HAND, sha256="0" * 64)]), "sha256 does not match")
one("an image that is gone fails", lambda r: r.update(downloads=[dict(HAND, files=["x.uf2"])]), "download failed")
one("a path as a file name fails", lambda r: r.update(downloads=[dict(HAND, files=["../x.uf2"])]), "bad tag or file name")
one("an image entry with a field too many fails", lambda r: r.update(downloads=[dict(HAND, url="x")]), "needs exactly")
one("an unknown severity fails", lambda r: r.update(severity="urgent"), "severity")
one("too long notes fail", lambda r: r.update(notes="x" * 401), "notes")
one("a bad min_app fails", lambda r: r.update(min_app="1.31"), "min_app")
with tempfile.TemporaryDirectory() as d:
    for n in ("2.9.0", "2.10.0", "3.0.0", "4.0.0", "notes"):
        os.mkdir(os.path.join(d, n))
        if n != "4.0.0":                    # a folder without a record does not count
            open(os.path.join(d, n, "release.json"), "w").close()
    check("newest.json: the newest of each major", rr.newest(d) == {"format": 1, "newest": ["3.0.0", "2.10.0"]}, rr.newest(d))
    check("newest --check: no file = fails", rr.main(["newest", d, "--check"]) == 1)
    rr.main(["newest", d])
    check("newest --check: the written file is good", rr.main(["newest", d, "--check"]) == 0)
    os.remove(os.path.join(d, "3.0.0", "release.json"))
    check("newest --check: it names a record that is not there = fails", rr.main(["newest", d, "--check"]) == 1)
for name, kw in (("a binary that does not match its index is not built", {"size": 1}),
                 ("an index without crc32 is not built", {"crc32": None})):
    reg = {"modules": {"knob": publish("knob2", b"knob firmware", **kw)}}
    try:
        rr.build("2.0.0", "11.0.0", reg)
        check(name, False)
    except rr.RecordError:
        check(name, True)
print("%s (%d failures)" % ("FAIL" if fails else "ALL PASS", fails))
sys.exit(1 if fails else 0)
