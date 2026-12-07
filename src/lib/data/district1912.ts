/**
 * The district coming up, year by year: every building of Goad's 1912 atlas, each rising in the year
 * given for it by scripts/build-goad-order.py. Where the City's property records give a year
 * (scripts/build-goad-years.py) it is used. Where no year is recorded, because the building has gone,
 * it is given one at random, spread evenly from 1887 to 1912 and in no order of place, so the district
 * fills in gradually; that year is a stand-in, not a record, and is the same on every card. Nothing
 * comes up before the ground under it was filled.
 */
import type { GrowthBuilding } from './stops'
import goad1912 from './goad1912.json'
import goad1912Years from './goad1912Years.json'
import { cprLine1912 } from './cpr1912'

function inRingOf(lon: number, lat: number, ring: number[][]) {
  let c = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

export const district = (['brick', 'frame'] as const).flatMap((kind) =>
  (goad1912[kind] as number[][][]).map((ring, i) => {
    const lon = ring.reduce((a, p) => a + p[0], 0) / ring.length
    const lat = ring.reduce((a, p) => a + p[1], 0) / ring.length
    return { kind, i, ring: ring as [number, number][], lon, lat, at: (goad1912Years.at[kind] as number[])[i] }
  }),
)
/**
 * Whether the railway's main line, as the map draws it, runs through a building or within 4 m of its
 * outline. The line is read by eye off the same atlas and is good to about 10 m, so sheds that stood
 * beside the track come out drawn on it; those are left off the map, so nothing sits on the line.
 */
const KX = 72_600, KY = 111_200
const lineSamples = cprLine1912.flatMap((a, i) => {
  const b = cprLine1912[i + 1]
  if (!b) return [a]
  const n = Math.max(1, Math.ceil(Math.hypot((b[0] - a[0]) * KX, (b[1] - a[1]) * KY) / 3))
  return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n])
})
const onTheLine = new Set(
  district
    .filter((b) => lineSamples.some(([lon, lat]) => Math.abs(lon - b.lon) < 0.002 && (inRingOf(lon, lat, b.ring) || b.ring.some((v) => Math.hypot((v[0] - lon) * KX, (v[1] - lat) * KY) < 4))))
    .map((b) => `${b.kind}${b.i}`),
)
/** How many of the atlas's buildings are left off because the line runs through them. */
export const leftOffTheLine = onTheLine.size
/**
 * A building's outline tidied for drawing. The footprints were traced by colour from a scan of the atlas,
 * so many carry jitter along their walls, and about one in nine comes out as a wedge, a spike or a ragged
 * shape where the tracing cut a corner or ran two buildings together. Every outline has points within a
 * metre of a straight wall dropped. One that is far from its own bounding rectangle (it fills under 60%
 * of it, or under 75% of its convex outline) is drawn as a rectangle of the same area, on the same centre
 * and the same lie as that bounding rectangle. So the area and place of every building are kept; the
 * exact shape of the odd ones is not, and was not reliable to begin with.
 */
const areaOf = (p: number[][]) => Math.abs(p.reduce((t, a, i) => t + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0)) / 2
const hullOf = (pts: number[][]) => {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cr = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: number[][]) => {
    const out: number[][] = []
    for (const q of list) {
      while (out.length >= 2 && cr(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop()
      out.push(q)
    }
    return out.slice(0, -1)
  }
  return [...half(p), ...half([...p].reverse())]
}
/** Points within `tol` metres of the straight line between their neighbours, dropped (Douglas-Peucker). */
const straightened = (p: number[][], tol: number): number[][] => {
  if (p.length < 3) return p
  const [a, b] = [p[0], p[p.length - 1]]
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  let far = 0, at = 0
  for (let i = 1; i < p.length - 1; i++) {
    const d = Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / len
    if (d > far) { far = d; at = i }
  }
  if (far <= tol) return [a, b]
  return [...straightened(p.slice(0, at + 1), tol).slice(0, -1), ...straightened(p.slice(at), tol)]
}
const tidied = new Map<string, [number, number][]>()
const tidy = (b: (typeof district)[number]): [number, number][] => {
  const key = `${b.kind}${b.i}`
  const kept = tidied.get(key)
  if (kept) return kept
  const back = (q: number[][]) => q.map(([x, y]) => [b.lon + x / KX, b.lat + y / KY] as [number, number])
  const m = b.ring.map(([lon, lat]) => [(lon - b.lon) * KX, (lat - b.lat) * KY])
  // split at the point farthest from the first, so a closed outline can be straightened as two runs
  const open = m.length > 1 && m[0][0] === m[m.length - 1][0] && m[0][1] === m[m.length - 1][1] ? m.slice(0, -1) : m
  let far = 0
  open.forEach((q, i) => { if (Math.hypot(q[0] - open[0][0], q[1] - open[0][1]) > Math.hypot(open[far][0] - open[0][0], open[far][1] - open[0][1])) far = i })
  let ring = far > 0 ? [...straightened(open.slice(0, far + 1), 1).slice(0, -1), ...straightened([...open.slice(far), open[0]], 1).slice(0, -1)] : open
  if (ring.length < 3) ring = open
  const hull = hullOf(ring)
  let out = ring
  if (hull.length >= 3) {
    // the smallest rectangle round it, tried along each side of its convex outline
    let best: { area: number; w: number; d: number; cx: number; cy: number; c: number; s: number } | null = null
    hull.forEach((a, i) => {
      const n = hull[(i + 1) % hull.length]
      const t = Math.atan2(n[1] - a[1], n[0] - a[0]), c = Math.cos(t), s = Math.sin(t)
      const xs = hull.map(([x, y]) => x * c + y * s), ys = hull.map(([x, y]) => -x * s + y * c)
      const w = Math.max(...xs) - Math.min(...xs), d = Math.max(...ys) - Math.min(...ys)
      if (!best || w * d < best.area) best = { area: w * d, w, d, cx: (Math.max(...xs) + Math.min(...xs)) / 2, cy: (Math.max(...ys) + Math.min(...ys)) / 2, c, s }
    })
    const r = best as { area: number; w: number; d: number; cx: number; cy: number; c: number; s: number } | null
    const area = areaOf(ring)
    if (r && r.area > 0 && (area / r.area < 0.6 || area / areaOf(hull) < 0.75)) {
      const k = Math.sqrt(area / r.area), hw = (r.w * k) / 2, hd = (r.d * k) / 2
      out = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [(r.cx + u) * r.c - (r.cy + v) * r.s, (r.cx + u) * r.s + (r.cy + v) * r.c])
    }
  }
  const done = back(out)
  tidied.set(key, done)
  return done
}
/** The atlas's buildings up to the end of `until`, leaving out any that `skip` says to. */
export const districtTo = (until: number, skip?: (b: (typeof district)[number]) => boolean): GrowthBuilding[] =>
  district
    .filter((b) => b.at < until + 1 && !onTheLine.has(`${b.kind}${b.i}`) && !skip?.(b))
    .map((b) => ({
      name: '',
      built: b.at,
      lon: b.lon,
      lat: b.lat,
      parts: [{ kind: 'prism', x: 0, y: 0, ring: tidy(b), h: b.kind === 'brick' ? 11 : 7 }],
      // a shed out over the water stands on piles, its floor about 2 m above the sea
      piles: true,
      minBase: 2,
    }))
export const inRing = (lon: number, lat: number, ring: number[][]) => {
  let c = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

/** The index, in goad1912.json's order, of the footprint of `kind` standing at a point: the one whose ring holds it, else the nearest middle within 40 m. */
export const footprintAt = (kind: 'brick' | 'frame', lon: number, lat: number): number => {
  const rings = goad1912[kind] as number[][][]
  let best = -1
  let near = 40
  rings.forEach((ring, i) => {
    if (inRing(lon, lat, ring)) {
      best = i
      near = 0
      return
    }
    const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length
    const cy = ring.reduce((a, p) => a + p[1], 0) / ring.length
    const d = Math.hypot((cx - lon) * 72_600, (cy - lat) * 111_200)
    if (d < near) {
      near = d
      best = i
    }
  })
  return best
}
