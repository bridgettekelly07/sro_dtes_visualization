<script lang="ts">
  /**
   * Studying a photograph. A photograph is added (dropped anywhere on the page, chosen, or one of the
   * samples) and the map is built around it at once:
   *   - in the Downtown Eastside, the story's own map goes to the city of that year, stands where the camera
   *     stood and looks the way it looked, with the SRO hotels of that year in red (MapStory.svelte,
   *     placePhoto), and this panel lists the hotels in front of the camera and what the story tells there;
   *   - anywhere else, a map of that place drawn from open data (PlaceMap.svelte), with a handful of points
   *     picked out on it; choosing a point tells what the sources say of it (places.ts).
   *
   * Where and when a visitor's photograph was taken is read from it by an AI model (server/study.ts, reached
   * at `endpoint`). The photograph is made smaller in the browser and sent to be read; the model gives its
   * evidence, a range of years, a direction, and the id of a place on the project's own list, never
   * coordinates. A reading that names a place and a date builds the map at once; one that does not is shown
   * for what it is, and the visitor gives the rest. Everything read is kept under "How it was placed".
   * The archive comes first: the visitor can give the archive's record with the photograph (a caption, a
   * reference, a link), and where they do not the model searches archives for it. A photograph of a place the
   * project has no map of has one drawn on the spot from open data (`placeEndpoint`, vite.config.ts).
   * Where no model can be reached (no endpoint, or no key on the server) the photograph stays in the browser
   * and the visitor is asked its year and place. The samples carry readings written ahead of time (demo.ts).
   */
  import { drawnHotels, nearestHotel } from '../ask/hotels'
  import type { PhotoContext, PlacedPhoto } from '../ask/types'
  import { prerun, samples, type Reading } from './demo'
  import type { StudyReply } from './types'
  import type { StoryReply } from './storyTypes'
  import PlaceMap from './PlaceMap.svelte'
  import { placeStories, type PlaceStory } from './places'
  import { draftScene, placeScenes } from './scenes'

  let {
    cards,
    onPickPlace,
    onPhoto,
    onPhotoClear,
    onCard,
    onHotel,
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
  const shelved = (): Kept[] => { try { const list = JSON.parse(localStorage.getItem(SHELF) ?? '[]'); return Array.isArray(list) ? list : [] } catch { return [] } }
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
    stopPicking?.()
    picking = false
    if (ownFile && image) URL.revokeObjectURL(image)
    image = ''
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
  /** Build the map around the photograph in hand. */
  function build() {
    if (!image || !yearOk || !at || year == null) return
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
      context = onPhoto(photo)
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
  async function read(file: File, mine: number) {
    let reply: StudyReply
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: await shrink(file), mediaType: 'image/jpeg', record: record.trim() || undefined }) })
      const body = await response.json().catch(() => null)
      if (mine !== turn) return
      if (response.status === 503) { noModel = true; view = 'place'; return }
      if (!response.ok || !body) { readFail = body?.error ?? 'The photograph could not be read.'; view = 'place'; return }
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
      assumed = [...assumed, 'No date could be read from the photograph or its record, so the map shows the place as it is today.']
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
  const span = (r: StudyReply) => (r.yearFrom == null ? 'no date' : r.yearFrom === r.yearTo ? `${r.yearFrom}` : `${r.yearFrom} to ${r.yearTo}`)
  const SURE = { high: 'sure of the place', medium: 'fairly sure of the place', low: 'not sure of the place' }
  const chooseFile = (e: Event) => take((e.currentTarget as HTMLInputElement).files?.[0])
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
    <p class="font-display text-sm tracking-wide text-[var(--ink)] uppercase">Drop the photograph to build the map around it</p>
  </div>
{/if}

{#if elsewhere}
  <PlaceMap slug={elsewhere.slug} photo={elsewhere.photo} {points} selected={chosen} {scene} onPoint={(id) => { chosen = id; if (id) open = true }} onPlace={(p) => { if ('fail' in p) placeFail = p.fail; else placed = p }} moving={story?.moving} period={story?.period} focus={story?.focus} onBack={reset} />
{/if}

{#if !open}
  <button type="button" onclick={() => (open = true)} class="font-display pointer-events-auto fixed z-30 cursor-pointer bg-[#1f1f1f] px-4 py-2 text-xs tracking-wide text-white uppercase shadow-sm hover:bg-[#8e4233] {elsewhere ? 'top-5 right-5' : 'right-8 bottom-5'}">{elsewhere ? (story?.city ?? placed?.name ?? 'The place') : 'Study a photograph'}</button>
{:else}
  <aside aria-label="Study a photograph" class="pointer-events-auto fixed right-4 bottom-4 z-30 flex max-h-[88dvh] w-[calc(100vw-2rem)] max-w-md flex-col rounded-lg bg-white/95 shadow-sm backdrop-blur-sm">
    <header class="flex items-center justify-between px-5 pt-4">
      <p class="font-display text-xs tracking-wide text-[var(--ink-3)] uppercase">{#if elsewhere}<span class="font-semibold text-[var(--ink)]">{story?.city ?? placed?.name ?? ''}</span>{:else}Study a photograph{/if}</p>
      <button type="button" onclick={() => (open = false)} aria-label="Close" class="font-display cursor-pointer px-1 text-sm text-[var(--ink-3)] hover:text-[var(--ink)]">✕</button>
    </header>

    <div class="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-4" aria-live="polite">
      {#if view === 'add'}
        <p class="text-sm leading-relaxed text-[var(--ink-2)]">Add an archival photograph and the map is built around it: where the camera stood, the way it looked, and the place as near to that time as the map can draw it.</p>
        <label for="study-file" class="font-display mt-4 block cursor-pointer border border-dashed border-black/30 px-4 py-6 text-center text-xs tracking-wide text-[var(--ink-2)] uppercase hover:border-[#1f1f1f]">Drop a photograph anywhere on the page<span class="mt-1 block text-[10px] text-[var(--ink-3)] normal-case">or click to choose one</span></label>
        <input id="study-file" type="file" accept="image/*" onchange={chooseFile} class="sr-only" />
        {#if endpoint}
          <label for="study-record" class="font-display mt-3 block text-[10px] tracking-widest text-[var(--ink-3)] uppercase">The archive’s record, if you have it</label>
          <textarea id="study-record" bind:value={record} rows="2" maxlength="2000" placeholder="Paste its caption, reference number or link before adding the photograph. Left empty, archives are searched for it." class="mt-1 w-full resize-y border border-black/20 bg-white px-2 py-1.5 text-xs leading-snug outline-none placeholder:text-[var(--ink-3)] focus:border-[#8e4233]"></textarea>
        {/if}

        {#if collection.length}
          <p class="font-display mt-5 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Your collection <span class="tabular-nums">· {collection.length} {collection.length === 1 ? 'photograph' : 'photographs'}</span></p>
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
          <p class="mt-1.5 text-[10px] leading-snug text-[var(--ink-3)]">The photographs you have studied, in order of date, each with its reading. Kept in this browser only. Choose one to stand on the map there again.</p>
        {/if}

        <p class="font-display mt-5 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Or try one <span class="ml-1 bg-[#1f1f1f] px-1.5 py-0.5 text-white">Demo</span></p>
        <div class="mt-2 grid grid-cols-2 gap-2">
          {#each samples as s, k (s.photo.file)}
            <button type="button" onclick={() => trySample(k)} class="group cursor-pointer text-left {missing[s.photo.file] ? 'hidden' : ''}">
              <img src={base + s.photo.file} alt={s.photo.alt} onerror={() => (missing = { ...missing, [s.photo.file]: true })} class="h-24 w-full object-cover grayscale group-hover:opacity-80" />
              <span class="mt-1 block text-[11px] leading-snug text-[var(--ink-2)]">{s.photo.title}</span>
            </button>
          {/each}
          {#each prerun as s, k (s.file)}
            <button type="button" onclick={() => tryPrerun(k)} class="group cursor-pointer text-left {missing[s.file] ? 'hidden' : ''}">
              <img src={base + s.file} alt={s.alt} onerror={() => (missing = { ...missing, [s.file]: true })} class="h-24 w-full object-cover grayscale group-hover:opacity-80" />
              <span class="mt-1 block text-[11px] leading-snug text-[var(--ink-2)]">{s.title} <span class="font-display ml-0.5 bg-[#1f1f1f] px-1 py-0.5 text-[9px] tracking-wide text-white uppercase">Read by AI</span></span>
            </button>
          {/each}
        </div>
        <p class="mt-2 text-[10px] leading-snug text-[var(--ink-3)]">The one marked “Read by AI” was put through an AI model ahead of time: it read the photograph, a map of the place was drawn, and it drafted a site history laid out on that map. It opens as it came out, unchecked, and nothing is sent anywhere when you open it.</p>
        {#if endpoint}
          <p class="mt-4 text-[10px] leading-snug text-[var(--ink-3)]">A photograph of your own is sent to an AI model to be read: what its signs say, what can be seen, and what an archive’s record says of it, given by you or searched for. This site’s server keeps no copy; once it is on the map a small copy is kept in this browser, as your collection. The model’s provider handles it under its own terms. The model never gives coordinates: it chooses a place from the project’s own list, or names one for OpenStreetMap’s gazetteer to find, and a map of a place not yet drawn is drawn from open data. Its reading is shown in full, unchecked. The one above was placed ahead of time, by hand.</p>
        {:else}
          <p class="mt-4 text-[10px] leading-snug text-[var(--ink-3)]">No AI model is connected here. These photographs were prepared ahead of time, to show how the study works. A photograph of your own is not read, and stays in this browser: you are asked its year and place.</p>
        {/if}
      {:else if view === 'reading'}
        <img src={image} alt="The photograph being read" class="max-h-48 w-full object-contain grayscale" />
        <p class="font-display mt-3 animate-pulse text-xs tracking-wide text-[var(--ink-2)] uppercase">Reading the photograph…</p>
        <p class="mt-1 text-xs leading-snug text-[var(--ink-3)]">An AI model is looking for lettering, buildings and the lie of the street, {record.trim() ? 'and checking them against the record you gave' : 'and searching archives for the photograph’s record'}. This can take a minute or two.</p>
        <button type="button" onclick={reset} class="font-display mt-4 cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Stop</button>
      {:else if view === 'drawing'}
        <img src={image} alt="The photograph read" class="max-h-48 w-full object-contain grayscale" />
        <p class="font-display mt-3 animate-pulse text-xs tracking-wide text-[var(--ink-2)] uppercase">Drawing a map of the place…</p>
        <p class="mt-1 text-xs leading-snug text-[var(--ink-3)]">The model takes this to be {ai?.placeName || ai?.placeQuery}. The project has no map of it, so one is being drawn from OpenStreetMap and open terrain data: the place as it is mapped today.</p>
        <button type="button" onclick={reset} class="font-display mt-4 cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Stop</button>
      {:else if view === 'place'}
        <img src={image} alt={caption?.title ?? 'The photograph chosen'} class="max-h-48 w-full object-contain grayscale" />
        {#if ai && !reading}
          <!-- read, but not placed: what the model made of it, and what is still wanted -->
          <p class="mt-3 border-l-2 border-[#1f1f1f] pl-2 text-xs leading-snug text-[var(--ink-2)]">
            The model read this photograph but {at ? 'could not date it' : ai.where === 'elsewhere' ? 'takes it to be somewhere the project has no map of' : 'could not put it at any place the project can draw'}{ai.placeName ? `: ${ai.placeName}` : ''}{ai.yearFrom != null ? ` (${span(ai)})` : ''}. {drawFail} Give {at ? 'the year' : 'the place'} yourself if you know it.
          </p>
          {@render record_of(ai)}
          {@render evidence(ai.evidence, ai.caution)}
        {:else if readFail}
          <p class="mt-3 border-l-2 border-[#8e4233] pl-2 text-xs leading-snug text-[var(--ink-2)]">{readFail} Nothing was read from this photograph. Say when and where it was taken, and the map is built around it.</p>
        {:else if !reading}
          <p class="mt-3 border-l-2 border-[#1f1f1f] pl-2 text-xs leading-snug text-[var(--ink-2)]">No AI model is connected, so nothing has been read from this photograph. Say when and where it was taken, and the map is built around it.</p>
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
        <p class="mt-2 text-[10px] leading-snug text-[var(--ink-3)]">Only the Downtown Eastside can be clicked. A place elsewhere needs a map of its own drawn first.</p>
        <div class="mt-4 flex items-center gap-3">
          <button type="button" onclick={build} disabled={!yearOk || !at} class="font-display cursor-pointer bg-[#1f1f1f] px-3 py-1.5 text-xs tracking-wide text-white uppercase disabled:cursor-default disabled:opacity-40">Build the map</button>
          <button type="button" onclick={reset} class="font-display cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Another photograph</button>
        </div>
      {:else if year != null && at}
        <img src={image} alt={caption?.title ?? 'The photograph on the map'} class="w-full object-contain grayscale {point ? 'max-h-20' : 'max-h-44'}" />
        <p class="font-display mt-2 text-sm font-semibold tabular-nums">{undated ? 'Undated' : ai && reading && year === reading.year && ai.yearFrom != null && ai.yearFrom !== ai.yearTo ? span(ai) : `${elsewhere ? 'About ' : ''}${year}`} · {at.label}{#if wayOf(bearing)}, looking {wayOf(bearing)}{/if}</p>
        {#if !point}
          {#each assumed as line (line)}
            <p class="mt-1.5 border-l-2 border-[#8e4233] pl-2 text-xs leading-snug text-[var(--ink-2)]">{line} <button type="button" onclick={change} class="cursor-pointer underline">Change it</button></p>
          {/each}
        {#if caption}
            <p class="mt-0.5 text-[11px] leading-snug text-[var(--ink-3)]">{caption.title}. {#if caption.url}<a href={caption.url} target="_blank" rel="noreferrer" class="underline">{caption.credit}</a>{:else}{caption.credit}.{/if}</p>
          {/if}

          <!-- how the photograph came to be where it is: the reading, folded away -->
          <details class="mt-2 text-xs leading-snug text-[var(--ink-2)]">
            <summary class="font-display cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase">How it was placed {#if ai}<span class="ml-1 bg-[#1f1f1f] px-1.5 py-0.5 text-white">Read by AI</span>{:else if reading}<span class="ml-1 bg-[#1f1f1f] px-1.5 py-0.5 text-white">Demo</span>{/if}</summary>
            {#if ai}
              {@render record_of(ai)}
              {@render evidence(ai.evidence, ai.caution)}
              <p class="mt-2 text-[10px] text-[var(--ink-3)]">
                Read from the photograph by {ai.model}, an AI model, which was {SURE[ai.confidence]}{ai.placeName ? ` (“${ai.placeName}”)` : ''}.
                {#if made}
                  The place is not on the project’s list, so the model named it (“{made.under}”) and OpenStreetMap’s gazetteer found it as “{made.found}”. The camera is put at that point, which is the gazetteer’s and not where the camera is known to have stood. The map around it was drawn just now from open data, and shows the place as it is mapped today, not as it was.
                {:else}
                  It chose {ai.place ? 'this place' : 'no place'} from the project’s list of {ai.listed} corners, landmarks and hotels; where the camera is put is that place’s position in the project’s data, not a position the model gave.
                {/if}
                {#if ai.yearFrom != null}It dated the photograph {span(ai)}{ai.yearFrom !== ai.yearTo ? `; the map is drawn at ${year}` : ''}. {ai.yearNote}{/if}
                None of this is checked against an archive.{changed || !reading ? ' You have since changed or given some of it.' : ''}
              </p>
            {:else if reading}
              {@render evidence(reading.evidence, reading.caution ?? '')}
              <p class="mt-2 text-[10px] text-[var(--ink-3)]">This reading was written ahead of time in the form an AI model would give it. {reading.place.place ? 'Its place, direction and date are not confirmed by an archive.' : 'The place, direction and date are the archive’s own.'} {reading.yearNote}{changed ? ' You have since changed them.' : ''}</p>
            {:else}
              <p class="mt-2">Nothing was read from this photograph: its year and place are as you gave them, and are not checked.</p>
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
          {@const card = cards.get(context.card)}
          <!-- in the Downtown Eastside: everything here is worked out from the project's own data -->
          <div class="mt-3 border-l-4 border-[#8e4233] bg-[#8e4233]/8 px-3 py-2.5">
            <p class="text-sm leading-relaxed text-[var(--ink-2)]">
              The map shows the city as the story draws it {context.cardYear === year ? 'that year' : `at its nearest card before then (${context.cardYear})`}{#if bearing != null}, from where the camera stood, looking the way it looked{/if}.
              The red buildings are the <span class="font-semibold tabular-nums">{context.standing}</span> of today’s SRO hotels that the property records have standing by {year}.
            </p>
            {#if card}
              <button type="button" onclick={() => onCard(context!.card)} class="mt-1.5 cursor-pointer text-left text-xs text-[var(--ink-2)] underline decoration-dotted hover:text-[#8e4233]">Chapter {card.chapter} · {card.title} <span class="text-[var(--ink-3)]">({card.kicker})</span> →</button>
            {/if}
          </div>

          {#if bearing != null}
            <p class="font-display mt-3 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">In front of the camera, then and now</p>
            {#if context.inView.length}
              <ul class="mt-1 divide-y divide-black/10">
                {#each context.inView as h (h.name)}
                  <li class="flex items-baseline justify-between gap-2 py-1 text-xs">
                    <span class="min-w-0 truncate text-[var(--ink)]">{nice(h.name)} <span class="text-[var(--ink-3)] tabular-nums">· built {h.built} · {h.metres} m</span></span>
                    <span class="font-display shrink-0 text-[10px] tracking-wide uppercase {h.now === 'rooms today' ? 'text-[#8e4233]' : 'text-[var(--ink-3)]'}">{h.now}</span>
                  </li>
                {/each}
              </ul>
              <p class="mt-1 text-[10px] leading-snug text-[var(--ink-3)]">Hotels within 260 m in the direction of the view, by the plan, not by what the lens could see. Only today’s SRO hotels and three lost ones are in the project; other buildings since pulled down are not.</p>
            {:else}
              <p class="mt-1 text-xs text-[var(--ink-2)]">None of the hotels in the project is recorded standing in that direction by then.</p>
            {/if}
          {/if}

          <p class="font-display mt-3 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">SRO hotels within 200 m, standing by {year}</p>
          {#if context.hotels.length}
            <ul class="mt-1 flex max-h-24 flex-wrap gap-1 overflow-y-auto">
              {#each context.hotels as h (h.name)}
                <li><button type="button" onclick={() => onHotel(h.name)} title="Built {h.built} · {h.metres} m away" class="font-display cursor-pointer border border-[#8e4233] px-1.5 py-0.5 text-[10px] tracking-wide text-[#8e4233] uppercase hover:bg-[#8e4233] hover:text-white">{nice(h.name)} <span class="tabular-nums opacity-70">{h.metres} m</span></button></li>
              {/each}
            </ul>
          {:else}
            <p class="mt-1 text-xs text-[var(--ink-2)]">None of today’s SRO hotels is recorded standing that near by then.</p>
          {/if}

          {#if context.cards.length}
            <p class="font-display mt-3 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Told around that time</p>
            <ul class="mt-1 flex flex-col items-start gap-1">
              {#each context.cards as id (id)}
                {@const other = cards.get(id)}
                {#if other}
                  <li><button type="button" onclick={() => onCard(id)} class="cursor-pointer text-left text-xs text-[var(--ink-2)] underline decoration-dotted hover:text-[#8e4233]">Chapter {other.chapter} · {other.title} <span class="text-[var(--ink-3)]">({other.kicker})</span> →</button></li>
                {/if}
              {/each}
            </ul>
          {/if}
        {/if}

        {#if beside && collection.length > 1 && !point}
          <div class="font-display mt-4 flex items-baseline justify-between gap-2 border-t border-black/10 pt-2 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">
            {#if beside.before}<button type="button" onclick={() => reopen(beside!.before!.id)} class="cursor-pointer underline hover:text-[var(--ink)]">← {beside.before.when}</button>{:else}<span></span>{/if}
            <span class="tabular-nums">{beside.n} of {collection.length} in your collection</span>
            {#if beside.after}<button type="button" onclick={() => reopen(beside!.after!.id)} class="cursor-pointer underline hover:text-[var(--ink)]">{beside.after.when} →</button>{:else}<span></span>{/if}
          </div>
        {/if}
        <button type="button" onclick={reset} class="font-display mt-4 cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Another photograph</button>
      {/if}
    </div>
  </aside>
{/if}
