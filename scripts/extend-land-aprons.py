"""
Ground carried a little past the buildings at the water's edge, in a land mask like land-1912.json.

The masks' shores between 1887 and 1912 are made from the filled ground the atlas shows, which in places
ends exactly at a building's wall, so the shore reads as if it were held in place by the buildings. This
adds about 18 m (three cells) of ground round every building of Goad's 1912 atlas that stands on the
mask's land or within about 24 m of it. Buildings further out over the water (the sheds on the piers) are
left as they are, on piles. The apron's width is a drawing choice, not a survey.

Then the False Creek shore (south of about Pender Street) is rounded off and carried out further: ground
is grown out by about 60 m and taken back by about 36 m, which closes the narrow gaps between buildings,
smooths the lobes round single buildings and leaves the shore about 24 m further out than before. Water
shut in by ground and under about 5 ha is filled, so no pond is left in the middle of the land. The creek's
real shore in these years was a tidal flat whose edge is not surveyed here: all of this is a drawing choice.

Last, no ground is left beyond today's shore (the land mask of dtes-terrain.json): the aprons and the
rounding are drawn guesses, and a guess must not put 1900's or 1912's ground where there is water now.

Run once on a freshly built mask (each step marks the file, and is skipped if it has been done):
  python3 scripts/extend-land-aprons.py public/data/district/land-1900.json public/data/district/land-1912.json
"""
import json
import sys

APRON, NEAR = 3, 4
CREEK_NORTH = 49.2800   # the False Creek side: south of about Pender Street
GROW, BACK = 10, 6      # cells grown out and taken back (60 m, 36 m)


def cells(m):
    out = []
    for runs in m['rows']:
        row, x, on = bytearray(m['nx']), 0, False
        for n in runs:
            if on:
                row[x:x + n] = b'\x01' * min(n, m['nx'] - x)
            x += n
            on = not on
        out.append(row)
    return out


def inside(x, y, ring):
    c = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            c = not c
        j = i
    return c


def main(path):
    m = json.load(open(path))
    if 'aprons' in m:
        if 'rounded' not in m:
            lon0, lat0, lon1, lat1 = json.load(open('public/data/district/dtes-terrain.json'))['bbox']
            land = cells(m)
            grown = rounded(land, m['nx'], m['ny'], int((CREEK_NORTH - lat0) / (lat1 - lat0) * m['ny']))
            filled = puddles(land, m['nx'], m['ny'], 1400)
            m['rows'] = runs_of(land, filled)
            m['rounded'] = 'The False Creek shore rounded off and carried about 24 m further out, and ponds under about 5 ha filled, by scripts/extend-land-aprons.py: a drawing choice.'
            json.dump(m, open(path, 'w'))
            print(path, grown, 'cells of rounded shore and', filled, 'cells of pond added')
        if 'clipped' not in m:
            today = cells(json.load(open('public/data/district/dtes-terrain.json'))['land'])
            land = cells(m)
            cut = 0
            for j in range(m['ny']):
                for i in range(m['nx']):
                    if land[j][i] and not today[j][i]:
                        land[j][i] = 0
                        cut += 1
            m['rows'] = runs_of(land, 0)
            m['clipped'] = 'No ground beyond today\'s shore: cut back to the land of dtes-terrain.json by scripts/extend-land-aprons.py.'
            json.dump(m, open(path, 'w'))
            print(path, cut, 'cells beyond today\'s shore taken back')
        return
    lon0, lat0, lon1, lat1 = json.load(open('public/data/district/dtes-terrain.json'))['bbox']
    nx, ny = m['nx'], m['ny']
    land = cells(m)
    was = [bytearray(r) for r in land]
    goad = json.load(open('src/lib/data/goad1912.json'))
    added = 0
    for kind in ('brick', 'frame'):
        for ring in goad[kind]:
            pts = [((lon - lon0) / (lon1 - lon0) * nx, (lat - lat0) / (lat1 - lat0) * ny) for lon, lat in ring]
            cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
            i0, j0 = round(cx), round(cy)
            near = any(0 <= j0 + dj < ny and 0 <= i0 + di < nx and was[j0 + dj][i0 + di]
                       for dj in range(-NEAR, NEAR + 1) for di in range(-NEAR, NEAR + 1))
            if not near:
                continue
            xs, ys = [p[0] for p in pts], [p[1] for p in pts]
            for j in range(max(0, int(min(ys)) - APRON), min(ny, int(max(ys)) + APRON + 2)):
                for i in range(max(0, int(min(xs)) - APRON), min(nx, int(max(xs)) + APRON + 2)):
                    if land[j][i]:
                        continue
                    # within the apron of the outline: inside it, or within APRON cells of one of its corners or walls
                    if inside(i, j, pts) or any(
                        ((i - max(min(a[0], b[0]), min(max(a[0], b[0]), i))) ** 2 + (j - max(min(a[1], b[1]), min(max(a[1], b[1]), j))) ** 2) <= APRON * APRON
                        and dist2(i, j, a, b) <= APRON * APRON
                        for a, b in zip(pts, pts[1:] + pts[:1])):
                        land[j][i] = 1
                        added += 1
    m['rows'] = runs_of(land, puddles(land, nx, ny))
    m['aprons'] = 'About 18 m of ground added round the atlas buildings at the water\'s edge, by scripts/extend-land-aprons.py: a drawing choice.'
    json.dump(m, open(path, 'w'))
    print(path, added, 'cells of apron added:', round(added * m['cell'] ** 2 / 1e4, 2), 'ha')


def puddles(land, nx, ny, limit=40):
    """Water shut in by ground and under about 0.15 ha (40 cells) is filled: a puddle the aprons closed off."""
    seen = [bytearray(nx) for _ in range(ny)]
    filled = 0
    for j in range(ny):
        for i in range(nx):
            if land[j][i] or seen[j][i]:
                continue
            comp, stack, edge = [], [(i, j)], False
            seen[j][i] = 1
            while stack:
                a, b = stack.pop()
                comp.append((a, b))
                for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                    if not (0 <= c < nx and 0 <= d < ny):
                        edge = True
                    elif not land[d][c] and not seen[d][c]:
                        seen[d][c] = 1
                        stack.append((c, d))
            if not edge and len(comp) <= limit:
                for a, b in comp:
                    land[b][a] = 1
                filled += len(comp)
    return filled


def runs_of(land, _filled):
    rows = []
    for row in land:
        runs, cur, n = [], 0, 0
        for v in row:
            if v == cur:
                n += 1
            else:
                runs.append(n)
                cur, n = v, 1
        runs.append(n)
        rows.append(runs)
    return rows


def far_from(grid, want, nx, ny):
    """For each cell, about how many cells to the nearest cell whose value is `want` (a chamfer distance)."""
    big = 10 ** 6
    d = [[0 if v == want else big for v in row] for row in grid]
    for j in range(ny):
        row, up = d[j], d[j - 1] if j else None
        for i in range(nx):
            v = row[i]
            if v:
                if i and row[i - 1] + 3 < v: v = row[i - 1] + 3
                if up:
                    if up[i] + 3 < v: v = up[i] + 3
                    if i and up[i - 1] + 4 < v: v = up[i - 1] + 4
                    if i + 1 < nx and up[i + 1] + 4 < v: v = up[i + 1] + 4
                row[i] = v
    for j in range(ny - 1, -1, -1):
        row, dn = d[j], d[j + 1] if j + 1 < ny else None
        for i in range(nx - 1, -1, -1):
            v = row[i]
            if v:
                if i + 1 < nx and row[i + 1] + 3 < v: v = row[i + 1] + 3
                if dn:
                    if dn[i] + 3 < v: v = dn[i] + 3
                    if i + 1 < nx and dn[i + 1] + 4 < v: v = dn[i + 1] + 4
                    if i and dn[i - 1] + 4 < v: v = dn[i - 1] + 4
                row[i] = v
    return d


def rounded(land, nx, ny, rows):
    """Grow the ground of the first `rows` rows (from the south) out by GROW cells and take it back by BACK."""
    part = [land[j] for j in range(rows + GROW + 2)]
    n = len(part)
    out = far_from(part, 1, nx, n)
    grown = [bytearray(1 if v <= GROW * 3 else 0 for v in row) for row in out]
    back = far_from(grown, 0, nx, n)
    added = 0
    for j in range(rows):
        row, b = land[j], back[j]
        for i in range(nx):
            if not row[i] and b[i] > BACK * 3:
                row[i] = 1
                added += 1
    return added


def dist2(x, y, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = 0 if dx == dy == 0 else max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)))
    return (x - a[0] - dx * t) ** 2 + (y - a[1] - dy * t) ** 2


for p in sys.argv[1:]:
    main(p)
