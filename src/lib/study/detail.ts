/**
 * More to look at on a place's map (PlaceMap.svelte) than a footprint pushed up: a wharf as a deck on piles,
 * and a small building as walls under a pitched roof, with windows.
 *
 * None of it is surveyed. OpenStreetMap gives a pier as a line and a building as an outline, and everything
 * added here is by rule:
 *   - a wharf is a timber deck of a set width, a set height above the water, on piles at a set spacing;
 *   - a building whose outline is close to a rectangle gets a hipped roof (a gable on a garage or shed), with
 *     its eave and ridge taken from the height the data has (itself usually assumed);
 *   - windows are spaced evenly along each wall, one row to a storey, with one door.
 * The hipped roofs and the track on the wharf follow what a photograph of Ioco shows of its houses and its
 * wharf, as a type; no single house or opening is drawn from life.
 *
 * Each is returned as one `solid` part for District3D's models: points in metres east, north and up from
 * the model's own place, triangles for its faces and pairs of points for its inked lines.
 */
type P3 = [number, number, number]
type Line = [number, number][]
export interface Solid { kind: 'solid'; x: number; y: number; verts: P3[]; tris: [number, number, number][]; lines: [number, number][] }
export interface Model { lon: number; lat: number; bearing: number; minBase: number; parts: Solid[]; fill?: string; faint?: boolean }

const M = 111_320
/** A builder for one solid: points are added as they are used. */
function solid() {
  const s: Solid = { kind: 'solid', x: 0, y: 0, verts: [], tris: [], lines: [] }
  const v = (p: P3) => s.verts.push(p) - 1
  return {
    s,
    quad(a: P3, b: P3, c: P3, d: P3) { const [i, j, k, l] = [v(a), v(b), v(c), v(d)]; s.tris.push([i, j, k], [i, k, l]) },
    tri(a: P3, b: P3, c: P3) { s.tris.push([v(a), v(b), v(c)]) },
    line(a: P3, b: P3) { s.lines.push([v(a), v(b)]) },
    loop(...pts: P3[]) { pts.forEach((p, i) => s.lines.push([v(p), v(pts[(i + 1) % pts.length])])) },
  }
}

export const WHARF = { width: 7, deck: 3.2, thick: 0.5, piles: 5, gauge: 1.435 }

/**
 * A wharf along a pier's line: a deck on piles, and with `track` the two rails of a railway down its middle.
 * `kLon` is the cosine of the map's middle latitude, as its projection uses.
 */
export function wharf(line: Line, kLon: number, track = false): Model {
  const lon = line.reduce((a, q) => a + q[0], 0) / line.length, lat = line.reduce((a, q) => a + q[1], 0) / line.length
  const pts = line.map(([x, y]): [number, number] => [(x - lon) * kLon * M, (y - lat) * M])
  const b = solid(), hw = WHARF.width / 2, top = WHARF.deck, under = top - WHARF.thick
  for (let k = 1; k < pts.length; k++) {
    const [ax, ay] = pts[k - 1], [bx, by] = pts[k], len = Math.hypot(bx - ax, by - ay)
    if (len < 0.5) continue
    const ux = (bx - ax) / len, uy = (by - ay) / len, nx = -uy, ny = ux
    const at = (t: number, side: number, z: number): P3 => [ax + ux * t + nx * side, ay + uy * t + ny * side, z]
    // the deck: its top, its underside and its two long edges
    b.quad(at(0, -hw, top), at(len, -hw, top), at(len, hw, top), at(0, hw, top))
    b.quad(at(0, -hw, under), at(len, -hw, under), at(len, hw, under), at(0, hw, under))
    for (const side of [-hw, hw]) {
      b.quad(at(0, side, under), at(len, side, under), at(len, side, top), at(0, side, top))
      b.line(at(0, side, top), at(len, side, top))
      b.line(at(0, side, under), at(len, side, under))
    }
    b.loop(at(0, -hw, top), at(0, hw, top), at(0, hw, under), at(0, -hw, under))
    b.loop(at(len, -hw, top), at(len, hw, top), at(len, hw, under), at(len, -hw, under))
    // piles in pairs under the edges, with a cap across each pair
    const n = Math.max(1, Math.round(len / WHARF.piles))
    for (let i = 0; i <= n; i++) {
      const t = (len * i) / n
      for (const side of [-hw + 0.5, hw - 0.5]) b.line(at(t, side, under), at(t, side, 0))
      b.line(at(t, -hw + 0.5, under - 0.3), at(t, hw - 0.5, under - 0.3))
    }
    if (track) for (const side of [-WHARF.gauge / 2, WHARF.gauge / 2]) b.line(at(0, side, top + 0.06), at(len, side, top + 0.06))
  }
  return { lon, lat, bearing: 0, minBase: 0, parts: [b.s], fill: '#ffffff' }
}

/** The smallest rectangle round an outline, turned to fit it: its middle, half-sides (the longer first) and the long side's angle. */
function fitRectangle(pts: [number, number][]) {
  let best: { cx: number; cy: number; a: number; b: number; angle: number; area: number } | null = null
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length], angle = Math.atan2(q[1] - p[1], q[0] - p[0])
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.3) continue
    const c = Math.cos(angle), s = Math.sin(angle)
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (const [x, y] of pts) { const u = x * c + y * s, v = -x * s + y * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
    const area = (u1 - u0) * (v1 - v0)
    if (!best || area < best.area) {
      const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2, long = u1 - u0 >= v1 - v0
      best = { cx: mu * c - mv * s, cy: mu * s + mv * c, a: Math.max(u1 - u0, v1 - v0) / 2, b: Math.min(u1 - u0, v1 - v0) / 2, angle: long ? angle : angle + Math.PI / 2, area }
    }
  }
  return best
}
const areaOf = (pts: [number, number][]) => Math.abs(pts.reduce((t, p, i) => { const q = pts[(i + 1) % pts.length]; return t + p[0] * q[1] - q[0] * p[1] }, 0)) / 2

/**
 * A small building as walls under a pitched roof, where its outline is near enough a rectangle; null where
 * it is not (a large or irregular building stays a plain block). `h` is the height the data has for it.
 */
export function house(ring: Line, h: number, kLon: number, o: { roof: 'hip' | 'gable' | 'flat'; windows: boolean; /** The longest half-side taken, in metres: 14 for a house, more for a works shed. */ max?: number }): Model | null {
  const lon = ring.reduce((a, q) => a + q[0], 0) / ring.length, lat = ring.reduce((a, q) => a + q[1], 0) / ring.length
  const pts = ring.map(([x, y]): [number, number] => [(x - lon) * kLon * M, (y - lat) * M])
  const r = fitRectangle(pts)
  if (!r || r.a > (o.max ?? 14) || r.b < 1.2 || areaOf(pts) / r.area < 0.78) return null
  const { cx, cy, a, b: hb, angle } = r
  const ux = Math.cos(angle), uy = Math.sin(angle), nx = -uy, ny = ux
  const at = (u: number, v: number, z: number): P3 => [cx + ux * u + nx * v, cy + uy * u + ny * v, z]
  const flat = o.roof === 'flat'
  const eave = flat ? h : Math.max(2.4, h * 0.6), ridge = eave + Math.min(hb * 0.7, Math.max(1.2, h * 0.5))
  const s = solid()
  const corners: [number, number][] = [[-a, -hb], [a, -hb], [a, hb], [-a, hb]]
  corners.forEach(([u, v], i) => {
    const [u2, v2] = corners[(i + 1) % 4]
    s.quad(at(u, v, 0), at(u2, v2, 0), at(u2, v2, eave), at(u, v, eave))
    s.line(at(u, v, 0), at(u, v, eave))
  })
  s.loop(...corners.map(([u, v]) => at(u, v, 0)))
  s.loop(...corners.map(([u, v]) => at(u, v, eave)))
  if (flat) s.quad(at(-a, -hb, eave), at(a, -hb, eave), at(a, hb, eave), at(-a, hb, eave))
  else {
  // the roof: a ridge along the length, hipped back from each end by half the width, or run out to a gable
    const inset = o.roof === 'hip' ? Math.min(hb, a - 0.01) : 0
    const r0 = at(-a + inset, 0, ridge), r1 = at(a - inset, 0, ridge)
    s.quad(at(-a, -hb, eave), at(a, -hb, eave), r1, r0)
    s.quad(at(a, hb, eave), at(-a, hb, eave), r0, r1)
    s.tri(at(a, -hb, eave), at(a, hb, eave), r1)
    s.tri(at(-a, hb, eave), at(-a, -hb, eave), r0)
    s.line(r0, r1)
    s.line(at(-a, -hb, eave), r0); s.line(at(-a, hb, eave), r0); s.line(at(a, -hb, eave), r1); s.line(at(a, hb, eave), r1)
  }
  if (o.windows) {
    // windows by rule: one row to a storey, evenly spaced along each wall, a little off it; one door
    const storeys = Math.max(1, Math.round(eave / 2.9)), pitch = eave / storeys, lift = 0.06
    const walls: { from: [number, number]; along: [number, number]; out: [number, number]; len: number }[] = [
      { from: [-a, -hb], along: [1, 0], out: [0, -1], len: 2 * a },
      { from: [a, hb], along: [-1, 0], out: [0, 1], len: 2 * a },
      { from: [a, -hb], along: [0, 1], out: [1, 0], len: 2 * hb },
      { from: [-a, hb], along: [0, -1], out: [-1, 0], len: 2 * hb },
    ]
    walls.forEach((w, k) => {
      const n = Math.floor((w.len - 1) / 2.6)
      if (n < 1) return
      const span = w.len / n
      const on = (t: number, z: number): P3 => at(w.from[0] + w.along[0] * t + w.out[0] * lift, w.from[1] + w.along[1] * t + w.out[1] * lift, z)
      for (let floor = 0; floor < storeys; floor++)
        for (let i = 0; i < n; i++) {
          const c = span * (i + 0.5), door = k === 0 && floor === 0 && i === Math.floor(n / 2)
          const z0 = floor * pitch + (door ? 0.1 : 0.95), z1 = Math.min(floor * pitch + (door ? 2.1 : 2.25), (floor + 1) * pitch - 0.25), half = door ? 0.45 : 0.5
          if (z1 - z0 < 0.6) continue
          s.loop(on(c - half, z0), on(c + half, z0), on(c + half, z1), on(c - half, z1))
          if (!door) s.line(on(c - half, (z0 + z1) / 2), on(c + half, (z0 + z1) / 2))
        }
    })
  }
  return { lon, lat, bearing: 0, minBase: 0, parts: [s.s] }
}

/**
 * A storage tank from its mapped outline: a drum of the outline's mean radius, with the courses of its
 * plates, a low conical roof and a stair wound up its side. Its height is by rule where the data gives none:
 * a large tank 13 m, a small one three times its radius.
 */
export function tank(ring: Line, kLon: number, given?: number): Model {
  const lon = ring.reduce((a, q) => a + q[0], 0) / ring.length, lat = ring.reduce((a, q) => a + q[1], 0) / ring.length
  const r = ring.reduce((a, [x, y]) => a + Math.hypot((x - lon) * kLon * M, (y - lat) * M), 0) / ring.length
  return drum(lon, lat, r, given ?? (r > 8 ? 13 : Math.max(4, r * 3)))
}

/**
 * An upright cylinder at a place: a tank, a tower or, drawn thin, a chimney stack. `courses` draws the rings
 * of its plates, `stair` a stair wound up its side, `dome` a rounded cap in place of the low cone.
 */
export function drum(lon: number, lat: number, r: number, h: number, o: { courses?: boolean; stair?: boolean; dome?: boolean } = { courses: true, stair: r > 4 }): Model {
  const N = r > 8 ? 36 : r > 2 ? 16 : 8
  const s = solid()
  const at = (k: number, z: number, rr = r): P3 => [Math.cos((k / N) * Math.PI * 2) * rr, Math.sin((k / N) * Math.PI * 2) * rr, z]
  const peak: P3 = [0, 0, h + (o.dome ? r * 0.7 : r * 0.1)]
  const rings = o.courses ? Math.max(1, Math.round(h / 2.4)) : 1
  for (let k = 0; k < N; k++) {
    // the wall runs a little below the foot, so on a slope its downhill side still meets the ground
    s.quad(at(k, -5), at(k + 1, -5), at(k + 1, h), at(k, h))
    if (o.dome) {
      // a cap in two rings: out a little at the rim, then in to the top
      s.quad(at(k, h), at(k + 1, h), at(k + 1, h + r * 0.45, r * 0.75), at(k, h + r * 0.45, r * 0.75))
      s.tri(at(k, h + r * 0.45, r * 0.75), at(k + 1, h + r * 0.45, r * 0.75), peak)
      s.line(at(k, h + r * 0.45, r * 0.75), at(k + 1, h + r * 0.45, r * 0.75))
    } else s.tri(at(k, h), at(k + 1, h), peak)
    for (let i = 0; i <= rings; i++) s.line(at(k, (h * i) / rings, r + 0.05), at(k + 1, (h * i) / rings, r + 0.05))
  }
  if (o.stair) {
    const steps = Math.round(N / 3)
    for (let k = 0; k < steps; k++) s.line(at(k, (h * k) / steps, r + 0.5), at(k + 1, (h * (k + 1)) / steps, r + 0.5))
  }
  if (r > 4 && !o.dome) for (let k = 0; k < N; k += N / 4) s.line(at(k, h), peak)
  if (r <= 2) for (let k = 0; k < N; k += 2) s.line(at(k, 0), at(k, h))
  return { lon, lat, bearing: 0, minBase: 0, parts: [s.s], fill: '#ffffff' }
}

/** A line moved `d` metres to its left (negative: to its right), for the two edges of something drawn along it. */
export function beside(line: Line, d: number, kLon: number): Line {
  const m = (p: [number, number]): [number, number] => [p[0] * kLon * M, p[1] * M]
  return line.map((p, i) => {
    const a = m(line[Math.max(0, i - 1)]), b = m(line[Math.min(line.length - 1, i + 1)]), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [p[0] + ((-(b[1] - a[1]) / len) * d) / (kLon * M), p[1] + (((b[0] - a[0]) / len) * d) / M]
  })
}

/** A railway track along a line: its two rails, a sleeper every 2.5 m, and the edges of its bed. All as lines on the ground. */
export function track(line: Line, kLon: number) {
  const rails = [beside(line, 0.72, kLon), beside(line, -0.72, kLon)], bed = [beside(line, 1.9, kLon), beside(line, -1.9, kLon)]
  const left = beside(line, 1.25, kLon), right = beside(line, -1.25, kLon), ties: Line[] = []
  let carry = 0
  for (let i = 1; i < line.length; i++) {
    const len = Math.hypot((line[i][0] - line[i - 1][0]) * kLon * M, (line[i][1] - line[i - 1][1]) * M)
    for (let t = carry; t < len; t += 2.5) {
      const k = t / len, mix = (a: [number, number], b: [number, number]): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
      ties.push([mix(left[i - 1], left[i]), mix(right[i - 1], right[i])])
    }
    carry = (carry - len) % 2.5
    if (carry < 0) carry += 2.5
  }
  return { rails, ties, bed }
}

/** A ring of `r` metres round a place, as a line on the ground: the bund round a tank. */
export function circle(lon: number, lat: number, r: number, kLon: number, n = 40): Line {
  return Array.from({ length: n + 1 }, (_, i): [number, number] => [lon + (Math.cos((i / n) * Math.PI * 2) * r) / (kLon * M), lat + (Math.sin((i / n) * Math.PI * 2) * r) / M])
}

/** A run of pipes along a pipeline's line: three pipes side by side, and a stand under them every 8 m. Lines on the ground. */
export function pipeRun(line: Line, kLon: number) {
  const pipes = [beside(line, 0.7, kLon), line, beside(line, -0.7, kLon)]
  const left = beside(line, 1.3, kLon), right = beside(line, -1.3, kLon), stands: Line[] = []
  let carry = 0
  for (let i = 1; i < line.length; i++) {
    const len = Math.hypot((line[i][0] - line[i - 1][0]) * kLon * M, (line[i][1] - line[i - 1][1]) * M)
    for (let t = carry; t < len; t += 8) {
      const k = t / len, mix = (a: [number, number], b: [number, number]): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
      stands.push([mix(left[i - 1], left[i]), mix(right[i - 1], right[i])])
    }
    carry = (carry - len) % 8
    if (carry < 0) carry += 8
  }
  return { pipes, stands }
}

/**
 * A launch: a small boat with a cabin, drawn about seventeen metres long so it can be seen from a distance, at a place on the water and pointed
 * along `heading` (radians, east 0, turning toward north). It stands for the boats the accounts speak of;
 * no boat of the time is drawn from life.
 */
export function launch(lon: number, lat: number, heading: number): Model {
  const s = solid(), L = 8.5, B = 2.3, deck = 1.3
  // the hull in plan: a square stern, straight sides, and a bow drawn to a point
  const plan: [number, number][] = [[-L, -B], [L * 0.45, -B], [L, 0], [L * 0.45, B], [-L, B]]
  plan.forEach(([x, y], i) => {
    const [x2, y2] = plan[(i + 1) % plan.length]
    s.quad([x, y, 0], [x2, y2, 0], [x2, y2, deck], [x, y, deck])
    s.line([x, y, deck], [x2, y2, deck])
    s.line([x, y, 0], [x2, y2, 0])
  })
  for (let i = 1; i < plan.length - 1; i++) s.tri([plan[0][0], plan[0][1], deck], [plan[i][0], plan[i][1], deck], [plan[i + 1][0], plan[i + 1][1], deck])
  // the cabin, aft of the middle, and a funnel
  const c: [number, number][] = [[-5.4, -1.5], [0.4, -1.5], [0.4, 1.5], [-5.4, 1.5]], top = deck + 2.2
  c.forEach(([x, y], i) => {
    const [x2, y2] = c[(i + 1) % 4]
    s.quad([x, y, deck], [x2, y2, deck], [x2, y2, top], [x, y, top])
    s.line([x, y, deck], [x, y, top])
  })
  s.quad([c[0][0], c[0][1], top], [c[1][0], c[1][1], top], [c[2][0], c[2][1], top], [c[3][0], c[3][1], top])
  s.loop(...c.map(([x, y]): P3 => [x, y, top]))
  s.line([-2.5, 0, top], [-2.5, 0, top + 2.2])
  return { lon, lat, bearing: heading, minBase: 0, parts: [s.s], fill: '#ffffff' }
}

/** A place `d` metres from another along a compass bearing (degrees, 0 north, 90 east). */
export function offset(from: [number, number], bearing: number, d: number, kLon: number): [number, number] {
  const a = (bearing * Math.PI) / 180
  return [from[0] + (Math.sin(a) * d) / (kLon * M), from[1] + (Math.cos(a) * d) / M]
}

/**
 * A plain building at a place: `w` metres long by `d` deep and `h` high, its length turned to face along
 * `facing` (a compass bearing), under a flat, gabled or hipped roof, with windows by rule.
 */
export function block(at: [number, number], w: number, d: number, h: number, facing: number, kLon: number, roof: 'flat' | 'gable' | 'hip' = 'gable', windows = true): Model {
  const a = (facing * Math.PI) / 180, ux = Math.sin(a), uy = Math.cos(a)
  const corner = (u: number, v: number): [number, number] => [at[0] + (ux * u - uy * v) / (kLon * M), at[1] + (uy * u + ux * v) / M]
  const ring: Line = [corner(-w / 2, -d / 2), corner(w / 2, -d / 2), corner(w / 2, d / 2), corner(-w / 2, d / 2)]
  return { ...house(ring, h, kLon, { roof, windows, max: 200 })!, fill: '#ffffff' }
}

/** Pipes carried overhead between two places: two pipes on a line of posts, as in a works yard. */
export function rack(from: [number, number], to: [number, number], kLon: number, height = 3.5): Model {
  const lon = (from[0] + to[0]) / 2, lat = (from[1] + to[1]) / 2
  const a: [number, number] = [(from[0] - lon) * kLon * M, (from[1] - lat) * M], b: [number, number] = [(to[0] - lon) * kLon * M, (to[1] - lat) * M]
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len, s = solid()
  for (const side of [-0.35, 0.35]) s.line([a[0] + nx * side, a[1] + ny * side, height], [b[0] + nx * side, b[1] + ny * side, height])
  const n = Math.max(1, Math.round(len / 6))
  for (let i = 0; i <= n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n, y = a[1] + ((b[1] - a[1]) * i) / n
    s.line([x, y, -3], [x, y, height])
    s.line([x + nx * 0.6, y + ny * 0.6, height], [x - nx * 0.6, y - ny * 0.6, height])
  }
  return { lon, lat, bearing: 0, minBase: 0, parts: [s.s], fill: '#ffffff' }
}

/**
 * A conifer at a place: a bare trunk under a six-sided cone, `h` metres tall. A sign for a tree, drawn far
 * shorter than the firs and cedars of an old-growth forest stood, so that a forest does not hide the ground.
 */
export function conifer(lon: number, lat: number, h: number, turn = 0): Model {
  const s = solid(), r = h * 0.17, foot = h * 0.28
  const at = (k: number): P3 => [Math.cos(turn + (k / 6) * Math.PI * 2) * r, Math.sin(turn + (k / 6) * Math.PI * 2) * r, foot]
  const top: P3 = [0, 0, h]
  for (let k = 0; k < 6; k++) {
    s.tri(at(k), at(k + 1), top)
    s.tri(at(k), at(k + 1), [0, 0, foot])
    if (k % 2 === 0) s.line(at(k), top)
  }
  s.line([0, 0, -2], [0, 0, foot])
  return { lon, lat, bearing: 0, minBase: 0, parts: [s.s], fill: '#ffffff' }
}

/**
 * A broadleaf tree at a place: a trunk under a rounded crown of six sides, `h` metres tall. A sign for a
 * planted tree, as `conifer` is for a forest one.
 */
export function broadleaf(lon: number, lat: number, h: number, turn = 0): Model {
  const s = solid(), foot = h * 0.3, c = h - foot, R = h * 0.3
  // rings of the crown, bottom to top: height above the trunk's top as a share of the crown, and radius as a share of R
  const rings: [number, number][] = [[0, 0.4], [0.28, 0.95], [0.62, 1], [0.88, 0.6]]
  const at = (ring: number, k: number): P3 => {
    const [z, r] = rings[ring], a = turn + (k / 6) * Math.PI * 2
    return [Math.cos(a) * R * r, Math.sin(a) * R * r, foot + z * c]
  }
  const top: P3 = [0, 0, h], under: P3 = [0, 0, foot]
  for (let k = 0; k < 6; k++) {
    s.tri(at(0, k), at(0, k + 1), under)
    for (let ring = 0; ring < rings.length - 1; ring++) s.quad(at(ring, k), at(ring, k + 1), at(ring + 1, k + 1), at(ring + 1, k))
    s.tri(at(rings.length - 1, k), at(rings.length - 1, k + 1), top)
    s.line(at(2, k), at(2, k + 1))
    if (k % 3 === 0) for (let ring = 0; ring < rings.length - 1; ring++) s.line(at(ring, k), at(ring + 1, k))
  }
  s.line([0, 0, -2], under)
  return { lon, lat, bearing: 0, minBase: 0, parts: [s.s], fill: '#ffffff' }
}

/**
 * Ruled lines across an area, `spacing` metres apart and turned `angle` degrees from east: a tone for water or
 * for planted ground. Lines on the ground, cut to the area's outline.
 */
export function hatch(ring: Line, spacing: number, angle: number, kLon: number): Line[] {
  const [lon0, lat0] = ring[0], a = (angle * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a)
  // metres from the first corner, turned so that the ruling runs along x
  const pts = ring.map(([lon, lat]): [number, number] => {
    const x = (lon - lon0) * kLon * M, y = (lat - lat0) * M
    return [x * cos + y * sin, -x * sin + y * cos]
  })
  const back = (x: number, y: number): [number, number] => [lon0 + (x * cos - y * sin) / (kLon * M), lat0 + (x * sin + y * cos) / M]
  const ys = pts.map((q) => q[1]), out: Line[] = []
  for (let y = Math.ceil(Math.min(...ys) / spacing) * spacing + spacing / 2; y < Math.max(...ys); y += spacing) {
    const xs: number[] = []
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j]
      if (yi > y !== yj > y) xs.push(xi + ((y - yi) / (yj - yi)) * (xj - xi))
    }
    xs.sort((p, q) => p - q)
    for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 1) out.push([back(xs[i], y), back(xs[i + 1], y)])
  }
  return out
}

/** A flag on a pin, `h` metres tall: the hole of a golf green. A sign, drawn far taller than a real pin so that it shows. */
export function flag(lon: number, lat: number, h: number): Model {
  const s = solid(), a: P3 = [0, 0, h], b: P3 = [0, 0, h * 0.72], c: P3 = [h * 0.4, 0, h * 0.86]
  s.tri(a, b, c)
  s.loop(a, b, c)
  s.line([0, 0, 0], a)
  return { lon, lat, bearing: 0, minBase: 0, parts: [s.s], fill: '#1f1f1f' }
}

/**
 * A standing figure with a club, `h` metres tall and turned `turn` radians: a sign for a golfer, drawn several
 * times life size so that it shows among the trees.
 */
export function golfer(lon: number, lat: number, h: number, turn = 0): Model {
  const s = solid(), cos = Math.cos(turn), sin = Math.sin(turn)
  const at = (x: number, y: number, z: number): P3 => [x * cos - y * sin, x * sin + y * cos, z]
  const box = (w: number, d: number, z0: number, z1: number) => {
    const q = (z: number): P3[] => [at(-w, -d, z), at(w, -d, z), at(w, d, z), at(-w, d, z)]
    const lo = q(z0), hi = q(z1)
    for (let i = 0; i < 4; i++) { s.quad(lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]); s.line(lo[i], hi[i]) }
    s.quad(hi[0], hi[1], hi[2], hi[3])
    s.loop(...hi)
  }
  box(h * 0.11, h * 0.07, 0, h * 0.76)
  box(h * 0.075, h * 0.075, h * 0.8, h * 0.95)
  // the club, from the hands to the ground in front
  s.line(at(h * 0.11, 0, h * 0.48), at(h * 0.42, 0, 0))
  return { lon, lat, bearing: 0, minBase: 0, parts: [s.s], fill: '#ffffff' }
}
