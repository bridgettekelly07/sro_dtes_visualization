// Draws a place outside the Downtown Eastside from open data, in the forms the map already reads, so a
// photograph taken there can be retraced on a map of its own (src/lib/study/PlaceMap.svelte).
//
//   node scripts/build-place.mjs <slug> "<name>" <west> <south> <east> <north> [saved-osm.xml]
//   node scripts/build-place.mjs ioco "Ioco" -122.895 49.2935 -122.861 49.315
//
// Sources, both open and fetched when this is run:
//   OpenStreetMap (api.openstreetmap.org, © OpenStreetMap contributors, ODbL): the shoreline, today's
//     buildings, roads, railways, piers and tanks. It is the place as mapped today, by volunteers; nothing
//     in it says what stood there in the past.
//   Terrain tiles (AWS Open Data "Terrain Tiles", Mapzen's terrarium encoding; here from the SRTM and
//     Canadian elevation models): heights on a grid of about 12 m, smoothed. Far coarser than the City of
//     Vancouver's 1 m contours behind the Downtown Eastside map, so slopes are right and small landforms
//     are not.
//
// What is assumed: a building's height where OpenStreetMap gives none (by its kind, below), and the water,
// which is whatever lies on the seaward side of the mapped coastline.
//
// Writes public/data/places/<slug>.json, or into the folder named by PLACE_OUT where that is set (the dev
// server draws a place on the spot for "Study a photograph" and keeps it in .cache/places, out of the site).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { inflateSync } from 'node:zlib'

const [slug, name, ...rest] = process.argv.slice(2)
const [west, south, east, north] = rest.slice(0, 4).map(Number)
const saved = rest[4]
if (!slug || !name || [west, south, east, north].some((v) => !Number.isFinite(v))) {
  console.error('usage: node scripts/build-place.mjs <slug> "<name>" <west> <south> <east> <north> [saved-osm.xml]')
  process.exit(1)
}
const AGENT = 'place-map-builder/0.1'

// ---- the grid, laid out as terrain.js reads it ----
const CELL = 15
const lat0r = (south + north) / 2
const kx = 111320 * Math.cos((lat0r * Math.PI) / 180)
const ky = 110540
const widthM = (east - west) * kx
const heightM = (north - south) * ky
const nx = Math.ceil(widthM / CELL) + 1
const ny = Math.ceil(heightM / CELL) + 1

// ---- heights: terrarium tiles, decoded by hand (8-bit RGB PNG) ----
const Z = 13
const tileCache = new Map()
function decodePng(buf) {
  let p = 8, w = 0, h = 0
  const idat = []
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8)
    if (type === 'IHDR') {
      w = buf.readUInt32BE(p + 8); h = buf.readUInt32BE(p + 12)
      if (buf[p + 16] !== 8 || buf[p + 17] !== 2 || buf[p + 20] !== 0) throw new Error('unexpected PNG kind')
    }
    if (type === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len))
    p += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat)), bpp = 3, stride = w * bpp, out = Buffer.alloc(h * stride)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = y * (stride + 1) + 1
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[y * stride + x - bpp] : 0, b = y ? out[(y - 1) * stride + x] : 0, c = x >= bpp && y ? out[(y - 1) * stride + x - bpp] : 0
      let v = raw[row + x]
      if (f === 1) v += a
      else if (f === 2) v += b
      else if (f === 3) v += (a + b) >> 1
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c }
      out[y * stride + x] = v & 255
    }
  }
  return { w, h, px: out }
}
async function tile(x, y) {
  const key = `${x}/${y}`
  if (!tileCache.has(key)) {
    const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`, { headers: { 'User-Agent': AGENT } })
    if (!r.ok) throw new Error(`terrain tile ${key}: ${r.status}`)
    tileCache.set(key, decodePng(Buffer.from(await r.arrayBuffer())))
  }
  return tileCache.get(key)
}
const worldPx = (lon, lat) => {
  const n = 256 * 2 ** Z, s = Math.sin((lat * Math.PI) / 180)
  return [((lon + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]
}
async function metresAt(px, py) {
  const one = async (x, y) => {
    const t = await tile(Math.floor(x / 256), Math.floor(y / 256)), i = ((y % 256) * 256 + (x % 256)) * 3
    return t.px[i] * 256 + t.px[i + 1] + t.px[i + 2] / 256 - 32768
  }
  const x = Math.floor(px), y = Math.floor(py), tx = px - x, ty = py - y
  const [a, b, c, d] = await Promise.all([one(x, y), one(x + 1, y), one(x, y + 1), one(x + 1, y + 1)])
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
}
let H = new Float32Array(nx * ny)
for (let j = 0; j < ny; j++)
  for (let i = 0; i < nx; i++) {
    const [px, py] = worldPx(west + (i * CELL) / kx, south + (j * CELL) / ky)
    H[j * nx + i] = await metresAt(px - 0.5, py - 0.5)
  }
// the source is in whole metres on a coarser grid: smoothed, so the contours do not step
for (let pass = 0; pass < 3; pass++) {
  const S = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      let t = 0, n = 0
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a >= 0 && a < nx && b >= 0 && b < ny) { t += H[b * nx + a]; n++ } }
      S[j * nx + i] = t / n
    }
  H = S
}

// ---- OpenStreetMap: what is mapped there today ----
let xml
if (saved) xml = readFileSync(saved, 'utf8')
else {
  const r = await fetch(`https://api.openstreetmap.org/api/0.6/map?bbox=${west},${south},${east},${north}`, { headers: { 'User-Agent': AGENT } })
  if (!r.ok) throw new Error(`OpenStreetMap: ${r.status}`)
  xml = await r.text()
}
const attr = (s, k) => new RegExp(`\\b${k}="([^"]*)"`).exec(s)?.[1]
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const nodes = new Map()
for (const m of xml.matchAll(/<node\b[^>]*>/g)) nodes.set(attr(m[0], 'id'), [Number(attr(m[0], 'lon')), Number(attr(m[0], 'lat'))])
const ways = []
for (const m of xml.matchAll(/<way\b[^>]*>([\s\S]*?)<\/way>/g)) {
  const tags = {}
  for (const t of m[1].matchAll(/<tag\b[^>]*\/>/g)) tags[attr(t[0], 'k')] = unescape(attr(t[0], 'v') ?? '')
  const pts = [...m[1].matchAll(/<nd ref="(\d+)"/g)].map((n) => nodes.get(n[1])).filter(Boolean)
  if (pts.length > 1) ways.push({ id: attr(m[0].slice(0, m[0].indexOf('>') + 1), 'id'), tags, pts })
}
// a heritage conservation area mapped as a boundary: its ring, so what stands inside it can be told apart
const wayById = new Map(ways.map((w) => [w.id, w]))
// and a named industrial site, the same way: the ground a works stands on
const heritage = [], sites = []
for (const m of xml.matchAll(/<relation\b[^>]*>([\s\S]*?)<\/relation>/g)) {
  const tags = {}
  for (const t of m[1].matchAll(/<tag\b[^>]*\/>/g)) tags[attr(t[0], 'k')] = unescape(attr(t[0], 'v') ?? '')
  const isHeritage = /heritage conservation area/i.test(tags.name ?? ''), isSite = tags.landuse === 'industrial' && !!tags.name
  if (!isHeritage && !isSite) continue
  let parts = [...m[1].matchAll(/<member type="way" ref="(\d+)"/g)].map((q) => wayById.get(q[1])?.pts).filter(Boolean).map((q) => [...q])
  if (!parts.length) continue
  // the boundary's ways joined end to end into one ring
  const ring = parts.shift()
  const same = (a, b) => a[0] === b[0] && a[1] === b[1]
  for (let guard = 0; parts.length && guard < 1000; guard++) {
    const tip = ring.at(-1), k = parts.findIndex((q) => same(q[0], tip) || same(q.at(-1), tip))
    if (k < 0) break
    const next = parts.splice(k, 1)[0]
    ring.push(...(same(next[0], tip) ? next : next.reverse()).slice(1))
  }
  ;(isHeritage ? heritage : sites).push({ name: tags.name, ring: ring.map(([lon, lat]) => [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5]) })
}
const within = (ring, [x, y]) => {
  let on = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on
  }
  return on
}
const inside = ([lon, lat]) => lon >= west && lon <= east && lat >= south && lat <= north
const touches = (w) => w.pts.some(inside)
const r5 = (v) => Math.round(v * 1e5) / 1e5
const line = (w) => w.pts.map(([lon, lat]) => [r5(lon), r5(lat)])

// ---- land and water: flooded from the seaward side of the mapped coastline ----
const MASK = 6
const mx = Math.round(widthM / MASK), my = Math.round(heightM / MASK)
const cellOf = ([lon, lat]) => [((lon - west) / (east - west)) * mx, ((lat - south) / (north - south)) * my]
const wall = new Uint8Array(mx * my), water = new Uint8Array(mx * my), seeds = []
for (const w of ways.filter((w) => w.tags.natural === 'coastline')) {
  for (let k = 1; k < w.pts.length; k++) {
    const [ax, ay] = cellOf(w.pts[k - 1]), [bx, by] = cellOf(w.pts[k]), len = Math.hypot(bx - ax, by - ay), steps = Math.max(1, Math.ceil(len / 0.4))
    for (let s = 0; s <= steps; s++) {
      const x = Math.floor(ax + ((bx - ax) * s) / steps), y = Math.floor(ay + ((by - ay) * s) / steps)
      if (x >= 0 && x < mx && y >= 0 && y < my) wall[y * mx + x] = 1
    }
    // OpenStreetMap draws a coastline with the land on its left: the water is to the right of its direction
    if (len > 0) seeds.push([Math.floor((ax + bx) / 2 + ((by - ay) / len) * 3), Math.floor((ay + by) / 2 - ((bx - ax) / len) * 3)])
  }
}
const stack = seeds.filter(([x, y]) => x >= 0 && x < mx && y >= 0 && y < my && !wall[y * mx + x])
while (stack.length) {
  const [x, y] = stack.pop()
  if (x < 0 || x >= mx || y < 0 || y >= my || wall[y * mx + x] || water[y * mx + x]) continue
  water[y * mx + x] = 1
  stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1])
}
const rows = []
for (let j = 0; j < my; j++) {
  const runs = []
  let land = false, n = 0
  for (let i = 0; i < mx; i++) {
    const isLand = !water[j * mx + i]
    if (isLand !== land) { runs.push(n); n = 0; land = isLand }
    n++
  }
  runs.push(n)
  rows.push(runs)
}
const wet = water.reduce((a, b) => a + b, 0) / (mx * my)

// ---- contours, every 2 m, traced from the heights and joined into lines ----
const STEP = 2
const levels = [], lines = []
const at = (i, j) => H[j * nx + i]
const lonOf = (i) => west + (i * CELL) / kx, latOf = (j) => south + (j * CELL) / ky
const top = Math.max(...H)
for (let z = STEP; z < top; z += STEP) {
  const segs = []
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
      const crossing = (a, b, pa, pb) => { const t = (z - c[a]) / (c[b] - c[a]); return [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t] }
      const corner = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], cuts = []
      for (let e = 0; e < 4; e++) { const a = e, b = (e + 1) % 4; if ((c[a] < z) !== (c[b] < z)) cuts.push(crossing(a, b, corner[a], corner[b])) }
      if (cuts.length === 2) segs.push(cuts)
      else if (cuts.length === 4) segs.push([cuts[0], cuts[1]], [cuts[2], cuts[3]])
    }
  // join the pieces end to end
  const key = (p) => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`
  const ends = new Map()
  segs.forEach((s, k) => s.forEach((p) => { const q = key(p); if (!ends.has(q)) ends.set(q, []); ends.get(q).push(k) }))
  const used = new Uint8Array(segs.length)
  for (let k = 0; k < segs.length; k++) {
    if (used[k]) continue
    used[k] = 1
    const chain = [...segs[k]]
    for (const grow of [true, false]) {
      for (;;) {
        const tip = grow ? chain[chain.length - 1] : chain[0]
        const next = (ends.get(key(tip)) ?? []).find((n) => !used[n])
        if (next == null) break
        used[next] = 1
        const [a, b] = segs[next], other = key(a) === key(tip) ? b : a
        if (grow) chain.push(other); else chain.unshift(other)
      }
    }
    if (chain.length < 4) continue
    const pts = chain.map(([x, y]) => [Math.round((lonOf(x) - west) / 1e-5), Math.round((latOf(y) - south) / 1e-5)])
    const enc = [pts[0][0], pts[0][1]]
    for (let q = 1; q < pts.length; q++) enc.push(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1])
    levels.push(z)
    lines.push(enc)
  }
}

// ---- heights as terrain.js reads them: decimetres, offset by 100, little-endian ----
const bytes = Buffer.alloc(nx * ny * 2)
H.forEach((h, k) => bytes.writeUInt16LE(Math.max(0, Math.min(65535, Math.round(Math.max(-10, h) * 10) + 100)), k * 2))

// ---- buildings, roads, rails and piers ----
const HEIGHT = { detached: 6, house: 6, semidetached_house: 6, terrace: 6, apartments: 10, garage: 3, garages: 3, shed: 3, cabin: 4, industrial: 9, school: 8, church: 9 }
const closed = (w) => w.pts.length > 3 && w.pts[0][0] === w.pts.at(-1)[0] && w.pts[0][1] === w.pts.at(-1)[1]
const buildings = ways
  .filter((w) => closed(w) && touches(w) && (w.tags.building || ['storage_tank', 'silo'].includes(w.tags.man_made)))
  .map((w) => {
    const tank = ['storage_tank', 'silo'].includes(w.tags.man_made)
    const given = parseFloat(w.tags.height) || (parseFloat(w.tags['building:levels']) || 0) * 3.2
    const ring = line(w).slice(0, -1)
    return {
      ring,
      h: Math.round((given || (tank ? 12 : (HEIGHT[w.tags.building] ?? 6))) * 10) / 10,
      measured: !!given,
      kind: tank ? w.tags.man_made : w.tags.building,
      // inside a mapped heritage conservation area: part of what survives of the older place
      heritage: heritage.some((a) => within(a.ring, [ring.reduce((t, q) => t + q[0], 0) / ring.length, ring.reduce((t, q) => t + q[1], 0) / ring.length])),
      // on the ground of a named industrial site: part of the works
      site: sites.some((a) => within(a.ring, [ring.reduce((t, q) => t + q[0], 0) / ring.length, ring.reduce((t, q) => t + q[1], 0) / ring.length])),
      ...(w.tags.name ? { name: w.tags.name } : {}),
    }
  })
// streets, and apart from them the service roads (driveways, yard roads), which are narrower and drawn lighter
const ROADS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'primary_link', 'secondary_link', 'tertiary_link']
const roads = ways.filter((w) => ROADS.includes(w.tags.highway) && touches(w)).map(line)
const service = ways.filter((w) => w.tags.highway === 'service' && touches(w)).map(line)
// pipelines that can be seen: not those mapped as underground or under water, and no stretch that crosses
// water (a line across the inlet is a buried or submarine one, whatever its tags say)
const onLand = ([lon, lat]) => {
  const [x, y] = cellOf([lon, lat]).map(Math.floor)
  return x >= 0 && x < mx && y >= 0 && y < my && !water[y * mx + x]
}
const pipelines = ways
  .filter((w) => w.tags.man_made === 'pipeline' && touches(w) && !['underground', 'underwater'].includes(w.tags.location))
  .flatMap((w) => {
    // cut into pieces a few metres long, and keep the runs of them that lie on land
    const fine = []
    for (let k = 1; k < w.pts.length; k++) {
      const a = w.pts[k - 1], b = w.pts[k], n = Math.max(1, Math.ceil(Math.hypot((b[0] - a[0]) * kx, (b[1] - a[1]) * ky) / 6))
      for (let i = k === 1 ? 0 : 1; i <= n; i++) fine.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])
    }
    const runs = []
    let run = []
    for (const q of fine) {
      if (onLand(q)) run.push([r5(q[0]), r5(q[1])])
      else { if (run.length > 1) runs.push(run); run = [] }
    }
    if (run.length > 1) runs.push(run)
    return runs
  })
const paths = ways.filter((w) => ['path', 'footway', 'track', 'steps', 'cycleway', 'pedestrian'].includes(w.tags.highway) && touches(w)).map(line)
const rail = ways.filter((w) => ['rail', 'disused', 'abandoned'].includes(w.tags.railway) && touches(w)).map(line)
const piers = ways.filter((w) => w.tags.man_made === 'pier' && touches(w)).map(line)
// named gardens and parks as outlines, and ponds and lakes mapped as areas
const green = ways
  .filter((w) => closed(w) && touches(w) && w.tags.name && ['garden', 'park', 'golf_course'].includes(w.tags.leisure))
  .map((w) => ({ name: w.tags.name, kind: w.tags.leisure, ring: line(w) }))
const ponds = ways.filter((w) => closed(w) && touches(w) && w.tags.natural === 'water').map((w) => ({ ...(w.tags.name ? { name: w.tags.name } : {}), ring: line(w) }))
const named = ways
  .filter((w) => w.tags.name && touches(w) && (w.tags.building || w.tags.amenity || w.tags.shop || w.tags.leisure === 'pitch'))
  .map((w) => ({ name: w.tags.name, lon: r5(w.pts.reduce((a, p) => a + p[0], 0) / w.pts.length), lat: r5(w.pts.reduce((a, p) => a + p[1], 0) / w.pts.length) }))

const out = {
  slug,
  name,
  bbox: [west, south, east, north],
  retrieved: new Date().toISOString().slice(0, 10),
  sources: {
    map: 'OpenStreetMap (© OpenStreetMap contributors, Open Database Licence): shoreline, buildings, roads, railways and piers as mapped today.',
    heights: 'Terrain Tiles on AWS Open Data (terrarium encoding; SRTM and Canadian elevation models), sampled on a 15 m grid and smoothed.',
    assumed: 'A building’s height where OpenStreetMap gives none, by its kind (a house 6 m, a tank 12 m); the water is whatever lies seaward of the mapped coastline.',
  },
  terrain: {
    bbox: [west, south, east, north],
    cell: CELL,
    nx,
    ny,
    unit: 'decimetres, offset by 100 (value 100 = 0 m)',
    heights: bytes.toString('base64'),
    land: { cell: MASK, nx: mx, ny: my, rows, note: 'run lengths per row from the south-west corner, water first' },
    contours: { origin: [west, south], scale: 1e-5, levels, lines },
  },
  heritage,
  sites,
  buildings,
  roads,
  service,
  pipelines,
  paths,
  rail,
  piers,
  green,
  ponds,
  named,
}
const folder = process.env.PLACE_OUT ? pathToFileURL(process.env.PLACE_OUT.replace(/\/?$/, '/')) : new URL('../public/data/places/', import.meta.url)
mkdirSync(folder, { recursive: true })
const file = new URL(`${slug}.json`, folder)
writeFileSync(file, JSON.stringify(out))
console.log(`${name}: ${nx} x ${ny} heights (${Math.round(Math.min(...H))} to ${Math.round(top)} m), ${Math.round(wet * 100)}% water, ${lines.length} contour lines, ${heritage.length} heritage area(s) holding ${buildings.filter((b) => b.heritage).length} buildings, ${buildings.length} buildings (${buildings.filter((b) => b.measured).length} with a height in OpenStreetMap), ${sites.length} industrial site(s) holding ${buildings.filter((b) => b.site).length} buildings and tanks, ${roads.length} streets, ${service.length} service roads, ${pipelines.length} pipelines, ${rail.length} rails, ${piers.length} piers, ${green.length} gardens and parks, ${ponds.length} ponds, ${(JSON.stringify(out).length / 1024).toFixed(0)} kB`)
