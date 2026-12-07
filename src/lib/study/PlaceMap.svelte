<script lang="ts">
  /**
   * A map of a place outside the Downtown Eastside, drawn from open data in the same manner as the main
   * map, for a photograph taken there to be retraced on (PhotoStudy.svelte).
   *
   * The place's file (public/data/places/<slug>.json) is made by scripts/build-place.mjs from OpenStreetMap
   * and open terrain tiles: the ground, the shore and what is mapped there today.
   *
   * Along the bottom runs the place's storyline, a line of numbered points like the chapter rail of the main
   * map turned on its side. Choosing a point redraws the map as the place stood then (scenes.ts): forest
   * where it had not been cut, only the streets and buildings that were there yet, and what has since gone
   * put back. "Today" at the end of the line shows the place as the open data has it now. The map opens
   * looking the way the photograph's camera looked, and can be moved at any time: drag to move, shift-drag to turn, scroll to
   * zoom.
   */
  import { onMount } from 'svelte'
  import Map3D from '../district/Map3D.svelte'
  import { decodeTerrain, landCells } from '../district/terrain.js'
  import { makeProj } from '../district/projection.js'
  import { css, hexOf } from '../district/colours.js'
  import type { PlacedPhoto } from '../ask/types'
  import type { StoryPoint } from './places'
  import type { Scene, Where } from './scenes'
  import { beside, broadleaf, circle, conifer, hatch, house, launch, pipeRun, tank, track, wharf } from './detail'

  let {
    slug,
    photo,
    points = [],
    selected = null,
    scene = null,
    onPoint,
    onPlace,
    onBack,
    moving: given,
    period,
    focus,
  }: {
    slug: string
    photo: PlacedPhoto
    points?: StoryPoint[]
    selected?: string | null
    /** What the map draws for the point chosen: the place as it stood then. Null: the place as it is mapped today. */
    scene?: Scene | null
    /** A point chosen on the line, or null for today. */
    onPoint: (id: string | null) => void
    /** Leave the place and go back to the main map. */
    onBack: () => void
    /** The place at an earlier time, modelled from an archive: drawn solid, with today's works on the same ground faint. */
    period?: { models: (k: number) => object[]; at: [number, number]; label: string }
    /** A named garden or park to draw out strongly: the ground the story is about. */
    focus?: string
    /** What moves on the map: a launch plying between two places on the water, and figures walking the railway toward a place. */
    moving?: { launch?: [[number, number], [number, number]]; walkTo?: [number, number] }
    /** The place as it is loaded (or why it could not be), for the panel to name it and give its sources. */
    onPlace: (place: { name: string; retrieved: string; heritage: string | null; site: string | null; sources: string[] } | { fail: string }) => void
  } = $props()

  type Line = [number, number][]
  type Building = { ring: Line; h: number; measured: boolean; kind: string; heritage: boolean; site: boolean; name?: string }
  type Place = {
    name: string
    bbox: [number, number, number, number]
    retrieved: string
    sources: { map: string; heights: string; assumed: string }
    terrain: { land: { nx: number; ny: number; rows: number[][] } }
    heritage: { name: string; ring: Line }[]
    sites: { name: string; ring: Line }[]
    service: Line[]
    pipelines: Line[]
    green?: { name: string; kind: string; ring: Line }[]
    ponds?: { name?: string; ring: Line }[]
    buildings: Building[]
    roads: Line[]
    paths: Line[]
    rail: Line[]
    piers: Line[]
    named: { name: string; lon: number; lat: number }[]
  }

  let place = $state.raw<Place | null>(null)
  let data = $state.raw<any>(null)
  let fail = $state('')
  let ready = $state(false)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let map = $state<any>()

  onMount(async () => {
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}data/places/${slug}.json`)
      if (!r.ok) throw new Error('not found')
      const p = (await r.json()) as Place
      place = p
      // the same slots the main map's data has, with only the ground filled: everything else is drawn as models and lines
      data = { streets: { bbox: p.bbox, segments: [] }, surveyed: [], foot: [], mass: null, records: {}, ground: { bbox: p.bbox, land: [], parks: [], lanes: [] }, terrain: decodeTerrain(p.terrain), trees: null, sidewalks: null, context: null, rail: null, depth: null }
      onPlace({
        name: p.name,
        retrieved: p.retrieved,
        heritage: p.heritage[0]?.name ?? null,
        site: p.sites[0]?.name ?? null,
        sources: [
          p.sources.map,
          p.sources.heights,
          p.sources.assumed,
          'Drawn by rule, not from life: the wharf as a timber deck on piles; a hipped or gabled roof on every small, near-rectangular building, with evenly spaced windows and one door on those of the townsite and the works; each tank as a drum with plate courses, a low roof and a stair, a large one 13 m high, with a bund drawn round it; each pipeline that is not mapped as buried, and only where it runs over land, as three pipes on stands; a long building on the works’ ground as a gabled shed; a pier mapped as an outline as a deck on posts; each railway line as two rails on sleepers; a service road as a narrow lane; a tree as a cone on a trunk.',
        ],
      })
    } catch {
      fail = 'This place has not been drawn yet.'
      onPlace({ fail })
    }
  })
  const proj = $derived(place ? makeProj(place.bbox) : null)

  // ---- What is made once, when the place has loaded: every model the scenes choose among ----
  const mid = (l: Line): [number, number] => l[Math.floor(l.length / 2)]
  const centre = (ring: Line): [number, number] => [ring.reduce((a, q) => a + q[0], 0) / ring.length, ring.reduce((a, q) => a + q[1], 0) / ring.length]
  const inRing = (ring: Line, [x, y]: [number, number]) => {
    let on = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on
    }
    return on
  }
  type Prepared = {
    k: number
    where: (at: [number, number]) => Where
    buildings: { b: Building; at: Where & { kind: string }; solid: object; faint: object }[]
    roads: { line: Line; at: Where }[]
    service: { line: Line; at: Where }[]
    paths: { line: Line; at: Where }[]
    water: Line[]
    beds: { ring: Line; ruling: Line[] }[]
    tracks: ReturnType<typeof track>[]
    runs: ReturnType<typeof pipeRun>[]
    bunds: Line[]
    wharfOfPhoto: object[]
    otherWharves: object[]
    berths: object[]
    periodModels: object[]
    land: (lon: number, lat: number) => boolean
  }
  let made: Prepared | null = null
  // ---- What changes between two scenes is shown changing: what was not there rises from the ground, what is gone sinks into it ----
  const keys = new WeakMap<object, string>()
  let serial = 0
  const keyOf = (o: object) => keys.get(o) ?? (keys.set(o, `o${serial++}`), keys.get(o)!)
  type Part = { kind: string; h?: number; z0?: number; verts?: [number, number, number][] }
  /** A model at a share of its height. */
  const raised = (m: object, f: number): object => ({ ...m, parts: (m as { parts: Part[] }).parts.map((q) => (q.verts ? { ...q, verts: q.verts.map(([x, y, z]) => [x, y, z * f]) } : { ...q, h: (q.h ?? 0) * f, z0: (q.z0 ?? 0) * f })) })
  let changing = 0
  function change(next: object[]) {
    cancelAnimationFrame(changing)
    const before = new Map(still.map((o) => [keyOf(o), o])), after = new Set(next.map(keyOf))
    const rising = next.filter((o) => !before.has(keyOf(o))), sinking = still.filter((o) => !after.has(keyOf(o))), stay = next.filter((o) => before.has(keyOf(o)))
    const quiet = !ready || !still.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !(rising.length + sinking.length)
    still = next
    if (quiet) return map.models(next)
    // the change spreads outward from the point chosen (or the middle of the map), so the eye is led from it
    const from = points.find((q) => q.id === selected) ?? { lon: (place!.bbox[0] + place!.bbox[2]) / 2, lat: (place!.bbox[1] + place!.bbox[3]) / 2 }
    const far = (o: object) => Math.hypot(((o as { lon: number }).lon - from.lon) * 0.65, (o as { lat: number }).lat - from.lat)
    const reach = Math.max(1e-9, ...[...rising, ...sinking].map(far))
    const wait = new Map([...rising, ...sinking].map((o) => [o, (far(o) / reach) * 0.6]))
    // a thing part-way up is still that thing, should the scene change again before it is done
    const part = (o: object, e: number) => { const c = raised(o, e); keys.set(c, keyOf(o)); return c }
    const t0 = performance.now(), LONG = 2200
    let last = 0
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / LONG)
      if (t < 1) changing = requestAnimationFrame(step)
      if (t < 1 && now - last < 45) return
      last = now
      const share = (o: object) => { const e = Math.min(1, Math.max(0, (t - wait.get(o)!) / 0.4)); return 1 - (1 - e) ** 3 }
      const shown = t >= 1 ? next : [...stay, ...rising.map((o) => [o, share(o)] as const).filter(([, e]) => e > 0).map(([o, e]) => (e >= 1 ? o : part(o, e))), ...sinking.map((o) => [o, 1 - share(o)] as const).filter(([, e]) => e > 0).map(([o, e]) => part(o, e))]
      still = shown
      map.models(shown)
    }
    changing = requestAnimationFrame(step)
  }
  function prepare(p: Place): Prepared {
    const k = proj!.k
    const focusRing = (p.green ?? []).find((g) => g.name === focus)?.ring
    const where = (at: [number, number]): Where => ({
      lon: at[0],
      lat: at[1],
      inFocus: !!focusRing && inRing(focusRing, at),
      inHeritage: p.heritage.some((a) => inRing(a.ring, at)),
      inSite: p.sites.some((a) => inRing(a.ring, at)),
      areas: [...p.sites, ...p.heritage].filter((a) => a.name && inRing(a.ring, at)).map((a) => a.name),
    })
    // buildings: a tank as a drum, a small near-rectangular building as walls under a pitched roof
    // (detail.ts), any other as a plain block; windows on those of the townsite, the works and the garden
    const buildings = p.buildings.map((b) => {
      const at = { ...where(centre(b.ring)), kind: b.kind, name: b.name }
      const fine = b.heritage || b.site || at.inFocus
      const small = !['industrial', 'school', 'apartments'].includes(b.kind)
      const model =
        b.kind === 'storage_tank' || b.kind === 'silo'
          ? tank(b.ring, k, b.measured ? b.h : undefined)
          : ((b.site ? house(b.ring, b.h, k, { roof: 'gable', windows: true, max: 80 }) : small ? house(b.ring, b.h, k, { roof: ['garage', 'garages', 'shed', 'church'].includes(b.kind) ? 'gable' : 'hip', windows: fine }) : null) ??
            { lon: at.lon, lat: at.lat, bearing: 0, minBase: 0, parts: [{ kind: 'prism', x: 0, y: 0, ring: b.ring, h: b.h }] })
      return { b, at, solid: { ...model, fill: '#ffffff', faint: undefined }, faint: { ...model, fill: undefined, faint: true } }
    })
    // a building is the same thing drawn solid or faint: one key, so a change of scene neither fells nor raises it
    buildings.forEach((x, n) => { keys.set(x.solid, `b${n}`); keys.set(x.faint, `b${n}`) })
    const open = (l: Line) => l[0][0] !== l[l.length - 1][0] || l[0][1] !== l[l.length - 1][1]
    const near = (l: Line) => l.some(([lon, lat]) => Math.hypot((lon - photo.lon) * k * 111_320, (lat - photo.lat) * 111_320) < 25)
    const cells = landCells(p.terrain.land) as Uint8Array, { nx, ny } = p.terrain.land, [w, s, e, n] = p.bbox
    return {
      k,
      where,
      buildings,
      roads: p.roads.map((line) => ({ line, at: where(mid(line)) })),
      service: p.service.map((line) => ({ line, at: where(mid(line)) })),
      paths: p.paths.map((line) => ({ line, at: where(mid(line)) })),
      // lakes ruled east to west as water; the planted beds the map names inside the garden, ruled on the slant
      water: (p.ponds ?? []).flatMap((q) => hatch(q.ring, 5, 0, k)),
      beds: (p.green ?? []).filter((q) => q.name !== focus && !!focusRing && inRing(focusRing, centre(q.ring))).map((q) => ({ ring: q.ring, ruling: hatch(q.ring, 3.5, 45, k) })),
      tracks: p.rail.map((l) => track(l, k)),
      runs: p.pipelines.map((l) => pipeRun(l, k)),
      bunds: p.buildings
        .filter((b) => b.site && (b.kind === 'storage_tank' || b.kind === 'silo'))
        .map((b) => {
          const [lon, lat] = centre(b.ring)
          return { lon, lat, r: b.ring.reduce((a, q) => a + Math.hypot((q[0] - lon) * k * 111_320, (q[1] - lat) * 111_320), 0) / b.ring.length }
        })
        .filter((t) => t.r > 8)
        .map((t) => circle(t.lon, t.lat, t.r + 7, k)),
      // piers mapped as lines become wharves: a deck on piles, and the one the photograph was taken from
      // carries the railway track the photograph shows
      wharfOfPhoto: p.piers.filter((l) => open(l) && near(l)).map((l) => wharf(l, k, true)),
      otherWharves: p.piers.filter((l) => open(l) && !near(l)).map((l) => ({ ...wharf(l, k), fill: undefined, faint: true })),
      // a pier mapped as an outline (the tanker berth) becomes a deck on posts
      berths: p.piers.filter((l) => !open(l)).map((l) => ({ lon: l[0][0], lat: l[0][1], bearing: 0, minBase: 0, piles: true, fill: '#ffffff', parts: [{ kind: 'prism', x: 0, y: 0, ring: l.slice(0, -1), h: 0.6, z0: 2.6 }] })),
      periodModels: period ? period.models(k) : [],
      land: (lon, lat) => {
        const col = Math.floor(((lon - w) / (e - w)) * nx), row = Math.floor(((n - lat) / (n - s)) * ny)
        return col >= 0 && col < nx && row >= 0 && row < ny && cells[row * nx + col] === 1
      },
    }
  }

  // ---- Trees: signs for forest, spread evenly over the ground a scene says is under trees ----
  const SPACING = 27
  const rand = (a: number, b: number, salt: number) => {
    const v = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43758.5453
    return v - Math.floor(v)
  }
  /** Smooth noise over the ground, 0 to 1, in patches about `size` metres across: where a garden's groves stand. */
  function patch(lon: number, lat: number, k: number, size: number) {
    const x = (lon * k * 111_320) / size, y = (lat * 111_320) / size, i = Math.floor(x), j = Math.floor(y)
    const fx = x - i, fy = y - j, ease = (v: number) => v * v * (3 - 2 * v), u = ease(fx), v = ease(fy)
    const at = (a: number, b: number) => rand(a, b, 9)
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  }
  function forest(p: Place, m: Prepared, s: Scene, taken: Set<string>): object[] {
    if (!s.trees) return []
    // a garden's trees stand closer, in groves, and are mixed; a forest's are conifers spread evenly
    const g = !!s.garden, mix = g || !!s.mixed, spacing = s.spacing ?? (g ? 15 : SPACING)
    const [w, so, e, n] = p.bbox, k = m.k, dLon = spacing / (k * 111_320), dLat = spacing / 111_320
    const [h0, h1] = s.treeHeight ?? [20, 36], out: object[] = []
    const wet = g ? (p.ponds ?? []).map((q) => q.ring) : []
    for (let i = 0; w + i * dLon < e; i++)
      for (let j = 0; so + j * dLat < n; j++) {
        const lon = w + (i + 0.5 + (rand(i, j, 1) - 0.5) * 0.7) * dLon, lat = so + (j + 0.5 + (rand(i, j, 2) - 0.5) * 0.7) * dLat
        if (!m.land(lon, lat) || taken.has(cellOf(lon, lat, k))) continue
        const share = s.trees(m.where([lon, lat]))
        if (!share) continue
        if (rand(i, j, 3) >= (g ? share * (patch(lon, lat, k, 75) > 0.45 ? 4 : 0.5) : share)) continue
        if (wet.some((ring) => inRing(ring, [lon, lat]))) continue
        const h = h0 + rand(i, j, 4) * (h1 - h0), turn = rand(i, j, 5) * 6
        const tree = mix && rand(i, j, 6) < 0.65 ? broadleaf(lon, lat, h * 0.8, turn) : conifer(lon, lat, h, turn)
        keys.set(tree, `${spacing === SPACING ? 't' : `s${spacing}:`}${i},${j}`)
        out.push(tree)
      }
    return out
  }
  // the ground in squares of 14 m, to keep trees off streets, tracks and buildings
  const cellOf = (lon: number, lat: number, k: number) => `${Math.round((lon * k * 111_320) / 14)},${Math.round((lat * 111_320) / 14)}`
  function occupy(taken: Set<string>, line: Line, k: number) {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], [bx, by] = line[i], n = Math.max(1, Math.ceil(Math.hypot((bx - ax) * k * 111_320, (by - ay) * 111_320) / 7))
      for (let t = 0; t <= n; t++) {
        const lon = ax + ((bx - ax) * t) / n, lat = ay + ((by - ay) * t) / n
        for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) taken.add(`${Math.round((lon * k * 111_320) / 14) + dx},${Math.round((lat * 111_320) / 14) + dy}`)
      }
    }
  }

  // ---- Drawing a scene: the place as it stood at the point chosen, or, with none chosen, as it is mapped today ----
  let still: object[] = []
  let movingNow: NonNullable<Scene['moving']> = {}
  const forests = new Map<Scene, object[]>()
  /** The trees of a garden as it stands today, for the map with no point chosen. */
  const TODAY_GARDEN: Scene = { trees: (a) => (a.inFocus ? 0.2 : 0), treeHeight: [9, 22], garden: true, buildings: () => 'solid', roads: () => true, note: '' }
  const extras = new Map<Scene, object[]>()
  function draw(s: Scene | null) {
    const p = place, m = made
    if (!p || !m || !map) return
    const k = m.k
    // today: the townsite and the works solid, everything else mapped faint (with the works of an earlier
    // time modelled, today's works on the same ground step back)
    const today = (b: Building) => (b.heritage || (b.site && !period) || (!p.heritage.length && !p.sites.length) ? 'solid' : 'faint')
    const shown = m.buildings.map((x) => ({ x, mode: s ? s.buildings(x.at) : today(x.b) })).filter((q) => q.mode)
    const roads = m.roads.filter((r) => !s || s.roads(r.at)).map((r) => r.line)
    const service = m.service.filter((r) => !s || s.roads(r.at)).map((r) => r.line)
    const paths = m.paths.filter((r) => (s ? !!s.paths?.(r.at) : true)).map((r) => r.line)
    const rail = !s || !!s.rail, pipes = !s || !!s.pipelines, piers = s ? (s.piers ?? 'none') : 'all', old = s ? !!s.period : !!period
    const extra = s ? (extras.get(s) ?? (extras.set(s, s.extra?.(k) ?? []), extras.get(s)!)) : []
    // with no point chosen, a place whose story is about a garden is drawn as that garden stands today
    const garden = s ? !!s.garden : !!focus
    const ts = s ?? (focus ? TODAY_GARDEN : null)
    let trees: object[] = []
    if (ts?.trees) {
      trees = forests.get(ts) ?? []
      if (!forests.has(ts)) {
        // keep the trees off whatever else the scene draws
        const taken = new Set<string>()
        for (const l of [...roads, ...service, ...(rail ? p.rail : []), ...(piers !== 'none' ? p.piers : [])]) occupy(taken, l, k)
        for (const q of shown) occupy(taken, [...q.x.b.ring, q.x.b.ring[0]], k)
        for (const o of [...extra, ...(old ? m.periodModels : [])] as { lon: number; lat: number }[]) occupy(taken, [[o.lon, o.lat], [o.lon, o.lat]], k)
        forests.set(ts, (trees = forest(p, m, ts, taken)))
      }
    }
    const next = [
      ...shown.map((q) => (q.mode === 'solid' ? q.x.solid : q.x.faint)),
      ...(piers !== 'none' ? m.wharfOfPhoto : []),
      ...(piers === 'all' ? [...m.otherWharves, ...m.berths] : []),
      ...(old ? m.periodModels : []),
      ...extra,
      ...trees,
    ]
    movingNow = s ? (s.moving ?? {}) : given ? { launch: true, walk: true } : {}
    change(next)
    map.dots([])
    // streets as white ribbons with a fine edge; service roads as narrow lanes, two light lines
    map.streetFill(roads, 6.5, { width: 0.45, colour: '#3b3b3b', opacity: 0.55 })
    const focusRing = (p.green ?? []).filter((g) => g.name === focus).map((g) => g.ring)
    map.fine([
      { lines: service.flatMap((l) => [beside(l, 1.7, k), beside(l, -1.7, k)]), width: 0.5, colour: '#7a7a7a', opacity: 0.55 },
      { lines: garden ? [] : paths, width: 0.4, colour: '#8a8a8a', opacity: 0.45, dash: [2, 3] },
      // a garden's own paths as solid lines; its lakes ruled as water; its planted beds outlined and ruled
      { lines: garden ? paths : [], width: 0.7, colour: '#5a5a5a', opacity: 0.8 },
      { lines: garden && (!s || s.ponds) ? m.water : [], width: 0.4, colour: '#5a5a5a', opacity: 0.55 },
      { lines: garden ? m.beds.flatMap((b) => b.ruling) : [], width: 0.35, colour: '#7a7a7a', opacity: 0.5 },
      { lines: garden ? m.beds.map((b) => b.ring) : [], width: 0.6, colour: '#3b3b3b', opacity: 0.7 },
      // what the scene lays out on the ground and no map has
      ...(s?.marks?.(k) ?? []),
      // railway lines as track: the bed's edges, the sleepers and the two rails
      { lines: rail ? m.tracks.flatMap((t) => t.bed) : [], width: 0.4, colour: '#7a7a7a', opacity: 0.5 },
      { lines: rail ? m.tracks.flatMap((t) => t.ties) : [], width: 0.7, colour: '#3b3b3b', opacity: 0.6 },
      { lines: rail ? m.tracks.flatMap((t) => t.rails) : [], width: 0.9, colour: '#1f1f1f', opacity: 0.95 },
      // the works' pipelines as runs of three pipes on stands, and a bund round every large tank
      { lines: pipes ? m.runs.flatMap((r) => r.stands) : [], width: 0.6, colour: '#3b3b3b', opacity: 0.6 },
      { lines: pipes ? m.runs.flatMap((r) => r.pipes) : [], width: 0.6, colour: '#1f1f1f', opacity: 0.85 },
      { lines: !s && !period ? m.bunds : [], width: 0.5, colour: '#3b3b3b', opacity: 0.55 },
      // gardens and parks as fine outlines, the one the story is about in a heavier line; ponds and lakes as outlines
      { lines: s ? [] : (p.green ?? []).filter((g) => g.name !== focus).map((g) => g.ring), width: 0.4, colour: '#7a7a7a', opacity: 0.5 },
      { lines: !s || s.ponds ? (p.ponds ?? []).map((w) => w.ring) : [], width: 0.7, colour: '#3b3b3b', opacity: 0.7 },
      { lines: !s || s.outline ? focusRing : [], width: 1.6, colour: '#1f1f1f', opacity: 0.9 },
      // the grounds of the works, and the townsite's conservation area, as fine outlines
      { lines: s ? [] : p.sites.map((a) => a.ring), width: 0.6, colour: '#1f1f1f', opacity: 0.5 },
      { lines: s ? [] : p.heritage.map((a) => a.ring), width: 0.6, colour: '#1f1f1f', opacity: 0.5, dash: [1.5, 3] },
    ])
  }

  function drawn() {
    const p = place
    if (!p || !map) return
    map.edges({ width: 0.55, colour: '#7a7a7a' })
    made = prepare(p)
    draw(scene)
    // behind the camera's place, looking the way it looked; from above where the direction is not known
    const kx = 111_320 * Math.cos((photo.lat * Math.PI) / 180)
    const b = photo.bearing == null ? null : (photo.bearing * Math.PI) / 180
    map.fly(
      b == null
        ? slug.startsWith('x-')
          ? // a place drawn on the spot: the camera's point is only the gazetteer's, so the whole map is shown, not a close view of bare ground
            { lon: (p.bbox[0] + p.bbox[2]) / 2, lat: (p.bbox[1] + p.bbox[3]) / 2, dist: Math.max(900, (p.bbox[2] - p.bbox[0]) * kx * 0.95), theta: Math.PI / 2, phi: 0.85, offsetX: -0.14 }
          : { lon: photo.lon, lat: photo.lat, dist: 900, theta: Math.PI / 2, phi: 0.9, offsetX: -0.14 }
        : { lon: photo.lon + (Math.sin(b) * 160) / kx, lat: photo.lat + (Math.cos(b) * 160) / 111_200, dist: 620, theta: Math.atan2(Math.cos(b), -Math.sin(b)), phi: 1.05, offsetX: -0.14 },
      0,
    )
    ready = true
  }
  // the map is redrawn whenever another point of the storyline is chosen
  $effect(() => {
    const s = scene
    if (ready) draw(s)
  })

  /** Where nothing is given for what moves: the launch plies to the longest pier from the water off its end, and figures walk toward the works or the middle of the place. */
  function found(p: Place): typeof given {
    if (!slug.startsWith('x-')) return undefined
    const k = proj!.k, len = (l: Line) => Math.hypot((l[0][0] - l[l.length - 1][0]) * k, l[0][1] - l[l.length - 1][1])
    const pier = p.piers.filter((l) => l.length > 1 && (l[0][0] !== l[l.length - 1][0] || l[0][1] !== l[l.length - 1][1])).sort((a, b) => len(b) - len(a))[0]
    let launch: [[number, number], [number, number]] | undefined
    if (pier && made) {
      // the pier's seaward end is the one over water; the launch comes in from 500 m further out along its line
      const [a, b] = made.land(pier[0][0], pier[0][1]) ? [pier[0], pier[pier.length - 1]] : [pier[pier.length - 1], pier[0]]
      const d = Math.hypot((b[0] - a[0]) * k * 111_320, (b[1] - a[1]) * 111_320) || 1
      const out: [number, number] = [b[0] + ((b[0] - a[0]) / d) * 500, b[1] + ((b[1] - a[1]) / d) * 500]
      if (!made.land(out[0], out[1])) launch = [out, b]
    }
    const to = p.sites[0] ? centre(p.sites[0].ring) : ([(p.bbox[0] + p.bbox[2]) / 2, (p.bbox[1] + p.bbox[3]) / 2] as [number, number])
    return { launch, walkTo: to }
  }
  // ---- What moves: a launch plying to the wharf and back, and figures walking in along the tracks ----
  // They stand for the two ways in that the accounts give; neither is a count, a timetable or a recorded
  // route. Each moves only in the scenes that call for it, and nothing moves for a visitor who has asked
  // their system for less motion.
  $effect(() => {
    if (!ready || !place || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const p = place, k = proj!.k
    const moving: NonNullable<typeof given> = given ?? found(p) ?? {}
    const m = ([lon, lat]: [number, number]): [number, number] => [lon * k * 111_320, lat * 111_320]
    // the way along the tracks: the rail lines joined end to end toward the place walked to, from the map's edge
    let walk: Line = []
    if (moving.walkTo && (p.rail.length || p.roads.length)) {
      // along the railway, or where there is none along the roads
      const lines = (p.rail.length ? p.rail : p.roads).map((l) => [...l])
      const ends = (l: Line) => [l[0], l[l.length - 1]]
      const far = (q: [number, number]) => Math.hypot(m(q)[0] - m(moving.walkTo!)[0], m(q)[1] - m(moving.walkTo!)[1])
      // start from the line that reaches furthest from the place, and follow whatever joins on
      let at = lines.reduce((a, l) => (Math.max(...ends(l).map(far)) > Math.max(...ends(a).map(far)) ? l : a))
      if (far(at[0]) < far(at[at.length - 1])) at.reverse()
      walk = [...at]
      for (let guard = 0; guard < 20; guard++) {
        const tip = walk[walk.length - 1]
        const next = lines.find((l) => l !== at && !walk.includes(l[1]) && ends(l).some((q) => Math.hypot(m(q)[0] - m(tip)[0], m(q)[1] - m(tip)[1]) < 3) && Math.min(...ends(l).map(far)) < far(tip) - 5)
        if (!next) break
        if (far(next[0]) < far(next[next.length - 1])) next.reverse()
        walk.push(...next.slice(1))
        at = next
      }
      const [w, s, e, n] = p.bbox
      walk = beside(walk.filter(([lon, lat]) => lon > w && lon < e && lat > s && lat < n), 3, k)
    }
    const lengths = walk.map((q, i) => (i ? Math.hypot(m(q)[0] - m(walk[i - 1])[0], m(q)[1] - m(walk[i - 1])[1]) : 0))
    const total = lengths.reduce((a, b) => a + b, 0)
    const along = (d: number): [number, number] => {
      for (let i = 1; i < walk.length; i++) {
        if (d <= lengths[i]) { const t = d / (lengths[i] || 1); return [walk[i - 1][0] + (walk[i][0] - walk[i - 1][0]) * t, walk[i - 1][1] + (walk[i][1] - walk[i - 1][1]) * t] }
        d -= lengths[i]
      }
      return walk[walk.length - 1]
    }
    let frame = 0, last = 0, afloat = false, dotted = false
    const at = points.find((q) => q.id === selected)
    const t0 = performance.now()
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (now - last < 70) return   // about fourteen times a second is enough for things this slow
      last = now
      const t = (now - t0) / 1000
      if (moving.launch && movingNow.launch) {
        // in from across the inlet, a wait at the wharf, and out again
        const [a, b] = moving.launch, c = (t % 64) / 64
        const s = c < 0.42 ? c / 0.42 : c < 0.52 ? 1 : c < 0.94 ? 1 - (c - 0.52) / 0.42 : 0
        const e = s * s * (3 - 2 * s), lon = a[0] + (b[0] - a[0]) * e, lat = a[1] + (b[1] - a[1]) * e
        const heading = Math.atan2(m(b)[1] - m(a)[1], m(b)[0] - m(a)[0]) + (c >= 0.52 ? Math.PI : 0)
        map?.models(c >= 0.94 ? still : [...still, launch(lon, lat, heading)])
        afloat = true
      } else if (afloat) {
        // the launch is taken off the map when a scene without it is chosen
        map?.models(still)
        afloat = false
      }
      if (total > 0 && movingNow.walk) {
        // a file of figures, a few paces apart, walking in; each starts again at the map's edge
        const pace = total / 90
        map?.dots(Array.from({ length: 9 }, (_, i) => { const d = (t * pace + i * (total / 9) + (i % 3) * 6) % total, [lon, lat] = along(movingNow.away ? total - d : d); return { lon, lat, r: 3.4 } }))
        dotted = true
      } else if (movingNow.gather && at) {
        // a crowd at the point: figures standing close, shifting a little, with a ring that widens from them
        const pulse = (t % 2.4) / 2.4
        map?.dots([...Array.from({ length: 22 }, (_, i) => { const a = i * 2.399, r = 5 + Math.sqrt(i) * 5.5 + Math.sin(t * 1.3 + i) * 1.2; return { lon: at.lon + (Math.cos(a) * r) / (k * 111_320), lat: at.lat + (Math.sin(a) * r) / 111_320, r: 3.2 } }), { lon: at.lon, lat: at.lat, r: 14 + pulse * 34 }])
        dotted = true
      } else if (movingNow.golf) {
        // a ball played from the tee to the green and then a wait: drawn larger at the top of its flight
        const { from, to } = movingNow.golf, c = (t % 7) / 7, f = Math.min(1, c / 0.4)
        map?.dots(c < 0.55 ? [{ lon: from[0] + (to[0] - from[0]) * f, lat: from[1] + (to[1] - from[1]) * f, r: 1.6 + Math.sin(f * Math.PI) * 2.4 }] : [])
        dotted = true
      } else if (dotted) {
        map?.dots([])
        dotted = false
      }
    }
    frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); map?.dots([]) }
  })

  // a point chosen is gone to, from the side the map is already seen from
  $effect(() => {
    const point = points.find((q) => q.id === selected)
    // a point no source locates stands near the middle only so that it can be chosen: the map stays wide for it, and does not close in on bare ground
    const loose = (point as { at?: string } | undefined)?.at === 'described' && slug.startsWith('x-') && place
    if (ready && point) map?.fly({ lon: point.lon, lat: point.lat, dist: loose ? Math.max(900, (place!.bbox[2] - place!.bbox[0]) * 111_320 * Math.cos((point.lat * Math.PI) / 180) * 0.8) : 520, phi: loose ? 0.85 : 0.98, offsetX: -0.14 }, 1400)
  })

  // where the point chosen falls on the screen, followed as the map is moved
  let pin = $state<{ mark: { x: number; y: number; on: boolean } | null } | null>(null)
  $effect(() => {
    if (!ready) return
    const point = points.find((q) => q.id === selected)
    let frame = 0
    let last = ''
    const tick = () => {
      const q = point ? map?.screenOf(point.lon, point.lat, 12) : null
      const mark = q ? { x: Math.round(q.x), y: Math.round(q.y), on: !!q.on } : null
      const key = JSON.stringify(mark)
      if (key !== last) { last = key; pin = { mark } }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  })

  const at = $derived(points.findIndex((q) => q.id === selected))
</script>

<div class="fixed inset-0 z-[25] bg-[var(--m3-sky)] text-[var(--ink)]">
  {#if data && proj}
    <Map3D
      bind:this={map}
      {data}
      {proj}
      scen={null}
      mode="tenure"
      theme="light"
      plain
      bare
      colourOf={() => hexOf(css('--m3-bldg'))}
      bandsOf={() => null}
      sel={null}
      onSelect={() => {}}
      onHover={() => {}}
      onFail={(message: string) => (fail = message)}
      onBusy={() => {}}
      onReady={drawn}
    />
  {/if}

  <!-- the point chosen, named where it stands on the map -->
  {#if at >= 0 && pin?.mark?.on}
    <div class="font-display pointer-events-none absolute flex -translate-x-3 -translate-y-1/2 items-center gap-1.5 text-[11px] tracking-wide uppercase" style="left: {pin.mark.x}px; top: {pin.mark.y}px">
      <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1f1f1f] font-semibold text-white tabular-nums shadow-sm">{at + 1}</span>
      <span class="bg-[#1f1f1f] px-1.5 py-0.5 whitespace-nowrap text-white">{points[at].label}</span>
    </div>
  {/if}

  <!--
    The storyline: the main map's chapter rail turned on its side. A dotted line along the bottom with a dot
    for each point, evenly spaced and filled as far as the one chosen, each with its number, name and date;
    "Today" ends the line and puts the map back to the place as it is mapped now.
  -->
  {#if ready && points.length}
    <nav aria-label="The storyline" class="pointer-events-none absolute right-4 bottom-3 left-4 bg-[var(--m3-sky)]/80 px-3 pt-3 pb-2 lg:right-[31rem]">
      <ol class="relative flex items-start justify-between">
        <span aria-hidden="true" class="absolute top-1.5 right-1.5 left-1.5 -translate-y-1/2 border-t border-dotted border-[var(--ink-3)]"></span>
        {#each points as p, k (p.id)}
          <li class="relative flex-1 first:flex-none last:flex-none">
            <button type="button" onclick={() => onPoint(p.id)} aria-current={k === at ? 'step' : undefined} aria-label="{k + 1}. {p.label}, {p.kicker}" class="group pointer-events-auto flex cursor-pointer flex-col items-start text-left">
              <span class="block h-3 w-3 rounded-full border border-[var(--ink)] transition-transform group-hover:scale-125 {at >= 0 && k <= at ? 'bg-[var(--ink)]' : 'bg-[var(--m3-sky)]'} {k === at ? 'scale-150' : ''}"></span>
              <span class="font-display mt-2 max-w-[9rem] text-[10px] leading-tight tracking-wide uppercase {k === at ? 'font-semibold text-[var(--ink)]' : 'text-[var(--ink-2)]'}"><span class="tabular-nums">{k + 1}</span> · {p.label}</span>
              <span class="font-display mt-0.5 text-[9px] tracking-wide text-[var(--ink-3)] uppercase tabular-nums">{p.kicker}</span>
            </button>
          </li>
        {/each}
        <li class="relative flex-none">
          <button type="button" onclick={() => onPoint(null)} aria-current={at < 0 ? 'step' : undefined} class="group pointer-events-auto flex cursor-pointer flex-col items-end text-right">
            <span class="block h-3 w-3 rounded-full border border-[var(--ink)] transition-transform group-hover:scale-125 {at < 0 ? 'scale-150 bg-[var(--ink)]' : 'bg-[var(--m3-sky)]'}"></span>
            <span class="font-display mt-2 text-[10px] leading-tight tracking-wide uppercase {at < 0 ? 'font-semibold text-[var(--ink)]' : 'text-[var(--ink-2)]'}">Today</span>
            <span class="font-display mt-0.5 text-[9px] tracking-wide text-[var(--ink-3)] uppercase">As mapped now</span>
          </button>
        </li>
      </ol>
    </nav>
  {/if}

  <!-- the way back to the main map: an arrow, with no words -->
  <button type="button" onclick={onBack} aria-label="Back to the Downtown Eastside map" title="Back to the Downtown Eastside map" class="absolute top-5 left-5 flex h-9 w-9 cursor-pointer items-center justify-center bg-[#1f1f1f] text-white shadow-sm hover:bg-[#8e4233]">
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><path d="M17 10H4M9 4.5 3.5 10 9 15.5" /></svg>
  </button>

  {#if !ready && !fail}
    <p class="absolute top-4 left-16 bg-white/85 px-3 py-1.5 text-xs text-[var(--ink-2)]">Drawing the place…</p>
  {/if}
</div>
