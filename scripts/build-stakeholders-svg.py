"""A study, in the drawing of the collective memory diagram (docs/collective-d9.svg): who might add to the story,
and where on its line their memories would gather.

docs/stakeholders/s1-*.svg ... s7-*.svg   one stakeholder each, 12 x 4 in
docs/stakeholders/sheet.svg               all seven, and together, 12 x 6.389 in (the deck's live area)

The chapters and cards are the site's own (7 chapters, 34 cards, in story order; years from src/lib/data/chapters.ts).
Everything else is speculation, stated here as assumptions:
- The stakeholders are kinds of groups, not named organizations; none has been asked.
- Where each would add is a guess from what each chapter covers: a weight of 0 to 3 per chapter.
- The number of memories per card is drawn at random around that weight (seeded, so it redraws the same).
- Host Nations would add a chapter before the mill; the story starts in 1865, on land already lived on.
Run: python3 scripts/build-stakeholders-svg.py"""
import os, random
INK="#2b2b2b"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
DOT='stroke-dasharray=".1 4" stroke-linecap="round"'
e=lambda s:s.replace("&","&amp;").replace("'","’")

CH=[("Mill and terminus",5),("The hotel boom",4),("Neighbours and exclusion",5),("The centre moves west",5),
    ("Naming the Downtown Eastside",5),("Compounding crises",3),("Speculation and loss",7)]
BEFORE=("Before the mill",3)   # the added chapter, ahead of chapter 1, for the Host Nations only

# name, what they would bring, weight per chapter 1-7, adds the chapter before the mill
S=[("Residents’ and tenants’ associations","the naming, the organizing, the rooms now",[0,0,1,2,3,3,3],0),
   ("A historical society","the founding decades, from records",[3,3,2,1,0,0,0],0),
   ("Chinese Canadian community groups","Chinatown, exclusion, the freeway fight",[1,2,3,3,1,0,2],0),
   ("Japanese Canadian community groups","Paueru Gai, and 1942",[0,1,3,1,1,0,1],0),
   ("Black community groups","Hogan’s Alley and the viaducts",[0,1,3,3,0,0,2],0),
   ("Host Nations and urban Indigenous organizations","before the mill, and the years since",[2,1,1,1,2,3,3],1),
   ("Women’s organizations","the women the cards never name",[0,1,1,1,2,3,3],0)]
# real groups in each category, as examples; none has been asked (sources in docs/stakeholders/groups.md)
G=[["Carnegie Community Action Project","DTES SRO Collaborative","Downtown Eastside Residents Association (1973–c.2010)"],
   ["Vancouver Historical Society","Vancouver Heritage Foundation"],
   ["Chinese Canadian Historical Society of BC","Chinatown Concern Group","Youth Collaborative for Chinatown","hua foundation"],
   ["Vancouver Japanese Language School and Japanese Hall","Nikkei National Museum","Powell Street Festival Society"],
   ["Hogan’s Alley Society"],
   ["Musqueam, Squamish and Tsleil-Waututh Nations","Culture Saves Lives","Aboriginal Front Door Society","Vancouver Aboriginal Friendship Centre"],
   ["Women’s Memorial March Committee","Downtown Eastside Women’s Centre","Atira Women’s Resource Society","WISH Drop-In Centre Society"]]
def wrap(items,chars):
    lines=[]; cur=""
    for it in items:
        t=(cur+" · "+it) if cur else it
        if cur and len(t)>chars: lines.append(cur); cur=it
        else: cur=t
    return lines+[cur]
SLUG=["residents","historical-society","chinese-canadian","japanese-canadian","black-community","indigenous","womens"]

def counts(w,seed,cards):
    r=random.Random(seed)
    return [0 if w==0 and r.random()<.75 else max(0,round(w*2.2+r.uniform(-1.6,1.6))) for _ in range(cards)]

def stake_counts(i):
    name,_,ws,before=S[i]; out=[]
    if before: out.append(counts(3,i*100+99,BEFORE[1]))
    else: out.append(None)
    for c,(_,n) in enumerate(CH): out.append(counts(ws[c],i*100+c,n))
    return out

def ring(x,y,r=3.8,dot=1.3,sw=.9,gap=2.3):
    return (f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="#fff" stroke="{INK}" stroke-width="{sw}" stroke-dasharray=".1 {gap}" stroke-linecap="round"/>'
            f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{dot}" fill="{INK}"/>')

def slots(x0,x1):
    """x of every chapter mark and card, with the added chapter's slot first."""
    seq=[("before",None)]+[("ch",c) for c in range(len(CH))]
    n=sum((BEFORE[1] if k=="before" else CH[c][1])+1 for k,c in seq); step=(x1-x0)/(n-1)
    out=[]; k=0
    for kind,c in seq:
        cards=BEFORE[1] if kind=="before" else CH[c][1]
        out.append((kind,c,x0+k*step,[x0+(k+1+j)*step for j in range(cards)])); k+=cards+1
    return out,step

def line_row(o,marks,sl,data,LY,sp,rr,dot,big,small,show_before):
    """one stakeholder's line: chapter marks, cards, memories stacked."""
    xs=[s for s in sl if s[0]=="ch" or show_before]
    x_start=xs[0][2]; x_end=sl[-1][3][-1]
    o.append(f'<line x1="{x_start:.1f}" y1="{LY}" x2="{x_end:.1f}" y2="{LY}" stroke="{INK}" stroke-width="1" {DOT}/>')
    for (kind,c,x0,cxs),cn in zip(sl,data):
        if kind=="before" and not show_before: continue
        if kind=="before":
            marks.append(ring(x0,LY,big+1.6,big*.55,1.2,2.6))
            for cx in cxs: marks.append(ring(cx,LY,small+1.2,small*.6,.9,2.3))
        else:
            marks.append(f'<circle cx="{x0:.1f}" cy="{LY}" r="{big}" fill="{INK}"/>')
            for cx in cxs: marks.append(f'<circle cx="{cx:.1f}" cy="{LY}" r="{small}" fill="{INK}"/>')
        for cx,m in zip(cxs,cn):
            for a in range(m):
                y=LY-sp*1.2-a*sp
                o.append(ring(cx,y,rr,dot) if rr>3 else f'<circle cx="{cx:.1f}" cy="{y:.1f}" r="{rr}" fill="{INK}"/>')   # at sheet size, a plain dot

def labels(o,sl,step,LY,show_before,size=1):
    for kind,c,x0,cxs in sl:
        if kind=="before" and not show_before: continue
        lab="ADDED" if kind=="before" else f"CHAPTER {c+1}"
        name=BEFORE[0] if kind=="before" else CH[c][0]
        o.append(f'<text x="{x0-4:.1f}" y="{LY+20*size:.1f}" font-size="{7.5*size}" font-weight="200" fill="{INK}" letter-spacing="1">{lab}</text>')
        words=name.split(); lines=[]; cur=""
        for w in words:
            if cur and (len(cur)+1+len(w))*5.2*size>(len(cxs)+1)*step-6: lines.append(cur); cur=w
            else: cur=(cur+" "+w).strip()
        for j,l in enumerate(lines+[cur]):
            o.append(f'<text x="{x0-4:.1f}" y="{LY+(33+j*11)*size:.1f}" font-size="{9.5*size}" font-weight="600" fill="{INK}">{e(l)}</text>')

os.makedirs("docs/stakeholders",exist_ok=True)

# ---- one stakeholder each, at the size of the collective memory diagram
for i,(name,sub,ws,before) in enumerate(S):
    W,H=864,288; LY=236
    sl,step=slots(10,850)
    o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="12in" height="4in" {F}>']
    o.append(f'<text x="0" y="16" font-size="15" font-weight="600" fill="{INK}">{e(name)}</text>')
    o.append(f'<text x="0" y="32" font-size="10" font-weight="200" fill="{INK}">{e(sub)}</text>')
    for j,l in enumerate(wrap(G[i],130)):
        o.append(f'<text x="0" y="{50+j*12}" font-size="8.5" font-weight="200" fill="{INK}">{"e.g.  " if j==0 else ""}{e(l)}</text>')
    marks=[]
    line_row(o,marks,sl,stake_counts(i),LY,11,3.8,1.3,4.4,2,True if before else False)
    o+=marks; labels(o,sl,step,LY,bool(before))
    o.append('</svg>')
    open(f"docs/stakeholders/s{i+1}-{SLUG[i]}.svg","w").write("\n".join(o))

# ---- the sheet: all seven on one page, and together at the foot
W,H=864,460; X0,X1=196,858
sl,step=slots(X0,X1)
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="12in" height="6.389in" {F}>']
RH=44; top=40
all_data=[stake_counts(i) for i in range(len(S))]
for i,(name,sub,ws,before) in enumerate(S):
    LY=top+i*RH; marks=[]
    line_row(o,marks,sl,all_data[i],LY,4.2,1.25,0,2.6,1.2,bool(before))
    o+=marks
    o.append(f'<text x="0" y="{LY-6}" font-size="8.5" font-weight="600" fill="{INK}">{e(name)}</text>')
    o.append(f'<text x="0" y="{LY+4}" font-size="7.5" font-weight="200" fill="{INK}">{e(sub)}</text>')
    for j,l in enumerate(wrap(G[i],76)):
        o.append(f'<text x="0" y="{LY+12.5+j*6.8}" font-size="5.2" font-weight="200" fill="{INK}">{e(l)}</text>')
# together: every memory, each card's stack the sum of the seven
LY=top+len(S)*RH+48; marks=[]
tot=[None if all(d[k] is None for d in all_data) else [sum((d[k] or [0]*len(c))[j] for d in all_data) for j in range(len(c))]
     for k,c in enumerate([x for x in all_data[5]])]
line_row(o,marks,sl,tot,LY,2.3,.95,0,3.2,1.5,True)
o+=marks
o.append(f'<text x="0" y="{LY-6}" font-size="10" font-weight="600" fill="{INK}">Together</text>')
o.append(f'<text x="0" y="{LY+5}" font-size="7.5" font-weight="200" fill="{INK}">every memory, on one line</text>')
labels(o,sl,step,LY,True,.85)
o.append('</svg>')
open("docs/stakeholders/sheet.svg","w").write("\n".join(o))
print("ok", [sum(sum(x) for x in d if x) for d in all_data], max(max(t) for t in tot if t))
