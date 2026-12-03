"""Match US stroke-certification records (state designation lists, ACHC) to CMS Hospital General
Information rows, so each certified centre gets an official address, phone and ED flag.

Usage: python3 scripts/match_us_certified.py hgi.csv out.json research1.json [research2.json ...]
Matching is conservative, because a wrong match sends people to the wrong campus: same state; if the
source names a city, CMS must have the same city; the two names may differ only by city words (an extra
"West", "Heart" or "Shoreline" means another campus); and exactly one hospital may qualify. Anything else stays unmatched and keeps only
what its source said (navigation then uses the name, city and state).
"""
import csv, json, re, sys
from datetime import date

hgi_path, out_path, *inputs = sys.argv[1:]
ABBR = {"st": "saint", "mt": "mount", "med": "medical", "ctr": "center", "cntr": "center", "centre": "center", "hosp": "hospital",
        "reg": "regional", "regl": "regional", "univ": "university", "hlth": "health", "sys": "system", "comm": "community",
        "mem": "memorial", "n": "north", "s": "south", "e": "east", "w": "west", "ft": "fort", "&": "and"}
STOP = {"the", "of", "at", "inc", "llc", "lp", "a", "and", "dba", "campus", "hospital", "medical", "center", "health", "healthcare",
        "system", "regional", "community", "ed", "emergency", "department"}

def toks(s: str) -> set:
    s = re.sub(r"[^a-z0-9& ]", " ", (s or "").lower().replace("'", ""))
    words = [ABBR.get(w, w) for w in s.split()]
    core = {w for w in words if w not in STOP}
    return core or set(words)

def sim(a: set, b: set) -> float:
    return len(a & b) / len(a | b) if a and b else 0.0

cms = [r for r in csv.DictReader(open(hgi_path, encoding="utf-8-sig"))]
by_state = {}
for r in cms:
    by_state.setdefault(r["State"], []).append((r, toks(r["Facility Name"])))

records, sources = [], {}
for p in inputs:
    d = json.load(open(p))
    for s in d["sources"]:
        sources[f'{d["track"]}:{s["id"]}'] = s
    for r in d["records"]:
        if r["country"] != "US":
            continue
        r["sourceIds"] = [f'{d["track"]}:{x}' for x in r["sourceIds"]]
        records.append(r)

today = date.today().isoformat()
matched = unmatched = 0
for r in records:
    t = toks(r["name"])
    city = (r.get("city") or "").strip().lower()
    cands = []
    for row, rt in by_state.get(r["region"], []):
        if city and row["City/Town"].lower() != city:
            continue
        # City words may differ only when the source confirms the city ("Sparrow" ≠ "Sparrow Carson").
        extra = (t ^ rt) - (toks(row["City/Town"]) if city else set())
        if not extra and t & rt:
            cands.append((1.0, row))
    ok = len(cands) == 1
    best = cands[0] if ok else (0, None)
    r["cms"] = None
    if ok:
        row = best[1]
        r["cms"] = {"id": row["Facility ID"], "name": row["Facility Name"], "address": row["Address"], "city": row["City/Town"],
                    "state": row["State"], "zip": row["ZIP Code"], "phone": row["Telephone Number"] or None,
                    "emergency": row["Emergency Services"] == "Yes", "ownership": row["Hospital Ownership"], "score": round(best[0], 2)}
        matched += 1
    else:
        unmatched += 1
    r["stale"] = bool(r.get("validUntil") and r["validUntil"] < today)

json.dump({"sources": sources, "records": records}, open(out_path, "w"), indent=1)
print(f"{len(records)} records: {matched} matched to CMS, {unmatched} unmatched; stale {sum(r['stale'] for r in records)}")
