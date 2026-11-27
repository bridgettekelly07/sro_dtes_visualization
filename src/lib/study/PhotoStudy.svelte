<script lang="ts">
  /**
   * Studying a photograph, in three steps.
   *   1. Add: the visitor adds an archival photograph, or tries one of two from the project's own archive.
   *   2. Check: what was read from the image, and from that a year, a place and the way the camera looked,
   *      all of which the visitor can correct. Nothing goes on the map until they say so.
   *   3. Retrace: the map is built around it (MapStory.svelte, placePhoto): it goes to the city of that year,
   *      stands where the camera stood and looks the way it looked, with the SRO hotels of that year in red,
   *      and this panel says which hotels were in front of the camera and what the story tells of that place.
   *
   * The reading in step 2 is meant to be an AI model's. No model is connected yet: the two sample
   * photographs carry readings written ahead of time (demo.ts), and a visitor's own photograph is not read
   * at all, so its year and place are theirs to give. A visitor's photograph never leaves the browser.
   * Everything in step 3 is worked out from the project's own data.
   */
  import { drawnHotels, nearestHotel } from '../ask/hotels'
  import type { PhotoContext, PlacedPhoto } from '../ask/types'
  import { samples, type Reading } from './demo'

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
  let step = $state<'add' | 'check' | 'retrace'>('add')
  // the photograph in hand: its image, a caption where it is the archive's, and its reading where it has one
  let image = $state('')
  let caption = $state<{ title: string; credit: string; url: string } | null>(null)
  let reading = $state<Reading | null>(null)
  let ownFile = false
  // what the visitor has confirmed or given
  let year = $state<number | null>(null)
  let at = $state<{ lon: number; lat: number; label: string } | null>(null)
  let bearing = $state<number | null>(null)
  let picking = $state(false)
  let stopPicking: (() => void) | null = null
  let context = $state<PhotoContext | null>(null)

  const yearOk = $derived(year != null && year >= 1860 && year <= new Date().getFullYear())
  const nice = (name: string) => name.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase())
  const base = `${import.meta.env.BASE_URL}images/`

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
    step = 'add'
    onPhotoClear()
  }
  function chooseFile(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0]
    if (!file) return
    reset()
    image = URL.createObjectURL(file)
    ownFile = true
    step = 'check'
  }
  function trySample(k: number) {
    reset()
    const s = samples[k]
    image = base + s.photo.file
    caption = { title: `${s.photo.title}, ${s.photo.date}`, credit: `${s.photo.credit}, ${s.photo.ref}`, url: s.photo.recordUrl }
    reading = s.reading
    // the reading's proposal fills the fields, for the visitor to accept or change
    year = s.reading.year
    at = s.reading.place
    bearing = s.reading.bearing
    step = 'check'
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
  function retrace() {
    if (!image || !yearOk || !at || year == null) return
    stopPicking?.()
    picking = false
    context = onPhoto({ url: image, year, lon: at.lon, lat: at.lat, bearing })
    step = 'retrace'
  }
  const changed = $derived(!!reading && (year !== reading.year || bearing !== reading.bearing || at?.lon !== reading.place.lon || at?.lat !== reading.place.lat))
</script>

{#if !open}
  <button type="button" onclick={() => (open = true)} class="font-display pointer-events-auto fixed bottom-5 left-1/2 z-30 -translate-x-1/2 cursor-pointer bg-[#1f1f1f] px-4 py-2 text-xs tracking-wide text-white uppercase shadow-sm hover:bg-[#8e4233]">Study a photograph</button>
{:else}
  <aside aria-label="Study a photograph" class="pointer-events-auto fixed right-4 bottom-4 z-30 flex max-h-[88dvh] w-[calc(100vw-2rem)] max-w-md flex-col rounded-lg bg-white/95 shadow-sm backdrop-blur-sm">
    <header class="flex items-center justify-between px-5 pt-4">
      <p class="font-display text-xs tracking-wide text-[var(--ink-3)] uppercase">Study a photograph</p>
      <button type="button" onclick={() => (open = false)} aria-label="Close" class="font-display cursor-pointer px-1 text-sm text-[var(--ink-3)] hover:text-[var(--ink)]">✕</button>
    </header>
    <!-- where the visitor is in the three steps -->
    <ol class="font-display mt-2 flex gap-1 px-5 text-[10px] tracking-widest uppercase">
      {#each [['add', 'Add'], ['check', 'Check'], ['retrace', 'Retrace']] as [id, name], k (id)}
        <li class="flex-1 border-t-2 pt-1 {step === id ? 'border-[#1f1f1f] text-[var(--ink)]' : 'border-black/15 text-[var(--ink-3)]'}">{k + 1} · {name}</li>
      {/each}
    </ol>

    <div class="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-4" aria-live="polite">
      {#if step === 'add'}
        <p class="text-sm leading-relaxed text-[var(--ink-2)]">Add an archival photograph of the neighbourhood. It is read for where and when it was taken, you check that, and the map retraces it: the city of that year, seen from where the camera stood.</p>
        <label for="study-file" class="font-display mt-4 block cursor-pointer border border-dashed border-black/30 px-4 py-6 text-center text-xs tracking-wide text-[var(--ink-2)] uppercase hover:border-[#1f1f1f]">Choose a photograph</label>
        <input id="study-file" type="file" accept="image/*" onchange={chooseFile} class="sr-only" />

        <p class="font-display mt-5 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Or try one from the archive <span class="ml-1 bg-[#1f1f1f] px-1.5 py-0.5 text-white">Demo</span></p>
        <div class="mt-2 grid grid-cols-2 gap-2">
          {#each samples as s, k (s.photo.file)}
            <button type="button" onclick={() => trySample(k)} class="group cursor-pointer text-left">
              <img src={base + s.photo.file} alt={s.photo.alt} class="h-24 w-full object-cover grayscale group-hover:opacity-80" />
              <span class="mt-1 block text-[11px] leading-snug text-[var(--ink-2)]">{s.photo.title}</span>
            </button>
          {/each}
        </div>
        <p class="mt-4 text-[10px] leading-snug text-[var(--ink-3)]">No AI model is connected yet. The two archive photographs carry a reading written ahead of time, to show how the study works. A photograph of your own is not read, and stays in this browser: you give its year and place yourself.</p>
      {:else if step === 'check'}
        <img src={image} alt={caption?.title ?? 'The photograph chosen'} class="max-h-56 w-full object-contain grayscale" />
        {#if caption}
          <p class="mt-1 text-[11px] leading-snug text-[var(--ink-3)]">{caption.title}. <a href={caption.url} target="_blank" rel="noreferrer" class="underline">{caption.credit}</a></p>
        {/if}

        {#if reading}
          <!-- what was read from the image: the model's part, here written ahead of time -->
          <p class="font-display mt-4 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">What was read from it <span class="ml-1 bg-[#1f1f1f] px-1.5 py-0.5 text-white">Demo</span></p>
          <ul class="mt-1.5 space-y-1.5">
            {#each reading.evidence as e (e.text)}
              <li class="flex items-baseline gap-2 text-xs leading-snug text-[var(--ink-2)]">
                <span class="font-display w-14 shrink-0 text-[10px] tracking-wide uppercase {e.kind === 'inferred' ? 'text-[var(--ink-3)] italic' : 'text-[var(--ink)]'}">{KIND[e.kind]}</span>
                <span>{e.text}</span>
              </li>
            {/each}
          </ul>
          {#if reading.caution}
            <p class="mt-2 border-l-2 border-[#1f1f1f] pl-2 text-xs leading-snug text-[var(--ink-2)]">{reading.caution}</p>
          {/if}
          <p class="mt-2 text-[10px] leading-snug text-[var(--ink-3)]">This reading was written by hand in the form a model would give it. The place, direction and date below are the archive’s own. {reading.yearNote}</p>
        {:else}
          <p class="mt-3 border-l-2 border-[#1f1f1f] pl-2 text-xs leading-snug text-[var(--ink-2)]">No AI model is connected, so nothing has been read from this photograph. Give what you know of it below.</p>
        {/if}

        <!-- the proposal, for the visitor to accept or correct -->
        <p class="font-display mt-4 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">{reading ? 'Is this right? Change anything that is not' : 'When and where'}</p>
        <div class="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-xs">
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
        {#if changed}<p class="mt-2 text-[11px] text-[var(--ink-3)]">You have changed the reading’s proposal; the map will use what you have given.</p>{/if}

        <div class="mt-4 flex items-center gap-3">
          <button type="button" onclick={retrace} disabled={!yearOk || !at} class="font-display cursor-pointer bg-[#1f1f1f] px-3 py-1.5 text-xs tracking-wide text-white uppercase disabled:cursor-default disabled:opacity-40">Retrace it on the map</button>
          <button type="button" onclick={reset} class="font-display cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Another photograph</button>
        </div>
      {:else if context && year != null && at}
        {@const card = cards.get(context.card)}
        <img src={image} alt={caption?.title ?? 'The photograph on the map'} class="max-h-44 w-full object-contain grayscale" />
        <p class="font-display mt-2 text-sm font-semibold tabular-nums">{year} · {at.label}{#if wayOf(bearing)}, looking {wayOf(bearing)}{/if}</p>
        <p class="mt-1 text-[11px] leading-snug text-[var(--ink-3)]">{reading && !changed ? 'Place, direction and date as the archive gives them.' : 'Year and place as you gave them; they are not checked.'}</p>

        <!-- from here down, everything is worked out from the project's own data -->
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

        <div class="mt-4 flex items-center gap-4">
          <button type="button" onclick={() => (step = 'check')} class="font-display cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Change the year or place</button>
          <button type="button" onclick={reset} class="font-display cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Another photograph</button>
        </div>
      {/if}
    </div>
  </aside>
{/if}
