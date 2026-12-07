/**
 * Chapter 2 told on the map: the hotel boom, 1890 to 1914.
 *
 * The hotels are today's SRO buildings, raised from their real footprints and heights in the order
 * the City's property records say they were built (src/lib/data/sroByYear.json, made by
 * scripts/build-sro-years.py). They are the survivors: hotels of the same years that have since been
 * demolished are not drawn.
 */
import { type GrowthBuilding, type MapChapter, townBlocks } from './stops'
import { hotelStories } from './hotelStories'
import { woodenHotel } from './woodenHotel'
import { cprLine1912 } from './cpr1912'
import streets1887 from './streets1887.json'
import parcelsHastings from './parcelsHastings.json'
import sroByYear from './sroByYear.json'
import landmarks from './landmarks.json'
import { models as buildingModels } from './models'
import { district, districtTo, footprintAt, inRing } from './district1912'
import sroGround from './sroGround.json'
import { chapterTwoPhotos } from './chapterTwoPhotos'
import { pickOf } from './hotelPicks'
import { datedFootprints } from './chapterFive'
import flats1917 from './flats1917.json'

const SOUTH = Math.PI / 2
// today's SRO hotels, each with the year its ground existed, so one on fill is not raised before the fill
const hotels = (sroByYear.buildings as unknown as GrowthBuilding[]).map((h, i) => {
  const ground = (sroGround.ground as number[])[i]
  return { ...h, ground, built: h.built == null ? null : Math.max(h.built, ground) }
})
const streets = streets1887.edges

// red is kept for the SRO hotels; public and commercial landmarks are picked out in dark grey
const RED = '#a65a4a'
const DARK = '#3b3b3b'
const landmark = (id: string, name: string, fill?: string, built = 1903): GrowthBuilding[] => {
  const m = buildingModels.find((x) => x.id === id)
  if (!m || !m.anchor) return []
  return [{ name, built, fill, lon: m.anchor[0], lat: m.anchor[1], parts: m.parts.filter((p) => p.kind === 'prism') as GrowthBuilding['parts'], extra: m.parts.filter((p) => p.kind !== 'prism') }]
}
/** Whether an atlas building stands where one of today's hotels does: the hotel is drawn instead. */
const underHotel = (b: { lon: number; lat: number }) => hotels.some((h) => h.parts.some((p) => inRing(b.lon, b.lat, p.ring)))

/**
 * Whether an atlas building stands where the Carnegie Library or Woodward's is drawn: the anchor is drawn
 * instead, so no plain block comes up under it first and shows through its walls.
 */
const anchorRings = (['carnegie', 'woodwards'] as const).flatMap((k) => landmarks[k].parts.map((p) => p.ring as number[][]))
const underAnchor = (b: { lon: number; lat: number; ring: [number, number][] }) =>
  anchorRings.some((r) => inRing(b.lon, b.lat, r) || b.ring.some(([lon, lat]) => inRing(lon, lat, r)) || r.some(([lon, lat]) => inRing(lon, lat, b.ring)))

// The Hastings card: the district to 1903, with today's SRO hotels that stood by then in red, and
// Woodward's and the Carnegie Library last, in dark grey.
const hastingsRise: GrowthBuilding[] = [
  ...districtTo(1903, (b) => underHotel(b) || underAnchor(b)),
  ...hotels.filter((h) => h.built != null && h.built <= 1903).map((h) => ({ ...h, fill: RED })),
  // each anchor comes up dark in its own year: the library is going up in 1902 (the card's photograph), the store in 1903
  ...landmark('carnegie-1903', 'Carnegie Library', DARK, 1902),
  ...landmark('woodwards-1903', "Woodward's", DARK),
]
// The hotels card: the district on to 1914, with today's SRO hotels picked out in red as they go up.
const hotelsRise: GrowthBuilding[] = [
  ...districtTo(1914, (b) => underHotel(b) || underAnchor(b)),
  ...landmark('carnegie-1903', 'Carnegie Library'),
  ...landmark('woodwards-1903', "Woodward's"),
  ...hotels.map((h) => ({ ...h, fill: RED })),
]

// The Canadian Pacific's station and piers at the foot of Granville, as the 1912 atlas draws them: the
// station (brick) at the head of Granville Street, and the freight sheds on the piers and along the
// waterfront. Picked out by their place in goad1912.json, checked against the atlas sheet by eye.
const CPR_STATION: [number, number] = [-123.11264, 49.28613]
const CPR_PIER: [number, number] = [-123.1151, 49.2890]
// the station, and the freight sheds on the pier and along the waterfront, found by their places on the sheet
const terminalPlaces: ['brick' | 'frame', number, number][] = [['brick', -123.11264, 49.28613], ['frame', -123.11537, 49.28911], ['frame', -123.11481, 49.28898], ['frame', -123.11515, 49.28792], ['frame', -123.11284, 49.2872], ['frame', -123.11058, 49.28655], ['frame', -123.10905, 49.28613]]
const terminalIds = new Set(terminalPlaces.map(([kind, lon, lat]) => `${kind}-${footprintAt(kind, lon, lat)}`))
const isTerminal = (b: { kind: string; i: number }) => terminalIds.has(`${b.kind}-${b.i}`)
const bcerIndex = footprintAt('brick', landmarks.bcer.lon, landmarks.bcer.lat)
// The deck of the Canadian Pacific's pier, under the two sheds that stand out over the water, with its approach
// from the shore at the west end. The atlas's colour reading gives the sheds but not the deck they stood on:
// this outline is drawn round the two sheds and carried to the shore, and is assumed.
const PIER_DECK: [number, number][] = [[-123.1165, 49.28893], [-123.11448, 49.28948], [-123.11385, 49.28918], [-123.1158, 49.2885], [-123.1157, 49.288], [-123.1163, 49.288]]
const pierDeck: GrowthBuilding = { name: 'Canadian Pacific pier', built: 1912, lon: -123.1152, lat: 49.289, piles: true, minBase: 1.6, parts: [{ kind: 'prism', x: 0, y: 0, ring: PIER_DECK, h: 0.4 }] }
const terminals: GrowthBuilding[] = district
  .filter(isTerminal)
  .map((b) => ({ name: 'Canadian Pacific', built: 1912, fill: '#3b3b3b', lon: b.lon, lat: b.lat, piles: true, minBase: 2, parts: [{ kind: 'prism', x: 0, y: 0, ring: b.ring, h: b.kind === 'brick' ? 11 : 7 }] }))
// The bust: everything standing by 1913, and the six hotels that still go up after it, in red.
const bustRise: GrowthBuilding[] = [
  ...districtTo(1912, (b) => underHotel(b) || (b.kind === 'brick' && b.i === bcerIndex)),
  ...landmark('carnegie-1903', 'Carnegie Library'),
  ...landmark('woodwards-1903', "Woodward's"),
  ...landmark('bcer-1912', 'BC Electric terminal'),
  ...hotels.map((h) => ({ ...h, fill: RED })),
]
const travellersRise: GrowthBuilding[] = [
  ...districtTo(1912, (b) => underHotel(b) || isTerminal(b)),
  ...landmark('carnegie-1903', 'Carnegie Library'),
  ...landmark('woodwards-1903', "Woodward's"),
  pierDeck,
  ...terminals,
  ...hotels.map((h) => ({ ...h, fill: RED })),
]

// The Canadian Pacific's main line along the waterfront, as Goad's 1912 atlas draws it.
const cprLine = cprLine1912

const SHORE_1912 = `The shoreline is the one Goad's 1912 atlas draws, read from its wash of blue along the water: the 1880s shore with the Canadian Pacific's yard filled out west of Carrall, and wharves and piers built out on piles. Where the atlas draws a building on what had been water, the ground under it is counted as filled: the strip under the railway along the waterfront, and the edge of False Creek around Carrall and Columbia. That edge is drawn round the buildings, so it is approximate.`

// What stands within a few blocks of the Europe in a given year: today's footprints dated by the property
// records, less the hotel's own. Survivors only: what has been demolished since is not in the data.
const europeAround = (() => {
  const e = pickOf('EUROPE HOTEL')
  const kx = 111_320 * Math.cos((e.lat * Math.PI) / 180)
  const near = datedFootprints
    .map((b) => ({ ...b, lon: b.ring.reduce((a, q) => a + q[0], 0) / b.ring.length, lat: b.ring.reduce((a, q) => a + q[1], 0) / b.ring.length }))
    .filter((b) => Math.hypot((b.lon - e.lon) * kx, (b.lat - e.lat) * 111_200) < 420 && !e.parts.some((p) => inRing(b.lon, b.lat, p.ring)))
  return (year: number): GrowthBuilding[] =>
    near.filter((b) => b.built <= year).map((b) => ({ name: '', built: b.built, lon: b.lon, lat: b.lat, parts: [{ kind: 'prism' as const, x: 0, y: 0, ring: b.ring, h: b.h }] }))
})()

// The Europe year by year, as the written record has it. Until 1908 a wooden hotel stands on the lot beside
// the flatiron's: the building Calori bought after the fire, drawn as a type. In 1908 the flatiron is a bare
// concrete frame; from 1909 it stands whole. The fire's ground is shown burned in 1886.
const europeStage = (() => {
  const e = pickOf('EUROPE HOTEL')
  const tall = Math.max(...e.parts.map((p) => p.h))
  const lot = e.parts.find((p) => p.h !== tall) ?? e.parts[0]
  const at = { lon: lot.ring.reduce((a, q) => a + q[0], 0) / lot.ring.length, lat: Math.min(...lot.ring.map((q) => q[1])) + 0.00009 }
  const wooden = { ...at, bearing: 0, minBase: 0, fill: '#ffffff', parts: [woodenHotel()] }
  return (year: number) =>
    year < 1908 ? { built: 'plot' as const, lower: false, extras: [wooden], burn: year === 1886 ? townBlocks : undefined, from: 150, subject: { ...at, size: 16, tall: 9 } }
    : year === 1908 ? { built: { frame: 6 }, lower: true }
    : { built: 'whole' as const, lower: true }
})()

export const chapterTwo: MapChapter = {
  chapterId: 'hotel-boom',
  title: 'The hotel boom',
  bare: true,
  oldShoreline: true,
  sites: [
    { id: 'carnegie', label: 'Carnegie Library, 1903', stem: 18, lon: landmarks.carnegie.lon, lat: landmarks.carnegie.lat, located: true, basis: "Today's building at 401 Main Street, at the south-west corner of Main and Hastings." },
    { id: 'woodwards', label: "Woodward's, 1903", stem: 24, lon: landmarks.woodwards.lon, lat: landmarks.woodwards.lat, located: true, basis: "The store as Goad's 1912 atlas draws it, on the block north of Hastings between Abbott and Cambie: larger than the store of 1903, whose outline is not traced." },
    { id: 'cpr-station', label: 'CPR station', stem: 12, lon: CPR_STATION[0], lat: CPR_STATION[1], located: true, basis: "The brick building at the head of Granville Street on the Canadian Pacific's tracks in Goad's 1912 atlas: the station of 1898 to 1914." },
    { id: 'cpr-pier', label: 'CPR pier and sheds', stem: 8, lon: CPR_PIER[0], lat: CPR_PIER[1], located: true, basis: "The freight sheds on the pier out from the foot of Granville in Goad's 1912 atlas." },
    { id: 'bcer', label: 'Interurban terminal, 1911', stem: 26, lon: landmarks.bcer.lon, lat: landmarks.bcer.lat, located: true, basis: "Today's building at 425 Carrall Street, at the south-west corner of Carrall and Hastings." },
  ],
  routes: [
    {
      id: 'cpr-main',
      points: cprLine,
      drawIn: false,
      track: true,
      located: true,
      basis: "Read by eye off Goad's 1912 atlas: through the yards west of Carrall, along the shore by Railway Street east of it.",
    },
    {
      id: 'steamer-in',
      // the steamships' way in: from the First Narrows round Brockton Point, kept in open water, and down the
      // harbour to the pier at the foot of Granville
      points: [[-123.1075, 49.3040], [-123.1095, 49.3005], [-123.1122, 49.2968], [-123.1147, 49.2932], [-123.1162, 49.2903]],
      drawIn: true,
      located: false,
      basis: 'The ships\' course is not surveyed: a line drawn through open water from off Brockton Point, where ships come round from the First Narrows, to the head of the pier.',
    },
    {
      id: 'train-in',
      // the trains' way in: along the line from the east to the station
      // it stops on the track beside the station, not at the building
      points: [...cprLine].reverse().filter((p) => p[0] > CPR_STATION[0]),
      drawIn: true,
      located: true,
      basis: "Along the Canadian Pacific's line as Goad's 1912 atlas draws it, to the station.",
    },
    {
      id: 'bcer-track',
      // in along Hastings from the east edge of the map, then turning into the terminal
      points: [[-123.0760, 49.28095], [-123.0850, 49.28110], [-123.0950, 49.28127], [-123.1004, 49.28135], [-123.1022, 49.28143], [-123.1031, 49.28145], [-123.104, 49.28146], [-123.10455, 49.2814], [-123.10478, 49.28124]],
      drawIn: true,
      track: true,
      street: true,
      located: false,
      basis: "Goad's 1912 atlas draws the track along Hastings Street at Carrall and curving into the terminal. The interurban line is drawn here along Hastings to the east edge of the map; where it left Hastings for Westminster Road, on its way to New Westminster, is not traced.",
      caveat: 'The track along Hastings is drawn on the street line; where the interurban turned off Hastings toward New Westminster is not traced.',
    },
    {
      // the last stretch of the interurban line, for the trains coming in to the terminal: not drawn itself,
      // since the card lays the whole track (bcer-track)
      id: 'bcer-in',
      // it ends at the start of the curve, so the train stands at the terminal's door rather than inside it
      points: [[-123.0990, 49.28132], [-123.1004, 49.28135], [-123.1022, 49.28143], [-123.1031, 49.28145], [-123.104, 49.28146], [-123.10455, 49.2814]],
      drawIn: false,
      located: false,
      basis: "The last 420 m of the interurban track as Goad's 1912 atlas draws it, along Hastings to where it curves into the terminal.",
    },
  ],
  stops: [
    {
      id: 'hastings',
      sideStories: hotelStories.hastings,
      kicker: '1890s to 1903',
      title: 'Hastings becomes the centre',
      text: [
        "After the railway arrives, the city grows west and south, but its main street is Hastings. In 1903 two of its anchors open: the Carnegie Library at Main and Woodward's department store at Abbott.",
        "Between them, the first of the hotels are already standing.",
      ],
      view: { lon: -123.1034, lat: 49.2815, dist: 1350, theta: SOUTH, phi: 0.8 },
      // the two anchors named on dotted stems above their roofs, once they are up
      sites: ['carnegie', 'woodwards'],
      marksAfterGrowth: true,
      routes: ['cpr-main'],
      // the shore with the railway's yard west of Carrall filled in, as it was by 1898: the trestle of 1887
      // (the card before) is gone under it, so the line and its sheds stand on ground throughout
      land: '1900',
      // lighter edges than the map's ink, so the context buildings sit back and the anchors and hotels read
      edges: { width: 0.55, colour: '#7a7a7a' },
      shoreLabel: { text: 'SHORELINE 1903', near: [-123.1075, 49.2861] },
      // Hastings Street is named first; then the district rises, year by year, to 1903, when the two
      // anchors come up in dark grey and are named
      models: [],
      lettering: [
        { text: 'HASTINGS STREET', at: [-123.1040, 49.28142], along: [[-123.1040, 49.28142], [-123.0999, 49.28131]], px: 11, colour: '#2b2b2b', tracking: 0.35 },
        // Main Street, then Westminster Avenue, read northward up the street toward Hastings; nearer the
        // camera than the blocks north of Hastings, where a north-south name is too foreshortened to read
        { text: 'MAIN STREET', at: [-123.0997, 49.2797], along: [[-123.0997, 49.2797], [-123.0997, 49.2812]], px: 12, colour: '#2b2b2b', tracking: 0.35 },
      ],
      growth: { from: 1886, to: 1903, ms: 13000, delay: 1600, buildings: hastingsRise },
      context: {
        lines: [],
        names: [],
        streets,
        parcels: parcelsHastings.rings,
        note: `The red buildings are today's SRO hotels that the City's property records date to 1903 or before, each rising in its recorded year; the next card follows the rest. The shoreline is that of about 1900: the 1880s shore with the railway's roadbed along it and the Canadian Pacific's yard west of Carrall filled in, which Major Matthews records as filled ground by 1898, with the inlet seeping through it. The card before shows the line crossing that bay on a trestle in 1887; when between 1887 and 1898 the bay was filled is not dated, so this card shows the yard as ground from its start, though its count of buildings begins in 1886. No map of the district's buildings from around 1903 is digitized in the City Archives: the nearest are the 1889 Dakin plan and Goad's 1912 atlas. The buildings are Goad's 1912 atlas, the nearest record of the district's buildings, raised to 1903 in the order they were built. Where the lot's building still stands, the year comes from the City's property records, and buildings recorded as built after 1903 are left out. For most, the building has gone and its year is not recorded: those are given a year at random between 1887 and 1912, in no order of place, so the district fills in gradually; that year is a stand-in, not a record of when each went up, and the ones it puts after 1903 are left out. The property records' years are sometimes rounded or estimated. Under them are the lots, today's parcels on the 1880s land, which keep the pattern of the 1870s and 1880s surveys; some have since been joined. The Carnegie Library is drawn as it stands today. Woodward's is drawn on today's footprints at the corner, standing in for the 1903 store, which was enlarged many times since. The faint lines are the streets as surveyed by 1887.`,
        sourceId: 'cov-property-tax',
      },
      eventId: 'woodwards-opens',
    },
    {
      id: 'hotels',
      sideStories: hotelStories.hotels,
      kicker: '1900 to 1914',
      title: 'The hotels go up',
      text: [
        "The hotels go up block by block along Hastings, Cordova, Powell, Carrall and Main: single rooms over the shops and bars, with shared washrooms down the hall.",
        "Of the 128 SRO hotels whose year of building is recorded, 110 go up between 1901 and 1914. They make up almost 5,000 of the rooms today.",
        "They are built for passengers coming off the Canadian Pacific's trains and the steamships from Asia. Soon it is loggers, miners and seamen, back between jobs, who make them their homes.",
      ],
      view: { lon: -123.0985, lat: 49.2808, dist: 2600, theta: SOUTH, phi: 0.75 },
      sites: [],
      routes: ['cpr-main'],
      // lighter edges than the map's ink, so the red hotels read among so many buildings
      edges: { width: 0.55, colour: '#7a7a7a' },
      // the shore of about 1900, and the waterfront filled and built out by 1912
      land: '1900',
      models: [],
      growth: { from: 1900, to: 1914, ms: 12000, buildings: hotelsRise, landAt: [[1903, '1912']], tally: { fill: RED, label: 'SRO hotels' } },
      context: {
        lines: [],
        names: [],
        streets,
        note: `The red buildings are today's SRO hotels. Each rises in the year the City's property records give for it, which is usually, but not always, the year it was built; a few are the year of a later rebuilding. Only hotels that still stand and are SROs today are picked out: hotels of the same years that have since been demolished are among the white buildings or missing, so the boom was larger than this. Rooms are today's counts from the 2024 SRO Tenant Survey. The white buildings are Goad's 1912 atlas, each rising in the year the City's property records give for its lot where the building still stands. Most have gone and their year is not recorded: those are given a year at random between 1887 and 1912, so the district fills in gradually; that order is a stand-in, not a record. The shoreline is that of about 1900 (the 1887 shore, with the Canadian Pacific's yard west of Carrall filled by 1898) until the count reaches 1903, when it moves out to the one Goad's atlas draws in 1912. When between 1900 and 1912 that ground was filled is not dated here: the shore is moved early in the count as a drawing choice, so the ground is there before anything is built on it, and a building that stands on the new ground is held until the shore has finished moving. ${SHORE_1912} The faint lines are the streets as surveyed by 1887. Who the hotels were built for, and who came to live in them, is Monte Paulsen's account in The Tyee (2007).`,
        sourceId: 'cov-property-tax',
      },
      eventId: 'hotel-construction',
    },
    {
      id: 'travellers',
      kicker: '1900s',
      title: 'Built for travellers',
      text: [
        'Vancouver is the end of the line. Passengers come off the Canadian Pacific\'s trains and the steamships from Asia, and hundreds of hotels and rooming houses go up within walking distance of the piers.',
        'Soon it is loggers, miners and seamen, back between jobs, who make them home.',
      ],
      // one of those hotels, followed through its own history
      sideStory: {
        label: 'Follow one hotel: the Europe',
        pick: pickOf('EUROPE HOTEL'),
        span: [1886, 2024],
        stage: europeStage,
        around: europeAround,
        steps: [
          {
            year: 1886,
            kicker: '1886',
            title: 'The one that did not burn',
            scene: { name: 'European Hotel' },
            text: ['Angelo Calori buys the one wooden building left standing by the fire of June 1886 and makes it the European Hotel. By about 1891 it is the Hotel Europe.'],
            sourceId: 'dcb-calori',
          },
          {
            year: 1908,
            kicker: '1908 to 1909',
            title: 'A flatiron in concrete',
            scene: { name: 'Hotel Europe' },
            text: [
              'In the boom Calori has the architects Parr and Fee add a new hotel on the narrow triangle of lots beside the old one, where Powell and Alexander streets meet. Six storeys, faced in brick, it is built by Hemphill Brothers on a reinforced-concrete frame by the Ferro-Concrete Construction Company of Cincinnati.',
              'The frame is the first of its kind in Vancouver. It is said to have made this the earliest fireproof hotel in western Canada.',
            ],
            sourceId: 'vhf-europe',
          },
          {
            year: 1909,
            kicker: '1909',
            title: 'A lobby in tile, marble and brass',
            text: ['The heritage register lists what makes the building what it is: its flatiron shape, its brick face, and a lobby finished in faience, tile, marble and brass.'],
            sourceId: 'crhp-europe',
          },
          {
            year: 1983,
            kicker: '1983',
            title: 'From hotel to housing',
            text: ['The hotel and its annex are restored and converted to affordable housing by Adolph Ingre and Associates.'],
            sourceId: 'vhf-europe',
          },
          {
            year: 2003,
            kicker: '2003 to 2024',
            title: 'Designated, and still lived in',
            text: [
              'The City designates the building as heritage on 14 January 2003.',
              "The 2024 SRO Tenant Survey lists it with 84 rooms, owned by government and run by a non-profit as non-market housing: one of the boom's hotels still housing people more than a century on.",
            ],
            sourceId: 'crhp-europe',
          },
        ],
        note: "Choose a numbered place to move through the building's life. What is drawn interprets the written record. Until 1908 a wooden hotel stands beside the flatiron's plot: it is a frame hotel of the 1880s drawn as a type (gable to the street behind a false front, a porch, clapboards), since no picture of Calori's building is in the project, and it is placed on the lot next door because the sources put the new hotel beside the old. In 1886 the ground of the old townsite is shown burned, as on the fire's own card. In 1908 the flatiron is a bare frame of six floors, for the reinforced concrete the sources describe; its columns are spaced by rule. From 1909 it stands whole, its point rounded as in the photograph. The lower block beside it is drawn from 1908 only because the wooden hotel is drawn until then: neither the year the wooden hotel went nor the block's own date is known. Around it are today's buildings that the property records say were standing by the year chosen: the ones since demolished are missing, so the early years look emptier than they were. The photograph beside the map is of 2019. Each step is from the page named under it; the 2024 figures are the survey's list. Nothing here covers the years between 1909 and 1983: who stayed, who owned it after Calori, and how it came to need restoring are not on the pages read. The Dictionary of Canadian Biography calls the 1908 addition four storeys; the register and the building say six.",
      },
      // framed from the station and pier in the west to the hotels east of Main
      view: { lon: -123.1085, lat: 49.2858, dist: 3000, theta: SOUTH, phi: 0.8 },
      // the station and the pier named on stems; the terminals dark, the hotels red
      sites: ['cpr-station', 'cpr-pier'],
      // the ways in, drawn as the card arrives: the trains along the line, the ships up the inlet
      // (the train's own way in is not drawn: a dotted line along the track was hard to read)
      routes: ['cpr-main', 'steamer-in'],
      // and, once the ways are drawn, a train comes in along the line and a ship up the inlet
      arrivals: [
        { model: 'passenger-train-1910', route: 'train-in', ms: 9000, scale: 2.6 },
        { model: 'steamship-1910', route: 'steamer-in', ms: 11000, scale: 1.6 },
      ],
      land: '1912',
      edges: { width: 0.55, colour: '#7a7a7a' },
      models: [],
      growth: { from: 1912, to: 1912, buildings: travellersRise },
      context: {
        lines: [],
        names: [],
        streets,
        streetStyle: { width: 0.8, colour: '#8c8c8c', opacity: 0.8 },
        note: `The dark buildings are the Canadian Pacific's station at the head of Granville Street and the freight sheds on its pier and along the waterfront, as Goad's 1912 atlas draws them; the two sheds out over the water stand on a pier whose deck is drawn round them and carried to the shore, since the atlas reading gives the sheds but not the deck: its outline is assumed. The steamships tied up at this pier, at the foot of Granville and Burrard streets. The train and the ship are types of about 1910, not particular ones, drawn larger than life. The red buildings are today's SRO hotels. They are one red: an earlier version paled them eastward as a stand-in for price, but no room rates for the working men's hotels of these years have been found, and the heritage record describes the Balmoral, on East Hastings, as a high-class hotel when it opened in 1912, so the east was not simply the cheap end. The hotels stand at their real heights, from LiDAR. The white buildings are the rest of the 1912 atlas at assumed heights, 11 m for brick and 7 m for wood, about three and two storeys; the atlas's storey counts have not been read. ${SHORE_1912} The lines are the streets as surveyed by 1887.`,
        sourceId: 'tyee-paulsen-2007',
      },
      sourceId: 'tyee-paulsen-2007',
    },
    {
      id: 'interurban',
      sideStories: hotelStories.interurban,
      kicker: '1911',
      title: 'The interurban terminal',
      text: [
        "At Carrall and Hastings the BC Electric Railway Company builds its terminal, six storeys, and runs the country's most extensive interurban system from it. Trains run to New Westminster by way of Central Park and Burnaby Lake.",
        "Hastings and Carrall is the crossroads of the city.",
      ],
      // seen from the north-east, across the crossroads, as the postcard sees it: the Carrall front and the Hastings front with its bay
      view: { lon: -123.1044, lat: 49.2814, dist: 380, theta: -0.75, phi: 0.6 },
      // the terminal in dark grey, named on a stem; the rest of the atlas in white, no hotels picked out
      sites: ['bcer'],
      context: {
        lines: [],
        names: [],
        streets,
        streetStyle: { width: 0.8, colour: '#8c8c8c', opacity: 0.8 },
        note: `The terminal is drawn from the postcard of about 1913: a rectangular block on the south-west corner of Hastings and Carrall, with a cornice, a low hipped roof, a clock over the Hastings front and an open bay there for the trains. Goad's 1912 atlas marks the building as the BC Electric Railway Company's offices, but its outline in the colour reading is irregular, so the block's size is read from today's lot and the postcard's bays, not measured. The heritage register gives six storeys; the postcard shows an arcaded ground floor and four rows of windows. The interurban's track is drawn as street railway: two tracks side by side at standard gauge, about 3.6 m apart, with the rails set in the roadway and no ties showing. That the line was double here, and the trolley wire and poles over it, are not checked against a source; the wire and poles are not drawn. The track is drawn along Hastings to the east edge of the map; where the interurban left Hastings for Westminster Road is not traced. The white buildings are the rest of the atlas at assumed heights, 11 m brick and 7 m wood. Where the atlas draws brick buildings sharing walls, the colour reading joins them into one block. ${SHORE_1912} The lines are the streets as surveyed by 1887.`,
        sourceId: 'goad-1912-georectified',
      },
      land: '1912',
      edges: { width: 0.55, colour: '#7a7a7a' },
      // the two streets of the crossroads, lettered along their roadways
      lettering: [
// on the track's own line but standing 5 m north of it at any size, so the rails never run through the letters
        { text: 'HASTINGS STREET', at: [-123.1030, 49.28145], along: [[-123.1030, 49.28145], [-123.1044, 49.28146]], px: 14, offset: 6.5, colour: '#2b2b2b', tracking: 0.35 },
        // down the middle of Carrall, between the street's two edges as surveyed
        { text: 'CARRALL STREET', at: [-123.104314, 49.282225], along: [[-123.104314, 49.282225], [-123.104343, 49.281595]], px: 14, centred: true, colour: '#2b2b2b', tracking: 0.35 },
      ],
      models: [['bcer', 'bcer-1912', DARK], ['carnegie', 'carnegie-1903'], ['woodwards', 'woodwards-1903']],
      growth: { from: 1912, to: 1912, buildings: districtTo(1912, (b) => b.kind === 'brick' && b.i === bcerIndex) },
      routes: ['cpr-main', 'bcer-track'],
      // once the track is laid, an interurban train comes in along Hastings and stops at the terminal
      // in mid grey, so it reads against the white buildings: red is kept for the hotels, dark for the terminal
      arrivals: [{ model: 'interurban-1911', route: 'bcer-in', after: 5800, ms: 9000, scale: 2, fill: '#7d7d7d' }],
      eventId: 'interurban-terminal',
    },
    {
      id: 'bust',
      kicker: '1913 to 1945',
      title: 'The boom ends',
      text: [
        "In 1913 the economy turns down, the real estate bubble bursts and the banks fail. Then the war comes, and building stops.",
        "Only six more of today's SRO hotels go up in the next thirty years. Most of the rooms this story follows were built before 1914; from here on, it is about how they are lost.",
      ],
      view: { lon: -123.0985, lat: 49.2808, dist: 2600, theta: SOUTH, phi: 0.75 },
      // where the card's photograph was taken: the tag is Chapter 3's, which shows the camp on its own card
      sites: ['jungle-1931'],
      routes: ['cpr-main'],
      land: '1912',
      // the six hotels that still go up, in red; the district in lighter lines
      edges: { width: 0.55, colour: '#7a7a7a' },
      models: [],
      growth: {
        from: 1914,
        to: 1945,
        ms: 8000,
        buildings: bustRise,
        tally: { fill: RED, label: 'SRO hotels' },
        landAt: [[1917, '1917']],
        // the yards and roads on the flats, once they are filled
        linesAt: [[1917, [{ lines: flats1917.streets as number[][][], width: 0.8, colour: '#8c8c8c', opacity: 0.8 }, { lines: flats1917.rail as number[][][], width: 1.0, colour: '#2b2b2b', opacity: 0.9 }]]],
      },
      context: {
        lines: [],
        names: [],
        streets,
        streetStyle: { width: 0.8, colour: '#8c8c8c', opacity: 0.8 },
        note: `The count runs on to 1945 to show how little was added. When the boom ended is given as 1912 by some accounts and 1913 by others; both are popular histories not yet checked against a scholarly one. The red buildings are today's SRO hotels, in one red: those already standing, and the six built after 1913, each rising in the year the City's property records give it. The count carries on from the card before, so it rises by those six; the white ones are the rest of the 1912 atlas, at assumed heights of 11 m brick and 7 m wood except the hotels, which stand at their LiDAR heights. ${SHORE_1912} At 1917 the count fills the False Creek flats east of Main, filled from 1915 to 1917 for the Great Northern and Canadian Northern terminals by the City's account; the outline is today's. The railways and roads that then appear on the flats are today's centrelines, kept where they lie on the fill: the railways are the successors of the two terminals' yards, the roads a later stand-in for whatever the yards were laid out with. Later fills along Burrard Inlet are not drawn. The lines elsewhere are the streets as surveyed by 1887.`,
        sourceId: 'onthisspot-real-estate',
      },
      sourceId: 'onthisspot-real-estate',
    },
  ],
}

// Archival photographs for each card, kept in chapterTwoPhotos.ts.
for (const stop of chapterTwo.stops) stop.photos ??= chapterTwoPhotos[stop.id]

// "Built for travellers" is folded into "The hotels go up" (hiddenStops in stops.ts): its hotel to follow,
// the Europe, and its photograph of the station go with it.
{
  const into = chapterTwo.stops.find((s) => s.id === 'hotels')
  const from = chapterTwo.stops.find((s) => s.id === 'travellers')
  if (into && from) {
    into.sideStory = from.sideStory
    into.photos = [...(into.photos ?? []), ...(from.photos ?? []).slice(0, 1)]
  }
}
