/**
 * The record a question is answered from, written out as one text: every card of every chapter with its
 * caveats, the hotels' side stories, the room counts, the hotel list and the sources. It is made from the
 * same data the page shows, so the model reads what a visitor can read and nothing else.
 *
 * This runs where the model is called (server/ask.ts), never in the page: it goes into the model's
 * instructions, which the page must not be able to change.
 */
import { chapterOne, type MapChapter, type SideStory, type Stop } from '../data/stops'
import { chapterTwo } from '../data/chapterTwo'
import { chapterThree } from '../data/chapterThree'
import { chapterFour } from '../data/chapterFour'
import { chapterFive } from '../data/chapterFive'
import { chapterSix } from '../data/chapterSix'
import { chapterSeven } from '../data/chapterSeven'
import { chapterEight } from '../data/chapterEight'
import { chapters } from '../data/chapters'
import { sources } from '../data/sources'
import { roomCounts, roomSources } from '../data/rooms'
import { hotelRows } from './hotels'

export const story: MapChapter[] = [chapterOne, chapterTwo, chapterThree, chapterFour, chapterFive, chapterSix, chapterSeven, chapterEight]

const tales = (s: Stop): SideStory[] => [...(s.sideStory ? [s.sideStory] : []), ...(s.sideStories ?? [])]

// a caveat repeated word for word on many cards (how the base map was drawn) is given once, the first time
const seen = new Set<string>()
const once = (note: string) =>
  note
    .split(/(?<=\.)\s+/)
    .filter((sentence) => {
      if (sentence.length < 60) return true
      if (seen.has(sentence)) return false
      seen.add(sentence)
      return true
    })
    .join(' ')

function stopText(s: Stop): string {
  const out = [`### Card id: ${s.id}`, `${s.kicker} · ${s.title}`, ...s.text]
  const source = s.sourceId ?? s.context?.sourceId
  if (source) out.push(`Source id: ${source}`)
  if (s.context?.note) out.push(`Caveats: ${once(s.context.note)}`)
  if (s.pickable?.length) out.push(`Hotels that can be gone to from this card: ${s.pickable.map((p) => p.name).join('; ')}`)
  for (const t of tales(s)) {
    out.push(`Side story on this card, ${t.pick.name} (${t.span[0]} to ${t.span[1]}):`)
    for (const step of t.steps) out.push(`- ${step.kicker}, ${step.title}: ${step.text.join(' ')}${step.sourceId ? ` [source id: ${step.sourceId}]` : ''}`)
  }
  return out.join('\n')
}

export function buildCorpus(): string {
  seen.clear()
  const parts: string[] = []
  for (const c of story) {
    const meta = chapters.find((x) => x.id === c.chapterId)
    parts.push(`## Chapter ${meta?.index ?? ''}: ${c.title}${meta ? ` (${meta.period.start} to ${meta.period.end ?? 'today'})` : ''}`)
    if (meta?.summary) parts.push(meta.summary)
    for (const s of c.stops) parts.push(stopText(s))
  }

  parts.push('## Room counts from the City’s surveys', 'series | date | rooms | buildings | source | note')
  for (const r of roomCounts)
    parts.push(`${r.series} | ${r.asOf} | ${r.approximate ? 'about ' : ''}${r.rooms} | ${r.buildings ?? ''} | ${roomSources[r.sourceId].title}, PDF page ${r.pdfPage} | ${r.note ?? ''}`)

  parts.push(
    '## The hotel list: the 143 buildings of the 2024 SRO Tenant Survey',
    'Columns: name | address | rooms | built (year on the lot’s property record; blank where none) | owner | run by | tenure | closed at survey | heritage | open by-law issues (one-day snapshot) | drawn on the map',
  )
  for (const h of hotelRows)
    parts.push([h.name, h.address, h.rooms, h.built ?? '', h.owner, h.operator, h.tenure, h.closed ? 'closed' : '', h.heritage, h.issues, h.drawn ? 'drawn' : 'not drawn'].join(' | '))

  parts.push('## Sources', 'id | title | author | year | what it is used for')
  for (const s of sources) parts.push(`${s.id} | ${s.title} | ${s.author} | ${s.year} | ${s.use}`)
  return parts.join('\n\n')
}

/** The ids a reply may cite, so anything else the model returns can be dropped. */
export const stopIds = story.flatMap((c) => c.stops.map((s) => s.id))
export const sourceIds = sources.map((s) => s.id)
export const hotelNames = hotelRows.map((h) => h.name)
