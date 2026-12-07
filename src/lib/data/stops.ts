/**
 * Chapters told on the map: each chapter is a run of stops, and each stop is a
 * camera position, the sites marked on the ground, and the words beside them.
 * Scrolling moves from one stop to the next.
 */

/** A place marked on the map. */
export interface Site {
  id: string
  label: string
  lon: number
  lat: number
  /** True once a source confirms where this was. */
  located: boolean
  /** How the position was arrived at, and what is still uncertain about it. */
  basis: string
  /** Marked without a ring: a dotted stem rises from this many metres up (the roof) to the name. */
  stem?: number
  /** The ring's radius in metres, where the mark is a ring; 22 m if left out. */
  ring?: number
}

/** An archival photograph shown at a stop. The file lives in public/images/. */
export interface Photo {
  /** Path under public/images/. */
  file: string
  title: string
  date: string
  /** What the photograph shows, for screen readers. */
  alt: string
  /** The archive's own description, where it gives one. */
  note?: string
  credit: string
  /** The archive's reference number. */
  ref: string
  /** The archive's record for the photograph. */
  recordUrl: string
  /** The photograph's entry in sources.ts. */
  sourceId?: string
}

/** Where the camera sits for a stop. */
export interface View {
  /** The point on the ground the camera looks at. */
  lon: number
  lat: number
  /** Metres from that point to the camera. */
  dist: number
  /** Which side the camera sits on, in radians: PI/2 is due south, looking north. Larger swings it toward the west. */
  theta: number
  /** Tilt from straight down, in radians: 0.2 is nearly a plan, 1.3 is nearly at eye level. */
  phi: number
}

export interface Stop {
  id: string
  /** Small line above the title, usually a date. */
  kicker: string
  title: string
  text: string[]
  view: View
  /** Sites shown at this stop, by id. */
  sites: string[]
  /** Dashed lines drawn between sites, each a pair of site ids. */
  paths?: [string, string][]
  /**
   * Rings, leaders and names drawn around a place at this stop, in the manner of a survey
   * diagram. The camera is then set by the annotation to fit it, in place of `view`.
   */
  annotation?: Annotation
  /**
   * Names lettered flat on the map at this stop only, each running east from `at` ([lon, lat]).
   * `px` is the height of the letters on screen; `colour` defaults to white, for names on water.
   */
  /** Words laid on the ground. `later`: held back until the stop's growth has finished. */
  lettering?: { text: string; at: [number, number]; px: number; colour?: string; tracking?: number; along?: [number, number][]; later?: boolean; /** Metres the letters' feet stand to the left of the line they follow, whatever their size: to keep them clear of a track on that line. */ offset?: number; /** Stand the letters astride the line they follow, half above and half below, at any size: for a name down the middle of a street. */ centred?: boolean }[]
  /** Names the shoreline drawn at this stop, laid along it near `near`. */
  shoreLabel?: { text: string; near: [number, number] }
  /**
   * Buildings that rise from the ground once the stop has arrived, after any burn has spread:
   * each a site id and model id as in `models`, in the order they rise.
   */
  rises?: [string, string, string?][]
  /** How long the rise waits, in ms, after the card has arrived: for something that must come first (a canoe landing). */
  risesAfter?: number
  /** How long between one building starting to rise and the next, in ms, where they rise in order of distance (`risesFrom`). */
  risesGap?: number
  /** The card's `models` as they stand once the rise is done: a building can change colour when another is up. */
  risesThen?: [string, string, string?][]
  /**
   * Buildings that come up as a running year, shown large over the map, passes the year each was built.
   * Those built before `from` stand from the start; those after `to` or with no year are left out. With
   * `from` equal to `to` they simply stand, without the count.
   */
  growth?: {
    from: number
    to: number
    ms?: number
    /** How long to wait, once the camera has settled, before the count starts. */
    delay?: number
    buildings: GrowthBuilding[]
    landAt?: [number, LandTime][]
    /** A running count shown above the year: how many of the buildings filled with `fill` are up, and what to call them. */
    tally?: { fill: string; label: string }
    /** Lines on the ground that appear once the count passes a year: roads and railways on new fill. */
    linesAt?: [number, { lines: number[][][]; width?: number; colour?: string; opacity?: number }[]][]
  }
  /** Whose shoreline the map shows at this card: the 1880s (the default), 1912 or after 1917. */
  land?: LandTime
  /** Model the False Creek bridges (Granville, Burrard, Cambie) on the bare land, from today's centrelines. */
  bridges?: boolean
  /** The card's railways and transit lines are already built: shown whole, not laid again as the card arrives. */
  railLaid?: boolean
  /** Hold back the annotation's subheadings and leaders until the buildings in `rises` are up. */
  labelsAfterRise?: boolean
  /** Buildings standing as the stop opens that a burn takes down as it reaches them, as in `models`. */
  burns?: [string, string][]
  /** Where the town grew from: buildings in `rises` come up in order of distance from here. */
  risesFrom?: [number, number]
  /** Archival photographs shown in the stop's card. */
  photos?: Photo[]
  /** Buildings standing at this stop: each a site id, the id of a model in models.ts and, optionally, a fill colour to pick it out. */
  models?: [string, string, string?][]
  /** The weight and colour of the buildings' edges on this card, where the default ink is too heavy. */
  edges?: { width?: number; colour?: string }
  /** The coloured buildings of a standing growth take their colour one by one, nearest `from` first, over `ms`. */
  highlight?: { from: [number, number]; ms?: number; delay?: number }
  /**
   * The site marks in a sequence: each step's sites replace the last's at `after` ms once the camera has
   * settled, the old rings closing and the new ones opening.
   */
  /** With `outline`, that step also brings the card's outlines (`context.outlines`) in: they fade up as its marks open, and are not drawn before. */
  marksSequence?: { sites: string[]; after: number; outline?: boolean }[]
  /**
   * A clearance: `old` stand from the start (in `fill`), sink into the ground from `at` ms after the camera
   * settles over `ms`, and then `then` rise in their place over `ms`.
   */
  /** `pick`: when given, the old buildings stand faint until then (ms), and only then are picked out in `fill`. */
  /** `stay`: the old buildings do not come down: they stand as plain buildings of the city until `pick`, turn to `fill`, and stay. */
  clear?: { old: GrowthBuilding[]; then: GrowthBuilding[]; fill?: string; at?: number; ms?: number; pick?: number; stay?: boolean }
  /**
   * Structures laid along their length once the camera has settled, like a railway: a model whose parts
   * are a deck (a prism whose ring runs out along one side and back along the other) followed by its
   * piers in order along it. Each is laid in turn, over `ms`.
   */
  lay?: { site: string; model: string; fill?: string; ms?: number }[]
  /** A figure shown large over the map once the camera has settled, with what it counts beneath it. */
  /** A figure on a plate. With `count`, it counts through the years given, [label, value], over `ms`, the label of the
   *  year shown above it, and `sub` appears under it once the count is done. */
  stat?: { value: string; label: string; after?: number; count?: { steps: [string, number][]; ms: number }; sub?: string }
  /**
   * People leaving: `count` small figures, each starting at one of `from` (chosen in proportion to `weight`),
   * walk out `reach` metres in a direction away from `away` over `ms`, and go.
   */
  /** People walking together along one of the chapter's routes, as the see-through dots: `count` of them in a column `length` metres long, taking `ms` to walk it. */
  procession?: { route: string; count: number; length?: number; ms?: number; delay?: number }
  /**
   * Buildings on this card that can be chosen on the map: choosing one flies in to it from its street,
   * draws it with its floors and windows, and shows what is recorded about it.
   */
  pickable?: Pickable[]
  /** One building's history, followed from this card. */
  sideStory?: SideStory
  /** Or more than one, each with its own button. */
  sideStories?: SideStory[]
  /** A key to the card's building colours, shown in a corner of the map. */
  legend?: { colour: string; label: string }[]
  /** People gathered in a place, as the see-through dots, shown `after` ms once the camera has settled. */
  crowd?: { points: [number, number][]; r?: number; after?: number }
  scatter?: { from: { lon: number; lat: number; weight: number }[]; count: number; away: [number, number]; reach: [number, number]; ms?: number; delay?: number; fill?: string; /** Show each dot standing where it starts until it leaves (tents on a street), not only once it is walking. */ standing?: boolean }
  /** Hold the site marks back until the growth count has finished. */
  marksAfterGrowth?: boolean
  /** Buildings drawn faintly, as context: the rest of the city, where it is a stand-in rather than a record. */
  faint?: GrowthBuilding[]
  /** With `faint`: those buildings stand whole when the card arrives, and go faint this many ms after the camera settles. */
  faintAfter?: number
  /** With `faintAfter`: the buildings go faint one at a time over this many ms, rather than all at once. */
  faintMs?: number
  /** With `faintAfter`: once the last building has gone faint, the card's outline (`context.outlines`) fades away. */
  outlineGoes?: boolean
  /** With `outlineGoes`: the card's site tags, by id, that go when the outline does. */
  outlineSites?: string[]
  /** Things that travel in as the stop arrives: a model from models.ts, moved from one [lon, lat] to another. */
  arrivals?: {
    model: string
    /** A straight glide from one point to another. */
    from?: [number, number]
    to?: [number, number]
    /** Or along one of the chapter's routes, by id, in the order of its points. */
    route?: string
    /** How long the journey takes; along a route, `loop` starts it again at the end. */
    ms?: number
    loop?: boolean
    /** Along a route: run it from its last point to its first. */
    reverse?: boolean
    /** Along a route: how long after the card opens it sets off, in ms (by default once the routes are drawn in). */
    after?: number
    scale?: number
    /** A fill colour, so a small thing reads at a distance. */
    fill?: string
    /** The card's `models` as they stand once this has arrived: a building can change colour at its coming. */
    then?: [string, string, string?][]
    /** Along a route with a track: once arrived, the track fades away, as rails taken up. */
    lift?: boolean
    /** Not drawn: only its timing is kept, for `then` and `lift`. */
    unseen?: boolean
  }[]
  /**
   * Faint lines and names from a period map, laid on the ground to give the place its surroundings.
   * `note` says which map, of what date, and how it was put on the ground; it is shown in the card.
   */
  context?: { lines: [number, number][][]; minor?: [number, number][][]; burnArea?: [number, number][]; burnFrom?: [number, number]; /** Where the streets draw themselves in from, nearest first; left out, they are simply there. */ streetsFrom?: [number, number]; /** Parcel outlines, drawn as the lightest lines. */ parcels?: number[][][]; /** Boundaries drawn as solid ink lines on the ground, such as a neighbourhood's. */ outlines?: number[][][]; /** Their width in pixels, where the default 1.4 is too light. */ outlineWidth?: number; /** A white band under them, so they read over the blocks they cross. */ outlineHalo?: boolean; /** Veil the ground outside the first outline pale, so the area it bounds reads and the rest steps back. */ veilOutside?: boolean; /** Major roads and bridges, drawn as heavier solid lines. */ roads?: number[][][]; /** Street edges, already cut at the crossings into block outlines. */ streets?: number[][][]; /** Street centrelines to fill in white on the ground, each about 20 m wide (a chain). */ streetFill?: number[][][]; /** How the streets are drawn, where the faint default is too light. */ streetStyle?: { width?: number; colour?: string; opacity?: number }; names: { text: string; along: [number, number][] }[]; note: string; sourceId: string }
  /** Longer dashed lines along a route, by id. One marked `drawIn` is drawn from its first point to its last as the stop arrives. */
  routes?: string[]
  /** The event in chapters.ts this stop tells, for its sources. */
  eventId?: string
  /** Source for a stop that has no event of its own. */
  sourceId?: string
}

export type LandTime = '1880s' | '1885' | '1887' | '1900' | '1912' | '1917' | '1973' | '1986' | 'today'

export interface GrowthBuilding {
  name: string
  built: number | null
  /** A fill colour to pick the building out. */
  fill?: string
  /** The year the ground under the building existed, where it stands on fill. */
  ground?: number
  /** Over water, the building stands on piles at this floor height (metres above the sea). */
  piles?: boolean
  minBase?: number
  lon: number
  lat: number
  parts: { kind: 'prism'; x: number; y: number; ring: [number, number][]; h: number }[]
  /** Parts that are not raised from a footprint (a landmark's dome, roofs and columns), shown once the building stands at full height. */
  extra?: import('./models').Part[]
}

/**
 * Cards left out of the story for now: the ones about one particular hotel. Their data is kept (the chapters
 * still define them) so they can be put back by taking their ids off this list.
 */
export const hiddenStops = new Set([
  'balmoral-regent', 'winters-fire', 'hotels-up-close',
  // folded into other cards to shorten the story (6 December 2026): their content is on the card named
  'woodwards-closes', // into Woodsquat
  'insite', // into A public health emergency
  'skytrain', // into A world's fair
  'library', // into The trains and the library go
  'freeway', // into The freeway and the viaducts
  'saloon', // into Gastown (the town before the fire)
  'travellers', // into The hotels go up
  // set aside, complete and reviewed, as it does not bear on the hotels: it may be used as a demonstration
  'memorial-march',
])

export interface MapChapter {
  chapterId: string
  title: string
  /** Draw the land before the city: no buildings, streets, parks or rail. */
  bare: boolean
  /** Cut the water to the shoreline of the 1880s, in place of today's. */
  oldShoreline: boolean
  sites: Site[]
  routes: Route[]
  stops: Stop[]
}

/** A line along the ground, such as a railway. */
export interface Route {
  id: string
  /** [lon, lat] points, in the order the line should be drawn. */
  points: [number, number][]
  drawIn: boolean
  /** Drawn as a solid line; otherwise dashed. */
  solid?: boolean
  /** Drawn in this colour instead of the map's ink. */
  colour?: string
  /** With `colour`: drawn as a solid, heavier line in that colour, in place of dashes. */
  highlight?: boolean
  /** With `colour`: the dashes are drawn in that colour. Without this (or `highlight`) a coloured route is still dashed in black. */
  tinted?: boolean
  /** With `drawIn`: the card's site marks appear one by one, each as the line reaches the point on it nearest that site. */
  revealSites?: boolean
  /** With `drawIn`: how long the line takes to draw, in ms (3200 by default). */
  ms?: number
  /** Once drawn in, erased again this many ms later: a line that was proposed and never built. */
  undrawAfter?: number
  /** Drawn as a railway: two rails with ties across them, laid from the first point to the last when `drawIn`. */
  track?: boolean
  /** With `track`: an electric railway running in the street. Two tracks side by side at about their real gauge and spacing, the rails set in the roadway with no ties showing. */
  street?: boolean
  /** True once a source confirms the line ran here. */
  located: boolean
  basis: string
  /** Shown in the card's notes when the line is not located. */
  caveat?: string
}

import { millAnnotations, millCentre, millTrack, millYardCentre } from './millSite'
import { cprLine1912 } from './cpr1912'
import fireRings1886 from './fireRings1886.json'
import { districtTo } from './district1912'
import type { Annotation } from '../district/annotate'
import { granvillePlaces } from './granville1870'
import { granvillePlaces1885 } from './granville1885'
import streets1887 from './streets1887.json'
import { byrnesBlock1889At } from './granville1889'

const SOUTH = Math.PI / 2

const CVA = 'City of Vancouver Archives'
const record = (slug: string) => `https://searcharchives.vancouver.ca/${slug}`

/**
 * Photographs of Hastings Mill from the years this chapter covers. All six are marked
 * "Copyright status: Public domain" on their archive records.
 */
const millPhotos: Photo[] = [
  {
    file: 'chapter-1/hastings-sawmill-1872_cva-371-3178.jpg',
    title: 'Hastings Sawmill',
    date: '1872',
    alt: 'The mill seen across the water: a long gabled shed with a tall stack, a wharf with a sailing ship alongside, small buildings and tall trees behind.',
    credit: CVA,
    ref: 'CVA 371-3178',
    recordUrl: record('hastings-sawmill-1872'),
    sourceId: 'cva-371-3178',
  },
  {
    file: 'chapter-1/hastings-sawmill-c1883_mi-p41.jpg',
    title: 'Hastings Sawmill',
    date: 'about 1883',
    alt: 'Mill employees gathered in front of the mill.',
    note: 'Employees in front of the mill.',
    credit: CVA,
    ref: 'Mi P41',
    recordUrl: record('hastings-sawmill-4'),
    sourceId: 'cva-mi-p41',
  },
  {
    file: 'chapter-1/hastings-sawmill-1886_mi-p19.jpg',
    title: 'Hastings Sawmill',
    date: '1886',
    alt: 'The mill from the slope above it: board houses, the long mill shed with its stack, lumber stacked in the yard, and the water behind.',
    credit: CVA,
    ref: 'Mi P19',
    recordUrl: record('hastings-sawmill-2'),
    sourceId: 'cva-mi-p19',
  },
  {
    file: 'chapter-1/hastings-sawmill-july-1886_mi-p36.jpg',
    title: 'Hastings Sawmill',
    date: 'July 1886',
    alt: 'Buildings within the mill site, a month after the fire.',
    note: 'The buildings within the mill site.',
    credit: CVA,
    ref: 'Mi P36',
    recordUrl: record('hastings-sawmill-3'),
    sourceId: 'cva-mi-p36',
  },
  {
    file: 'chapter-1/hastings-sawmill-wharf-c1887_mi-p24.jpg',
    title: 'Hastings Sawmill wharf',
    date: 'about 1887',
    alt: 'The wharf at the Hastings Sawmill.',
    credit: CVA,
    ref: 'Mi P24',
    recordUrl: record('hastings-sawmill-wharf'),
    sourceId: 'cva-mi-p24',
  },
]

/**
 * The Granville townsite, traced from the government plan of March 1870: the rows of lots,
 * whose gaps are the streets and lanes, and the lines between lots.
 */
const townsite1870 = {
  // The plan's blocks and lots (granvilleBlocks, granvilleLots, granvilleStreetNames) are traced
  // but not drawn at this stop: only its buildings are shown.
  lines: [] as [number, number][][],
  names: [] as { text: string; along: [number, number][] }[],
  note: `The buildings are traced from the government's plan of the townsite, March 1870, two and a half years after the saloon opened. The plan does not name the L-shaped building at the foot of Carrall Street; it is taken to be Deighton's because that is where the accounts put him. Heights are assumed.`,
  sourceId: 'granville-plan-1870',
}

/** The Granville townsite's streets alone, from Cambie to Carrall and the shore to Hastings. */
const granvilleStreetEdges = streets1887.edges.filter((line) =>
  line.every(([lon, lat]) => lon > -123.1101 && lon < -123.1037 && lat > 49.2811 && lat < 49.2852),
)

/**
 * The townsite blocks from Cambie to Carrall and the shore to Hastings, which the August 1885 map shows built
 * on. Once the burned ground at the fire; the charcoal now fills the card's rings (fireRings1886.json) instead.
 */
export const townBlocks: [number, number][] = [
  [-123.10958, 49.28447], [-123.10426, 49.2835], [-123.10435, 49.28147], [-123.10955, 49.28251],
]

/** The canoe's course: 130 m along the shore from the direction of the mill to the landing. */
const canoeFrom: [number, number] = [granvillePlaces.landing[0] + 118 / 72_600, granvillePlaces.landing[1] + 54 / 111_200]

/**
 * The corner where the saloon stood. No photograph of the 1867 saloon itself is held by the
 * archives; these are the earliest views of the place found there, both public domain.
 */
const saloonPhotos: Photo[] = [
  {
    file: 'chapter-1/view-of-granville-1885_dist-p14.jpg',
    title: 'View of Granville',
    date: '1885',
    alt: 'The settlement seen across the water from a rocky shore, with buildings on piles and tall trees behind.',
    note: 'From the water, in the year of the insurance map. No photograph of the 1867 saloon is known.',
    credit: CVA,
    ref: 'Dist P14',
    recordUrl: record('view-of-granville'),
    sourceId: 'cva-dist-p14',
  },
]

/**
 * Granville in its last year before the fire. No photograph dated August 1885, the month of the
 * insurance map, was found; these are the nearest, both public domain.
 */
const granvillePhotos: Photo[] = [
  {
    file: 'chapter-1/maple-tree-square-june-1886_cva-256-06.jpg',
    title: 'Carrall Street and Powell Street, 1886',
    date: '7 June 1886',
    alt: 'Men standing under a large maple tree on a dirt square; a two-storey wooden store with a verandah on the left, a horse and cart in front of it.',
    note: 'Maple Tree Square, six days before the fire, ten months after the insurance map.',
    credit: `${CVA}, H. B. Abbott fonds`,
    ref: 'CVA 256-06',
    recordUrl: record('carrall-street-and-powell-street-1886-maple-tree-square'),
    sourceId: 'cva-256-06',
  },
]

/** The city after the fire of 13 June 1886. Both public domain. */
const firePhotos: Photo[] = [
  {
    file: 'chapter-1/city-hall-tent-1886_lgn-1045.jpg',
    title: 'Mayor and council at the City Hall tent',
    date: 'probably September 1886',
    alt: 'Fifteen men in suits around two tables in front of a canvas tent with a sign reading City Hall; a board building on the right.',
    note: 'Long dated 16 June.',
    credit: CVA,
    ref: 'LGN 1045',
    recordUrl: record('mayor-council-and-city-officials-assembled-in-front-of-tent'),
    sourceId: 'cva-lgn-1045',
  },
  {
    file: 'chapter-1/cordova-street-july-1886_str-p7.jpg',
    title: 'Cordova Street looking west from Carrall Street',
    date: 'July 1886',
    alt: 'A dirt street lined with new board buildings, timber stacked at the left, people in the road; business names are written in ink across the sky.',
    note: 'Five weeks after the fire. The names were written on later.',
    credit: CVA,
    ref: 'Str P7',
    recordUrl: record('cordova-street-looking-west-from-carrall-street-july-1886-five-weeks-after-fire'),
    sourceId: 'cva-str-p7',
  },
]

/** The first train, 23 May 1887. Both public domain. */
const trainPhotos: Photo[] = [
  {
    file: 'chapter-1/first-train-crowds-1887_lgn-460.jpg',
    title: 'Crowds at the C.P.R. station for the first train',
    date: '23 May 1887',
    alt: 'A crowd lining a wharf and the tracks below a rock bluff, a locomotive and cars among them, the inlet and a long trestle behind.',
    credit: CVA,
    ref: 'LGN 460',
    recordUrl: record('crowds-at-c-p-r-station-viewing-arrival-of-first-train-in-vancouver'),
    sourceId: 'cva-lgn-460',
  },
  {
    file: 'chapter-1/engine-374-1887_can-p5.jpg',
    title: 'Engine 374 of the first passenger train',
    date: '23 May 1887',
    alt: 'Locomotive 374 hung with evergreen garlands and a portrait of Queen Victoria, its crew and other men standing beside it.',
    note: 'At the freight sheds at the foot of Richards and Seymour streets.',
    credit: CVA,
    ref: 'Can P5',
    recordUrl: record('engine-374-of-first-c-p-r-passenger-train-to-arrive-in-vancouver'),
    sourceId: 'cva-can-p5',
  },
]

/** A smoothed line through today's waterfront tracks, east to west, standing in for the 1887 route. */
const approachFromEast: [number, number][] = [
        [-123.0505, 49.2926], [-123.0535, 49.2923], [-123.0565, 49.2914], [-123.0595, 49.2898],
        [-123.0625, 49.2866], [-123.0655, 49.2853], [-123.0685, 49.285], [-123.0715, 49.2846],
        [-123.0745, 49.2846], [-123.0775, 49.2843], [-123.0805, 49.284], [-123.0835, 49.2838],
        [-123.0865, 49.2841], [-123.0895, 49.2852], [-123.0925, 49.2856], [-123.0955, 49.2855],
        [-123.0985, 49.285], [-123.1015, 49.2842], [-123.1045, 49.2842], [-123.1075, 49.2848],
        [-123.1105, 49.2859], [-123.1135, 49.2862],
]

/**
 * The Canadian Pacific line of 1887, east to west, the way the first train came in. Across the mill site the
 * line is the one surveyed on the 1889 plan; either side of it, a smoothed line through today's tracks.
 */
/** Where the 1887 line leaves filled ground for its trestle, and where it ends on the shore. */
const TRESTLE_FROM: [number, number] = [-123.109285, 49.286119]
const END_OF_LINE: [number, number] = [-123.1135, 49.2862]
const cprRoute1887: [number, number][] = [
  // east of the 1912 atlas's sheets, a stand-in on today's tracks; then the line Goad's 1912
  // atlas draws, east to west, with the 1889 plan's track across the mill site
  ...approachFromEast.filter((p) => p[0] > cprLine1912[cprLine1912.length - 1][0]),
  ...[...cprLine1912].reverse().filter((p) => p[0] > millTrack[millTrack.length - 1][0]),
  ...[...millTrack].reverse(),
  // west of the mill, the atlas's line as far as the west edge of the old townsite
  ...[...cprLine1912].reverse().filter((p) => p[0] < millTrack[0][0] && p[0] >= TRESTLE_FROM[0] - 1e-6),
  // and then a trestle across the bay to the end of the line on the shore (see the 'terminus' site)
  END_OF_LINE,
]
/** Whether a point lies within `m` metres of the 1887 line. */
const onLine1887 = (lon: number, lat: number, m: number) =>
  cprRoute1887.some((a, i) => {
    const b = cprRoute1887[i + 1] ?? a
    const ax = (a[0] - lon) * 72_600, ay = (a[1] - lat) * 111_200, bx = (b[0] - lon) * 72_600, by = (b[1] - lat) * 111_200
    const dx = bx - ax, dy = by - ay
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(ax + dx * t, ay + dy * t) < m
  })

export const chapterOne: MapChapter = {
  chapterId: 'mill-and-terminus',
  title: 'Mill and terminus',
  bare: true,
  oldShoreline: true,
  sites: [
    {
      id: 'mill',
      label: 'Hastings Mill',
      lon: millCentre[0],
      lat: millCentre[1],
      located: true,
      basis:
        'The middle of the saw mill as drawn on the 1889 fire insurance plan, which was tied to the ground by Dunlevy Avenue and Railway Street. It stands about 230 m north of where those streets cross, out beyond the 1880s shoreline: the plan shows the mill and its yard on a wharf and on ground "being filled in with slabs and sawdust".',
    },
    {
      id: 'saloon',
      label: 'Deighton\'s saloon',
      lon: -123.10426,
      lat: 49.2835,
      located: true,
      basis:
        'Marked at Water and Carrall streets. Wikipedia\'s article on Deighton puts his later hotel at the south-west corner of Carrall and Water and calls Maple Tree Square the former site of the saloon. The point is within a few metres of the 1880s shoreline. Wikipedia is a tertiary source; the exact lot is not confirmed.',
    },
    {
      id: 'fire-origin',
      label: 'Clearing fire',
      lon: -123.10912,
      lat: 49.28352,
      located: true,
      basis:
        'Wikipedia\'s article on the fire, citing Lisa Anne Smith\'s Vancouver is Ashes, puts the second clearing fire near the intersection of Cambie and Cordova streets. Marked at that intersection on today\'s street data.',
    },
    {
      id: 'terminus',
      label: 'End of the line',
      lon: END_OF_LINE[0],
      lat: END_OF_LINE[1],
      located: false,
      basis:
        'Marked on the 1880s shore near today\'s Waterfront Station, at about the foot of Seymour Street. The archive\'s photograph of the crowd (LGN 460) shows the engine standing on ground at the foot of a rock bluff, with a pile trestle running back over the water toward the town; its photograph of Engine 374 (Can P5) places it at the freight sheds at the foot of Richards and Seymour streets. The spot is read from those two photographs, not surveyed.',
    },
  ],
  routes: [
    {
      id: 'cpr-1887',
      // East to west: the direction the first train came in. Across the mill site the line is the one
      // surveyed on the 1889 plan; either side of it, a smoothed line through today's tracks.
      points: cprRoute1887,
      drawIn: true,
      track: true,
      located: false,
      caveat: 'The line is from the 1912 atlas and the 1889 plan; east of Hastings Mill it is a stand-in on today\'s tracks.',
      basis:
        'From Granville Street to east of Hastings Mill, the line Goad\'s 1912 atlas draws, with the 1889 plan\'s track across the mill site; in 1887 much of it ran on a trestle over the tidal foreshore, later filled. East of that, a stand-in on today\'s tracks.',
    },
    {
      id: 'cpr-mill-1889',
      points: millTrack,
      drawIn: false,
      solid: true,
      located: true,
      basis:
        'The Canadian Pacific main track as drawn on the 1889 fire insurance plan of the mill site, traced by eye. Where it leaves the east side of the sheet is the least certain part.',
    },
  ],
  stops: [
    {
      id: 'inlet',
      kicker: 'Before 1865',
      title: 'The inlet',
      text: [
        'The south shore of Burrard Inlet before the city: land, water and the slope between them.',
        'The water\'s edge is drawn where it ran then. The dashed line is the shore today, pushed out by more than a century of fill.',
        'The land has been declared to belong to the Crown, without any negotiation with the Indigenous communities whose home it is.',
      ],
      view: { lon: -123.1, lat: 49.283, dist: 5200, theta: SOUTH + 0.25, phi: 1.0 },
      sites: [],
      lettering: [{ text: 'BURRARD INLET', at: [-123.106, 49.2935], px: 22, tracking: 0.5 }],
      sourceId: 'tce-vancouver',
    },
    {
      id: 'mill',
      kicker: '1865 to 1867',
      title: 'The mill',
      text: [
        "In 1865 Captain Edward Stamp forms a company to cut lumber on the inlet. By June 1867 his mill is cutting for export.",
        "Stamp's Mill, later known as Hastings Mill, is the first commercial operation here. The settlement that becomes Vancouver grows around it.",
      ],
      view: { lon: millYardCentre[0], lat: millYardCentre[1], dist: 760, theta: SOUTH + 0.5, phi: 1.08 },
      sites: [],
      // The parts of the mill drawn at this date, named as the 1889 plan names them.
      annotation: {
        title: 'Hastings Mill',
        centre: millYardCentre,
        radii: [100, 200],
        shoreName: true,
        // the wharf's name points at the loading head of the wharf as it is drawn for these years (models.ts)
        features: millAnnotations.filter((f) => ['SAW MILL', 'ENGINE HOUSE', 'WHARF', 'STORE', 'BOARDING HOUSE', 'DWELLINGS'].includes(f.label)).map((f) => (f.label === 'WHARF' ? { ...f, note: 'on piles, lumber stacked for loading', at: [-123.095671, 49.28755] as [number, number] } : f)),
      },
      photos: millPhotos,
      models: [['mill', 'hastings-mill-early']],
      // A lumber ship comes in to lie along the west face of the wharf, near its outer end, as the 1872
      // photograph shows one lying. The course is assumed: straight in from the inlet, along the line of the wharf.
      arrivals: [{ model: 'lumber-ship-1872', from: [-123.094217, 49.290306], to: [-123.095842, 49.287626] }],
      eventId: 'hastings-mill',
    },
    {
      id: 'saloon',
      kicker: 'September 1867',
      title: 'The saloon',
      text: [
        'John "Gassy Jack" Deighton lands by canoe with a barrel of whisky. Within a day the mill hands have built him the Globe Saloon.',
        'The settlement takes his nickname, Gastown. In March 1870 the colony surveys it as a townsite and names it Granville: nine buildings along the shore.',
      ],
      // On the row of nine, all in view; the dashed line leads off east toward the mill.
      view: { lon: -123.10485, lat: 49.2836, dist: 310, theta: SOUTH - 0.35, phi: 1.05 },
      sites: [],
      paths: [['mill', 'saloon']],
      // The shore is empty when the card opens. The canoe lands; then the saloon goes up, and after it the
      // other eight buildings of the 1870 survey, one at a time along the shore to the west of it, nearest
      // first. The order they were really built in is not recorded.
      models: [['mill', 'hastings-mill-early']],
      rises: [['saloon', 'granville-1870-saloon'], ['saloon', 'granville-1870-rest']],
      risesFrom: granvillePlaces.footOfCarrall,
      risesAfter: 9200,
      risesGap: 650,
      // The canoe comes along the shore from the mill, where the account has the family land,
      // following the dashed line. Drawn two and a half times life size so that it can be seen.
      arrivals: [{ model: 'deighton-canoe', from: canoeFrom, to: granvillePlaces.landing, scale: 2.5 }],
      context: townsite1870,
      photos: saloonPhotos,
      eventId: 'gastown',
    },
    {
      id: 'granville-1885',
      // the beach in front of the townsite drawn as ground, as on the card of the first train
      land: '1885',
      kicker: '1867 to 1885',
      title: 'Gastown',
      text: [
        "In September 1867 John \"Gassy Jack\" Deighton lands by canoe with a barrel of whisky, and within a day the mill hands have built him the Globe Saloon. The settlement takes its name from his nickname, Gastown. In March 1870 the colony surveys it as a townsite and names it Granville.",
        "By August 1885 a fire insurance surveyor maps a town there: hotels, saloons, stores, a wash house, a public hall, a telegraph office and a jail. Every building is made of wood.",
      ],
      view: { lon: granvillePlaces1885.centre[0], lat: granvillePlaces1885.centre[1], dist: 420, theta: SOUTH, phi: 0.8 },
      sites: [],
      // The nine buildings of the 1870 survey stand when the card opens, as the card before left them. The town
      // of 1885 then comes up around and over them, starting at Maple Tree Square, where it began; once it is
      // up the nine are taken away, since the 1885 map draws what stood on their lots by then.
      models: [['saloon', 'granville-1870-saloon'], ['saloon', 'granville-1870-rest']],
      risesThen: [],
      rises: [['saloon', 'granville-1885']],
      risesFrom: [-123.10426, 49.2835],
      // The townsite's streets draw themselves in from Maple Tree Square, then the buildings rise.
      context: {
        lines: [],
        names: [],
        streets: granvilleStreetEdges,
        streetsFrom: [-123.10426, 49.2835],
        note: `The nine buildings standing as the card opens are traced from the government's plan of the townsite, March 1870, two and a half years after the saloon opened. The plan does not name the L-shaped building at the foot of Carrall Street; it is taken to be Deighton's because that is where the accounts put him. The town that rises over them is traced from the Sanborn fire insurance map of August 1885. Only the main buildings are drawn, positions are good to a few metres, and roof forms and heights are assumed. The streets are the Granville townsite's, surveyed in 1870, drawn on today's street lines.`,
        sourceId: 'sanborn-1885',
      },
      photos: [...saloonPhotos, ...granvillePhotos],
      sourceId: 'sanborn-1885',
      eventId: 'gastown',
    },
    {
      id: 'fire',
      // the beach in front of the townsite drawn as ground, as on the card of the first train
      land: '1885',
      kicker: '1886',
      title: 'Fire, then the rebuild',
      text: [
        "On 6 April 1886 the settlement becomes the City of Vancouver. On 13 June a fire lit to clear land runs through it, destroying approximately 600 to 1,000 buildings and killing at least 21 people.",
        "It is rebuilt, with 500 buildings up within six months. At Maple Tree Square the Byrnes Block goes up in brick, with shops below and rooms above for loggers and fishermen.",
      ],
      view: { lon: -123.1035, lat: 49.2838, dist: 4500, theta: SOUTH + 0.2, phi: 0.8 },
      sites: [],
      // Rings on the burned town only. The mill, which did not burn, is a kilometre east and off
      // the frame; the escape route runs out toward it.
      annotation: {
        title: 'Great Fire, 13 June 1886',
        // between where the fire began and the rebuilt blocks, which run south to Hastings
        centre: [-123.1062, 49.2831],
        radii: [125, 250],
        features: [],
      },
      context: {
        lines: [],
        names: [],
        // the rings themselves, cut at the shore (scripts/build-fire-rings.py)
        burnArea: fireRings1886.ring as [number, number][],
        streets: streets1887.edges,
        // the charcoal spreads out from the centre of the rings, through the inner ring and on to the outer
        burnFrom: fireRings1886.centre as [number, number],
        note: `The charcoal fills the rings, 125 and 250 m from their centre, cut at the shore of the 1880s. It spreads outward from the centre, through the inner ring and on to the outer. It stands for the burned town, not the fire's measured edge or path, which no source read here records: the town the August 1885 fire insurance map shows built on, from Cambie to Carrall and the shore to Hastings, lies within it, and the city had grown since that map was made. The buildings are left as footprints. The town that rises is traced from two sheets of the 1889 fire insurance plan, three years after the fire, between Cambie and Carrall, the old townsite; the rest of the rebuilt city is not drawn. The Byrnes Block is drawn as that plan shows it, before its later additions; the plan does not name it, and that it stands on part of Deighton House's lot is the account of the Gastown business association's history page and of a magazine feature; Canada's Historic Places, in its statement for the block, does not mention Deighton, so the claim is not confirmed by a heritage record. The faint double lines are the streets of the surveyed city on the 1887 Canadian Pacific townsite map, drawn on today's street lines; many were still only surveyed, not built. Later dates for nearby hotels: Dominion 1900-01, Rainier 1907, Europe 1908-09, Hildon (Manitoba) and Traveller's 1909, Metropole 1910, from Canada's Historic Places and the Vancouver Heritage Site Finder.`,
        sourceId: 'dakin-1889-gastown',
      },
      models: [['mill', 'hastings-mill-1889']],
      // The town of 1885 stands as the stop opens and goes down as the fire reaches it.
      burns: [['saloon', 'granville-1885']],
      // After the burn, the Byrnes Block rises first, then the town of 1889.
      // dark grey, as a landmark: red is kept for today's SRO hotels, and the Byrnes Block is not one
      rises: [['saloon', 'byrnes-block-1889', '#3b3b3b'], ['saloon', 'granville-1889']],
      photos: firePhotos,
      eventId: 'incorporation-fire',
    },
    {
      id: 'train',
      kicker: '23 May 1887',
      title: 'The first train',
      text: [
        'The Canadian Pacific Railway extends its line west from Port Moody, along the inlet. On 23 May 1887 the first train arrives in Vancouver.',
        'The new city is now the end of a railway across the continent.',
      ],
      // From above the end of the line, looking east back along it to the town, as the archive's photograph
      // of the crowd does (LGN 460): the train comes toward the viewer.
      view: { lon: -123.1075, lat: 49.2848, dist: 1500, theta: Math.PI + 0.3, phi: 1.12 },
      sites: ['terminus'],
      // the town as the 1889 plan draws it, two years on, and the mill, as the nearest record of what stood here
      models: [['mill', 'hastings-mill-1889'], ['saloon', 'byrnes-block-1889', '#3b3b3b'], ['saloon', 'granville-1889']],
      // the trestle is built with the line: it rises as the rails, laid over 5.2 s from the east, reach it,
      // about 310 m short of the end of a line 5 km long
      rises: [['terminus', 'cpr-trestle-1887']],
      risesAfter: 4500,
      // the rest of the city, faintly: the district as the chapter 2 count has it in 1887, a stand-in;
      // any of its blocks the line runs through are left out, so nothing sits on the track but the train
      faint: districtTo(1887, (b) => onLine1887(b.lon, b.lat, 45) || b.ring.some(([lon, lat]) => onLine1887(lon, lat, 8))),
      routes: ['cpr-1887'],
      // the first train comes in once the line is laid, and stops at the end of it
      arrivals: [{ model: 'first-train-1887', route: 'cpr-1887', ms: 11000, scale: 3 }],
      // the 1880s shore with the railway's roadbed built out along it
      land: '1887',
      context: {
        lines: [],
        names: [],
        streets: streets1887.edges,
        note: `The faint double lines are the streets of the city as surveyed by 1887, from the Ross and Ceperley map of the Canadian Pacific townsite, drawn on today's street lines where they lay on 1880s land. Many were lines on paper through stumps: a street on the map was not necessarily built. The shore is the 1880s one with the railway's roadbed added along it: the Canadian Pacific laid the line on fill and trestle over the beach below the bluff. The roadbed is drawn as a strip about 25 m wide along the line, a drawing choice; its real edges in 1887 have not been traced, and the beach behind it, which the line crossed on trestle, is drawn as ground. That holds as far west as Cambie Street, the edge of the old townsite. From there to the end of the line the track is drawn on a trestle over open water, as the archive's photograph of the crowd at the first train shows (LGN 460): a long pile trestle across the bay, and the engine standing on ground under the bluff. The trestle's exact line and length are assumed, and the photograph does not settle whether it carried the main line or a siding. The train is drawn from the same photograph and the archive's of Engine 374 (Can P5); the number of cars is assumed. The buildings are the town between Cambie and Carrall and the mill as the 1889 fire insurance plan draws them, two years after the train: the nearest record of what stood here. The faint buildings around them are a stand-in for the rest of the city of 1887, which no digitized map records: they are buildings of Goad's 1912 atlas, the few the City's property records date to 1887 or before and a share of the undated ones, chosen at random, as the next chapter's count has them in 1887. Where they stand is not where the city of 1887 was.`,
        sourceId: 'cpr-townsite-1887',
      },
      photos: trainPhotos,
      eventId: 'cpr-arrival',
    },
  ],
}

/** A building that can be chosen on a card, with the facts shown beside it. */
export interface Pickable {
  name: string
  lon: number
  lat: number
  parts: { ring: [number, number][]; h: number }[]
  facts: { label: string; value: string }[]
  note?: string
  /** A photograph of the building from the street, where one is found. */
  photo?: Photo
  /** The building's street fronts as read from its photograph, drawn on the model in place of the rule. */
  front?: Front
}

/** One street front: the compass bearing it looks toward, and its window bays counted from the photograph. */
export interface FrontFace {
  toward: number
  bays: number
  /** Each bay's upper windows: one, a pair, three, one wide, one round-headed, or a projecting bay window; `bow` rounds the whole front out in a half-circle, as the point of a flatiron. */
  kind: 'flat' | 'pair' | 'triple' | 'wide' | 'arched' | 'oriel' | 'bow'
  /** Brick piers between the bays, from the shopfront to the cornice. */
  piers?: boolean
  /** A tall arch round each bay, from the first floor to below the top storey. */
  giant?: boolean
}
export interface Front {
  /** Storeys, counting the ground floor. */
  storeys: number
  faces: FrontFace[]
  cornice?: 'heavy' | 'light'
  /** A turret with a pointed roof on the corner between two fronts. */
  turret?: boolean
}

/**
 * What a step of a side story puts on the map, so the history is seen where it happened: the name over the
 * door that year (it stays until a later step changes it), other places named, each on a stem; a path
 * walked from one place to another, as a black dashed line; figures walking away from the building, for
 * people put out (they stand for people, they are not a count); and the building's ground burned.
 */
export interface StoryScene {
  name?: string
  places?: { label: string; lon: number; lat: number; stem?: number }[]
  path?: [number, number][]
  leaving?: number
  burn?: boolean
}

/** A building's own short history, told from a card: the map goes to the building and steps through it. */
export interface SideStory {
  /** The button on the card. */
  label: string
  pick: Pickable
  /** The years the story runs between. */
  span: [number, number]
  /** Each step is told from its `year` until the next step's. */
  steps: { year: number; kicker: string; title: string; text: string[]; sourceId?: string; scene?: StoryScene }[]
  /** The years over which the building goes up: before them only its plot is drawn, after them it stands whole. */
  rise?: [number, number]
  /**
   * How the scene is drawn in a given year, read from the written record: how much of the building is up
   * (`plot` only its plot, `frame` its bare structural frame of that many storeys, `whole` as it stands),
   * whether the lower parts of its footprint are standing, other things to draw (a building that stood
   * there before), and ground to show as burned.
   */
  stage?: (year: number) => { built: 'plot' | 'whole' | { frame: number }; lower?: boolean; extras?: object[]; burn?: [number, number][]; /** The compass bearing to stand at for this year, when not in front of the building. */ from?: number; /** What to frame instead of the building: its place, its size across and its height, in metres. */ subject?: { lon: number; lat: number; size: number; tall: number } }
  /** What stands around the building in a given year. */
  around?: (year: number) => GrowthBuilding[]
  /** What the steps rest on and leave out, shown small under them. */
  note?: string
}
