"""The rooms chart for slide 2 of the presentation deck (docs/rooms-chart-d1.svg): privately owned SRO rooms
in the downtown core, 1970 to 2023. Sized to a half-slide frame, 5.917 x 4 in. The site's conventions:
circles and dotted lines, DIN 2014, red for the hotels' rooms.
The figures are the project's series (src/lib/data/rooms.ts): yearly from 1970 to 2010, then four surveys.
1970 is drawn at 13,412, the figure the story's last card reads from the 2007 survey (Table F1); the yearly
series follows the 2009 survey's revision, 50 rooms higher, which the eye cannot tell apart at this size.
A dotted line joins surveys more than a year apart. Run: python3 scripts/build-rooms-chart-svg.py"""
pts=[[1970,13412],[1971,13140],[1972,12813],[1973,12571],[1974,11979],[1975,11159],[1976,10641],[1977,10559],[1978,10513],[1979,10156],[1980,9803],[1981,9596],[1982,9009],[1983,8807],[1984,8794],[1985,8585],[1986,8259],[1987,8295],[1988,8307],[1989,8283],[1990,8108],[1991,7922],[1992,7860],[1993,7767],[1994,7730],[1995,7559],[1996,7539],[1997,7523],[1998,7094],[1999,6751],[2000,6610],[2001,6429],[2002,6551],[2003,6490],[2004,6235],[2005,6263],[2006,6210],[2007,6068],[2008,5440],[2009,4884],[2010,4401],[2016,4379],[2017.9,4102],[2019.95,4055],[2023,3305]]
W,H=426,288; X0,X1,YT,YB=44,372,26,246
INK="#2b2b2b"; G="#8a8a86"; RED="#8e4233"; F="font-family=\"'DIN 2014','din-2014','DIN Alternate',sans-serif\""
x=lambda y:X0+(y-1970)/(2023-1970)*(X1-X0)
y=lambda r:YB-(r/14000)*(YB-YT)
o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="5.917in" height="4in" {F}>']
for r in (0,4000,8000,12000):
    o.append(f'<line x1="{X0}" y1="{y(r):.1f}" x2="{X1}" y2="{y(r):.1f}" stroke="{G}" stroke-width=".5" stroke-dasharray=".1 3" stroke-linecap="round"/>')
    o.append(f'<text x="{X0-8}" y="{y(r)+3:.1f}" text-anchor="end" font-size="9" fill="{G}">{r:,}</text>')
for yr in (1970,1980,1990,2000,2010,2020):
    o.append(f'<line x1="{x(yr):.1f}" y1="{YB}" x2="{x(yr):.1f}" y2="{YB+4}" stroke="{G}" stroke-width=".5"/><text x="{x(yr):.1f}" y="{YB+16}" text-anchor="middle" font-size="9" fill="{G}">{yr}</text>')
solid=[p for p in pts if p[0]<=2010]
o.append('<polyline fill="none" stroke="%s" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" points="%s"/>'%(RED," ".join(f"{x(a):.1f},{y(b):.1f}" for a,b in solid)))
late=[p for p in pts if p[0]>=2010]
o.append('<polyline fill="none" stroke="%s" stroke-width="1.8" stroke-dasharray=".1 4" stroke-linecap="round" points="%s"/>'%(RED," ".join(f"{x(a):.1f},{y(b):.1f}" for a,b in late)))
for a,b in late[1:-1]: o.append(f'<circle cx="{x(a):.1f}" cy="{y(b):.1f}" r="2.6" fill="#fff" stroke="{RED}" stroke-width="1.2"/>')
for a,b in (pts[0],pts[-1]): o.append(f'<circle cx="{x(a):.1f}" cy="{y(b):.1f}" r="4.2" fill="{RED}"/>')
o.append(f'<text x="{x(1970)+9:.1f}" y="{y(13412)+1:.1f}" font-size="16" font-weight="700" fill="{INK}">13,412</text>')
o.append(f'<text x="{x(2023)+8:.1f}" y="{y(3305)+5:.1f}" font-size="16" font-weight="700" fill="{INK}">3,305</text>')
o.append(f'<text x="{X0}" y="12" font-size="8" fill="{G}" letter-spacing="1">PRIVATELY OWNED SRO ROOMS, DOWNTOWN CORE</text>')
o.append(f'<circle cx="{X0+3}" cy="{H-8}" r="2.6" fill="#fff" stroke="{RED}" stroke-width="1.2"/><text x="{X0+11}" y="{H-5}" font-size="8" fill="{G}">A survey year; the dotted line joins surveys with no count between</text>')
o.append('</svg>')
open('docs/rooms-chart-d1.svg','w').write("\n".join(o))
