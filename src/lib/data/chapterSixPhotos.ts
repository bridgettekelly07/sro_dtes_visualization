/**
 * Photographs for the cards of chapter 6, by stop id. All are freely licensed files on Wikimedia
 * Commons, converted to greyscale here (the licences allow adaptation; those marked BY-SA
 * ask that the adapted file be shared on the same terms; one is in the public domain). They are later photographs of the
 * places, not of the events on the cards. Kept apart from chapterSix.ts so that the photographs can
 * change without touching the map.
 */
import type { Photo } from './stops'

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`

export const chapterSixPhotos: Record<string, Photo[]> = {
  'memorial-march': [
    {
      file: 'chapter-6/womens-memorial-march-2010_commons-kim-kim.jpg',
      title: "The 19th annual Women's Memorial March, Vancouver",
      date: '14 February 2010',
      alt: 'Seen from behind, a woman in a wheelchair and a standing woman, both in dark button blankets and headbands, among marchers in the street.',
      credit: 'kim kim, CC BY 2.0',
      ref: 'Wikimedia Commons',
      recordUrl: commons("19th_Annual_Women's_Memorial_March,_Vancouver_(4361313177).jpg"),
      sourceId: 'commons-memorial-march-2010',
    },
  ],
  // the photograph of the empty store, on the card of the squat since the card of its closing was folded in
  woodsquat: [
    {
      file: 'chapter-6/woodwards-empty-2005_commons-zhatt.jpg',
      title: "The Woodward's building, empty",
      date: '28 June 2005',
      alt: 'From the street, under trolley wires, a pale department store of several storeys with its name faded across the front and a lattice tower carrying a large letter W on the roof.',
      credit: 'Zhatt, public domain',
      ref: 'Wikimedia Commons',
      recordUrl: commons("Vancouver_Woodward's_2005.jpg"),
      sourceId: 'commons-woodwards-2005',
    },
  ],
}
