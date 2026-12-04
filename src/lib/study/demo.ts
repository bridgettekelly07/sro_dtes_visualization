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
  evidence: { text: string; kind: 'read' | 'seen' | 'record' | 'inferred' }[]
  year: number
  /** How sure the date is, in the archive's words. */
  yearNote: string
  /** `place`: a place outside the Downtown Eastside with a map of its own (public/data/places), by its slug. */
  place: { lon: number; lat: number; label: string; place?: string }
  /** The compass bearing the camera looks along; null for a view from straight above. */
  bearing: number | null
  /** Anything in the reading that does not sit easily with the project's record. */
  caution?: string
}

// A third photograph, of a place outside the Downtown Eastside, to try the study on a map drawn from open
// data (scripts/build-place.mjs). Its archive record has not been given: the credit is only what is stamped
// on the print, and its source and rights still need recording.
const ioco: { photo: Photo; reading: Reading } = {
  photo: {
    file: 'study/ioco-refinery.jpg',
    title: 'A refinery seen from its wharf',
    date: 'undated',
    alt: 'A timber wharf with a rail track runs to a shore of sheds, company houses on a cleared slope and oil tanks along the ridge, with painted signs for Polarine Motor Oil and Ioco Refinery.',
    credit: 'Stamped “Canadian Photo Co., Vancouver”',
    ref: 'archive record not yet given',
    recordUrl: '',
  },
  reading: {
    evidence: [
      { text: 'A board at the head of the wharf reads "Ioco Refinery".', kind: 'read' },
      { text: '"Polarine Motor Oil" is painted along the long shed and on a tank; other tanks read "The Imperial Oil Co", "Royalite Coal Oil" and "Premier Gasoline".', kind: 'read' },
      { text: 'A stamp at the lower right reads, as far as it can be made out, "Canadian Photo Co., Vancouver".', kind: 'read' },
      { text: 'A timber wharf with a rail track; a logged slope; a row of near-identical hipped-roof houses and one large half-timbered house; tanks and a smoking stack on the ridge; an incline straight up the hill at the right.', kind: 'seen' },
      { text: 'Ioco is the Imperial Oil refinery and its company townsite on the north shore of Burrard Inlet, near Port Moody. The camera is on the refinery’s wharf, looking to the shore.', kind: 'inferred' },
      { text: 'The houses look new and the slope freshly cleared, which suggests the early 1920s.', kind: 'inferred' },
    ],
    year: 1922,
    yearNote: 'No archive date is recorded for it here: about 1922 stands for "the early 1920s", an estimate that has not been checked against a source.',
    place: { lon: -122.87663, lat: 49.30032, label: 'the outer end of the pier at Ioco', place: 'ioco' },
    bearing: 0,
    caution: 'This place is outside the Downtown Eastside, and the project holds no research on it. The camera is put on the pier that OpenStreetMap shows at the refinery today, on the assumption that the wharf in the photograph stood where that one does; this has not been checked.',
  },
}

// The two Downtown Eastside photographs, with their readings, are kept but not offered for now: the study
// is being worked out on Ioco alone.
export const dtesSamples: { photo: Photo; reading: Reading }[] = [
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

// A photograph from a site history dossier (Kelly and Jumeau, "Underneath VanDusen Botanical Garden"), to try
// the study on a second place. The dossier captions it only "Vancouver Archives, 1980": its reference
// number and rights are not recorded, and still need tracing to its archive record.
const vandusen: { photo: Photo; reading: Reading } = {
  photo: {
    file: 'study/vandusen/garden-aerial-1980.jpg',
    title: 'A garden seen from the air',
    date: '1980',
    alt: 'A vertical aerial photograph: winding paths and three dark lakes among lawns and trees, a stepped complex of townhouses at the left, a row of houses along the top and a parking lot at the lower right.',
    credit: 'Vancouver Archives, as captioned in the dossier',
    ref: 'reference not recorded',
    recordUrl: '',
  },
  reading: {
    evidence: [
      { text: 'Taken looking straight down: there is no horizon, and roofs and tree crowns are seen from above.', kind: 'seen' },
      { text: 'Winding paths, three dark lakes with curving shores, open lawns and clumps of mature trees.', kind: 'seen' },
      { text: 'A stepped complex of flat-roofed townhouses at the left; a straight row of houses and a street along the top; a parking lot and low buildings at the lower right.', kind: 'seen' },
      { text: 'The lakes and paths are those of VanDusen Botanical Garden, with Shaughnessy Place at its west side and its entrance at 37th Avenue and Oak Street, so north is at the top.', kind: 'inferred' },
    ],
    year: 1980,
    yearNote: 'The year is the dossier’s caption; the photograph’s archive record has not been found.',
    place: { lon: -123.1329, lat: 49.2395, label: 'over VanDusen Botanical Garden', place: 'vandusen' },
    bearing: null,
    caution: 'A view from straight above has no direction to stand in, so the map opens from the south, above the garden.',
  },
}

/**
 * The photographs offered to try the study with. Ioco is kept above but not offered: its photograph is used to
 * try the model on instead, so that Ioco is read, mapped and its history drafted from nothing (it is on no list
 * the model is given, since the gazetteer takes its places from this one).
 */
export const samples: { photo: Photo; reading: Reading }[] = [vandusen]
export const heldBack = [ioco]

/**
 * A photograph a model has already been through, kept as it came out: its reading, the map drawn for it and
 * the site history drafted for it are files beside the place's map (public/data/places/<slug>.reading.json,
 * .story.json). It shows what the study does with a model connected, on a site that has none. Nothing in it
 * has been checked, and it says so wherever it is shown.
 */
export const prerun = [{ file: ioco.photo.file, title: ioco.photo.title, alt: ioco.photo.alt, credit: `${ioco.photo.credit}, ${ioco.photo.ref}`, slug: 'x-ioco-port-moody-metro-vancouver-regional-distric' }]
