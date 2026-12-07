"""
The ground the charcoal covers on the card of the Great Fire: the outer ring of the card's annotation (250 m
around its centre), cut at the shore of the 1880s as the card draws it (public/data/district/land-1885.json,
on the grid of dtes-terrain.json: 6 m cells, run lengths per row, water first, rows counted from the south).

For each of 180 bearings the line walks out from the centre in 2 m steps and stops at 250 m or at the first
water, whichever comes first. The burn spreads out from the same centre, so it fills the inner ring and then
the outer.

Writes src/lib/data/fireRings1886.json: { source, centre, radius, ring: [[lon, lat], ...] (closed) }

Usage: python3 scripts/build-fire-rings.py src/lib/data/fireRings1886.json
"""
import json
import math
import sys

CENTRE = (-123.1062, 49.2831)  # the annotation's centre on the card 'fire' (stops.ts)
RADIUS = 250.0
KX = 111320 * math.cos(math.radians(49.28))
KY = 111320.0


def land():
    west, south, east, north = json.load(open('public/data/district/dtes-terrain.json'))['bbox']
    L = json.load(open('public/data/district/land-1885.json'))
    nx, ny = L['nx'], L['ny']
    rows = []
    for runs in L['rows']:  # from the south
        r, x, wet = bytearray(nx), 0, True
        for n in runs:
            if not wet:
                r[x:x + n] = b'\x01' * len(r[x:x + n])
            x += n
            wet = not wet
        rows.append(r)

    def on_land(lon, lat):
        i = int((lon - west) / (east - west) * nx)
        j = int((lat - south) / (north - south) * ny)
        return 0 <= i < nx and 0 <= j < ny and rows[j][i] == 1
    return on_land


def main(out):
    on_land = land()
    assert on_land(*CENTRE), 'the centre should be on land'
    ring = []
    for k in range(180):
        a = 2 * math.pi * k / 180
        r = 0.0
        while r < RADIUS:
            nr = min(r + 2, RADIUS)
            if not on_land(CENTRE[0] + math.sin(a) * nr / KX, CENTRE[1] + math.cos(a) * nr / KY):
                break
            r = nr
        ring.append([round(CENTRE[0] + math.sin(a) * r / KX, 6), round(CENTRE[1] + math.cos(a) * r / KY, 6)])
    ring.append(ring[0])
    json.dump({
        'source': "The outer ring of the Great Fire card's annotation, 250 m around its centre, cut at the 1880s shore (land-1885.json); by scripts/build-fire-rings.py",
        'centre': list(CENTRE), 'radius': RADIUS, 'ring': ring,
    }, open(out, 'w'))
    cut = sum(1 for p in ring[:-1] if abs(math.hypot((p[0] - CENTRE[0]) * KX, (p[1] - CENTRE[1]) * KY) - RADIUS) > 1)
    print(len(ring), 'points;', cut, 'of 180 bearings stop at the shore')


if __name__ == '__main__':
    main(sys.argv[1])
