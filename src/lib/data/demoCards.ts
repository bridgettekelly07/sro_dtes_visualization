/**
 * Cards set aside from the story and kept for the demonstration of Add to the story (contributions.svelte.ts):
 * opening one of the examples there puts its card on the map at its year and place, drawn as the card itself
 * is drawn (its view, buildings, sites, routes and figure), marked as an addition. Neither is in the story
 * otherwise: 'Sold, and kept away' was taken out of chapter 3, and 'The march' is hidden (hiddenStops in stops.ts).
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
