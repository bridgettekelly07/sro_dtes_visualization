/**
 * What the map of a place draws at each point of its storyline: the place as it stood then, as far as that
 * can be told, in place of the place as it is mapped today (PlaceMap.svelte).
 *
 * A scene says how much of the ground is under trees, which of today's buildings and streets were there yet,
 * and what is added that has since gone. With no point chosen the map shows the place as open data has it
 * now.
 *
 * None of this is a survey of the time. The open data has no dates: a building or a street is shown or
 * left out by where it stands (north of an avenue, inside a boundary), by the sources' account of when
 * each part was built, and what is shown is today's building standing in for the one of the time. Trees
 * are signs for forest, spread evenly at a density, not counted or placed. What a scene adds (a clubhouse,
 * a reservoir, shacks) is put where a source puts it and given a plain form by rule. Each scene's `note`
 * says what was assumed.
 */
import { block, circle, flag, golfer, hatch, type Model } from './detail'
import type { DraftScene } from './storyTypes'

/** A place on the map, and which of the place's mapped boundaries it lies inside. */
export interface Where {
  lon: number
  lat: number
  /** Inside the garden or park the story is about. */
  inFocus: boolean
  inHeritage: boolean
  inSite: boolean
  /** The names of the mapped areas (a works' grounds, a townsite) it lies inside. */
  areas?: string[]
  /** A building's own name, where the map names it. */
  name?: string
}
export interface Scene {
  /** The share of ground under trees at a place, 0 to 1. */
  trees?: (at: Where) => number
  /** How tall the trees are drawn, in metres: shortest and tallest. */
  treeHeight?: [number, number]
  /** Each of today's buildings: drawn solid, drawn faint, or not there yet. */
  buildings: (b: Where & { kind: string }) => 'solid' | 'faint' | null
  /** Each of today's streets, by its middle: there yet or not. */
  roads: (at: Where) => boolean
  paths?: (at: Where) => boolean
  rail?: boolean
  pipelines?: boolean
  ponds?: boolean
  /** Laid out as a garden: lakes ruled as water, planted beds outlined and ruled, paths as solid lines, and the trees a mix of broadleaf and conifer standing in groves with lawn between. */
  garden?: boolean
  /** Piers: none, only the one the photograph was taken from, or all that are mapped. */
  piers?: 'none' | 'photo' | 'all'
  /** The works of an earlier time, modelled from an archive (the place's `period`). */
  period?: boolean
  /** The outline of the ground the story is about. */
  outline?: boolean
  /** What stood then and is gone: models, given the map's cosine of latitude. */
  extra?: (k: number) => Model[]
  /** Lines drawn on the ground: what a scene lays out and no map has (fairways, a buried tank). */
  marks?: (k: number) => { lines: [number, number][][]; width: number; colour: string; opacity: number; dash?: [number, number] }[]
  /** Broadleaf trees mixed in with the conifers. */
  mixed?: boolean
  /** How far apart the trees stand at most, in metres (27 where not given). */
  spacing?: number
  /** What moves: a launch plying to a wharf, figures walking in along the line (or `away`, out along it), figures gathered at the point. */
  moving?: { launch?: boolean; walk?: boolean; away?: boolean; gather?: boolean; /** A ball played from one place to another, over and over. */ golf?: { from: [number, number]; to: [number, number] } }
  /** What this scene assumes. */
  note: string
}

const M = 111_320
const metres = (a: { lon: number; lat: number }, lon: number, lat: number) => Math.hypot((a.lon - lon) * M * 0.652, (a.lat - lat) * M)

// ---- VanDusen: the avenues and streets that bound what was built when ----
const AVE_33 = 49.2414, AVE_37 = 49.2377, OAK = -123.1279, GRANVILLE = -123.1393
/** The subdivision the 1932 plan of Shaughnessy Heights shows: north of 33rd Avenue and west of Oak Street, and the blocks west of the links. */
const inPlan = (a: Where) => !a.inFocus && a.lon < OAK && (a.lat > AVE_33 || (a.lon < -123.1383 && a.lat > AVE_37))
/** The townhouses on the twelve acres at the west side of the old course. */
const twelveAcres = (a: Where) => a.lon > GRANVILLE && a.lon < -123.1366 && a.lat > 49.2384 && a.lat < 49.2412 && !a.inFocus
// where the 1932 plan, set against today's streets, puts the club house and the reservoir site (to about 10 m)
const CLUB: [number, number] = [-123.13633, 49.24007]
const RESERVOIR: [number, number] = [-123.13575, 49.23916]
const clubhouse = (k: number) => [block(CLUB, 44, 15, 9, 90, k, 'hip')]

// ---- The golf links: fairways laid out by rule, after an air photograph of 1948 ----
// The photograph (Vintage Air Photos BO-48-3047, taken from the west) shows the course as long fairways running
// east and west, side by side, with single lines of conifers between them, about six abreast between the
// avenues. These follow that pattern; no one fairway, tee or green is traced from it.
const ROWS = [49.23815, 49.23869, 49.23923, 49.23977, 49.24031, 49.24085]
const HOLES: [[number, number], [number, number]][] = [
  ...ROWS.map((lat, j): [[number, number], [number, number]] => (j % 2 ? [[-123.1334, lat], [-123.1286, lat]] : [[-123.1286, lat], [-123.1334, lat]])),
  [[-123.1378, ROWS[0]], [-123.1341, ROWS[0]]],
  [[-123.1341, ROWS[5]], [-123.1376, ROWS[5]]],
]
/** The hole played on the map: its green is just north of where the links' point stands. */
const PLAYED = HOLES[2]
const KX = M * 0.652
/** How far a place is from a line between two others, in metres. */
function fromLine(a: { lon: number; lat: number }, p: [number, number], q: [number, number]) {
  const x = (a.lon - p[0]) * KX, y = (a.lat - p[1]) * M, dx = (q[0] - p[0]) * KX, dy = (q[1] - p[1]) * M
  const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy)))
  return Math.hypot(x - dx * t, y - dy * t)
}
/** The outline of a fairway: a strip `r` metres to each side of the line from tee to green, rounded at its ends. */
function fairway([p, q]: [[number, number], [number, number]], r: number, k: number): [number, number][] {
  const a = Math.atan2((q[1] - p[1]) * M, (q[0] - p[0]) * k * M), out: [number, number][] = []
  const arc = (c: [number, number], from: number) => { for (let i = 0; i <= 10; i++) { const b = from + (i / 10) * Math.PI; out.push([c[0] + (Math.cos(b) * r) / (k * M), c[1] + (Math.sin(b) * r) / M]) } }
  arc(q, a - Math.PI / 2)
  arc(p, a + Math.PI / 2)
  return [...out, out[0]]
}
const square = (c: [number, number], w: number, d: number, k: number): [number, number][] => {
  const x = w / 2 / (k * M), y = d / 2 / M
  return [[c[0] - x, c[1] - y], [c[0] + x, c[1] - y], [c[0] + x, c[1] + y], [c[0] - x, c[1] + y], [c[0] - x, c[1] - y]]
}
/** The course on the ground: fairways as broken outlines, since their lines are not from a plan; tees and greens as fine ones. */
const course = (k: number) => [
  { lines: HOLES.map((h) => fairway(h, 15, k)), width: 0.9, colour: '#3b3b3b', opacity: 0.8, dash: [5, 4] as [number, number] },
  { lines: HOLES.map(([, green]) => circle(green[0], green[1], 9, k, 24)), width: 0.8, colour: '#1f1f1f', opacity: 0.85 },
  { lines: HOLES.flatMap(([, green]) => hatch(circle(green[0], green[1], 9, k, 24), 2.2, 30, k)), width: 0.3, colour: '#7a7a7a', opacity: 0.6 },
  { lines: HOLES.map(([tee]) => square(tee, 7, 7, k)), width: 0.7, colour: '#3b3b3b', opacity: 0.8 },
  // a sand bunker beside each green, as the photograph shows them: dotted
  { lines: HOLES.map(([, green], j) => circle(green[0] + ((j % 2 ? 16 : -16) / (k * M)), green[1] + 11 / M, 5, k, 16)), width: 0.7, colour: '#3b3b3b', opacity: 0.8, dash: [1, 2] as [number, number] },
]
/** A pin on every green, and a party on the green of the hole played. */
const players = (k: number): Model[] => [
  ...HOLES.map(([, green]) => flag(green[0], green[1], 7)),
  ...[[9, 5, 2.6], [-7, 8, 0.4], [4, -9, 4.4]].map(([x, y, turn]) => golfer(PLAYED[1][0] + x / (k * M), PLAYED[1][1] + y / M, 7, turn)),
  golfer(PLAYED[0][0] + 5 / (k * M), PLAYED[0][1], 7, Math.PI),
]
/** The ground of the old course: the garden's, and the twelve acres west of it. */
const onLinks = (a: Where) => a.inFocus || (a.lon > -123.1383 && a.lon < -123.1362 && a.lat > 49.2381 && a.lat < 49.2412)
/**
 * The share of the course under trees: a line of conifers between one fairway and the next and a grove round the
 * club house, as the 1948 photograph shows; the fairways, the club house and the reservoir kept clear.
 */
const rough = (a: Where, clear = 24) =>
  HOLES.some((h) => fromLine(a, h[0], h[1]) < clear) || metres(a, CLUB[0], CLUB[1]) < 30 || (Math.abs(a.lon - RESERVOIR[0]) * KX < 41 && Math.abs(a.lat - RESERVOIR[1]) * M < 60) ? 0 : metres(a, CLUB[0], CLUB[1]) < 110 ? 0.85 : 0.6
// the reservoir as the 1948 photograph seems to show it: covered, under a flat grassed top that stands a little
// above the ground inside a bank, its long side north and south, with a small house at one corner
const reservoir = (k: number) => [block(RESERVOIR, 96, 62, 1.6, 0, k, 'flat', false), block([RESERVOIR[0] - 36 / (k * M), RESERVOIR[1] + 54 / M], 12, 7, 4, 90, k, 'gable', false)]
const buried = (k: number) => [
  // the foot of the bank, broken, as a line is drawn for what is under the ground
  { lines: [square(RESERVOIR, 74, 108, k)], width: 1.1, colour: '#1f1f1f', opacity: 0.85, dash: [4, 3] as [number, number] },
]

const vandusen: Record<string, Scene> = {
  forest: {
    trees: () => 0.92,
    treeHeight: [30, 48],
    buildings: () => null,
    roads: () => false,
    note: 'Forest over the whole map, with no street or building: the ground before the clearing. The trees are signs, spread evenly and drawn at 30 to 48 m, well short of an old-growth fir; no tree is placed from a record.',
  },
  heights: {
    trees: (a) => (inPlan(a) || a.inFocus ? 0 : 0.45),
    treeHeight: [18, 34],
    buildings: (b) => (inPlan(b) ? 'solid' : null),
    roads: (a) => inPlan(a) || a.lat > AVE_33,
    outline: true,
    note: 'The streets and houses of the subdivision the 1932 plan shows, north of 33rd Avenue and west of Oak Street; the ground of the links cleared and empty; bush left standing beyond. The houses are today’s, standing in for those of the time: the open map has no dates, so some drawn here were built later and others have been replaced.',
  },
  links: {
    trees: (a) => (onLinks(a) ? rough(a) : inPlan(a) ? 0 : 0.16),
    treeHeight: [14, 26],
    spacing: 17,
    buildings: (b) => (inPlan(b) ? 'faint' : null),
    roads: (a) => inPlan(a) || a.lat > AVE_33,
    outline: true,
    extra: (k) => [...clubhouse(k), ...players(k)],
    marks: course,
    moving: { golf: { from: PLAYED[0], to: PLAYED[1] } },
    note: 'The links after an air photograph of 1948 (Vintage Air Photos BO-48-3047): long fairways running east and west, side by side, with lines of conifers between them, a grove round the club house, sand bunkers by the greens and parties of players out on the grass. The pattern is the photograph’s; the fairways themselves are laid out by rule and drawn as broken outlines, since none is traced from it, and their number, tees and greens are assumed. The 1932 plan names the "Golf Links" and gives no fairway. The figures and pins are drawn several times life size, and a ball is played to one green. The club house stands where the 1932 plan puts it (to about 10 m), in a plain two-storey form under a hipped roof; the photograph shows a larger house of several gables. The neighbourhood is drawn faint; its houses are today’s.',
  },
  reservoir: {
    trees: (a) => (onLinks(a) ? rough(a) : 0),
    treeHeight: [14, 26],
    spacing: 17,
    buildings: (b) => (b.inFocus || twelveAcres(b) ? null : 'faint'),
    roads: () => true,
    outline: true,
    extra: (k) => [...clubhouse(k), ...reservoir(k), ...HOLES.map(([, green]) => flag(green[0], green[1], 7))],
    marks: (k) => [...course(k), ...buried(k)],
    note: 'The reservoir on the site the 1932 plan marks for it, drawn as the 1948 air photograph seems to show it: covered, under a flat grassed top a little above the ground, inside a bank, with a small house at its corner. That the grassed platform in the photograph is the reservoir is a reading, made from where it lies beside the club house; no caption says so. Its size is assumed, and its long side is turned north and south after the photograph. The broken line is the foot of the bank. The course round it is laid out by rule, as at the point before. The city is today’s, drawn faint, less the townhouses and the garden’s buildings, which came later.',
  },
  sale: {
    trees: (a) => (a.inFocus ? rough(a, 9) : 0),
    treeHeight: [14, 26],
    spacing: 17,
    buildings: (b) => (b.inFocus ? null : twelveAcres(b) ? 'solid' : 'faint'),
    roads: () => true,
    outline: true,
    note: 'The townhouses of the twelve acres drawn solid at the west side of the old course, as the open map has them today; the reservoir and the club house gone; the garden not yet made. The course’s trees are left standing on the ground kept for the garden, where the point before drew them by rule, with more grown in along the fairways, which are no longer kept or drawn.',
  },
  garden: {
    trees: (a) => (a.inFocus ? 0.2 : 0),
    treeHeight: [9, 22],
    buildings: (b) => (b.inFocus || twelveAcres(b) ? 'solid' : 'faint'),
    roads: () => true,
    paths: (a) => a.inFocus,
    ponds: true,
    garden: true,
    outline: true,
    note: 'The garden as the open map has it today: its lakes ruled as water, its paths, its buildings and the planted beds the map names, ruled on the slant. The trees are signs for its planting, broadleaf and conifer mixed and gathered into groves by rule, with lawn left between; none is placed from a survey of the collection.',
  },
}

// ---- Ioco ----
const CHURCH: [number, number] = [-122.87314, 49.30241]
/** A strip between the shore and the railway tracks east of the wharf, where the museum puts the shack town. */
const onStrip = (a: { lon: number; lat: number }) => a.lon > -122.8764 && a.lon < -122.8716 && a.lat > 49.3013 && a.lat < 49.3021
function shacks(k: number): Model[] {
  // small board sheds scattered along the strip: a sign for the shack town, not a count or a plan of it
  const out: Model[] = []
  for (let i = 0; i < 34; i++) {
    const t = i / 33, j = Math.sin(i * 12.9898) * 43758.5453, r = j - Math.floor(j)
    out.push(block([-122.8761 + t * 0.0043, 49.30155 + r * 0.00042 + t * 0.0002], 5 + r * 3, 3.5 + r * 1.5, 3.2, 80 + r * 30, k, 'gable'))
  }
  return out
}
const works = { rail: true, piers: 'photo' as const, period: true }
const before = (a: Where) => (a.inSite || onStrip(a) ? 0 : 0.85)

const ioco: Record<string, Scene> = {
  wharf: {
    ...works,
    trees: before,
    treeHeight: [24, 40],
    buildings: () => null,
    roads: () => false,
    moving: { launch: true },
    note: 'The works of about 1916 (from the panorama), the wharf and the railway, with forest over the rest and no road or house: the place as the accounts have it when the refinery opened. The forest’s edge is not from a record: the ground is drawn cleared where the works’ boundary runs today.',
  },
  tracks: {
    ...works,
    trees: before,
    treeHeight: [24, 40],
    buildings: () => null,
    roads: () => false,
    moving: { walk: true },
    note: 'As at the wharf: the works, the wharf and the railway, with no road. The line is today’s spur as the open map has it.',
  },
  shacks: {
    ...works,
    trees: before,
    treeHeight: [24, 40],
    buildings: () => null,
    roads: () => false,
    extra: shacks,
    note: 'Small sheds scattered along the strip between the shore and the tracks stand for the shack town. They are a sign for it: their number, sizes and places are by rule, and the bunkhouses, the dining hall and the cottages the museum names are not drawn, since nothing read says where they stood.',
  },
  strike: {
    ...works,
    trees: before,
    treeHeight: [24, 40],
    buildings: () => null,
    roads: () => false,
    extra: shacks,
    note: 'The works as the 1916 panorama shows them, two years before the strike, with the shack town still along the shore.',
  },
  houses: {
    ...works,
    trees: (a) => (a.inSite || a.inHeritage || onStrip(a) ? 0 : 0.7),
    treeHeight: [24, 40],
    buildings: (b) => (b.inHeritage && metres(b, ...CHURCH) > 30 ? 'solid' : null),
    roads: (a) => a.inHeritage || metres(a, -122.8748, 49.3038) < 330,
    note: 'The houses inside the conservation area, on their cleared slope, with the streets round them; the shack town gone. The houses are those that stand today, sixteen of the eighty-three the museum counts, and the church is left out as not yet built.',
  },
  church: {
    ...works,
    trees: (a) => (a.inSite || a.inHeritage || onStrip(a) ? 0 : 0.7),
    treeHeight: [24, 40],
    buildings: (b) => (b.inHeritage ? 'solid' : null),
    roads: (a) => a.inHeritage || metres(a, -122.8748, 49.3038) < 330,
    note: 'As the company houses, with the church added. The hall and the groceteria are not on the open map and are not drawn.',
  },
}

/**
 * The scene of a point in a storyline a model drafted (server/story.ts): which of today's buildings and roads
 * the pages say were there by then. The model chose from short lists and named things by the map's own names;
 * what it says it rested on is the scene's note.
 */
export function draftScene(d: DraftScene, point: { lon: number; lat: number }): Scene {
  const up = new Set(d.standing), faint = new Set(d.emptied), later = new Set(d.notYet)
  const built = (a: Where) => (a.areas ?? []).some((n) => up.has(n) || faint.has(n))
  const shacks = (k: number): Model[] => {
    // board sheds scattered about the point: a sign that people lived in shacks or tents here, not a count or a plan
    const out: Model[] = []
    for (let i = 0; i < 26; i++) {
      const r = (n: number) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v) }
      const a = r(1) * Math.PI * 2, far = 18 + r(2) * 85
      out.push(block([point.lon + (Math.cos(a) * far) / (M * k), point.lat + (Math.sin(a) * far * 0.45) / M], 5 + r(3) * 3, 3.5 + r(4) * 1.5, 3.2, 70 + r(5) * 40, k, 'gable', false))
    }
    return out
  }
  return {
    trees: d.forest === 'none' ? undefined : (a) => (d.forest === 'all' ? (built(a) ? 0 : 0.88) : built(a) ? 0 : d.around === 'none' ? 0.8 : 0.3),
    treeHeight: [22, 38],
    buildings: (b) => {
      if (b.name && later.has(b.name)) return null
      if (b.name && up.has(b.name)) return 'solid'
      if (b.name && faint.has(b.name)) return 'faint'
      const inside = b.areas ?? []
      if (inside.some((n) => up.has(n))) return 'solid'
      if (inside.some((n) => faint.has(n))) return 'faint'
      if (inside.length) return null
      return d.around === 'none' ? null : d.around
    },
    roads: (a) => d.roads === 'all' || (d.roads === 'built' && built(a)),
    rail: d.rail,
    pipelines: false,
    ponds: true,
    piers: d.wharf ? 'all' : 'none',
    extra: d.shacks ? shacks : undefined,
    moving: { launch: d.people === 'boat', walk: d.people === 'walking' || d.people === 'leaving', away: d.people === 'leaving', gather: d.people === 'gathered' },
    note: `${d.note} The buildings and roads are today’s, standing in for those of the time: the open map has no dates, so the model chose which to show from what the pages it found say, and no one has checked its choice. Trees${d.shacks ? ', shacks' : ''} and moving figures are signs, not counted or placed from a record.`,
  }
}

export const placeScenes: Record<string, Record<string, Scene>> = { vandusen, ioco }
