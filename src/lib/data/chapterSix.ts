/**
 * Chapter 6 told on the map: compounding crises, 1987 to 2003.
 *
 * The city is drawn as in chapter 5, from today's footprints dated by the City's property records to the
 * card's year or before (src/lib/data/builtBy2025.json, shared with chapter 5), with the 1912 atlas faintly behind them where no survivor stands.
 * The shore is today's, the bridges, viaducts and SkyTrain guideway are modelled, and the fair is gone:
 * of its buildings only the Expo Centre (Science World), BC Place and Canada Place stay.
 */
import { type GrowthBuilding, type MapChapter } from './stops'
import { hotelStories } from './hotelStories'
import landmarks from './landmarks.json'
import woodwards2010 from './woodwards2010.json'
import { STORE_TOWER_TOP } from './models'
import {
  BRIDGES86,
  CITY,
  DARK,
  GUIDEWAY,
  RED,
  SHORE,
  SOUTH,
  datedFootprints,
  lateCity,
  corner,
  edges,
  hotelsBy,
  landmark,
  rail,
  skytrainIds,
  streetFill,
  streetStyle,
  streets,
} from './chapterFive'
import { chapterSixPhotos } from './chapterSixPhotos'

const dated = datedFootprints.filter((b) => b.built <= 2003)
const { standingBy, backdrop } = lateCity

// 139 East Hastings, where Insite opened: placed by its number along the 100 block's north side, between
// Columbia (101) and Main; the building picked is the dated footprint nearest that point.
const insiteAt: [number, number] = [-123.1012, 49.2817]
const insiteBuilding = (() => {
  let best: (typeof dated)[number] | null = null
  let near = Infinity
  for (const b of dated) {
    const lon = b.ring.reduce((a, p) => a + p[0], 0) / b.ring.length
    const lat = b.ring.reduce((a, p) => a + p[1], 0) / b.ring.length
    const d = Math.hypot((lon - insiteAt[0]) * 72_600, (lat - insiteAt[1]) * 111_200)
    if (d < near) [best, near] = [b, d]
  }
  return best
})()
const isInsite = (b: GrowthBuilding) => !!insiteBuilding && b.parts.some((p) => p.kind === 'prism' && p.ring === insiteBuilding.ring)

/** The city of a year: the survivors, the three old landmarks and today's SRO hotels standing by then. */
const city = (year: number, o: { carnegie?: string; woodwards?: string; hotels?: string | null; insite?: string } = {}): GrowthBuilding[] => [
  ...standingBy(year).map((b) => (o.insite && isInsite(b) ? { ...b, fill: o.insite } : b)),
  ...landmark('carnegie-1903', o.carnegie),
  ...woodwardsStore(o.woodwards),
  ...landmark('bcer-1912'),
  ...hotelsBy(year, () => (o.hotels === null ? undefined : (o.hotels ?? RED))),
]

// The tent city outside Woodward's: dots on the sidewalks of the store's block, along Hastings west from
// Abbott and along Abbott north from Hastings, placed within a few metres of the street centrelines so they show clear of the atlas's building outline, which overhangs today's street lines. Their number and
// places are illustrative: the camp's size is not recorded here.
const tentCity: [number, number][] = (() => {
  let seed = 2002
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const abbottHastings: [number, number] = [-123.1072, 49.28199]
  const toCambie = [-123.10955 - abbottHastings[0], 49.28251 - abbottHastings[1]]   // along Hastings, the block's length
  const toCordova = [-123.10679 - abbottHastings[0], 49.28293 - abbottHastings[1]]   // along Abbott
  const m = (east: number, north: number) => [east / 72_600, north / 111_200]
  const out: [number, number][] = []
  for (let i = 0; i < 40; i++) {
    const t = 0.08 + rand() * 0.6, [ox, oy] = (() => { const o = -4 + rand() * 7; return m(0.32 * o, 0.95 * o) })()
    out.push([abbottHastings[0] + toCambie[0] * t + ox, abbottHastings[1] + toCambie[1] * t + oy])
  }
  for (let i = 0; i < 20; i++) {
    const t = 0.12 + rand() * 0.5, [ox, oy] = (() => { const o = -3 + rand() * 8; return m(-0.96 * o, 0.27 * o) })()
    out.push([abbottHastings[0] + toCordova[0] * t + ox, abbottHastings[1] + toCordova[1] * t + oy])
  }
  return out.sort(() => rand() - 0.5)
})()

// The redevelopment that opened in 2010: each roof part of the City's 2009 footprints at its LiDAR height.
const roofParts = woodwards2010.parts as unknown as { ring: [number, number][]; h: number; bldg: number }[]
const roofPart = (p: (typeof roofParts)[number]): GrowthBuilding => ({
  name: "Woodward's redevelopment",
  built: 2010,
  lon: p.ring.reduce((a, q) => a + q[0], 0) / p.ring.length,
  lat: p.ring.reduce((a, q) => a + q[1], 0) / p.ring.length,
  parts: [{ kind: 'prism', x: 0, y: 0, ring: p.ring, h: p.h }],
})
// the building at Hastings and Abbott (bldgid 145980 in the City's footprints): the store's oldest corner, kept
const KEPT = 145980
/** The corner of the old store that was kept and built into the redevelopment. */
export const woodwardsKept: GrowthBuilding[] = roofParts.filter((p) => p.bldg === KEPT).map(roofPart)

/** Where the W stands: over the kept corner, on its higher roof. */
export const woodwardsWAt = (() => {
  const roof = roofParts.filter((p) => p.bldg === KEPT).sort((x, y) => y.h - x.h)[0]
  const at = roofPart(roof)
  return { lon: at.lon, lat: at.lat, roof: roof.h }
})()
/** What was built new on the block: the two towers and the lower buildings. */
export const woodwardsNew: GrowthBuilding[] = roofParts.filter((p) => p.bldg !== KEPT).map(roofPart)
export const redevelopment: GrowthBuilding[] = [...woodwardsKept, ...woodwardsNew]

// The store as it stood when it closed: not one building but a pile of twelve additions, 1903 to 1956
// (Heritage Vancouver), on about two thirds of its block (Wikipedia). No plan of it is in the project, so it
// is drawn from three things:
//   - the one corner that was kept, at Hastings and Abbott, from the City's footprints at its LiDAR heights;
//   - the block's street lines, set in from the centrelines by as much as that corner is;
//   - a photograph of the empty store from its west end, taken 28 June 2005 (chapterSixPhotos.ts), read by eye:
//     a low block of about four storeys at the west end, the main mass of seven to eight storeys behind it, a
//     lower front to Hastings, and a square tower block rising about four storeys above the main roof, with
//     the lattice tower and the W on top. Twelve storeys at the tower agrees with the floor count Wikipedia gives.
// Storeys are taken at 4 m. Where one part ends and the next begins is judged from that one photograph.
const storeGrid = (() => {
  const a = [-123.1072, 49.28199]   // Abbott and Hastings, on the centrelines
  const toCambie = [-123.10955 - a[0], 49.28251 - a[1]], toCordova = [-123.10679 - a[0], 49.28293 - a[1]]
  return (t: number, s: number): [number, number] => [a[0] + toCambie[0] * t + toCordova[0] * s, a[1] + toCambie[1] * t + toCordova[1] * s]
})()
// the building lines: T along Hastings from Abbott toward Cambie, S from Hastings back to Cordova
const T0 = 0.046, T1 = 0.7, S0 = 0.095, S1 = 0.905
const storeParts: { t: [number, number]; s: [number, number]; h: number }[] = [
  { t: [0.17, 0.5], s: [S0, 0.47], h: 28 },    // the front to Hastings, west of the kept corner: seven storeys
  { t: [T0, 0.52], s: [0.47, S1], h: 32 },     // the wing through to Cordova: eight storeys
  { t: [0.5, T1], s: [S0, 0.4], h: 26 },       // the west end on Hastings
  { t: [0.52, T1], s: [0.4, S1], h: 16 },      // the low block at the west end: four storeys
  { t: [0.37, 0.431], s: [0.48, 0.581], h: STORE_TOWER_TOP },   // the tower block, about 11 m square: four storeys above the main roof
]
const storeRing: [number, number][] = [storeGrid(T0, S0), storeGrid(T1, S0), storeGrid(T1, S1), storeGrid(T0, S1)]
const storeAt = { lon: storeRing.reduce((s, p) => s + p[0], 0) / 4, lat: storeRing.reduce((s, p) => s + p[1], 0) / 4 }
/** Where the old store's W stood: the middle of its tower block. */
export const storeTowerAt = (() => {
  const [lon, lat] = storeGrid(0.4005, 0.5305)
  return { lon, lat }
})()
/** Woodward's as it stood from the 1950s until it was demolished in 2006: the kept corner and the parts added to it. */
export function woodwardsStore(fill?: string): GrowthBuilding[] {
  // drawn dark, the parts are told apart by tone: the lower the part the lighter, so the pile reads as one
  const tone = (h: number) => (fill !== DARK ? fill : h < 20 ? '#6a6a6a' : h < 27 ? '#555555' : h < 30 ? '#484848' : h < 40 ? '#3b3b3b' : '#262626')
  const part = (ring: [number, number][], h: number): GrowthBuilding => ({ name: "Woodward's", built: 1903, fill: tone(h), lon: ring.reduce((a, q) => a + q[0], 0) / ring.length, lat: ring.reduce((a, q) => a + q[1], 0) / ring.length, parts: [{ kind: 'prism', x: 0, y: 0, ring, h }] })
  return [
    ...roofParts.filter((p) => p.bldg === KEPT).map((p) => part(p.ring, p.h)),
    ...storeParts.map(({ t, s, h }) => part([storeGrid(t[0], s[0]), storeGrid(t[1], s[0]), storeGrid(t[1], s[1]), storeGrid(t[0], s[1])], h)),
  ]
}
const STORE = `The store is drawn in its parts, as it had grown by twelve additions to stand by then, on about two thirds of its block. Only the corner at Hastings and Abbott, which was kept, is measured (the City's footprints, at LiDAR heights). The rest is read by eye from the photograph of 28 June 2005 on this card's chapter: a low block at the west end, the main mass of seven to eight storeys, and a tower block about four storeys above it, at 4 m a storey. No plan of the store is in the project, so where its parts meet is judged, not surveyed. The W stands on a lattice tower of 25 m on the tower block, as that photograph shows it.`

const oppenheimer: [number, number] = [-123.0943, 49.2829]
// 487 Alexander Street: about nine-tenths of the way along the 400 block from Dunlevy to Jackson, on the north side
const marchHall: [number, number] = [-123.0936, 49.28413]
// A way from the Carnegie to the hall along the street grid, on the City's street centrelines: east on
// Hastings from Main to Dunlevy, north to Cordova, along the park's south and east sides (Cordova, then
// Jackson) and north on Jackson to Alexander. It is one way the grid allows, not the route walked.
const marchWay: [number, number][] = [
  [-123.09965, 49.28134],   // Main and Hastings
  [-123.09538, 49.28126],   // Hastings and Dunlevy
  [-123.09534, 49.28221],   // Dunlevy and Cordova: the park's south-west corner
  [-123.09339, 49.28217],   // Cordova and Jackson
  [-123.09336, 49.28307],   // Jackson and Powell: the park's north-east corner
  [-123.09331, 49.28398],   // Jackson and Alexander
  [marchHall[0], 49.28399],   // Alexander, in front of the hall
]

const models: [string, string, string?][] = [
  ['expo-grounds', 'science-world-1986'],
  ['expo-grounds', 'bc-place-1986'],
  ['canada-pavilion', 'canada-place-1986'],
  ['viaducts', 'viaducts-1972'],
  ['guideway', 'skytrain-1985'],
  // the old store's W, on its tower block: every card of this chapter is before the demolition of 2006
  ['woodwards-w-old', 'woodwards-w-tower-1944'],
  ['woodwards-w-old', 'woodwards-w-1944', DARK],
]
const MAP = `${CITY} The fair's pavilions are gone; the Expo Centre (Science World), BC Place and Canada Place stay as modelled in chapter 5. ${GUIDEWAY} ${BRIDGES86} ${SHORE}`
const context = (note: string, sourceId: string) => ({ lines: rail, names: [], streets, streetFill, streetStyle, note: `${note} ${MAP}`, sourceId })
const base = { routes: ['cpr-main-5', ...skytrainIds], railLaid: true, land: 'today' as const, bridges: true, edges, models }

export const chapterSix: MapChapter = {
  chapterId: 'compounding-crises',
  title: 'Compounding crises',
  bare: true,
  oldShoreline: true,
  sites: [
    { id: 'march-carnegie', label: 'Carnegie Community Centre', stem: 20, lon: landmarks.carnegie.lon, lat: landmarks.carnegie.lat, located: true, basis: 'The Carnegie Community Centre at Main and Hastings.' },
    { id: 'march-park', label: 'Oppenheimer Park', stem: 12, lon: oppenheimer[0], lat: oppenheimer[1], located: true, basis: 'Oppenheimer Park, on Powell Street between Dunlevy and Jackson avenues.' },
    { id: 'march-hall', label: 'Japanese Language Hall', stem: 12, lon: marchHall[0], lat: marchHall[1], located: true, basis: 'The Vancouver Japanese Language School and Japanese Hall, 487 Alexander Street: placed by its number along the 400 block, which the City\'s street data puts between Dunlevy and Jackson avenues, on the north side near Jackson; not on a surveyed footprint. (An earlier version placed it a block east, at Princess Avenue.)' },
    { id: 'woodwards-w', label: '', lon: woodwardsWAt.lon, lat: woodwardsWAt.lat, located: false, basis: "The W over Woodward's since 2010: placed on the roof of the store's oldest corner, at Hastings and Abbott, by judgement." },
    { id: 'woodwards-w-old', label: '', lon: storeTowerAt.lon, lat: storeTowerAt.lat, located: false, basis: "The W over the old store: on its tower block, placed on the block by eye from a photograph of 2005." },
    { id: 'woodwards-closed', label: "Woodward's, closed 1993", stem: 34, lon: storeAt.lon, lat: storeAt.lat, located: true, basis: "The Woodward's store on the block north of Hastings between Abbott and Cambie streets; marked at the middle of the store as it is drawn here." },
    { id: 'woodsquat', label: 'Woodsquat, 2002', stem: 34, lon: storeAt.lon, lat: storeAt.lat, located: true, basis: "The empty Woodward's building at Hastings and Abbott streets, where the rally was held and the squat began." },
    { id: 'emergency', label: 'Public health emergency, 1997', ring: 420, lon: corner.mainHastings[0] - 0.0012, lat: corner.mainHastings[1] + 0.0004, located: false, basis: 'A ring over the blocks around Main and Hastings, not a boundary: the declaration named no area on the map.' },
    { id: 'insite', label: 'Insite, 139 East Hastings', stem: 20, lon: insiteAt[0], lat: insiteAt[1], located: true, basis: "Placed by its street number along the north side of the 100 block of East Hastings; the building is the dated footprint nearest that point, not confirmed against a plan." },
  ],
  routes: [
    {
      id: 'march-path',
      points: marchWay,
      drawIn: true,
      colour: RED,
      highlight: true,
      revealSites: true,
      ms: 9000,
      located: false,
      basis: 'A way along the street grid joining the three places the march is known to keep, in the order it keeps them.',
      caveat: "The red line joins the Carnegie, Oppenheimer Park and the Japanese Language Hall in the march's order, along the streets: east on Hastings, north on Dunlevy, around the park by Cordova and Jackson, and north on Jackson to Alexander. It is one way the grid allows, not the route: the streets the march walks between them, and its stops on the way, are not in the sources read.",
    },
  ],
  stops: [
    {
      id: 'memorial-march',
      kicker: '14 February 1992',
      title: 'The march',
      text: [
        'After the murder of Cheryl Ann Joe, her family and neighbours gather on 14 February 1992 where she was found, to remember her.',
        'It becomes the Women\'s Memorial March, walked every 14 February for missing and murdered Indigenous women and girls: from the Carnegie, to a healing circle in Oppenheimer Park, to a feast at the Japanese Language Hall.',
      ],
      view: { lon: -123.0967, lat: 49.2825, dist: 1350, theta: SOUTH, phi: 0.6 },
      sites: ['march-carnegie', 'march-park', 'march-hall'],
      ...base,
      routes: [...base.routes, 'march-path'],
      faint: backdrop(1992),
      growth: { from: 1992, to: 1992, buildings: city(1992, { carnegie: DARK, hotels: null }) },
      context: context(
        `The red line joins the march's three known places in order along the street grid, and each place is named as the line reaches it. The streets are a way the grid allows between them (Hastings, Dunlevy, Cordova and Jackson), drawn on the City's street centrelines, not the route walked. The march's own notices give where it gathers (the Carnegie Community Centre, at Main and Hastings), the healing circle in Oppenheimer Park and the feast at the Japanese Language Hall, 487 Alexander Street, and say that it stops where women were last seen or found; none of the pages read names the streets it walks. The parking lot of the 1992 gathering, off Powell Street, is not located and is not marked. The hall is placed by its street number, on the north side of Alexander near Jackson. The Carnegie is dark; the hotels are white on this card, so the red here is the line alone.`,
        'tce-memorial-march',
      ),
      eventId: 'memorial-march',
    },
    {
      id: 'woodwards-closes',
      kicker: '1993',
      title: "Woodward's closes",
      text: [
        'Woodward\'s has filled its block at Hastings and Abbott since 1903, a department store and a gathering place for the neighbourhood.',
        'In 1993 it closes, and the building stands empty.',
      ],
      view: { lon: storeAt.lon, lat: storeAt.lat + 0.0002, dist: 520, theta: SOUTH, phi: 1.0 },
      sites: ['woodwards-closed'],
      ...base,
      faint: backdrop(1993),
      // the store stands white, as one more building of the city, and turns dark as it closes
      growth: { from: 1993, to: 1993, buildings: city(1993, { hotels: null }).filter((b) => b.name !== "Woodward's") },
      clear: { old: woodwardsStore(DARK), then: [], fill: DARK, pick: 3200, stay: true },
      context: context(
        `The building that turns dark is Woodward's, on the block north of Hastings between Abbott and Cambie. ${STORE} The hotels are white on this card.`,
        'cov-woodwards-2003',
      ),
      eventId: 'woodwards-closes',
    },
    {
      id: 'health-emergency',
      kicker: '25 September 1997',
      title: 'A public health emergency',
      text: [
        'HIV spreads fast among people who inject drugs in the neighbourhood: in 1996 and 1997 the rate of new infection reaches 19 per cent. On 25 September 1997 the health board declares a public health emergency.',
        'The hotels take in people the health and housing systems have dropped, without the staffing or repair to support them.',
      ],
      view: { lon: -123.1000, lat: 49.2814, dist: 1500, theta: SOUTH, phi: 0.78 },
      sites: ['emergency'],
      ...base,
      faint: backdrop(1997),
      highlight: { from: corner.mainHastings, ms: 6000 },
      stat: { value: '19%', label: 'rate of new HIV infection among people who inject drugs here, 1996 to 1997', after: 6500 },
      growth: { from: 1997, to: 1997, buildings: city(1997) },
      context: context(
        `Checked 20 November 2026: the date of the declaration is on the Georgia Straight's page, and the 19 per cent incidence of 1996 to 1997 is The Tyee's, quoting the BC Centre for Excellence in HIV/AIDS. An earlier version gave more than a quarter of 1,200 people tested as positive; that is on neither page and was taken out. The ring is a label over the blocks around Main and Hastings, not a boundary. The date is as the Georgia Straight gives it; a Health Canada release of 14 November 1997 says the board had recently declared a health emergency and gives the study: 1,200 people who inject drugs, 27 per cent of them HIV-positive. Journal articles put new infections at about 18 per cent a year at the peak. Today's SRO hotels standing by 1997 turn red outward from Main and Hastings: they are where rooms were, not a map of cases.`,
        'straight-emergency-1997',
      ),
      eventId: 'health-emergency-1997',
    },
    {
      id: 'woodsquat',
      kicker: '14 September to 12 December 2002',
      title: 'Woodsquat',
      text: [
        'Woodward\'s has stood empty for nine years. On 14 September 2002 housing activists occupy it and demand that it become social housing: "homes, not jails".',
        'Six days in, police arrest 54 squatters. A tent city grows on the sidewalk outside and lasts until 12 December, when its residents accept rooms in hotels.',
      ],
      view: { lon: -123.1082, lat: 49.2823, dist: 600, theta: SOUTH, phi: 0.38 },
      sites: ['woodsquat'],
      ...base,
      faint: backdrop(2002),
      growth: { from: 2002, to: 2002, buildings: city(2002, { woodwards: DARK }) },
      crowd: { points: tentCity, r: 4.5, after: 2500 },
      stat: { value: '54', label: 'squatters arrested, six days into the occupation', after: 7500 },
      context: context(
        `Checked 20 November 2026: the dates and the 54 arrests are from the CBC article's text, supplied by hand; the one other page read says only that police arrested several people. The dates, the 54 arrests, the tent city and what was built are as CBC News told them twenty years on; that a rally at Abbott and Hastings began it, with the first squatters entering by a ladder through a boarded window, is Julie Chapman's account. The grey dots are the tent city on the sidewalks along the block's Hastings and Abbott sides: their number and places are illustrative, not a count, and the camp's size is not recorded here. The dark building is Woodward's. ${STORE} The hotels the camp's residents moved to are not named in the sources read. Today's SRO hotels standing by 2002 are red.`,
        'cbc-woodsquat-2022',
      ),
      eventId: 'woodsquat',
    },
    {
      id: 'insite',
      kicker: 'September 2003',
      title: 'Insite',
      text: [
        'In September 2003 Insite opens at 139 East Hastings Street: the first legal supervised drug injection site in North America.',
      ],
      view: { lon: -123.1010, lat: 49.2815, dist: 620, theta: SOUTH, phi: 0.82 },
      sites: ['insite'],
      ...base,
      faint: backdrop(2003),
      growth: { from: 2003, to: 2003, buildings: city(2003, { insite: DARK }) },
      stat: { value: 'First', label: 'legal supervised injection site in North America', after: 3500 },
      context: context(
        `The dark building stands for Insite at 139 East Hastings: it is the dated footprint nearest that number's place along the block, not confirmed against a plan; a 2025 account puts Insite in the building beside 123 East Hastings, which fits. Onsite, the detox, opened above it in September 2007. Today's SRO hotels standing by 2003 are red.`,
        'phs-insite',
      ),
      eventId: 'insite',
    },
    {
      id: 'sra-bylaw',
      sideStories: hotelStories['sra-bylaw'],
      kicker: '2003',
      title: 'The Single Room Accommodation By-law',
      text: [
        'The City enacts the Single Room Accommodation By-law, covering rooms under 320 square feet in the downtown core.',
        'An owner must now apply to council to convert or demolish a room. Council may refuse, or charge a fee for each room lost.',
      ],
      view: { lon: -123.1000, lat: 49.2818, dist: 1900, theta: SOUTH, phi: 0.77 },
      sites: [],
      ...base,
      faint: backdrop(2003),
      highlight: { from: corner.mainHastings, ms: 7000 },
      stat: { value: String(hotelsBy(2003).length), label: "of today's SRO buildings on this map were standing in 2003", after: 8000 },
      growth: { from: 2003, to: 2003, buildings: city(2003) },
      context: context(
        `The red buildings are today's SRO buildings (the 2024 SRO Tenant Survey's list) standing by 2003, turning red outward from Main and Hastings; the figure counts them. They stand in for the buildings the by-law designated: its own schedule of 2003 is not yet read into the project, and buildings designated then and since lost are not drawn. The permit and its conditions are as the City's fact sheet on the by-law sets them out; the fee council could attach was $5,000 a room at first and $15,000 from 2007, and far higher since. Accounts of 2006 give about 180 or 198 buildings designated, and later City reports about 9,400 rooms; the by-law's own schedule could not be opened to settle the count.`,
        'cov-report-2020',
      ),
      eventId: 'sra-bylaw',
    },
  ],
}

// Photographs for each card, kept in chapterSixPhotos.ts.
for (const stop of chapterSix.stops) stop.photos ??= chapterSixPhotos[stop.id]
