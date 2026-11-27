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
   * Where and when a photograph was taken is meant to be read from it by an AI model. No model is connected
   * yet: the samples carry readings written ahead of time (demo.ts), kept folded away under "How it was
   * placed", and a visitor's own photograph is not read at all, so they are asked its year and place
   * before the map is built. A visitor's photograph never leaves the browser.
   */
  import { drawnHotels, nearestHotel } from '../ask/hotels'
  import type { PhotoContext, PlacedPhoto } from '../ask/types'
  import { samples, type Reading } from './demo'
  import PlaceMap from './PlaceMap.svelte'
  import { placeStories } from './places'
  import { placeScenes } from './scenes'

  let {
    cards,
    onPickPlace,
    onPhoto,
    onPhotoClear,
    onCard,
    onHotel,
  }: {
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
  const KIND = { read: 'Read', seen: 'Seen', inferred: 'Inferred' }

  let open = $state(false)
  // `add`: nothing in hand. `place`: the year and place are being given or changed. `map`: the map is built.
  let view = $state<'add' | 'place' | 'map'>('add')
  // the photograph in hand: its image, a caption where it has one, and its reading where it has one
  let image = $state('')
  let caption = $state<{ title: string; credit: string; url: string } | null>(null)
  let reading = $state<Reading | null>(null)
  let ownFile = false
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
  const story = $derived(elsewhere ? (placeStories[elsewhere.slug] ?? null) : null)
  const points = $derived(story?.points ?? [])
  // the place's own name and sources, once its map has loaded
  let placed = $state<{ name: string; retrieved: string; heritage: string | null; site: string | null; sources: string[] } | null>(null)
  let placeFail = $state('')
  const point = $derived(points.find((p) => p.id === chosen) ?? null)
  // what the place's map draws for the point chosen: the place as it stood then
  const scene = $derived(elsewhere && chosen ? (placeScenes[elsewhere.slug]?.[chosen] ?? null) : null)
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
  }
  function take(file: File | undefined) {
    if (!file || !file.type.startsWith('image/')) return
    reset()
    image = URL.createObjectURL(file)
    ownFile = true
    open = true
    // nothing can be read from it yet, so its year and place are asked for before the map is built
    view = 'place'
  }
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
  <button type="button" onclick={() => (open = true)} class="font-display pointer-events-auto fixed z-30 cursor-pointer bg-[#1f1f1f] px-4 py-2 text-xs tracking-wide text-white uppercase shadow-sm hover:bg-[#8e4233] {elsewhere ? 'top-5 right-5' : 'bottom-5 left-1/2 -translate-x-1/2'}">{elsewhere ? (story?.city ?? placed?.name ?? 'The place') : 'Study a photograph'}</button>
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

        <p class="font-display mt-5 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Or try one <span class="ml-1 bg-[#1f1f1f] px-1.5 py-0.5 text-white">Demo</span></p>
        <div class="mt-2 grid grid-cols-2 gap-2">
          {#each samples as s, k (s.photo.file)}
            <button type="button" onclick={() => trySample(k)} class="group cursor-pointer text-left {missing[s.photo.file] ? 'hidden' : ''}">
              <img src={base + s.photo.file} alt={s.photo.alt} onerror={() => (missing = { ...missing, [s.photo.file]: true })} class="h-24 w-full object-cover grayscale group-hover:opacity-80" />
              <span class="mt-1 block text-[11px] leading-snug text-[var(--ink-2)]">{s.photo.title}</span>
            </button>
          {/each}
        </div>
        <p class="mt-4 text-[10px] leading-snug text-[var(--ink-3)]">No AI model is connected yet. These photographs were placed ahead of time, to show how the study works. A photograph of your own is not read, and stays in this browser: you are asked its year and place.</p>
      {:else if view === 'place'}
        <img src={image} alt={caption?.title ?? 'The photograph chosen'} class="max-h-48 w-full object-contain grayscale" />
        {#if !reading}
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
        <p class="font-display mt-2 text-sm font-semibold tabular-nums">{elsewhere ? 'About ' : ''}{year} · {at.label}{#if wayOf(bearing)}, looking {wayOf(bearing)}{/if}</p>
        {#if !point}
        {#if caption}
            <p class="mt-0.5 text-[11px] leading-snug text-[var(--ink-3)]">{caption.title}. {#if caption.url}<a href={caption.url} target="_blank" rel="noreferrer" class="underline">{caption.credit}</a>{:else}{caption.credit}.{/if}</p>
          {/if}

          <!-- how the photograph came to be where it is: the reading, folded away -->
          <details class="mt-2 text-xs leading-snug text-[var(--ink-2)]">
            <summary class="font-display cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase">How it was placed {#if reading}<span class="ml-1 bg-[#1f1f1f] px-1.5 py-0.5 text-white">Demo</span>{/if}</summary>
            {#if reading}
              <ul class="mt-2 space-y-1.5">
                {#each reading.evidence as e (e.text)}
                  <li class="flex items-baseline gap-2">
                    <span class="font-display w-14 shrink-0 text-[10px] tracking-wide uppercase {e.kind === 'inferred' ? 'text-[var(--ink-3)] italic' : 'text-[var(--ink)]'}">{KIND[e.kind]}</span>
                    <span>{e.text}</span>
                  </li>
                {/each}
              </ul>
              {#if reading.caution}<p class="mt-2 border-l-2 border-[#1f1f1f] pl-2">{reading.caution}</p>{/if}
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
              <p class="font-display text-xs tracking-wide text-[var(--ink-3)] uppercase tabular-nums">{point.kicker}</p>
              <h3 class="font-display mt-1 text-lg font-semibold tracking-tight">{point.title}</h3>
              {#each point.text as paragraph (paragraph)}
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
                <ul class="mt-3 space-y-1">
                  {#each held as a (a.title + a.ref)}
                    <li class="text-[11px] leading-snug text-[var(--ink-3)]"><a href={a.url} target="_blank" rel="noreferrer" class="text-[var(--ink-2)] underline decoration-dotted hover:text-[#8e4233]">{a.title}</a>, {a.date}</li>
                  {/each}
                </ul>
              {/if}
              <!-- how the point was placed, where the sources differ, and the sources: kept, folded away -->
              <details class="mt-3 text-[11px] leading-snug text-[var(--ink-3)]">
                <summary class="font-display cursor-pointer text-[10px] tracking-widest uppercase">Notes and sources</summary>
                {#if scene}<p class="mt-1.5"><span class="font-display tracking-wide uppercase">What the map draws:</span> {scene.note}</p>{/if}
                <p class="mt-1.5"><span class="font-display tracking-wide uppercase">{point.at === 'mapped' ? 'On the map' : 'Placed by description'}:</span> {point.basis}</p>
                <p class="mt-1.5">{#each point.sources as src, k (src.title)}{k ? ' · ' : ''}{#if src.url}<a href={src.url} target="_blank" rel="noreferrer" class="underline">{src.title}</a>{:else}{src.title}{/if}{/each}</p>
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
              {#each story.text as paragraph (paragraph)}
                <p class="mt-2 text-sm leading-relaxed text-[var(--ink-2)] first:mt-0">{paragraph}</p>
              {/each}
              <p class="mt-2 text-[11px] leading-snug text-[var(--ink-3)]">
                {#each story.sources as src, k (src.title)}{k ? ' · ' : ''}{#if src.url}<a href={src.url} target="_blank" rel="noreferrer" class="underline">{src.title}</a>{:else}{src.title}{/if}{/each}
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

        <button type="button" onclick={reset} class="font-display mt-4 cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Another photograph</button>
      {/if}
    </div>
  </aside>
{/if}
