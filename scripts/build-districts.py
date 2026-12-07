"""
The three neighbourhoods of chapter 3 as outlines on the street grid, and the corners the chapter needs.

Each outline is the block of streets the accounts give for the neighbourhood, drawn on today's street
centrelines (public/data/district/dtes-streets.json), which keep the 1880s survey's lines here:

  Chinatown     Carrall Street to Main Street, East Hastings Street to Keefer Street: about four blocks by
                the end of the 1900s (1900 to 1909), as Simon Fraser University's Chinese Canadian history site gives it
                (Canton Alley, just west of Carrall, to Westminster Avenue, now Main; Hastings to Keefer).
                Pender (Dupont) was its spine, not its edge. It grew east toward Gore in the decades after.
  Paueru Gai    Main Street to Heatley Avenue, Railway Street to East Cordova Street, as Canada's Historic
                Places gives the Japanese Canadian neighbourhood before 1942; its commercial and social
                centre ran along Powell Street from Main to Jackson.
  Hogan's Alley Main Street to Jackson Avenue, Union Street to Prior Street: the lane between those two
                streets. Accounts give Gore or Jackson as its east end.

The outlines are a convenience for the map, not surveyed limits: each neighbourhood shaded into the
streets around it. Each edge runs down the middle of its street, following the street's line from one
crossing to the next, so it never cuts across a block; a street that stops short of the next is carried
on straight to meet it. Each of the `corners` below is the closest pair of points on the two streets' centrelines.

Also, for chapter 4: macleanHousing (Gore to Jackson, Union to Keefer: the MacLean Park housing of 1962),
macleanPark (Heatley to Hawks, Keefer to Georgia: the new park of 1963), raymur (Campbell to Raymur,
Hastings to Union: Raymur Place, later Stamps Place) and hogansWest (Main to Gore, Union to Prior).

Writes src/lib/data/districts1907.json: { chinatown, paueruGai, hogansAlley, ...: [[lon, lat], ...] (closed),
corners: { name: [lon, lat] } }

Usage: python3 scripts/build-districts.py src/lib/data/districts1907.json
"""
import json
import math
import sys


def main(out):
    segs = json.load(open('public/data/district/dtes-streets.json'))['segments']
    segs_all = segs
    by = {}
    for s in segs:
        name = ' '.join(s['h'].split()[1:])
        by.setdefault(name, []).extend(s['c'])

    def corner(a, b):
        pa, pb = by[a], by[b]
        best, at = 1e9, None
        for x1, y1 in pa:
            for x2, y2 in pb:
                d = (x1 - x2) ** 2 + ((y1 - y2) * 1.53) ** 2
                if d < best:
                    best, at = d, [round((x1 + x2) / 2, 6), round((y1 + y2) / 2, 6)]
        return at

    # metres east and north of a point in the district, for the geometry below
    lon0, lat0 = -123.1, 49.28
    kx, ky = 111_320 * math.cos(math.radians(lat0)), 111_200
    to_m = lambda p: (( p[0] - lon0) * kx, (p[1] - lat0) * ky)
    to_ll = lambda q: [round(q[0] / kx + lon0, 6), round(q[1] / ky + lat0, 6)]

    def chain(name, centre):
        """The street's centreline as one line in metres: its pieces joined end to end, the run nearest `centre` kept."""
        pieces = [[to_m(p) for p in s_['c']] for s_ in segs_all if ' '.join(s_['h'].split()[1:]) == name]
        near = lambda a, b: math.hypot(a[0] - b[0], a[1] - b[1]) < 2.0
        runs = []
        while pieces:
            run = pieces.pop(0)
            grown = True
            while grown:
                grown = False
                for k, pc in enumerate(pieces):
                    if near(run[-1], pc[0]): run = run + pc[1:]
                    elif near(run[-1], pc[-1]): run = run + pc[::-1][1:]
                    elif near(run[0], pc[-1]): run = pc[:-1] + run
                    elif near(run[0], pc[0]): run = pc[::-1][:-1] + run
                    else: continue
                    pieces.pop(k)
                    grown = True
                    break
            runs.append(run)
        gap = lambda r: min(math.hypot(q[0] - centre[0], q[1] - centre[1]) for q in r)
        run = min(runs, key=gap)
        # carried on straight for 600 m past each end, so a street that stops short of another still meets it
        def past(a, b):
            d = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
            return (b[0] + (b[0] - a[0]) / d * 600, b[1] + (b[1] - a[1]) / d * 600)
        return [past(run[1], run[0])] + run + [past(run[-2], run[-1])]

    def crossing(a, b):
        """Where two lines cross, as (place along a, place along b, point); the crossing nearest the streets' real ends."""
        found = []
        for i in range(len(a) - 1):
            p, r = a[i], (a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1])
            for j in range(len(b) - 1):
                q, t_ = b[j], (b[j + 1][0] - b[j][0], b[j + 1][1] - b[j][1])
                den = r[0] * t_[1] - r[1] * t_[0]
                if abs(den) < 1e-9:
                    continue
                u = ((q[0] - p[0]) * t_[1] - (q[1] - p[1]) * t_[0]) / den
                v = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / den
                if 0 <= u <= 1 and 0 <= v <= 1:
                    # a crossing on the 600 m carried past an end counts for less than one on the street itself
                    cost = (i == 0 or i == len(a) - 2) + (j == 0 or j == len(b) - 2)
                    found.append((cost, i + u, j + v, (p[0] + r[0] * u, p[1] + r[1] * u)))
        assert found, 'streets do not cross'
        return min(found)[1:]

    def between(line, s0, s1):
        """The part of a line from place s0 to place s1 along it (either way round)."""
        at = lambda s: (line[int(s)][0] + (line[min(int(s) + 1, len(line) - 1)][0] - line[int(s)][0]) * (s - int(s)),
                        line[int(s)][1] + (line[min(int(s) + 1, len(line) - 1)][1] - line[int(s)][1]) * (s - int(s)))
        lo, hi = sorted((s0, s1))
        pts = [at(lo)] + [line[k] for k in range(int(lo) + 1, int(math.ceil(hi)))] + [at(hi)]
        return pts if s0 <= s1 else pts[::-1]

    def simplify(pts, tol=0.5):
        if len(pts) < 3:
            return pts
        a, b = pts[0], pts[-1]
        dx, dy = b[0] - a[0], b[1] - a[1]
        dd = math.hypot(dx, dy) or 1
        far = max(range(1, len(pts) - 1), key=lambda k: abs((pts[k][0] - a[0]) * dy - (pts[k][1] - a[1]) * dx) / dd)
        if abs((pts[far][0] - a[0]) * dy - (pts[far][1] - a[1]) * dx) / dd <= tol:
            return [a, b]
        return simplify(pts[:far + 1], tol)[:-1] + simplify(pts[far:], tol)

    def ring(west, east, north, south):
        """
        The neighbourhood's edge down the middle of its four streets, following each street's line between the
        crossings, so it keeps to the streets and never cuts across a block. Where a street stops short of the
        next (Railway Street, before Main), it is carried on straight to meet it.
        """
        # the middle of the four streets' rough corners, to choose the right run of a street that comes in pieces
        rough = [to_m(corner(a, b)) for a, b in ((west, north), (east, north), (east, south), (west, south))]
        centre = (sum(q[0] for q in rough) / 4, sum(q[1] for q in rough) / 4)
        W, E, N, S = (chain(n, centre) for n in (west, east, north, south))
        nw, ne, se, sw = crossing(N, W), crossing(N, E), crossing(S, E), crossing(S, W)
        # each side thinned on its own, so the corners stay where the streets cross
        sides = [simplify(between(N, nw[0], ne[0])), simplify(between(E, ne[1], se[1])), simplify(between(S, se[0], sw[0])), simplify(between(W, sw[1], nw[1]))]
        pts = sides[0] + sides[1][1:] + sides[2][1:] + sides[3][1:]
        out = [to_ll(q) for q in pts]
        if out[0] != out[-1]:
            out.append(out[0])
        return out

    def street_line(*names):
        # the street's centreline from its pieces, chained west to east, always taking the piece that reaches furthest east
        segs = []
        for s_ in segs_all:
            if ' '.join(s_['h'].split()[1:]) in names:
                c = s_['c']
                segs.append(c if c[0][0] <= c[-1][0] else c[::-1])
        start = min(segs, key=lambda sg: sg[0][0])
        pts, used = list(start), {id(start)}
        while True:
            nxt = [sg for sg in segs if id(sg) not in used and abs(sg[0][0] - pts[-1][0]) < 2e-5 and abs(sg[0][1] - pts[-1][1]) < 2e-5]
            if not nxt:
                break
            sg = max(nxt, key=lambda sg: sg[-1][0])
            used.add(id(sg))
            pts += sg[1:]
        return [[round(x, 6), round(y, 6)] for x, y in pts]

    data = {
        # Hastings Street's own line, Burrard to the east edge, for the streetcar and the lettering
        'hastings': street_line('W HASTINGS ST', 'E HASTINGS ST'),
        # chapter 5: Pacific and Expo boulevards, today's road along the north shore of False Creek, the
        # inland edge of the Expo 86 grounds as near as the street data gives it
        'expoEdge': street_line('PACIFIC BOULEVARD', 'EXPO BOULEVARD'),
        'source': "Outlines on today's street centrelines (City of Vancouver Open Data), by the streets the accounts give for each neighbourhood. Made by scripts/build-districts.py.",
        'chinatown': ring('CARRALL ST', 'MAIN ST', 'E HASTINGS ST', 'KEEFER ST'),
        # chapter 4: Chinatown from Pender south, leaving the Hastings hotel block to the street it fronts
        'chinatownPender': ring('CARRALL ST', 'MAIN ST', 'E PENDER ST', 'KEEFER ST'),
        'paueruGai': ring('MAIN ST', 'HEATLEY AV', 'RAILWAY ST', 'E CORDOVA ST'),
        'hogansAlley': ring('MAIN ST', 'JACKSON AV', 'UNION ST', 'PRIOR ST'),
        # chapter 4: the blocks cleared for public housing in the 1960s, by the streets the accounts give,
        # and the western half of Hogan's Alley, levelled for the viaducts
        'macleanHousing': ring('GORE AV', 'JACKSON AV', 'UNION ST', 'KEEFER ST'),
        'macleanPark': ring('HEATLEY AV', 'HAWKS AV', 'KEEFER ST', 'E GEORGIA ST'),
        'raymur': ring('CAMPBELL AV', 'RAYMUR AV', 'E HASTINGS ST', 'UNION ST'),
        'hogansWest': ring('MAIN ST', 'GORE AV', 'UNION ST', 'PRIOR ST'),
        'corners': {
            'mainHastings': corner('MAIN ST', 'E HASTINGS ST'),
            'carrallHastings': corner('CARRALL ST', 'E HASTINGS ST'),
            'carrallPender': corner('CARRALL ST', 'E PENDER ST'),
            'mainPowell': corner('MAIN ST', 'POWELL ST'),
            'dunlevyPowell': corner('DUNLEVY AV', 'POWELL ST'),
            'jacksonPowell': corner('JACKSON AV', 'POWELL ST'),
            'granvilleHastings': corner('GRANVILLE ST', 'W HASTINGS ST'),
            'mainStation': corner('MAIN ST', 'STATION ST'),
        },
    }
    json.dump(data, open(out, 'w'), separators=(',', ':'))
    for k, v in data['corners'].items():
        print(k, v)


main(sys.argv[1])
