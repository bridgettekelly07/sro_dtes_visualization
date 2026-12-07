"""
The Downtown Core as the City's low-income housing surveys define it, the area the Single Room
Accommodation By-law of 2003 covers: "from Burrard Street to Clark Drive, and from the waterfront south
to Terminal Avenue and False Creek" (City of Vancouver, 2007 Survey of Low-Income Housing in the
Downtown Core, report of 26 June 2007, PDF p. 2).

The report gives the edges in words only. Here they are put on the map as follows:
- Burrard Street and Clark Drive, down the middle of the street, on today's centrelines
  (public/data/district/dtes-streets.json);
- Terminal Avenue, likewise, from Clark Drive west to its end at Quebec Street;
- the waterfront and False Creek along today's shore, as the map's own land mask draws it
  (public/data/district/dtes-terrain.json, from the City's 'Shoreline 2002'): for each 6 m column the
  first water met walking out from the city. Along the waterfront the line
  keeps to the heads of the slips, the shore's southernmost point over about 150 m, so it stays on land
  behind the wharves; False Creek's shore is smoothed over about 75 m. Both are thinned to within 10 to
  12 m.
From the end of Terminal Avenue the line runs straight to the head of False Creek; from the shore it
meets Burrard Street at its nearest point. These joins are judged, not given by the report.

Writes src/lib/data/downtownCore.json: { source, ring: [[lon, lat], ...] (closed) }

Usage: python3 scripts/build-downtown-core.py src/lib/data/downtownCore.json
"""
import json
import math
import sys

KX = 111320 * math.cos(math.radians(49.28))   # metres per degree of longitude
KY = 111320.0


def streets():
    segs = json.load(open('public/data/district/dtes-streets.json'))['segments']
    by = {}
    for s in segs:
        by.setdefault(' '.join(s['h'].split()[1:]), []).append(s['c'])
    return by


def crossing(by, a, b):
    best, at = 1e18, None
    for la in by[a]:
        for x1, y1 in la:
            for lb in by[b]:
                for x2, y2 in lb:
                    d = ((x1 - x2) * KX) ** 2 + ((y1 - y2) * KY) ** 2
                    if d < best:
                        best, at = d, [(x1 + x2) / 2, (y1 + y2) / 2]
    return at


def along(by, name, p, q):
    """The street's centreline points between the points nearest p and q, in order from p to q."""
    pts = sorted({tuple(c) for line in by[name] for c in line})
    # order along the street's main direction
    dx, dy = (q[0] - p[0]) * KX, (q[1] - p[1]) * KY
    n = math.hypot(dx, dy)
    t = lambda c: ((c[0] - p[0]) * KX * dx + (c[1] - p[1]) * KY * dy) / n
    off = lambda c: abs(((c[0] - p[0]) * KX * dy - (c[1] - p[1]) * KY * dx) / n)
    inner = [c for c in pts if 0 < t(c) < n and off(c) < 60]
    return [p] + [list(c) for c in sorted(inner, key=t)] + [q]


def mask():
    t = json.load(open('public/data/district/dtes-terrain.json'))
    west, south, east, north = t['bbox']
    L = t['land']
    nx, ny = L['nx'], L['ny']
    land = []
    # run lengths per row, water first; rows from the south, flipped here so y runs south from the north edge
    for runs in L['rows']:
        r, x, wet = bytearray(nx), 0, True
        for n in runs:
            if not wet:
                r[x:x + n] = b'\x01' * len(r[x:x + n])
            x += n
            wet = not wet
        land.append(r)
    land.reverse()
    lon = lambda x: west + ((x + 0.5) / nx) * (east - west)
    lat = lambda y: north - ((y + 0.5) / ny) * (north - south)
    col = lambda v: int((v - west) / (east - west) * nx)
    row = lambda v: int((north - v) / (north - south) * ny)
    return land, lon, lat, col, row


def shore(land, lon, lat, col, row, lon0, lon1, from_lat, step):
    """For each column from lon0 to lon1: walk from from_lat (on land) by step rows (-1 north, +1 south)
    to the last land cell before water."""
    out = []
    x0, x1 = col(lon0), col(lon1)
    xs = range(x0, x1 + 1) if x1 >= x0 else range(x0, x1 - 1, -1)
    for x in xs:
        y = row(from_lat)
        if not land[y][x]:
            continue
        while 0 < y < len(land) - 1 and land[y + step][x]:
            y += step
        out.append([lon(x), lat(y)])
    return out


def smooth(line, k=2):
    return [[sum(p[0] for p in line[max(0, i - k):i + k + 1]) / len(line[max(0, i - k):i + k + 1]),
             sum(p[1] for p in line[max(0, i - k):i + k + 1]) / len(line[max(0, i - k):i + k + 1])] for i in range(len(line))]


def simplify(line, tol=4.0):
    if len(line) < 3:
        return line
    a, b = line[0], line[-1]
    ax, ay, bx, by_ = a[0] * KX, a[1] * KY, b[0] * KX, b[1] * KY
    L = math.hypot(bx - ax, by_ - ay) or 1
    best, at = 0, 0
    for i, p in enumerate(line[1:-1], 1):
        d = abs((p[0] * KX - ax) * (by_ - ay) - (p[1] * KY - ay) * (bx - ax)) / L
        if d > best:
            best, at = d, i
    if best <= tol:
        return [a, b]
    return simplify(line[:at + 1], tol)[:-1] + simplify(line[at:], tol)


def main(out):
    by = streets()
    land, lon, lat, col, row = mask()

    # the corners on streets
    clark_terminal = crossing(by, 'CLARK DRIVE', 'TERMINAL AV')
    quebec_terminal = crossing(by, 'QUEBEC ST', 'TERMINAL AV')
    burrard_pacific = crossing(by, 'BURRARD ST', 'PACIFIC ST')

    # waterfront: from Burrard Street east to Clark Drive, walking north from Hastings (Powell east of Main)
    burrard_cordova = crossing(by, 'BURRARD ST', 'W CORDOVA ST')
    clark_n = max((c for line in by['CLARK DRIVE'] for c in line), key=lambda c: c[1])
    north_shore = shore(land, lon, lat, col, row, burrard_cordova[0], clark_n[0], 49.2845, -1)
    # the heads of the slips: the southernmost shore over about 150 m, so the line stays on land
    # behind the wharves rather than running out along them or across the water between
    heads = [[p[0], min(q[1] for q in north_shore[max(0, i - 12):i + 13])] for i, p in enumerate(north_shore)]
    north_shore = simplify(smooth(heads, 6), 12)

    # False Creek: its north and east shore, from the head of the creek west to Burrard Street,
    # walking south from Pacific Boulevard / Beach Avenue
    fc = shore(land, lon, lat, col, row, -123.1030, burrard_pacific[0], 49.2768, +1)
    fc = simplify(smooth(fc, 6), 10)

    clark_line = along(by, 'CLARK DRIVE', north_shore[-1], clark_terminal)
    terminal_line = along(by, 'TERMINAL AV', clark_terminal, quebec_terminal)
    burrard_line = along(by, 'BURRARD ST', fc[-1], north_shore[0])

    ring = north_shore + clark_line[1:] + terminal_line[1:] + fc + burrard_line[1:]
    ring = [[round(x, 6), round(y, 6)] for x, y in ring]
    if ring[0] != ring[-1]:
        ring.append(ring[0])
    json.dump({'source': "City of Vancouver, 2007 Survey of Low-Income Housing in the Downtown Core (26 June 2007), p. 2: the Downtown Core 'from Burrard Street to Clark Drive, and from the waterfront south to Terminal Avenue and False Creek'; traced on today's street centrelines and shore by scripts/build-downtown-core.py", 'ring': ring}, open(out, 'w'))
    print(len(ring), 'points', 'corners', clark_terminal, quebec_terminal, burrard_pacific, burrard_cordova, clark_n)


if __name__ == '__main__':
    main(sys.argv[1])
