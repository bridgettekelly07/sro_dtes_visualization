"""The bias diagram for the closing section of the deck (docs/bias-d11.svg), 12 x 6.389 in (the live area).
Two registers. Above, a flow: the people of the rooms pass through two filters, the archive and the AI, to the
map. Below, four strata, each pairing a bias of the archive with its echo in the AI by an arc, and the tool's
answer on the teal path that runs round both (after the strata and arcs of an "Interpretation of Dreams" diagram). Every tally is counted:
- the archive: 7 of the project's 209 sources were made by residents (6 residents' groups, 1 oral history);
  24 of its 48 archive photographs and maps are from one collection, Major J. S. Matthews's
  (as counted for scripts/build-archive-bias-svg.py from src/lib/data/sources.ts);
- the AI: the text of the 34 cards shown in the story (src/lib/ask/corpus.ts less stops.ts hiddenStops), drafted
  with AI from those sources, counted by word on 9 December 2026: they, their or them 22 times, we never; men
  14 times (men, loggers, miners, seamen), women never; Indigenous people once, as communities, never by a
  nation's name; 21 passive verbs (are lost, are evicted, is demolished, were closed), none saying by whom;
  no resident quoted.
The field of people and the lines are illustrative. The table version is docs/bias-d11-table.svg
(scripts/build-bias-table-svg.py). Run: python3 scripts/build-bias-svg.py"""
import random
INK="#2b2b2b"; G="#8a8a86"; LG="#cfcfca"; TEAL="#2f5d62"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
DOT='stroke-dasharray=".1 3.2" stroke-linecap="round"'
e=lambda s:s.replace("&","&amp;")
random.seed(7)
W,H=864,460
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="12in" height="6.389in" {F}>']
def cap(x,y,t,c=G,a="start"): o.append(f'<text x="{x}" y="{y}" font-size="8" fill="{c}" letter-spacing="1.4" text-anchor="{a}">{t}</text>')
def txt(x,y,t,fs=9,c=INK,w="400",a="start"): o.append(f'<text x="{x}" y="{y}" font-size="{fs}" font-weight="{w}" fill="{c}" text-anchor="{a}">{e(t)}</text>')
def tally(x,y,n,c=INK,sp=5,r=1.8):
    for k in range(n): o.append(f'<circle cx="{x+k*sp:.1f}" cy="{y}" r="{r}" fill="{c}"/>')
def none(x,y,c=G): o.append(f'<circle cx="{x}" cy="{y}" r="2.6" fill="#fff" stroke="{c}" stroke-width=".8"/>')
def ring(x,y,st):
    c = TEAL if st!="no" else G
    o.append(f'<circle cx="{x}" cy="{y}" r="5.5" fill="#fff" stroke="{c}" stroke-width="1.1" stroke-dasharray=".1 2.6" stroke-linecap="round"/>')
    if st=="yes": o.append(f'<circle cx="{x}" cy="{y}" r="2.1" fill="{TEAL}"/>')

AX,AX2=232,400; BX,BX2=452,662; RX=852; MX=806; TOP,BOT=58,186
cap(20,24,"THE PEOPLE OF THE ROOMS"); cap(AX,24,"THE ARCHIVE"); cap(BX,24,"THE AI"); cap(MX,24,"THE MAP",INK,"middle")
txt(AX,38,"209 sources, by who made them",8.5,G); txt(BX,38,"34 cards, drafted with AI from the archive",8.5,G)
for x0,x1 in ((AX-10,AX2+6),(BX-10,BX2+6)):
    o.append(f'<rect x="{x0}" y="{TOP-8}" width="{x1-x0}" height="{BOT-TOP+16}" rx="6" fill="none" stroke="{INK}" stroke-width=".9" {DOT}/>')

# ---- above: the flow
people=[(24+i*12+random.uniform(-3,3),TOP+4+j*12+random.uniform(-3,3)) for i in range(10) for j in range(11) if random.random()<.82]
GX,GY,GS=AX+4,TOP+4,6.6; own={(2,2),(8,4),(5,7),(1,10),(9,12),(4,14),(7,16)}
for k in range(209):
    c,r=k%11,k//11; x,y=GX+c*GS*1.3,GY+r*GS
    o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{2.7 if (c,r) in own else 1.4}" fill="{INK if (c,r) in own else LG}"/>')
ownpts=sorted(((GX+c*GS*1.3,GY+r*GS) for c,r in own),key=lambda p:p[1])
cards=[(BX+4+(k%9)*22,TOP+18+(k//9)*28) for k in range(34)]
for x,y in cards: o.append(f'<circle cx="{x}" cy="{y}" r="4.2" fill="#fff" stroke="{INK}" stroke-width="1"/>')
o.append(f'<line x1="{MX}" y1="{TOP-8}" x2="{MX}" y2="{BOT+8}" stroke="{INK}" stroke-width="1" {DOT}/>')
for k in range(34): o.append(f'<circle cx="{MX}" cy="{TOP-4+k*4.1:.1f}" r="1.7" fill="{INK}"/>')
for (x,y) in random.sample(people,28):
    ty=TOP+random.uniform(0,BOT-TOP)
    o.append(f'<path d="M{x:.1f} {y:.1f}C{x+60:.1f} {y:.1f} {AX-70} {ty:.1f} {AX-16} {ty:.1f}" fill="none" stroke="{LG}" stroke-width=".6"/><circle cx="{AX-16}" cy="{ty:.1f}" r="1.6" fill="#fff" stroke="{G}" stroke-width=".6"/>')
for x,y in people: o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="2.3" fill="{G}"/>')
for k,(x,y) in enumerate(ownpts):
    cx,cy=cards[[0,9,18,27,10,19,28][k]]
    o.append(f'<path d="M{x+3:.1f} {y:.1f}C{x+60:.1f} {y:.1f} {BX-60} {cy} {cx-5} {cy}" fill="none" stroke="{INK}" stroke-width=".7"/>')
    my=TOP+8+k*18; sx=BX+4+8*22+6
    o.append(f'<path d="M{sx} {cy}C{sx+60} {cy} {MX-60} {my} {MX-4} {my}" fill="none" stroke="{INK}" stroke-width=".7"/>')
txt(20,BOT+22,"Most leave no record of their own; a few pass through both filters to the map.",8.5,G)

# ---- below: four strata, each a bias of the archive and its echo in the AI
S0,SH=232,40
strata=[
 ("WHO SPEAKS",("sources made by residents",7,"of 209"),[("“they”",22),("“we”",0)],("“I” and “we”: in your own words","yes")),
 ("WHO IS SEEN",("photographs from one collector",24,"of 48"),[("men",14),("women",0)],("no one named from a face","yes")),
 ("WHO ACTS",("counts rooms, not who closed them",None,"13,412 \u2192 3,305"),[("lost, evicted, closed",21),("by whom",0)],("not yet: the cards should name them","no")),
 ("WHO WAS HERE",("the record starts at the mill",None,"1865"),[("Indigenous people",1),("nations named",0)],("anyone can add what is missing","partly")),
]
o.append(f'<line x1="0" y1="{S0-22}" x2="{W}" y2="{S0-22}" stroke="{INK}" stroke-width=".6"/>')
for i,(lab,(at,an,aof),ai,(tt,st)) in enumerate(strata):
    y=S0+i*SH
    if i: o.append(f'<line x1="0" y1="{y-16}" x2="{RX-14}" y2="{y-16}" stroke="{G}" stroke-width=".5" {DOT}/>')
    cap(0,y+3,f"0{i+1}",G); cap(20,y+3,lab,INK)
    # archive
    txt(AX,y,at,9,INK)
    if an: tally(AX+2,y+12,an); txt(AX2+2,y+15,f"{an} {aof}",9,INK,"700","end")
    else: txt(AX2+2,y+15,aof,9,INK,"700","end")
    ax,ay=AX2+10,y+6
    o.append(f'<circle cx="{ax}" cy="{ay}" r="3.4" fill="{INK}"/>')
    # the AI
    (a1,n1),(a2,n2)=ai
    txt(BX,y,a1,9,INK); tally(BX+2,y+11,n1); txt(BX2+2,y,f"{n1}",9,INK,"700","end")
    txt(BX,y+24,a2,9,G); txt(BX2+2,y+24,f"{n2}",9,INK,"700","end")
    bx,by=BX-14,y+6
    o.append(f'<circle cx="{bx}" cy="{by}" r="3.4" fill="#fff" stroke="{INK}" stroke-width="1.1"/>')
    o.append(f'<path d="M{ax} {ay}Q{(ax+bx)/2} {ay-30} {bx} {by}" fill="none" stroke="{INK}" stroke-width=".8"/>')
    # the tool, on the teal path
    ring(RX,y+6,st); txt(RX-12,y+9,tt,9,TEAL if st!="no" else G,"400","end")

# the tool's path: from the people, under everything, up the right edge to the map
yB=S0+4*SH-2
o.append(f'<path d="M84 {BOT+30}V{yB-10}Q84 {yB} 100 {yB}H{RX-14}Q{RX} {yB} {RX} {yB-14}V{BOT-10}Q{RX} {BOT-30} {MX+6} {BOT-36}" fill="none" stroke="{TEAL}" stroke-width="1.6" {DOT}/>')
txt(100,yB-6,"Add to the story",12,TEAL,"700")
for x,y in ((MX+14,TOP+30),(MX+14,TOP+70),(MX+24,TOP+70),(MX+14,TOP+104)):
    o.append(f'<circle cx="{x}" cy="{y}" r="4.2" fill="#fff" stroke="{TEAL}" stroke-width="1.1" stroke-dasharray=".1 2.6" stroke-linecap="round"/><circle cx="{x}" cy="{y}" r="1.6" fill="{TEAL}"/>')
lx=0; ly=H-24
for dx,kind,l in ((0,"a","a bias of the archive"),(118,"b","its echo in the AI"),(222,"yes","the tool answers it"),(330,"partly","in part"),(386,"no","not yet")):
    cx=lx+dx+4
    if kind=="a": o.append(f'<circle cx="{cx}" cy="{ly-3}" r="3.4" fill="{INK}"/>')
    elif kind=="b": o.append(f'<circle cx="{cx}" cy="{ly-3}" r="3.4" fill="#fff" stroke="{INK}" stroke-width="1.1"/>')
    else: ring(cx+1,ly-3,kind)
    txt(cx+10,ly,l,8.5,G)
txt(0,H-6,"Counted from the project’s 209 sources and the text of its 34 cards. The people and the lines above are illustrative.",8,G)
o.append('</svg>'); open('docs/bias-d11-strata.svg','w').write("\n".join(o))
