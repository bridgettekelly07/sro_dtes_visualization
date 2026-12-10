"""The rooms chart with the publicly owned rooms added, drawn after "docs/room chart.pdf" (the deck's version of
docs/rooms-chart-d1.svg: dashed grid, light figures, black value tags), same size, 5.917 x 4 in.
The line is the privately owned SRO rooms of the downtown core, as before (src/lib/data/rooms.ts, series core-private;
1970 at 13,412 as the story's last card reads it). Added: all open SRO rooms, whoever owns them, for the two years the
project holds a count (series core-all-open): about 6,680 in 2019 and 6,567 in January 2023. The gap between the two
at 2023, 3,262 rooms, is the rooms owned by government and non-profits (BC Housing 2,122, the City 419, non-profits 721).
There is no count of all rooms between 1970 and 2019 in the project, so no line is drawn back; in 1970 the public
purchases had not begun. Writes docs/rooms-chart-d1b.svg, .html, and with Chrome .pdf and .png (dev server on).
Run: python3 scripts/build-rooms-chart-all-svg.py"""
import os, subprocess
pts=[[1970,13412],[1971,13140],[1972,12813],[1973,12571],[1974,11979],[1975,11159],[1976,10641],[1977,10559],[1978,10513],[1979,10156],[1980,9803],[1981,9596],[1982,9009],[1983,8807],[1984,8794],[1985,8585],[1986,8259],[1987,8295],[1988,8307],[1989,8283],[1990,8108],[1991,7922],[1992,7860],[1993,7767],[1994,7730],[1995,7559],[1996,7539],[1997,7523],[1998,7094],[1999,6751],[2000,6610],[2001,6429],[2002,6551],[2003,6490],[2004,6235],[2005,6263],[2006,6210],[2007,6068],[2008,5440],[2009,4884],[2010,4401],[2016,4379],[2017.9,4102],[2019.95,4055],[2023,3305]]
ALL=[[2019.95,6680],[2023,6567]]
W,H=426,288; X0,X1,YT,YB=44,370,26,246
INK="#2b2b2b"; RED="#8e4233"; GD="#555"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
x=lambda y:X0+(y-1970)/(2023-1970)*(X1-X0)
y=lambda r:YB-(r/14000)*(YB-YT)
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="5.917in" height="4in" {F}>']
for r in range(2000,12001,2000): o.append(f'<line x1="{X0}" y1="{y(r):.1f}" x2="{X1}" y2="{y(r):.1f}" stroke="{GD}" stroke-width=".3" stroke-dasharray="3.4 3"/>')
for yr in range(1975,2021,5): o.append(f'<line x1="{x(yr):.1f}" y1="{y(12000):.1f}" x2="{x(yr):.1f}" y2="{YB}" stroke="{GD}" stroke-width=".3" stroke-dasharray="3.4 3"/>')
o.append(f'<path d="M{X0} {y(12000):.1f}V{YB}H{X1}" fill="none" stroke="{INK}" stroke-width=".4"/>')
for r in (0,4000,8000,12000): o.append(f'<text x="{X0-6}" y="{y(r)+(0 if r==0 else 3.5):.1f}" text-anchor="end" font-size="8" font-weight="200" fill="{INK}">{r:,}</text>')
for yr in range(1970,2021,10): o.append(f'<text x="{x(yr)+(5 if yr==1970 else 0):.1f}" y="{YB+12}" text-anchor="middle" font-size="8" font-weight="200" fill="{INK}">{yr}</text>')
solid=[p for p in pts if p[0]<=2010]; late=[p for p in pts if p[0]>=2010]
o.append('<polyline fill="none" stroke="%s" stroke-width=".8" stroke-linejoin="round" stroke-linecap="round" points="%s"/>'%(RED," ".join(f"{x(a):.1f},{y(b):.1f}" for a,b in solid)))
o.append('<polyline fill="none" stroke="%s" stroke-width=".8" stroke-dasharray=".1 2.6" stroke-linecap="round" points="%s"/>'%(RED," ".join(f"{x(a):.1f},{y(b):.1f}" for a,b in late)))
# all open rooms, whoever owns them: the two counts the project holds
o.append('<polyline fill="none" stroke="%s" stroke-width=".8" stroke-dasharray=".1 2.6" stroke-linecap="round" points="%s"/>'%(INK," ".join(f"{x(a):.1f},{y(b):.1f}" for a,b in ALL)))
xe=x(2023)
o.append(f'<line x1="{xe:.1f}" y1="{y(6567)+3:.1f}" x2="{xe:.1f}" y2="{y(3305)-3:.1f}" stroke="{INK}" stroke-width=".5"/>')
for a,b in late[1:-1]: o.append(f'<circle cx="{x(a):.1f}" cy="{y(b):.1f}" r="1.5" fill="#fff" stroke="{RED}" stroke-width=".6"/>')
o.append(f'<circle cx="{x(2019.95):.1f}" cy="{y(6680):.1f}" r="1.5" fill="#fff" stroke="{INK}" stroke-width=".6"/>')
for a,b in (pts[0],pts[-1]): o.append(f'<circle cx="{x(a):.1f}" cy="{y(b):.1f}" r="1.5" fill="{RED}"/>')
o.append(f'<circle cx="{xe:.1f}" cy="{y(6567):.1f}" r="1.5" fill="{INK}"/>')
def tag(tx,ty,t,w=22): o.append(f'<rect x="{tx:.1f}" y="{ty-4.2:.1f}" width="{w}" height="6.4" fill="#000"/><text x="{tx+w/2:.1f}" y="{ty+1.1:.1f}" text-anchor="middle" font-size="5.6" font-weight="700" fill="#fff">{t}</text>')
tag(x(1970)+3.5,y(13412)-3.5,"13,412"); tag(xe+3.5,y(3305)-4.5,"3,305",19); tag(xe+3.5,y(6567)-4.5,"6,567",19)
lab=lambda tx,ty,t,anc="end",w=200: o.append(f'<text x="{tx:.1f}" y="{ty:.1f}" text-anchor="{anc}" font-size="6.5" font-weight="{w}" fill="{INK}">{t}</text>')
lab(xe+3.5,y(6567)-12,"all SRO rooms","start",600)
lab(xe+3.5,y(3305)+9,"privately owned","start",600)
my=(y(6567)+y(3305))/2
o.append(f'<rect x="{xe-62:.1f}" y="{my-11:.1f}" width="59" height="17" fill="#fff"/>')   # clears the grid behind the words
lab(xe-4,my-4.5,"3,262 government")
lab(xe-4,my+3,"and non-profit")
o.append('</svg>'); svg="\n".join(o)
open('docs/rooms-chart-d1b.svg','w').write(svg)
open('docs/rooms-chart-d1b.html','w').write('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://use.typekit.net/qjk2yqs.css"><style>@page{size:5.917in 4in;margin:0}html,body{margin:0;background:#fff}svg{display:block;width:5.917in;height:4in}</style>'+svg)
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; U="http://localhost:5173/docs/rooms-chart-d1b.html"
subprocess.run([C,"--headless=new","--disable-gpu","--hide-scrollbars","--window-size=568,384","--force-device-scale-factor=4","--virtual-time-budget=20000","--screenshot="+os.path.abspath("docs/rooms-chart-d1b.png"),U],stderr=subprocess.DEVNULL)
subprocess.run([C,"--headless=new","--disable-gpu","--no-pdf-header-footer","--virtual-time-budget=20000","--print-to-pdf="+os.path.abspath("docs/rooms-chart-d1b.pdf"),U],stderr=subprocess.DEVNULL)
