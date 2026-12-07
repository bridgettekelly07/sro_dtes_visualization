/**
 * Archival photographs for the cards of chapter 4, by stop id. Nearly every City of Vancouver
 * Archives photograph of 1950-1972 is marked "Under copyright" on its record, so the cards use
 * older photographs where the record is marked "Copyright status: Public domain", and say so in
 * the note. Follows chapterThreePhotos.ts. Kept apart from chapterFour.ts so that the photographs
 * can change without touching the map.
 */
import type { Photo } from './stops'

const CVA = 'City of Vancouver Archives'
const record = (slug: string) => `https://searcharchives.vancouver.ca/${slug}`

export const chapterFourPhotos: Record<string, Photo[]> = {
  'rooms-become-homes': [
    {
      file: 'chapter-4/hastings-south-side-near-main-c1925_am54-str-n47-1.jpg',
      title: 'Hastings Street near Main',
      date: '1924 or 1925',
      alt: 'A brick street with streetcar rails. On the left, the stone corner of the Carnegie Library; behind it a six-storey brick building lettered The Molsons Bank, with a small Graycourt sign; beyond, the taller Hotel Regent with a large painted sign reading Hotel Regent, Tourists Headquarters, and early motor cars parked at the kerb.',
      note: 'The Molsons Bank, the Graycourt and the Hotel Regent, some twenty years before this card; no public-domain photograph of the 1940s has been found.',
      credit: CVA,
      ref: 'AM54-S4-: Str N47.1',
      recordUrl: record('hotels-on-south-side-of-hastings-street-near-main-street'),
      sourceId: 'cva-am54-str-n47-1',
    },
  ],
  // the Carnegie and City Hall, on the card the library's move was folded into
  rails: [
    {
      file: 'chapter-4/carnegie-and-city-hall-1910s_cva-677-655.jpg',
      title: 'The Carnegie Library and City Hall, Main and Hastings',
      date: '1910s',
      alt: 'The domed stone Carnegie Library on its corner, lettered Carnegie Public Library, with columns at the entrance; to its left the brick City Hall with two conical turrets, iron railings around the stairs to the underground washrooms, a streetcar at the edge, and streetcar rails curving across the intersection.',
      note: 'Some forty years before the library left; no public-domain photograph of the 1950s has been found.',
      credit: CVA,
      ref: 'CVA 677-655',
      recordUrl: record('city-hall-and-carnegie-public-library-buildings-at-main-and-hastings-streets'),
      sourceId: 'cva-677-655',
    },
  ],
}
