"""Pin non-US official-list hospitals to OpenStreetMap hospitals by strict name match (Nominatim, 1 request/s).
Usage: python3 -I scripts/pin_intl_osm.py out.json research/a.json research/b.json
Review every pin whose OSM name differs from the source name: same-name hospitals in other regions do get matched."""
import json,re,subprocess,sys,time,urllib.parse
out_path=sys.argv[1]; files=sys.argv[2:]
STOP={"hospital","hospitals","the","of","de","del","la","el","los","las","y","and","university","universitario","universitaria","general","centre","center","centro","medical","health","clinic","clínico","clinico","complejo","hospitalario","nacional","regional","public","público","st","saint","san","santa"}
def toks(s):
  s=re.sub(r"[^\w ]"," ",(s or "").lower())
  return {w for w in s.split() if w not in STOP and len(w)>2}
def nom(q,cc):
  url='https://nominatim.openstreetmap.org/search?'+urllib.parse.urlencode({'q':q,'format':'jsonv2','countrycodes':cc.lower(),'limit':5})
  o=subprocess.run(['curl','-s','-A','KneeTie-world-stroke-map/1.0 (research)',url],capture_output=True,text=True).stdout
  time.sleep(1.1)
  try: return json.loads(o)
  except Exception: return []
pins={}; seen=set()
for f in files:
  for r in json.load(open(f))['records']:
    cc=r['country']
    if cc=='US': continue
    key=cc+':'+r['name'].lower()
    if key in seen: continue
    seen.add(key)
    t=toks(r['name'])
    if not t: continue
    hit=None
    for q in [", ".join(x for x in [r['name'],r.get('city'),r.get('region')] if x), r['name']]:
      for h in nom(q,cc):
        if h.get('category')!='amenity' or h.get('type')!='hospital': continue
        ht=toks(h.get('name') or h.get('display_name','').split(',')[0])
        if ht and len(t&ht)/len(t|ht)>=0.6:
          hit=h;break
      if hit: break
    if hit:
      pins[key]={'lat':round(float(hit['lat']),6),'lng':round(float(hit['lon']),6),'source':'osm_hospital_name_match','osmName':hit.get('name')}
    print(key,'->',hit and hit.get('name'),flush=True)
json.dump(pins,open(out_path,'w'),indent=1,ensure_ascii=False)
print('pinned',len(pins),'of',len(seen))
