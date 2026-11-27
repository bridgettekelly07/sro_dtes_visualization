/**
 * Two photographs to try the study with, each with a reading written ahead of time.
 *
 * The study is meant to have an AI model read a photograph a visitor adds: what signs say, what can be seen,
 * and from that where and when it was taken. No model is connected yet, so these two stand in for it. Their
 * readings are written by hand in the form a model would give one, and say only what is in the picture:
 *   - what is `read` is lettering that can be made out in the image;
 *   - what is `seen` is in the image;
 *   - what is `inferred` is a conclusion drawn from those.
 * The place, the direction and the date are not guesses: they are the City of Vancouver Archives' own, from
 * its title and date for each photograph (chapterTwoPhotos.ts).
 */
import { chapterTwoPhotos } from '../data/chapterTwoPhotos'
import districts from '../data/districts1907.json'
import type { Photo } from '../data/stops'

const corner = districts.corners as unknown as Record<string, [number, number]>
const photoOf = (file: string): Photo => Object.values(chapterTwoPhotos).flat().find((p) => p.file === file)!

export interface Reading {
  evidence: { text: string; kind: 'read' | 'seen' | 'inferred' }[]
  year: number
  /** How sure the date is, in the archive's words. */
  yearNote: string
  place: { lon: number; lat: number; label: string }
  /** The compass bearing the camera looks along. */
  bearing: number
  /** Anything in the reading that does not sit easily with the project's record. */
  caution?: string
}

export const samples: { photo: Photo; reading: Reading }[] = [
  {
    photo: photoOf('chapter-2/hastings-west-from-main-1912_sgn-1535.jpg'),
    reading: {
      evidence: [
        { text: 'A vertical sign and an awning on the left read "Hotel Regent".', kind: 'read' },
        { text: 'A sign over the awnings on the right reads "Hotel Balmoral".', kind: 'read' },
        { text: 'A painted sign further down the right side reads "Hotel Irving".', kind: 'read' },
        { text: 'Streetcar tracks and overhead wire run down the street; a streetcar is in the distance.', kind: 'seen' },
        { text: 'A motor car and a horse-drawn cart are both at the kerb; the lamps are clusters of globes.', kind: 'seen' },
        { text: 'The Regent and the Balmoral face each other across East Hastings just west of Main, so the camera is at Main Street looking west.', kind: 'inferred' },
      ],
      year: 1912,
      yearNote: 'The archive dates it "1912?".',
      place: { lon: corner.mainHastings[0], lat: corner.mainHastings[1], label: 'Hastings Street at Main Street' },
      bearing: 270,
      caution: 'The project’s source for the Regent gives 1913 for the building, a year after the archive’s tentative date for a photograph that shows its sign. One of the two is out by about a year; this is not settled here.',
    },
  },
  {
    photo: photoOf('chapter-2/hastings-west-from-carrall-c1907_str-p283.jpg'),
    reading: {
      evidence: [
        { text: 'Signs on the brick corner block at the right read "Palace".', kind: 'read' },
        { text: 'Tall telegraph poles with many cross-arms run down the middle of the view.', kind: 'seen' },
        { text: 'Streetcar tracks in an unpaved street; a horse-drawn wagon; women in long skirts and men in dark suits and hats.', kind: 'seen' },
        { text: 'Horse traffic, the dress and the unpaved street put it in the first decade of the 1900s.', kind: 'inferred' },
      ],
      year: 1907,
      yearNote: 'The archive gives the date only as about 1907.',
      place: { lon: corner.carrallHastings[0], lat: corner.carrallHastings[1], label: 'Hastings Street at Carrall Street' },
      bearing: 270,
      caution: 'A Palace Hotel is on today’s list at 35/37 West Hastings, a few doors west of this corner, with 1906 on its lot’s property record. Whether the sign in the picture is that hotel’s has not been checked.',
    },
  },
]
