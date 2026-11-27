/**
 * Asking the map: what goes to the model and what comes back.
 *
 * The model writes the words of an answer and says which cards and sources it rests on. It never supplies a
 * count or a list of buildings: for a question about which hotels match something, it returns a `filter`
 * over the columns of the hotel list, and the page applies that filter to the project's own data
 * (hotels.ts), so every building picked out and every figure shown comes from the record.
 */

export const OWNERS = ['Private', 'Government', 'Non-profit', 'Chinese Society'] as const
export const TENURES = ['market', 'nonmarket', 'not surveyed'] as const
export const HERITAGE = ['designated', 'registered', 'none'] as const

/** Conditions on the hotel list; a condition left null is not applied. All that are given must hold. */
export interface HotelFilter {
  /** A few words for the map's key, saying what the red buildings are. */
  label: string
  builtFrom: number | null
  builtTo: number | null
  owner: (typeof OWNERS)[number][] | null
  operator: (typeof OWNERS)[number][] | null
  tenure: (typeof TENURES)[number][] | null
  /** `registered`: on the heritage register, designated or not. `designated`: designated. `none`: not on it. */
  heritage: (typeof HERITAGE)[number] | null
  minRooms: number | null
  maxRooms: number | null
  /** At least this many open by-law issues on file. */
  minIssues: number | null
  /** True for buildings the survey found closed, false for those open. */
  closed: boolean | null
  /** Buildings asked for by name, exactly as the list spells them. */
  names: string[] | null
}

export interface AskReply {
  /** Two to four plain sentences, resting only on the record. */
  answer: string
  /** False when the record does not hold what was asked. */
  inRecord: boolean
  /** Ids of the cards the answer rests on, the most relevant first. */
  stops: string[]
  /** Ids of the sources the answer rests on. */
  sources: string[]
  filter: HotelFilter | null
  /** One building to go and stand in front of, by its name on the list. */
  hotel: string | null
}

export interface AskTurn {
  question: string
  answer: string
}

export interface AskRequest {
  question: string
  /** Earlier questions and answers of this visit, oldest first. */
  history?: AskTurn[]
}

const nullable = (schema: object) => ({ anyOf: [schema, { type: 'null' }] })
const list = (values: readonly string[]) => ({ type: 'array', items: { type: 'string', enum: [...values] } })

/** The reply's shape as a JSON schema, which the model's output is held to. */
export const replySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['answer', 'inRecord', 'stops', 'sources', 'filter', 'hotel'],
  properties: {
    answer: { type: 'string' },
    inRecord: { type: 'boolean' },
    stops: { type: 'array', items: { type: 'string' } },
    sources: { type: 'array', items: { type: 'string' } },
    hotel: nullable({ type: 'string' }),
    filter: nullable({
      type: 'object',
      additionalProperties: false,
      required: ['label', 'builtFrom', 'builtTo', 'owner', 'operator', 'tenure', 'heritage', 'minRooms', 'maxRooms', 'minIssues', 'closed', 'names'],
      properties: {
        label: { type: 'string' },
        builtFrom: nullable({ type: 'integer' }),
        builtTo: nullable({ type: 'integer' }),
        owner: nullable(list(OWNERS)),
        operator: nullable(list(OWNERS)),
        tenure: nullable(list(TENURES)),
        heritage: nullable({ type: 'string', enum: [...HERITAGE] }),
        minRooms: nullable({ type: 'integer' }),
        maxRooms: nullable({ type: 'integer' }),
        minIssues: nullable({ type: 'integer' }),
        closed: nullable({ type: 'boolean' }),
        names: nullable({ type: 'array', items: { type: 'string' } }),
      },
    }),
  },
} as const

// ---- A photograph placed on the map ----

/** A photograph a visitor has added: the image stays in their browser, and the year and place are as they give them. */
export interface PlacedPhoto {
  /** An object URL of the file, good only in this page. */
  url: string
  year: number
  lon: number
  lat: number
  /** The compass bearing the camera looked along (0 north, 90 east), where it is known. */
  bearing: number | null
}

/** What the map builds around a placed photograph, all of it from the project's own data. */
export interface PhotoContext {
  /** The card whose city the map shows: the latest at or before the photograph's year. */
  card: string
  cardYear: number
  /** How many of today's SRO hotels the property records have standing by the photograph's year. */
  standing: number
  /** The hotels in front of the camera, where its direction is known: standing by that year, and what each is now. */
  inView: { name: string; built: number; now: string; metres: number }[]
  /** Those within 200 m of the place, nearest first. */
  hotels: { name: string; built: number; metres: number }[]
  /** The other cards nearest in time. */
  cards: string[]
  /** Hotels within 400 m that have a side story, each with the card it is told from. */
  tales: { name: string; span: [number, number]; metres: number; card: string }[]
}
