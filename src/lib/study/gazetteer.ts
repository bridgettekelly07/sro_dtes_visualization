/**
 * The places a photograph can be put, for the model that reads one (server/study.ts).
 *
 * A model reading a photograph is good at saying what is in it (a sign, a building, a street running
 * downhill to water) and poor at giving coordinates. So it is never asked for any. It is given this list,
 * every place the project can stand a camera at, each with a short id, and answers with an id from it.
 * The coordinates are then the project's own: a hotel's footprint, a street corner on the City's
 * centrelines, a landmark picked by address.
 *
 *   hotels     the SRO buildings of the 2024 survey that have a footprint (src/lib/ask/hotels.ts), and the
 *              three lost ones (the Balmoral, the Regent, the Winters)
 *   corners    street corners in and around the Downtown Eastside
 *   landmarks  buildings the chapters pick out
 *   places     places outside the Downtown Eastside that have a map of their own (public/data/places)
 */
import { drawnHotels, hotelRows } from '../ask/hotels'
import landmarks from '../data/landmarks.json'
import districts from '../data/districts1907.json'
import { samples } from './demo'

export interface GazetteerEntry {
  id: string
  /** What the place is called on the page, once a photograph is put there. */
  label: string
  lon: number
  lat: number
  /** What the model is told of it: an address, a year, what it is. */
  note: string
  /** A place outside the Downtown Eastside with a map of its own, by its slug. */
  place?: string
}

const nice = (name: string) => name.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase())
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const row = new Map(hotelRows.map((r) => [r.name, r]))

const hotels: GazetteerEntry[] = drawnHotels.map((h) => {
  const r = row.get(h.name)
  return { id: `hotel-${slug(h.name)}`, label: `at ${nice(h.name)}`, lon: h.lon, lat: h.lat, note: `${nice(h.name)}, ${r?.address ?? 'address not recorded'}${r?.built ? `, lot built ${r.built}` : ''}. An SRO building today; it may have carried other names.` }
})

const lost: GazetteerEntry[] = [
  { id: 'hotel-balmoral', label: 'at the Balmoral Hotel', ...at(landmarks.balmoral), note: 'Balmoral Hotel, 159 East Hastings Street (north side), built 1912, demolished from 2023. A tall painted "Balmoral Hotel" sign.' },
  { id: 'hotel-regent', label: 'at the Regent Hotel', ...at(landmarks.regent), note: 'Regent Hotel, 160 East Hastings Street (south side), built 1913, closed 2018.' },
  { id: 'hotel-winters', label: 'at the Winters Hotel', ...at(landmarks.winters), note: 'Winters Hotel, 203 Abbott Street at Water Street, Gastown, built 1907, burned 2022.' },
]
function at(l: { lon: number; lat: number }) {
  return { lon: l.lon, lat: l.lat }
}

// Street corners, on the City's street centrelines. Hastings, Cordova, Powell and Alexander run east and
// west; the avenues and Main, Carrall, Abbott, Cambie and Granville cross them.
const c = districts.corners as unknown as Record<string, [number, number]>
const corner = (id: string, label: string, p: [number, number], note = ''): GazetteerEntry => ({ id: `corner-${id}`, label, lon: p[0], lat: p[1], note: note || `The corner of ${label.replace(' at ', ' and ')}.` })
const corners: GazetteerEntry[] = [
  corner('main-hastings', 'Hastings Street at Main Street', c.mainHastings, 'Main and Hastings: the Carnegie Library (domed, sandstone, 1903) on the south-west corner; the Balmoral and the Regent face each other half a block west.'),
  corner('carrall-hastings', 'Hastings Street at Carrall Street', c.carrallHastings, 'Carrall and Hastings: the BC Electric Railway terminal (1911) on the south-west corner; the interurban tracks curved in here.'),
  corner('carrall-pender', 'Pender Street at Carrall Street', c.carrallPender, 'Carrall and Pender: the gate of Chinatown, the Sam Kee building.'),
  corner('main-powell', 'Powell Street at Main Street', c.mainPowell),
  corner('dunlevy-powell', 'Powell Street at Dunlevy Avenue', c.dunlevyPowell, 'Powell and Dunlevy: the south-west corner of Oppenheimer Park, in the old Japanese quarter (Paueru-gai).'),
  corner('jackson-powell', 'Powell Street at Jackson Avenue', c.jacksonPowell, 'Powell and Jackson: the north-east corner of Oppenheimer Park.'),
  corner('granville-hastings', 'Hastings Street at Granville Street', c.granvilleHastings, 'Granville and Hastings: the business centre west of the Downtown Eastside; the old Post Office and the Canadian Pacific station a block north.'),
  corner('main-station', 'Main Street at the railway stations', c.mainStation, 'Main Street at Station Street, on the False Creek flats: the Canadian Northern (Pacific Central) and Great Northern stations.'),
  corner('abbott-hastings', 'Hastings Street at Abbott Street', [-123.1071, 49.28192], "Abbott and Hastings: Woodward's department store on the north-west corner, with a tower carrying a large letter W."),
  corner('cambie-hastings', 'Hastings Street at Cambie Street', [-123.10945, 49.28244], 'Cambie and Hastings: Victory Square (the old courthouse site, the Cenotaph from 1924) on the south-west; the Dominion Building on the north-west.'),
  corner('carrall-water', 'Maple Tree Square', [-123.1043, 49.28335], 'Maple Tree Square, where Water, Carrall, Powell and Alexander streets meet: Gastown, the Europe Hotel (a flatiron, 1909) and the Byrnes Block.'),
  corner('abbott-water', 'Water Street at Abbott Street', [-123.1065, 49.2837], 'Water and Abbott, in Gastown: the Winters and the Dominion hotels on the south corners.'),
  corner('cambie-water', 'Water Street at Cambie Street', [-123.1089, 49.2844], 'Water and Cambie, in Gastown: the steam clock (from 1977).'),
  corner('main-pender', 'Pender Street at Main Street', [-123.0997, 49.2804], 'Main and Pender, in Chinatown.'),
  corner('gore-hastings', 'Hastings Street at Gore Avenue', [-123.09747, 49.28129], 'Gore and Hastings: First United Church on the south-east corner (to 2022).'),
  corner('columbia-hastings', 'Hastings Street at Columbia Street', [-123.10226, 49.28138], 'Columbia and Hastings: the Pantages Theatre stood half a block east, on the north side.'),
]

const built: GazetteerEntry[] = [
  { id: 'landmark-carnegie', label: 'at the Carnegie Library', ...at(landmarks.carnegie), note: 'Carnegie Library (Carnegie Community Centre since 1980), 401 Main Street at Hastings: sandstone, a corner dome and portico, 1903.' },
  { id: 'landmark-woodwards', label: "at Woodward's", ...at(landmarks.woodwards), note: "Woodward's department store, Hastings at Abbott, 1903 to 1993; a rooftop tower with a W from the 1920s; rebuilt with two towers in 2010." },
  { id: 'landmark-bcer', label: 'at the BC Electric Railway terminal', ...at(landmarks.bcer), note: 'BC Electric Railway terminal and head office, 425 Carrall Street at Hastings, 1911: six storeys, interurban cars at street level.' },
  { id: 'landmark-cn-station', label: 'at the Canadian Northern station', ...at(landmarks['cn-station']), note: 'Canadian Northern station (Pacific Central), 1150 Station Street, 1919: a long neoclassical front on the False Creek flats.' },
]

// Places with a map of their own: the camera is put where the sample photograph of each was put.
const WHAT: Record<string, string> = {
  ioco: 'Ioco: the Imperial Oil refinery and its company townsite on the north shore of Burrard Inlet, near Port Moody. Oil tanks on a ridge, a timber wharf, rows of company houses.',
  vandusen: 'VanDusen Botanical Garden, at 37th Avenue and Oak Street in Vancouver: before 1960 the Shaughnessy Golf Course; lakes, winding paths, the Shaughnessy Place townhouses beside it.',
}
const places: GazetteerEntry[] = samples
  .filter((s) => s.reading.place.place)
  .map((s) => ({ id: `place-${s.reading.place.place}`, label: s.reading.place.label, lon: s.reading.place.lon, lat: s.reading.place.lat, place: s.reading.place.place, note: WHAT[s.reading.place.place!] ?? s.reading.place.label }))

// The places outside the Downtown Eastside (`places`) are no longer offered: what is added is added to the
// Downtown Eastside's own story.
void places
export const gazetteer: GazetteerEntry[] = [...corners, ...built, ...lost, ...hotels]

/** The list as the model is given it: one line a place. */
export const gazetteerText = (list: GazetteerEntry[] = gazetteer) => list.map((g) => `${g.id} | ${g.note}`).join('\n')
