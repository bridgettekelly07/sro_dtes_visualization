"""Two drawings for the deck's tool section, in the site's conventions (circles, dotted lines, DIN 2014).
docs/addition-flow-d6.svg  How an addition is read: five steps in two lanes, 12 x 5 in.
docs/collective-d9.svg     Toward a collective memory: the story's line with additions gathering, 12 x 4 in.
In D9 the chapters and cards are the site's own (7 and 34, in story order); the additions are illustrative.
Run: python3 scripts/build-tool-diagrams-svg.py"""
INK="#2b2b2b"; G="#8a8a86"; TEAL="#2f5d62"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
DOT='stroke-dasharray=".1 4" stroke-linecap="round"'
e=lambda s:s.replace("&","&amp;")

# ---- D6: three lanes, six steps, one line each; a loop where the person changes what the AI proposed.
# What each step does is as the site does it (server/study.ts, src/lib/study).
W,H=864,360; YU,YA,YP=118,212,300; GR="#b9b9b4"
steps=[(100,YU,"You add","a photograph, map, document or story","you","1"),
       (262,YA,"It reads","its lettering, buildings and record","ai","2"),
       (432,YA,"It proposes","years, a place, a card, its doubt","ai","3"),
       (560,YP,"The project places it","from its own list, not the AI","proj","4"),
       (680,YU,"You decide","agree, or change it","you","5"),
       (812,YU,"Added to the map","marked: not yet reviewed","map","")]
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="12in" height="5in" {F}>']
for y in (166,258): o.append(f'<line x1="0" y1="{y}" x2="{W}" y2="{y}" stroke="{G}" stroke-width=".5" {DOT}/>')
for y,t in ((YU,"YOU"),(YA,"THE AI"),(YP,"THE PROJECT")): o.append(f'<text x="0" y="{y+3}" font-size="8.5" fill="{G}" letter-spacing="1.4">{t}</text>')
o.append('<polyline fill="none" stroke="%s" stroke-width="1.3" %s points="%s"/>'%(INK,DOT," ".join(f"{x},{y}" for x,y,*_ in steps)))
# the loop: the person changes what the AI proposed
lx0,ly0,lx1,ly1=668,126,446,202
o.append(f'<path d="M{lx0} {ly0}Q{600} {150} {lx1+10} {ly1-4}" fill="none" stroke="{INK}" stroke-width="1.1"/>')
o.append(f'<path d="M{lx1+3} {ly1-1}l9 -6l-1 9z" fill="{INK}"/>')
o.append(f'<text x="540" y="146" text-anchor="end" font-size="9" fill="{INK}" font-style="italic">change the year or place</text>')
for x,y,t,line,who,n in steps:
    if who=="you": o.append(f'<circle cx="{x}" cy="{y}" r="13" fill="{INK}"/><text x="{x}" y="{y+4.5}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">{n}</text>')
    elif who=="ai": o.append(f'<circle cx="{x}" cy="{y}" r="13" fill="#fff" stroke="{INK}" stroke-width="1.3"/><text x="{x}" y="{y+4.5}" text-anchor="middle" font-size="13" font-weight="700" fill="{INK}">{n}</text>')
    elif who=="proj": o.append(f'<circle cx="{x}" cy="{y}" r="13" fill="{GR}"/><text x="{x}" y="{y+4.5}" text-anchor="middle" font-size="13" font-weight="700" fill="{INK}">{n}</text>')
    else: o.append(f'<circle cx="{x}" cy="{y}" r="15" fill="#fff" stroke="{TEAL}" stroke-width="1.4" stroke-dasharray=".1 3.2" stroke-linecap="round"/><circle cx="{x}" cy="{y}" r="5" fill="{TEAL}"/>')
    col = TEAL if who=="map" else INK
    if who=="proj": tx,ty,anc=x+24,y-2,"start"
    elif y==YU: tx,ty,anc=(W if who=="map" else x),y-40,("end" if who=="map" else "middle")
    else: tx,ty,anc=x,y+34,"middle"
    o.append(f'<text x="{tx}" y="{ty}" text-anchor="{anc}" font-size="15" font-weight="700" fill="{col}">{e(t)}</text>')
    o.append(f'<text x="{tx}" y="{ty+15}" text-anchor="{anc}" font-size="10" fill="{INK}">{e(line)}</text>')
o.append(f'<text x="0" y="{H-6}" font-size="10" fill="{INK}">The AI never gives coordinates. Nothing goes on the map until you add it.</text>')
lx=W-330
for dx,kind,lab in ((0,"you","a person"),(62,"ai","the AI"),(116,"proj","the project’s own data"),(226,"map","an addition")):
    cx=lx+dx
    if kind=="you": o.append(f'<circle cx="{cx}" cy="{H-9}" r="5" fill="{INK}"/>')
    elif kind=="ai": o.append(f'<circle cx="{cx}" cy="{H-9}" r="5" fill="#fff" stroke="{INK}" stroke-width="1.1"/>')
    elif kind=="proj": o.append(f'<circle cx="{cx}" cy="{H-9}" r="5" fill="{GR}"/>')
    else: o.append(f'<circle cx="{cx}" cy="{H-9}" r="5.5" fill="none" stroke="{TEAL}" stroke-width="1.1" stroke-dasharray=".1 2.6" stroke-linecap="round"/>')
    o.append(f'<text x="{cx+10}" y="{H-6}" font-size="8.5" fill="{G}">{e(lab)}</text>')
o.append('</svg>'); open('docs/addition-flow-d6.svg','w').write("\n".join(o))

# ---- D9: the story's line, with memories gathering above its cards, and a chapter made of them on the line itself.
# The chapters and cards are the site's own (7 and 34, in story order); the memories and the added chapter are illustrative.
W,H=864,288; LY=236; XA,XB=10,850
chapters=[("Mill and terminus",5),("The hotel boom",4),("Neighbours and exclusion",5),("ADDED","From memories",3),("The centre moves west",5),("Naming the Downtown Eastside",5),("Compounding crises",3),("Speculation and loss",7)]
added=[1,2,0,3,2, 2,6,4,3, 5,4,7,6,8, 4,5,3, 6,5,2,4,5, 3,2,4,3,6, 4,7,3, 3,5,2,4,6,5,3]   # illustrative
cnt=lambda c: c[2] if c[0]=="ADDED" else c[1]
n=sum(cnt(c)+1 for c in chapters); step=(XB-XA)/(n-1)
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="12in" height="4in" {F}>']
o.append(f'<line x1="{XA}" y1="{LY}" x2="{XB}" y2="{LY}" stroke="{INK}" stroke-width="1" {DOT}/>')
ring=lambda x,y,r=3.8,dot=1.3: f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="#fff" stroke="{INK}" stroke-width=".9" stroke-dasharray=".1 2.3" stroke-linecap="round"/><circle cx="{x:.1f}" cy="{y:.1f}" r="{dot}" fill="{INK}"/>'
k=0; ci=0; num=0; marks=[]
for c in chapters:
    isadd=c[0]=="ADDED"; name=c[1] if isadd else c[0]; cards=cnt(c)
    x0=XA+k*step
    if isadd:
        marks.append(f'<circle cx="{x0:.1f}" cy="{LY}" r="6" fill="#fff" stroke="{INK}" stroke-width="1.2" stroke-dasharray=".1 2.6" stroke-linecap="round"/><circle cx="{x0:.1f}" cy="{LY}" r="2.4" fill="{INK}"/>')
        label="ADDED"
    else:
        num+=1; marks.append(f'<circle cx="{x0:.1f}" cy="{LY}" r="4.4" fill="{INK}"/>'); label=f"CHAPTER {num}"
    o.append(f'<text x="{x0-4:.1f}" y="{LY+20}" font-size="7.5" font-weight="200" fill="{INK}" letter-spacing="1">{label}</text>')
    words=name.split(); lines=[]; cur=""
    for w in words:
        if cur and (len(cur)+1+len(w))*5.2>(cards+1)*step-6: lines.append(cur); cur=w
        else: cur=(cur+" "+w).strip()
    for j,l in enumerate(lines+[cur]): o.append(f'<text x="{x0-4:.1f}" y="{LY+33+j*11}" font-size="9.5" font-weight="600" fill="{INK}">{e(l)}</text>')
    for j in range(cards):
        cx=XA+(k+1+j)*step
        marks.append(ring(cx,LY,3.2,1.2) if isadd else f'<circle cx="{cx:.1f}" cy="{LY}" r="2" fill="{INK}"/>')
        for a in range(added[ci]): o.append(ring(cx,LY-13-a*11))
        ci+=1
    k+=cards+1
o+=marks
o.append('</svg>'); open('docs/collective-d9.svg','w').write("\n".join(o))
print(len(added), ci)
