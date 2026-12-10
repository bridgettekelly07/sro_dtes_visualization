"""The bias diagram for the closing section of the deck (docs/bias-d11-table.svg), 12 x 6.389 in (the live area).
The text version, paired with the visual (docs/bias-d11.svg): the same columns at the same places, and rows 01 to 04
are the visual's four strata; 05 to 07 have no count to draw. Each row pairs a bias of the archive with the same
bias in the AI, and says what the tool does about it.
Where the evidence comes from:
- archive counts: the project's 209 sources by maker (scripts/build-archive-bias-svg.py; src/lib/data/sources.ts);
- card text counts: the text of the 34 cards shown in the story, counted as for scripts/build-bias-svg.py;
- the AI's own words: the reading of the Hastings and Main photograph (docs/deck-images/10c-reading.txt), and the
  record it once invented (Hot N37.1 for Str N47.1);
- what the tool does: the rules the models are held to (server/study.ts, server/ask.ts, server/story.ts).
Where the tool does not yet answer a bias, the row says so. Run: python3 scripts/build-bias-svg.py"""
INK="#2b2b2b"; G="#8a8a86"; TEAL="#2f5d62"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
DOT='stroke-dasharray=".1 4" stroke-linecap="round"'
e=lambda s:s.replace("&","&amp;")
rows=[
 ("WHO SPEAKS","Made by officials, the press and owners: 7 of 209 sources by residents","Residents are “they” 22 times and “we” never; the AI calls itself “I”","A story of your own, in your own words, not corrected or retold","yes"),
 ("WHO IS SEEN","Photographs taken of people, not by them: 24 of 48 from one collector","Men 14 times, women never; it labels people by how they look","No one is identified from their face","yes"),
 ("WHO ACTS","Counts rooms, 13,412 to 3,305, not who closed them","Rooms are lost, evicted, closed: 21 verbs, none saying by whom","Not yet: the cards should name who acted","no"),
 ("WHO WAS HERE","The record starts at the mill, 1865","Indigenous people once, as communities; no nation named","Anyone can add what the cards leave out","partly"),
 ("FILLING SILENCE","Gaps where residents left no record","Fills a gap with what is plausible: it once invented a record number","Says only what is there, names its doubt, never invents a record","yes"),
 ("ONE ACCOUNT","Catalogue dates and official counts read as fact","Smooths disagreement into one version, and one year","A span of years, where sources disagree; a person decides","yes"),
 ("WHAT IS FINDABLE","What is digitized gets used","Finds what ranks online: four Wikipedia pages slipped into the sources","You can give the record you hold","partly"),
]
W,H=864,460; AX,BX,RX=232,452,852; TW=(186,196,170); TOP=58; RH=(H-TOP-40)/len(rows)
def wrap(t,w,fs):
    n=int(w/(fs*0.47)); out=[]; cur=""
    for word in t.split():
        if cur and len(cur)+1+len(word)>n: out.append(cur); cur=word
        else: cur=(cur+" "+word).strip()
    return out+[cur]
def ring(x,y,st):
    c = TEAL if st!="no" else G
    o.append(f'<circle cx="{x}" cy="{y}" r="5.5" fill="#fff" stroke="{c}" stroke-width="1.1" stroke-dasharray=".1 2.6" stroke-linecap="round"/>')
    if st=="yes": o.append(f'<circle cx="{x}" cy="{y}" r="2.1" fill="{TEAL}"/>')
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="12in" height="6.389in" {F}>']
for x,h,c,a in ((AX,"THE ARCHIVE",G,"start"),(BX,"THE AI",G,"start"),(RX,"WHAT THE TOOL DOES",TEAL,"end")):
    o.append(f'<text x="{x}" y="24" font-size="8" fill="{c}" letter-spacing="1.4" text-anchor="{a}">{h}</text>')
o.append(f'<line x1="0" y1="{TOP-22}" x2="{W}" y2="{TOP-22}" stroke="{INK}" stroke-width=".6"/>')
halo='stroke="#fff" stroke-width="5" stroke-linejoin="round"'
for r,(lab,arc,ai,tool,st) in enumerate(rows):
    y=TOP+r*RH; cy=y
    if r: o.append(f'<line x1="0" y1="{y-16:.1f}" x2="{W}" y2="{y-16:.1f}" stroke="{G}" stroke-width=".5" {DOT}/>')
    o.append(f'<text x="0" y="{cy+3:.1f}" font-size="8" fill="{G}" letter-spacing="1.4">0{r+1}</text><text x="20" y="{cy+3:.1f}" font-size="8" fill="{INK}" letter-spacing="1.4">{lab}</text>')
    o.append(f'<line x1="{AX-12}" y1="{cy:.1f}" x2="{RX}" y2="{cy:.1f}" stroke="{INK}" stroke-width=".8" {DOT}/>')
    o.append(f'<circle cx="{AX-12}" cy="{cy:.1f}" r="3.4" fill="{INK}"/><circle cx="{BX-12}" cy="{cy:.1f}" r="3.4" fill="#fff" stroke="{INK}" stroke-width="1.1"/>')
    ring(RX,cy,st)
    for (x,t,w,a,c) in ((AX,arc,TW[0],"start",INK),(BX,ai,TW[1],"start",INK),(RX-12,tool,TW[2],"end",TEAL if st!="no" else G)):
        for k,l in enumerate(wrap(t,w,9.5)):
            # the halo as a white copy underneath: InDesign and Illustrator ignore paint-order, so one element would hide its own text
            o.append(f'<text x="{x}" y="{cy+3.5+k*11.5:.1f}" font-size="9.5" fill="#fff" text-anchor="{a}" {halo}>{e(l)}</text>')
            o.append(f'<text x="{x}" y="{cy+3.5+k*11.5:.1f}" font-size="9.5" fill="{c}" text-anchor="{a}">{e(l)}</text>')
ly=H-24
items=((0,"a","a bias of the archive"),(118,"b","its echo in the AI"),(222,"yes","the tool answers it"),(330,"partly","in part"),(386,"no","not yet"))
for dx,kind,l in items:
    cx=dx+4
    if kind=="a": o.append(f'<circle cx="{cx}" cy="{ly-3}" r="3.4" fill="{INK}"/>')
    elif kind=="b": o.append(f'<circle cx="{cx}" cy="{ly-3}" r="3.4" fill="#fff" stroke="{INK}" stroke-width="1.1"/>')
    else: ring(cx+1,ly-3,kind)
    o.append(f'<text x="{cx+10}" y="{ly}" font-size="8.5" fill="{G}">{l}</text>')
o.append(f'<text x="0" y="{H-6}" font-size="8" fill="{G}">Rows 01 to 04 are the strata of the visual. Counted from the project’s 209 sources and the text of its 34 cards.</text>')
o.append('</svg>'); open('docs/bias-d11-table.svg','w').write("\n".join(o))
