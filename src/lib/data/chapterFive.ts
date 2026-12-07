/**
 * Chapter 5 told on the map: naming the Downtown Eastside, 1973 to 1986.
 *
 * The city is drawn as in chapter 4: today's footprints at their LiDAR heights where the City's property
 * records date the lot's building to the card's year or before (src/lib/data/builtBy2025.json, made by
 * scripts/build-survivors.py over the whole map, each footprint with its lot's year), and behind them, faintly, Goad's 1912 atlas on
 * the lots where no survivor stands.
 */
import { type GrowthBuilding, type MapChapter } from './stops'
import { hotelStories } from './hotelStories'
import { districtTo, inRing } from './district1912'
import { models as buildingModels, guidewayLine } from './models'
import streets1887 from './streets1887.json'
import sroByYear from './sroByYear.json'
import sroGround from './sroGround.json'
import builtBy2025 from './builtBy2025.json'
import districts from './districts1907.json'
import landmarks from './landmarks.json'
import flats1917 from './flats1917.json'
import dtesPlanArea from './dtesPlanArea.json'
import { cprLine1912 } from './cpr1912'
import expo1986 from './expo1986.json'
import streets1986 from './streets1986.json'
import { chapterFivePhotos } from './chapterFivePhotos'

export const SOUTH = Math.PI / 2
// the hotel red on the map: a little lighter than the page's accent, so the streets and buildings round a hotel still read
export const RED = '#a65a4a'
export const DARK = '#3b3b3b'
// the streets filled white on their centrelines, and their edges drawn over them as a fine dark line
export const streets = streets1887.edges as number[][][]
export const streetFill = streets1986.lines as number[][][]
const ring = (k: string) => (districts as unknown as Record<string, [number, number][]>)[k]
export const corner = districts.corners as unknown as Record<string, [number, number]>
const cleared = [ring('macleanHousing'), ring('macleanPark'), ring('raymur'), ring('hogansWest')]
const inAny = (rings: [number, number][][], b: { lon: number; lat: number }) => rings.some((r) => inRing(b.lon, b.lat, r))

export const hotels = (sroByYear.buildings as unknown as (GrowthBuilding & { rooms?: number })[]).map((h, i) => {
  const ground = (sroGround.ground as number[])[i]
  return { ...h, ground, built: h.built == null ? null : Math.max(h.built, ground) }
})
const underHotel = (b: { lon: number; lat: number }) => hotels.some((h) => h.parts.some((p) => inRing(b.lon, b.lat, p.ring)))
const landmarkRings = [landmarks.carnegie, landmarks.woodwards, landmarks.bcer, landmarks['science-world'], landmarks['canada-place'], landmarks['bc-place']].flatMap((l) => l.parts.map((p) => p.ring as [number, number][]))
const sameRing = (a: [number, number][], b: [number, number][]) => a.length === b.length && a[0][0] === b[0][0] && a[0][1] === b[0][1]
const underLandmark = (b: { lon: number; lat: number; parts: { ring: [number, number][] }[] }) => landmarkRings.some((r) => inRing(b.lon, b.lat, r) || b.parts.some((p) => sameRing(p.ring, r)))

export const landmark = (id: string, fill?: string): GrowthBuilding[] => {
  const m = buildingModels.find((x) => x.id === id)
  if (!m || !m.anchor) return []
  return [{ name: m.name, built: 1903, fill, lon: m.anchor[0], lat: m.anchor[1], parts: m.parts.filter((p) => p.kind === 'prism') as GrowthBuilding['parts'], extra: m.parts.filter((p) => p.kind !== 'prism') }]
}
export const anchors = (carnegie?: string): GrowthBuilding[] => [...landmark('carnegie-1903', carnegie), ...landmark('woodwards-1903'), ...landmark('bcer-1912')]
export const hotelsBy = (year: number, fill: (h: (typeof hotels)[number]) => string | undefined = () => RED) =>
  hotels.filter((h) => (h.built ?? 9999) <= year).map((h) => ({ ...h, fill: fill(h) }))

/**
 * The city of a later year, from a set of today's footprints dated by the property records
 * (builtBy1986.json, builtBy2003.json): `standingBy` the survivors of a year, `backdrop` the faint 1912
 * stand-ins on the lots where no survivor of that year stands, `city` the survivors with the landmarks
 * and the hotels. Chapters 5 and 6 share it.
 */
export function cityFrom(dated: { ring: [number, number][]; h: number; built: number }[]) {
  const survivors = dated.map((b) => {
    const lon = b.ring.reduce((a, p) => a + p[0], 0) / b.ring.length
    const lat = b.ring.reduce((a, p) => a + p[1], 0) / b.ring.length
    return { name: '', built: b.built, lon, lat, parts: [{ kind: 'prism' as const, x: 0, y: 0, ring: b.ring, h: b.h }] }
  })
  const standingBy = (year: number): GrowthBuilding[] => survivors.filter((b) => b.built <= year && !underHotel(b) && !underLandmark(b))
  const cellOf = (lon: number, lat: number) => `${Math.floor(lon * 720)}:${Math.floor(lat * 1112)}`
  const survivorCells = new Map<string, { ring: [number, number][]; built: number }[]>()
  for (const b of survivors) {
    for (const p of b.parts) {
      const lons = p.ring.map((q) => q[0])
      const lats = p.ring.map((q) => q[1])
      for (let x = Math.floor(Math.min(...lons) * 720); x <= Math.floor(Math.max(...lons) * 720); x++)
        for (let y = Math.floor(Math.min(...lats) * 1112); y <= Math.floor(Math.max(...lats) * 1112); y++) {
          const k = `${x}:${y}`
          if (!survivorCells.has(k)) survivorCells.set(k, [])
          survivorCells.get(k)!.push({ ring: p.ring, built: b.built })
        }
    }
  }
  const underSurvivorBy = (year: number) => (b: { lon: number; lat: number }) => (survivorCells.get(cellOf(b.lon, b.lat)) ?? []).some((sv) => sv.built <= year && inRing(b.lon, b.lat, sv.ring))
  /** The faint stand-ins behind the survivors: the 1912 atlas where no survivor of the card's year stands, and not in the blocks the 1960s cleared. */
  const backdrop = (year: number): GrowthBuilding[] => districtTo(1912, (b) => underHotel(b) || underSurvivorBy(year)(b) || inAny(cleared, b))
  const city = (year: number, carnegie?: string, hotelFill?: (h: (typeof hotels)[number]) => string | undefined): GrowthBuilding[] => [...standingBy(year), ...anchors(carnegie), ...hotelsBy(year, hotelFill)]
  return { standingBy, backdrop, city }
}
/** Today's dated footprints over the whole map: each chapter asks it for the city of its cards' years. */
export const datedFootprints = builtBy2025.buildings as { ring: [number, number][]; h: number; built: number }[]
export const lateCity = cityFrom(datedFootprints)
const { standingBy, backdrop, city } = lateCity
void standingBy


export const CITY = `The buildings drawn in full are today's footprints at their LiDAR heights, kept where the City's property records date the lot's building to the card's year or before: the survivors. The faint buildings behind them are those of Goad's 1912 atlas on the lots where no survivor is shown, standing in for buildings of the time since demolished; anything built after 1912 and demolished since is missing. Beyond the district the survivors reach the edges of the map, from the City's wider 2009 footprints dated the same way; lots with no year in the records are left empty. The streets are filled white on today's centrelines, without the bridges (modelled) or the streets laid out on the fair's grounds after 1986, where OpenHistoricalMap's roads of 1986 stand instead; a few streets of later developments elsewhere may show.`
export const SHORE = `From this chapter on the shore is today's: the filling of False Creek's flats and of the inlet's waterfront was done, and what changed after (the creek's north shore rebuilt for the fair, the seawall, the shore at the towers' sites) is small at the map's scale. It is a stand-in for the shore of each card's year, not traced from a map of the time. The railways are the Canadian Pacific's waterfront line as the 1912 atlas draws it, and on the flats today's centrelines kept where they lie on the fill.`
export const edges = { width: 0.55, colour: '#7a7a7a' }
export const streetStyle = { width: 0.5, colour: '#3b3b3b', opacity: 0.6 }
export const rail = flats1917.rail as [number, number][][]
// the Downtown Eastside as the City's 2013 local area plan draws it (scripts/build-dtes-plan-area.py)
const dtesOutline = dtesPlanArea.ring as [number, number][]
const inDtes = (b: { lon: number; lat: number }) => inRing(b.lon, b.lat, dtesOutline)

// 1986 from OpenHistoricalMap: the fair's zones and pavilions, its movers, the SkyTrain, the major roads
type Line = [number, number][]
const ex = expo1986 as unknown as {
  zones: { name: string; ring: Line }[]
  pavilions: { name: string; ring: Line; levels: string | null }[]
  movers: { name: string; line: Line; kind: string }[]
  skytrain: { line: Line; tunnel: boolean }[]
  roads: { name: string; line: Line; bridge: boolean }[]
}
const pavilions: GrowthBuilding[] = ex.pavilions.map((p) => {
  const lon = p.ring.reduce((a, q) => a + q[0], 0) / p.ring.length
  const lat = p.ring.reduce((a, q) => a + q[1], 0) / p.ring.length
  return { name: p.name, built: 1986, fill: DARK, lon, lat, parts: [{ kind: 'prism', x: 0, y: 0, ring: p.ring, h: p.levels ? Number(p.levels) * 4.5 : 8 }] }
})
// the stretch on the guideway is modelled (models.ts, skytrain-1985); these lines are the rest, in tunnel or at grade
const onGuideway = (p: [number, number]) => p[0] >= -123.1085 && p[0] <= -123.069 && p[1] >= 49.2618
const skytrainRoutes = ex.skytrain.map((sk, i) => ({
  id: `skytrain-${i}`,
  points: sk.tunnel ? sk.line : sk.line.filter((p) => !onGuideway(p)),
  drawIn: true,
  track: !sk.tunnel,
  located: true,
  basis: sk.tunnel ? "The SkyTrain in tunnel under downtown, as OpenHistoricalMap maps it, dated 11 December 1985." : "The SkyTrain's guideway, as OpenHistoricalMap maps it, dated 11 December 1985.",
}))
const moverRoutes = ex.movers.map((m, i) => ({
  id: `mover-${i}`,
  points: m.line,
  drawIn: false,
  solid: m.kind !== 'gondola',
  located: true,
  basis: `${m.name || 'The fair\'s monorail'}, as OpenHistoricalMap maps it for the fair.`,
}))
export const skytrainIds = skytrainRoutes.filter((r) => r.points.length >= 2).map((r) => r.id)
// two trains on the guideway, one each way, setting off once it is laid
export const trains = (after: number) => [
  { model: 'skytrain-car-1985', route: 'skytrain-guideway', ms: 26000, loop: true, after, fill: '#ffffff' },
  { model: 'skytrain-car-1985', route: 'skytrain-guideway', ms: 26000, loop: true, reverse: true, after: after + 9000, fill: '#ffffff' },
]
const moverIds = moverRoutes.map((r) => r.id)
const fairCentre: [number, number] = [-123.1080, 49.2745]
export const BRIDGES86 = `The Granville (1954), Burrard (1932) and new Cambie (8 December 1985) bridges are modelled from today's centrelines in the City's street data, as the project's main map draws them: decks climbing to their clearance on piers, the Burrard with its towers; the Georgia viaduct of 1972 as in chapter 4. Their decks' profiles are approximations, not surveyed.`
export const GUIDEWAY = `The SkyTrain's elevated guideway is modelled on OpenHistoricalMap's track from just east of Stadium station past Main Street station and along Terminal Avenue to the Grandview cut: one deck 9 m wide for the two tracks, following one of the two tracks so it runs without a break, kept 7 m above the ground, on piers every 30 m. Its real height varies and is not traced. West of Stadium the line is dashed in tunnel and drawn as track where it runs at grade. The trains are four-car trains of Mark I cars as a type, running each way.`
const OHM = `The fair is drawn as OpenHistoricalMap's mappers reconstructed it from site plans and photographs (CC0): its pavilions and stands, dark, raised as low blocks at 8 m (or 4.5 m a storey where the map gives storeys), its monorail and people mover as solid lines and its gondolas dashed. The project has not checked it pavilion by pavilion.`

// Hotels the reports of 1986 name as putting tenants out for the fair: the Patricia, the Metropole and the Dominion
// a loose gathering at the Carnegie's corner door, on the Main and Hastings corner: placed by rule, not from a record
const EVICTING = /^(PATRICIA HOTEL|METROPOLE HOTEL|DOMINION HOTEL)$/

export const chapterFive: MapChapter = {
  chapterId: 'naming-the-dtes',
  title: 'Naming the Downtown Eastside',
  bare: true,
  oldShoreline: true,
  sites: [
    { id: 'skid-road', label: 'Skid Road', ring: 320, lon: corner.mainHastings[0] - 0.0015, lat: corner.mainHastings[1] + 0.0003, located: false, basis: 'The name the district had been known by for years. The ring is a label over the district, not a boundary.' },
    { id: 'dtes', label: 'The Downtown Eastside', stem: 30, lon: corner.mainHastings[0], lat: corner.mainHastings[1], located: false, basis: 'The name the Downtown Eastside Residents Association gave the neighbourhood in 1973. The outline is the City\'s Downtown Eastside local area plan of 2013, not the association\'s area: the sources found do not give the association\'s boundaries.' },
    { id: 'carnegie-centre', label: 'Carnegie Community Centre, 1980', stem: 20, lon: landmarks.carnegie.lon, lat: landmarks.carnegie.lat, located: true, basis: "Today's building at Main and Hastings, which opened as the Carnegie Community Centre on 20 January 1980." },
    { id: 'waterfront-station', label: 'Waterfront station', stem: 10, lon: -123.1118, lat: 49.2859, located: true, basis: "The SkyTrain's western terminus in the old Canadian Pacific station at the foot of Seymour Street; marked at today's station." },
    { id: 'main-station', label: 'Main Street station', stem: 60, lon: -123.1007, lat: 49.2731, located: true, basis: "The SkyTrain's station at Main Street and Terminal Avenue, today's Main Street–Science World; marked at today's station." },
    { id: 'expo-grounds', label: 'Expo 86', stem: 14, lon: fairCentre[0], lat: fairCentre[1], located: true, basis: "The middle of the fair's grounds as OpenHistoricalMap's zones draw them." },
    { id: 'patricia', label: 'Patricia Hotel', stem: 18, lon: -123.09507, lat: 49.28152, located: true, basis: "The Patricia Hotel, 403 East Hastings Street, from the 2024 survey's list." },
    { id: 'guideway', label: 'SkyTrain guideway', lon: -123.1000, lat: 49.2730, located: true, basis: "The elevated stretch of the SkyTrain's first line." },
    { id: 'viaducts', label: 'Georgia viaduct', lon: -123.1035, lat: 49.2774, located: true, basis: "The viaducts of 1972, on their centrelines from the City's street data." },
    { id: 'canada-pavilion', label: 'Canada Pavilion, Burrard Inlet', stem: 10, lon: -123.1117, lat: 49.2888, located: true, basis: "The Canada Pavilion, off the main grounds, on the pier at the foot of Howe and Burrard streets (today's Canada Place)." },
  ],
  routes: [
    {
      id: 'cpr-main-5',
      points: cprLine1912,
      drawIn: false,
      track: true,
      located: true,
      basis: "The Canadian Pacific's main line along the waterfront, read off Goad's 1912 atlas.",
    },
    ...skytrainRoutes.filter((r) => r.points.length >= 2),
    { id: 'skytrain-guideway', points: guidewayLine, drawIn: false, located: true, basis: "The SkyTrain's elevated line, as modelled; not drawn as a line." },
    ...moverRoutes,
  ],
  stops: [
    {
      id: 'naming',
      kicker: '1973',
      title: 'Naming the Downtown Eastside',
      text: [
        'For years the district has been known as Skid Road. In 1973 Bruce Eriksen, a retired seaman who has lived there for years, and a handful of others form the Downtown Eastside Residents Association. Its members must live in the neighbourhood. Their first act is to give it a name: the Downtown Eastside.',
        'The hotels are its housing.',
      ],
      view: { lon: -123.0932, lat: 49.2790, dist: 5000, theta: SOUTH, phi: 0.5 },
      sites: ['skid-road', 'dtes'],
      marksSequence: [
        { sites: ['skid-road'], after: 0 },
        { sites: ['dtes'], after: 4000, outline: true },
      ],
      routes: [],
      land: 'today',
      bridges: true,
      edges: { width: 0.45, colour: '#9a9a9a' },
      models: [['viaducts', 'viaducts-1972']],
      // outside the neighbourhood, the buildings stand faint and the ground is veiled pale
      faint: [...backdrop(1973), ...city(1973).filter((b) => !inDtes(b)).map((b) => ({ ...b, fill: undefined }))],
      growth: { from: 1973, to: 1973, buildings: city(1973).filter(inDtes) },
      context: {
        lines: [],
        minor: [...rail, cprLine1912 as [number, number][]],
        outlines: [dtesOutline],
        veilOutside: true,
        names: [],
        streets,
        streetFill,
        streetStyle,
        note: `The Skid Road ring is a label over the district, not a boundary; it gives way to the outline as the new name arrives. The outline is the Downtown Eastside as the City of Vancouver drew it for its local area plan in 2013 (open-house boards, July 2013), traced from the City's map and placed on today's streets to within a few metres. It is not the association's area of 1973: the sources found do not give the association's boundaries, and the name has been used for areas of different sizes since. The founding, Eriksen, the residents-only membership and the naming are from Jim Green's account in The Greater Vancouver Book (1997), as quoted by Chuck Davis; Green adds that the City's Social Planning Department, through planner Peter Davies, supported the association's start. Today's SRO hotels standing by 1973 are red. Outside the outline the buildings are drawn faint and the ground pale, to set the neighbourhood apart; the few SRO hotels outside it are faint too. The rail lines are drawn faint, as context. ${CITY} ${SHORE}`,
        sourceId: 'davis-1973',
      },
      eventId: 'dera-founded',
    },
    {
      id: 'fire-bylaw',
      kicker: '1974 to 1976',
      title: 'The Fire By-law',
      text: [
        'After hotel fires in 1971 and 1972 kill many tenants, the City orders the downtown hotels made safe: sprinklers, exits, fire separations. In 1973 forty people die in fires in Vancouver, the most in the city\'s history. From mid-1974 it enforces its Fire By-law, starting with hotels of more than twenty rooms.',
        'The residents\' association presses the City to enforce its by-laws and to fine landlords who do not comply. Most owners do the work. Others close, convert or demolish their hotels, and the rooms go with them.',
      ],
      view: { lon: -123.0990, lat: 49.2822, dist: 1250, theta: SOUTH, phi: 0.8 },
      sites: [],
      routes: [],
      land: 'today',
      bridges: true,
      edges: { width: 0.45, colour: '#9a9a9a' },
      models: [['viaducts', 'viaducts-1972']],
      faint: backdrop(1974),
      highlight: { from: corner.mainHastings, ms: 6000 },
      // the City's own count of SRO rooms in the area on 1 January of each year (2007 survey, Table F1)
      stat: {
        value: '7,503',
        label: 'SRO rooms in the Downtown Eastside, Chinatown, Gastown and Strathcona',
        after: 7500,
        count: { steps: [['1 January 1974', 8491], ['1 January 1975', 7863], ['1 January 1976', 7531], ['1 January 1977', 7503]], ms: 6000 },
        sub: 'About one in nine gone',
      },
      growth: { from: 1974, to: 1974, buildings: city(1974, undefined, (h) => ((h.rooms ?? 0) > 20 ? RED : undefined)) },
      context: {
        lines: [],
        minor: [...rail, cprLine1912 as [number, number][]],
        names: [],
        streets,
        streetFill,
        streetStyle,
        note: `The City's own account (a 1995 policy report by the City Building Inspector and the Fire Chief) is that after major downtown hotel fires with very high numbers of deaths in 1971 and 1972, Council adopted mandatory retroactive requirements for those buildings, sprinklers the main one; it does not name the fires or give the deaths. The forty fire deaths of 1973, the city's worst year, are from Vancouver Fire Department historian Alex Matches, as quoted by Chuck Davis (Spacing, 2010); it does not say how many of the deaths were in this district. The City's 2007 survey of low-income housing (Appendix E, report p. 49) gives the Fire By-law's requirements as exiting, fire separation and electrical outlets, on top of the Lodging House and Standards of Maintenance by-laws; the first phase of upgrading began in mid-1974 with Downtown Eastside buildings of more than twenty rooms; most were brought into compliance, and others closed, voluntarily or by City order. The count is the City's own: the stock of SRO rooms on 1 January of each year in the Downtown Eastside, Chinatown, Gastown and Strathcona taken together (the 2007 survey's Table F1, report p. 51): 8,491 in 1974, 7,863 in 1975, 7,531 in 1976 and 7,503 in 1977, a net loss of 988 rooms, about one in nine (11.6 percent). The changes are net of rooms gained; some of the rooms lost were converted to non-market housing rather than closed; and the losses have more causes than the Fire By-law (the same appendix names urban renewal, the conversions and stricter codes in general). A wider figure, City Planning's 1977 estimate that by-law enforcement as a whole influenced the closure, conversion or demolition of 2,300 rental units in the downtown peninsula and Strathcona from 1974 to 1976, is in the same report (p. 49); it covers a larger area and all rental units, and its method is not given. The residents' association's pressure is from Masuda and others (2021), from City Archives files: the association pushed the City on the revised Lodging House By-law, passed on 6 November 1973, and in 1975 attacked it for weak fines and for not carrying enforcement through to prosecution; by March 1974 the inspections had produced 1,500 reports and 61 orders to correct structural problems, and a further 303 units had been lost. That the association pressed on fire safety in particular is not in these sources. The red buildings are today's SRO hotels of more than twenty rooms standing by 1974, the ones the enforcement reached first, turning red outward from Main and Hastings as a way of drawing it, not a record of the order; the smaller ones are white. Room counts are today's, from the 2024 SRO Tenant Survey. Which hotels closed is not recorded here, so none is shown coming down. The rail lines are drawn faint, as context. ${CITY} ${SHORE}`,
        sourceId: 'cov-survey-2007',
      },
      eventId: 'fire-bylaw-enforcement',
    },
    {
      id: 'carnegie-centre',
      kicker: '20 January 1980',
      title: 'The Carnegie reopens',
      text: [
        'The Carnegie has stood empty since 1968. It is saved from demolition in 1972 by heritage status, finds no buyer in 1974, and the mayor tries to give it away. The residents\' association proposes it become a community centre with a library, and council agrees in 1978.',
        'On 20 January 1980 it opens again, as the Carnegie Community Centre: "the living room of the Downtown Eastside".',
      ],
      view: { lon: -123.1001, lat: 49.2810, dist: 700, theta: SOUTH, phi: 0.8 },
      sites: ['carnegie-centre'],
      routes: [],
      land: 'today',
      bridges: true,
      edges: { width: 0.45, colour: '#9a9a9a' },
      models: [['viaducts', 'viaducts-1972']],
      faint: backdrop(1980),
      growth: { from: 1980, to: 1980, buildings: city(1980, DARK) },
      context: {
        lines: [],
        names: [],
        streets,
        streetFill,
        streetStyle,
        note: `The dark building is the Carnegie, as it stands today; white since it stopped being the main library in 1957, it is dark again here. Today's SRO hotels standing by 1980 are red. The building's years empty and the fight over it are from the City's own history of the centre (2020): the museum closed on 6 November 1968; heritage status saved the building from demolition in 1972; a 1974 attempt to sell or lease it drew no serious bids; Mayor Art Phillips tried to give it away and council stopped him; the residents' association, led by Libby Davies, Jean Swanson and Bruce Eriksen, proposed a community centre with a library, approved in 1978 with $1.2 million of funding. "The living room of the Downtown Eastside" is the City's own description of the centre in that history; its first use is not traced here. ${CITY} ${SHORE}`,
        sourceId: 'cov-carnegie-booklet-2020',
      },
      eventId: 'carnegie-centre',
    },
    {
      id: 'skytrain',
      kicker: '11 December 1985',
      title: 'The SkyTrain',
      text: [
        'Built for the fair, the SkyTrain opens on 11 December 1985, from Waterfront, at the edge of Gastown, to New Westminster. Its Main Street station stands under a kilometre south of the hotels.',
        'A new Cambie Bridge opens three days before it.',
      ],
      view: { lon: -123.1060, lat: 49.2790, dist: 2800, theta: SOUTH, phi: 0.75 },
      sites: ['waterfront-station', 'main-station'],
      routes: ['cpr-main-5', ...skytrainIds],
            land: 'today',
      bridges: true,
      edges,
      models: [['expo-grounds', 'science-world-1986'], ['expo-grounds', 'bc-place-1986'], ['viaducts', 'viaducts-1972']],
      lay: [{ site: 'guideway', model: 'skytrain-1985', fill: DARK, ms: 7000 }],
      arrivals: trains(8200),   // once the deck is laid (it starts as the camera settles and takes 7 s)
      faint: backdrop(1985),
      growth: { from: 1985, to: 1985, buildings: city(1985) },
      context: {
        lines: rail,
        names: [],
        streets,
        streetFill,
        streetStyle,
        note: `The SkyTrain is drawn as OpenHistoricalMap maps it and dates it, 11 December 1985; the guideway, dark, is laid out from the west. ${GUIDEWAY} Free rides ran for eight days from that day, and paid service began on 3 January 1986; the first line was about 22 km long, with 15 stations (TransLink, 2015). Main Street station is about 0.9 km south of Main and Hastings, measured on the map. The Cambie Bridge's official opening, on 8 December 1985, is from the City council's invitation in the City Archives. ${BRIDGES86} The Expo Centre's geodesic dome, at the east end of False Creek, opened as the fair's preview centre on 2 May 1985 (The Canadian Encyclopedia, Expo 86); it became Science World in 1989. Its model is described under the fair. Today's SRO hotels standing by 1985 are red. ${CITY} ${SHORE}`,
        sourceId: 'translink-skytrain-30-2015',
      },
      eventId: 'skytrain-opens',
    },
    {
      id: 'expo',
      kicker: '2 May to 13 October 1986',
      title: 'A world\'s fair',
      text: [
        'Expo 86 opens on 2 May on 67 hectares along False Creek, with the Canada Pavilion on the inlet. The SkyTrain, opened on 11 December 1985 from Waterfront to New Westminster, carries visitors to it.',
        'Its east end, at Main Street, is about a kilometre from the hotels. By the time it closes on 13 October it has drawn more than 20 million visits, and run a deficit of $311 million.',
      ],
      view: { lon: -123.1120, lat: 49.2782, dist: 4000, theta: SOUTH, phi: 0.74 },
      sites: ['expo-grounds', 'canada-pavilion', 'main-station'],
      routes: ['cpr-main-5', ...skytrainIds.map((id) => id), ...moverIds],
      railLaid: true,
      land: 'today',
      bridges: true,
      edges,
      models: [['expo-grounds', 'science-world-1986'], ['expo-grounds', 'bc-place-1986'], ['canada-pavilion', 'canada-place-1986'], ['viaducts', 'viaducts-1972'], ['guideway', 'skytrain-1985']],
      arrivals: trains(1500),
      faint: backdrop(1986),
      growth: { from: 1986, to: 1986, buildings: [...city(1986), ...pavilions] },
      context: {
        lines: rail,
        names: [],
        streets,
        streetFill,
        streetStyle,
        note: `${OHM} The fair's three landmarks are modelled from their parts in the City's 2009 footprints: the Expo Centre (Science World) with its geodesic sphere, BC Place with the air-supported dome it had until 2010, and Canada Place with its sails; the Expo Centre opened as the fair's preview centre on 2 May 1985. The SkyTrain's opening on 11 December 1985, with paid service from 3 January 1986, on a first line of about 22 km and 15 stations, is from TransLink's account of 2015, which calls it a legacy project of the fair; Main Street station is about 0.9 km south of Main and Hastings, measured on the map. The visits (20,111,578), the deficit and the grounds (70 ha in all: 67 on False Creek and 3 for the Canada Pavilion) are from The Canadian Encyclopedia, which gives no figure for the attendance expected and does not say who met the deficit. The fair's east end is about a kilometre from Main and Hastings, measured on the map. ${GUIDEWAY} ${BRIDGES86} Today's SRO hotels standing by 1986 are red. ${CITY} ${SHORE}`,
        sourceId: 'tce-expo-86',
      },
      eventId: 'skytrain-opens',
    },
    {
      id: 'evictions',
      sideStories: hotelStories.evictions,
      kicker: 'February and March 1986',
      title: 'Evicted for the fair',
      text: [
        'Long-term tenants are evicted so their rooms can be let to visitors: an estimated 700 to 1,000 residents, mostly in February and March, before the fair opens.',
        'Almost all the hotels go back to housing within a year. The City later judges the harm to the people put out may have been severe.',
      ],
      view: { lon: -123.1010, lat: 49.2795, dist: 2300, theta: SOUTH, phi: 0.77 },
      // no one hotel is picked out for now: the Patricia's mark and the three darker hotels are left off
      sites: [],
      routes: ['cpr-main-5', ...skytrainIds],
      railLaid: true,
      land: 'today',
      bridges: true,
      edges,
      models: [['expo-grounds', 'science-world-1986'], ['expo-grounds', 'bc-place-1986'], ['viaducts', 'viaducts-1972'], ['guideway', 'skytrain-1985']],
      arrivals: trains(1500),
      faint: backdrop(1986),
      growth: { from: 1986, to: 1986, buildings: [...city(1986), ...pavilions] },
      // the residents leave the hotels, walking out away from the fair: one figure for about five people
      scatter: { from: hotelsBy(1986).map((h) => ({ lon: h.lon, lat: h.lat, weight: ((h as { rooms?: number }).rooms ?? 20) * (EVICTING.test(h.name) ? 4 : 1) })), count: 170, away: fairCentre, reach: [500, 1300], ms: 9000, delay: 1800 },
      stat: { value: '700–1,000', label: 'residents evicted, mostly in February and March 1986', after: 2500 },
      context: {
        lines: rail,
        names: [],
        streets,
        streetFill,
        streetStyle,
        note: `The 700 to 1,000 residents displaced, mainly in February and March 1986, are Kris Olds's estimate (1989), as the City's 2007 report gives it (PDF p. 59); the report adds that almost all the hotels had switched back from tourist use by the following year, that how many rooms were converted could not be established, and that the impact of displacement on residents may have been severe. Olds's 1989 and 1998 articles have no open copy and are unread here. Each dark figure walking out, drawn far larger than life, stands for about five of the 700 to 1,000. All of today's SRO hotels standing by 1986 are red; the figures leave more often from the three the reports of the time name as putting tenants out: the Patricia, where the Pacific Tribune of 5 March 1986 counts 60 residents forced out on a week's notice and the Globe and Mail about 50, and the Metropole and the Dominion, named in the Tribune. The Regal Place on West Hastings, where about 50 had until 19 March, is not in today's list and is not drawn. The residents' association counted about 30 hotels renovating and a tenants' group listed more than 40 buildings; those are not named in what has been read, so the figures leave every hotel in proportion to its rooms, four times as often from the three named. Where the tenants went is not recorded here. Olaf Solheim's death is as Canada's History tells it; accounts differ on how much notice he had. The estimates differ too: up to 1,000 by the residents' association's survey, about 600 by May by Jim Green's count, 500 to 600 in one later account; the City's report says the number of rooms converted could not be established. Some losses were foreseen: in early 1984 the City set up an Expo Housing program, which provided at least eight non-market projects with over 700 units in the Downtown Eastside and downtown, five on land the City bought for them (2007 report, PDF p. 59). ${OHM} ${BRIDGES86} Today's SRO hotels standing by 1986 are red. ${CITY} ${SHORE}`,
        sourceId: 'cov-survey-2007',
      },
      eventId: 'expo-evictions',
    },
  ],
}

// Photographs for each card, kept in chapterFivePhotos.ts.
for (const stop of chapterFive.stops) stop.photos ??= chapterFivePhotos[stop.id]
