<script lang="ts">
  /**
   * Adding to the story. A visitor adds one thing to the Downtown Eastside's story: an archival photograph, a
   * map, a document, or words of their own (a story, a memory, a text copied out). It is dropped anywhere on
   * the page, chosen, or written here.
   *
   * An AI model reads it (server/study.ts, reached at `endpoint`): what it is, what it adds, a range of years,
   * the id of a place on the project's own list (never coordinates), the card of the story it belongs beside
   * and, for a photograph, the way the camera looked. The story's own map then goes to the city of that year
   * and stands at that place, with the SRO hotels of that year in red (MapStory.svelte, placePhoto), and the
   * visitor confirms or changes the reading and adds the thing to the timeline (contributions.svelte.ts),
   * under their own name and marked as not checked. Everything read is kept under "How it was placed".
   *
   * Only the Downtown Eastside is told here. A thing the model takes to be of somewhere else is said to be so,
   * and can still be placed by hand if it belongs. (The maps of other places this panel once drew, PlaceMap.svelte,
   * are no longer reached: `placeEndpoint` and `storyEndpoint` are given empty.)
   * Where no model can be reached (no endpoint, or no key on the server) the thing stays in the browser and the
   * visitor is asked its year and place. The samples carry readings written ahead of time (demo.ts).
   */
  import { tick } from 'svelte'
  import { drawnHotels, nearestHotel } from '../ask/hotels'
  import type { PhotoContext, PlacedPhoto } from '../ask/types'
  import { dtesSamples as samples, prerun, type Reading } from './demo'
  import type { Kind, StudyReply } from './types'
  import type { StoryReply } from './storyTypes'
  import PlaceMap from './PlaceMap.svelte'
  import { placeStories, type PlaceStory } from './places'
  import { draftScene, placeScenes } from './scenes'
  import { contribute, demos, shared, showExample, withdraw } from './contributions.svelte'

  let {
    cards,
    onPickPlace,
    onPhoto,
    onPhotoClear,
    onCard,
    onHotel,
    onShowAdded,
    cardOfYear,
    endpoint = '',
    placeEndpoint = '',
    storyEndpoint = '',
  }: {
    /** Where a first site history of a place drawn on the spot is drafted by a model; empty where there is none. */
    storyEndpoint?: string
    /** Where a photograph is sent to be read by a model; empty where there is none. */
    endpoint?: string
    /** Where a place the project has no map of is drawn from open data; empty where that cannot be done. */
    placeEndpoint?: string
    /** Every card by id, to name the ones a photograph is near in time. */
    cards: Map<string, { title: string; kicker: string; chapter: number }>
    /** Wait for a click on the map and give back where it fell; the function returned stops waiting. */
    onPickPlace: (done: (at: { lon: number; lat: number }) => void) => () => void
    /** Build the map around a photograph, and say what is near it. */
    onPhoto: (photo: PlacedPhoto) => PhotoContext
    onPhotoClear: () => void
    onCard: (id: string) => void
    /** Go and stand in front of a hotel; false if it has no footprint to go to. */
    onHotel: (name: string) => boolean
    /** Go to a photograph just added to the story's timeline: its id, and the card it stands on. */
    onShowAdded?: (id: string) => void
    /** The card of the story a photograph of a given year is added to. */
    cardOfYear?: (year: number) => string
  } = $props()

  const WAYS = [
    { label: 'north', bearing: 0 },
    { label: 'north-east', bearing: 45 },
    { label: 'east', bearing: 90 },
    { label: 'south-east', bearing: 135 },
    { label: 'south', bearing: 180 },
    { label: 'south-west', bearing: 225 },
    { label: 'west', bearing: 270 },
    { label: 'north-west', bearing: 315 },
  ]
  const wayOf = (bearing: number | null) => WAYS.find((w) => w.bearing === bearing)?.label
  const KIND = { read: 'Read', seen: 'Seen', record: 'Record', inferred: 'Inferred' }
  type Line = { text: string; kind: keyof typeof KIND }

  let open = $state(false)
  // `add`: nothing in hand. `place`: the year and place are being given or changed. `map`: the map is built.
  let view = $state<'add' | 'reading' | 'drawing' | 'place' | 'map'>('add')
  // the photograph in hand: its image, a caption where it has one, and its reading where it has one
  let image = $state('')
  let caption = $state<{ title: string; credit: string; url: string } | null>(null)
  let reading = $state<Reading | null>(null)
  let ownFile = false
  // a model's reading of the visitor's photograph: all of it, whether or not it could be placed
  let ai = $state<StudyReply | null>(null)
  // why there is no reading: no model to ask, or the model failed
  let noModel = $state(false)
  let readFail = $state('')
  // what the visitor has of the archive's record, typed or pasted before the photograph is added
  let record = $state('')
  // words added in place of an image: a story, or a text copied out; `writing` is what is being typed
  let words = $state('')
  let writing = $state('')
  // what the thing in hand is, as the model read it or as it came
  const kind = $derived<Kind>(ai?.kind ?? (words ? 'story' : 'photograph'))
  const NAME: Record<Kind, string> = { photograph: 'photograph', map: 'map', document: 'document', story: 'story' }
  // a place the project had no map of, drawn on the spot: what the gazetteer found it as
  let made = $state<{ slug: string; name: string; found: string; under: string } | null>(null)
  let drawFail = $state('')
  // each photograph taken has a number, so a reading that comes back after another was taken is dropped
  let turn = 0
  // what was assumed so the map could be built without stopping to ask: no date read, or no place within the district
  let assumed = $state<string[]>([])
  let undated = $state(false)
  // The collection: every photograph of the visitor's own that reached the map is kept in this browser, with its
  // reading, so the photographs add up to an archive of their own, in order of date. Nothing is kept anywhere else.
  type Kept = { id: string; image: string; label: string; when: string; year: number; at: { lon: number; lat: number; label: string; place?: string }; bearing: number | null; ai: StudyReply | null; made: { slug: string; name: string; found: string; under: string } | null; undated: boolean; assumed: string[] }
  const SHELF = 'study-collection-v1'
  // those once studied on maps of other places are left out: only the Downtown Eastside is told here
  const shelved = (): Kept[] => { try { const list = JSON.parse(localStorage.getItem(SHELF) ?? '[]'); return Array.isArray(list) ? list.filter((c) => !c?.at?.place) : [] } catch { return [] } }
  let collection = $state<Kept[]>(shelved())
  const inOrder = $derived([...collection].sort((p, q) => p.year - q.year))
  // the photograph in hand, as the collection keeps it: its id there, and a small copy of the image
  let keptId = $state('')
  let small = ''
  function shelve(list: Kept[]) {
    // a browser keeps only a few megabytes: when it is full the oldest additions are let go until the rest fit
    for (let n = list.length; n >= 0; n--) {
      try { localStorage.setItem(SHELF, JSON.stringify(list.slice(0, n))); collection = list.slice(0, n); return } catch { /* full: try with one fewer */ }
    }
  }
  /** Keep the photograph in hand, as it now stands on the map. */
  function keep() {
    if (!keptId || !small || year == null || !at) return
    const entry: Kept = { id: keptId, image: small, label: at.label, when: undated ? 'Undated' : ai && year === reading?.year && ai.yearFrom != null ? span(ai) : `${year}`, year, at: { ...at }, bearing, ai: $state.snapshot(ai) as StudyReply | null, made: $state.snapshot(made), undated, assumed: [...assumed] }
    shelve([entry, ...$state.snapshot(collection).filter((c) => c.id !== keptId)] as Kept[])
  }
  function unkeep(id: string) {
    shelve(($state.snapshot(collection) as Kept[]).filter((c) => c.id !== id))
  }
  /** Take a photograph back out of the collection and build the map around it again, without reading it again. */
  function reopen(id: string) {
    const c = ($state.snapshot(collection) as Kept[]).find((k) => k.id === id)
    if (!c) return
    reset()
    image = c.image; small = c.image; keptId = c.id
    ai = c.ai; made = c.made; year = c.year; at = c.at; bearing = c.bearing; undated = c.undated; assumed = c.assumed ?? []
    if (ai) reading = { evidence: ai.evidence, year: c.year, yearNote: ai.yearNote, place: c.at, bearing: c.bearing, caution: ai.caution || undefined }
    open = true
    build()
    if (made && storyEndpoint) void draftStory(turn)
  }
  /** The photographs either side of the one in hand, by date. */
  const beside = $derived.by(() => {
    const k = inOrder.findIndex((c) => c.id === keptId)
    return k < 0 ? null : { n: k + 1, before: inOrder[k - 1] ?? null, after: inOrder[k + 1] ?? null }
  })
  // the middle of the Downtown Eastside, where a photograph the model takes to be in the district but cannot place is put
  const MIDDLE = { lon: -123.0997, lat: 49.2813, label: 'somewhere in the Downtown Eastside (put at Main and Hastings)' }
  let year = $state<number | null>(null)
  let at = $state<{ lon: number; lat: number; label: string; place?: string } | null>(null)
  let bearing = $state<number | null>(null)
  let picking = $state(false)
  let stopPicking: (() => void) | null = null
  // what the map has been built into: the story's own map with what is near, or a place of its own
  let context = $state<PhotoContext | null>(null)
  let elsewhere = $state<{ slug: string; photo: PlacedPhoto } | null>(null)
  // the point chosen on a place's map
  let chosen = $state<string | null>(null)
  // a place's storyline: written by hand for the places the project has researched (places.ts), or, for a place
  // drawn on the spot, a first draft by the model (server/story.ts), marked as one wherever it shows
  let draft = $state<StoryReply | null>(null)
  let drafting = $state(false)
  let draftFail = $state('')
  const story = $derived(elsewhere ? (placeStories[elsewhere.slug] ?? (draft?.story as PlaceStory | undefined) ?? null) : null)
  const points = $derived(story?.points ?? [])
  // the place's own name and sources, once its map has loaded
  let placed = $state<{ name: string; retrieved: string; heritage: string | null; site: string | null; sources: string[] } | null>(null)
  let placeFail = $state('')
  const point = $derived(points.find((p) => p.id === chosen) ?? null)
  // what the place's map draws for the point chosen: the place as it stood then
  // a drafted point's scene is made once, so the map can tell one scene from another
  const drafted = $derived(new Map((draft?.story.points ?? []).filter((q) => q.scene).map((q) => [q.id, draftScene(q.scene!, q)])))
  const scene = $derived(elsewhere && chosen ? (placeScenes[elsewhere.slug]?.[chosen] ?? drafted.get(chosen) ?? null) : null)
  // what the archives hold on the point chosen
  const held = $derived(point && story ? story.archives.filter((a) => a.point === point.id) : [])
  const pictures = $derived(point && story ? story.photos.filter((a) => a.point === point.id) : [])
  const KINDS = { photograph: 'Photograph', recording: 'Recording', newspaper: 'Newspaper', document: 'Document', book: 'Book' }

  const yearOk = $derived(year != null && year >= 1860 && year <= new Date().getFullYear())
  const nice = (name: string) => name.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase())
  const base = `${import.meta.env.BASE_URL}images/`
  // a sample whose image is not in the project (one kept out of the repository) is left out
  let missing = $state<Record<string, boolean>>({})
  const changed = $derived(!!reading && (year !== reading.year || bearing !== reading.bearing || at?.lon !== reading.place.lon || at?.lat !== reading.place.lat))

  function reset() {
    giving = { title: '', note: '', by: '', credit: '' }
    giveFail = ''
    stopPicking?.()
    picking = false
    if (ownFile && image) URL.revokeObjectURL(image)
    image = ''
    words = ''
    caption = null
    reading = null
    ownFile = false
    ai = null
    noModel = false
    readFail = ''
    made = null
    assumed = []
    undated = false
    keptId = ''
    small = ''
    drawFail = ''
    draft = null
    looking = ''
    ahead = ''
    drafting = false
    draftFail = ''
    turn++
    year = null
    at = null
    bearing = null
    context = null
    elsewhere = null
    chosen = null
    placed = null
    placeFail = ''
    view = 'add'
    onPhotoClear()
  }
  /** Open the panel, from a card of the story that asks for a photograph. */
  export function openUp() {
    open = true
  }
  // ---- Adding the photograph in hand to the story's timeline (contributions.svelte.ts) ----
  // Only for a photograph placed in the Downtown Eastside. The visitor gives it a title and may say what it is
  // to them, who they are and whose the picture is; its year and place are the ones it stands at on the map.
  let giving = $state({ title: '', note: '', by: '', credit: '' })
  let giveFail = $state('')
  // the id it is added under: the photograph's own, so adding it again changes it
  const giveId = $derived(keptId ? `mine-${keptId}` : image ? `mine-${image.split('/').pop()}` : '')
  // the card the model chose for it holds while the year is the model's own; a year since changed goes by its date
  const homeId = $derived(ai?.card && cards.has(ai.card) && year === reading?.year ? ai.card : year != null && cardOfYear ? cardOfYear(year) : '')
  const given = $derived(shared.mine.find((c) => c.id === giveId) ?? null)
  // the card it is added to: the one whose dates take its year in
  const home = $derived(cards.get(homeId) ?? null)
  function give() {
    if (!context || year == null || !at || !giveId) return
    // a visitor's own file is kept as its small copy; a photograph of the project's is kept by its path
    const picture = words ? '' : small || (image.includes('/images/') ? image.slice(image.indexOf('/images/') + 8) : '')
    if (!picture && !words) { giveFail = 'The image is still being made ready. Try again in a moment.'; return }
    const title = giving.title.trim() || ai?.title || caption?.title || at.label
    const ok = contribute({
      id: giveId,
      kind,
      text: words || undefined,
      card: homeId || undefined,
      adds: ai?.adds || undefined,
      image: picture,
      title: title.charAt(0).toUpperCase() + title.slice(1),
      when: undated ? 'Undated' : ai && year === reading?.year && ai.yearFrom != null ? span(ai) : `${year}`,
      year,
      lon: at.lon,
      lat: at.lat,
      place: at.label,
      note: giving.note.trim(),
      by: giving.by.trim(),
      credit: giving.credit.trim() || caption?.credit || (ai?.archive ? `${ai.archive.holder}${ai.archive.ref ? `, ${ai.archive.ref}` : ''}` : ''),
      url: caption?.url || ai?.archive?.url || undefined,
      added: new Date().toISOString().slice(0, 10),
      read: ai ? 'model' : 'hand',
    })
    giveFail = ok ? '' : 'This browser has no room left to keep it. Take another photograph off the map, or out of your collection, and try again.'
  }
  // The circle at the head of the panel is the same button: it adds what is in hand, at whatever step that is.
  const headCan = $derived(view === 'add' ? writing.trim().length >= 20 : view === 'map' && !!context)
  function headAdd() {
    if (view === 'add') takeText()
    else if (given) seeGiven()
    else give()
  }
  /** Put one of the project's examples in the story, close the study, and go to its card. */
  async function openExample(id: string) {
    showExample(id)
    open = false
    await tick()
    onShowAdded?.(id)
  }
  /** Close the study and go to the photograph where it now stands in the story. */
  function seeGiven() {
    if (!given || !context) return
    const id = given.id
    reset()
    open = false
    onShowAdded?.(id)
  }

  /** Build the map around the photograph in hand. */
  function build() {
    if ((!image && !words) || !yearOk || !at || year == null) return
    stopPicking?.()
    picking = false
    chosen = null
    const photo = { url: image, year, lon: at.lon, lat: at.lat, bearing }
    if (at.place) {
      // outside the Downtown Eastside: the place has a map of its own, drawn from open data
      context = null
      elsewhere = { slug: at.place, photo }
    } else {
      elsewhere = null
      // the map goes to the place from above: what is added stands in the story, not behind its camera
      context = onPhoto({ ...photo, bearing: null })
    }
    view = 'map'
    keep()
  }
  function take(file: File | undefined) {
    if (!file || !file.type.startsWith('image/')) return
    reset()
    image = URL.createObjectURL(file)
    ownFile = true
    open = true
    // a small copy for the collection; it is kept once the photograph is on the map
    keptId = `${Date.now()}`
    const mine = turn
    void shrinkTo(file, 900, 0.8).then((u) => { if (mine === turn) { small = u; if (view === 'map') keep() } }).catch(() => {})
    if (!endpoint) {
      // no model to read it, so its year and place are asked for before the map is built
      noModel = true
      view = 'place'
      return
    }
    view = 'reading'
    void read(file, turn)
  }
  /** Take the words written or pasted in place of an image. */
  function takeText() {
    const said = writing.trim()
    if (said.length < 20) return
    reset()
    words = said
    writing = ''
    open = true
    keptId = `t${Date.now()}`
    if (!endpoint) { noModel = true; view = 'place'; return }
    view = 'reading'
    void read(null, turn)
  }
  /** The photograph as a JPEG no longer than 1568 px on its long side, base64: what a model reads well, and a small upload. */
  const shrink = async (file: File) => (await shrinkTo(file, 1568, 0.86)).split(',')[1]
  /** The photograph as a JPEG data URL no longer than `max` px on its long side. */
  async function shrinkTo(file: File, max: number, quality: number) {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    return canvas.toDataURL('image/jpeg', quality)
  }
  /** Have the model read the photograph, and build the map from the reading where it names a place and a date. */
  async function read(file: File | null, mine: number) {
    let reply: StudyReply
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(file ? { image: await shrink(file), mediaType: 'image/jpeg' } : { text: words }), record: record.trim() || undefined }) })
      const body = await response.json().catch(() => null)
      if (mine !== turn) return
      if (response.status === 503) { noModel = true; view = 'place'; return }
      if (!response.ok || !body) { readFail = body?.error ?? 'It could not be read.'; view = 'place'; return }
      reply = body as StudyReply
    } catch {
      if (mine !== turn) return
      readFail = 'The model could not be reached.'
      view = 'place'
      return
    }
    ai = reply
    // the map is drawn at one year: the middle of the range the model gave
    year = reply.yearFrom != null && reply.yearTo != null ? Math.round((reply.yearFrom + reply.yearTo) / 2) : null
    bearing = reply.bearing
    at = reply.place
    record = ''
    if (!at && reply.where === 'elsewhere' && reply.placeQuery && placeEndpoint) {
      // a place the project has no map of: it is looked up in OpenStreetMap's gazetteer and drawn from open data
      view = 'drawing'
      try {
        const response = await fetch(placeEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: reply.placeQuery, area: reply.placeArea }) })
        const body = await response.json().catch(() => null)
        if (mine !== turn) return
        if (response.ok && body) {
          made = body
          at = { lon: body.lon, lat: body.lat, label: body.name, place: body.slug }
        } else drawFail = body?.error ?? 'The map of this place could not be drawn.'
      } catch {
        if (mine !== turn) return
        drawFail = 'The map of this place could not be drawn.'
      }
    }
    // The map is built without stopping to ask wherever something honest can be drawn: an undated photograph
    // on the place as it is today, one the model takes to be in the district but cannot place at its middle.
    // What was assumed is said beside the photograph, and the year and place can be changed.
    if (!at && reply.where === 'district') {
      at = MIDDLE
      assumed = [...assumed, 'The model takes this to be in the Downtown Eastside but could not say where, so the camera is put at Main and Hastings, the middle of the district.']
    }
    if (at && year == null) {
      year = new Date().getFullYear()
      undated = true
      assumed = [...assumed, 'No date could be read from it or its record, so the map shows the place as it is today.']
    }
    if (at && year != null) {
      reading = { evidence: reply.evidence, year, yearNote: reply.yearNote, place: at, bearing: reply.bearing, caution: reply.caution || undefined }
      build()
    } else view = 'place'
    if (made && storyEndpoint) void draftStory(mine)
  }
  /** Have the model draft a first site history of the place just drawn. The map is already up; the storyline joins it when it comes. */
  /** What the researcher is looking for in the place: given to the model when a history is drafted again. */
  let looking = $state('')
  async function draftStory(mine: number, again = false) {
    if (!made || !ai) return
    drafting = true
    draftFail = ''
    try {
      const response = await fetch(storyEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: made.slug, name: made.name, found: made.found, again, looking: again ? looking.trim() : '', photo: { placeName: ai.placeName, years: ai.yearFrom == null ? '' : span(ai), evidence: ai.evidence.map((e) => e.text) } }),
      })
      const body = await response.json().catch(() => null)
      if (mine !== turn) return
      if (response.ok && body) {
        chosen = null
        draft = body as StoryReply
        looking = draft.looking ?? looking
      } else draftFail = body?.error ?? 'The storyline could not be drafted.'
    } catch {
      if (mine !== turn) return
      draftFail = 'The model could not be reached.'
    }
    drafting = false
  }
  /** The years a card's dates name, shortly: "1986", or "1974–76". */
  const yearsOf = (kicker: string) => {
    const y = [...kicker.matchAll(/\b(1[89]\d\d|20\d\d)\b/g)].map((m) => m[1])
    return !y.length ? kicker : y[0] === y[y.length - 1] ? y[0] : `${y[0]}–${y[y.length - 1].slice(2)}`
  }
  const span = (r: StudyReply) => (r.yearFrom == null ? 'no date' : r.yearFrom === r.yearTo ? `${r.yearFrom}` : `${r.yearFrom} to ${r.yearTo}`)
  const SURE = { high: 'sure of the place', medium: 'fairly sure of the place', low: 'not sure of the place' }
  function trySample(k: number) {
    reset()
    const s = samples[k]
    image = base + s.photo.file
    caption = { title: `${s.photo.title}, ${s.photo.date}`, credit: `${s.photo.credit}, ${s.photo.ref}`, url: s.photo.recordUrl }
    reading = s.reading
    year = s.reading.year
    at = s.reading.place
    bearing = s.reading.bearing
    build()
  }
  /** A photograph a model went through ahead of time (demo.ts): its reading, its map and its drafted history are opened as they were kept, and nothing is sent anywhere. */
  let ahead = $state('')
  async function tryPrerun(k: number) {
    reset()
    const s = prerun[k], mine = turn, from = `${base.replace(/images\/$/, '')}data/places/${s.slug}`
    try {
      const [r, d] = await Promise.all([fetch(`${from}.reading.json`), fetch(`${from}.story.json`)])
      if (!r.ok || mine !== turn) return
      const c = (await r.json()) as Pick<Kept, 'year' | 'at' | 'bearing' | 'ai' | 'made' | 'undated' | 'assumed'> & { read: string }
      image = base + s.file
      caption = { title: s.title, credit: s.credit, url: '' }
      ai = c.ai; made = c.made; year = c.year; at = c.at; bearing = c.bearing; undated = c.undated; assumed = c.assumed ?? []
      if (ai) reading = { evidence: ai.evidence, year: c.year, yearNote: ai.yearNote, place: c.at, bearing: c.bearing, caution: ai.caution || undefined }
      ahead = c.read
      build()
      if (d.ok) { draft = (await d.json()) as StoryReply; looking = draft.looking ?? '' }
    } catch { /* the files are not there: the panel stays as it was */ }
  }
  // A photograph can be dropped anywhere on the page, whether or not the panel is open.
  let dragging = $state(false)
  const hasFile = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
  function dragOver(e: DragEvent) {
    if (!hasFile(e)) return
    e.preventDefault()
    dragging = true
  }
  function drop(e: DragEvent) {
    if (!hasFile(e)) return
    e.preventDefault()
    dragging = false
    take(e.dataTransfer?.files[0])
  }
  function pickOnMap() {
    if (picking) { stopPicking?.(); picking = false; return }
    picking = true
    stopPicking = onPickPlace((where) => {
      picking = false
      const near = nearestHotel(where)
      at = { ...where, label: near && near.metres <= 40 ? `at ${nice(near.name)}` : `${where.lat.toFixed(4)}° N, ${Math.abs(where.lon).toFixed(4)}° W${near ? `, ${near.metres} m from ${nice(near.name)}` : ''}` }
    })
  }
  function chooseHotel(name: string) {
    const h = drawnHotels.find((d) => d.name === name)
    if (h) at = { lon: h.lon, lat: h.lat, label: `at ${nice(h.name)}` }
  }
  /** Back to the year and place, to change them: a place's own map is put away so the story's map can be clicked. */
  function change() {
    elsewhere = null
    chosen = null
    view = 'place'
  }
</script>

{#snippet inHand(tall: string)}
  {#if words}
    <blockquote class="{tall} overflow-y-auto border-l-4 border-[#2f5d62] bg-[#2f5d62]/8 px-3 py-2 text-sm leading-relaxed whitespace-pre-line text-[var(--ink-2)]">{words}</blockquote>
  {:else}
    <img src={image} alt={caption?.title ?? 'What is being added'} class="{tall} w-full object-contain grayscale" />
  {/if}
{/snippet}

<!-- Where the thing added stands in the story, drawn: the card it goes on, the two before and the two after, on one line -->
{#snippet placedOn()}
  {@const all = [...cards.entries()]}
  {@const h = all.findIndex(([id]) => id === homeId)}
  {#if h >= 0 && year != null}
    {@const from = Math.max(0, Math.min(h - 2, all.length - 5))}
    <div class="mt-3">
      <p class="font-display text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Where it stands in the story{#if home} · Chapter {home.chapter}{/if}</p>
      <ol class="relative mt-7 grid grid-cols-5">
        <li aria-hidden="true" class="absolute top-[5px] right-0 left-0 h-px bg-[#1f1f1f]/40"></li>
        {#each all.slice(from, from + 5) as [id, c] (id)}
          {@const here = id === homeId}
          <li class="relative flex flex-col items-center px-0.5 text-center">
            {#if here}
              <span class="font-display absolute -top-6 text-[10px] font-semibold tabular-nums text-[#2f5d62]">{undated ? 'undated' : year}</span>
              <span aria-hidden="true" class="absolute -top-[5px] h-5 w-5 rounded-full border-2 border-dotted border-[#2f5d62]"></span>
            {/if}
            <button type="button" onclick={() => onCard(id)} title="Go to this card" class="group flex cursor-pointer flex-col items-center">
              <span class="relative block h-[11px] w-[11px] rounded-full border border-[#1f1f1f] {here ? 'bg-[#2f5d62]' : 'bg-white group-hover:bg-[#1f1f1f]'}"></span>
              <span class="font-display mt-2 text-[9px] tabular-nums {here ? 'text-[var(--ink)]' : 'text-[var(--ink-3)]'}">{yearsOf(c.kicker)}</span>
              <span class="mt-0.5 text-[10px] leading-tight {here ? 'font-semibold text-[var(--ink)]' : 'text-[var(--ink-3)] group-hover:text-[var(--ink)]'}">{c.title}</span>
            </button>
          </li>
        {/each}
      </ol>
    </div>
  {/if}
{/snippet}

{#snippet record_of(r: StudyReply)}
  <p class="mt-2 border-l-2 border-[#8e4233] pl-2 text-xs leading-snug text-[var(--ink-2)]">
    {#if r.archive}
      <span class="font-display text-[10px] tracking-wide text-[var(--ink-3)] uppercase">{r.archive.from === 'given' ? 'The archive’s record, as you gave it' : 'An archive record found by searching'}</span><br />
      {r.archive.title}{r.archive.date ? `, ${r.archive.date}` : ''}. {#if r.archive.url}<a href={r.archive.url} target="_blank" rel="noreferrer" class="underline">{r.archive.holder}{r.archive.ref ? `, ${r.archive.ref}` : ''}</a>{:else}{r.archive.holder}{r.archive.ref ? `, ${r.archive.ref}` : ''}{/if}.
      {r.archive.from === 'found' ? ' Open it and compare before relying on it: the model judged it to be this photograph.' : ''}
    {:else}
      <span class="font-display text-[10px] tracking-wide text-[var(--ink-3)] uppercase">No archive record</span><br />
      None was given and the search found none it could match to this photograph, so the place and date rest on the picture alone.
    {/if}
  </p>
{/snippet}

{#snippet evidence(lines: Line[], caution: string)}
  <ul class="mt-2 space-y-1.5 text-xs leading-snug text-[var(--ink-2)]">
    {#each lines as e, n (n)}
      <li class="flex items-baseline gap-2">
        <span class="font-display w-14 shrink-0 text-[10px] tracking-wide uppercase {e.kind === 'inferred' ? 'text-[var(--ink-3)] italic' : 'text-[var(--ink)]'}">{KIND[e.kind]}</span>
        <span>{e.text}</span>
      </li>
    {/each}
  </ul>
  {#if caution}<p class="mt-2 border-l-2 border-[#1f1f1f] pl-2 text-xs leading-snug text-[var(--ink-2)]">{caution}</p>{/if}
{/snippet}

<svelte:window ondragover={dragOver} ondrop={drop} ondragleave={(e) => { if (!e.relatedTarget) dragging = false }} />

<!-- while a file is held over the page, the whole window says it can be let go -->
{#if dragging}
  <div class="pointer-events-none fixed inset-3 z-40 flex items-center justify-center border-2 border-dashed border-[#1f1f1f] bg-white/70">
    <p class="font-display text-sm tracking-wide text-[var(--ink)] uppercase">Drop it to add it to the story</p>
  </div>
{/if}

{#if elsewhere}
  <PlaceMap slug={elsewhere.slug} photo={elsewhere.photo} {points} selected={chosen} {scene} onPoint={(id) => { chosen = id; if (id) open = true }} onPlace={(p) => { if ('fail' in p) placeFail = p.fail; else placed = p }} moving={story?.moving} period={story?.period} focus={story?.focus} onBack={reset} />
{/if}

{#if !open}
  <button type="button" onclick={() => (open = true)} class="font-display pointer-events-auto fixed z-30 cursor-pointer bg-[#1f1f1f] px-4 py-2 text-xs tracking-wide text-white uppercase shadow-sm hover:bg-[#8e4233] {elsewhere ? 'top-5 right-5' : 'right-8 bottom-12'}">{elsewhere ? (story?.city ?? placed?.name ?? 'The place') : '◌ Add to the story'}</button>
{:else}
  <aside aria-label="Add to the story" class="pointer-events-auto fixed right-4 bottom-4 z-30 flex max-h-[88dvh] w-[calc(100vw-2rem)] max-w-md flex-col rounded-lg bg-white/95 shadow-sm backdrop-blur-sm">
    <header class="flex items-center justify-between px-5 pt-4">
      <p class="font-display text-xs tracking-wide text-[var(--ink-3)] uppercase">{#if elsewhere}<span class="font-semibold text-[var(--ink)]">{story?.city ?? placed?.name ?? ''}</span>{:else}<button type="button" onclick={headAdd} disabled={!headCan} title={headCan ? 'Add to the story' : ''} class="font-display inline-flex items-center gap-1.5 tracking-wide text-[#2f5d62] uppercase enabled:cursor-pointer enabled:hover:text-[var(--ink)]"><span aria-hidden="true" class="inline-block h-3.5 w-3.5 rounded-full border-[1.5px] border-dotted border-current {given ? 'bg-[#2f5d62]' : ''}"></span>Add to the story</button>{/if}</p>
      <button type="button" onclick={() => (open = false)} aria-label="Close" class="font-display cursor-pointer px-1 text-sm text-[var(--ink-3)] hover:text-[var(--ink)]">✕</button>
    </header>

    <div class="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-4" aria-live="polite">
      {#if view === 'add'}
        <p class="text-sm leading-relaxed text-[var(--ink-2)]">This map is a history still being gathered. Add what you hold of the Downtown Eastside: a photograph, a map, a page from an archive, or a story of your own.</p>
        <p class="font-display mt-4 border border-dashed border-[#2f5d62]/60 px-4 py-6 text-center text-xs tracking-wide text-[var(--ink-2)] uppercase">Drop a file</p>
        {#if endpoint}
          <label for="study-record" class="font-display mt-3 block text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Its record, if you have it</label>
          <textarea id="study-record" bind:value={record} rows="2" maxlength="2000" placeholder="Paste its caption, reference number or link before adding the image. Left empty, archives are searched for it." class="mt-1 w-full resize-y border border-black/20 bg-white px-2 py-1.5 text-xs leading-snug outline-none placeholder:text-[var(--ink-3)] focus:border-[#2f5d62]"></textarea>
        {/if}

        <label for="study-words" class="font-display mt-4 block text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Or tell it in words</label>
        <textarea id="study-words" bind:value={writing} rows="4" maxlength="8000" placeholder="A story of your own, a memory someone told you, or a passage copied from a newspaper, a report or a letter. Say where and when if you can." class="mt-1 w-full resize-y border border-black/20 bg-white px-2 py-1.5 text-sm leading-snug outline-none placeholder:text-xs placeholder:text-[var(--ink-3)] focus:border-[#2f5d62]"></textarea>
        <button type="button" onclick={takeText} disabled={writing.trim().length < 20} class="font-display mt-1.5 cursor-pointer bg-[#2f5d62] px-3 py-1.5 text-xs tracking-wide text-white uppercase hover:bg-[#1f1f1f] disabled:cursor-default disabled:opacity-40 disabled:hover:bg-[#2f5d62]">{endpoint ? 'Read it' : 'Place it'}</button>

        <p class="font-display mt-5 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Examples</p>
        <ul class="mt-2 space-y-1.5">
          {#each demos as d (d.id)}
            <li>
              <button type="button" onclick={() => openExample(d.id)} class="group flex w-full cursor-pointer items-start gap-2 text-left">
                <span aria-hidden="true" class="mt-1 inline-block h-3 w-3 shrink-0 rounded-full border-[1.5px] border-dotted border-[#2f5d62] {shared.shown.includes(d.id) ? 'bg-[#2f5d62]' : ''}"></span>
                <span class="min-w-0 text-xs leading-snug"><span class="font-display font-semibold tabular-nums text-[var(--ink)] group-hover:text-[#2f5d62]">{d.when}</span><span class="block text-[var(--ink-2)] group-hover:text-[var(--ink)]">{d.title} · {d.place}</span></span>
              </button>
            </li>
          {/each}
        </ul>
        <p class="mt-1.5 text-[10px] leading-snug text-[var(--ink-3)]">Two cards the project wrote and set aside from the story, put in as an addition would be: on the map at their year and place, beside the card they follow on from. Each stays for this visit only.</p>

        {#if collection.length}
          <p class="font-display mt-5 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">What you have read here <span class="tabular-nums">· {collection.length}</span></p>
          <ul class="mt-2 max-h-52 space-y-1.5 overflow-y-auto">
            {#each inOrder as c (c.id)}
              <li class="flex items-center gap-2">
                <button type="button" onclick={() => reopen(c.id)} title="Build the map around it again" class="group flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left">
                  <img src={c.image} alt="" class="h-10 w-14 shrink-0 object-cover grayscale group-hover:opacity-80" />
                  <span class="min-w-0 text-xs leading-snug"><span class="font-display font-semibold tabular-nums text-[var(--ink)]">{c.when}</span>{#if c.ai}<span class="font-display ml-1.5 text-[9px] tracking-wide text-[var(--ink-3)] uppercase">read by AI</span>{/if}<span class="block truncate text-[var(--ink-2)]">{c.label}</span></span>
                </button>
                <button type="button" onclick={() => unkeep(c.id)} aria-label="Take it out of the collection" title="Take it out of the collection" class="font-display cursor-pointer px-1 text-xs text-[var(--ink-3)] hover:text-[#8e4233]">✕</button>
              </li>
            {/each}
          </ul>
          <p class="mt-1.5 text-[10px] leading-snug text-[var(--ink-3)]">The images you have had read, in order of date, each with its reading. Kept in this browser only. Choose one to stand on the map there again, and to add it to the story.</p>
        {/if}

        <details class="mt-4 text-[10px] leading-snug text-[var(--ink-3)]">
          <summary class="font-display cursor-pointer tracking-widest uppercase">How this works</summary>
        {#if endpoint}
          <p class="mt-1.5">What you add is sent to an AI model to be read: what it is, what its lettering or its words say, and what an archive’s record says of it, given by you or searched for. This site’s server keeps no copy. The model’s provider handles it under its own terms. The model never gives coordinates: it chooses a place from the project’s own list of corners, landmarks and hotels, and a card from the story. Its reading is shown in full, unchecked, and nothing goes on the timeline until you add it.</p>
        {:else}
          <p class="mt-1.5">No AI model is connected here, so nothing you add is read or sent anywhere: you are asked its year and place.</p>
        {/if}
        </details>
      {:else if view === 'reading'}
        {@render inHand('max-h-48')}
        <p class="font-display mt-3 animate-pulse text-xs tracking-wide text-[#2f5d62] uppercase">Reading it…</p>
        <p class="mt-1 text-xs leading-snug text-[var(--ink-3)]">{#if words}An AI model is reading your words for the places and dates they name, and for the part of the story they belong beside. Your words are not changed.{:else}An AI model is looking at what this is, its lettering, its buildings and the lie of the street, {record.trim() ? 'and checking them against the record you gave' : 'and searching archives for its record'}. This can take a minute or two.{/if}</p>
        <button type="button" onclick={reset} class="font-display mt-4 cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Stop</button>
      {:else if view === 'drawing'}
        <img src={image} alt="The photograph read" class="max-h-48 w-full object-contain grayscale" />
        <p class="font-display mt-3 animate-pulse text-xs tracking-wide text-[var(--ink-2)] uppercase">Drawing a map of the place…</p>
        <p class="mt-1 text-xs leading-snug text-[var(--ink-3)]">The model takes this to be {ai?.placeName || ai?.placeQuery}. The project has no map of it, so one is being drawn from OpenStreetMap and open terrain data: the place as it is mapped today.</p>
        <button type="button" onclick={reset} class="font-display mt-4 cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Stop</button>
      {:else if view === 'place'}
        {@render inHand('max-h-48')}
        {#if ai && !reading}
          <!-- read, but not placed: what the model made of it, and what is still wanted -->
          <p class="mt-3 border-l-2 border-[#1f1f1f] pl-2 text-xs leading-snug text-[var(--ink-2)]">
            The model read this {NAME[ai.kind]} but {at ? 'could not date it' : ai.where === 'elsewhere' ? 'takes it to be of somewhere outside the Downtown Eastside' : 'could not put it at any place on the map'}{ai.placeName ? `: ${ai.placeName}` : ''}{ai.yearFrom != null ? ` (${span(ai)})` : ''}. {ai.where === 'elsewhere' && !at ? 'This map tells the Downtown Eastside only. If it does belong to it, say where.' : `Give ${at ? 'the year' : 'the place'} yourself if you know it.`}
          </p>
          {#if ai.adds}<p class="mt-2 text-xs leading-snug text-[var(--ink-2)]">{ai.adds}</p>{/if}
          {@render record_of(ai)}
          {@render evidence(ai.evidence, ai.caution)}
        {:else if readFail}
          <p class="mt-3 border-l-2 border-[#8e4233] pl-2 text-xs leading-snug text-[var(--ink-2)]">{readFail} Nothing was read from it. Say when and where it belongs, and the map goes there.</p>
        {:else if !reading}
          <p class="mt-3 border-l-2 border-[#1f1f1f] pl-2 text-xs leading-snug text-[var(--ink-2)]">No AI model is connected, so nothing has been read from it. Say when and where it belongs, and the map goes there.</p>
        {/if}
        <div class="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-xs">
          <label for="study-year" class="text-[var(--ink-3)]">Year</label>
          <input id="study-year" type="number" min="1860" max={new Date().getFullYear()} bind:value={year} placeholder="e.g. 1912" class="w-24 border border-black/20 bg-white px-2 py-1 text-sm tabular-nums outline-none focus:border-[#8e4233]" />

          <span class="text-[var(--ink-3)]">Place</span>
          <div>
            <p class="text-[var(--ink)]">{at ? at.label : 'Not given yet'}</p>
            <div class="mt-1 flex flex-wrap items-center gap-2">
              <button type="button" onclick={pickOnMap} class="font-display cursor-pointer border px-2 py-1 text-[10px] tracking-wide uppercase {picking ? 'border-[#8e4233] bg-[#8e4233] text-white' : 'border-black/30 text-[var(--ink-2)]'}">{picking ? 'Now click the map…' : 'Click the map'}</button>
              <select aria-label="Or choose a hotel" onchange={(e) => chooseHotel(e.currentTarget.value)} class="min-w-0 flex-1 border border-black/20 bg-white px-1 py-1 text-xs">
                <option value="">or choose a hotel</option>
                {#each drawnHotels as h (h.name)}
                  <option value={h.name}>{nice(h.name)}</option>
                {/each}
              </select>
            </div>
          </div>

          <label for="study-way" class="text-[var(--ink-3)]">Looking</label>
          <select id="study-way" value={bearing == null ? '' : String(bearing)} onchange={(e) => (bearing = e.currentTarget.value === '' ? null : Number(e.currentTarget.value))} class="w-40 border border-black/20 bg-white px-1 py-1 text-xs">
            <option value="">not known</option>
            {#each WAYS as w (w.bearing)}
              <option value={String(w.bearing)}>{w.label}</option>
            {/each}
          </select>
        </div>
        <p class="mt-2 text-[10px] leading-snug text-[var(--ink-3)]">Only the Downtown Eastside can be clicked: it is the place this map tells.</p>
        <div class="mt-4 flex items-center gap-3">
          <button type="button" onclick={build} disabled={!yearOk || !at} class="font-display cursor-pointer bg-[#1f1f1f] px-3 py-1.5 text-xs tracking-wide text-white uppercase disabled:cursor-default disabled:opacity-40">Go there on the map</button>
          <button type="button" onclick={reset} class="font-display cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Start again</button>
        </div>
      {:else if year != null && at}
        {@render inHand(point ? 'max-h-20' : 'max-h-44')}
        {#if ai?.title && !elsewhere}<p class="font-display mt-2 text-base font-semibold tracking-tight">{ai.title} <span class="ml-1 align-middle text-[9px] font-normal tracking-widest text-[var(--ink-3)] uppercase">{NAME[kind]}</span></p>{/if}
        <p class="font-display mt-2 text-sm font-semibold tabular-nums">{undated ? 'Undated' : ai && reading && year === reading.year && ai.yearFrom != null && ai.yearFrom !== ai.yearTo ? span(ai) : `${elsewhere ? 'About ' : ''}${year}`} · {at.label}{#if wayOf(bearing)}, looking {wayOf(bearing)}{/if}</p>
        {#if !point}
          {#each assumed as line (line)}
            <p class="mt-1.5 border-l-2 border-[#8e4233] pl-2 text-xs leading-snug text-[var(--ink-2)]">{line} <button type="button" onclick={change} class="cursor-pointer underline">Change it</button></p>
          {/each}
        {#if caption}
            <p class="mt-0.5 text-[11px] leading-snug text-[var(--ink-3)]">{caption.title}. {#if caption.url}<a href={caption.url} target="_blank" rel="noreferrer" class="underline">{caption.credit}</a>{:else}{caption.credit}.{/if}</p>
          {/if}

          {#if context}{@render placedOn()}{/if}

          <!-- how it came to be where it is: the reading in full, folded away -->
          <details class="mt-2 text-xs leading-snug text-[var(--ink-2)]">
            <summary class="font-display cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase">The reading in full {#if ai}<span class="ml-1 bg-[#1f1f1f] px-1.5 py-0.5 text-white">Read by AI</span>{:else if reading}<span class="ml-1 bg-[#1f1f1f] px-1.5 py-0.5 text-white">Demo</span>{/if}</summary>
            {#if ai}
              {@render record_of(ai)}
              {@render evidence(ai.evidence, ai.caution)}
              <p class="mt-2 text-[10px] text-[var(--ink-3)]">
                Read from the {NAME[ai.kind]} by {ai.model}, an AI model, which was {SURE[ai.confidence]}{ai.placeName ? ` (“${ai.placeName}”)` : ''}.
                {#if made}
                  The place is not on the project’s list, so the model named it (“{made.under}”) and OpenStreetMap’s gazetteer found it as “{made.found}”. The camera is put at that point, which is the gazetteer’s and not where the camera is known to have stood. The map around it was drawn just now from open data, and shows the place as it is mapped today, not as it was.
                {:else}
                  It chose {ai.place ? 'this place' : 'no place'} from the project’s list of {ai.listed} corners, landmarks and hotels; where the camera is put is that place’s position in the project’s data, not a position the model gave.
                {/if}
                {#if ai.yearFrom != null}It dated it {span(ai)}{ai.yearFrom !== ai.yearTo ? `; the map is drawn at ${year}` : ''}. {ai.yearNote}{/if}
                None of this is checked against an archive.{changed || !reading ? ' You have since changed or given some of it.' : ''}
              </p>
            {:else if reading}
              {@render evidence(reading.evidence, reading.caution ?? '')}
              <p class="mt-2 text-[10px] text-[var(--ink-3)]">This reading was written ahead of time in the form an AI model would give it. {reading.place.place ? 'Its place, direction and date are not confirmed by an archive.' : 'The place, direction and date are the archive’s own.'} {reading.yearNote}{changed ? ' You have since changed them.' : ''}</p>
            {:else}
              <p class="mt-2">Nothing was read from it: its year and place are as you gave them, and are not checked.</p>
            {/if}
            <button type="button" onclick={change} class="font-display mt-2 cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Change the year or place</button>
          </details>
        {/if}

        {#if elsewhere}
          <!-- a place of its own: its name, the argument its map makes, the points picked out, and the account of the one chosen -->
          {#if placeFail}<p class="mt-3 text-sm text-[#8e4233]">{placeFail}</p>{/if}
          {#if !story && placed}
            <h2 class="font-display mt-4 text-2xl font-semibold tracking-tight">{placed.name}</h2>
            <p class="mt-2 text-sm leading-relaxed text-[var(--ink-2)]">This map was drawn just now from open data, around the point OpenStreetMap gives for the place the photograph was read as. It shows what is mapped there today. The project holds no research on this place.</p>
            {#if drafting}
              <p class="font-display mt-3 animate-pulse text-xs tracking-wide text-[var(--ink-2)] uppercase">Drafting a site history…</p>
              <p class="mt-1 text-xs leading-snug text-[var(--ink-3)]">The model is searching archives, museums and local histories for this place, and tying what it finds to the things this map names. This can take two or three minutes. The map is yours to move meanwhile.</p>
            {:else if draftFail}
              <p class="mt-3 border-l-2 border-[#8e4233] pl-2 text-xs leading-snug text-[var(--ink-2)]">{draftFail} There is no storyline to follow. <button type="button" onclick={() => draftStory(turn)} class="cursor-pointer underline">Try again</button></p>
            {/if}
          {/if}
          {#if draft && story && !point}
            <!-- a storyline no one has checked says so before anything else -->
            <div class="mt-3 border-l-4 border-[#1f1f1f] bg-black/5 px-3 py-2 text-xs leading-snug text-[var(--ink-2)]">
              <p><span class="font-display mr-1 bg-[#1f1f1f] px-1.5 py-0.5 text-[10px] tracking-wide text-white uppercase">Draft by AI</span> A first site history drafted by {draft.model} on {draft.drafted}, from pages it found by searching. No one has checked it. Each point lists the pages it rests on: open them before relying on it.</p>
              <p class="mt-1.5">
                {#if story.points.length}{story.points.filter((p) => p.at === 'mapped').length} of its {story.points.length} points are tied to something this map names; the rest stand near the middle of the place, not located.{:else}The model found too little it could cite to draft any point.{/if}
                {#if draft.dropped}{draft.dropped} more {draft.dropped === 1 ? 'point was' : 'points were'} written and dropped, because no page cited for {draft.dropped === 1 ? 'it' : 'them'} was one the search had returned.{/if}
                The map beneath is the place as mapped today; nothing is redrawn as it stood.
              </p>
              {#if story.note}<details class="mt-1.5"><summary class="font-display cursor-pointer text-[10px] tracking-wide uppercase">What it could not find, and where its pages disagree</summary><p class="mt-1">{story.note}</p></details>{/if}
              {#if draft.looking && !ahead}<p class="mt-1.5">Researched around what you said you were looking for. That was treated as questions, not as fact: the note above says which of them the pages bear out.</p>{/if}
              {#if ahead}<p class="mt-1.5">This photograph was read and its history drafted ahead of time, on {ahead}, and is shown as it came out. {#if draft.looking}What the researcher said they were looking for:{/if}</p>{#if draft.looking}<p class="mt-1 border-l border-black/20 pl-2 italic">{draft.looking}</p>{/if}{/if}
              {#if storyEndpoint && !ahead}
              <label for="study-looking" class="font-display mt-2 block text-[10px] tracking-wide uppercase">What you are looking for here</label>
              <textarea id="study-looking" bind:value={looking} rows="3" maxlength="1500" placeholder="The argument you expect this place to make, or what you know of it. The next draft is researched around it, and says what it could not support." class="mt-1 w-full resize-y border border-black/20 bg-white px-2 py-1.5 text-xs leading-snug outline-none placeholder:text-[var(--ink-3)] focus:border-[#8e4233]"></textarea>
              <button type="button" onclick={() => draftStory(turn, true)} disabled={drafting} class="font-display mt-1.5 cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)] disabled:opacity-40">{drafting ? 'Drafting again…' : looking.trim() ? 'Draft it again, around this' : 'Draft it again'}</button>
              {/if}
            </div>
          {/if}
          {#if story && !point}
            <h2 class="font-display mt-4 text-2xl font-semibold tracking-tight">{placed?.name ?? ''}</h2>
            <p class="font-display mt-0.5 text-xs tracking-wide text-[var(--ink-3)] uppercase">{story.title}</p>
          {/if}
          {#if story && !point}
            <p class="mt-3 border-l-2 border-black/15 pl-2.5 text-xs leading-snug text-[var(--ink-2)]">Follow the line along the bottom of the map, 1 to {points.length}: each point redraws the place as it stood then, and tells it here. The map is yours to move at any time: drag to move, shift-drag to turn, scroll to zoom.</p>
          {/if}
          {#if point}
            <!-- the point chosen: its narrative, then the archives selected for it, and nothing else in view -->
            <div class="mt-3 border-t border-black/10 pt-3">
              <p class="font-display text-xs tracking-wide text-[var(--ink-3)] uppercase tabular-nums">{point.kicker}{#if draft}<span class="ml-2 bg-[#1f1f1f] px-1.5 py-0.5 text-[10px] text-white">Draft by AI, unchecked</span>{/if}</p>
              <h3 class="font-display mt-1 text-lg font-semibold tracking-tight">{point.title}</h3>
              {#each point.text as paragraph, n (n)}
                <p class="mt-2 text-sm leading-relaxed text-[var(--ink-2)]">{paragraph}</p>
              {/each}
              {#each pictures as ph (ph.ref)}
                <figure class="mt-3">
                  <a href={ph.url || (ph.local ? base + ph.image : ph.image)} target="_blank" rel="noreferrer" title={ph.url ? "Open the archive's record, with the full photograph" : 'Open the photograph'}>
                    <!-- from the archive's own site, or a copy in the project -->
                    <img src={ph.local ? base + ph.image : ph.image} alt={ph.shows} loading="lazy" class="w-full bg-black/5 object-contain grayscale {ph.strip ? '' : 'max-h-56'}" />
                  </a>
                  <figcaption class="mt-1 text-[11px] leading-snug text-[var(--ink-3)]">{ph.title}, {ph.date}. {#if ph.credit}{ph.credit}{:else}<a href={ph.url} target="_blank" rel="noreferrer" class="underline">City of Vancouver Archives, {ph.ref}</a>{/if}</figcaption>
                </figure>
              {/each}
              {#if held.length}
                {#if draft}
                  <p class="font-display mt-4 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">In the archives <span class="ml-1 bg-[#1f1f1f] px-1.5 py-0.5 text-white">Chosen by AI, unchecked</span></p>
                {/if}
                <ul class="mt-3 space-y-1.5">
                  {#each held as a, n (n)}
                    <li class="text-[11px] leading-snug text-[var(--ink-3)]">
                      {#if draft}<span class="font-display mr-1 text-[9px] tracking-wide uppercase">{KINDS[a.kind]}</span>{/if}<a href={a.url} target="_blank" rel="noreferrer" class="text-[var(--ink-2)] underline decoration-dotted hover:text-[#8e4233]">{a.title}</a>{a.date ? `, ${a.date}` : ''}{#if draft}. {a.holder}{a.ref ? `, ${a.ref}` : ''}.{#if a.why}<span class="mt-0.5 block text-[var(--ink-2)]">{a.why}</span>{/if}{/if}
                    </li>
                  {/each}
                </ul>
                {#if draft}<p class="mt-1.5 text-[10px] leading-snug text-[var(--ink-3)]">Catalogue records the model found and chose for this point. It read the records, not the things themselves: open each before relying on it.</p>{/if}
              {/if}
              <!-- how the point was placed, where the sources differ, and the sources: kept, folded away -->
              <details class="mt-3 text-[11px] leading-snug text-[var(--ink-3)]">
                <summary class="font-display cursor-pointer text-[10px] tracking-widest uppercase">Notes and sources</summary>
                {#if scene}<p class="mt-1.5"><span class="font-display tracking-wide uppercase">What the map draws:</span> {scene.note}</p>{/if}
                <p class="mt-1.5"><span class="font-display tracking-wide uppercase">{point.at === 'mapped' ? 'On the map' : draft ? 'Not located' : 'Placed by description'}:</span> {point.basis}</p>
                <p class="mt-1.5">{#each point.sources as src, k (k)}{k ? ' · ' : ''}{#if src.url}<a href={src.url} target="_blank" rel="noreferrer" class="underline">{src.title}</a>{:else}{src.title}{/if}{/each}</p>
                {#if held.length}<p class="mt-1.5">Held by: {[...new Set(held.map((a) => a.holder))].join('; ')}.</p>{/if}
                {#if pictures.some((ph) => !ph.credit)}<p class="mt-1.5">The photographs are marked public domain in the archive’s records.</p>{/if}
              </details>
              {#if points.length > 1}
                {@const k = points.findIndex((q) => q.id === point.id)}
                <div class="font-display mt-3 flex justify-between text-[10px] tracking-widest text-[var(--ink-3)] uppercase">
                  {#if k > 0}<button type="button" onclick={() => (chosen = points[k - 1].id)} class="cursor-pointer underline hover:text-[var(--ink)]">← {k}. {points[k - 1].label}</button>{:else}<span></span>{/if}
                  {#if k < points.length - 1}<button type="button" onclick={() => (chosen = points[k + 1].id)} class="cursor-pointer underline hover:text-[var(--ink)]">{k + 2}. {points[k + 1].label} →</button>{/if}
                </div>
              {/if}
            </div>
          {:else if story}
            <!-- before a point is chosen: what the place's map argues -->
            <div class="mt-3 border-t border-black/10 pt-3">
              {#each story.text as paragraph, n (n)}
                <p class="mt-2 text-sm leading-relaxed text-[var(--ink-2)] first:mt-0">{paragraph}</p>
              {/each}
              <p class="mt-2 text-[11px] leading-snug text-[var(--ink-3)]">
                {#each story.sources as src, k (k)}{k ? ' · ' : ''}{#if src.url}<a href={src.url} target="_blank" rel="noreferrer" class="underline">{src.title}</a>{:else}{src.title}{/if}{/each}
              </p>
            </div>
          {/if}
          {#if placed && !point}
            <details class="mt-3 text-[11px] leading-relaxed text-[var(--ink-3)]">
              <summary class="font-display cursor-pointer text-[10px] tracking-widest uppercase">What the map is drawn from</summary>
              <p class="mt-1.5">Drawn from open data on {placed.retrieved}. No map of the photograph’s own time is in the project. Drawn solid: {#if placed.site}the works on the ground mapped as {placed.site}’s{/if}{#if placed.site && placed.heritage}, and {/if}{#if placed.heritage}the buildings inside the {placed.heritage}{/if}{#if !placed.site && !placed.heritage}everything mapped there{/if}. Every other building of today is faint.</p>
              {#each placed.sources as line (line)}<p class="mt-1.5">{line}</p>{/each}
              {#if story?.note}<p class="mt-1.5">{story.note}</p>{/if}
              {#if story?.period}<p class="mt-1.5">{story.period.note}</p>{/if}
              {#if story?.moving}<p class="mt-1.5">The launch crossing to the wharf and the figures walking in along the tracks are drawn to show the two ways in that the accounts give. They are not a count, a timetable or a recorded route, and no boat of the time is drawn from life.</p>{/if}
              <p class="mt-1.5">The map can be moved: drag to move, shift-drag to turn, scroll to zoom.</p>
            </details>
          {/if}
        {:else if context}
          <!-- what the model gathered around the thing added: what it adds, and the archive's record of it -->
          {#if ai && (ai.adds || ai.archive)}
            <div class="mt-3 border-l-4 border-[#1f1f1f] bg-black/5 px-3 py-2.5">
              <p class="font-display text-[10px] tracking-widest text-[var(--ink-3)] uppercase">What it adds <span class="ml-1 bg-[#1f1f1f] px-1.5 py-0.5 text-white">Read by AI</span></p>
              {#if ai.adds}<p class="mt-1.5 text-sm leading-relaxed text-[var(--ink)]">{ai.adds}</p>{/if}
              {#if ai.archive}<p class="mt-1.5 text-xs leading-snug text-[var(--ink-2)]">{ai.archive.from === 'given' ? 'Its record, as you gave it' : 'A record found by searching'}: {ai.archive.title}{ai.archive.date ? `, ${ai.archive.date}` : ''}. {#if ai.archive.url}<a href={ai.archive.url} target="_blank" rel="noreferrer" class="underline">{ai.archive.holder}{ai.archive.ref ? `, ${ai.archive.ref}` : ''}</a>{:else}{ai.archive.holder}{ai.archive.ref ? `, ${ai.archive.ref}` : ''}{/if}.</p>{/if}
              {#if ai.caution}<p class="mt-1.5 text-xs leading-snug text-[var(--ink-3)]">{ai.caution}</p>{/if}
            </div>
          {/if}

          <!-- adding it to the story's own timeline -->
          <div class="mt-3 border-l-4 border-[#2f5d62] bg-[#2f5d62]/8 px-3 py-2.5">
            {#if given}
              <p class="text-sm leading-relaxed text-[var(--ink-2)]">“{given.title}” is in the story{#if home}, on “{home.title}”{/if}.</p>
              <p class="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                <button type="button" onclick={seeGiven} class="cursor-pointer text-[var(--ink-2)] underline decoration-dotted hover:text-[#2f5d62]">See it in the story →</button>
                <button type="button" onclick={() => withdraw(given!.id)} class="cursor-pointer text-[var(--ink-3)] underline decoration-dotted hover:text-[#8e4233]">Take it off the map</button>
              </p>
            {:else}
              <label class="block text-[11px] text-[var(--ink-3)]">A title for it
                <input type="text" bind:value={giving.title} maxlength="80" placeholder={ai?.title || caption?.title || at.label} class="mt-0.5 block w-full border border-[var(--rule-soft)] bg-white px-2 py-1 text-sm text-[var(--ink)]" />
              </label>
              <label class="mt-2 block text-[11px] text-[var(--ink-3)]">What it is to you, or what you know of it (optional)
                <textarea bind:value={giving.note} maxlength="600" rows="3" class="mt-0.5 block w-full border border-[var(--rule-soft)] bg-white px-2 py-1 text-sm text-[var(--ink)]"></textarea>
              </label>
              <div class="mt-2 grid grid-cols-2 gap-2">
                <label class="block text-[11px] text-[var(--ink-3)]">Your name (optional)
                  <input type="text" bind:value={giving.by} maxlength="60" class="mt-0.5 block w-full border border-[var(--rule-soft)] bg-white px-2 py-1 text-sm text-[var(--ink)]" />
                </label>
                <label class="block text-[11px] text-[var(--ink-3)]">{words ? 'Whose words, or where from' : 'Whose it is, and where held'}
                  <input type="text" bind:value={giving.credit} maxlength="120" placeholder={caption?.credit || (ai?.archive ? `${ai.archive.holder}${ai.archive.ref ? `, ${ai.archive.ref}` : ''}` : words ? 'e.g. my own, or the paper and date' : 'e.g. family album')} class="mt-0.5 block w-full border border-[var(--rule-soft)] bg-white px-2 py-1 text-sm text-[var(--ink)]" />
                </label>
              </div>
              <button type="button" onclick={give} class="font-display mt-2.5 cursor-pointer bg-[#2f5d62] px-3 py-1.5 text-xs tracking-wide text-white uppercase hover:bg-[#1f1f1f]">Add to the story</button>
              {#if giveFail}<p class="mt-1.5 text-xs text-[#8e4233]">{giveFail}</p>{/if}
            {/if}
          </div>
        {/if}

        {#if beside && collection.length > 1 && !point}
          <div class="font-display mt-4 flex items-baseline justify-between gap-2 border-t border-black/10 pt-2 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">
            {#if beside.before}<button type="button" onclick={() => reopen(beside!.before!.id)} class="cursor-pointer underline hover:text-[var(--ink)]">← {beside.before.when}</button>{:else}<span></span>{/if}
            <span class="tabular-nums">{beside.n} of {collection.length} in your collection</span>
            {#if beside.after}<button type="button" onclick={() => reopen(beside!.after!.id)} class="cursor-pointer underline hover:text-[var(--ink)]">{beside.after.when} →</button>{:else}<span></span>{/if}
          </div>
        {/if}
        <button type="button" onclick={reset} class="font-display mt-4 cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Add something else</button>
      {/if}
    </div>
  </aside>
{/if}
