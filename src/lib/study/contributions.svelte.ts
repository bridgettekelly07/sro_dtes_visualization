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
  /** For an example made from a card set aside from the story: that card, by its key in demoCards.ts. Its card is
   * drawn as that card is (its view, buildings, sites, routes and figure) rather than as a pin at its place. */
  becomes?: string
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

/**
 * The examples offered in Add to the story: two cards the project wrote, reviewed against their sources, and set
 * aside from the story (demoCards.ts). Each is put in as a story would be, by the project and marked as an example,
 * beside the card of the story it follows on from. None is in the story until a visitor opens it, and it is
 * shown for that visit only.
 */
export const demos: Contribution[] = [
  {
    id: 'example-dispossession',
    becomes: 'dispossession',
    kind: 'story',
    card: 'uprooting',
    text: "The removal is not the end of it. The Custodian of Enemy Property holds the homes, shops and boats left behind. On 23 January 1943 an order-in-council permits their sale, and they are sold without their owners' consent, usually for a fraction of their worth. The money is used to pay for the owners' own confinement.\n\nThe ban on returning to the coast holds until 1 April 1949, four years after the war. By then there is little to come back to. Only a small trickle returns, and Powell Street is not resettled.",
    image: '',
    title: 'Sold, and kept away',
    when: '1943 to 1949',
    year: 1943,
    lon: -123.0938,
    lat: 49.2832,
    place: 'Powell Street (Paueru Gai)',
    note: 'An example of an addition: a card the project wrote and set aside from the story, put in beside the card it carries on from. The map draws Paueru Gai as that card leaves it, its buildings standing but not returned to.',
    by: 'The project',
    credit: "Patricia E. Roy, The Re-creation of Vancouver's Japanese Community, 1945-2008 (2008)",
    url: 'https://www.erudit.org/en/journals/jcha/2008-v19-n2-jcha3329/037751ar/',
    added: '2026-12-07',
    read: 'hand',
    example: true,
  },
  {
    id: 'example-march',
    becomes: 'march',
    kind: 'story',
    card: 'evictions',
    text: "Cheryl Ann Joe, 26, of the shíshálh Nation, a mother of three, is murdered on 20 January 1992. On 14 February her mother Linda and several dozen others gather in the parking lot off Powell Street where she was found, to remember her.\n\nIt becomes the Women's Memorial March, walked every 14 February for missing and murdered Indigenous women and girls: from the Carnegie, to a healing circle in Oppenheimer Park, to a feast at the Japanese Language Hall. Up to 7,000 people walk it, and more than 970 names have been added to its list.",
    image: '',
    title: 'The march',
    when: '14 February 1992',
    year: 1992,
    lon: -123.0967,
    lat: 49.2825,
    place: 'From the Carnegie to the Japanese Language Hall',
    note: "An example of an addition: a card the project wrote and set aside from the story, as it does not bear on the hotels. The map draws the march's three known places, joined in order along the streets.",
    by: 'The project',
    credit: "Heather Conn, Women's Memorial March, The Canadian Encyclopedia (2020)",
    url: 'https://thecanadianencyclopedia.ca/en/article/women-s-memorial-march',
    added: '2026-12-07',
    read: 'hand',
    example: true,
  },
]

export const shared = $state<{ mine: Contribution[]; shown: string[] }>({ mine: load(), shown: [] })
/** Put an example in the story for this visit, or take it out again. */
export const showExample = (id: string) => { if (!shared.shown.includes(id)) shared.shown = [...shared.shown, id] }
export const hideExample = (id: string) => { shared.shown = shared.shown.filter((q) => q !== id) }
/** Every contribution shown in the story: the visitor's own, and the project's examples when they are shown. */
export const everything = () => [
  ...(SHOW_EXAMPLES ? examples : []),
  ...demos.filter((d) => shared.shown.includes(d.id)),
  ...shared.mine,
]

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
