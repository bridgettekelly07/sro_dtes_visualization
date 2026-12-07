/**
 * What people have added to the map of the Downtown Eastside: a photograph, a map, a document or a story each,
 * read (PhotoStudy.svelte), given a place and a year, and put on the story's own timeline. A contribution shows on the card whose time it
 * falls in, as a pin at its place while that card is told, and as a mark on the line of chapters.
 *
 * This is a first version. A contribution is kept in the browser it was made in and nowhere else, so each
 * visitor sees their own beside the examples the project ships (below). Nothing is sent anywhere. The shape is
 * the one a shared store would keep, so that one can be put behind `contribute` and `withdraw` later.
 *
 * Nothing added is checked by the project. Each says who gave it, in their words, and where a model read the
 * photograph it says so.
 */
import type { Kind } from './types'

export interface Contribution {
  id: string
  /** What it is: a photograph, a map, a document or a story. One added before kinds were kept is a photograph. */
  kind?: Kind
  /** The words, for a story or a text copied out: as the person adding them wrote them. */
  text?: string
  /** The card of the story it stands on, by id, where a model or the person chose one; otherwise it goes by its year. */
  card?: string
  /** What a model said it adds to the story, where one read it. */
  adds?: string
  /** The picture: a path under public/images/ for an example, or a small copy of the visitor's file as a data URL; empty for words. */
  image: string
  title: string
  /** The date as it is to be shown: a year, a span of years, or "Undated". */
  when: string
  /** The year it stands at on the timeline. */
  year: number
  lon: number
  lat: number
  /** Where it was taken, in words. */
  place: string
  /** What the person adding it says about it, in their own words. */
  note: string
  /** Who added it, as they gave it; empty where they gave no name. */
  by: string
  /** Whose the picture is and where it is held, as the person adding it gave it. */
  credit: string
  url?: string
  /** The day it was added. */
  added: string
  /** How its year and place were come by. */
  read: 'model' | 'hand'
  /** Shipped with the project to show what an addition looks like. */
  example?: boolean
}

const KEY = 'contributions-v1'
const load = (): Contribution[] => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

/**
 * Shipped with the project as examples of an addition. Each is a real photograph with its own credit, added by the
 * project and marked as an example; none is a resident's account. Set aside from the story for now (kept for a
 * demo): `everything()` leaves them out while SHOW_EXAMPLES is false, and setting it to true brings them back.
 */
const SHOW_EXAMPLES = false
export const examples: Contribution[] = [
  {
    id: 'example-woodwards-2006',
    image: 'chapter-6/woodwards-demolition-2006_commons-alpha.jpg',
    title: "Woodward's coming down",
    when: '2006',
    year: 2006,
    lon: -123.1081,
    lat: 49.2826,
    place: "Woodward's, Hastings and Abbott",
    note: 'An example of an addition: a photograph of the store’s demolition, placed on the block and at the year it was taken.',
    by: 'The project',
    credit: 'α (Vienna), CC BY 2.0, Wikimedia Commons',
    url: 'https://commons.wikimedia.org/wiki/File:Woodward%27s_building_demolition_Vancouver_2006.jpg',
    added: '2026-12-04',
    read: 'hand',
    example: true,
  },
]

export const shared = $state<{ mine: Contribution[] }>({ mine: load() })
/** Every contribution shown in the story: the visitor's own, and the project's examples when they are shown. */
export const everything = () => [...(SHOW_EXAMPLES ? examples : []), ...shared.mine]

/** Add a contribution, or change one already added. False if the browser has no room left to keep it. */
export function contribute(c: Contribution) {
  const next = [c, ...shared.mine.filter((q) => q.id !== c.id)]
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    return false
  }
  shared.mine = next
  return true
}
export function withdraw(id: string) {
  const next = shared.mine.filter((q) => q.id !== id)
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* kept for this visit only */ }
  shared.mine = next
}
/** The address of a contribution's picture. */
export const pictureOf = (c: Contribution) => (c.image.startsWith('data:') ? c.image : `${import.meta.env.BASE_URL}images/${c.image}`)
