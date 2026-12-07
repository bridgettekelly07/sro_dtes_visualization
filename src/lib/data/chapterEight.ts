/**
 * Chapter 8 told on the map: the rooms today.
 *
 * The buildings are those of the 2024 SRO Tenant Survey's Appendix B (public/data/district/sro-buildings.json:
 * 143 buildings, 6,517 rooms), each with its owner type, operator and whether its rooms are rented on the
 * market. 135 of them have a footprint in the project (src/lib/data/sroByYear.json) and are drawn; the
 * figures on the cards are the survey's own totals over all 143. The city around them is today's
 * footprints dated by the property records, as in chapters 5 to 7.
 *
 * Rents are not in the project. Condition is shown by the City's count of open by-law issues per building
 * (src/lib/data/sroIssues.json), a snapshot of one day.
 */
import { type GrowthBuilding, type MapChapter, type Pickable } from './stops'
import { hotelStories } from './hotelStories'
import sroBuildings from '../../../public/data/district/sro-buildings.json'
import landmarks from './landmarks.json'
import { roomCounts } from './rooms'
import { hotelPhotos } from './hotelPhotos'
import { hotelFronts } from './hotelFronts'
import sroHeritage from './sroHeritage.json'
import sroIssues from './sroIssues.json'
import { BRIDGES86, CITY, DARK, GUIDEWAY, RED, SHORE, SOUTH, corner, edges, hotels, lateCity, landmark, rail, skytrainIds, streetFill, streetStyle, streets } from './chapterFive'
import { redevelopment } from './chapterSix'
import { chapterSeven } from './chapterSeven'
import { inRing } from './district1912'

type Listed = { name: string; rooms: number; tenure: string; ownerType: string; operator: string; note?: string }
const survey = sroBuildings.buildings as unknown as Listed[]
const byName = new Map(survey.map((b) => [b.name, b]))
const sum = (list: Listed[]) => list.reduce((a, b) => a + (b.rooms || 0), 0)
const fmt = (n: number) => n.toLocaleString('en-CA')
// buildings the survey found closed (for renovation, after fire, or turned to other uses): still on its list, drawn pale
const isClosed = (b: Listed | undefined) => !!b?.note && /closed/i.test(b.note)
const shut = survey.filter(isClosed)
const owned = (o: string) => survey.filter((b) => b.ownerType === o)
const rented = (t: string) => survey.filter((b) => b.tenure === t)

const PALE = '#e3d9d5'
const EMPTY = '#cfcfcf'
type Ring = [number, number][]
// the Regent, shut since 2018 and being rebuilt; the Balmoral was demolished by 2024 and is not drawn
const closed = (['regent'] as const).map((k): GrowthBuilding => {
  const l = landmarks[k]
  return { name: l.name, built: 1900, fill: EMPTY, lon: l.lon, lat: l.lat, parts: l.parts.map((p) => ({ kind: 'prism' as const, x: 0, y: 0, ring: p.ring as Ring, h: p.h })) }
})
const closedRings = (['balmoral', 'regent', 'winters'] as const).flatMap((k) => landmarks[k].parts.map((p) => p.ring as Ring))
const woodwardsBlock: Ring = [[-123.1072, 49.28199], [-123.10955, 49.28251], [-123.10914, 49.28345], [-123.10679, 49.28293]]
const listed = hotels
const around = lateCity
  .standingBy(2025)
  .filter((b) => !closedRings.some((r) => inRing(b.lon, b.lat, r)) && !((b.built ?? 0) >= 2004 && inRing(b.lon, b.lat, woodwardsBlock)))

/** Today's city, with each SRO building coloured by what the card is about. */
const city = (fill: (b: Listed | undefined, h: (typeof hotels)[number]) => string | undefined): GrowthBuilding[] => [
  ...around,
  ...landmark('carnegie-1903'),
  ...landmark('bcer-1912'),
  ...redevelopment,
  ...closed,
  ...listed.map((h) => ({ ...h, fill: isClosed(byName.get(h.name)) ? EMPTY : fill(byName.get(h.name), h) })),
]

const models: [string, string, string?][] = [
  ['expo-grounds', 'science-world-1986'],
  ['expo-grounds', 'bc-place-1986'],
  ['canada-pavilion', 'canada-place-1986'],
  ['viaducts', 'viaducts-1972'],
  ['guideway', 'skytrain-1985'],
  ['woodwards-w', 'woodwards-w-tower'],
  ['woodwards-w', 'woodwards-w', DARK],
]
const LIST = `The buildings are those of the 2024 SRO Tenant Survey's list (Appendix B), transcribed from the report: 143 buildings and ${fmt(sum(survey))} rooms. ${listed.length} of them have a footprint in the project and are drawn; the figures are the survey's totals over all 143. The Regent, closed since 2018, is pale grey, and the Balmoral, demolished by 2024, is gone; pale grey too are the ${shut.length} buildings on the list that the survey found closed (${shut.map((b) => b.name.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase())).join(', ')}): their ${fmt(sum(shut))} rooms are still in the survey's totals. Three more are on the list as designated under the by-law but not run as SROs. BC Place is still drawn with the dome it lost in 2010.`
const MAP = `${LIST} ${CITY} ${GUIDEWAY} ${BRIDGES86} ${SHORE}`
const context = (note: string, sourceId: string) => ({ lines: rail, names: [], streets, streetFill, streetStyle, note: `${note} ${MAP}`, sourceId })
const base = { routes: ['cpr-main-5', ...skytrainIds], railLaid: true, land: 'today' as const, bridges: true, edges, models, sites: [] as string[], faint: lateCity.backdrop(2025) }
const wide = { lon: -123.1003, lat: 49.2816, dist: 1850, theta: SOUTH, phi: 0.75 }

// unresolved by-law issues on file at each building, from the City's open data on the day it was read
const openIssues = sroIssues.issues as Record<string, { open: number; units: number }>
const withIssues = listed.filter((h) => openIssues[h.name])
const issuesTotal = withIssues.reduce((a, h) => a + openIssues[h.name].open, 0)
const worst = [...withIssues].sort((a, b) => openIssues[b.name].open - openIssues[a.name].open)[0]
const issuesDate = new Date(`${sroIssues.retrieved}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

const core = (year: number) => roomCounts.find((r) => r.series === 'core-private' && r.year === year)!.rooms
// The 1970 stock as the 2007 survey report's Table F1 gives it (PDF p. 60), read; the project's series (rooms.ts)
// follows the 2009 survey's revision, about 50 rooms higher, which has not been read.
const CORE_1970_READ = 13412
const privatelyOwned = (b: Listed) => b.ownerType === 'Private' || b.ownerType === 'Chinese Society'

// The hotels that can be gone to on the map: those of the boom that have a photograph from the street whose
// front can be read (hotelFronts.ts) and a place on the Vancouver Heritage Register (sroHeritage.json).
const ownerOf = (b: Listed) => (b.ownerType === 'Chinese Society' ? 'A Chinese benevolent society' : b.ownerType === 'Private' ? 'Private' : b.ownerType)
const heritage = sroHeritage.buildings as Record<string, { group: string; designated: boolean; registerName: string; address: string }>
const CLASS: Record<string, string> = { A: 'class A (primary significance)', B: 'class B (significant)', C: 'class C (contextual or character)' }
const nice = (name: string) => name.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase())
const chosen = listed.filter((h) => h.built != null && h.built <= 1914 && hotelPhotos[h.name] && hotelFronts[h.name] && heritage[h.name])
const isChosen = new Set(chosen.map((h) => h.name))
export const boomHotels: Pickable[] = chosen.map((h) => {
  const b = byName.get(h.name)
  const parts = h.parts.filter((p) => p.kind === 'prism').map((p) => ({ ring: p.ring as Ring, h: p.h }))
  const tall = Math.max(...parts.map((p) => p.h))
  const reg = heritage[h.name]
  const { front, read } = hotelFronts[h.name]
  return {
    name: nice(h.name),
    lon: h.lon,
    lat: h.lat,
    parts,
    photo: hotelPhotos[h.name],
    front,
    facts: [
      { label: 'Address', value: (h as unknown as { addr: string }).addr },
      { label: 'Built', value: `${h.built}, by the lot's property record` },
      { label: 'Heritage', value: `On the City's register, ${CLASS[reg.group] ?? `class ${reg.group}`}${reg.designated ? ', and designated' : ''}${reg.registerName && reg.registerName !== 'N/A' && reg.registerName.toUpperCase() !== h.name ? `, as the ${reg.registerName}` : ''}` },
      { label: 'Rooms', value: `${b?.rooms ?? h.rooms} in 2024` },
      ...(b ? [{ label: 'Owner', value: ownerOf(b) }, { label: 'Run by', value: b.operator === 'Chinese Society' ? 'A Chinese benevolent society' : b.operator }, { label: 'Rooms are', value: b.tenure === 'market' ? 'rented on the market' : b.tenure === 'nonmarket' ? 'non-market housing' : 'not surveyed' }] : []),
      { label: 'Height', value: `about ${Math.round(tall)} m, from the 2009 LiDAR` },
    ],
    note: `The model is today's footprint raised to its measured height, with its street fronts drawn in line from the photograph above, counted by eye: storeys and window bays are as the photograph shows them, spaced evenly, and the sills, heads and shopfronts are the usual detail of such a front, not the building's own. Walls that face no street are left blank. ${read}`,
  }
})
// a view that takes in all of them, from Granville Street to Main
const chosenView = (() => {
  const lons = chosen.map((h) => h.lon), lats = chosen.map((h) => h.lat)
  return { lon: (Math.min(...lons) + Math.max(...lons)) / 2, lat: (Math.min(...lats) + Math.max(...lats)) / 2 }
})()
const numberWord = ['no', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen'][chosen.length] ?? String(chosen.length)

/**
 * Today's rooms, the closing cards of chapter 7 (they were a chapter 8 of their own until it was folded in):
 * the 2024 survey's rooms, and what remains of the stock since 1970.
 */
export const chapterEight: MapChapter = {
  chapterId: 'rooms-today',
  title: 'The rooms today',
  bare: true,
  oldShoreline: true,
  sites: [],
  routes: [],
  stops: [
    {
      id: 'rooms-today',
      sideStories: [...hotelStories['who-owns'], ...hotelStories['state-of-repair']],
      kicker: '2024 to 2026',
      title: 'The rooms today',
      text: [
        `This is what remains. The 2024 SRO Tenant Survey lists 143 buildings and ${fmt(sum(survey))} rooms: single rooms, most with a shared bathroom down the hall.`,
        `About half, ${fmt(sum(rented('market')))} rooms, are rented on the private market. In 2003, 1,700 private rooms rented at the welfare shelter rate; by 2023, 52 did. ${fmt(sum(rented('nonmarket')))} more are non-market housing, most in buildings governments own and non-profit societies run.`,
        `On ${issuesDate}, ${withIssues.length} of the buildings had unresolved by-law issues on file with the City, ${fmt(issuesTotal)} between them.`,
      ],
      view: wide,
      ...base,
      highlight: { from: corner.mainHastings, ms: 7000 },
      legend: [
        { colour: RED, label: 'Market rooms' },
        { colour: DARK, label: 'Non-market rooms' },
        { colour: '#ffffff', label: 'Not surveyed' },
      ],
      stat: { value: fmt(sum(survey)), label: 'rooms in 143 buildings, 2024', after: 8000 },
      growth: { from: 2025, to: 2025, buildings: city((b) => (!b ? undefined : b.tenure === 'market' ? RED : b.tenure === 'nonmarket' ? DARK : undefined)) },
      context: context(`Checked 20 November 2026: no page outside the report was found that gives the 2024 survey's totals; they are as transcribed from its list. That most rooms share a bathroom is the type as the City's surveys define it, not counted building by building here. Market and non-market are the survey's two groups of buildings; ${rented('not surveyed').length} buildings (${fmt(sum(rented('not surveyed')))} rooms) it did not survey are white. By owner, as Appendix B gives it: private owners hold ${owned('Private').length} buildings and ${fmt(sum(owned('Private')))} rooms; governments ${owned('Government').length} buildings and ${fmt(sum(owned('Government')))} rooms, most run by non-profit societies; non-profits ${owned('Non-profit').length} (${fmt(sum(owned('Non-profit')))} rooms); Chinese benevolent societies ${owned('Chinese Society').length} (${fmt(sum(owned('Chinese Society')))} rooms). The survey does not say which government owns a building; the public ownership is largely the purchases of 2007 on. The rents are the City's 2023 Low-Income Housing Survey as Storeys reported it (24 May 2023), secondhand, as the City's report could not be opened: since 2003 the privately owned SRO rooms renting at the shelter component of income assistance, $375, fell from 1,700 to 52; the average rent in private SROs rose from $561 to $681 in the three years before 2023; the vacancy rate in private SROs was around 2 per cent. The shelter component rose to $500 in July 2023. The by-law issues are from the City's open dataset "Rental standards: current issues", read on ${issuesDate} and matched to the survey's list by street address: a snapshot of one day, of licensed rental buildings of five or more units, counting open issues without saying what they are or how serious, and without fire by-law orders. The building with the most, ${openIssues[worst.name].open}, is the ${worst.name.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase())}, ${(worst as unknown as { addr: string }).addr.replace(/\.$/, '')}.`, 'sro-tenant-survey-2024'),
    },
    {
      id: 'what-remains',
      kicker: '1970 to 2023',
      title: 'What remains',
      text: [
        `In January 1970 there were ${fmt(CORE_1970_READ)} privately owned SRO rooms in the downtown core. In 2023 there were ${fmt(core(2023))}.`,
        'Some were bought to be kept as housing. The rest were closed, converted, demolished or burned.',
        'What is left is on this map: in red the rooms still privately owned, in dark those now in public hands.',
      ],
      view: { lon: -123.1005, lat: 49.2816, dist: 1700, theta: SOUTH, phi: 0.75 },
      ...base,
      legend: [
        { colour: RED, label: 'Privately owned' },
        { colour: DARK, label: 'Government or non-profit' },
      ],
      stat: { value: `${fmt(CORE_1970_READ)} → ${fmt(core(2023))}`, label: 'privately owned SRO rooms in the downtown core, 1970 and 2023', after: 2500 },
      growth: { from: 2025, to: 2025, buildings: city((b) => (!b ? undefined : privatelyOwned(b) ? RED : DARK)) },
      context: context(`Checked 20 November and again on 6 December 2026. The 1970 figure is the City's count of SRO rooms in the downtown core on 1 January 1970, ${fmt(CORE_1970_READ)}, from Table F1 of the 2007 survey report (PDF p. 60), read; the downtown core runs from Burrard Street to Clark Drive, from the waterfront to Terminal Avenue and False Creek. In 1970 the public purchases had not begun, so nearly all of that stock was privately owned. The 2009 survey's Table A1, as transcribed in the project, gives ${fmt(core(1970))}: its series runs about 50 rooms above Table F1 in every year, a revision, but that table has not been read, so the read figure is used here (an earlier version used the transcribed one). The 2023 figure, ${fmt(core(2023))} rooms in the Downtown Core, down from 4,055 in 2019, is from the City's 2023 Low-Income Housing Survey as the Downtown Eastside Residents Association's page gives it (19 October 2024), secondhand, as the City's own presentation could not be opened; the page calls them SRO rooms, and that they are the privately owned rooms follows from the City's total of about 6,500 rooms, about half privately owned, as Storeys reported it (24 May 2023). An earlier version credited the 2023 figure to Storeys, which does not give it. The survey ran from December 2022 to March 2023. The City's private count includes rooms owned by Chinese benevolent societies and private rooms run by non-profits. The count falls when rooms close, are converted or demolished, and also when government buys them: rooms in public hands leave it but are still lived in. The buildings are all of the 2024 survey's list: red where Appendix B gives a private owner or a Chinese benevolent society, dark where it gives a government or a non-profit.`, 'cov-survey-2007'),
    },
    {
      id: 'hotels-up-close',
      kicker: `${Math.min(...chosen.map((h) => h.built!))} to ${Math.max(...chosen.map((h) => h.built!))}`,
      title: `${numberWord} hotels, up close`,
      text: [
        `${numberWord} of the boom's hotels can be gone to from here. Each is on the City's heritage register, and each has a photograph from the street to draw its front from.`,
        'Choose a red hotel on the map, or by name below, to stand in front of it.',
      ],
      pickable: boomHotels,
      view: { ...chosenView, dist: 2500, theta: SOUTH, phi: 0.72 },
      ...base,
      legend: [
        { colour: RED, label: 'A hotel to go to' },
        { colour: PALE, label: 'The other SRO buildings' },
      ],
      growth: { from: 2025, to: 2025, buildings: city((_, h) => (isChosen.has(h.name) ? RED : PALE)) },
      context: context(`The red hotels are those built by 1914 that are on the Vancouver Heritage Register (matched to the City's open data by address or by footprint, read on ${new Date(`${sroHeritage.retrieved}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}) and have a freely licensed street photograph in which the front can be read; ${Object.keys(hotelPhotos).length - chosen.length} more have a photograph that does not show enough of the front to draw from. The register's classes are the City's: A for primary significance, B for significant, C for contextual or character. A chosen hotel stands alone: the buildings across its streets are taken away so it can be seen from them, and the rest are pale outlines. Its street fronts are drawn in line from its one photograph, counted by eye, as each hotel's own note says, and the photograph is shown beside it. They are not measured drawings, and the photographs are of 2010 to 2026, not of the hotels when built.`, 'cov-heritage-register'),
    },
  ],
}

/** Chapter 7 with today's cards at its end: the story's last chapter. */
export const chapterSevenToday: MapChapter = { ...chapterSeven, stops: [...chapterSeven.stops, ...chapterEight.stops] }
