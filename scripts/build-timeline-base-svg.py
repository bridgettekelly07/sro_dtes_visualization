"""A base timeline to draw on: the story's 7 chapters and its 34 shown cards, in story order, each card with its
title and its years as the site gives them (the kicker). Not to scale in time: every card gets the same space.
docs/timeline-base.svg, 12 x 4 in, in the site's conventions (dotted line, circles, DIN 2014; no red, no hotel).
Text stays live and each part is its own group (line, chapters, cards, labels) for Illustrator or InDesign.
The cards are read from src/lib/ask/corpus.ts minus hiddenStops (src/lib/data/stops.ts), listed below as of 2026-12-09.
Run: python3 scripts/build-timeline-base-svg.py"""
INK="#2b2b2b"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
DOT='stroke-dasharray=".1 4" stroke-linecap="round"'
e=lambda s:s.replace("&","&amp;").replace("'","’")
C=[("Mill and terminus","1865 to 1887",[("The inlet","Before 1865"),("The mill","1865 to 1867"),("Gastown","1867 to 1885"),("Fire, then the rebuild","1886"),("The first train","23 May 1887")]),
   ("The hotel boom","1890 to 1914",[("Hastings becomes the centre","1890s to 1903"),("The hotels go up","1900 to 1914"),("The interurban terminal","1911"),("The boom ends","1913 to 1945")]),
   ("Neighbours and exclusion","1907 to 1949",[("Three neighbourhoods","1900 to 1941"),("The riot","7 September 1907"),("Exclusion","1 July 1923"),("The Depression","1931 to 1935"),("Paueru Gai emptied","24 February 1942")]),
   ("The centre moves west","1945 to 1972",[("The rooms become homes","1940s"),("Skid Road","1950s"),("The trains and the library go","1955 to 1958"),("Strathcona cleared","1958 to 1967"),("The freeway and the viaducts","1967 to 1972")]),
   ("Naming the Downtown Eastside","1973 to 1986",[("Naming the Downtown Eastside","1973"),("The Fire By-law","1974 to 1976"),("The Carnegie reopens","20 January 1980"),("A world's fair","2 May to 13 October 1986"),("Evicted for the fair","February and March 1986")]),
   ("Compounding crises","1987 to 2003",[("A public health emergency","1997 to 2003"),("Woodsquat","14 September to 12 December 2002"),("The Single Room Accommodation By-law","October 2003")]),
   ("Speculation and loss","2003 to today",[("The Province buys hotels","April 2007"),("Woodward's rebuilt","2003 to 2010"),("The Downtown Eastside Plan","March 2014"),("A second emergency","April 2016"),("The tents on Hastings","5 April 2023"),("The rooms today","2024 to 2026"),("What remains","1970 to 2023")])]
W,H=864,288; LY=214; XA,XB=10,796
n=sum(len(cs)+1 for *_,cs in C); step=(XB-XA)/(n-1)
line=[f'<line x1="{XA}" y1="{LY}" x2="{XB}" y2="{LY}" stroke="{INK}" stroke-width="1" {DOT}/>']
chm=[];chl=[];cdm=[];cdl=[]; k=0
for i,(name,span,cards) in enumerate(C):
    x0=XA+k*step
    chm.append(f'<circle cx="{x0:.1f}" cy="{LY}" r="4.4" fill="{INK}"/>')
    words=name.split(); lines=[]; cur=""
    for w in words:
        if cur and (len(cur)+1+len(w))*5.2>(len(cards)+1)*step-6: lines.append(cur); cur=w
        else: cur=(cur+" "+w).strip()
    g=[f'<text x="{x0-4:.1f}" y="{LY+20}" font-size="7.5" font-weight="200" letter-spacing="1" fill="{INK}">CHAPTER {i+1}</text>']
    for j,l in enumerate(lines+[cur]): g.append(f'<text x="{x0-4:.1f}" y="{LY+33+j*11}" font-size="9.5" font-weight="600" fill="{INK}">{e(l)}</text>')
    g.append(f'<text x="{x0-4:.1f}" y="{LY+33+(len(lines)+1)*11}" font-size="7.5" font-weight="200" fill="{INK}">{span}</text>')
    chl.append(f'<g id="chapter-{i+1}-label">'+"".join(g)+'</g>')
    for j,(t,yrs) in enumerate(cards):
        cx=XA+(k+1+j)*step
        cdm.append(f'<circle cx="{cx:.1f}" cy="{LY}" r="2" fill="{INK}"/>')
        cdl.append(f'<text transform="translate({cx+1.5:.1f} {LY-9}) rotate(-62)" font-size="7.6" font-weight="600" fill="{INK}">{e(t)}<tspan dx="5" font-size="6.6" font-weight="200">{e(yrs)}</tspan></text>')
    k+=len(cards)+1
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="12in" height="4in" {F}>',
   '<g id="line">',*line,'</g>','<g id="chapters">',*chm,'</g>','<g id="cards">',*cdm,'</g>',
   '<g id="card-labels">',*cdl,'</g>','<g id="chapter-labels">',*chl,'</g>','</svg>']
open("docs/timeline-base.svg","w").write("\n".join(o)); print(n)
