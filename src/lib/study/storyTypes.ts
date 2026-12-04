/** What goes between the page and the server when a place's storyline is drafted by a model (server/story.ts). */

/** What the page sends: the place as it was drawn, and what was read from the photograph that led there. */
export interface StoryRequest {
  slug: string
  /** The place's name, and the fuller name OpenStreetMap's gazetteer found it under. */
  name: string
  found: string
  /** What the photograph was read as: the place in the model's words, its years, and the lines of evidence. */
  photo?: { placeName: string; years: string; evidence: string[] }
  /** What the researcher is looking for in the place, in their own words: the draft is researched around it, and says what it could not support. */
  looking?: string
}

/** What the model is held to. A point is tied to something the map names, by its id, or to nothing. */
export interface ModelStory {
  title: string
  text: string[]
  points: { label: string; kicker: string; title: string; text: string[]; feature: string | null; where: string; basis: string; sources: { title: string; url: string }[]; records: ModelRecord[]; scene: ModelScene }[]
  note: string
}
/**
 * How the map should draw the place at one point of a drafted storyline: the place as the pages say it stood
 * then. Everything is chosen from short lists, and things are named by what the map names; no coordinates.
 */
export interface DraftScene {
  /** Forest: over the whole map, over all but the ground built on by then, or not drawn. */
  forest: 'all' | 'around' | 'none'
  /** The map's areas and named buildings that stood by then, drawn solid; and those emptied or closed by then, drawn faint. */
  standing: string[]
  emptied: string[]
  /** Named buildings inside a standing area that were not built yet. */
  notYet: string[]
  /** Everything mapped outside the named areas (mostly later building): left out, faint or solid. */
  around: 'none' | 'faint' | 'solid'
  /** Roads: none yet, only those of the areas standing, or all. */
  roads: 'none' | 'built' | 'all'
  rail: boolean
  wharf: boolean
  /** Shacks or tents, as signs, about the point's place. */
  shacks: boolean
  /** What moves: people coming by boat, walking in along the line, gathered at the point, or leaving. */
  people: 'none' | 'boat' | 'walking' | 'gathered' | 'leaving'
  /** What the pages say that this rests on, and what is assumed. */
  note: string
}
export const FORESTS = ['all', 'around', 'none'] as const, AROUNDS = ['none', 'faint', 'solid'] as const, ROADS = ['none', 'built', 'all'] as const, PEOPLE = ['none', 'boat', 'walking', 'gathered', 'leaving'] as const
/** The scene as the model gives it: things by their ids in the list it was handed. */
export type ModelScene = Omit<DraftScene, 'standing' | 'emptied' | 'notYet'> & { standing: string[]; emptied: string[]; notYet: string[] }

/** A catalogue record the model found for a point: something an archive, museum or library holds. It has read the record, not the thing. */
export interface ModelRecord { title: string; date: string; holder: string; ref: string; kind: (typeof RECORD_KINDS)[number]; url: string; why: string }
export const RECORD_KINDS = ['photograph', 'recording', 'newspaper', 'document', 'book'] as const

/** A drafted storyline: the same shape as a hand-written one (PlaceStory in places.ts), with the archive records the model found for each point (their catalogue entries, not the things themselves). */
export interface DraftStory {
  city: string
  title: string
  text: string[]
  sources: { title: string; url: string }[]
  points: { id: string; label: string; gist: string; kicker: string; title: string; text: string[]; lon: number; lat: number; at: 'mapped' | 'described'; basis: string; sources: { title: string; url: string }[]; scene?: DraftScene }[]
  photos: never[]
  archives: (ModelRecord & { point: string })[]
  note: string
}

/** What the page gets back: a storyline in the form the hand-written ones have, marked as a draft. */
export interface StoryReply {
  story: DraftStory
  model: string
  drafted: string
  /** How many points the model wrote, and how many were dropped because no page it cited was one it had opened or found. */
  written: number
  dropped: number
  /** What the researcher asked the draft to look for, if anything. */
  looking?: string
}

const record = { type: 'object', additionalProperties: false, required: ['title', 'date', 'holder', 'ref', 'kind', 'url', 'why'], properties: { title: { type: 'string' }, date: { type: 'string' }, holder: { type: 'string' }, ref: { type: 'string' }, kind: { type: 'string', enum: [...RECORD_KINDS] }, url: { type: 'string' }, why: { type: 'string' } } }
const ids = { type: 'array', items: { type: 'string' } }
const sceneSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['forest', 'standing', 'emptied', 'notYet', 'around', 'roads', 'rail', 'wharf', 'shacks', 'people', 'note'],
  properties: { forest: { type: 'string', enum: [...FORESTS] }, standing: ids, emptied: ids, notYet: ids, around: { type: 'string', enum: [...AROUNDS] }, roads: { type: 'string', enum: [...ROADS] }, rail: { type: 'boolean' }, wharf: { type: 'boolean' }, shacks: { type: 'boolean' }, people: { type: 'string', enum: [...PEOPLE] }, note: { type: 'string' } },
}
const source = { type: 'object', additionalProperties: false, required: ['title', 'url'], properties: { title: { type: 'string' }, url: { type: 'string' } } }
export const storySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'text', 'points', 'note'],
  properties: {
    title: { type: 'string' },
    text: { type: 'array', items: { type: 'string' } },
    points: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['label', 'kicker', 'title', 'text', 'feature', 'where', 'basis', 'sources', 'records', 'scene'],
        properties: {
          label: { type: 'string' },
          kicker: { type: 'string' },
          title: { type: 'string' },
          text: { type: 'array', items: { type: 'string' } },
          feature: { anyOf: [{ type: 'string' }, { type: 'null' }] },
          where: { type: 'string' },
          basis: { type: 'string' },
          sources: { type: 'array', items: source },
          records: { type: 'array', items: record },
          scene: sceneSchema,
        },
      },
    },
    note: { type: 'string' },
  },
}
