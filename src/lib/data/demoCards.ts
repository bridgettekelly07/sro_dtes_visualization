/**
 * Cards set aside from the story and kept for Add to the story (contributions.svelte.ts). Neither is in the story
 * otherwise: 'Sold, and kept away' was taken out of chapter 3, and 'The march' is hidden (hiddenStops in stops.ts).
 *
 * A card listed in `setAside` can be brought back by what a visitor adds: the model that reads an addition is
 * given these cards beside the story's own (vite.config.ts), and where it says the addition belongs to one, the
 * addition's card is drawn as that card is (its view, buildings, sites, routes and figure, with its own words
 * under the visitor's), after the card of the story it follows on from. The examples once offered in the panel
 * (`demos` in contributions.svelte.ts) are no longer shown.
 */
import { dispossessionDemo } from './chapterThree'
import { chapterSix } from './chapterSix'
import type { MapChapter } from './stops'

type Stop = MapChapter['stops'][number]

const march = chapterSix.stops.find((s) => s.id === 'memorial-march')

export const demoCards: Record<string, Stop> = {
  dispossession: dispossessionDemo,
  ...(march ? { march } : {}),
}

/**
 * The set-aside cards an addition can bring back, by the card's own id: its key in demoCards, the card of the
 * story it stands after, and how the model is told of it (as a line of the story's cards is: chapter, dates, title).
 */
export const setAside: Record<string, { becomes: string; after: string; title: string; kicker: string; note: string }> = march
  ? {
      'memorial-march': {
        becomes: 'march',
        after: 'evictions',
        title: march.title,
        kicker: march.kicker ?? '',
        note: "Chapter 6, 14 February 1992 and every 14 February since: The march (the Women's Memorial March for missing and murdered Indigenous women and girls, from the Carnegie to Oppenheimer Park and the Japanese Language Hall; anything of the march in any year belongs here)",
      },
    }
  : {}
