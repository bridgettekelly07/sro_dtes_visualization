"""Three zoom slides of the timeline, for a 10 x 7.5 in screen with 0.25 in margins: chapters 1 and 2, 3 and 4, 5 to 7.
Each keeps the year axis of docs/timeline-d2.svg over its own span of years, and gives every card its title, its date
and a strip of photographs taken in or near the card's own years (docs/collage/timeline/ZOOM.json: per card, parts of
file names, optionally folder/part to borrow from another card's folder). A card with no such photograph shows none.
Writes docs/collage/timeline-zoom-{1,2,3}.svg (photographs linked), .html, and renders .png with Chrome (dev server on).
Run: python3 scripts/build-timeline-zoom-svg.py"""
import json, os, re, subprocess
T="docs/collage/timeline"
ch=[
 ("Mill and terminus",[("The inlet",1857,1865,"Before 1865",1),("The mill",1865,1867,"1865 to 1867"),("Gastown",1867,1885,"1867 to 1885"),("Fire, then the rebuild",1886,None,"1886"),("The first train",1887.4,None,"23 May 1887")]),
 ("The hotel boom",[("Hastings becomes the centre",1890,1903,"1890s to 1903"),("The hotels go up",1900,1914,"1900 to 1914"),("The interurban terminal",1911,None,"1911"),("The boom ends",1913,1945,"1913 to 1945")]),
 ("Neighbours and exclusion",[("Three neighbourhoods",1900,1941,"1900 to 1941"),("The riot",1907.7,None,"7 September 1907"),("Exclusion",1923.5,None,"1 July 1923"),("The Depression",1931,1935,"1931 to 1935"),("Paueru Gai emptied",1942.15,None,"24 February 1942")]),
 ("The centre moves west",[("The rooms become homes",1940,1950,"1940s"),("Skid Road",1950,1960,"1950s"),("The trains and the library go",1955,1958,"1955 to 1958"),("Strathcona cleared",1958,1967,"1958 to 1967"),("The freeway and the viaducts",1967,1972,"1967 to 1972")]),
 ("Naming the|Downtown Eastside",[("Naming the Downtown Eastside",1973,None,"1973"),("The Fire By-law",1974,1976,"1974 to 1976"),("The Carnegie reopens",1980.05,None,"20 January 1980"),("A world's fair",1986.33,1986.78,"2 May to 13 October 1986"),("Evicted for the fair",1986.08,1986.25,"February and March 1986")]),
 ("Compounding crises",[("A public health emergency",1997,2003,"1997 to 2003"),("Woodsquat",2002.7,2002.95,"14 September to 12 December 2002"),("The Single Room Accommodation By-law",2003.8,None,"October 2003")]),
 ("Speculation and loss",[("The Province buys hotels",2007.3,None,"April 2007"),("Woodward's rebuilt",2003,2010,"2003 to 2010"),("The Downtown Eastside Plan",2014.2,None,"March 2014"),("A second emergency",2016.3,None,"April 2016"),("The tents on Hastings",2023.26,None,"5 April 2023"),("The rooms today",2024,2026,"2024 to 2026"),("What remains",1970,2023,"1970 to 2023")]),
]
SLIDES=[([0,1],1855,1950),([2,3],1895,1975),([4,5,6],1968,2028)]   # chapters, first year, last year
ZOOM=json.load(open(f"{T}/ZOOM.json")); folders=sorted(d for d in os.listdir(T) if re.match(r"\d-\d\d-",d))
SKIP=re.compile(r"354-(322|198)")   # photographs of victims are never shown
def photos(key):
    own=next(d for d in folders if d.startswith(key+"-")); out=[]
    for part in ZOOM.get(key,[]):
        d,p=part.split("/") if "/" in part else (own,part)
        for f in sorted(os.listdir(f"{T}/{d}")):
            if p in f and f.endswith(".jpg") and not SKIP.search(f) and f"timeline/{d}/{f}" not in out: out.append(f"timeline/{d}/{f}")
    return out[:6]
M=18; W,H=720-2*M,540-2*M; X0,X1=128,W-4
INK="#2b2b2b"; G="#8a8a86"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
DOT='stroke-dasharray=".1 2.6" stroke-linecap="round"'; e=lambda s:s.replace("&","&amp;")
total=0
for si,(chs,Y0,Y1) in enumerate(SLIDES):
    x=lambda y:X0+(min(max(y,Y0),Y1)-Y0)/(Y1-Y0)*(X1-X0)
    rows=sum(len(ch[i][1]) for i in chs); GAP,TOP=7,22; RH=(H-TOP-(len(chs)-1)*GAP)/rows
    PH=min(RH-11,46); PW=PH*1.36; PG=2
    o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 540" width="10in" height="7.5in" {F}>',
       '<defs><filter id="bw"><feColorMatrix type="saturate" values="0"/></filter></defs>',f'<g transform="translate({M},{M})">']
    for yr in range(Y0-Y0%10+10,Y1+1,10):
        o.append(f'<line x1="{x(yr):.1f}" y1="{TOP-5}" x2="{x(yr):.1f}" y2="{H}" stroke="{G}" stroke-width=".4" {DOT}/>')
        o.append(f'<text x="{x(yr):.1f}" y="9" font-size="7.5" fill="{G}" text-anchor="middle" letter-spacing=".6">{yr}</text>')
    o.append(f'<line x1="6" y1="{TOP+8}" x2="6" y2="{H-4}" stroke="{INK}" stroke-width=".7" stroke-dasharray=".1 3" stroke-linecap="round"/>')
    y=TOP
    for i in chs:
        title,cards=ch[i]
        o.append(f'<circle cx="6" cy="{y+8:.1f}" r="4.2" fill="{INK}"/>')
        o.append(f'<text x="17" y="{y+10.4:.1f}" font-size="6.5" font-weight="200" fill="{INK}" letter-spacing=".9">CHAPTER {i+1}</text>')
        for k,line in enumerate(title.split("|")):
            o.append(f'<text x="17" y="{y+21.5+k*10.5:.1f}" font-size="9" font-weight="600" fill="{INK}">{e(line)}</text>')
        for j,c in enumerate(cards):
            top=y+j*RH; ly=top+RH-5; a=x(c[1]); b=x(c[2]) if c[2] else None   # the card's mark runs along the foot of its row
            if b is not None and b-a>=6:
                o.append(f'<line x1="{a:.1f}" y1="{ly:.1f}" x2="{b:.1f}" y2="{ly:.1f}" stroke="{INK}" stroke-width=".9" stroke-dasharray=".1 2.4" stroke-linecap="round"/>')
                if len(c)<5 and c[1]>=Y0: o.append(f'<circle cx="{a:.1f}" cy="{ly:.1f}" r="2.2" fill="#fff" stroke="{INK}" stroke-width=".75"/>')
                o.append(f'<circle cx="{b:.1f}" cy="{ly:.1f}" r="2.2" fill="{INK}"/>')
            else:
                a=a if b is None else (a+b)/2
                o.append(f'<circle cx="{a:.1f}" cy="{ly:.1f}" r="2.2" fill="{INK}"/>')
            fs=photos(f"{i+1}-{j+1:02d}"); w=len(fs)*PW+max(len(fs)-1,0)*PG
            sx=min(a-2.2,X1-w); py=ly-6-PH                       # the strip starts at the card's start, kept inside the page
            for m,f in enumerate(fs):
                o.append(f'<image href="{f}" x="{sx+m*(PW+PG):.1f}" y="{py:.1f}" width="{PW:.1f}" height="{PH:.1f}" preserveAspectRatio="xMidYMid slice" filter="url(#bw)"/>'); total+=1
            # title and date: left of the strip where there is room, otherwise right of it
            if not fs:                                            # no photograph: the words sit beside the mark
                end=x(c[2]) if c[2] else a
                tx,anc=(a-7,"end") if a-X0>150 else (max(end,a)+7,"start")
                ty=ly-7.5
            elif sx-X0>150 or sx+w+150>X1: tx,anc,ty=sx-5,"end",py+PH/2
            else: tx,anc,ty=sx+w+5,"start",py+PH/2
            o.append(f'<text x="{tx:.1f}" y="{ty:.1f}" text-anchor="{anc}" font-size="8" font-weight="600" fill="{INK}">{e(c[0])}</text>')
            o.append(f'<text x="{tx:.1f}" y="{ty+8.5:.1f}" text-anchor="{anc}" font-size="6" fill="{G}" letter-spacing=".7">{e(c[3].upper())}</text>')
        y+=len(cards)*RH+GAP
        if i!=chs[-1]: o.append(f'<line x1="17" y1="{y-GAP/2:.1f}" x2="{X1}" y2="{y-GAP/2:.1f}" stroke="{G}" stroke-width=".3" opacity=".6"/>')
    o.append('</g></svg>'); svg="\n".join(o); base=f"docs/collage/timeline-zoom-{si+1}"
    open(base+".svg","w").write(svg)
    open(base+".html","w").write('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://use.typekit.net/qjk2yqs.css"><style>html,body{margin:0;background:#fff}svg{display:block;width:1440px;height:1080px}</style>'+svg)
    subprocess.run(["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome","--headless=new","--disable-gpu","--hide-scrollbars","--window-size=1440,1080",
      "--force-device-scale-factor=2","--virtual-time-budget=40000","--screenshot="+os.path.abspath(base+".png"),
      f"http://localhost:5173/{base}.html"],stderr=subprocess.DEVNULL,check=False)
    print(base, "photo box in:", round(PW/72,2), "x", round(PH/72,2))
print("photos:",total)
