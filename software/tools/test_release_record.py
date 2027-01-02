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


print("repair (DEV-59)")
KNOB = rec["modules"]["knob"]
NEW = "c" * 40
files[RAW % ("knob", NEW, "index.json")] = json.dumps({"version": "1.2.4", "url": RAW % ("knob", "main", "app.bin"), "layout": 2,
                                                       "size": 5, "crc32": "%08x" % zlib.crc32(b"fixed")}).encode()
files[RAW % ("knob", NEW, "app.bin")] = b"fixed"
MAIN = "d" * 40                                             # main has moved on: unfinished work
for repo in ("knob", "leds"):
    files[RAW % (repo, MAIN, "index.json")] = json.dumps({"version": "9.9.9", "url": RAW % (repo, "main", "app.bin"), "layout": 2,
                                                          "size": 10, "crc32": "%08x" % zlib.crc32(b"unfinished")}).encode()
    files[RAW % (repo, MAIN, "app.bin")] = b"unfinished"
rr.head_commit = lambda owner, repo: MAIN
fix = rr.build("2.0.1", "11.0.0", REG, BRAINS, base=rec)
check("nothing named: every module and bootloader as in the old record",
      (fix["modules"], fix["bootloaders"]) == (rec["modules"], rec["bootloaders"]) and fix["noknok"] == "2.0.1", fix)
fix = rr.build("2.0.1", "11.0.0", REG, BRAINS, base=rec, take=["knob@" + NEW])
check("one module from a commit of its repair branch, the other untouched",
      fix["modules"]["knob"]["version"] == "1.2.4" and "/%s/" % NEW in fix["modules"]["knob"]["url"]
      and fix["modules"]["usb_leds"] == rec["modules"]["usb_leds"], fix["modules"])
check("  the record is good", rr.problems(fix, 1000, REG) == [], rr.problems(fix, 1000, REG))
fix = rr.build("2.0.1", "11.0.0", REG, BRAINS, base=rec, take=["knob"])
check("a module without a commit comes from the newest main", fix["modules"]["knob"]["version"] == "9.9.9")
check("the old record is not changed", rec["modules"]["knob"] == KNOB and KNOB["version"] == "1.2.3")
for name, kw in (("an unknown part", {"base": rec, "take": ["nob"]}), ("a short commit", {"base": rec, "take": ["knob@abc"]}),
                 ("the same part twice", {"base": rec, "take": ["knob", "knob@" + NEW]}), ("a part without --base", {"take": ["knob"]}),
                 ("another major", {"base": dict(rec, noknok="1.9.0")}), ("a number that is not higher", {"base": dict(rec, noknok="2.0.1")})):
    try:
        rr.build("2.0.1", "11.0.0", REG, **kw)
        check("refused: " + name, False)
    except rr.RecordError:
        check("refused: " + name, True)

print("withdraw (DEV-59)")
with tempfile.TemporaryDirectory() as d:
    def put(n, r):
        os.makedirs(os.path.join(d, n))
        with open(os.path.join(d, n, "release.json"), "w") as f:
            json.dump(r, f)
    put("2.0.0", rec)
    put("2.1.0", dict(rec, noknok="2.1.0", modules=dict(rec["modules"], knob=dict(KNOB, version="1.3.0"))))
    rr.main(["newest", d])
    check("withdrawn: newest.json goes back", rr.main(["withdraw", d, "2.1.0"]) == 0
          and json.load(open(os.path.join(d, "newest.json"))) == {"format": 1, "newest": ["2.0.0"]})
    check("  not at its address any more, kept aside", not os.path.exists(os.path.join(d, "2.1.0"))
          and os.path.isfile(os.path.join(d, "withdrawn", "2.1.0", "release.json")))
    check("  the folder is good", rr.main(["newest", d, "--check"]) == 0)
    check("  twice, or a number that is not there: refused", rr.main(["withdraw", d, "2.1.0"]) == 1 and rr.main(["withdraw", d, "2.5.0"]) == 1)
    b = rr.older_parts(dict(rec, noknok="2.1.1"), d)
    check("the old content under a new number: the older module is named", len(b) == 1 and "knob 1.2.3 is older than 1.3.0 in release 2.1.0" in b[0], b)
    up = dict(rec, noknok="2.1.1", modules=dict(rec["modules"], knob=dict(KNOB, version="1.3.1")))
    check("  with a higher version it is fine", rr.older_parts(up, d) == [], rr.older_parts(up, d))
    put("2.1.0", rec)
    rr.main(["newest", d])
    check("a withdrawn number used again fails", rr.main(["newest", d, "--check"]) == 1)
print("%s (%d failures)" % ("FAIL" if fails else "ALL PASS", fails))
sys.exit(1 if fails else 0)
