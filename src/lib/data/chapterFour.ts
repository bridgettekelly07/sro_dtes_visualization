/**
 * Chapter 4 told on the map: the centre moves west, 1945 to 1972.
 *
 * For these years there is no map of every building in the project, so the city is drawn from the other
 * end: today's building footprints at their LiDAR heights, kept where the City's property records date
 * the lot's building to the card's year or before (src/lib/data/builtBy1972.json, made by
 * scripts/build-survivors.py). They are the survivors: what stood then and still stands. Buildings of
 * those years since demolished are missing, so the city is drawn emptier than it was. In the blocks that
 * the 1960s cleared, the houses that went are stood in for by Goad's 1912 atlas, until they go.
 */
import { type GrowthBuilding, type MapChapter } from './stops'
import { hotelStories } from './hotelStories'
import { districtTo, inRing } from './district1912'
import { models as buildingModels } from './models'
import streets1887 from './streets1887.json'
import sroByYear from './sroByYear.json'
import sroGround from './sroGround.json'
import builtBy1972 from './builtBy1972.json'
import districts from './districts1907.json'
import landmarks from './landmarks.json'
import flats1917 from './flats1917.json'
import { cprLine1912 } from './cpr1912'
import { chapterFourPhotos } from './chapterFourPhotos'

const SOUTH = Math.PI / 2
const RED = '#a65a4a'
const DARK = '#3b3b3b'
const streets = [...streets1887.edges, ...(flats1917.streets as number[][][])]
const ring = (k: string) => (districts as unknown as Record<string, [number, number][]>)[k]
const corner = districts.corners as unknown as Record<string, [number, number]>
const chinatown = ring('chinatownPender')   // from Pender south: the Hastings hotel block fronts Hastings
const hogansAlley = ring('hogansAlley')
const hogansWest = ring('hogansWest')
const macleanHousing = ring('macleanHousing')
const macleanPark = ring('macleanPark')
const raymur = ring('raymur')
const cleared = [macleanHousing, macleanPark, raymur]
const inAny = (rings: [number, number][][], b: { lon: number; lat: number }) => rings.some((r) => inRing(b.lon, b.lat, r))
const middle = (r: [number, number][]): [number, number] => [r.slice(0, -1).reduce((a, p) => a + p[0], 0) / (r.length - 1), r.slice(0, -1).reduce((a, p) => a + p[1], 0) / (r.length - 1)]

const hotels = (sroByYear.buildings as unknown as GrowthBuilding[]).map((h, i) => {
  const ground = (sroGround.ground as number[])[i]
  return { ...h, ground, built: h.built == null ? null : Math.max(h.built, ground) }
})
const underHotel = (b: { lon: number; lat: number }) => hotels.some((h) => h.parts.some((p) => inRing(b.lon, b.lat, p.ring)))
const landmarkRings = [landmarks.carnegie, landmarks.woodwards, landmarks.bcer].flatMap((l) => l.parts.map((p) => p.ring as [number, number][]))
// a survivor is one of the landmarks' own footprints when its ring is the same ring, or its middle falls inside one
const sameRing = (a: [number, number][], b: [number, number][]) => a.length === b.length && a[0][0] === b[0][0] && a[0][1] === b[0][1]
const underLandmark = (b: { lon: number; lat: number; parts: { ring: [number, number][] }[] }) => landmarkRings.some((r) => inRing(b.lon, b.lat, r) || b.parts.some((p) => sameRing(p.ring, r)))

/** The survivors standing by `year`: today's footprints on lots dated to that year or before. */
const survivors = (builtBy1972.buildings as { ring: [number, number][]; h: number; built: number }[]).map((b) => {
  const lon = b.ring.reduce((a, p) => a + p[0], 0) / b.ring.length
  const lat = b.ring.reduce((a, p) => a + p[1], 0) / b.ring.length
  return { name: '', built: b.built, lon, lat, parts: [{ kind: 'prism' as const, x: 0, y: 0, ring: b.ring, h: b.h }] }
})
const standingBy = (year: number, skip?: (b: GrowthBuilding) => boolean): GrowthBuilding[] =>
  survivors.filter((b) => b.built <= year && !underHotel(b) && !underLandmark(b) && !skip?.(b))
/** The houses of the blocks later cleared, stood in for by the 1912 atlas, until the year they went. */
const oldHouses = (rings: [number, number][][]): GrowthBuilding[] => districtTo(1912, (b) => underHotel(b)).filter((b) => inAny(rings, b))
const landmark = (id: string, fill?: string): GrowthBuilding[] => {
  const m = buildingModels.find((x) => x.id === id)
  if (!m || !m.anchor) return []
  return [{ name: m.name, built: 1903, fill, lon: m.anchor[0], lat: m.anchor[1], parts: m.parts.filter((p) => p.kind === 'prism') as GrowthBuilding['parts'], extra: m.parts.filter((p) => p.kind !== 'prism') }]
}
const anchors = (carnegie?: string): GrowthBuilding[] => [...landmark('carnegie-1903', carnegie), ...landmark('woodwards-1903'), ...landmark('bcer-1912')]
const hotelsBy = (year: number) => hotels.filter((h) => (h.built ?? 9999) <= year).map((h) => ({ ...h, fill: RED }))

/**
 * The rest of the city, faintly: where no survivor is shown, the building of Goad's 1912 atlas stands in.
 * Most of the atlas's buildings were still standing in the 1950s and 1960s, so this fills the blocks that
 * today's dated footprints leave empty; buildings put up between 1912 and the card's year that have since
 * been demolished are still missing, and some atlas buildings had already gone. Survivors are indexed on
 * a 100 m grid so the test runs once at load.
 */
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
/** Under a survivor the card shows: one on the lot and built by the card's year. */
const underSurvivorBy = (year: number) => (b: { lon: number; lat: number }) => (survivorCells.get(cellOf(b.lon, b.lat)) ?? []).some((sv) => sv.built <= year && inRing(b.lon, b.lat, sv.ring))
const backdrop = (year: number): GrowthBuilding[] => districtTo(1912, (b) => underHotel(b) || underSurvivorBy(year)(b) || inAny([...cleared, hogansWest], b))

const SURVIVORS = `The buildings drawn in full are today's footprints at their LiDAR heights, kept where the City's property records date the lot's building to the card's year or before: the survivors, what stood then and still stands. The faint buildings behind them are those of Goad's 1912 atlas on the lots where no survivor is shown, standing in for the buildings of the time since demolished: most of the atlas's buildings were still standing in these years, though some had gone, and anything built after 1912 and demolished since is missing. Today's SRO hotels are red.`
const CLEARED = `In the blocks the 1960s cleared, the houses that went are stood in for by the buildings of Goad's 1912 atlas, until the card where they go.`
const SHORE = `The shoreline is the one with the False Creek flats filled, as at 1917; later fills along Burrard Inlet are not drawn. The railways are the Canadian Pacific's waterfront line as the 1912 atlas draws it, and on the flats today's centrelines kept where they lie on the fill, as the successors of the yards laid out there.`
const edges = { width: 0.55, colour: '#7a7a7a' }
const streetStyle = { width: 0.8, colour: '#8c8c8c', opacity: 0.8 }

// Hastings Street's own line from the street data, east edge to Carrall: the streetcar's way in to the terminal
const hastingsLine = (districts as unknown as { hastings: [number, number][] }).hastings
const HASTINGS: [number, number][] = [...hastingsLine.filter((p) => p[0] >= corner.carrallHastings[0] - 0.0002 && p[0] <= -123.076).reverse(), corner.carrallHastings]

export const chapterFour: MapChapter = {
  chapterId: 'centre-moves-west',
  title: 'The centre moves west',
  bare: true,
  oldShoreline: true,
  sites: [
    { id: 'old-centre', label: 'Main and Hastings, the old centre', ring: 140, lon: corner.mainHastings[0], lat: corner.mainHastings[1], located: true, basis: 'The crossroads of the city in 1911: the Carnegie Library, the City Hall and the interurban terminal within a block. Marked at the intersection on today\'s street lines.' },
    { id: 'new-centre', label: 'Granville and Georgia, the new centre', ring: 140, lon: -123.1190, lat: 49.2830, located: true, basis: 'The corner of Granville and Georgia streets, where the department stores, the new library of 1957 and the office towers of the 1960s gathered: marked at the intersection on today\'s street lines.' },
    { id: 'library-1957', label: 'New central library, 1957', stem: 26, lon: landmarks['library-1957'].lon, lat: landmarks['library-1957'].lat, located: true, basis: "Today's building at the north-west corner of Burrard and Robson, 750 Burrard Street, which the property records date to 1956: the central library of 1957 to 1995." },
    { id: 'carnegie-1957', label: 'Carnegie, main library to 1957', stem: 20, lon: landmarks.carnegie.lon, lat: landmarks.carnegie.lat, located: true, basis: "Today's building at Main and Hastings, the main library until the new central library opened on Burrard Street in 1957; the Vancouver Museum, on its top floor since 1905, stayed until 1968." },
    { id: 'bcer-closed', label: 'Interurban terminal, closed 1958', stem: 60, lon: landmarks.bcer.lon, lat: landmarks.bcer.lat, located: true, basis: 'The BC Electric terminal at Hastings and Carrall; interurban passenger service ended in 1958. When service into this terminal stopped is not given by the source.' },
    { id: 'maclean-housing', label: 'MacLean Park housing, 1962', stem: 14, lon: middle(macleanHousing)[0], lat: middle(macleanHousing)[1], located: false, basis: 'The public housing built on the old MacLean Park, by the accounts between Union and Keefer, Gore and Jackson: the block, not the buildings.' },
    { id: 'maclean-park', label: 'New MacLean Park, 1963', stem: 6, lon: middle(macleanPark)[0], lat: middle(macleanPark)[1], located: false, basis: 'The park made in 1963 by clearing a block of houses between Keefer and Georgia, Heatley and Hawks, by one account.' },
    { id: 'raymur', label: 'Raymur Place, 1960s', stem: 14, lon: middle(raymur)[0], lat: middle(raymur)[1], located: false, basis: 'The Raymur Place project (later Stamps Place) on Campbell Avenue between Hastings and Union, by the accounts; its dates differ between them, from 1962 to 1970.' },
    { id: 'hogans-alley', label: "Hogan's Alley", stem: 12, lon: middle(hogansAlley)[0], lat: middle(hogansAlley)[1], located: false, basis: 'The middle of the outline drawn for the neighbourhood: a label, not a place.' },
    { id: 'chinatown', label: 'Chinatown', stem: 16, lon: middle(chinatown)[0], lat: middle(chinatown)[1], located: false, basis: 'The middle of the outline drawn for the neighbourhood: a label, not a place.' },
    { id: 'viaducts', label: 'Georgia and Dunsmuir viaducts, 1972', stem: 14, lon: -123.1035, lat: 49.2774, located: true, basis: "On the viaducts' centrelines from the City's street data, which keep the alignment of 1972." },
  ],
  routes: [
    {
      id: 'cpr-main-4',
      // the Canadian Pacific's waterfront line, as the 1912 atlas draws it: still the line in these years
      points: cprLine1912,
      drawIn: false,
      track: true,
      located: true,
      basis: "The Canadian Pacific's main line along the waterfront, read off Goad's 1912 atlas; it ran there through these years.",
    },
    {
      id: 'hastings-streetcar',
      // the Hastings line, the last streetcar route, from the east edge of the map west to Burrard
      points: HASTINGS,
      drawIn: false,
      track: true,
      located: false,
      basis: 'The Hastings streetcar line, drawn on Hastings Street\'s centreline from the City\'s street data, from the east edge of the map in to the terminal at Carrall. The last streetcar in regular service ran on this line in April 1955; the line ran on west of Carrall too, and its tracks\' exact positions are not traced.',
      caveat: 'The track is drawn down the centreline of Hastings Street from the east to Carrall; its exact position is not traced, and the line continued west.',
    },
    {
      id: 'freeway-1967',
      // the elevated freeway of the 1967 plan: along the waterfront, through Maple Tree Square, down
      // Carrall through Chinatown, then east along Prior
      points: [[-123.1200, 49.2882], [-123.1150, 49.2868], [-123.1100, 49.2850], [-123.1060, 49.2840], [-123.1042, 49.2834], [-123.1044, 49.2805], [-123.1046, 49.2770], [-123.1000, 49.2765], [-123.0950, 49.2762], [-123.0850, 49.2758], [-123.0770, 49.2755]],
      drawIn: true,
      colour: '#1f1f1f',
      // drawn, held, and erased again: proposed and never built
      undrawAfter: 5000,
      located: false,
      basis: 'The 1967 plan as the accounts describe it: an elevated freeway along the Burrard Inlet waterfront, through Maple Tree Square, down Carrall Street through Chinatown, and east along Prior Street to the highway. Drawn on those streets; the engineers\' alignment is not traced.',
      caveat: 'Drawn on the streets the accounts name; the plan\'s own alignment is not traced.',
    },
  ],
  stops: [
    {
      // Draft, 4 December 2026: opens the chapter on the hotels becoming homes, a gradual shift; wording to be refined. No photographs yet.
      id: 'rooms-become-homes',
      kicker: '1940s',
      title: 'The rooms become homes',
      text: [
        "The hotels were built for men passing through: loggers, fishermen, sailors and longshoremen between jobs. Through the 1940s that slowly stops being true. Men too old to go back to work move in for good, and the rooms become homes.",
      ],
      // the hotels along Hastings and around it, from the south
      view: { lon: -123.1025, lat: 49.2818, dist: 1950, theta: SOUTH, phi: 0.8 },
      sites: [],
      routes: [],
      faint: backdrop(1945),
      land: '1917',
      edges: { width: 0.45, colour: '#9a9a9a' },
      models: [],
      // the hotels turn red one by one, outward from Main and Hastings
      highlight: { from: corner.mainHastings, ms: 7000 },
      growth: { from: 1945, to: 1945, buildings: [...standingBy(1945), ...oldHouses([...cleared, hogansWest]), ...anchors(), ...hotelsBy(1945)] },
      context: {
        lines: [],
        minor: [...(flats1917.rail as [number, number][][]), cprLine1912 as [number, number][]],
        names: [],
        streets,
        streetStyle,
        note: `A draft card, added 4 December 2026, and not yet verified in full. Read in sources: that by the 1940s the Hastings hotels housed longshoremen, sailors, seasonal loggers and fishermen, and that men too old to go back to work moved in for good (Pollon); that war veterans, pensioners and others left behind in the postwar economy aged in place in the district, which stopped being a haven for resource workers (Masuda); that a great influx of munitions and shipyard workers came to Vancouver in the war (Roy). The card gives only the men who moved in for good; the wartime workers are left off it, since no source read puts them in these hotels. Left out because no source gives them: that those wartime workers filled this district's hotels and rooming houses (Roy has Powell Street largely empty through the war), and that falling seasonal work in logging, fishing and mining is what kept the men in the rooms. The red buildings are today's SRO hotels standing by 1945; which of them held long-term tenants then is not recorded here. The hotels turn red outward from Main and Hastings as a way of drawing the change, not a record of where it began: no source gives an order. The waterfront rail lines are drawn faint, as context. ${SURVIVORS} ${CLEARED} ${SHORE} The lines are the streets as surveyed by 1887, with today's on the flats.`,
        sourceId: 'masuda-abandoning-sro',
      },
      eventId: 'rooms-become-homes',
    },
    {
      id: 'skid-road',
      sideStories: hotelStories['skid-road'],
      kicker: '1950s',
      title: 'Skid Road',
      text: [
        "After the war the city's centre drifts west to Granville and Georgia. Hastings and Main, the crossroads of 1911, is left behind.",
        "The district becomes known as Skid Road, and its hotels stop being improved.",
      ],
      view: { lon: -123.1080, lat: 49.2818, dist: 4200, theta: SOUTH, phi: 0.75 },
      sites: ['old-centre', 'new-centre'],
      // the old centre ringed first; then, as the new centre's ring opens, the old one closes and its name goes
      marksSequence: [
        { sites: ['old-centre'], after: 0 },
        { sites: ['new-centre'], after: 4000 },
      ],
      routes: [],
      faint: backdrop(1955),
      land: '1917',
      edges: { width: 0.45, colour: '#9a9a9a' },
      models: [],
      growth: { from: 1955, to: 1955, buildings: [...standingBy(1955), ...oldHouses([...cleared, hogansWest]), ...anchors(), ...hotelsBy(1955)] },
      context: {
        lines: [],
        minor: [...(flats1917.rail as [number, number][][]), cprLine1912 as [number, number][]],   // the railways, drawn faint as context
        names: [],
        streets,
        streetStyle,
        note: `The two rings mark the crossroads of 1911 at Main and Hastings and the new centre at Granville and Georgia; both are drawn at the intersections on today's street lines, as markers, not measured extents. The rail lines are drawn faint, as context. ${SURVIVORS} ${CLEARED} ${SHORE} The lines are the streets as surveyed by 1887, with today's on the flats.`,
        sourceId: 'sommers-blomley',
      },
    },
    {
      id: 'rails',
      kicker: '1955 to 1958',
      title: 'The trains and the library go',
      text: [
        "In April 1955 the last streetcar in regular service runs on the Hastings line, and trolley buses take over. In 1958 the interurban service ends, and the terminal at Carrall and Hastings loses its trains.",
        "On 1 November 1957 a new central library opens at Burrard and Robson, and the Carnegie stops being the city's main library. Business and public services are moving west. The hotels remain around Main and Hastings.",
      ],
      view: { lon: -123.1035, lat: 49.2812, dist: 1500, theta: SOUTH, phi: 0.78 },
      sites: ['bcer-closed'],
      routes: ['hastings-streetcar'],
      // no car is drawn: the terminal stands in black, then goes white, closed, and the Hastings rails fade
      arrivals: [{ model: 'streetcar-1955', route: 'hastings-streetcar', ms: 6000, unseen: true, then: [['bcer', 'bcer-1912']], lift: true }],
      faint: backdrop(1955),
      land: '1917',
      edges: { width: 0.45, colour: '#9a9a9a' },
      models: [['bcer', 'bcer-1912', DARK]],
      growth: { from: 1955, to: 1955, buildings: [...standingBy(1955), ...oldHouses([...cleared, hogansWest]), ...landmark('carnegie-1903'), ...landmark('woodwards-1903'), ...hotelsBy(1955)] },
      context: {
        lines: [],
        minor: [...(flats1917.rail as [number, number][][]), cprLine1912 as [number, number][]],   // the railways, drawn faint as context
        names: [],
        streets,
        streetStyle,
        note: `The track is the Hastings streetcar line on the street's centreline from the City's data, drawn from the east edge of the map in to the terminal at Carrall; the line ran on west as well. The last streetcar in regular service ran on it in April 1955, on a date the accounts give as the 21st, 22nd or 24th. The terminal stands black, then goes white: the trains are done with it. The track then fades, standing for the rails being lifted; when the Hastings rails were actually taken up is not given by the source. The waterfront rail lines are drawn faint, as context. The source for the interurban's end in 1958 does not say when service into the Carrall Street terminal stopped. The library's move is dated by the library itself (Vancouver Public Library) and the heritage register (the Carnegie's entry in the Canadian Register of Historic Places), which reads it as part of a gradual shift of business and public services westward; the museum on the Carnegie's top floor stayed until 1968. The new library at Burrard and Robson is off this map. ${SURVIVORS} ${CLEARED} ${SHORE}`,
        sourceId: 'translink-buzzer-2017',
      },
      eventId: 'streetcars-end',
    },
    {
      id: 'library',
      kicker: '1957',
      title: 'The library leaves',
      text: [
        'On 1 November 1957 a new central library opens at Burrard and Robson, and the Carnegie at Main and Hastings stops being the city\'s main library. The museum on its top floor stays until 1968, then moves to Kitsilano Point.',
        'Business and public services are moving west. Around Main and Hastings, the hotels remain.',
      ],
      // from the Carnegie west to Burrard and Robson: the new library rises in black, and when it is up
      // the Carnegie, black till then, goes white
      view: { lon: -123.1092, lat: 49.2815, dist: 4600, theta: SOUTH, phi: 0.78 },
      sites: ['carnegie-1957', 'library-1957'],
      routes: [],
      faint: backdrop(1957),
      land: '1917',
      edges: { width: 0.45, colour: '#9a9a9a' },
      models: [['carnegie', 'carnegie-1903', DARK]],
      rises: [['library-1957', 'library-1957', DARK]],
      risesThen: [['carnegie', 'carnegie-1903']],
      growth: { from: 1957, to: 1957, buildings: [...standingBy(1957, (b) => inRing(b.lon, b.lat, landmarks['library-1957'].parts[0].ring as [number, number][])), ...oldHouses([...cleared, hogansWest]), ...landmark('woodwards-1903'), ...landmark('bcer-1912'), ...hotelsBy(1957)] },
      context: {
        lines: [],
        minor: [...(flats1917.rail as [number, number][][]), cprLine1912 as [number, number][]],   // the railways, drawn faint as context
        names: [],
        streets,
        streetStyle,
        note: `The new library rises on its site at the north-west corner of Burrard and Robson, today's building at 750 Burrard, which the property records date to 1956 and whose LiDAR height takes in the storeys added after the library left in 1995. It stands black; the Carnegie, black while it is still the main library, goes white once the new one is up. The dates are the library's own (Vancouver Public Library) and the heritage register's, which reads the two moves as part of a gradual shift of business and public services westward. The rail lines are drawn faint, as context. ${SURVIVORS} ${SHORE}`,
        sourceId: 'crhp-carnegie',
      },
      eventId: 'library-moves',
    },
    {
      id: 'clearance',
      kicker: '1958 to 1967',
      title: 'Strathcona cleared',
      text: [
        "From 1958 the three levels of government target the East End for urban renewal. Blocks of Strathcona houses are bought, bulldozed and replaced: the MacLean Park housing, Raymur Place, a new MacLean Park.",
        "By 1967 fifteen blocks are gone. In the first phase alone some 860 people are moved out, more than half of them of Chinese heritage.",
      ],
      // framed to take in all three blocks, Raymur Place at the east
      view: { lon: -123.0898, lat: 49.2782, dist: 2150, theta: SOUTH, phi: 0.78 },
      sites: ['maclean-housing', 'maclean-park', 'raymur'],
      routes: [],
      faint: backdrop(1968),
      land: '1917',
      edges: { width: 0.45, colour: '#9a9a9a' },
      models: [],
      // the rest of the city as it stood, the hotels in red; the three blocks are the clearance's
      growth: { from: 1968, to: 1968, buildings: [...standingBy(1968, (b) => inAny(cleared, b)), ...oldHouses([hogansWest]), ...anchors(), ...hotelsBy(1968)] },
      // the old houses of the three blocks stand picked out, go down, and the projects come up in their place
      clear: { old: oldHouses(cleared), then: standingBy(1968).filter((b) => inAny(cleared, b)), fill: DARK, at: 3500, ms: 3000 },
      context: {
        outlines: [macleanHousing, macleanPark, raymur],
        lines: [],
        minor: [...(flats1917.rail as [number, number][][]), cprLine1912 as [number, number][]],   // the railways, drawn faint as context
        names: [],
        streets,
        streetStyle,
        note: `The three outlines are the blocks the accounts name for the clearance: MacLean Park housing between Union and Keefer, Gore and Jackson; the new park between Keefer and Georgia, Heatley and Hawks; Raymur Place on Campbell between Hastings and Union. The accounts give fifteen blocks cleared by 1967 (Vancouver Heritage Foundation) and do not list them, so other cleared blocks are not shown. The 1958 start, the first phase of 30 acres from 1960 and its estimated 860 people displaced, boarders and transients not counted, over half of them Chinese, are from the Strathcona Residents Association's timeline; it puts the second phase, from 1963, on the block bounded by Keefer, Jackson, Georgia and Dunlevy, which differs from the park's outline here. The housing and Raymur outlines match the bounding streets a general account gives; the park's outline is not confirmed. The City Archives holds maps of redevelopment projects 1 and 2 that would settle the blocks; they have not been read. The dates of the Raymur project differ between accounts. The houses that stood in these blocks are the buildings of Goad's 1912 atlas, picked out in black; they go down, and what rises in their place is the public housing as it stands today, dark as well. ${SURVIVORS} ${SHORE}`,
        sourceId: 'vhf-chan-house',
      },
      eventId: 'strathcona-clearance',
    },
    {
      id: 'freeway',
      kicker: '1967',
      title: 'The freeway',
      text: [
        'On 18 October 1967 council approves an elevated eight-lane freeway down Carrall Street through Chinatown. Chinatown\'s merchants and property owners are furious, planners and civic groups join them.',
        'On 10 January 1968 council rescinds the route. The rest of the plan goes on: the viaducts, and the clearing of Strathcona, until its residents organize later that year.',
      ],
      view: { lon: -123.0950, lat: 49.2810, dist: 4000, theta: SOUTH, phi: 0.76 },
      sites: ['chinatown', 'hogans-alley'],
      routes: ['freeway-1967'],
      faint: backdrop(1967),
      land: '1917',
      edges: { width: 0.45, colour: '#9a9a9a' },
      models: [],
      growth: { from: 1967, to: 1967, buildings: [...standingBy(1967), ...oldHouses([hogansWest]), ...anchors(), ...hotelsBy(1967).map((h) => ({ ...h, fill: undefined }))] },
      context: {
        outlines: [chinatown, hogansAlley],
        lines: [],
        minor: [...(flats1917.rail as [number, number][][]), cprLine1912 as [number, number][]],   // the railways, drawn faint as context
        names: [],
        streets,
        streetStyle,
        note: `The black dashed line is the freeway of the 1967 plan as the accounts describe it, drawn on the streets they name: along the waterfront, through Maple Tree Square, down Carrall and east along Prior. It is drawn in and then erased: proposed, and never built. The route is as the Vancouver Heritage Foundation describes it: an elevated freeway along the waterfront, cut south-east across Maple Tree Square and through Chinatown, and east along Prior toward Highway 1. Other accounts put parts of it on Main, Gore, Union or Adanac, and the plan's own drawings are not traced. Council approved the Carrall Street freeway on 18 October 1967 and rescinded it on 10 January 1968 (John Mackie's account, which quotes a Sun story of the time for the eight lanes and gives the protests of Chinatown, Walter Hardwick, twenty civic organizations and the chair of the town planning commission); Strathcona's residents formed SPOTA in November 1968, after the route was dropped (KnowBC); what ended the wider plan is told differently, as Ottawa declining to pay in 1967 or 1972, or the new council elected in 1972. ${SURVIVORS.replace(' Today\'s SRO hotels are red.', '')} The hotels are white on this card. Chinatown's outline runs from Pender south, leaving the Hastings hotel block to Hastings; the accounts give no exact edge. ${SHORE}`,
        sourceId: 'mackie-viaduct-1972',
      },
      eventId: 'freeway-fight',
    },
    {
      id: 'viaducts',
      sideStories: hotelStories.viaducts,
      kicker: '1967 to 1972',
      title: 'The freeway and the viaducts',
      text: [
        "On 18 October 1967 council approves an elevated eight-lane freeway down Carrall Street through Chinatown. Chinatown's merchants and property owners are furious, and planners and some twenty civic groups join them in opposing it. On 10 January 1968 council rescinds the route.",
        "Its first stage goes ahead anyway. Houses on Union, Prior and Main are torn down for the Georgia and Dunsmuir viaducts, much of Hogan's Alley with them; the viaducts open in 1971 and 1972. They are the only part of the plan ever built. The Black neighbourhood under them is gone.",
      ],
      view: { lon: -123.0985, lat: 49.2775, dist: 2400, theta: SOUTH, phi: 0.78 },
      sites: ['viaducts', 'hogans-alley'],
      routes: ['freeway-1967'],
      faint: backdrop(1972),
      land: '1917',
      edges: { width: 0.45, colour: '#9a9a9a' },
      models: [],
      // the viaducts are laid along their length from Beatty eastward, deck and piers, the Georgia first
      lay: [{ site: 'viaducts', model: 'viaducts-1972', fill: DARK, ms: 6000 }],
      growth: { from: 1972, to: 1972, buildings: [...standingBy(1972), ...anchors(), ...hotelsBy(1972)] },
      context: {
        outlines: [hogansAlley],
        lines: [],
        minor: [...(flats1917.rail as [number, number][][]), cprLine1912 as [number, number][]],   // the railways, drawn faint as context
        names: [],
        streets,
        streetStyle,
        note: `The black dashed line, drawn in and erased, is the freeway of the 1967 plan as the Vancouver Heritage Foundation describes it: along the waterfront, through Maple Tree Square, down Carrall and east along Prior; other accounts put parts of it on Main, Gore, Union or Adanac, and the plan's own drawings are not traced. Council approved the Carrall Street freeway on 18 October 1967 and rescinded it on 10 January 1968 (John Mackie's account, which quotes a Sun story of the time for the eight lanes and gives the protests of Chinatown, Walter Hardwick, twenty civic organizations and the chair of the town planning commission); Strathcona's residents formed SPOTA in November 1968 (KnowBC). The viaducts are drawn as decks on the centrelines the City's street data gives for them, which keep the 1972 alignment, kept about 8 m above the ground beneath them; their real grade, meeting the ground at each end, is not traced. They opened in two stages, on 28 June 1971 and 9 January 1972, after construction began in 1970; houses and businesses on Union, Prior and Main were demolished for the approaches, including most of Hogan's Alley (John Mackie's account). When the demolition began is not given. The houses of Hogan's Alley west of Gore, drawn from the 1912 atlas on the earlier cards, are gone here: the extent cleared is drawn from Main to Gore, not traced. The rail lines are drawn faint, as context. ${SURVIVORS} ${SHORE}`,
        sourceId: 'mackie-viaduct-1972',
      },
      eventId: 'viaducts',
    },
  ],
}

// Archival photographs for each card, kept in chapterFourPhotos.ts.
for (const stop of chapterFour.stops) stop.photos ??= chapterFourPhotos[stop.id]
