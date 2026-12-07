"""
The Downtown Eastside as the City of Vancouver draws it: the outer boundary of the Downtown Eastside
Local Area Plan, from the City's "Emerging Directions" open-house boards of July 2013 (board 9,
"Emerging Directions - Neighbourhood Roles"; vancouver.ca/dtesplan).

The boundary is traced, not surveyed. The board was rendered at 4000 px wide; its black boundary line
was picked out by colour (the THORNTON PARK label, which breaks the line, was painted out and the line
carried through), the area it encloses filled, the fill's edge followed down the middle of the line and
simplified to within about 4 m. The pixel outline below is that trace. It is put on the map by a
least-squares affine fit to seven street crossings read off the board, placed on today's centrelines
(public/data/district/dtes-streets.json); the fit's residuals are under 6 m.

Where the boundary runs with an outline already drawn on the map, it is made to share that outline's line, so
the two never sit a few metres apart: along Prior Street it follows the Hogan's Alley outline, along Keefer
Street the Chinatown outline (both from src/lib/data/districts1907.json, scripts/build-districts.py). Between
them, down Station Street, along National Avenue, up Main Street, along Milross Avenue and up Quebec Street,
its corners are put where those streets cross on the centrelines. Elsewhere the trace stands as it is.

This is the City's plan area of 2013, not the Downtown Eastside Residents Association's area of 1973:
the sources found do not give the association's boundaries.

Writes src/lib/data/dtesPlanArea.json: { source, ring: [[lon, lat], ...] (closed) }

Usage: python3 scripts/build-dtes-plan-area.py src/lib/data/dtesPlanArea.json
"""
import json
import sys

PIXELS = [[1812,956],[1910,960],[1970,980],[2210,1074],[2528,1210],[2596,1232],[2710,1234],[3056,1158],[3044,1878],[2678,1870],[2672,1876],[2670,1910],[2662,2248],[2608,2236],[2274,2066],[2202,2046],[1972,2012],[1950,1998],[1922,1964],[1908,1928],[1908,1894],[1902,1888],[1748,1882],[1542,1876],[1536,1882],[1532,2010],[1540,2018],[1570,2026],[1568,2072],[1470,2070],[1474,1958],[1468,1952],[1314,1950],[1312,1790],[1320,1770],[1320,1634],[1310,1616],[1148,1612],[1042,1590],[1076,1460],[1064,1452],[926,1414],[906,1440],[894,1438],[884,1448],[806,1556],[776,1568],[748,1540],[748,1532],[874,1404],[864,1396],[774,1372],[710,1310],[682,1340],[674,1340],[544,1212],[542,1202],[706,1036],[700,1020],[722,982],[1190,1110],[1308,1114],[1752,968],[1812,956]]

# street crossings: (pixel on the board, the two streets)
CONTROL = [
    ((1485, 1395), ('MAIN ST', 'E HASTINGS ST')),
    ((1482, 1685), ('MAIN ST', 'E GEORGIA ST')),
    ((1318, 1614), ('COLUMBIA ST', 'KEEFER ST')),
    ((3044, 1878), ('CLARK DRIVE', 'VENABLES ST')),
    ((2675, 1872), ('RAYMUR AV', 'VENABLES ST')),
    ((3047, 1686), ('CLARK DRIVE', 'E GEORGIA ST')),
    ((1165, 1610), ('CARRALL ST', 'KEEFER ST')),
]


def main(out):
    segs = json.load(open('public/data/district/dtes-streets.json'))['segments']
    by = {}
    for s in segs:
        by.setdefault(' '.join(s['h'].split()[1:]), []).extend(s['c'])

    def corner(a, b):
        best, at = 1e9, None
        for x1, y1 in by[a]:
            for x2, y2 in by[b]:
                d = (x1 - x2) ** 2 + ((y1 - y2) * 1.53) ** 2
                if d < best:
                    best, at = d, [(x1 + x2) / 2, (y1 + y2) / 2]
        return at

    def solve(rows, rhs):
        m = [[sum(r[i] * r[j] for r in rows) for j in range(3)] + [sum(r[i] * v for r, v in zip(rows, rhs))] for i in range(3)]
        for i in range(3):
            p = max(range(i, 3), key=lambda k: abs(m[k][i]))
            m[i], m[p] = m[p], m[i]
            for k in range(3):
                if k != i:
                    f = m[k][i] / m[i][i]
                    m[k] = [a - f * b for a, b in zip(m[k], m[i])]
        return [m[i][3] / m[i][i] for i in range(3)]

    pts = [(px, corner(*names)) for px, names in CONTROL]
    rows = [(x, y, 1) for (x, y), _ in pts]
    a = solve(rows, [ll[0] for _, ll in pts])
    d = solve(rows, [ll[1] for _, ll in pts])
    ring = [[round(a[0] * x + a[1] * y + a[2], 6), round(d[0] * x + d[1] * y + d[2], 6)] for x, y in PIXELS]

    # the stretch from Prior and Jackson round to Keefer and Carrall (trace points 20 to 37), on the shared lines
    districts = json.load(open('src/lib/data/districts1907.json'))
    hogans, china = districts['hogansAlley'], districts['chinatown']
    near = lambda p, q: abs(p[0] - q[0]) < 3e-5 and abs(p[1] - q[1]) < 3e-5
    # Hogan's Alley's south side, Prior Street, from Jackson west as far as Station Street
    prior = [hogans[2], hogans[3], hogans[4]]
    # Chinatown's south side, Keefer Street, from its jog at Columbia (Quebec) west to Carrall
    keefer = [china[7], china[8]]
    r6 = lambda q: [round(q[0], 6), round(q[1], 6)]
    # Quebec Street's own line between Milross and Keefer, which bends
    lo, hi = corner('MILROSS AV', 'QUEBEC ST'), keefer[0]
    quebec = sorted({tuple(q) for q in by['QUEBEC ST'] if lo[1] + 2e-5 < q[1] < hi[1] - 2e-5 and abs(q[0] - lo[0]) < 8e-4}, key=lambda q: q[1])
    middle = prior + ring[25:29] + [r6(corner('NATIONAL AV', 'MAIN ST')), r6(corner('MAIN ST', 'MILROSS AV')), r6(lo)] + [r6(q) for q in quebec] + keefer
    assert not near(middle[0], ring[19]) and near(keefer[-1], [-123.10444, 49.27925])
    ring = ring[:20] + middle + ring[38:]
    json.dump({'source': 'City of Vancouver, Downtown Eastside Local Area Plan, Emerging Directions open-house boards, July 2013, board 9', 'ring': ring}, open(out, 'w'))
    print(len(ring), 'points')


if __name__ == '__main__':
    main(sys.argv[1])
