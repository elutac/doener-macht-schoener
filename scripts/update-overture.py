"""Refresh src/data/overture-doener.json: döner places in Germany from Overture Maps.

    pip install pyarrow && python scripts/update-overture.py 2026-12-16.0

Releases: https://docs.overturemaps.org/release/latest/ (monthly). Licences: src/data/README.md
"""
import json
import os
import re
import sys

import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs

RELEASE = sys.argv[1]
NAME = r"(?i)d(ö|o|oe)ner|keba[bp]|d(ü|u|ue)r(ü|u|ue)m|lahmacun"
MIN_CONFIDENCE = 0.5
STREET = re.compile(r"^(?P<street>\D+?)\s*(?P<nr>\d+\s?[a-zA-Z]?(?:\s?[-/]\s?\d+\s?[a-zA-Z]?)?)$")

s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=os.environ.get("HTTPS_PROXY"))
places = ds.dataset(f"overturemaps-us-west-2/release/{RELEASE}/theme=places/type=place/", filesystem=s3, format="parquet")
box = lambda c: pc.field("bbox", c)
rows = places.to_table(
    columns=["id", "names", "confidence", "operating_status", "phones", "websites", "addresses", "bbox"],
    filter=(box("xmin") > 5.8) & (box("xmin") < 15.1) & (box("ymin") > 47.2) & (box("ymin") < 55.1)
    & pc.match_substring_regex(pc.field("names", "primary"), NAME),
).to_pylist()


def address(a):
    """Street and house number, or nothing: half an address is no help."""
    text = re.sub(r"\s+", " ", (a.get("freeform") or "").split(",")[0]).strip()
    turned = re.match(r"^(\d+\s?[a-zA-Z]?) (\D+)$", text)  # "5 Hardenbergstraße"
    m = STREET.match(f"{turned[2]} {turned[1]}" if turned else text)
    if not m:
        return None, None
    street = re.sub(r"(?<=[a-zäöü])str\.?$", "straße", re.sub(r"\bStr\.?(?=\s|$)", "Straße", m["street"].strip()))
    return street, re.sub(r"\s+", "", m["nr"])


out = []
for r in rows:
    a = (r["addresses"] or [{}])[0] or {}
    if a.get("country") != "DE" or r["operating_status"] in ("permanently_closed", "temporarily_closed"):
        continue
    if (r["confidence"] or 0) < MIN_CONFIDENCE:
        continue
    name = re.split(r"\s*[|•]", r["names"]["primary"])[0].strip()[:120]
    if not name:
        continue
    street, number = address(a)
    phone = (r["phones"] or [None])[0]
    website = (r["websites"] or [None])[0]
    place = {
        "id": r["id"], "name": name, "lat": round(r["bbox"]["ymin"], 5), "lng": round(r["bbox"]["xmin"], 5),
        "street": street, "houseNumber": number, "postcode": a.get("postcode"), "city": a.get("locality"),
        "phone": phone if phone and re.fullmatch(r"\+49\d{7,12}", phone) else None,
        "website": website if website and len(website) <= 200 and re.match(r"https?://", website) else None,
    }
    out.append({k: v for k, v in place.items() if v})

out.sort(key=lambda p: p["id"])
with open("src/data/overture-doener.json", "w", encoding="utf-8") as f:
    f.write("[\n" + ",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in out) + "\n]\n")
print(len(out), "places")
