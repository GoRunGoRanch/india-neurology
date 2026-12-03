# World Stroke Map: sources to collect by hand

Every hospital on the map comes from a public list that a health department, ministry or accreditor
publishes. The lists below could not be read automatically: some need a login, some forbid
automated readers (robots.txt or terms), and some block or time out. **Do not share passwords with
Claude.** Download or export the list yourself and save it in `data/manual/<country-or-state>/`. Claude
can then read the file and add it with the same matching and source citations as the rest.

For each list, keep:
- the file exactly as downloaded (PDF, CSV or Excel), and
- the page URL and the date you downloaded it (a line in `data/manual/SOURCES.txt` is enough).

## Login, or the site forbids automated readers

| # | Source | Covers | Why it's manual | What to get |
|---|---|---|---|---|
| 1 | The Joint Commission, Quality Check (qualitycheck.org) | US Joint Commission stroke certifications (comprehensive, thrombectomy-capable, primary, acute stroke-ready): the largest US source | robots.txt blocks AI agents, and its search returns 403 | Export or download the "Stroke" certification list for every state, or ask The Joint Commission for a data file |
| 2 | DNV certificate checker (certificatechecker.dnv.com) and DNV portal (dnv.soleran.net) | US DNV stroke certifications | robots.txt blocks it; the portal needs a login; dnv.us terms need consent | DNV-certified stroke centre list (CSC, TSC, PSC, ASRH). DNV may send it on request |
| 3 | European Stroke Organisation (eso-certification.org) | ESO-certified stroke units and centres across Europe | robots.txt blocks it | The list of certified stroke units and centres, by country |
| 4 | Florida AHCA stroke centre lists (ahca.myflorida.com) | Florida comprehensive, thrombectomy-capable and primary centres | robots.txt blocks AI agents, but the PDFs are public | Download the current PDFs for all three levels |
| 5 | Sentinel Stroke National Audit Programme (strokeaudit.org) | England, Wales and Northern Ireland stroke units and thrombectomy centres | robots.txt blocks it | The list of participating teams and hospitals, and the thrombectomy centres |
| 6 | Health New Zealand (healthnz.govt.nz) | NZ stroke and thrombectomy services | robots.txt blocks it | The current stroke or thrombectomy service list (we only have a 2020 source) |
| 7 | South Australia stroke guideline | SA stroke and thrombectomy hospitals | Marked "Official Use Only" | Use it only if you are allowed to. We did not read it |
| 8 | Rajya Sabha questions (rajyasabha.nic.in) | Indian government answers listing stroke units | Needs a CAPTCHA | Search the answers on "stroke unit" or "NPNCD stroke" and save the PDFs |

## Blocked or not loading (try in a normal browser)

### United States: state health departments
| State | Site | Problem |
|---|---|---|
| New York | health.ny.gov stroke centre designation | CloudFront 403 |
| Ohio | odh.ohio.gov stroke | Every link we tried returned 404 |
| Massachusetts | mass.gov primary stroke services | 403 |
| Colorado | CDPHE stroke centre designation | 403 |
| Rhode Island | health.ri.gov stroke centres | Cloudflare block |
| Maine | maine.gov stroke | 403 |
| Wisconsin | DHS stroke | Shown only in Tableau, with no download |
| Alabama, Utah, Delaware, Mississippi | state stroke system pages | 404 |
| Tennessee | TN stroke centres | The only list we found expired in 2021 |
| California | state-level list | Designation is by county EMS agency. We have Los Angeles and San Diego; the other county lists are still needed |

We found no public state list for Arizona, Iowa, Kansas, Wyoming, DC, Hawaii, New Hampshire,
South Dakota, Alaska, Vermont, Puerto Rico, Oklahoma or Oregon. Joint Commission and DNV data
(rows 1 and 2) would cover them.

### Elsewhere
| Country | Site | Problem |
|---|---|---|
| England | NHS England stroke pages | Web firewall |
| Scotland | gov.scot, Public Health Scotland (/media), strokeaudit.scot | Firewall / robots / noindex |
| Ireland | HSE stroke programme page; NOCA Irish National Audit of Stroke | 404; the table loads by script |
| Canada | Alberta stroke PDF | 404. Canada also waits for French on the site |
| Australia | NSW Agency for Clinical Innovation; QLD Ambulance and QLD Health; Safer Care Victoria | 403 / 403 / timeout (we only have a 2016 Victoria source) |
| Spain | SERGAS (Galicia), Gencat (Catalonia), Castilla-La Mancha | Timeout / 404 / redirect. Not yet covered: Catalonia, Balearics, Canaries, Asturias, Cantabria, Extremadura |
| Mexico | IMSS Código Cerebro | No public hospital list found |
| Peru | gob.pe | Blocks automated readers (HTTP 418). Please confirm SAMU 106 at gob.pe/547 |

### India
| Site | Problem |
|---|---|
| health.kerala.gov.in | Firewall (we have Kerala's 2020 list) |
| AIIMS: aiims.edu, Rishikesh, Raebareli, Jodhpur, Bhopal, Bibinagar | 403 / 406 / timeouts |
| nhm.hp.gov.in | Timeout. It has the Himachal Pradesh hub-and-spoke stroke list |
| sctimst.ac.in, tnhealth.tn.gov.in, tn.gov.in, nhm.punjab.gov.in, eparlib.nic.in | Timeouts. Tamil Nadu reports 98 stroke centres but publishes no names |

## Already in, but please review
- **ACHC** (US): from the public feed its own search page loads; 23 hospitals are past their resurvey date.
- **Pennsylvania:** 58 listings past expiry. **Nevada:** every listing has expired. These show "past its review date. Call to check" and do not count as evidence.
- **Ireland's** stroke units come from audit data, not a designation list.
- **Old sources:** New Zealand 2020, Victoria 2016, Kerala 2020.
- **Ontario** lists health systems, not single hospitals (Ontario is held with the rest of Canada).
