"""The logic of an addition, drawn to fill a 10 x 7.5 in slide under its title (9.5 x 5.6 in): the five steps in three
lanes as in docs/addition-flow-d6.svg, scaled up to fill the frame. Writes docs/logic-d6b.svg (images linked), .html, and with Chrome .png and .pdf
(the dev server must be running). Run: python3 scripts/build-logic-svg.py"""
import os, subprocess
INK="#2b2b2b"; G="#8a8a86"; GR="#b9b9b4"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
DOT='stroke-dasharray=".1 4" stroke-linecap="round"'
W,H=684,403; YU,YA,YP=92,214,330; X=[70,200,330,446,560,654]
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="9.5in" height="5.6in" {F}>']
for y in (153,272): o.append(f'<line x1="0" y1="{y}" x2="{W}" y2="{y}" stroke="{G}" stroke-width=".5" {DOT}/>')
for y,t in ((YU,"USER"),(YA,"THE AI"),(YP,"THE PROJECT")): o.append(f'<text x="0" y="{y+3}" font-size="9" fill="{G}" letter-spacing="1.6">{t}</text>')
pts=[(X[0],YU),(X[1],YA),(X[2],YA),(X[3],YP),(X[4],YU),(X[5],YU)]
o.append('<polyline fill="none" stroke="%s" stroke-width="1.5" %s points="%s"/>'%(INK,DOT," ".join(f"{x},{y}" for x,y in pts)))
# the loop: the person changes what the AI proposed
o.append(f'<polyline fill="none" stroke="{INK}" stroke-width=".9" stroke-dasharray=".1 3" stroke-linecap="round" points="{X[4]-19},{YU} {X[2]},{YU} {X[2]},{YA-27}"/>')
o.append(f'<path d="M{X[2]-4.5} {YA-28}h9l-4.5 8z" fill="{INK}"/>')
o.append(f'<text x="{(X[2]+X[4])/2+10}" y="{YU-8}" text-anchor="middle" font-size="10" font-style="italic" fill="{INK}">change the year or place</text>')
steps=[("you add",["a photograph, map,","document or story"],"you"),("it reads",["its lettering, buildings","and record"],"ai"),
       ("it proposes",["years, a place, a card,","its doubts"],"ai"),("the project places it",["from its own list,","not the AI"],"proj"),
       ("you decide",["agree, or change it"],"you"),("added to map",["marked: not yet reviewed"],"map")]
for i,((t,lines,who),(x,y)) in enumerate(zip(steps,pts)):
    n=i+1
    if who=="you": o.append(f'<circle cx="{x}" cy="{y}" r="17" fill="{INK}"/><text x="{x}" y="{y+6}" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">{n}</text>')
    elif who=="ai": o.append(f'<circle cx="{x}" cy="{y}" r="17" fill="#fff" stroke="{INK}" stroke-width="1.2"/><text x="{x}" y="{y+6}" text-anchor="middle" font-size="17" font-weight="700" fill="{INK}">{n}</text>')
    elif who=="proj": o.append(f'<circle cx="{x}" cy="{y}" r="17" fill="{GR}"/><text x="{x}" y="{y+6}" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">{n}</text>')
    else: o.append(f'<circle cx="{x}" cy="{y}" r="19" fill="#fff" stroke="{INK}" stroke-width="1.3" stroke-dasharray=".1 3" stroke-linecap="round"/><circle cx="{x}" cy="{y}" r="6.5" fill="{INK}"/>')
    if who=="proj": tx,ty,anc=x+28,y-2,"start"
    elif i==2: tx,ty,anc=x+26,y-30,"start"      # "it proposes" sits above right, clear of the line down to step 4
    elif who=="ai": tx,ty,anc=x-17,y+42,"start"
    elif who=="map": tx,ty,anc=W,y-50,"end"
    elif i==0: tx,ty,anc=x-17,y-50,"start"
    else: tx,ty,anc=x+6,y+42,"start"       # "you decide" sits under its mark, clear of the loop
    o.append(f'<text x="{tx}" y="{ty}" text-anchor="{anc}" font-size="16" font-weight="700" fill="{INK}">{t}</text>')
    for k,l in enumerate(lines): o.append(f'<text x="{tx}" y="{ty+15+k*12.5}" text-anchor="{anc}" font-size="11.5" fill="{INK}">{l}</text>')

o.append('</svg>'); svg="\n".join(o)
open('docs/logic-d6b.svg','w').write(svg)
open('docs/logic-d6b.html','w').write('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://use.typekit.net/qjk2yqs.css"><style>@page{size:9.5in 5.6in;margin:0}html,body{margin:0;background:#fff}svg{display:block;width:9.5in;height:5.6in}</style>'+svg)
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; U="http://localhost:5173/docs/logic-d6b.html"
subprocess.run([C,"--headless=new","--disable-gpu","--hide-scrollbars","--window-size=912,538","--force-device-scale-factor=3","--virtual-time-budget=20000","--screenshot="+os.path.abspath("docs/logic-d6b.png"),U],stderr=subprocess.DEVNULL)
subprocess.run([C,"--headless=new","--disable-gpu","--no-pdf-header-footer","--virtual-time-budget=20000","--print-to-pdf="+os.path.abspath("docs/logic-d6b.pdf"),U],stderr=subprocess.DEVNULL)
