/** What goes between the page and the server when a photograph is read by a model (server/study.ts). */

export const BEARINGS = [0, 45, 90, 135, 180, 225, 270, 315] as const
export const EVIDENCE_KINDS = ['read', 'seen', 'record', 'inferred'] as const
export const WHERES = ['district', 'place', 'elsewhere', 'unknown'] as const
export const SURENESS = ['high', 'medium', 'low'] as const

/** What the page sends: the photograph, made smaller in the browser first. */
export interface StudyRequest {
  /** The image, base64, with no data: prefix. */
  image: string
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp'
  /** What the visitor has of the archive's record, if anything: its caption, its reference, a link to it. */
  record?: string
}

/** An archive's record of the photograph: given by the visitor, or found by the model searching. */
export interface ArchiveRecord {
  from: 'given' | 'found'
  holder: string
  title: string
  date: string
  ref: string
  /** The record's address; kept only where the visitor gave it or the model's search really returned it. */
  url: string | null
}

/** What the model is held to. It names a place from the project's list; it never gives coordinates. */
export interface ModelReading {
  evidence: { text: string; kind: (typeof EVIDENCE_KINDS)[number] }[]
  yearFrom: number | null
  yearTo: number | null
  yearNote: string
  where: (typeof WHERES)[number]
  /** Where the model takes the photograph to be, in its own words. */
  placeName: string
  /** The id of the listed place nearest to where the camera stood; null where none fits. */
  anchor: string | null
  /** For a place not on the list: a name a gazetteer can look up, as exact as the evidence allows. */
  placeQuery: string | null
  /** The town or district that place is in, to fall back on. */
  placeArea: string | null
  archive: ArchiveRecord | null
  bearing: (typeof BEARINGS)[number] | null
  caution: string
  confidence: (typeof SURENESS)[number]
}

/** What the page gets back: the model's reading, with the place looked up in the project's own list. */
export interface StudyReply extends Omit<ModelReading, 'anchor'> {
  place: { lon: number; lat: number; label: string; place?: string } | null
  /** The model that read it, as the page names it. */
  model: string
  /** How many places the model had to choose from. */
  listed: number
}

const nullable = (schema: object) => ({ anyOf: [schema, { type: 'null' }] })
/** The reading's shape, as JSON Schema (the form Claude takes it). */
export const readingSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['evidence', 'archive', 'yearFrom', 'yearTo', 'yearNote', 'where', 'placeName', 'anchor', 'placeQuery', 'placeArea', 'bearing', 'caution', 'confidence'],
  properties: {
    evidence: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['text', 'kind'], properties: { text: { type: 'string' }, kind: { type: 'string', enum: [...EVIDENCE_KINDS] } } } },
    yearFrom: nullable({ type: 'integer' }),
    yearTo: nullable({ type: 'integer' }),
    yearNote: { type: 'string' },
    where: { type: 'string', enum: [...WHERES] },
    placeName: { type: 'string' },
    anchor: nullable({ type: 'string' }),
    placeQuery: nullable({ type: 'string' }),
    placeArea: nullable({ type: 'string' }),
    archive: nullable({
      type: 'object',
      additionalProperties: false,
      required: ['from', 'holder', 'title', 'date', 'ref', 'url'],
      properties: { from: { type: 'string', enum: ['given', 'found'] }, holder: { type: 'string' }, title: { type: 'string' }, date: { type: 'string' }, ref: { type: 'string' }, url: nullable({ type: 'string' }) },
    }),
    bearing: nullable({ type: 'integer', enum: [...BEARINGS] }),
    caution: { type: 'string' },
    confidence: { type: 'string', enum: [...SURENESS] },
  },
}
