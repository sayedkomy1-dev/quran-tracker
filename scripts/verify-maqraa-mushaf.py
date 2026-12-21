#!/usr/bin/env python3
"""Offline candidate-source gate; never rewrites Qur'an text or activates a reader.

Usage: python scripts/verify-maqraa-mushaf.py SOURCE.json SVG_ARCHIVE.zip
"""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
LOCK = ROOT / "assets/maqraa/mushaf-source-manifest.json"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read_json(path):
    return json.loads(path.read_bytes())


def key(row):
    return (row["sura_no"], row["aya_no"])


def clean(text):
    # Comparison only. Never use this result for rendering or modify the source.
    return "".join(text.split("۝", 1)[0].split())


def verify(text_path, archive_path):
    lock = read_json(LOCK)
    raw = text_path.read_bytes()
    require(sha(raw) == lock["text"]["sha256"], "JSON checksum mismatch")
    rows = json.loads(raw)
    refs = {key(row): row for row in rows}
    require(len(rows) == len(refs) == 6236, "Expected 6236 distinct ayahs")
    current = read_json(ROOT / "data/quran.json")
    current_refs = {(a[1], a[2]): a[0] for a in current["ayahs"]}
    require(set(refs) == set(current_refs), "Project ayah identifiers differ")
    page_map = {i: int(p) for p, ids in current["pages"]["604"].items() for i in ids}
    require(set(page_map.values()) == set(range(1, 605)), "Project page count differs")
    meta = read_json(ROOT / "assets/kfgqpc/mushaf-meta.json")
    quarters = {(q["surahId"], q["ayah"]): q for q in meta["quarters"]}
    require(len(quarters) == 240 and {q["hizb"] for q in quarters.values()} == set(range(1, 61)), "Project quarter/hizb index differs")
    require({r["jozz"] for r in rows} == set(range(1, 31)), "JSON juz index differs")
    for k, row in refs.items():
        require(row["page"] == page_map[current_refs[k]], f"Page mismatch: {k}")
        digits = str(k[1]).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))
        require(row["aya_text_unicode"].endswith("۝" + digits), f"Ayah number mismatch: {k}")
    juz_differences = []
    for k, q in quarters.items():
        require(k in refs and refs[k]["page"] == q["page"], f"Quarter page mismatch: {k}")
        if refs[k]["jozz"] != q["juz"]:
            juz_differences.append(f"{k[0]}:{k[1]}")
    require(sorted(juz_differences) == sorted(lock["review"]["juz_boundary_differences"]), "Juz boundary differences changed")
    print("Juz boundary metadata differences:", ", ".join(juz_differences))

    words = collections.defaultdict(list)
    marks = collections.Counter()
    stars = set()
    surah_headings = 0
    sajda_marks = 0
    with zipfile.ZipFile(archive_path) as archive:
        paths = {int(Path(n).stem): n for n in archive.namelist() if "/SVG V1.01/" in n and re.fullmatch(r"\d{3}\.svg", Path(n).name)}
        require(set(paths) == set(range(1, 605)), "Expected all 604 SVG V1.01 pages")
        require(set(lock["svg"]["pages"]) == {str(p) for p in paths}, "Incomplete SVG manifest")
        for p, name in sorted(paths.items()):
            data = archive.read(name)
            expected = lock["svg"]["pages"][str(p)]
            require(len(data) == expected["bytes"] and sha(data) == expected["sha256"], f"SVG checksum mismatch: {p}")
            root = ET.fromstring(data)
            require(root.get("data-md-version") == "1.01" and root.get("id") == f"Mushaf_Page_{p:03}", f"SVG identity mismatch: {p}")
            for g in root.iter("{http://www.w3.org/2000/svg}g"):
                kind = g.get("data-type")
                if kind == "surah-name":
                    surah_headings += 1
                if kind == "sajda-mehrab":
                    sajda_marks += 1
                if not (g.get("data-surah") and g.get("data-aya")):
                    continue
                k = (int(g.get("data-surah")), int(g.get("data-aya")))
                if kind == "aya-mark":
                    marks[k] += 1
                    require(k in refs and refs[k]["page"] == p, f"SVG verse marker page mismatch: {k}")
                elif kind == "juz-star":
                    require(k in quarters and quarters[k]["page"] == p, f"SVG quarter marker mismatch: {k}")
                    stars.add(k)
                elif kind == "text" and g.get("data-hafs") and g.get("data-word-index-in-ayah"):
                    require(k in refs, f"Unknown SVG word reference: {k}")
                    words[k].append((int(g.get("data-word-index-in-ayah")), g.get("data-hafs")))
    require(set(words) == set(refs) and marks == collections.Counter({k: 1 for k in refs}), "Missing/duplicate SVG verse identifiers")
    require(surah_headings == 114 and sajda_marks == 15, "SVG surah heading or sajda count differs")
    # V1.01 uses the legacy Unicode code points for open tanwin. This equivalence
    # is used only for the report; remaining mismatches require human review.
    tanwin = str.maketrans("ٖٗٞ", "ࣰࣱࣲ")
    residual = []
    for k, row in refs.items():
        actual = clean(" ".join(text for _, text in sorted(words[k])))
        expected = clean(row["aya_text_unicode"]).replace("۞", "").replace("۩", "")
        if actual.translate(tanwin) != expected:
            residual.append(f"{k[0]}:{k[1]}")
    print(f"Verified checksums, 6236 ayah IDs/numbers, 604 pages, 114 headings, 30 juz, 60 hizb, 240 metadata quarters")
    print(f"SVG explicit quarter stars: {len(stars)}/240")
    print("Residual SVG/JSON text representation differences:", ", ".join(residual) or "none")
    require(sorted(residual) == sorted(lock["review"]["residual_ayahs"]), "Residual differences changed; review the source")
    require(len(stars) == lock["review"]["svg_explicit_quarter_stars"], "SVG quarter-star count changed")
    print("Candidate verified against its lock; NOT approved for activation.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("text", type=Path)
    parser.add_argument("archive", type=Path)
    args = parser.parse_args()
    try:
        verify(args.text, args.archive)
    except (ValueError, OSError, KeyError, ET.ParseError, zipfile.BadZipFile) as exc:
        sys.exit(f"FAIL: {exc}")
