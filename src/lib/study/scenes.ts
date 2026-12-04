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
import { block, type Model } from './detail'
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
  /** Piers: none, only the one the photograph was taken from, or all that are mapped. */
  piers?: 'none' | 'photo' | 'all'
  /** The works of an earlier time, modelled from an archive (the place's `period`). */
  period?: boolean
  /** The outline of the ground the story is about. */
  outline?: boolean
  /** What stood then and is gone: models, given the map's cosine of latitude. */
  extra?: (k: number) => Model[]
  /** What moves: a launch plying to a wharf, figures walking in along the line (or `away`, out along it), figures gathered at the point. */
  moving?: { launch?: boolean; walk?: boolean; away?: boolean; gather?: boolean }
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
const reservoir = (k: number) => [block(RESERVOIR, 96, 62, 3.2, 90, k, 'flat', false)]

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
    trees: (a) => (a.inFocus ? 0.05 : inPlan(a) ? 0 : 0.4),
    treeHeight: [16, 30],
    buildings: (b) => (inPlan(b) ? 'faint' : null),
    roads: (a) => inPlan(a) || a.lat > AVE_33,
    outline: true,
    extra: clubhouse,
    note: 'The links as open ground with a few trees, and the club house where the 1932 plan puts it (to about 10 m), given a plain two-storey form under a hipped roof after a photograph of 1960. The fairways and greens are not on the plan and are not drawn. The neighbourhood is drawn faint; its houses are today’s.',
  },
  reservoir: {
    trees: (a) => (a.inFocus ? 0.05 : 0),
    treeHeight: [16, 28],
    buildings: (b) => (b.inFocus || twelveAcres(b) ? null : 'faint'),
    roads: () => true,
    outline: true,
    extra: (k) => [...clubhouse(k), ...reservoir(k)],
    note: 'The reservoir on the site the 1932 plan marks for it, as a low covered tank; its size and form are assumed, since the plan gives the site and not the structure. The city round it is today’s, drawn faint, less the townhouses and the garden’s buildings, which came later.',
  },
  sale: {
    trees: (a) => (a.inFocus ? 0.06 : 0),
    treeHeight: [16, 28],
    buildings: (b) => (b.inFocus ? null : twelveAcres(b) ? 'solid' : 'faint'),
    roads: () => true,
    outline: true,
    note: 'The townhouses of the twelve acres drawn solid at the west side of the old course, as the open map has them today; the reservoir and the club house gone; the garden not yet made.',
  },
  garden: {
    trees: (a) => (a.inFocus ? 0.2 : 0),
    treeHeight: [9, 22],
    buildings: (b) => (b.inFocus || twelveAcres(b) ? 'solid' : 'faint'),
    roads: () => true,
    paths: (a) => a.inFocus,
    ponds: true,
    outline: true,
    note: 'The garden as the open map has it today: its lakes, its paths and its buildings, with trees as signs for its planting, spread evenly and not placed from a survey of the collection.',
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
