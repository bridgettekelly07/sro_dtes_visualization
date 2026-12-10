"""The archive as a narrative, for the presentation deck (docs/archive-bias-d10.svg): the project's 209
sources, one circle each, by who made them. Counted from src/lib/data/sources.ts by its `kind` field.
The 62 'community' sources are split here into six by residents' and neighbourhood groups (the Women's
Memorial March Committee twice, the Carnegie Community Action Project, the Downtown Eastside Women's
Centre, the Downtown Eastside Residents Association, the Strathcona Residents Association) and 56 others;
that split is the project's own judgment. Sized to the deck's live area, 12 x 6.389 in.
Run: python3 scripts/build-archive-bias-svg.py"""
import re,collections
src=open('src/lib/data/sources.ts').read()
blocks=re.split(r"\n  \{\n",src)[1:]
kind=lambda b:re.search(r"kind: ['\"]?([^'\",]+)",b).group(1)
auth=lambda b:re.search(r"author: (['\"])(.*?)\1,\n",b).group(2)
n=collections.Counter(kind(b) for b in blocks)
own=("Memorial March","Carnegie Community Action","Downtown Eastside Women","Downtown Eastside Residents","Strathcona Residents")
res=sum(1 for b in blocks if kind(b)=='community' and any(o in auth(b) for o in own))
mat=sum(1 for b in blocks if kind(b)=='archive' and 'Matthews' in auth(b))
assert sum(n.values())==209 and res==6, (n,res)
rows=[
 (n['community']-res,"The press, heritage groups and other websites",0,""),
 (n['primary-record'],"Official records, surveys and insurance maps",0,""),
 (n['archive'],"Archive photographs and maps",mat,f"{mat} from one collection, Major J. S. Matthews"),
 (n['scholarship'],"Scholarship and reference works",0,""),
 (n['dataset'],"Datasets",0,""),
 (res,"Residents’ and neighbourhood groups",0,""),
 (n['oral-history'],"Oral history",0,""),
]
W,H=864,460; X=330; STEP=9.2; R=3.1
INK="#2b2b2b"; G="#8a8a86"; TEAL="#2f5d62"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
e=lambda s:s.replace("&","&amp;")
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="12in" height="6.389in" {F}>']
o.append(f'<text x="0" y="12" font-size="8" fill="{G}" letter-spacing="1.2">{sum(r[0] for r in rows)} SOURCES, ONE CIRCLE EACH, BY WHO MADE THEM</text>')
y=52; RH=46
for count,name,ring,note in rows:
    o.append(f'<text x="44" y="{y+7}" text-anchor="end" font-size="22" font-weight="700" fill="{INK}">{count}</text>')
    o.append(f'<text x="56" y="{y+4}" font-size="11" fill="{INK}">{e(name)}</text>')
    o.append(f'<line x1="{X-14}" y1="{y}" x2="{X+56*STEP:.1f}" y2="{y}" stroke="{G}" stroke-width=".4" stroke-dasharray=".1 3" stroke-linecap="round" opacity=".7"/>')
    for i in range(count):
        cx=X+i*STEP
        if i<ring: o.append(f'<circle cx="{cx:.1f}" cy="{y}" r="{R}" fill="#fff" stroke="{INK}" stroke-width=".9"/>')
        else: o.append(f'<circle cx="{cx:.1f}" cy="{y}" r="{R}" fill="{INK}" stroke="#fff" stroke-width=".8"/>')
    if note: o.append(f'<text x="{X-3}" y="{y+15}" font-size="8" fill="{G}">{e(note)}</text>')
    y+=RH
# what the tool is built to receive: the site's sign for an addition, a dotted ring
y+=6
o.append(f'<line x1="0" y1="{y-28}" x2="{W}" y2="{y-28}" stroke="{TEAL}" stroke-width=".8" stroke-dasharray=".1 4" stroke-linecap="round"/>')
o.append(f'<text x="56" y="{y+4}" font-size="11" fill="{TEAL}">Added to the story, by the people who hold it</text>')
for i in range(24):
    o.append(f'<circle cx="{X+i*STEP*1.5:.1f}" cy="{y}" r="4.2" fill="none" stroke="{TEAL}" stroke-width="1" stroke-dasharray=".1 2.4" stroke-linecap="round"/>')
o.append('</svg>')
open('docs/archive-bias-d10.svg','w').write("\n".join(o))
print([r[0] for r in rows], y)
