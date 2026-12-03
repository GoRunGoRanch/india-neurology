"""Build src/lib/world/centres/<country>.json for the World Stroke Map from official-list research.

Inputs:
  --us-matched matched.json   (scripts/match_us_certified.py output)
  --us-pins pins.json         (key "cms:<id>" or "src:<ST>:<name>" -> {lat,lng,source}; US Census geocoder)
  --intl a.json b.json ...    (research files in the shared schema; non-US records)
  --intl-pins pins.json       (optional: "<CC>:<name>" -> {lat,lng,source})
Each centre keeps every certification/designation that lists it, with its source and verbatim excerpt.
Readiness marks are derived conservatively in the app (src/lib/world/centres.ts), never here.
"""
import argparse, json, re, os
from collections import OrderedDict

ap = argparse.ArgumentParser()
ap.add_argument("--us-matched"); ap.add_argument("--us-pins"); ap.add_argument("--intl", nargs="*", default=[])
ap.add_argument("--intl-pins"); ap.add_argument("--out", default="src/lib/world/centres")
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)

def slug(s): return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:60]
KEEP_UPPER = {"VA", "UPMC", "MUSC", "UVA", "ECU", "ARH", "CHI", "SSM", "HCA", "UNC", "UCSF", "UCLA", "UC", "UT", "OSF", "AMITA", "NYU", "LSU", "UAB", "UK", "UH", "OU", "KU", "MU", "II", "III", "IV", "PSC", "CSC", "LLC", "CHRISTUS", "ALLINA"}
def title(s):
    if not s or not s.isupper(): return s
    out = [w if re.sub(r"[^A-Z]", "", w) in KEEP_UPPER else re.sub(r"[A-Za-z][A-Za-z']*", lambda m: m.group(0).capitalize(), w.lower()) for w in s.split()]
    s = " ".join(out)
    s = re.sub(r"\b(\d+)(St|Nd|Rd|Th)\b", lambda m: m.group(1) + m.group(2).lower(), s)
    return re.sub(r"(?<=\S) (Of|And|The|At)\b", lambda m: " " + m.group(1).lower(), s)

def cert(r, sources):
    sid = r["sourceIds"][0]
    s = sources.get(sid, {})
    return {"level": r["level"], "levelRaw": r["levelRaw"], "source": s.get("name", sid), "sourceKind": s.get("kind"),
            "validUntil": r.get("validUntil"), "stale": bool(r.get("stale")), "evidence": r["evidence"]}

by_country = {}
def add(country, key, base, c):
    m = by_country.setdefault(country, OrderedDict())
    if key in m:
        if not any(x["evidence"]["url"] == c["evidence"]["url"] and x["level"] == c["level"] for x in m[key]["certs"]):
            m[key]["certs"].append(c)
    else:
        base["certs"] = [c]; m[key] = base

if a.us_matched:
    d = json.load(open(a.us_matched)); pins = json.load(open(a.us_pins)) if a.us_pins else {}
    for r in d["records"]:
        if not r.get("region"):
            print("skipped (no state, can't be placed):", r["name"]); continue
        c = cert(r, d["sources"])
        if r["cms"]:
            k = "cms:" + r["cms"]["id"]; cm = r["cms"]
            base = {"id": "us-" + cm["id"].lower(), "name": r["name"] if not r["name"].isupper() else title(r["name"]), "country": "US",
                    "region": cm["state"], "city": title(cm["city"]), "address": f'{title(cm["address"])}, {title(cm["city"])}, {cm["state"]} {cm["zip"]}',
                    "phone": cm["phone"], "emergencyDepartment": cm["emergency"], "cmsId": cm["id"], "pin": pins.get(k)}
        else:
            pin_key = "src:" + r["region"] + ":" + r["name"].lower()
            k = "us-" + slug(r["region"] + "-" + r["name"])  # names differing only in punctuation are one hospital
            addr = ", ".join(x for x in [r.get("address"), r.get("city"), (r["region"] + (" " + r["postalCode"] if r.get("postalCode") else ""))] if x) if r.get("address") else None
            base = {"id": "us-" + slug(r["region"] + "-" + r["name"]), "name": title(r["name"]), "country": "US", "region": r["region"],
                    "city": r.get("city"), "address": addr, "phone": r.get("phone"), "emergencyDepartment": None, "cmsId": None,
                    "pin": pins.get(pin_key) if r.get("address") else None}
        add("US", k, base, c)

ipins = json.load(open(a.intl_pins)) if a.intl_pins else {}
for p in a.intl:
    d = json.load(open(p)); srcs = {s["id"]: s for s in d["sources"]}
    for r in d["records"]:
        if r["country"] == "US": continue
        cc = r["country"]; k = cc.lower() + "-" + slug((r.get("region") or "") + "-" + r["name"])
        base = {"id": cc.lower() + "-" + slug((r.get("region") or "") + "-" + r["name"]), "name": r["name"], "country": cc,
                "region": r.get("region"), "city": r.get("city"), "address": r.get("address"), "phone": r.get("phone"),
                "emergencyDepartment": None, "cmsId": None, "pin": ipins.get(cc + ":" + r["name"].lower())}
        add(cc, k, base, cert(r, srcs))

for cc, m in by_country.items():
    ids = [x["id"] for x in m.values()]
    assert len(ids) == len(set(ids)), f"duplicate ids in {cc}"
    json.dump({"country": cc, "centres": list(m.values())}, open(f"{a.out}/{cc.lower()}.json", "w"), indent=1, ensure_ascii=False)
    print(cc, len(m), "centres;", sum(1 for x in m.values() if x["pin"]), "pinned")
