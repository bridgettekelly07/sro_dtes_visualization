"""The bias diagram for the closing section of the deck (docs/bias-d11.svg), 12 x 6.389 in (the live area).
A flow: the people of the rooms pass through two filters, the archive and the AI, to the map; the tool opens a
path round both. The numbers are counted:
- the archive: 7 of the project's 209 sources were made by residents (6 residents' groups, 1 oral history),
  as counted for scripts/build-archive-bias-svg.py from src/lib/data/sources.ts;
- the AI: the text of the 34 cards shown in the story, drafted with AI from those sources, counted by word on
  9 December 2026: no woman named, and no Indigenous person or nation named (Indigenous people appear once, as
  communities); residents they, their or them 22 times, we never.
The field of people and the lines are illustrative. Paired with the text version, docs/bias-d11-table.svg; a
version in strata is docs/bias-d11-strata.svg. Run: python3 scripts/build-bias-svg.py"""
import random
INK="#2b2b2b"; G="#8a8a86"; LG="#c9c9c4"; TEAL="#2f5d62"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
DOT='stroke-dasharray=".1 3.2" stroke-linecap="round"'
e=lambda s:s.replace("&","&amp;")
random.seed(7)
W,H=864,460
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="12in" height="6.389in" {F}>']
cap=lambda x,y,t,c=G,a="start": o.append(f'<text x="{x}" y="{y}" font-size="8.5" fill="{c}" letter-spacing="1.4" text-anchor="{a}">{t}</text>')
txt=lambda x,y,t,fs=9.5,c=INK,w="400",a="start": o.append(f'<text x="{x}" y="{y}" font-size="{fs}" font-weight="{w}" fill="{c}" text-anchor="{a}">{e(t)}</text>')

# the people of the rooms (illustrative)
people=[]
for i in range(11):
    for j in range(13):
        if random.random()<.82: people.append((22+i*12+random.uniform(-3,3), 92+j*12.5+random.uniform(-3,3)))
cap(20,24,"THE PEOPLE OF THE ROOMS")

# the archive: 209 sources, 7 made by residents
AX,AY,AS=250,92,6.6; cols,rws=11,19
own={(2,3),(8,5),(5,9),(1,12),(9,14),(4,16),(7,18)}
cap(AX,24,"THE ARCHIVE")
txt(AX,56,"7 of 209",22,INK,"700"); txt(AX,72,"sources made by residents",9.5,G)
for c,r in [(c,r) for r in range(rws) for c in range(cols)][:209]:
    x,y=AX+c*AS+3,AY+r*AS+3
    o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{2.6 if (c,r) in own else 1.4}" fill="{INK if (c,r) in own else LG}"/>')
ownpts=[(AX+c*AS+3,AY+r*AS+3) for c,r in sorted(own,key=lambda t:t[1])]

# the AI: the 34 cards
BX,BY,BS=478,92,13
cap(BX,24,"THE AI")
txt(BX,56,"0",22,INK,"700"); txt(BX+18,56,"women or Indigenous people",9.5,G); txt(BX,72,"named in the 34 cards",9.5,G)
cards=[(BX+(k%5)*BS+4,BY+(k//5)*BS+4) for k in range(34)]
for x,y in cards: o.append(f'<circle cx="{x}" cy="{y}" r="4" fill="#fff" stroke="{INK}" stroke-width="1"/>')
txt(BX,BY+7*BS+18,"“they” 22 times, “we” never",9.5,INK)

# the map: the story's line
MX=790
cap(MX+20,24,"THE MAP",INK,"end")
o.append(f'<line x1="{MX}" y1="{BY}" x2="{MX}" y2="300" stroke="{INK}" stroke-width="1" {DOT}/>')
for k in range(34): o.append(f'<circle cx="{MX}" cy="{BY+4+k*6.1:.1f}" r="2" fill="{INK}"/>')

# flow lines: many reach the archive, a few pass, the same few reach the map
for x,y in random.sample(people,26):
    ty=AY+random.uniform(0,rws*AS)
    o.append(f'<path d="M{x:.1f} {y:.1f}C{x+60:.1f} {y:.1f} {AX-50} {ty:.1f} {AX-4} {ty:.1f}" fill="none" stroke="{LG}" stroke-width=".6"/>')
for x,y in people: o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="2.4" fill="{G}"/>')
for k,(x,y) in enumerate(ownpts):
    cy=cards[k*5][1]
    o.append(f'<path d="M{x+3:.1f} {y:.1f}C{x+90:.1f} {y:.1f} {BX-70} {cy} {BX-2} {cy}" fill="none" stroke="{INK}" stroke-width=".7"/>')
    my=BY+20+k*28
    o.append(f'<path d="M{BX+4*BS+8} {cy}C{BX+4*BS+90} {cy} {MX-90} {my} {MX-4} {my}" fill="none" stroke="{INK}" stroke-width=".7"/>')

# what each filter does, in short
arch=["made by officials, the press, owners","starts the story at the mill","counts rooms, not who closed them","sees the neighbourhood as crisis","keeps what is digitized"]
ai=["calls residents “they”, itself “I”","takes men as the subject","fills a gap with an invented record","smooths sources into one version","finds what ranks online","labels people by how they look"]
for k,t in enumerate(arch): txt(AX,248+k*12.5,t,9,INK)
for k,t in enumerate(ai): txt(BX,248+k*12.5,t,9,INK)
o.append(f'<line x1="{AX}" y1="236" x2="{AX+150}" y2="236" stroke="{INK}" stroke-width=".6"/><line x1="{BX}" y1="236" x2="{BX+170}" y2="236" stroke="{INK}" stroke-width=".6"/>')

# the tool: a path round both filters
o.append(f'<path d="M80 262C80 372 140 384 260 384H620C720 384 {MX} 370 {MX} 306" fill="none" stroke="{TEAL}" stroke-width="1.6" {DOT}/>')
for x,y in ((MX+14,150),(MX+14,206),(MX+14,250),(MX+26,206),(MX+14,286)):
    o.append(f'<circle cx="{x}" cy="{y}" r="4.6" fill="#fff" stroke="{TEAL}" stroke-width="1.1" stroke-dasharray=".1 2.6" stroke-linecap="round"/><circle cx="{x}" cy="{y}" r="1.7" fill="{TEAL}"/>')
txt(260,374,"Add to the story",13,TEAL,"700")
for k,t in enumerate(["in your own words, not corrected","no one named from a face","its doubt shown, a span of years","a person decides"]): txt(260+k*150,402,t,9,TEAL)
txt(0,H-6,"The people and the lines are illustrative; the numbers are counted from the project’s sources and cards.",8,G)
o.append('</svg>'); open('docs/bias-d11.svg','w').write("\n".join(o))
