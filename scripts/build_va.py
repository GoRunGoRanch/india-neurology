"""Build src/lib/world/va-hospitals.json: every Veterans Health Administration hospital in the CMS
Hospital General Information file (https://data.cms.gov/provider-data/dataset/xubh-q36u).

Inputs (download fresh each time):
  hgi.csv    CMS Hospital General Information CSV
  pins.json  facility id -> {lat, lng, source, matched} | null. Pins come from the US Census batch
             geocoder (exact address matches); approximate or failed matches were kept only when
             OpenStreetMap placed the same VA hospital within 1.5 km, or OSM has the VA hospital by
             name. Anything else gets no pin and is navigated to by address.

Usage: python3 scripts/build_va.py hgi.csv pins.json <dataset-modified-date> <checked-date>
"""
import csv, json, re, sys

hgi_path, pins_path, modified, checked = sys.argv[1:5]
pins = json.load(open(pins_path))
STATES = set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR".split())
KEEP_UPPER = {"VA", "II", "III", "IV", "NE", "NW", "SE", "SW", "PR", "US"}

def title(s: str) -> str:
    out = []
    for w in s.split():
        core = re.sub(r"[^A-Za-z]", "", w)
        if core.upper() in KEEP_UPPER and core.isupper():
            out.append(w)
        else:
            out.append(re.sub(r"[A-Za-z][A-Za-z']*", lambda m: m.group(0).capitalize(), w.lower()))
    s = " ".join(out)
    s = re.sub(r"\b(\d+)(St|Nd|Rd|Th)\b", lambda m: m.group(1) + m.group(2).lower(), s)
    s = re.sub(r"\bMc([a-z])", lambda m: "Mc" + m.group(1).upper(), s)
    # State codes inside names ("Columbia Mo VA") and small words mid-name.
    s = re.sub(r"\b([A-Z][a-z])( VA\b)", lambda m: (m.group(1).upper() if m.group(1).upper() in STATES else m.group(1)) + m.group(2), s)
    s = re.sub(r"(?<=\S) (Of|And|The|At)\b", lambda m: " " + m.group(1).lower(), s)
    return s

rows = [r for r in csv.DictReader(open(hgi_path, encoding="utf-8-sig")) if r["Hospital Ownership"] == "Veterans Health Administration"]
out = []
for r in sorted(rows, key=lambda r: (r["State"], r["City/Town"], r["Facility Name"])):
    fid = r["Facility ID"]
    pin = pins.get(fid)
    out.append({
        "id": f"us-va-{fid.lower()}",
        "cmsId": fid,
        "name": title(r["Facility Name"]),
        "address": f'{title(r["Address"])}, {title(r["City/Town"])}, {r["State"]} {r["ZIP Code"]}',
        "city": title(r["City/Town"]),
        "state": r["State"],
        "phone": r["Telephone Number"] or None,
        "emergencyDepartment": r["Emergency Services"] == "Yes",
        "pin": {"lat": pin["lat"], "lng": pin["lng"], "source": pin["source"]} if pin else None,
    })
json.dump({
    "source": {
        "name": "CMS Hospital General Information",
        "url": "https://data.cms.gov/provider-data/dataset/xubh-q36u",
        "filter": "Hospital Ownership = Veterans Health Administration",
        "modified": modified,
        "checkedAt": checked,
    },
    "hospitals": out,
}, open("src/lib/world/va-hospitals.json", "w"), indent=1)
print(len(out), "VA hospitals;", sum(1 for h in out if h["pin"]), "pinned;", sum(1 for h in out if h["emergencyDepartment"]), "with ED")
