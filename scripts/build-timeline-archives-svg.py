"""An iteration of the timeline (docs/timeline-d2.svg): each card's title and date replaced by its archive photographs,
the ones chosen in docs/collage/timeline/SELECTION.json, in equal boxes beside the card's mark. A card with no
photograph keeps only its mark. For a 10 x 7.5 in screen with 0.25 in margins.
Writes docs/collage/timeline-archives.svg (photographs linked, relative to docs/collage/) and .html, and renders .png
with Chrome (the dev server must be running). Run: python3 scripts/build-timeline-archives-svg.py"""
import json, os, re, subprocess
T = "docs/collage/timeline"
ch=[
 ("Mill and terminus",[(1857,1865,1),(1865,1867),(1867,1885),(1886,None),(1887.4,None)]),
 ("The hotel boom",[(1890,1903),(1900,1914),(1911,None),(1913,1945)]),
 ("Neighbours and exclusion",[(1900,1941),(1907.7,None),(1923.5,None),(1931,1935),(1942.15,None)]),
 ("The centre moves west",[(1940,1950),(1950,1960),(1955,1958),(1958,1967),(1967,1972)]),
 ("Naming the|Downtown Eastside",[(1973,None),(1974,1976),(1980.05,None),(1986.33,1986.78),(1986.08,1986.25)]),
 ("Compounding crises",[(1997,2003),(2002.7,2002.95),(2003.8,None)]),
 ("Speculation and loss",[(2007.3,None),(2003,2010),(2014.2,None),(2016.3,None),(2023.26,None),(2024,2026),(1970,2023)]),
]
SEL = json.load(open(f"{T}/SELECTION.json"))
folders = sorted(d for d in os.listdir(T) if re.match(r"\d-\d\d-", d))
M=18; W,H=720-2*M,540-2*M; X0,X1=128,W-6; Y0,Y1=1860,2030
INK="#2b2b2b"; G="#8a8a86"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
DOT='stroke-dasharray=".1 2.6" stroke-linecap="round"'
x=lambda y:X0+(max(y,Y0-3)-Y0)/(Y1-Y0)*(X1-X0)
GAP,TOP=5,22; RH=(H-TOP-6*GAP)/34; PH=RH-1.6; PW=PH*1.36; PG=1.4
o=[f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 720 540" width="10in" height="7.5in" {F}>',
   '<defs><filter id="bw"><feColorMatrix type="saturate" values="0"/></filter></defs>', f'<g transform="translate({M},{M})">']
bottom=TOP+34*RH+6*GAP
for yr in range(1860,2031,10):
    big=yr%20==0
    o.append(f'<line x1="{x(yr):.1f}" y1="{TOP-5}" x2="{x(yr):.1f}" y2="{bottom:.1f}" stroke="{G}" stroke-width=".4" {DOT} opacity="{1 if big else .55}"/>')
    if big: o.append(f'<text x="{x(yr):.1f}" y="9" font-size="7.5" fill="{G}" text-anchor="middle" letter-spacing=".6">{yr}</text>')
o.append(f'<line x1="6" y1="{TOP+RH/2:.1f}" x2="6" y2="{bottom-RH/2:.1f}" stroke="{INK}" stroke-width=".7" stroke-dasharray=".1 3" stroke-linecap="round"/>')
y=TOP; n=0
for i,(title,cards) in enumerate(ch):
    cy=y+RH/2
    o.append(f'<circle cx="6" cy="{cy:.1f}" r="4.2" fill="{INK}"/>')
    o.append(f'<text x="17" y="{cy+2.4:.1f}" font-size="6.5" font-weight="200" fill="{INK}" letter-spacing=".9">CHAPTER {i+1}</text>')
    for k,line in enumerate(title.split("|")):
        o.append(f'<text x="17" y="{cy+13.5+k*10.5:.1f}" font-size="9" font-weight="600" fill="{INK}">{line}</text>')
    for j,c in enumerate(cards):
        ry=y+j*RH+RH/2; a=x(c[0]); b=x(c[1]) if c[1] else None
        if b is not None and b-a>=6:
            o.append(f'<line x1="{a:.1f}" y1="{ry:.1f}" x2="{b:.1f}" y2="{ry:.1f}" stroke="{INK}" stroke-width=".9" stroke-dasharray=".1 2.4" stroke-linecap="round"/>')
            if len(c)<3: o.append(f'<circle cx="{a:.1f}" cy="{ry:.1f}" r="2.2" fill="#fff" stroke="{INK}" stroke-width=".75"/>')
            o.append(f'<circle cx="{b:.1f}" cy="{ry:.1f}" r="2.2" fill="{INK}"/>')
            left,right=a-2.2,b+2.2
        else:
            m=a if b is None else (a+b)/2
            o.append(f'<circle cx="{m:.1f}" cy="{ry:.1f}" r="2.2" fill="{INK}"/>')
            left,right=m-2.2,m+2.2
        d=next((f for f in folders if f.startswith(f"{i+1}-{j+1:02d}-")),None)
        fs=SEL.get(d,[]) if d else []
        for m_,f in enumerate(fs):   # photographs where the title stood: after the mark until 1958, before it afterwards
            px = left-5-(m_+1)*PW-m_*PG if c[0]>1958 else right+5+m_*(PW+PG)
            o.append(f'<image href="timeline/{d}/{f}" x="{px:.1f}" y="{ry-PH/2:.1f}" width="{PW:.1f}" height="{PH:.1f}" preserveAspectRatio="xMidYMid slice" filter="url(#bw)"/>'); n+=1
    y+=len(cards)*RH+GAP
    if i<6: o.append(f'<line x1="17" y1="{y-GAP/2:.1f}" x2="{X1}" y2="{y-GAP/2:.1f}" stroke="{G}" stroke-width=".3" opacity=".6"/>')
o.append('</g></svg>')
svg="\n".join(o)
open('docs/collage/timeline-archives.svg','w').write(svg)
open('docs/collage/timeline-archives.html','w').write('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://use.typekit.net/qjk2yqs.css"><style>html,body{margin:0;background:#fff}svg{display:block;width:1440px;height:1080px}</style>'+svg)
print("photos:",n,"box in:",round(PW/72,2),"x",round(PH/72,2))
subprocess.run(["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome","--headless=new","--disable-gpu","--hide-scrollbars","--window-size=1440,1080",
  "--force-device-scale-factor=2","--virtual-time-budget=40000","--screenshot="+os.path.abspath("docs/collage/timeline-archives.png"),
  "http://localhost:5173/docs/collage/timeline-archives.html"],stderr=subprocess.DEVNULL,check=False)
