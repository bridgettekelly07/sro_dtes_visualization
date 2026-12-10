"""The timeline of chapters and cards as an SVG for the presentation deck (docs/timeline-d2.svg).
Sized to the deck's live area, 12 x 6.389 in. Drawn in the site's conventions: circles on dotted lines, DIN 2014.
Dates are the ones in each card's heading. Run: python3 scripts/build-timeline-svg.py"""
ch=[
 ("Mill and terminus",[("The inlet",1857,1865,"Before 1865",1),("The mill",1865,1867,"1865 to 1867"),("Gastown",1867,1885,"1867 to 1885"),("Fire, then the rebuild",1886,None,"1886"),("The first train",1887.4,None,"23 May 1887")]),
 ("The hotel boom",[("Hastings becomes the centre",1890,1903,"1890s to 1903"),("The hotels go up",1900,1914,"1900 to 1914"),("The interurban terminal",1911,None,"1911"),("The boom ends",1913,1945,"1913 to 1945")]),
 ("Neighbours and exclusion",[("Three neighbourhoods",1900,1941,"1900 to 1941"),("The riot",1907.7,None,"7 September 1907"),("Exclusion",1923.5,None,"1 July 1923"),("The Depression",1931,1935,"1931 to 1935"),("Paueru Gai emptied",1942.15,None,"24 February 1942")]),
 ("The centre moves west",[("The rooms become homes",1940,1950,"1940s"),("Skid Road",1950,1960,"1950s"),("The trains and the library go",1955,1958,"1955 to 1958"),("Strathcona cleared",1958,1967,"1958 to 1967"),("The freeway and the viaducts",1967,1972,"1967 to 1972")]),
 ("Naming the|Downtown Eastside",[("Naming the Downtown Eastside",1973,None,"1973"),("The Fire By-law",1974,1976,"1974 to 1976"),("The Carnegie reopens",1980.05,None,"20 January 1980"),("A world's fair",1986.33,1986.78,"2 May to 13 October 1986"),("Evicted for the fair",1986.08,1986.25,"February and March 1986")]),
 ("Compounding crises",[("A public health emergency",1997,2003,"1997 to 2003"),("Woodsquat",2002.7,2002.95,"14 September to 12 December 2002"),("The Single Room Accommodation By-law",2003.8,None,"October 2003")]),
 ("Speculation and loss",[("The Province buys hotels",2007.3,None,"April 2007"),("Woodward's rebuilt",2003,2010,"2003 to 2010"),("The Downtown Eastside Plan",2014.2,None,"March 2014"),("A second emergency",2016.3,None,"April 2016"),("The tents on Hastings",2023.26,None,"5 April 2023"),("The rooms today",2024,2026,"2024 to 2026"),("What remains",1970,2023,"1970 to 2023")]),
]
W,H=864,460; X0,X1=170,852; Y0,Y1=1860,2030
INK="#2b2b2b"; G="#8a8a86"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
DOT='stroke-dasharray=".1 2.6" stroke-linecap="round"'
x=lambda y:X0+(max(y,Y0-3)-Y0)/(Y1-Y0)*(X1-X0)
e=lambda s:s.replace("&","&amp;")
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="12in" height="6.389in" {F}>']
RH,GAP,TOP=11.6,4,24
bottom=TOP+34*RH+6*GAP
for yr in range(1860,2031,10):
    big=yr%20==0
    o.append(f'<line x1="{x(yr):.1f}" y1="{TOP-5}" x2="{x(yr):.1f}" y2="{bottom+2:.1f}" stroke="{G}" stroke-width=".4" {DOT} opacity="{1 if big else .55}"/>')
    if big: o.append(f'<text x="{x(yr):.1f}" y="11" font-size="8" fill="{G}" text-anchor="middle" letter-spacing=".6">{yr}</text>')
o.append(f'<line x1="8" y1="{TOP+RH/2:.1f}" x2="8" y2="{bottom-RH/2:.1f}" stroke="{INK}" stroke-width=".7" stroke-dasharray=".1 3" stroke-linecap="round"/>')
y=TOP
for i,(title,cards) in enumerate(ch):
    cy=y+RH/2
    o.append(f'<circle cx="8" cy="{cy:.1f}" r="4.5" fill="{INK}"/>')
    o.append(f'<text x="20" y="{cy+2.6:.1f}" font-size="7" fill="{G}" letter-spacing=".9">CHAPTER {i+1}</text>')
    for k,line in enumerate(title.split("|")):
        o.append(f'<text x="20" y="{cy+14.5+k*11.5:.1f}" font-size="10" font-weight="700" fill="{INK}">{e(line)}</text>')
    for j,c in enumerate(cards):
        ry=y+j*RH+RH/2; a=x(c[1]); b=x(c[2]) if c[2] else None
        if j==0 and a-5>84: o.append(f'<line x1="80" y1="{ry:.1f}" x2="{a-5:.1f}" y2="{ry:.1f}" stroke="{G}" stroke-width=".4" {DOT}/>')
        if b is not None and b-a>=6:
            o.append(f'<line x1="{a:.1f}" y1="{ry:.1f}" x2="{b:.1f}" y2="{ry:.1f}" stroke="{INK}" stroke-width=".9" stroke-dasharray=".1 2.4" stroke-linecap="round"/>')
            if len(c)<5: o.append(f'<circle cx="{a:.1f}" cy="{ry:.1f}" r="2.2" fill="#fff" stroke="{INK}" stroke-width=".75"/>')
            o.append(f'<circle cx="{b:.1f}" cy="{ry:.1f}" r="2.2" fill="{INK}"/>')
            left,right=a-2.2,b+2.2
        else:
            m=a if b is None else (a+b)/2
            o.append(f'<circle cx="{m:.1f}" cy="{ry:.1f}" r="2.2" fill="{INK}"/>')
            left,right=m-2.2,m+2.2
        when=e(c[3].upper())
        if c[1]>1958:
            o.append(f'<text x="{left-5:.1f}" y="{ry+3:.1f}" text-anchor="end" font-size="9" fill="{INK}"><tspan font-size="6.5" fill="{G}" letter-spacing=".7">{when}</tspan><tspan dx="5">{e(c[0])}</tspan></text>')
        else:
            o.append(f'<text x="{right+5:.1f}" y="{ry+3:.1f}" font-size="9" fill="{INK}">{e(c[0])}<tspan dx="5" font-size="6.5" fill="{G}" letter-spacing=".7">{when}</tspan></text>')
    y+=len(cards)*RH+GAP
    if i<6: o.append(f'<line x1="20" y1="{y-GAP/2:.1f}" x2="{X1}" y2="{y-GAP/2:.1f}" stroke="{G}" stroke-width=".3" opacity=".6"/>')
ky=H-3
o.append(f'<circle cx="8" cy="{ky-2.5}" r="4.5" fill="{INK}"/><text x="18" y="{ky}" font-size="7" fill="{G}" letter-spacing=".7">A CHAPTER</text>')
o.append(f'<circle cx="82" cy="{ky-2.5}" r="2.2" fill="{INK}"/><text x="89" y="{ky}" font-size="7" fill="{G}" letter-spacing=".7">A CARD FOR ONE DATE</text>')
o.append(f'<line x1="190" y1="{ky-2.5}" x2="222" y2="{ky-2.5}" stroke="{INK}" stroke-width=".9" stroke-dasharray=".1 2.4" stroke-linecap="round"/><circle cx="190" cy="{ky-2.5}" r="2.2" fill="#fff" stroke="{INK}" stroke-width=".75"/><circle cx="222" cy="{ky-2.5}" r="2.2" fill="{INK}"/><text x="229" y="{ky}" font-size="7" fill="{G}" letter-spacing=".7">A CARD THAT COVERS A PERIOD, FROM ITS START TO ITS END</text>')
o.append('</svg>')
open('docs/timeline-d2.svg','w').write("\n".join(o))
