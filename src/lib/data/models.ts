/**
 * Buildings drawn on the map for the early chapters, each built from a few
 * simple parts. They are massing studies: footprints from a scale plan where
 * there is one, forms from period photographs otherwise, and heights always
 * estimated. `evidence` says exactly what each one
 * rests on, so nothing here is mistaken for a survey.
 */

import { millSite1889, millSiteAnchor, millSiteEarly } from './millSite'
import { granvilleAnchor, granvilleBuildings1870 } from './granville1870'
import { granvilleBuildings1885, granvilleFootprints1885 } from './granville1885'
import { byrnesBlock1889, granvilleBuildings1889 } from './granville1889'
import landmarks from './landmarks.json'
import goad1912 from './goad1912.json'
import { footprintAt } from './district1912'
import viaducts1972 from './viaducts1972.json'
import expoParts from './expoParts.json'
import expo1986 from './expo1986.json'
import woodwards2010 from './woodwards2010.json'

/** One piece of a building. Distances are metres; x and y are east and north of the site before the group is turned. */
export type Part =
  | { kind: 'gable' | 'hip'; x: number; y: number; w: number; d: number; eave: number; ridge: number; rot?: number }
  | { kind: 'box'; x: number; y: number; w: number; d: number; h: number; rot?: number; z0?: number; legs?: number; drop?: number; afloat?: boolean }
  /** A building raised straight up from its real footprint: `ring` is [lon, lat] points, `h` the height in metres. x and y are unused. */
  | { kind: 'prism'; x: number; y: number; ring: [number, number][]; h: number; z0?: number; follow?: boolean }
  /** A curved form as a mesh, in metres from (x, y), z up from the ground: its triangles, and the lines drawn in ink. */
  | { kind: 'solid'; x: number; y: number; verts: [number, number, number][]; tris: [number, number, number][]; lines: [number, number][] }

export interface BuildingModel {
  id: string
  name: string
  /** Turn of the whole group, in degrees anticlockwise, so that its y axis points the way the site faces. */
  bearing: number
  parts: Part[]
  /** What the model is drawn from, and how far that evidence goes. */
  evidence: string
  /** Where the photograph or drawing can be seen. */
  imageUrl?: string
  /** `plan`: footprints measured off a scale plan. `photo`: forms read from a photograph. `type`: a building of this kind, with no image of the building itself. */
  basis: 'plan' | 'photo' | 'type'
  /** Where the parts are measured from, as [lon, lat], when that is not the site the model is shown at. */
  anchor?: [number, number]
  /** The lowest level any part stands at, in metres above the sea: a yard built out on piles sits this high over water. */
  minBase?: number
  /** Stand each part on the ground where there is ground, and on piles at `minBase` only where it is over water. */
  piles?: boolean
}

/** A block of the interurban depot: a rectangle in metres east and north of the terminal's place, from z0 up by h. */
/** A traced town without the planking it stands on: the decks on piles (the parts with legs) are left out. */
const buildingsOnly = (parts: Part[]) => parts.filter((p) => !('legs' in p && p.legs))
const depotBlock = (x0: number, x1: number, y0: number, y1: number, z0: number, h: number): Part => {
  const kx = 111_320 * Math.cos((landmarks.bcer.lat * Math.PI) / 180)
  const at = (x: number, y: number): [number, number] => [landmarks.bcer.lon + x / kx, landmarks.bcer.lat + y / 111_200]
  return { kind: 'prism', x: 0, y: 0, ring: [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)], h, z0 }
}
const prisms = (key: keyof typeof landmarks): Part[] =>
  landmarks[key].parts.map((p) => ({ kind: 'prism' as const, x: 0, y: 0, ring: p.ring as [number, number][], h: p.h }))

type Solid = Extract<Part, { kind: 'solid' }>
/** A geodesic sphere: an icosahedron split `n` times and pushed out to radius `r`, centred `z` up. Every edge is drawn, as the struts of a geodesic dome are. */
function geodesic(r: number, z: number, n: number, x = 0, y = 0): Solid {
  const t = (1 + Math.sqrt(5)) / 2
  let v: number[][] = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
  let f: number[][] = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  const norm = (p: number[]) => { const l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l] }
  v = v.map(norm)
  for (let k = 0; k < n; k++) {
    const mid = new Map<string, number>()
    const m = (a: number, b: number) => {
      const key = a < b ? `${a}:${b}` : `${b}:${a}`
      if (!mid.has(key)) { v.push(norm([(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2])); mid.set(key, v.length - 1) }
      return mid.get(key) as number
    }
    f = f.flatMap(([a, b, c]) => { const ab = m(a, b), bc = m(b, c), ca = m(c, a); return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]] })
  }
  const edges = new Set<string>()
  for (const [a, b, c] of f) for (const [p, q] of [[a, b], [b, c], [c, a]]) edges.add(p < q ? `${p}:${q}` : `${q}:${p}`)
  return {
    kind: 'solid', x, y,
    verts: v.map(([a, b, c]) => [a * r, b * r, z + c * r] as [number, number, number]),
    tris: f as [number, number, number][],
    lines: [...edges].map((e) => e.split(':').map(Number) as [number, number]),
  }
}
/**
 * A sail: a tent of `n` sides, its base of radius `r` at `z0`, its peak `h` above at (x, y), the sides
 * drawn in so the fabric sweeps up to the peak, with a mast standing 3 m above it.
 */
function sail(x: number, y: number, r: number, z0: number, h: number, n = 8): Solid {
  const verts: [number, number, number][] = [[0, 0, z0 + h], [0, 0, z0 + h + 3]]
  // three rings: the base, and two drawn in, so each face curves up like stretched fabric
  const rings = [[1, 0], [0.45, 0.4], [0.18, 0.75]]
  for (const [k, t] of rings) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; verts.push([Math.cos(a) * r * k, Math.sin(a) * r * k, z0 + h * t]) }
  const at = (ring: number, i: number) => 2 + ring * n + (i % n)
  const tris: [number, number, number][] = []
  const lines: [number, number][] = [[0, 1]]
  for (let i = 0; i < n; i++) {
    for (let ring = 0; ring < 2; ring++) {
      tris.push([at(ring, i), at(ring, i + 1), at(ring + 1, i + 1)], [at(ring, i), at(ring + 1, i + 1), at(ring + 1, i)])
      lines.push([at(ring, i), at(ring + 1, i)])
    }
    tris.push([at(2, i), at(2, i + 1), 0])
    lines.push([at(2, i), 0], [at(0, i), at(0, i + 1)])
  }
  return { kind: 'solid', x, y, verts, tris, lines }
}
/** A dome over a footprint: the ring drawn in to its middle in `bands` steps on a quarter-ellipse rising `h` from `z0`; the ink is a few rings and a radial line every `every` corners. */
function domeOver(ring: [number, number][], anchor: [number, number], z0: number, h: number, bands = 7, every = 4): Solid {
  const kx = 111_320 * Math.cos((anchor[1] * Math.PI) / 180)
  const ky = 111_200
  const pts = (ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring).map(([lon, lat]) => [(lon - anchor[0]) * kx, (lat - anchor[1]) * ky])
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length
  const n = pts.length
  const verts: [number, number, number][] = []
  for (let b = 0; b < bands; b++) {
    const t = b / bands
    const k = Math.cos((t * Math.PI) / 2)
    const z = z0 + h * Math.sin((t * Math.PI) / 2)
    for (const [x, y] of pts) verts.push([cx + (x - cx) * k, cy + (y - cy) * k, z])
  }
  verts.push([cx, cy, z0 + h])
  const top = verts.length - 1
  const tris: [number, number, number][] = []
  const lines: [number, number][] = []
  for (let b = 0; b < bands - 1; b++)
    for (let i = 0; i < n; i++) {
      const a = b * n + i, c = b * n + ((i + 1) % n), d = (b + 1) * n + i, e = (b + 1) * n + ((i + 1) % n)
      tris.push([a, c, e], [a, e, d])
      if (b % 2 === 0) lines.push([a, c])
      if (i % every === 0) lines.push([a, d])
    }
  for (let i = 0; i < n; i++) {
    const a = (bands - 1) * n + i, c = (bands - 1) * n + ((i + 1) % n)
    tris.push([a, c, top])
    if (i % every === 0) lines.push([a, top])
  }
  return { kind: 'solid', x: 0, y: 0, verts, tris, lines }
}
/**
 * A solid lofted through rings of equal length (each [x, y] points in metres, at height z), joined band to band.
 * `inkRings` are the rings drawn as loops, `inkCols` the corners whose lines run up through every band. `top`
 * closes the last ring with a fan to its middle at that height (a flat lid, or a point above it); null leaves it open.
 */
function loft(rings: { pts: number[][]; z: number }[], inkRings: number[], inkCols: number[], top: number | null): Solid {
  const n = rings[0].pts.length
  const verts = rings.flatMap(({ pts, z }) => pts.map(([x, y]) => [x, y, z] as [number, number, number]))
  const tris: [number, number, number][] = []
  const lines: [number, number][] = []
  for (let b = 0; b < rings.length - 1; b++)
    for (let i = 0; i < n; i++) {
      const a = b * n + i, c = b * n + ((i + 1) % n)
      tris.push([a, c, c + n], [a, c + n, a + n])
    }
  inkRings.forEach((b) => { for (let i = 0; i < n; i++) lines.push([b * n + i, b * n + ((i + 1) % n)]) })
  inkCols.forEach((i) => { for (let b = 0; b < rings.length - 1; b++) lines.push([b * n + i, (b + 1) * n + i]) })
  if (top != null) {
    const last = rings[rings.length - 1], L = (rings.length - 1) * n
    verts.push([last.pts.reduce((a, q) => a + q[0], 0) / n, last.pts.reduce((a, q) => a + q[1], 0) / n, top])
    const t = verts.length - 1
    for (let i = 0; i < n; i++) tris.push([L + i, L + ((i + 1) % n), t])
    if (top > last.z + 0.01) inkCols.forEach((i) => lines.push([L + i, t]))
  }
  return { kind: 'solid', x: 0, y: 0, verts, tris, lines }
}
const circle = (x: number, y: number, r: number, n = 20) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r])
/** A round drum or column from z0 to z1, its rims inked and a line up it every `every` corners (0 for none). */
const drum = (x: number, y: number, r: number, z0: number, z1: number, n = 20, every = 0): Solid =>
  loft([{ pts: circle(x, y, r, n), z: z0 }, { pts: circle(x, y, r, n), z: z1 }], [0, 1], every ? Array.from({ length: n / every }, (_, i) => i * every) : [], z1)
/** A dome of radius r rising h from z0, on a quarter-ellipse, with a rib every `every` corners. */
const cupola = (x: number, y: number, r: number, z0: number, h: number, n = 20, every = 4, bands = 5): Solid =>
  loft(Array.from({ length: bands }, (_, b) => ({ pts: circle(x, y, r * Math.cos(((b / bands) * Math.PI) / 2), n), z: z0 + h * Math.sin(((b / bands) * Math.PI) / 2) })), [0], Array.from({ length: n / every }, (_, i) => i * every), z0 + h)

/**
 * The Carnegie Library, read from two City of Vancouver Archives photographs (CVA 677-655, the 1910s, from
 * Main and Hastings; CVA 1376-27, under construction in 1902) over the City's footprint. In metres east
 * and north of the landmark's place. The footprint's north-east corner, at Main and Hastings, is rounded
 * into the bay the drum stands on.
 */
const carnegieParts = (): Part[] => {
  const anchor: [number, number] = [landmarks.carnegie.lon, landmarks.carnegie.lat]
  const kx = 111_320 * Math.cos((anchor[1] * Math.PI) / 180), ky = 111_200
  const local = (landmarks.carnegie.parts[0].ring as [number, number][]).map(([lon, lat]) => [(lon - anchor[0]) * kx, (lat - anchor[1]) * ky])
  // the building stands on the south-west corner of Main and Hastings, so the corner is its north-east one,
  // which the footprint cuts across (its 12th and 13th points). The drum's centre is set in from it along
  // the diagonal; the bay runs round it from the Hastings wall to the Main Street wall in their place.
  const C = [9.3, 10.4], R = 4.3
  const start = (110 * Math.PI) / 180, end = (-20 * Math.PI) / 180
  const bay = Array.from({ length: 9 }, (_, i) => { const a = start + ((end - start) * i) / 8; return [C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R] })
  const ring = [...local.slice(0, 11), ...bay, ...local.slice(13)]
  const toLonLat = (q: number[]): [number, number] => [anchor[0] + q[0] / kx, anchor[1] + q[1] / ky]
  const CORNICE = 12, ROOF = 17.5
  // the mansard: the walls' line at the cornice, drawn in 2.5 m by the roof's top, with a line up each long corner
  const cx = ring.reduce((a, q) => a + q[0], 0) / ring.length, cy = ring.reduce((a, q) => a + q[1], 0) / ring.length
  const inset = ring.map(([x, y]) => { const d = Math.hypot(x - cx, y - cy); const k = Math.max(0, d - 2.5) / d; return [cx + (x - cx) * k, cy + (y - cy) * k] })
  const long = (i: number) => { const a = ring[(i + ring.length - 1) % ring.length], b = ring[i], c = ring[(i + 1) % ring.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]) >= 4 && Math.hypot(c[0] - b[0], c[1] - b[1]) >= 4 }
  const corners = ring.map((_, i) => i).filter((i) => (i < 11 || i >= 11 + bay.length) && long(i))
  // the two columns stand in front of the bay, either side of its middle, to the cornice
  const mid = (start + end) / 2
  const columns = [-0.5, 0.5].map((da) => drum(C[0] + Math.cos(mid + da) * (R + 1.1), C[1] + Math.sin(mid + da) * (R + 1.1), 0.65, 0.6, CORNICE - 0.8, 10, 5))
  return [
    { kind: 'prism', x: 0, y: 0, ring: ring.map(toLonLat), h: CORNICE },
    loft([{ pts: ring, z: CORNICE }, { pts: inset, z: ROOF }], [0, 1], corners, ROOF),
    ...columns,
    drum(C[0], C[1], R + 1.6, CORNICE - 0.8, CORNICE + 0.4, 24),   // the curved cornice over the columns, with the library's name
    drum(C[0], C[1], R, CORNICE + 0.4, 19.5, 20, 5),                // the drum, with its windows
    drum(C[0], C[1], R + 0.3, 19.5, 20, 20),                        // its cornice
    cupola(C[0], C[1], R, 20, 5),                                   // the ribbed dome
    drum(C[0], C[1], 1, 25, 27, 8, 2),                              // the lantern on its posts
    cupola(C[0], C[1], 1.2, 27, 1.1, 8, 2, 3),
  ]
}

/** A footprint's long axis, as a unit vector in metres east and north, and its length. */
function longAxis(ring: [number, number][], anchor: [number, number]) {
  const kx = 111_320 * Math.cos((anchor[1] * Math.PI) / 180)
  const pts = ring.map(([lon, lat]) => [(lon - anchor[0]) * kx, (lat - anchor[1]) * 111_200])
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length
  let sxx = 0, syy = 0, sxy = 0
  for (const [x, y] of pts) { sxx += (x - cx) ** 2; syy += (y - cy) ** 2; sxy += (x - cx) * (y - cy) }
  const a = 0.5 * Math.atan2(2 * sxy, sxx - syy)
  const u = [Math.cos(a), Math.sin(a)]
  const along = pts.map(([x, y]) => (x - cx) * u[0] + (y - cy) * u[1])
  return { u, c: [cx, cy], len: Math.max(...along) - Math.min(...along) }
}
const anchorOf = (key: 'science-world' | 'canada-place' | 'bc-place'): [number, number] => [landmarks[key].lon, landmarks[key].lat]
const footprintOf = (key: 'science-world' | 'canada-place' | 'bc-place') => landmarks[key].parts[0].ring as [number, number][]

/**
 * One of the Expo landmarks from its 2009 roof parts: each part a prism at its height, except the parts
 * that are the curved forms. Science World's tallest part is its sphere; BC Place's tallest is its dome;
 * Canada Place's pitched parts between 33 and 50 m are its sails.
 */
function expoBuilding(key: 'science-world' | 'canada-place' | 'bc-place'): Part[] {
  const anchor = anchorOf(key)
  const kx = 111_320 * Math.cos((anchor[1] * Math.PI) / 180)
  const ky = 111_200
  const parts = (expoParts as unknown as Record<string, { ring: [number, number][]; h: number; roof: string }[]>)[key]
  const local = (ring: [number, number][]) => ring.map(([lon, lat]) => [(lon - anchor[0]) * kx, (lat - anchor[1]) * ky])
  const centre = (pts: number[][]) => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length]
  const area = (pts: number[][]) => Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1] }, 0)) / 2
  const tallest = Math.max(...parts.map((p) => p.h))
  const out: Part[] = []
  for (const p of parts) {
    const pts = local(p.ring)
    const [cx, cy] = centre(pts)
    if (key === 'science-world' && p.h === tallest) {
      // the sphere: centred on its part, as wide as the part, its top at the part's height
      const r = pts.reduce((a, q) => a + Math.hypot(q[0] - cx, q[1] - cy), 0) / pts.length
      out.push(geodesic(r, p.h - r, 2, cx, cy))
      continue
    }
    if (key === 'bc-place' && p.h === tallest) {
      out.push({ kind: 'prism', x: 0, y: 0, ring: p.ring, h: 30 })
      out.push(domeOver(p.ring, anchor, 30, p.h - 30))
      continue
    }
    if (key === 'canada-place' && p.roof === 'Pitched' && p.h >= 33 && p.h <= 50 && area(pts) >= 200) {
      // a sail: a tent over its part, from the roof below it to the part's height
      const r = Math.sqrt(area(pts) / Math.PI)
      out.push({ kind: 'prism', x: 0, y: 0, ring: p.ring, h: 20 })
      out.push(sail(cx, cy, r, 20, p.h - 20 - 3))
      continue
    }
    out.push({ kind: 'prism', x: 0, y: 0, ring: p.ring, h: p.h })
  }
  return out
}

// Every building of 1912, raised to an assumed height: brick at three storeys, wood at two.
const goadFootprints = (rings: number[][][], h: number): Part[] =>
  rings.map((ring) => ({ kind: 'prism' as const, x: 0, y: 0, ring: ring as [number, number][], h }))

/**
 * Decks along centrelines: each line a ribbon `half` metres either side of it, offset left and right with
 * mitred corners so the bends are smooth, `depth` deep with its underside `z0` above the ground beneath it,
 * and a pier every `every` metres. Each deck is a prism followed by its piers, so a card can lay it in.
 */
function decksAlong(lines: number[][][], anchor: [number, number], half: number, depth: number, z0: number, every: number, pier: number): Part[] {
  const kx = 111_320 * Math.cos((anchor[1] * Math.PI) / 180)
  const ky = 111_200
  const parts: Part[] = []
  for (const line of lines) {
    const pts = line.map(([lon, lat]) => [(lon - anchor[0]) * kx, (lat - anchor[1]) * ky])
    // the direction at each point: the mean of the stretches either side
    const dirs = pts.map((_, i) => {
      const a = pts[Math.max(0, i - 1)]
      const b = pts[Math.min(pts.length - 1, i + 1)]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
    })
    const left = pts.map((p, i) => [p[0] - dirs[i][1] * half, p[1] + dirs[i][0] * half])
    const right = pts.map((p, i) => [p[0] + dirs[i][1] * half, p[1] - dirs[i][0] * half])
    const ring = [...left, ...right.reverse()].map(([x, y]) => [anchor[0] + x / kx, anchor[1] + y / ky] as [number, number])
    parts.push({ kind: 'prism', x: 0, y: 0, ring, h: depth, z0, follow: true })
    // piers down to the ground along the line
    let carried = every / 2
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1]
      const [bx, by] = pts[i]
      const len = Math.hypot(bx - ax, by - ay)
      if (!len) continue
      let d = carried
      for (; d <= len; d += every) parts.push({ kind: 'box', x: ax + ((bx - ax) * d) / len, y: ay + ((by - ay) * d) / len, w: pier, d: pier, h: z0 })
      carried = d - len
    }
  }
  return parts
}

/** Each viaduct as one continuous deck: 15 m wide, 1.5 m deep, its underside 8 m up, a pier every 30 m. */
const viaductDecks = (anchor: [number, number]): Part[] =>
  decksAlong([viaducts1972.georgia as number[][], viaducts1972.dunsmuir as number[][]], anchor, 7.5, 1.5, 8, 30, 1.6)

/**
 * The SkyTrain's elevated line of 1985 as one centreline, from OpenHistoricalMap's track: the ways above
 * ground from just east of Stadium station, past Main Street station and along Terminal Avenue to the top of
 * the Grandview cut (west of there the line runs in the Dunsmuir tunnel and the open cut at Stadium, east of
 * there in the cut). OpenHistoricalMap draws each track as its own way; starting from the westmost, each way
 * is joined to the next whose start meets its end, so the line follows one track all the way and has no jog.
 */
export const guidewayLine: [number, number][] = (() => {
  const W = -123.1085, E = -123.069, S = 49.2618
  const kx = 111_320 * Math.cos((49.27 * Math.PI) / 180)
  const gap = (a: number[], b: number[]) => Math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 111_200)
  const ways = (expo1986.skytrain as { line: [number, number][]; tunnel: boolean }[])
    .filter((w) => !w.tunnel)
    .map((w) => (w.line[0][0] > w.line[w.line.length - 1][0] ? [...w.line].reverse() : w.line))
    .map((l) => l.filter((p) => p[0] >= W && p[0] <= E && p[1] >= S))
    .filter((l) => l.length >= 2)
    .sort((x, y) => x[0][0] - y[0][0])
  if (!ways.length) return []
  const line = ways[0].slice()
  const used = new Set([0])
  for (;;) {
    const last = line[line.length - 1]
    let best = -1
    let near = 8
    ways.forEach((w, i) => {
      if (used.has(i)) return
      const g = gap(w[0], last)
      if (g < near) [best, near] = [i, g]
    })
    if (best < 0) break
    used.add(best)
    line.push(...ways[best].slice(1))
  }
  return line
})()
const guidewayAnchor: [number, number] = [-123.1000, 49.2730]
/** The guideway: one deck 9 m wide for the two tracks along the line, its underside 7 m up, on piers every 30 m. */
const guideway = (): Part[] => decksAlong([guidewayLine], guidewayAnchor, 4.5, 1.8, 7, 30, 2)

/**
 * The "W" over Woodward's: a red letter on a four-legged lattice tower, standing on the roof of the store's
 * oldest corner. Two models, so the letter can be red and the tower ink.
 */
/** The top of the old store's tower block, where the W's lattice tower stood until 2006: twelve storeys at 4 m. See woodwardsStore in chapterSix.ts. */
export const STORE_TOWER_TOP = 48
function woodwardsW(old = false): BuildingModel[] {
  // today's W: on the higher roof of the kept corner (bldgid 145980 in the City's 2009 footprints).
  // the old store's: on its tower block, on a lattice tower of 25 m (Wikipedia; Heritage Vancouver gives 80 feet)
  const z0 = old ? STORE_TOWER_TOP : Math.max(...(woodwards2010.parts as { h: number; bldg: number }[]).filter((p) => p.bldg === 145980).map((p) => p.h))
  const rise = old ? 25 : 20
  type V = [number, number, number]
  // the tower: five rings drawing in as it climbs, its legs, and a brace on every face between rings
  const tiers = [[3.2, 0], [2.5, 0.25], [1.9, 0.5], [1.3, 0.75], [0.9, 1]].map(([s, f]) => [s, f * rise])
  const tv: V[] = tiers.flatMap(([s, z]) => [[-s, -s, z0 + z], [s, -s, z0 + z], [s, s, z0 + z], [-s, s, z0 + z]] as V[])
  const tl: [number, number][] = []
  tiers.forEach((_, t) => {
    for (let c = 0; c < 4; c++) {
      const a = t * 4 + c, b = t * 4 + ((c + 1) % 4)
      tl.push([a, b])
      if (t < tiers.length - 1) tl.push([a, a + 4], [a, b + 4], [b, a + 4])
    }
  })
  // the letter: four slanted strokes, each a slab, standing on the tower's top and facing Hastings Street
  const top = z0 + rise, H = 5, T = 0.95, D = 0.4
  const strokes = [[-3.3, H, -1.65, 0], [-1.65, 0, 0, H * 0.7], [0, H * 0.7, 1.65, 0], [1.65, 0, 3.3, H]]
  const wv: V[] = []
  const wt: [number, number, number][] = []
  const wl: [number, number][] = []
  for (const [xa, za, xb, zb] of strokes) {
    const o = wv.length
    for (const y of [-D, D]) wv.push([xa - T / 2, y, top + za], [xa + T / 2, y, top + za], [xb + T / 2, y, top + zb], [xb - T / 2, y, top + zb])
    wt.push([o, o + 1, o + 2], [o, o + 2, o + 3], [o + 4, o + 5, o + 6], [o + 4, o + 6, o + 7])
    for (let c = 0; c < 4; c++) {
      const a = o + c, b = o + ((c + 1) % 4)
      wt.push([a, b, b + 4], [a, b + 4, a + 4])
      wl.push([a, b], [a + 4, b + 4], [a, a + 4])
    }
  }
  const evidence = "The W over Woodward's, as a type and not measured: a letter of about 5 m on a lattice tower of about 20 m, on the roof of the store's oldest corner at Hastings and Abbott. The real one turns; this one faces Hastings Street. The W on the block since 2010 is understood to be a replica of the one taken down with the store in 2006, which the sources read do not confirm."
  const EVIDENCE_1944 = "The W over the old Woodward's store, put up in 1944 on a steel tower of 25 m (Wikipedia; Heritage Vancouver gives 80 feet), in place of a searchlight beacon. It is drawn as a type: a letter of about 5 m, not measured, on a lattice tower of that height, on the store's tower block as a photograph of 2005 shows it. The real one was red neon and turned; this one faces Hastings Street."
  const id = (name: string) => (old ? `${name}-1944` : name)
  return [
    { id: id('woodwards-w-tower'), name: "The W's tower", bearing: 0, basis: 'type', evidence: 'The lattice tower the W stands on, as a type: see the W.', parts: [{ kind: 'solid', x: 0, y: 0, verts: tv, tris: [], lines: tl }] },
    { id: id('woodwards-w'), name: "The W over Woodward's", bearing: 0, basis: 'type', evidence: old ? EVIDENCE_1944 : evidence, parts: [{ kind: 'solid', x: 0, y: 0, verts: wv, tris: wt, lines: wl }] },
  ]
}

/**
 * The mill's wharf in its first years, in metres from the mill site's anchor: an approach on piles from the shore
 * and a loading head at its outer end. Assumed in line and size (see the model's `evidence`).
 */
const pileDeck = { h: 0.4, z0: -0.4, legs: 6, drop: 2.4 }
const millWharfEarly: Part[] = [
  { kind: 'box', x: -34.2, y: 236.3, w: 84, d: 8, rot: 98.8, ...pileDeck }, // the approach from the shore
  { kind: 'box', x: -32, y: 298, w: 46, d: 14, rot: 68.3, ...pileDeck }, // the loading head
  { kind: 'box', x: -30.4, y: 302, w: 14, d: 5, rot: 68.3, h: 2.6 }, // lumber stacked on the head
  { kind: 'box', x: -35.6, y: 289, w: 12, d: 5, rot: 68.3, h: 2.2 },
  { kind: 'box', x: -32.5, y: 262, w: 9, d: 3.5, rot: 98.8, h: 1.8 }, // and along the approach
]

export const models: BuildingModel[] = [
  {
    id: 'goad-1912',
    name: 'Every building in 1912',
    bearing: 0,
    basis: 'plan',
    anchor: [-123.1, 49.281],
    evidence: `Footprints read by colour from Goad's 1912 atlas, as georectified by the City of Vancouver: pink is brick, yellow is wood. Heights are assumed, as the atlas gives none: brick at about three storeys (11 m), wood at two (7 m). Neighbouring buildings that share walls sometimes read as one footprint.`,
    parts: [...goadFootprints(goad1912.brick, 11), ...goadFootprints(goad1912.frame, 7)],
  },
  {
    id: 'carnegie-1903',
    name: 'Carnegie Library, 1903',
    bearing: 0,
    anchor: [landmarks.carnegie.lon, landmarks.carnegie.lat],
    basis: 'photo',
    imageUrl: 'https://searcharchives.vancouver.ca/city-hall-and-carnegie-public-library-buildings-at-main-and-hastings-streets',
    evidence: `Read from two City of Vancouver Archives photographs, CVA 677-655 (the 1910s, from Main and Hastings) and CVA 1376-27 (under construction, 1902), over the City's footprint. Two storeys of stone to a cornice at about 12 m, under mansard roofs drawn in to a top at 17.5 m, the 2009 LiDAR height. At the Main and Hastings corner, the building's north-east, the footprint is rounded into a bay with two columns the full two storeys before it and a curved cornice over them; on it the round drum, to about 19.5 m, its ribbed dome to 25 m and the lantern to 28 m. The heights are scaled from the photograph against the cornice; the drum's radius (4.2 m) and the columns' place are read from it. The dormers, the arched windows and the stone banding are left off.`,
    parts: carnegieParts(),
  },
  {
    id: 'woodwards-1903',
    name: "Woodward's, Hastings and Abbott",
    bearing: 0,
    basis: 'type',
    anchor: [landmarks.woodwards.lon, landmarks.woodwards.lat],
    evidence: `The large brick building on the block north of Hastings between Abbott and Cambie in Goad's 1912 atlas: the store as it stood in 1912, after its first additions, raised to an assumed 20 m. The store of 1903 was smaller and the store of later years filled the block; neither outline has been traced. It was demolished in 2006 but for its oldest corner.`,
    parts: prisms('woodwards'),
  },
  {
    id: 'library-1957',
    name: 'Central library, 1957',
    bearing: 0,
    basis: 'plan',
    anchor: [landmarks['library-1957'].lon, landmarks['library-1957'].lat],
    evidence: `Today's footprint at the north-west corner of Burrard and Robson, 750 Burrard Street, on a lot the City's property records date to 1956: the central library that opened in 1957 and served until 1995. Its LiDAR height takes in the storeys added after the library left.`,
    parts: prisms('library-1957'),
  },
  {
    id: 'science-world-1986',
    name: 'Expo Centre, 1986 (Science World)',
    bearing: 0,
    basis: 'plan',
    anchor: anchorOf('science-world'),
    evidence: `The building's parts from the City's 2009 footprints, each at its own LiDAR height: the low wings and the pedestal raised as they are, and on the sphere's part a geodesic sphere centred on it, its radius the part's, its top at the part's height of 45 m. Every strut is drawn.`,
    parts: expoBuilding('science-world'),
  },
  {
    id: 'canada-place-1986',
    name: 'Canada Place, the Canada Pavilion of 1986',
    bearing: 0,
    basis: 'plan',
    evidence: `The building's parts from the City's 2009 footprints, each at its own LiDAR height. The pitched parts between 33 and 50 m, the five large and four small roof parts down the pier, are the sails: each drawn as a tent on a mast over its part, rising from the roof to the part's height. The rest, the deck building and, at the shore end, the hotel and the office tower, are raised as they are. The footprints take in the convention centre's later additions.`,
    anchor: anchorOf('canada-place'),
    parts: expoBuilding('canada-place'),
  },
  {
    id: 'bc-place-1986',
    name: 'BC Place stadium, as it was in 1986',
    bearing: 0,
    basis: 'plan',
    evidence: `The building's parts from the City's 2009 footprints, each at its own LiDAR height. The roof part is drawn as a dome over the oval, rising from the bowl at 30 m to the part's height of 63 m: the air-supported fabric roof of 1983, which the 2009 LiDAR still records, before the masts and retractable roof of 2011.`,
    anchor: anchorOf('bc-place'),
    parts: expoBuilding('bc-place'),
  },
  {
    id: 'cn-station-1919',
    name: 'Canadian Northern station, 1919',
    bearing: 0,
    basis: 'plan',
    anchor: [landmarks['cn-station'].lon, landmarks['cn-station'].lat],
    evidence: `Today's Pacific Central Station on the False Creek flats, opened in 1919 as the Canadian Northern's terminal, from the City's footprint and 2009 LiDAR height. The LiDAR height is the mean over the roof, lower than the central hall.`,
    parts: prisms('cn-station'),
  },
  {
    id: 'city-hall-1907',
    name: 'City Hall, 1898 to 1929',
    bearing: 0,
    basis: 'plan',
    anchor: [-123.10025, 49.28073],
    evidence: `The building marked City Hall in Goad's 1912 atlas: the old market hall on Westminster Avenue (Main Street), behind the Carnegie Library, the city hall from 1898 to 1929. Drawn at an assumed 14 m, about three storeys; its height has not been checked.`,
    parts: [{ kind: 'prism', x: 0, y: 0, ring: goad1912.brick[footprintAt('brick', -123.10025, 49.28073)] as [number, number][], h: 14 }],
  },
  {
    id: 'bcer-1912',
    name: 'BC Electric Railway terminal, about 1913',
    bearing: 0,
    basis: 'photo',
    anchor: [landmarks.bcer.lon, landmarks.bcer.lat],
    evidence: `Read from the postcard of about 1913 (City of Vancouver Archives, AM1052 P-206), which is a retouched view, not a plain photograph. It shows a plain rectangular block on the corner: a long front of about ten bays and a short front of five, a heavy cornice, a low hipped roof set back behind it, a clock in a small pediment over the short front, and at street level an open bay in the short front where the tracks curve in. The long front is taken to be the one on Carrall Street and the short one, with the bay, the one on Hastings, since the atlas draws the track turning in from Hastings. The block is drawn about 22 m by 58 m on the corner of today's lot at 425 Carrall Street, not on the atlas's outline, which the colour reading gives as an irregular shape; its size is read from the lot and the bays, not measured. The roof is drawn as two steps, for a hip. The heritage register gives six storeys; the postcard shows an arcaded ground floor and four rows of windows above it. It is drawn about 22 m to the cornice.`,
    parts: [
      // street level: the east side along Carrall, and the back of the west side; the front of the west side is the open bay
      depotBlock(17, 25, -36, 22, 0, 6),
      depotBlock(3, 17, -36, 2, 0, 6),
      // the piers of the bay on Hastings
      depotBlock(3, 4.4, 20.6, 22, 0, 6),
      depotBlock(9.6, 11, 20.6, 22, 0, 6),
      // the floors above, the cornice, and the hipped roof in two steps
      depotBlock(3, 25, -36, 22, 6, 15.4),
      depotBlock(2.3, 25.7, -36.7, 22.7, 21.4, 0.9),
      depotBlock(4.6, 23.4, -34.4, 20.4, 22.3, 2),
      depotBlock(8.5, 19.5, -30.5, 16.5, 24.3, 1.8),
      // the clock's pediment over the Hastings front
      depotBlock(12, 16, 21.4, 22.4, 22.3, 2.6),
    ],
  },
  {
    id: 'bcer-1911',
    name: 'BC Electric Railway terminal, 1911',
    bearing: 0,
    basis: 'plan',
    anchor: [landmarks.bcer.lon, landmarks.bcer.lat],
    evidence: `Today's footprint at 425 Carrall Street. The 2009 LiDAR height there is not the building's, so it is drawn at six storeys, about 24 m, as the heritage register describes it. The footprint may take in more than the terminal.`,
    parts: prisms('bcer'),
  },
  {
    id: 'hastings-mill-1889',
    name: 'Hastings Mill, as surveyed in 1889',
    bearing: 0,
    basis: 'plan',
    anchor: millSiteAnchor,
    minBase: 2,
    piles: true,
    evidence:
      `Footprints, positions and orientations are measured off the 1889 fire insurance plan of the mill site (Dakin Publishing Co., sheet 13; City of Vancouver Archives, MAP 338, LEG1319.489), read by eye from the scan and good to a few metres. The plan was tied to the ground by Dunlevy Avenue and Railway Street. The ground under the yard is the plan's dry ground, which the 1885 fire insurance map's inset of the mill confirms; the corner the plan marks as still being filled is left as water. Roof forms and heights are estimates from the plan's storey counts and the 1872 photograph. This is the site in November 1889, two years after this chapter ends.`,
    imageUrl: 'https://searcharchives.vancouver.ca/plan-of-vancouver-1889-fire-map-hastings-saw-mill-to-dunlevy-avenue',
    parts: millSite1889,
  },
  {
    id: 'hastings-mill-early',
    name: 'Hastings Mill, before the railway',
    bearing: 0,
    basis: 'plan',
    anchor: millSiteAnchor,
    minBase: 2,
    piles: true,
    evidence:
      `The wharf is not the plan's: the 1889 plan draws a wharf 80 m by 45 m, built up over two decades of filling and stacking, which is too large for the mill's first years. Here it is drawn as a timber wharf of the kind such a mill had, and as the 1872 photograph (CVA 371-3178) suggests: a narrow planked approach on piles from the shore, about 8 m wide, to a loading head about 46 m by 14 m where a ship lies, with lumber stacked on it. Its line and size are assumed; only its place, on the plan's wharf, is from a record. Footprints, positions and orientations are measured off the 1889 fire insurance plan of the mill site (Dakin Publishing Co., sheet 13; City of Vancouver Archives, MAP 338, LEG1319.489), read by eye from the scan and good to a few metres. The plan was tied to the ground by Dunlevy Avenue and Railway Street. Roof forms and heights are estimates from the plan's storey counts and the 1872 photograph. For the 1860s and 1870s the 1889 layout is thinned to the mill, its engine house and stack, the wharf, the store, the boarding house and five dwellings, which is roughly what the 1872 photograph shows. Which of the 1889 buildings actually stood that early is not established.`,
    imageUrl: 'https://searcharchives.vancouver.ca/plan-of-vancouver-1889-fire-map-hastings-saw-mill-to-dunlevy-avenue',
    parts: [...millSiteEarly.filter((p) => !(p.kind === 'box' && p.legs)), ...millWharfEarly],
  },
  {
    id: 'granville-1870',
    name: 'Granville, as surveyed in March 1870',
    bearing: 0,
    basis: 'plan',
    anchor: granvilleAnchor,
    minBase: 1.5,
    piles: true,
    evidence:
      `Footprints, positions and orientations are measured off the 1870 Plan of the Town of Granville (J. B. Launders, Lands and Works Office; City of Vancouver Archives, MAP 978), read by eye from the scan and good to a metre or two. The plan was tied to the ground by its own scale bar and by Abbott, Water, Cordova and Cambie streets. It names only the Jail and the Custom House. The L-shaped building at the foot of Carrall Street is unnamed; it is taken to be Deighton's. Roofs and heights are assumed: the plan gives footprints only.`,
    imageUrl: 'https://searcharchives.vancouver.ca/plan-of-town-of-granville-burrard-inlet-b-c',
    parts: granvilleBuildings1870,
  },
  // The same plan in two pieces, so the saloon can stand first and the rest of the town come up after it.
  {
    id: 'granville-1870-saloon',
    name: 'The building at the foot of Carrall Street, from the 1870 plan',
    bearing: 0,
    basis: 'plan',
    anchor: granvilleAnchor,
    minBase: 1.5,
    piles: true,
    evidence: 'The L-shaped building at the foot of Carrall Street on the 1870 Plan of the Town of Granville, taken to be Deighton\'s: see "Granville, as surveyed in March 1870". It stands here for the saloon of 1867, of which no plan or photograph is known.',
    imageUrl: 'https://searcharchives.vancouver.ca/plan-of-town-of-granville-burrard-inlet-b-c',
    parts: granvilleBuildings1870.slice(0, 2),
  },
  {
    id: 'granville-1870-rest',
    name: 'The other eight buildings of Granville, from the 1870 plan',
    bearing: 0,
    basis: 'plan',
    anchor: granvilleAnchor,
    minBase: 1.5,
    piles: true,
    evidence: 'The Jail, the Custom House and six unnamed buildings on the 1870 Plan of the Town of Granville: see "Granville, as surveyed in March 1870". When each was built between 1867 and 1870 is not recorded; they are shown coming up in order of distance from the saloon.',
    imageUrl: 'https://searcharchives.vancouver.ca/plan-of-town-of-granville-burrard-inlet-b-c',
    parts: granvilleBuildings1870.slice(2),
  },
  {
    id: 'granville-1885',
    name: 'Granville, as mapped in August 1885',
    bearing: 0,
    basis: 'plan',
    anchor: granvilleAnchor,
    minBase: 1.5,
    piles: true,
    evidence:
      `Footprints, positions and uses are read by eye off the Sanborn fire insurance map of August 1885 (City of Vancouver Archives, MAP 553). The map was fitted to the 1870 government plan by the four corners of the block between Abbott and Carrall; it draws that block about 5 m deeper than the survey does, so positions are good to a few metres. Only the main buildings are traced. Storeys are the map's; roof forms and heights in metres are assumed. The planking the map draws on piles, under the Sunnyside Hotel and along Front Street, is traced but not drawn: only the buildings are shown.`,
    imageUrl: 'https://searcharchives.vancouver.ca/granville-townsite-b-c-aug-1885',
    parts: buildingsOnly(granvilleBuildings1885),
  },
  {
    id: 'granville-1885-burned',
    name: 'Granville after the fire of 13 June 1886',
    bearing: 0,
    basis: 'plan',
    anchor: granvilleAnchor,
    evidence:
      `The footprints of the buildings on the August 1885 fire insurance map, left flat on the ground to stand for what the fire destroyed. More was built between that map and the fire, so this understates the loss.`,
    imageUrl: 'https://searcharchives.vancouver.ca/granville-townsite-b-c-aug-1885',
    parts: granvilleFootprints1885,
  },
  {
    id: 'byrnes-block',
    name: 'Byrnes Block, 1886 to 1887',
    bearing: 0,
    basis: 'plan',
    anchor: [-123.10459, 49.283263],
    evidence:
      `The building as it stands today: its footprint from the City's 2015 building footprints and its height (10.4 m) from the City's 2009 LiDAR, at 2 Water Street and 203-221 Carrall Street. It was built in 1886 to 1887 and enlarged after the railway arrived, so today's outline is larger than the first building.`,
    imageUrl: 'https://historicplaces.ca/en/rep-reg/place-lieu.aspx?id=2529',
    parts: [{ kind: 'box', x: 0, y: 0, w: 42.7, d: 21.8, h: 10.4, rot: 74.2 }],
  },
  {
    id: 'granville-1889',
    name: 'The rebuilt town between Cambie and Carrall, 1889',
    bearing: 0,
    basis: 'plan',
    anchor: granvilleAnchor,
    minBase: 1.5,
    piles: true,
    evidence:
      `Footprints, positions and storeys are read by eye off two sheets of the 1889 Dakin fire insurance plan (City of Vancouver Archives, LEG1319.479 and LEG1319.480), each fitted to the 1870 townsite plan by its lot lines. Positions are good to a few metres. Only the main buildings are traced; heights in metres and roof forms are assumed. The planking on piles north of Water Street is traced but not drawn: only the buildings are shown.`,
    imageUrl: 'https://searcharchives.vancouver.ca/plan-of-vancouver-1889-fire-map-water-street-to-abbott-street-to-dupont-street-to-carrall-street',
    parts: buildingsOnly(granvilleBuildings1889),
  },
  {
    id: 'byrnes-block-1889',
    name: 'Byrnes Block, as drawn in 1889',
    bearing: 0,
    basis: 'plan',
    anchor: granvilleAnchor,
    evidence:
      `The building at the south-west corner of Water and Carrall on the 1889 Dakin plan: two storeys, with a bakery and two saloons on the ground floor, drawn with heavy walls. Taken to be the Byrnes Block from its corner and its date; the plan does not name it. Smaller than the building today, which was added to later.`,
    imageUrl: 'https://searcharchives.vancouver.ca/plan-of-vancouver-1889-fire-map-water-street-to-abbott-street-to-dupont-street-to-carrall-street',
    parts: byrnesBlock1889,
  },
  {
    id: 'saloon-1867',
    name: 'Deighton\'s saloon, 1867',
    // Water Street runs about 15 degrees off east-west here.
    bearing: -15,
    basis: 'type',
    evidence:
      'No photograph of the 1867 Globe Saloon is held by the City of Vancouver Archives; the only image of it there is a newspaper drawing made in 1940. The Canadian Encyclopedia says only that mill workers put it up within a day, so it is drawn as a single small plank shed. Its size and position on the lot are assumed.',
    parts: [{ kind: 'gable', x: -7, y: -6, w: 7.5, d: 4, eave: 2.4, ridge: 3.6 }],
  },
  {
    id: 'cpr-trestle-1887',
    name: 'The railway trestle across the bay, 1887',
    bearing: 0,
    basis: 'photo',
    anchor: [-123.111055, 49.286153],
    evidence:
      'The City of Vancouver Archives photograph of the crowd at the first train (LGN 460) shows a long timber trestle on piles running over open water from the station toward the town, with cars standing on it. The map draws one deck on piles, about 270 m long, in a straight line from the west edge of the old townsite to the shore at the end of the line. That there was a trestle is from the photograph; its exact line, length and where it met the filled roadbed are assumed, and the photograph does not settle whether it carried the main line or a siding. Like the train, it is drawn wider than life (a 12 m deck, with a row of piles every 13.5 m standing out to either side) so that it can be seen.',
    imageUrl: 'https://searcharchives.vancouver.ca/crowds-at-c-p-r-station-viewing-arrival-of-first-train-in-vancouver',
    // the deck, and a bent of piles under it every 13.5 m, each standing out past the deck on both sides
    parts: [
      { kind: 'box', x: 0, y: 0, w: 270, d: 12, rot: -1.7, ...pileDeck },
      ...Array.from({ length: 21 }, (_, k): Part => {
        const t = -135 + k * 13.5, a = (-1.7 * Math.PI) / 180
        return { kind: 'box', x: t * Math.cos(a), y: t * Math.sin(a), w: 1.6, d: 22, rot: -1.7, ...pileDeck, legs: 5 }
      }),
    ],
  },
  {
    id: 'first-train-1887',
    name: 'The first train: Engine 374, its tender and cars',
    bearing: 0, // set from the way it is travelling
    basis: 'photo',
    evidence:
      'Read from two City of Vancouver Archives photographs of 23 May 1887. Can P5 shows Engine 374 from the front: a wide funnel stack, a headlamp, a bell and two domes on the boiler, a cab, a pilot at the front and a tender behind. LGN 460 shows passenger cars with raised clerestory roofs standing behind it. The engine is drawn at about the length of a locomotive of its kind (some 10 m, plus tender). How many cars the train had is assumed: a baggage car and two coaches are drawn. The garlands and the Jubilee portrait are left off. Drawn about three times life size so that it can be seen.',
    imageUrl: 'https://searcharchives.vancouver.ca/engine-374-of-first-c-p-r-passenger-train-to-arrive-in-vancouver',
    parts: [
      // the engine, its front at y = 0 so that it stops at the end of the line
      { kind: 'box', x: 0, y: -0.6, w: 2.4, d: 1.2, h: 0.8 },             // pilot
      { kind: 'box', x: 0, y: -5.3, w: 2.6, d: 8.2, h: 1.3 },             // frame and wheels
      { kind: 'box', x: 0, y: -4.2, w: 1.6, d: 6.0, h: 1.6, z0: 1.3 },    // boiler
      { kind: 'box', x: 0, y: -1.35, w: 0.6, d: 0.5, h: 0.7, z0: 2.9 },   // headlamp
      { kind: 'box', x: 0, y: -2.2, w: 0.5, d: 0.5, h: 1.1, z0: 2.9 },    // stack
      { kind: 'box', x: 0, y: -2.2, w: 1.5, d: 1.5, h: 0.7, z0: 4.0 },    // its wide funnel top
      { kind: 'box', x: 0, y: -3.9, w: 0.8, d: 0.8, h: 0.7, z0: 2.9 },    // sand dome
      { kind: 'box', x: 0, y: -5.6, w: 0.8, d: 0.8, h: 0.8, z0: 2.9 },    // steam dome
      { kind: 'gable', x: 0, y: -8.3, w: 2.9, d: 2.2, eave: 3.7, ridge: 4.0, rot: 90 }, // cab
      { kind: 'box', x: 0, y: -12.6, w: 2.8, d: 5.6, h: 2.6 },            // tender
      // a baggage car and two coaches, each with a clerestory along its roof
      { kind: 'box', x: 0, y: -23.7, w: 3, d: 15, h: 3.8 },
      { kind: 'box', x: 0, y: -23.7, w: 1.4, d: 13.4, h: 0.5, z0: 3.8 },
      { kind: 'box', x: 0, y: -41.2, w: 3, d: 18, h: 3.8 },
      { kind: 'box', x: 0, y: -41.2, w: 1.4, d: 16.4, h: 0.5, z0: 3.8 },
      { kind: 'box', x: 0, y: -60.2, w: 3, d: 18, h: 3.8 },
      { kind: 'box', x: 0, y: -60.2, w: 1.4, d: 16.4, h: 0.5, z0: 3.8 },
    ],
  },
  {
    id: 'passenger-train-1910',
    name: 'A Canadian Pacific passenger train',
    bearing: 0, // set from the way it is travelling
    basis: 'type',
    evidence:
      'A steam passenger train of about 1910, as a type: no particular train. The engine has a straight stack, two domes, a cab and a pilot, with a tender behind; then a baggage car and four coaches, each with a raised clerestory along its roof, as cars of the time had. Lengths are about those of the time (an engine of some 12 m, coaches of 22 m). It is drawn from its front, so each car turns on its own as the line bends, and larger than life so that it can be seen.',
    parts: [
      // the engine, its front at y = 0 so that it stops at the end of its run
      { kind: 'box', x: 0, y: -0.6, w: 2.4, d: 1.2, h: 0.8 },             // pilot
      { kind: 'box', x: 0, y: -6.1, w: 2.7, d: 9.8, h: 1.4 },             // frame and wheels
      { kind: 'box', x: 0, y: -5.0, w: 1.9, d: 7.6, h: 1.9, z0: 1.4 },    // boiler
      { kind: 'box', x: 0, y: -1.45, w: 0.6, d: 0.5, h: 0.7, z0: 3.3 },   // headlamp
      { kind: 'box', x: 0, y: -2.4, w: 0.7, d: 0.7, h: 1.0, z0: 3.3 },    // straight stack
      { kind: 'box', x: 0, y: -4.6, w: 0.9, d: 0.9, h: 0.6, z0: 3.3 },    // sand dome
      { kind: 'box', x: 0, y: -6.6, w: 0.9, d: 0.9, h: 0.7, z0: 3.3 },    // steam dome
      { kind: 'gable', x: 0, y: -9.9, w: 3.0, d: 2.4, eave: 3.9, ridge: 4.2, rot: 90 }, // cab
      { kind: 'box', x: 0, y: -14.1, w: 2.9, d: 5.4, h: 2.9 },            // tender
      // a baggage car and four coaches
      { kind: 'box', x: 0, y: -26.2, w: 3, d: 18, h: 3.9 },
      { kind: 'box', x: 0, y: -26.2, w: 1.4, d: 16.4, h: 0.5, z0: 3.9 },
      { kind: 'box', x: 0, y: -46.8, w: 3, d: 22, h: 3.9 },
      { kind: 'box', x: 0, y: -46.8, w: 1.4, d: 20.4, h: 0.5, z0: 3.9 },
      { kind: 'box', x: 0, y: -69.4, w: 3, d: 22, h: 3.9 },
      { kind: 'box', x: 0, y: -69.4, w: 1.4, d: 20.4, h: 0.5, z0: 3.9 },
      { kind: 'box', x: 0, y: -92.0, w: 3, d: 22, h: 3.9 },
      { kind: 'box', x: 0, y: -92.0, w: 1.4, d: 20.4, h: 0.5, z0: 3.9 },
      { kind: 'box', x: 0, y: -114.6, w: 3, d: 22, h: 3.9 },
      { kind: 'box', x: 0, y: -114.6, w: 1.4, d: 20.4, h: 0.5, z0: 3.9 },
    ],
  },
  {
    id: 'freight-train-1935',
    name: 'A freight train, with men riding on the cars',
    bearing: 0, // set from the way it is travelling
    basis: 'type',
    evidence:
      'A steam freight train of the 1930s, as a type: no particular train. A large engine with a short stack, two domes and a cab, a long tender, eight boxcars each with a walkway along its roof, and a caboose with a lookout on top. The small blocks on the car roofs stand for the men: the trekkers rode on top of cars like these. How many cars the train had and how many men rode each one are not given; three figures are drawn on each car. Lengths are about those of the time (boxcars of 12 m). It is drawn from its front, so each car turns on its own as the line bends, and larger than life so that it can be seen.',
    parts: [
      // the engine, its front at y = 0
      { kind: 'box', x: 0, y: -0.5, w: 2.6, d: 1.0, h: 0.9 },              // pilot
      { kind: 'box', x: 0, y: -7.3, w: 2.9, d: 12.6, h: 1.6 },             // frame and wheels
      { kind: 'box', x: 0, y: -5.8, w: 2.2, d: 9.6, h: 2.2, z0: 1.6 },     // boiler
      { kind: 'box', x: 0, y: -1.3, w: 0.6, d: 0.5, h: 0.6, z0: 3.8 },     // headlamp
      { kind: 'box', x: 0, y: -2.3, w: 0.8, d: 0.8, h: 0.6, z0: 3.8 },     // short stack
      { kind: 'box', x: 0, y: -5.0, w: 1.0, d: 1.0, h: 0.5, z0: 3.8 },     // sand dome
      { kind: 'box', x: 0, y: -7.6, w: 1.0, d: 1.0, h: 0.5, z0: 3.8 },     // steam dome
      { kind: 'box', x: 0, y: -12.2, w: 3.1, d: 2.8, h: 4.4 },             // cab
      { kind: 'box', x: 0, y: -18.5, w: 3.0, d: 9.0, h: 3.4 },             // tender
      // eight boxcars, each with its roof walk and men on top
      { kind: 'box', x: 0, y: -29.5, w: 3, d: 12.2, h: 3.9 },
      { kind: 'box', x: 0, y: -29.5, w: 0.6, d: 12.2, h: 0.2, z0: 3.9 },
      { kind: 'box', x: -0.7, y: -25.9, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0.6, y: -29.1, w: 0.5, d: 0.5, h: 1.6, z0: 3.9 },
      { kind: 'box', x: -0.5, y: -32.7, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0, y: -42.3, w: 3, d: 12.2, h: 3.9 },
      { kind: 'box', x: 0, y: -42.3, w: 0.6, d: 12.2, h: 0.2, z0: 3.9 },
      { kind: 'box', x: -0.7, y: -38.7, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0.6, y: -41.9, w: 0.5, d: 0.5, h: 1.6, z0: 3.9 },
      { kind: 'box', x: -0.5, y: -45.5, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0, y: -55.1, w: 3, d: 12.2, h: 3.9 },
      { kind: 'box', x: 0, y: -55.1, w: 0.6, d: 12.2, h: 0.2, z0: 3.9 },
      { kind: 'box', x: -0.7, y: -51.5, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0.6, y: -54.7, w: 0.5, d: 0.5, h: 1.6, z0: 3.9 },
      { kind: 'box', x: -0.5, y: -58.3, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0, y: -67.9, w: 3, d: 12.2, h: 3.9 },
      { kind: 'box', x: 0, y: -67.9, w: 0.6, d: 12.2, h: 0.2, z0: 3.9 },
      { kind: 'box', x: -0.7, y: -64.3, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0.6, y: -67.5, w: 0.5, d: 0.5, h: 1.6, z0: 3.9 },
      { kind: 'box', x: -0.5, y: -71.1, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0, y: -80.7, w: 3, d: 12.2, h: 3.9 },
      { kind: 'box', x: 0, y: -80.7, w: 0.6, d: 12.2, h: 0.2, z0: 3.9 },
      { kind: 'box', x: -0.7, y: -77.1, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0.6, y: -80.3, w: 0.5, d: 0.5, h: 1.6, z0: 3.9 },
      { kind: 'box', x: -0.5, y: -83.9, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0, y: -93.5, w: 3, d: 12.2, h: 3.9 },
      { kind: 'box', x: 0, y: -93.5, w: 0.6, d: 12.2, h: 0.2, z0: 3.9 },
      { kind: 'box', x: -0.7, y: -89.9, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0.6, y: -93.1, w: 0.5, d: 0.5, h: 1.6, z0: 3.9 },
      { kind: 'box', x: -0.5, y: -96.7, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0, y: -106.3, w: 3, d: 12.2, h: 3.9 },
      { kind: 'box', x: 0, y: -106.3, w: 0.6, d: 12.2, h: 0.2, z0: 3.9 },
      { kind: 'box', x: -0.7, y: -102.7, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0.6, y: -105.9, w: 0.5, d: 0.5, h: 1.6, z0: 3.9 },
      { kind: 'box', x: -0.5, y: -109.5, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0, y: -119.1, w: 3, d: 12.2, h: 3.9 },
      { kind: 'box', x: 0, y: -119.1, w: 0.6, d: 12.2, h: 0.2, z0: 3.9 },
      { kind: 'box', x: -0.7, y: -115.5, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      { kind: 'box', x: 0.6, y: -118.7, w: 0.5, d: 0.5, h: 1.6, z0: 3.9 },
      { kind: 'box', x: -0.5, y: -122.3, w: 0.5, d: 0.5, h: 1.0, z0: 3.9 },
      // the caboose and its lookout
      { kind: 'box', x: 0, y: -130.3, w: 2.9, d: 9, h: 3.4 },
      { kind: 'box', x: 0, y: -130.3, w: 1.6, d: 2.2, h: 0.9, z0: 3.4 },
    ],
  },
  {
    id: 'steamship-1910',
    name: 'A Pacific steamship',
    bearing: 0, // set from the way it is travelling
    basis: 'type',
    evidence:
      "A Pacific liner of the 1890s to 1910s, as a type: no particular ship. It is drawn at about the size of the Canadian Pacific's first Empress liners (some 140 m long and 16 m wide), with a long narrow hull drawn in to a point at the bow and rounded at the stern, deck houses, a bridge, two funnels and three masts, as photographs of those ships show them. The hull's taper is stepped. Drawn larger than life so that it can be seen.",
    parts: [
      // the hull, drawn in toward the bow in steps and rounded at the stern
      { kind: 'box', x: 0, y: -4, w: 15, d: 92, h: 7, afloat: true },
      { kind: 'box', x: 0, y: 47, w: 12, d: 10, h: 7, afloat: true },
      { kind: 'box', x: 0, y: 56, w: 8.5, d: 8, h: 7.3, afloat: true },
      { kind: 'box', x: 0, y: 63, w: 5, d: 6, h: 7.6, afloat: true },
      { kind: 'box', x: 0, y: 68.5, w: 2, d: 5, h: 7.9, afloat: true },
      { kind: 'box', x: 0, y: -54, w: 12, d: 8, h: 7, afloat: true },
      { kind: 'box', x: 0, y: -60.5, w: 8, d: 5, h: 7, afloat: true },
      // the deck houses, the boat deck above them and the bridge
      { kind: 'box', x: 0, y: -2, w: 11, d: 66, h: 2.6, z0: 7, afloat: true },
      { kind: 'box', x: 0, y: -2, w: 8, d: 46, h: 2.4, z0: 9.6, afloat: true },
      { kind: 'box', x: 0, y: 23, w: 12, d: 4, h: 2.4, z0: 12, afloat: true },
      // two funnels and three masts
      { kind: 'box', x: 0, y: 8, w: 3.4, d: 4.2, h: 10, z0: 12, afloat: true },
      { kind: 'box', x: 0, y: -12, w: 3.4, d: 4.2, h: 10, z0: 12, afloat: true },
      { kind: 'box', x: 0, y: 44, w: 0.7, d: 0.7, h: 22, z0: 7, afloat: true },
      { kind: 'box', x: 0, y: -28, w: 0.7, d: 0.7, h: 20, z0: 12, afloat: true },
      { kind: 'box', x: 0, y: -46, w: 0.7, d: 0.7, h: 22, z0: 7, afloat: true },
    ],
  },
  {
    id: 'streetcar-1955',
    name: 'A streetcar',
    bearing: 0, // set from the way it is travelling
    basis: 'type',
    evidence: 'A single car at the length of the BC Electric cars of the 1950s, as a type: no particular car. Drawn larger than life so that it can be seen.',
    parts: [{ kind: 'box', x: 0, y: 0, w: 2.6, d: 15, h: 3.4 }],
  },
  {
    id: 'interurban-1911',
    name: 'A BC Electric interurban train of two cars',
    bearing: 0, // set from the way it is travelling
    basis: 'type',
    evidence: 'Two coupled passenger cars, each about 15.5 m long and 2.9 m wide with a raised clerestory along the roof and a trolley pole, as a type: no particular car of the BC Electric fleet is drawn, and how many cars a train ran is assumed. The postcard of the terminal (AM1052 P-206) shows a car entering under the building on Carrall Street. Drawn about twice life size so that it can be seen.',
    parts: [
      // the leading car, its front at y = 0 so that it stops at the terminal
      { kind: 'box', x: 0, y: -7.75, w: 2.9, d: 15.5, h: 3.4 },
      { kind: 'box', x: 0, y: -7.75, w: 1.4, d: 13, h: 0.45, z0: 3.4 },   // clerestory
      { kind: 'box', x: 0, y: -11.5, w: 0.15, d: 5, h: 0.15, z0: 4.4 },   // trolley pole
      // the second car, coupled behind it
      { kind: 'box', x: 0, y: -24.05, w: 2.9, d: 15.5, h: 3.4 },
      { kind: 'box', x: 0, y: -24.05, w: 1.4, d: 13, h: 0.45, z0: 3.4 },
      { kind: 'box', x: 0, y: -27.8, w: 0.15, d: 5, h: 0.15, z0: 4.4 },
    ],
  },
  {
    id: 'viaducts-1972',
    name: 'The Georgia and Dunsmuir viaducts, 1972',
    bearing: 0,
    basis: 'plan',
    anchor: [-123.1035, 49.2774],
    evidence: "Each viaduct as one deck along its centreline from the City's street data, which keeps the 1972 alignment: 15 m wide, 1.5 m deep, kept 8 m above the ground beneath it, on piers every 30 m. The real deck ran at its own grade, meeting the ground at each end; that profile is not traced.",
    parts: viaductDecks([-123.1035, 49.2774]),
  },
  {
    id: 'skytrain-1985',
    name: 'The SkyTrain guideway, 1985',
    bearing: 0,
    basis: 'plan',
    anchor: guidewayAnchor,
    evidence: "The elevated stretch of the first line, on OpenHistoricalMap's track dated 11 December 1985, from just east of Stadium station past Main Street station and along Terminal Avenue to the Grandview cut: one deck 9 m wide for the two tracks, 1.8 m deep, its underside kept 7 m above the ground beneath it, on piers every 30 m. Its real height varies along the line and is not traced; which stretches stand on the guideway and which run at grade is read from the line's course, not from a survey.",
    parts: guideway(),
  },
  ...woodwardsW(),
  ...woodwardsW(true),
  {
    id: 'skytrain-car-1985',
    name: 'A SkyTrain',
    bearing: 0, // set from the way it is travelling
    basis: 'type',
    evidence: "A four-car train of the first line's Mark I cars, each about 12.7 m long and 2.5 m wide, as a type: no particular train. It rides on the deck of the modelled guideway, 8.8 m up.",
    parts: [-19.2, -6.4, 6.4, 19.2].map((y) => ({ kind: 'box' as const, x: 0, y, w: 2.5, d: 12.2, h: 3.2, z0: 8.8 })),
  },
  {
    id: 'lumber-ship-1872',
    name: 'A lumber ship at the mill wharf',
    bearing: 0, // set from the way it is travelling
    basis: 'photo',
    evidence:
      'The City of Vancouver Archives photograph of the Hastings Sawmill in 1872 (CVA 371-3178) shows a three-masted square-rigged ship lying at the outer end of the wharf with her sails furled. The ship drawn is of that kind: three masts with their yards and no sail set, about 50 m long. Her name, her size and the day she came in are not recorded here, and the course she is shown coming in on is assumed.',
    imageUrl: 'https://searcharchives.vancouver.ca/hastings-sawmill-1872',
    parts: [
      // the hull, narrowing to the bow (+y) and a little to the stern
      { kind: 'box', x: 0, y: -1, w: 9.4, d: 36, h: 4.2, afloat: true },
      { kind: 'box', x: 0, y: 19.5, w: 7.0, d: 5, h: 4.3, afloat: true },
      { kind: 'box', x: 0, y: 23.5, w: 4.2, d: 3.5, h: 4.5, afloat: true },
      { kind: 'box', x: 0, y: 26.2, w: 1.8, d: 2.2, h: 4.7, afloat: true },
      { kind: 'box', x: 0, y: -21, w: 7.6, d: 4, h: 4.9, afloat: true },
      // deck houses
      { kind: 'box', x: 0, y: 5, w: 4.2, d: 6, h: 2.2, z0: 4.2, afloat: true },
      { kind: 'box', x: 0, y: -16, w: 5, d: 5, h: 2.0, z0: 4.2, afloat: true },
      // the bowsprit
      { kind: 'box', x: 0, y: 32, w: 0.5, d: 11, h: 0.5, z0: 5.2, afloat: true },
      // fore, main and mizzen masts, each with its yards, bare
      ...([[13, 33, [17, 14, 11, 8]], [-1, 36, [18, 15, 12, 9]], [-14, 29, [13, 10, 7]]] as [number, number, number[]][]).flatMap(([y, h, yards]): Part[] => [
        { kind: 'box', x: 0, y, w: 0.7, d: 0.7, h, z0: 4.2, afloat: true },
        ...yards.map((w, k): Part => ({ kind: 'box', x: 0, y, w, d: 0.35, h: 0.35, z0: 4.2 + (h - 4) * (0.34 + 0.2 * k), afloat: true })),
      ]),
    ],
  },
  {
    id: 'deighton-canoe',
    name: 'Deighton\'s canoe',
    bearing: 0, // set from the way it is travelling
    basis: 'type',
    evidence:
      `The Canadian Encyclopedia has Deighton land by canoe with his wife, her mother and her cousin; an 1875 newspaper account adds a barrel of whisky, a dog and some hens. No drawing of the canoe exists. It is shown as a dugout about nine metres long with four seated figures and one barrel. Where it came ashore is not recorded beyond "near Stamp's Mill", so it is shown coming along the shore from the mill. On the map it is drawn larger than life so that it can be seen.`,
    parts: [
      // the hull, narrowing to bow and stern
      { kind: 'box', x: 0, y: 0, w: 1.05, d: 6.4, h: 0.45, afloat: true },
      { kind: 'box', x: 0, y: 3.7, w: 0.7, d: 1.0, h: 0.5, afloat: true },
      { kind: 'box', x: 0, y: -3.7, w: 0.7, d: 1.0, h: 0.5, afloat: true },
      { kind: 'box', x: 0, y: 4.55, w: 0.32, d: 0.7, h: 0.62, afloat: true },
      { kind: 'box', x: 0, y: -4.55, w: 0.32, d: 0.7, h: 0.62, afloat: true },
      // four people: a body and a head each
      ...[2.5, 1.1, -0.5, -2.9].flatMap((y): Part[] => [
        { kind: 'box', x: 0, y, w: 0.46, d: 0.32, h: 0.62, z0: 0.4, afloat: true },
        { kind: 'box', x: 0, y, w: 0.24, d: 0.24, h: 0.26, z0: 1.06, afloat: true },
      ]),
      // the paddles, bow and stern
      { kind: 'box', x: 0.62, y: 2.75, w: 0.07, d: 0.07, h: 1.35, z0: 0.05, afloat: true },
      { kind: 'box', x: -0.62, y: -2.65, w: 0.07, d: 0.07, h: 1.35, z0: 0.05, afloat: true },
      // the barrel
      { kind: 'box', x: 0, y: -1.65, w: 0.62, d: 0.62, h: 0.85, z0: 0.35, afloat: true },
    ],
  },
  {
    id: 'deighton-house-1886',
    name: 'Deighton House, before the fire',
    bearing: -15,
    basis: 'type',
    evidence:
      'The hotel itself is not in any photograph found so far. It is drawn as the kind of building the 1886 photograph of this corner shows next door: two storeys in wood, a hipped roof, a chimney, and a verandah roof on posts around the ground floor. Placed on the south-west corner of Carrall and Water, where the source puts it. Treat the form as typical of the corner, not as a portrait.',
    imageUrl: 'https://commons.wikimedia.org/wiki/File:Maple_Tree_Corner_Vancouver_1886.jpg',
    parts: [
      { kind: 'hip', x: -12, y: -11, w: 18, d: 12, eave: 6.4, ridge: 9 },
      { kind: 'box', x: -12, y: -11, w: 23, d: 17, h: 0.25, z0: 3.1, legs: 4.5 }, // verandah roof on posts
      { kind: 'box', x: -16, y: -11, w: 0.9, d: 0.9, h: 10.3 }, // chimney
    ],
  },
]
