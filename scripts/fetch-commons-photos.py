"""Collect openly licensed photographs from Wikimedia Commons for the collaged timeline, one folder per card
(docs/collage/timeline/<card>/commons_*.jpg), with a credits file (docs/collage/timeline/CREDITS-commons.csv).
Keeps only public domain, CC0, CC BY and CC BY-SA files; every CC file must be credited with its author and licence.
Downloads Commons' 1600 px thumbnails. Run: python3 scripts/fetch-commons-photos.py"""
import json, os, re, csv, time, urllib.error, urllib.parse, urllib.request

OUT = "docs/collage/timeline"
UA = {"User-Agent": "student-archive-collage/1.0 (educational project)"}
PER_QUERY, PER_CARD = 4, 8
OK = re.compile(r"^(public domain|pd|cc0|cc by(-sa)?( \d\.\d)?)", re.I)

Q = {
 "1-01-the-inlet": ["Burrard Inlet 1880s", "Burrard Inlet canoe historical"],
 "1-02-the-mill": ["Hastings Mill Vancouver", "Hastings Mill store"],
 "1-03-gastown": ["Gastown Vancouver 1880s", "Gassy Jack Deighton saloon"],
 "1-04-fire-rebuild": ["Great Vancouver Fire 1886", "Vancouver 1886 fire"],
 "1-05-first-train": ["first transcontinental train Vancouver 1887", "Engine 374 Vancouver"],
 "2-01-hastings-centre": ["Hastings Street Vancouver 1900s", "Hastings Street Vancouver 1910"],
 "2-02-hotels-go-up": ["hotel Vancouver East Hastings historic", "Dominion Building Vancouver"],
 "2-03-interurban": ["BC Electric Railway Vancouver interurban", "BC Electric Railway Carrall Street"],
 "2-04-boom-ends": ["Vancouver unemployed 1930s", "Vancouver relief camp workers"],
 "3-01-three-neighbourhoods": ["Chinatown Vancouver historic", "Powell Street Vancouver Japantown", "Hogan's Alley Vancouver"],
 "3-02-riot": ["Vancouver anti-Oriental riot 1907", "1907 Vancouver riot damage"],
 "3-03-exclusion": ["Chinese Immigration Act 1923 Canada", "Chinese head tax certificate"],
 "3-04-depression": ["On-to-Ottawa Trek", "Vancouver post office sit-down strike 1938"],
 "3-05-paueru-gai-emptied": ["Japanese Canadian internment 1942", "Hastings Park Japanese Canadians 1942"],
 "4-01-rooms-become-homes": ["single room occupancy hotel Vancouver", "rooming house Vancouver historic"],
 "4-02-skid-road": ["East Hastings Street Vancouver 1950s", "Skid Road Vancouver"],
 "4-03-trains-library-go": ["Carnegie Library Vancouver", "BC Electric Railway last interurban"],
 "4-04-strathcona-cleared": ["Strathcona Vancouver houses", "MacLean Park Vancouver", "Raymur Place Vancouver"],
 "4-05-freeway-viaducts": ["Georgia Viaduct Vancouver", "Dunsmuir Viaduct Vancouver"],
 "5-01-naming-dtes": ["Downtown Eastside Vancouver", "Oppenheimer Park Vancouver"],
 "5-02-fire-bylaw": ["East Hastings Street hotel Vancouver", "Hastings Street Vancouver hotel facade"],
 "5-03-carnegie-reopens": ["Carnegie Centre Vancouver", "Carnegie Community Centre Main Hastings"],
 "5-04-worlds-fair": ["Expo 86", "Expo 86 Vancouver site", "Expo 86 pavilion"],
 "5-05-evicted-for-fair": ["Patricia Hotel Vancouver", "Expo 86 Vancouver 1986"],
 "6-01-health-emergency": ["Insite Vancouver", "Downtown Eastside Vancouver 2000"],
 "6-02-woodsquat": ["Woodward's building Vancouver 2002", "Woodward's sign Vancouver"],
 "6-03-sra-bylaw": ["Sunrise Hotel Vancouver", "Hastings Street Vancouver hotels"],
 "7-01-province-buys-hotels": ["Marble Arch Hotel Vancouver", "Savoy Hotel Vancouver", "Gastown Hotel Vancouver"],
 "7-02-woodwards-rebuilt": ["Woodward's redevelopment Vancouver", "Woodward's W sign"],
 "7-03-dtes-plan": ["East Hastings Street Vancouver 2014", "Main and Hastings Vancouver"],
 "7-04-second-emergency": ["overdose prevention site Vancouver", "Vancouver Area Network of Drug Users"],
 "7-05-tents-on-hastings": ["Oppenheimer Park tent city", "East Hastings Street tents"],
 "7-06-rooms-today": ["Regent Hotel Vancouver", "Balmoral Hotel Vancouver", "Hotel Vancouver East Hastings SRO"],
 "7-07-what-remains": ["Hastings Street Vancouver", "Downtown Eastside Vancouver street"],
}

def get(url):
    """Fetch politely: wait and retry when Commons says too many requests."""
    for wait in (0, 20, 60, 120):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r: return r.read()
        except urllib.error.HTTPError as ex:
            if ex.code != 429: raise
    raise RuntimeError("still rate-limited")

def api(params):
    return json.loads(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({**params, "format": "json"})))

strip = lambda s: re.sub(r"<[^>]+>", "", s or "").strip()
CSV = f"{OUT}/CREDITS-commons.csv"
rows = list(csv.reader(open(CSV)))[1:] if os.path.exists(CSV) else []
seen = {"File:" + r[2] for r in rows}; done = {r[0] for r in rows}
# off-topic hits from an earlier run, never kept
SKIP = re.compile(r"Merrimack|Goin|Palas|Child Labor|General Hospital|Deadpool|Mount-Pleasant|Oppenheimer bust|Bubble up", re.I)
for card, queries in Q.items():
    if card in done: continue
    os.makedirs(f"{OUT}/{card}", exist_ok=True); got = 0
    for q in queries:
        if got >= PER_CARD: break
        try:
            d = api({"action": "query", "generator": "search", "gsrnamespace": 6, "gsrsearch": q + " filetype:bitmap",
                     "gsrlimit": 12, "prop": "imageinfo", "iiprop": "url|extmetadata|mime", "iiurlwidth": 1600})
        except Exception as ex:
            print("ERR", q, ex); continue
        pages = sorted(d.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 99))
        n = 0
        for p in pages:
            if n >= PER_QUERY or got >= PER_CARD: break
            t = p["title"]
            if t in seen or "imageinfo" not in p or SKIP.search(t): continue
            ii = p["imageinfo"][0]; m = ii.get("extmetadata", {})
            lic = strip(m.get("LicenseShortName", {}).get("value"))
            if ii.get("mime") not in ("image/jpeg", "image/png") or not OK.match(lic): continue
            seen.add(t)
            src = ii.get("thumburl") or ii["url"]
            name = "commons_" + re.sub(r"[^a-z0-9]+", "-", t[5:].rsplit(".", 1)[0].lower())[:60] + ".jpg"
            try:
                open(f"{OUT}/{card}/{name}", "wb").write(get(src))
            except Exception as ex:
                print("ERR dl", t, ex); continue
            rows.append([card, name, t[5:], strip(m.get("DateTimeOriginal", {}).get("value"))[:40],
                         strip(m.get("Artist", {}).get("value"))[:80], lic, ii.get("descriptionurl")])
            n += 1; got += 1; time.sleep(2)
    print(card, got)
with open(CSV, "w", newline="") as fh:
    w = csv.writer(fh); w.writerow(["folder", "file", "title", "date", "author", "licence", "url"]); w.writerows(rows)
print("total", len(rows))
