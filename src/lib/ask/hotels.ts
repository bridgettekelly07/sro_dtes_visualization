/**
 * The hotel list as one table, for questions put to the map: the 143 buildings of the 2024 SRO Tenant
 * Survey's Appendix B, each with what the project records about it. Nothing here is new data: the columns
 * are joined from the files the chapter 8 cards already use.
 *
 *   rooms, owner, operator, tenure, closed   public/data/district/sro-buildings.json (the survey's list)
 *   built, footprint                         src/lib/data/sroByYear.json (the lot's property record), for the 135 drawn
 *   heritage                                 src/lib/data/sroHeritage.json (the Vancouver Heritage Register)
 *   issues                                   src/lib/data/sroIssues.json (open by-law issues, a one-day snapshot)
 */
import sroBuildings from '../../../public/data/district/sro-buildings.json'
import sroHeritage from '../data/sroHeritage.json'
import sroIssues from '../data/sroIssues.json'
import { hotels } from '../data/chapterFive'
import { boomHotels } from '../data/chapterEight'
import type { Pickable } from '../data/stops'
import type { HotelFilter } from './types'

type Listed = { name: string; addr: string; rooms: number; tenure: string; ownerType: string; operator: string; note?: string }

export interface HotelRow {
  name: string
  address: string
  rooms: number
  /** The year on the lot's property record; null where there is none, or the building is not drawn. */
  built: number | null
  owner: string
  operator: string
  tenure: string
  closed: boolean
  heritage: 'designated' | 'registered' | 'none'
  /** Open by-law issues on file on the day the City's record was read. */
  issues: number
  /** Whether the building has a footprint in the project, and so can be picked out on the map. */
  drawn: boolean
}

const heritage = sroHeritage.buildings as Record<string, { designated: boolean }>
const issues = sroIssues.issues as Record<string, { open: number }>
const drawn = new Map(hotels.map((h) => [h.name, h]))

export const hotelRows: HotelRow[] = (sroBuildings.buildings as unknown as Listed[]).map((b) => ({
  name: b.name,
  address: b.addr,
  rooms: b.rooms || 0,
  built: drawn.get(b.name)?.built ?? null,
  owner: b.ownerType,
  operator: b.operator,
  tenure: b.tenure,
  closed: !!b.note && /closed/i.test(b.note),
  heritage: heritage[b.name] ? (heritage[b.name].designated ? 'designated' : 'registered') : 'none',
  issues: issues[b.name]?.open ?? 0,
  drawn: drawn.has(b.name),
}))
const rowByName = new Map(hotelRows.map((r) => [r.name, r]))

/** The rows a filter keeps. A condition on a column a row has no value for (no year on record) leaves the row out. */
export function applyFilter(f: HotelFilter): HotelRow[] {
  const names = f.names ? new Set(f.names.map((n) => n.toUpperCase())) : null
  return hotelRows.filter(
    (r) =>
      (f.builtFrom == null || (r.built != null && r.built >= f.builtFrom)) &&
      (f.builtTo == null || (r.built != null && r.built <= f.builtTo)) &&
      (!f.owner?.length || (f.owner as string[]).includes(r.owner)) &&
      (!f.operator?.length || (f.operator as string[]).includes(r.operator)) &&
      (!f.tenure?.length || (f.tenure as string[]).includes(r.tenure)) &&
      (f.heritage == null || (f.heritage === 'registered' ? r.heritage !== 'none' : r.heritage === f.heritage)) &&
      (f.minRooms == null || r.rooms >= f.minRooms) &&
      (f.maxRooms == null || r.rooms <= f.maxRooms) &&
      (f.minIssues == null || r.issues >= f.minIssues) &&
      (f.closed == null || r.closed === f.closed) &&
      (!names || names.has(r.name.toUpperCase())),
  )
}

/** The conditions of a filter in words, so a reader can see exactly what was applied. */
export function filterWords(f: HotelFilter): string[] {
  const out: string[] = []
  if (f.builtFrom != null && f.builtTo != null) out.push(`built ${f.builtFrom} to ${f.builtTo}`)
  else if (f.builtFrom != null) out.push(`built ${f.builtFrom} or later`)
  else if (f.builtTo != null) out.push(`built by ${f.builtTo}`)
  if (f.owner?.length) out.push(`owner: ${f.owner.join(' or ')}`)
  if (f.operator?.length) out.push(`run by: ${f.operator.join(' or ')}`)
  if (f.tenure?.length) out.push(`rooms: ${f.tenure.join(' or ')}`)
  if (f.heritage === 'registered') out.push('on the heritage register')
  if (f.heritage === 'designated') out.push('heritage designated')
  if (f.heritage === 'none') out.push('not on the heritage register')
  if (f.minRooms != null) out.push(`${f.minRooms} rooms or more`)
  if (f.maxRooms != null) out.push(`${f.maxRooms} rooms or fewer`)
  if (f.minIssues != null) out.push(`${f.minIssues} or more open by-law issues`)
  if (f.closed != null) out.push(f.closed ? 'closed at the survey' : 'open at the survey')
  if (f.names?.length) out.push(`named: ${f.names.length}`)
  return out
}

/** The name of the listed hotel a building on the map is, by where it stands. */
const key = (lon: number, lat: number) => `${lon.toFixed(6)},${lat.toFixed(6)}`
const nameAt = new Map(hotels.map((h) => [key(h.lon, h.lat), h.name]))
export const hotelAt = (m: { lon: number; lat: number }) => nameAt.get(key(m.lon, m.lat))

const nice = (name: string) => name.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase())
const boom = new Map(boomHotels.map((p) => [p.name.toUpperCase(), p]))

/** A listed hotel as a building that can be gone to: one of chapter 8's, with its drawn front, where it is one. */
export function pickFor(name: string): Pickable | null {
  const row = rowByName.get(name.toUpperCase()) ?? rowByName.get(name)
  const h = row && drawn.get(row.name)
  if (!row || !h) return null
  const known = boom.get(row.name.toUpperCase())
  if (known) return known
  const parts = h.parts.filter((p) => p.kind === 'prism').map((p) => ({ ring: p.ring, h: p.h }))
  const owner = (o: string) => (o === 'Chinese Society' ? 'A Chinese benevolent society' : o)
  return {
    name: nice(row.name),
    lon: h.lon,
    lat: h.lat,
    parts,
    facts: [
      { label: 'Address', value: row.address },
      { label: 'Built', value: row.built == null ? 'no year on the property record' : `${row.built}, by the lot's property record` },
      { label: 'Heritage', value: row.heritage === 'none' ? "Not on the City's register" : `On the City's register${row.heritage === 'designated' ? ', and designated' : ''}` },
      { label: 'Rooms', value: `${row.rooms} in 2024` },
      { label: 'Owner', value: owner(row.owner) },
      { label: 'Run by', value: owner(row.operator) },
      { label: 'Rooms are', value: row.tenure === 'market' ? 'rented on the market' : row.tenure === 'nonmarket' ? 'non-market housing' : 'not surveyed' },
      { label: 'Height', value: `about ${Math.round(Math.max(...parts.map((p) => p.h)))} m, from the 2009 LiDAR` },
    ],
    note: "The model is today's footprint raised to its measured height. Its windows and shopfronts are drawn by rule, not from the building.",
  }
}

// ---- for a photograph placed on the map (AskBox.svelte): the hotels of a year, and those near a place ----
const metres = (a: { lon: number; lat: number }, b: { lon: number; lat: number }) => Math.hypot((a.lon - b.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180), (a.lat - b.lat) * 111_200)

/** The drawn hotels by name, for choosing one as a place. */
export const drawnHotels = hotels.map((h) => ({ name: h.name, lon: h.lon, lat: h.lat })).sort((a, b) => a.name.localeCompare(b.name))

/** The names of today's SRO hotels that the property records have standing by a year. */
export const standingBy = (year: number) => new Set(hotels.filter((h) => h.built != null && h.built <= year).map((h) => h.name))

/** Today's SRO hotels standing by a year within `reach` metres of a place, nearest first. */
export function hotelsNear(at: { lon: number; lat: number }, year: number, reach = 200) {
  return hotels
    .filter((h) => h.built != null && h.built <= year)
    .map((h) => ({ name: h.name, built: h.built as number, metres: Math.round(metres(at, h)) }))
    .filter((h) => h.metres <= reach)
    .sort((a, b) => a.metres - b.metres)
}

/** The drawn hotel nearest a place, and how far off it is. */
export function nearestHotel(at: { lon: number; lat: number }) {
  return hotels.map((h) => ({ name: h.name, metres: Math.round(metres(at, h)) })).sort((a, b) => a.metres - b.metres)[0]
}

/** How far apart two places are, in metres. */
export const metresBetween = metres

// ---- for a photograph's view (study/PhotoStudy.svelte): what stood in front of the camera ----
// Three hotels that are no longer rooms are not on the 2024 list; they are added here from landmarks.json,
// with the years and the fate the hotels' own histories give them (hotelStories.ts).
import landmarks from '../data/landmarks.json'
const lost = [
  { name: 'Balmoral Hotel', lon: landmarks.balmoral.lon, lat: landmarks.balmoral.lat, built: 1912, now: 'demolished from 2023' },
  { name: 'Regent Hotel', lon: landmarks.regent.lon, lat: landmarks.regent.lat, built: 1913, now: 'closed since 2018' },
  { name: 'Winters Hotel', lon: landmarks.winters.lon, lat: landmarks.winters.lat, built: 1907, now: 'burned in 2022' },
]

/**
 * The hotels in front of a camera: those standing by `year` within `reach` metres of the place and within
 * `half` degrees either side of the compass bearing it looks along, nearest first. It is a wedge on the
 * plan, not a test of what the lens could see: a building hidden behind another is still listed.
 */
export function hotelsInView(at: { lon: number; lat: number }, bearing: number, year: number, reach = 260, half = 28) {
  const kx = 111_320 * Math.cos((at.lat * Math.PI) / 180)
  const all = [
    ...hotels.filter((h) => h.built != null).map((h) => ({ name: h.name, lon: h.lon, lat: h.lat, built: h.built as number, now: 'rooms today' })),
    ...lost.map((l) => ({ name: l.name.toUpperCase(), lon: l.lon, lat: l.lat, built: l.built, now: l.now })),
  ]
  return all
    .filter((h) => h.built <= year)
    .map((h) => {
      const east = (h.lon - at.lon) * kx, north = (h.lat - at.lat) * 111_200
      const off = Math.abs((((Math.atan2(east, north) * 180) / Math.PI - bearing + 540) % 360) - 180)
      return { name: h.name, built: h.built, now: h.now, metres: Math.round(Math.hypot(east, north)), off }
    })
    .filter((h) => h.metres <= reach && h.metres > 8 && h.off <= half)
    .sort((a, b) => a.metres - b.metres)
    .map(({ off: _, ...h }) => h)
}
