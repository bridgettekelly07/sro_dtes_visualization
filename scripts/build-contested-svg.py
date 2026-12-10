"""The SRO as a contested space, for the presentation deck (docs/contested-d8.svg): the same room, and what
each party has made of it, grouped by who is doing the framing. Sized to the deck's live area,
12 x 6.389 in. The site's conventions: circles on dotted lines, DIN 2014, red only for the hotel room.
Each framing is taken from a card's text. "The wider city" is the project's own name for whoever the
Skid Road card means by "becomes known as". Run: python3 scripts/build-contested-svg.py"""
import math
groups=[
 ("Owners",[("A room for travellers","1900 to 1914"),("A bed for visitors","1986")]),
 ("The wider city",[("Skid Road","1950s")]),
 ("The Province",[("Public housing","2007")]),
 ("The City",[("A fire hazard","1974 to 1976"),("A room to protect","2003")]),
 ("Tenants",[("A home","1940s")]),
]
W,H=864,460; CX,CY,R=432,205,140
INK="#2b2b2b"; G="#8a8a86"; RED="#8e4233"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
e=lambda s:s.replace("&","&amp;")
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="12in" height="6.389in" {F}>']
o.append(f'<circle cx="{CX}" cy="{CY}" r="{R}" fill="none" stroke="{INK}" stroke-width="1" stroke-dasharray=".1 4" stroke-linecap="round"/>')
n=len(groups)
for i,(who,frames) in enumerate(groups):
    a=math.radians(-90+(i+.5)*360/n); c,s=math.cos(a),math.sin(a)
    px,py=CX+R*c,CY+R*s
    o.append(f'<line x1="{CX+64*c:.1f}" y1="{CY+64*s:.1f}" x2="{px:.1f}" y2="{py:.1f}" stroke="{G}" stroke-width=".6" stroke-dasharray=".1 3" stroke-linecap="round"/>')
    o.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="6" fill="{INK}"/>')
    if abs(c)<.2: anchor,tx,ty="middle",px,py+24
    elif c>0: anchor,tx,ty="start",px+16,py+3-(len(frames)*19)/2
    else: anchor,tx,ty="end",px-16,py+3-(len(frames)*19)/2
    o.append(f'<text x="{tx:.1f}" y="{ty:.1f}" text-anchor="{anchor}" font-size="8.5" fill="{G}" letter-spacing="1.4">{e(who.upper())}</text>')
    for j,(name,when) in enumerate(frames):
        y=ty+19+j*19
        if anchor=="end": o.append(f'<text x="{tx:.1f}" y="{y:.1f}" text-anchor="end" font-size="15" font-weight="700" fill="{INK}"><tspan font-size="8.5" font-weight="400" fill="{G}">{when}</tspan><tspan dx="7">{e(name)}</tspan></text>')
        else: o.append(f'<text x="{tx:.1f}" y="{y:.1f}" text-anchor="{anchor}" font-size="15" font-weight="700" fill="{INK}">{e(name)}<tspan dx="7" font-size="8.5" font-weight="400" fill="{G}">{when}</tspan></text>')
# the room in plan: about 10 by 10 feet, as the City describes a typical SRO room, with a hot plate and no
# bathroom. Where the door, window, bed and table sit is this drawing's own arrangement, not a survey.
h=39; L,T,Rt,B=CX-h,CY-h,CX+h,CY+h; d0,d1=L+8,L+29; w0,w1=CX-15,CX+15
wall=f'stroke="{RED}" stroke-width="3" stroke-linecap="square" fill="none"'
o.append(f'<rect x="{L}" y="{T}" width="{2*h}" height="{2*h}" fill="#fff"/>')
o.append(f'<path d="M{w0} {T}H{L}V{B}H{d0}M{d1} {B}H{Rt}V{T}H{w1}" {wall}/>')
o.append(f'<path d="M{w0} {T-1.2}H{w1}M{w0} {T+1.2}H{w1}" stroke="{RED}" stroke-width=".7" fill="none"/>')                 # window
o.append(f'<path d="M{d0} {B}V{B-21}" stroke="{INK}" stroke-width=".9" fill="none"/>')                                      # door leaf
o.append(f'<path d="M{d0} {B-21}A21 21 0 0 1 {d1} {B}" stroke="{INK}" stroke-width=".6" stroke-dasharray=".1 2.4" stroke-linecap="round" fill="none"/>')
thin=f'stroke="{INK}" stroke-width=".7" fill="#fff"'
o.append(f'<rect x="{Rt-29}" y="{T+5}" width="25" height="49" {thin}/><rect x="{Rt-26}" y="{T+8}" width="19" height="10" rx="2" {thin}/>')  # bed
o.append(f'<rect x="{L+5}" y="{T+5}" width="18" height="13" {thin}/><circle cx="{L+11}" cy="{T+11.5}" r="3.6" {thin}/><circle cx="{L+11}" cy="{T+11.5}" r="1.6" {thin}/>')  # table, hot plate
o.append(f'<rect x="{L+9}" y="{T+22}" width="9" height="9" {thin}/>')                                                        # chair
o.append(f'<text x="{CX}" y="{B+15}" text-anchor="middle" font-size="7.5" fill="{G}" letter-spacing="1">THE SAME ROOM, ABOUT 10 × 10 FT</text>')
o.append('</svg>')
open('docs/contested-d8.svg','w').write("\n".join(o))
