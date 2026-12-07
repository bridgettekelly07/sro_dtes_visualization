/**
 * Chapter 3 told on the map: neighbours and exclusion, 1907 to 1949.
 *
 * The district's buildings are still Goad's 1912 atlas, raised as in chapter 2 (src/lib/data/district1912.ts):
 * the nearest record of the streets through these decades. The three neighbourhoods are outlined on the
 * street grid by the streets the accounts give for them (scripts/build-districts.py); they are a
 * convenience for the map, not surveyed limits.
 */
import { type GrowthBuilding, type MapChapter } from './stops'
import { hotelStories } from './hotelStories'
import { district, districtTo, footprintAt, inRing } from './district1912'
import sroGround from './sroGround.json'
import landmarkPlaces from './landmarks.json'
import { models as buildingModels } from './models'
import streets1887 from './streets1887.json'
import sroByYear from './sroByYear.json'
import flats1917 from './flats1917.json'
import districts from './districts1907.json'
import { chapterThreePhotos } from './chapterThreePhotos'

const SOUTH = Math.PI / 2
// red is kept for the SRO hotels; a neighbourhood's other buildings are picked out in mid grey
const RED = '#a65a4a'
const MID = '#8c8c8c'
const hotels = (sroByYear.buildings as unknown as GrowthBuilding[]).map((h, i) => {
  const ground = (sroGround.ground as number[])[i]
  return { ...h, ground, built: h.built == null ? null : Math.max(h.built, ground) }
})
const streets = streets1887.edges
const chinatown = districts.chinatown as [number, number][]
const paueruGai = districts.paueruGai as [number, number][]
const hogansAlley = districts.hogansAlley as [number, number][]
const corner = districts.corners as unknown as Record<string, [number, number]>

const underHotel = (b: { lon: number; lat: number }) => hotels.some((h) => h.parts.some((p) => inRing(b.lon, b.lat, p.ring)))
const landmark = (id: string, name: string, fill?: string): GrowthBuilding[] => {
  const m = buildingModels.find((x) => x.id === id)
  if (!m || !m.anchor) return []
  return [{ name, built: 1903, fill, lon: m.anchor[0], lat: m.anchor[1], parts: m.parts.filter((p) => p.kind === 'prism') as GrowthBuilding['parts'], extra: m.parts.filter((p) => p.kind !== 'prism') }]
}
const landmarks = (): GrowthBuilding[] => [...landmark('carnegie-1903', 'Carnegie Library'), ...landmark('woodwards-1903', "Woodward's"), ...landmark('bcer-1912', 'BC Electric terminal')]
const bcerIndex = footprintAt('brick', landmarkPlaces.bcer.lon, landmarkPlaces.bcer.lat)
const bcer = (b: (typeof district)[number]) => b.kind === 'brick' && b.i === bcerIndex
const cityHallIndex = footprintAt('brick', -123.10025, 49.28073)
const cityHall = (b: (typeof district)[number]) => b.kind === 'brick' && b.i === cityHallIndex
const inAny = (b: { lon: number; lat: number }) => inRing(b.lon, b.lat, chinatown) || inRing(b.lon, b.lat, paueruGai) || inRing(b.lon, b.lat, hogansAlley)
const neighbourhoodsRise: GrowthBuilding[] = [
  ...districtTo(1912, (b) => underHotel(b) || bcer(b)).map((b) => (inAny(b) ? { ...b, fill: MID } : b)),
  ...landmarks(),
  ...hotels.map((h) => (inAny(h) ? { ...h, fill: RED } : h)),
]

const SHORE = `The shoreline is that of about 1900 until 1917, then the one with the False Creek flats filled, as in chapter 2.`
const ATLAS = `The buildings are those of Goad's 1912 atlas, the nearest record of the streets through these decades, at assumed heights of 11 m brick and 7 m wood; today's SRO hotels stand at their LiDAR heights.`
const OUTLINES = `The neighbourhoods are outlined by the streets the accounts give for them, each edge running down the middle of its street on today's street lines and following it from one crossing to the next, so no edge cuts across a block. Railway Street stops short of both Main Street and Heatley Avenue today, so Paueru Gai's north edge carries its line on straight to meet them: Chinatown from Carrall to Main between Hastings and Keefer, its extent by the end of the 1900s as Simon Fraser University's Chinese Canadian history site gives it (from Canton Alley, just west of Carrall), with Pender as its spine; Paueru Gai from Main to Heatley between Railway and Cordova, as Canada's Historic Places gives the neighbourhood before 1942, its centre along Powell from Main to Jackson; Hogan's Alley from Main to Jackson between Union and Prior, the lane itself, with the Black community's churches and businesses on the streets around it. Each shaded into the streets around it; the outlines are a convenience for the map, not surveyed limits.`

const middle = (ring: [number, number][]): [number, number] => [ring.slice(0, -1).reduce((a, p) => a + p[0], 0) / (ring.length - 1), ring.slice(0, -1).reduce((a, p) => a + p[1], 0) / (ring.length - 1)]

// The crowd of the card's photograph: a demonstration filling the Powell Street Grounds about 1932. Dots are
// scattered over the park, thickest toward its middle; how many people came is not recorded here.
const groundsCrowd: [number, number][] = (() => {
  let seed = 1932
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  return Array.from({ length: 110 }, (): [number, number] => {
    // two throws averaged, so the crowd is thicker in the middle of the grounds than at its edges
    const u = (rand() + rand()) / 2, v = (rand() + rand()) / 2
    return [-123.0951 + u * 0.0015, 49.28238 + v * 0.00062]
  })
})()

export const chapterThree: MapChapter = {
  chapterId: 'neighbours-and-exclusion',
  title: 'Neighbours and exclusion',
  bare: true,
  oldShoreline: true,
  sites: [
    // the three neighbourhoods, each named above the middle of its outline
    { id: 'chinatown', label: 'Chinatown', stem: 16, lon: middle(chinatown)[0], lat: middle(chinatown)[1], located: false, basis: 'The middle of the outline drawn for the neighbourhood: a label, not a place.' },
    { id: 'paueru-gai', label: 'Paueru Gai', stem: 16, lon: middle(paueruGai)[0], lat: middle(paueruGai)[1], located: false, basis: 'The middle of the outline drawn for the neighbourhood: a label, not a place.' },
    { id: 'hogans-alley', label: "Hogan's Alley", stem: 16, lon: middle(hogansAlley)[0], lat: middle(hogansAlley)[1], located: false, basis: 'The middle of the outline drawn for the neighbourhood: a label, not a place.' },
    {
      id: 'city-hall-1907',
      label: 'City Hall, 1907',
      stem: 14,
      lon: -123.10025,
      lat: 49.28073,
      located: true,
      basis: "The building marked City Hall in Goad's 1912 atlas: the old market hall on Westminster Avenue (Main Street) behind the Carnegie Library, the city hall from 1898 to 1929.",
    },
    {
      id: 'powell-grounds',
      label: 'Powell Street Grounds',
      lon: (corner.dunlevyPowell[0] + corner.jacksonPowell[0]) / 2,
      lat: corner.dunlevyPowell[1] - 0.0004,
      located: true,
      basis: "Today's Oppenheimer Park, between Dunlevy and Jackson south of Powell: the Powell Street Grounds, home of the Asahi baseball club.",
    },
    {
      id: 'cn-station',
      label: 'Canadian Northern station, 1919',
      stem: 12,
      lon: -123.09785,
      lat: 49.27375,
      located: true,
      basis: "Today's Pacific Central Station on the flats, opened in 1919 as the Canadian Northern's terminal, drawn from the City's footprint at its LiDAR height.",
    },
    {
      id: 'jungle-1931',
      label: 'The "Jungle", 1931',
      lon: -123.0938,
      lat: 49.2857,
      located: false,
      basis: "The encampment of unemployed men on the site of the old Hastings Mill and the railway land east of Dunlevy in the summer of 1931, by Major Matthews' note on the City Archives photograph, whose title calls it 'the jungle', the word of the time for such camps; marked on the mill site.",
    },
  ],
  routes: [
    {
      id: 'riot-1907',
      // from the rally at city hall west along Hastings to Carrall and into Chinatown on Pender; then back
      // east along Hastings to Main, north to Powell and east along Powell into Paueru Gai
      points: [[-123.1001, 49.2810], corner.mainHastings, corner.carrallHastings, corner.carrallPender, [-123.1030, 49.28035], corner.carrallPender, corner.carrallHastings, corner.mainHastings, corner.mainPowell, corner.dunlevyPowell, corner.jacksonPowell],
      drawIn: true,
      // the crowd's way in the project's red, so it stands out from the map's ink
      colour: '#8e4233',
      tinted: true,
      located: false,
      basis: "The accounts have the crowd rally at city hall, move on Chinatown along Hastings and Carrall, then march to Powell Street. The streets taken between are not given; the line is drawn on the direct ones.",
      caveat: 'The route is drawn on the direct streets between the places the accounts name; the streets the crowd actually took are not recorded here.',
    },
    {
      id: 'trek-1935',
      // out of the yards on the flats, east along the railway. The line begins a train's length east of the
      // station, so the train starts with its last car just clear of the building, not standing through it
      points: [[-123.0916, 49.27305], [-123.0900, 49.2729], [-123.0800, 49.2722], [-123.0700, 49.2716], [-123.0620, 49.2713]],
      drawIn: true,
      located: false,
      basis: 'The trekkers left on 3 June 1935 atop freight cars bound east. Which yard they boarded in is not given here; the line is drawn out of the yards on the flats along the railway.',
      caveat: 'Drawn out of the railway yards on the flats; the yard the trekkers boarded in is not given here.',
    },
  ],
  stops: [
    {
      id: 'neighbours',
      sideStories: hotelStories.neighbours,
      kicker: '1900 to 1941',
      title: 'Three neighbourhoods',
      text: [
        "The hotels stand among three neighbourhoods: Chinatown along Pender and Carrall; Paueru Gai, the Japanese Canadian neighbourhood on Powell Street; and Hogan's Alley, the city's Black community, between Union and Prior.",
        "All three grow in the same decades as the hotels.",
      ],
      view: { lon: -123.0985, lat: 49.2800, dist: 1700, theta: SOUTH, phi: 0.8 },
      sites: ['chinatown', 'paueru-gai', 'hogans-alley'],
      routes: [],
      land: '1900',
      edges: { width: 0.55, colour: '#7a7a7a' },
      models: [],
      // the three neighbourhoods fill in year by year, their buildings in grey (hotels red), as the count runs to 1941
      // each fill arrives a year before the buildings on it
      growth: { from: 1900, to: 1941, ms: 10000, delay: 1200, buildings: neighbourhoodsRise, landAt: [[1911, '1912'], [1916, '1917']] },
      context: {
        outlines: [chinatown, paueruGai, hogansAlley],
        lines: [],
        names: [],
        streets,
        streetStyle: { width: 0.8, colour: '#8c8c8c', opacity: 0.8 },
        note: `The red buildings are those inside the three outlines, each rising in the year chapter 2's count gives it: the City's property records where the lot's building still stands, otherwise a year drawn at random between 1887 and 1912, so the filling-in is a stand-in for the neighbourhoods' growth, not a record of it. Nothing is added after 1912, the atlas's year; today's SRO hotels inside the outlines rise in their recorded years. ${OUTLINES} ${ATLAS} ${SHORE} The lines are the streets as surveyed by 1887.`,
        sourceId: 'anderson-chinatown',
      },
      eventId: 'riot-1907',
    },
    {
      id: 'riot',
      kicker: '7 September 1907',
      title: 'The riot',
      text: [
        "On 7 September 1907 a rally of the Asiatic Exclusion League draws around 5,000 men. The crowd moves on Chinatown, breaking windows along Pender and Carrall, then on Powell Street, where Japanese Canadian residents hold it off.",
        "The crowd attacks Chinatown a second time, with guns.",
      ],
      // wide enough for both ends of the crowd's way: Chinatown in the west and all of Paueru Gai in the east
      view: { lon: -123.0992, lat: 49.2816, dist: 1900, theta: SOUTH, phi: 0.8 },
      sites: ['chinatown', 'paueru-gai', 'city-hall-1907', 'powell-grounds'],
      routes: ['riot-1907'],
      land: '1900',
      edges: { width: 0.55, colour: '#7a7a7a' },
      // city hall, where the rally was, in the dark of the chapter's public buildings
      models: [['city-hall-1907', 'city-hall-1907', '#3b3b3b']],
      growth: { from: 1907, to: 1907, buildings: [...districtTo(1907, (b) => underHotel(b) || bcer(b) || cityHall(b)).map((b) => (inRing(b.lon, b.lat, chinatown) || inRing(b.lon, b.lat, paueruGai) ? { ...b, fill: MID } : b)), ...landmarks(), ...hotels.filter((h) => (h.built ?? 9999) <= 1907)] },
      // the crowd's way named along Hastings
      lettering: [{ text: 'THE CROWD, 7 SEPTEMBER 1907', at: corner.carrallHastings, along: [corner.carrallHastings, corner.mainHastings], px: 8, colour: '#2b2b2b', tracking: 0.25 }],
      context: {
        lines: [],
        names: [],
        streets,
        streetStyle: { width: 0.8, colour: '#8c8c8c', opacity: 0.8 },
        note: `Checked 20 November 2026: the card now follows The Canadian Encyclopedia's page: 5,000 men at the parade, windows broken in Chinatown, a second attack with guns, and Japanese residents holding the mob off from their rooftops. An earlier version said nearly every building in Chinatown was damaged and that Ottawa paid compensation and negotiated limits on Japanese immigration; those are not on the page and were taken out until a source for them is read. The grey buildings are those of the 1912 atlas within the two neighbourhoods' outlines, standing for the neighbourhoods the crowd attacked; which buildings were damaged is not mapped here. The dark building is the city hall of the day, the old market hall on Westminster Avenue behind the Carnegie Library, as the atlas marks it, at an assumed height. The black dashed line is the crowd's way as the accounts give it, from city hall to Chinatown and on to Powell Street, drawn on the direct streets. ${OUTLINES} ${ATLAS} ${SHORE}`,
        sourceId: 'tce-1907-riot',
      },
      eventId: 'riot-1907',
    },
    {
      id: 'exclusion',
      kicker: '1 July 1923',
      title: 'Exclusion',
      text: [
        "Law follows violence. The Chinese Immigration Act of 1 July 1923 bans virtually all Chinese immigration until 1947. Chinatown calls the day Humiliation Day.",
        "It separates families and leaves men living alone, many in rooms along Pender and in the surrounding hotels.",
      ],
      view: { lon: -123.1000, lat: 49.2796, dist: 900, theta: SOUTH, phi: 0.8 },
      sites: ['chinatown'],
      routes: [],
      land: '1917',
      edges: { width: 0.55, colour: '#7a7a7a' },
      models: [],
      // Chinatown outlined; the hotels standing by 1923 turn red one by one outward from it, the rest of the atlas white
      highlight: { from: middle(chinatown), ms: 7000 },
      growth: { from: 1923, to: 1923, buildings: [...districtTo(1912, (b) => underHotel(b) || bcer(b)), ...landmarks(), ...hotels.filter((h) => (h.built ?? 9999) <= 1923).map((h) => ({ ...h, fill: RED }))] },
      context: {
        outlines: [chinatown],
        lines: [],
        names: [],
        streets,
        streetStyle: { width: 0.8, colour: '#8c8c8c', opacity: 0.8 },
        note: `The red buildings are today's SRO hotels standing by 1923, in Chinatown and around it: the rooms where many of the men left alone by the act lived. Which hotels housed them is not recorded here. By 1923 Chinatown had grown east along Pender toward Gore, past the outline drawn here, which is its extent at the end of the 1900s, and the atlas is eleven years old by then: the outline stands for the neighbourhood, not its exact extent. ${OUTLINES} ${ATLAS} ${SHORE}`,
        sourceId: 'tce-chinese-immigration-act',
      },
      eventId: 'exclusion-act',
    },
    {
      id: 'relief',
      kicker: '1931 to 1935',
      title: 'The Depression',
      text: [
        "The Depression fills the district with unemployed men: in the hotels, and in a camp of shacks on the old mill site.",
        "In April 1935 about 1,500 men strike from the federal relief camps and gather in Vancouver. On 3 June more than 1,000 leave on top of freight cars, bound for Ottawa.",
      ],
      view: { lon: -123.0960, lat: 49.2785, dist: 2600, theta: SOUTH, phi: 0.75 },
      sites: ['cn-station', 'powell-grounds'],
      // the demonstration of the card's photograph, gathered on the Powell Street Grounds
      crowd: { points: groundsCrowd, r: 6, after: 2500 },
      routes: ['trek-1935'],
      // a freight train leaves the yards eastward, again and again
      arrivals: [{ model: 'freight-train-1935', route: 'trek-1935', ms: 10000, loop: true, scale: 3 }],
      land: '1917',
      // lighter still than the cards before: the crowd and the train are the marks to read
      edges: { width: 0.45, colour: '#9a9a9a' },
      // the Canadian Northern's station on the flats, in the dark of the terminals
      models: [['cn-station', 'cn-station-1919', '#3b3b3b']],
      growth: { from: 1935, to: 1935, buildings: [...districtTo(1912, (b) => underHotel(b) || bcer(b)), ...landmarks(), ...hotels.filter((h) => (h.built ?? 9999) <= 1935).map((h) => ({ ...h, fill: RED }))] },
      context: {
        // the yards on the flats in the finer, paler dash, so they sit behind the district
        lines: [],
        minor: flats1917.rail as [number, number][][],
        names: [],
        streets: [...streets, ...(flats1917.streets as number[][][])],
        streetStyle: { width: 0.8, colour: '#8c8c8c', opacity: 0.8 },
        note: `The red buildings are today's SRO hotels standing by 1935: the rooms the unemployed filled. The dots on the Powell Street Grounds stand for the demonstration in the card's photograph, which the archive dates to about 1932; how many people came is not recorded here, so their number is a drawing choice. The dark building is the Canadian Northern's station of 1919 on the flats, today's Pacific Central, from the City's footprint at its LiDAR height, which is the mean over the roof and lower than its hall. The encampment is marked on the old mill site, where Major Matthews' note on the 1931 photograph puts it; the archive's title for the photograph calls it 'the jungle', the word of the time for such camps. The dashed line is the trek's way out, drawn from the railway yards on the flats; which yard the men boarded in is not given here. The railways and roads on the flats are today's centrelines, kept where they lie on the fill. ${ATLAS} ${SHORE}`,
        sourceId: 'tce-on-to-ottawa',
      },
      eventId: 'on-to-ottawa',
    },
    {
      id: 'uprooting',
      sideStories: hotelStories.uprooting,
      kicker: '24 February 1942',
      title: 'Paueru Gai emptied',
      text: [
        "Beginning 24 February 1942, around 21,000 Japanese Canadians are removed from the West Coast without being charged with any crime. The federal government sells their property out from under them.",
        "Powell Street empties. Its stores, its hotels and the Powell Street Grounds pass to other hands, and the neighbourhood never re-forms as it was.",
      ],
      // the whole of Paueru Gai's outline in frame, clear of the text panel
      view: { lon: -123.0938, lat: 49.2832, dist: 1500, theta: SOUTH, phi: 0.8 },
      sites: ['paueru-gai'],
      routes: [],
      land: '1917',
      edges: { width: 0.45, colour: '#9a9a9a' },
      models: [],
      // the neighbourhood's buildings, hotels in red, stand whole and then go faint: standing, but emptied
      faint: [...districtTo(1912, (b) => underHotel(b) || bcer(b)), ...hotels.filter((h) => (h.built ?? 9999) <= 1942).map((h) => ({ ...h, fill: RED }))].filter((b) => inRing(b.lon, b.lat, paueruGai)),
      faintAfter: 2000,
      // one by one, over about seven seconds, and then the outline goes: the neighbourhood is no longer there
      faintMs: 7000,
      outlineGoes: true,
      outlineSites: ['paueru-gai'],
      growth: { from: 1942, to: 1942, buildings: [...districtTo(1912, (b) => underHotel(b) || bcer(b)), ...landmarks(), ...hotels.filter((h) => (h.built ?? 9999) <= 1942).map((h) => ({ ...h, fill: RED }))].filter((b) => !inRing(b.lon, b.lat, paueruGai)) },
      context: {
        outlines: [paueruGai],
        lines: [],
        names: [],
        streets,
        streetStyle: { width: 0.8, colour: '#8c8c8c', opacity: 0.8 },
        note: `The buildings inside the outline stand whole as the card opens and then go faint one at a time, in no order of place or date: still standing, but emptied of the people who had lived and worked in them. When the last has gone, the neighbourhood's outline goes too, since it did not re-form; the order and the timing are a drawing choice, not a record of who left when. The red buildings are today's SRO hotels standing by 1942; those inside the outline go faint with the rest. They are the 1912 atlas's buildings and today's SRO hotels inside Paueru Gai's outline; the outline is the neighbourhood as Canada's Historic Places bounds it. ${OUTLINES} ${ATLAS} ${SHORE}`,
        sourceId: 'tce-internment',
      },
      eventId: 'uprooting-1942',
    },
  ],
}

// Archival photographs for each card, kept in chapterThreePhotos.ts.
for (const stop of chapterThree.stops) stop.photos ??= chapterThreePhotos[stop.id]

/**
 * Taken out of the chapter on 6 December 2026 and kept as a possible demo: the dispossession of 1943 to 1949,
 * carried on from "Paueru Gai emptied". Not shown anywhere; to put it back, add it to chapterThree.stops after
 * the card 'uprooting'.
 */
export const dispossessionDemo: MapChapter['stops'][number] = {
  // Draft, 4 December 2026: closes the chapter on the dispossession; wording to be refined. No photographs yet.
  id: 'dispossession',
  kicker: '1943 to 1949',
  title: 'Sold, and kept away',
  text: [
    'The removal is not the end of it. The Custodian of Enemy Property holds the homes, shops and boats left behind. On 23 January 1943 an order-in-council permits their sale, and they are sold without their owners\' consent, usually for a fraction of their worth. The money is used to pay for the owners\' own confinement.',
    'The ban on returning to the coast holds until 1 April 1949, four years after the war. By then there is little to come back to. Only a small trickle returns, and Powell Street is not resettled.',
  ],
  // carried on from the card before, as it ends: the same view, the neighbourhood faint, its outline and name gone
  view: { lon: -123.0938, lat: 49.2832, dist: 1500, theta: SOUTH, phi: 0.8 },
  sites: [],
  routes: [],
  land: '1917',
  edges: { width: 0.45, colour: '#9a9a9a' },
  models: [],
  faint: [...districtTo(1912, (b) => underHotel(b) || bcer(b)), ...hotels.filter((h) => (h.built ?? 9999) <= 1949)].filter((b) => inRing(b.lon, b.lat, paueruGai)),
  growth: { from: 1949, to: 1949, buildings: [...districtTo(1912, (b) => underHotel(b) || bcer(b)), ...landmarks(), ...hotels.filter((h) => (h.built ?? 9999) <= 1949).map((h) => ({ ...h, fill: RED }))].filter((b) => !inRing(b.lon, b.lat, paueruGai)) },
  context: {
    lines: [],
    names: [],
    streets,
    streetStyle: { width: 0.8, colour: '#8c8c8c', opacity: 0.8 },
    note: `A draft card, added 4 December 2026. The drawing carries on from the card before as it ends: the same view, the buildings of Paueru Gai faint, standing but not returned to, and the neighbourhood's outline and name gone. The red buildings are today's SRO hotels standing by 1949 outside the old neighbourhood. Which buildings on Powell Street the Custodian sold, and to whom, is not mapped here. Patricia Roy's account has half the street's stores vacant in 1945 and the street largely empty through the war; the movement back to Powell Street, by a few families, ended about 1954. That the sales were made without the owners' consent is how the Landscapes of Injustice research describes them; the page that says so in those words has not been read, though the Canadian Encyclopedia calls them forced sales. ${OUTLINES} ${ATLAS} ${SHORE}`,
    sourceId: 'roy-recreation-2008',
  },
  eventId: 'dispossession-1943',
}
