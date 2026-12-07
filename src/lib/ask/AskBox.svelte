<script lang="ts">
  /**
   * Asking the map. A visitor types a question; a language model (Claude) answers it from the page's own
   * record and nothing else (server/ask.ts), and the map answers with it:
   *   - a question about which of today's hotels match something comes back as a filter, which is applied
   *     here to the project's hotel list; the matching buildings turn red on the map, and the count, the
   *     rooms and the names shown are worked out from the list, not written by the model;
   *   - any other answer names the cards it rests on, and choosing one goes to that card;
   *   - a question about one hotel can go and stand in front of it.
   * It also takes a photograph: the visitor adds an archival image and says when and where it was taken, and
   * the map is built around it (MapStory.svelte, placePhoto). The image is not read by anything and never
   * leaves the browser.
   * What the model wrote and what the data says are kept visibly apart.
   */
  import { tick } from 'svelte'
  import { sourceById } from '../data/sources'
  import { applyFilter, drawnHotels, filterWords, nearestHotel, type HotelRow } from './hotels'
  import type { AskReply, AskTurn, PhotoContext, PlacedPhoto } from './types'
  import { demoReplies, demoReply } from './demo'

  let {
    endpoint,
    cards,
    onShow,
    onClear,
    onCard,
    onHotel,
    onPickPlace,
    onPhoto,
    onPhotoClear,
    onTale,
  }: {
    /** Where questions are sent. Empty: no model can be reached, and the box answers its examples from prewritten replies (demo.ts). */
    endpoint: string
    /** Every card by id, to name the ones an answer cites. */
    cards: Map<string, { title: string; kicker: string; chapter: number }>
    /** Pick these hotels out on the map, under this label in its key. */
    onShow: (names: Set<string>, label: string) => void
    onClear: () => void
    onCard: (id: string) => void
    /** Go and stand in front of a hotel; false if it has no footprint to go to. */
    onHotel: (name: string) => boolean
    /** Wait for a click on the map and give back where it fell; the function returned stops waiting. */
    onPickPlace: (done: (at: { lon: number; lat: number }) => void) => () => void
    /** Build the map around a photograph, and say what is near it. */
    onPhoto: (photo: PlacedPhoto) => PhotoContext
    onPhotoClear: () => void
    /** Open the side story of a hotel, told from a card. */
    onTale: (card: string, name: string) => void
  } = $props()

  const EXAMPLES = demoReplies.map((d) => d.question)

  let open = $state(false)
  let question = $state('')
  let busy = $state(false)
  let error = $state('')
  let asked = $state('')
  let reply = $state<AskReply | null>(null)
  let matches = $state<HotelRow[]>([])
  let history: AskTurn[] = []
  // true once a reply has come from the prewritten ones and not from a model
  let demo = $state(false)
  $effect(() => { if (!endpoint) demo = true })
  let field = $state<HTMLInputElement | null>(null)

  // ---- a photograph placed on the map ----
  let mode = $state<'ask' | 'photo'>('ask')
  let photoUrl = $state('')
  let photoYear = $state<number | null>(null)
  let photoAt = $state<{ lon: number; lat: number; label: string } | null>(null)
  let picking = $state(false)
  let stopPicking: (() => void) | null = null
  let built = $state<{ photo: PlacedPhoto; label: string; context: PhotoContext } | null>(null)
  const yearOk = $derived(photoYear != null && photoYear >= 1860 && photoYear <= new Date().getFullYear())

  function chooseFile(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0]
    if (!file) return
    if (photoUrl) URL.revokeObjectURL(photoUrl)
    photoUrl = URL.createObjectURL(file)
  }
  function pickOnMap() {
    if (picking) { stopPicking?.(); picking = false; return }
    picking = true
    stopPicking = onPickPlace((at) => {
      picking = false
      const near = nearestHotel(at)
      photoAt = { ...at, label: near && near.metres <= 40 ? `at ${nice(near.name)}` : `${at.lat.toFixed(4)}° N, ${Math.abs(at.lon).toFixed(4)}° W${near ? `, ${near.metres} m from ${nice(near.name)}` : ''}` }
    })
  }
  function chooseHotel(name: string) {
    const h = drawnHotels.find((d) => d.name === name)
    if (h) photoAt = { lon: h.lon, lat: h.lat, label: `at ${nice(h.name)}` }
  }
  function build() {
    if (!photoUrl || !yearOk || !photoAt || photoYear == null) return
    const photo = { url: photoUrl, year: photoYear, lon: photoAt.lon, lat: photoAt.lat, bearing: null }
    built = { photo, label: photoAt.label, context: onPhoto(photo) }
  }
  function another() {
    stopPicking?.()
    picking = false
    built = null
    photoAt = null
    photoYear = null
    if (photoUrl) URL.revokeObjectURL(photoUrl)
    photoUrl = ''
    onPhotoClear()
  }

  const fmt = (n: number) => n.toLocaleString('en-CA')
  const nice = (name: string) => name.replace(/\w\S*/g, (w) => w[0] + w.slice(1).toLowerCase())
  const rooms = $derived(matches.reduce((a, r) => a + r.rooms, 0))
  const offMap = $derived(matches.filter((r) => !r.drawn).length)

  async function send(text = question) {
    const q = text.trim()
    if (!q || busy) return
    busy = true
    error = ''
    asked = q
    question = ''
    try {
      const response = endpoint ? await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q, history }) }).catch(() => null) : null
      const body = response ? await response.json().catch(() => null) : null
      if (response?.ok && body) {
        reply = body as AskReply
        demo = false
      } else if (!response || response.status === 503) {
        // no model to ask: the examples are answered from the prewritten replies
        demo = true
        await new Promise((r) => setTimeout(r, 500))
        const canned = demoReply(q)
        if (!canned) throw new Error('This is a demonstration with no model behind it yet, so it can only answer the example questions below.')
        reply = canned
      } else throw new Error(body?.error ?? 'The question could not be answered.')
      history = [...history, { question: q, answer: reply.answer }].slice(-4)
      matches = reply.filter ? applyFilter(reply.filter) : []
      const onMap = matches.filter((r) => r.drawn)
      if (reply.filter && onMap.length) onShow(new Set(onMap.map((r) => r.name)), reply.filter.label)
      else onClear()
      if (reply.hotel && !reply.filter) onHotel(reply.hotel)
    } catch (e) {
      reply = null
      matches = []
      error = e instanceof TypeError ? 'The model could not be reached.' : e instanceof Error ? e.message : 'The question could not be answered.'
    } finally {
      busy = false
    }
  }

  function clear() {
    reply = null
    matches = []
    asked = ''
    error = ''
    onClear()
  }

  async function toggle() {
    open = !open
    if (open) {
      await tick()
      field?.focus()
    }
  }
</script>

{#if !open}
  <button
    type="button"
    onclick={toggle}
    class="font-display pointer-events-auto fixed bottom-12 left-1/2 z-30 -translate-x-1/2 cursor-pointer bg-[#1f1f1f] px-4 py-2 text-xs tracking-wide text-white uppercase shadow-sm hover:bg-[#8e4233]"
  >
    Ask the map
  </button>
{:else}
  <aside aria-label="Ask the map" class="pointer-events-auto fixed right-4 bottom-4 z-30 flex max-h-[80dvh] w-[calc(100vw-2rem)] max-w-md flex-col rounded-lg bg-white/95 shadow-sm backdrop-blur-sm">
    <header class="flex items-center justify-between px-5 pt-4">
      <p class="font-display text-xs tracking-wide text-[var(--ink-3)] uppercase">Ask the map{#if demo} <span class="ml-1 bg-[#8e4233] px-1.5 py-0.5 text-[10px] tracking-widest text-white">Demo</span>{/if}</p>
      <button type="button" onclick={toggle} aria-label="Close" class="font-display cursor-pointer px-1 text-sm text-[var(--ink-3)] hover:text-[var(--ink)]">✕</button>
    </header>

    <!-- two things the box does: answer a question, or take a photograph -->
    <div class="font-display mt-2 flex gap-1 px-5 text-[11px] tracking-wide uppercase">
      <button type="button" onclick={() => (mode = 'ask')} aria-pressed={mode === 'ask'} class="cursor-pointer border px-2 py-1 {mode === 'ask' ? 'border-[#1f1f1f] bg-[#1f1f1f] text-white' : 'border-black/20 text-[var(--ink-2)]'}">Ask a question</button>
      <button type="button" onclick={() => (mode = 'photo')} aria-pressed={mode === 'photo'} class="cursor-pointer border px-2 py-1 {mode === 'photo' ? 'border-[#1f1f1f] bg-[#1f1f1f] text-white' : 'border-black/20 text-[var(--ink-2)]'}">Place a photograph</button>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-3" aria-live="polite">
      {#if mode === 'photo' && built}
        {@const c = built.context}
        {@const card = cards.get(c.card)}
        <img src={built.photo.url} alt="The photograph placed on the map" class="max-h-40 w-full object-contain grayscale" />
        <p class="font-display mt-2 text-sm font-semibold tabular-nums">{built.photo.year} · {built.label}</p>
        <p class="mt-1 text-[11px] leading-snug text-[var(--ink-3)]">The year and the place are as you gave them; nothing was read from the image.</p>

        <div class="mt-3 border-l-4 border-[#8e4233] bg-[#8e4233]/8 px-3 py-2.5">
          <p class="text-sm leading-relaxed text-[var(--ink-2)]">
            The map shows the city as the story draws it {c.cardYear === built.photo.year ? 'that year' : `at its nearest card before then (${c.cardYear})`}, with the photograph standing where it was taken.
            The red buildings are the <span class="font-semibold tabular-nums">{c.standing}</span> of today’s SRO hotels that the property records have standing by {built.photo.year}.
          </p>
          {#if card}
            <button type="button" onclick={() => onCard(c.card)} class="mt-1.5 cursor-pointer text-left text-xs text-[var(--ink-2)] underline decoration-dotted hover:text-[#8e4233]">Chapter {card.chapter} · {card.title} <span class="text-[var(--ink-3)]">({card.kicker})</span> →</button>
          {/if}
        </div>

        <p class="font-display mt-3 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">SRO hotels within 200 m, standing by {built.photo.year}</p>
        {#if c.hotels.length}
          <ul class="mt-1 flex max-h-24 flex-wrap gap-1 overflow-y-auto">
            {#each c.hotels as h (h.name)}
              <li><button type="button" onclick={() => onHotel(h.name)} title="Built {h.built} · {h.metres} m away" class="font-display cursor-pointer border border-[#8e4233] px-1.5 py-0.5 text-[10px] tracking-wide text-[#8e4233] uppercase hover:bg-[#8e4233] hover:text-white">{nice(h.name)} <span class="tabular-nums opacity-70">{h.metres} m</span></button></li>
            {/each}
          </ul>
        {:else}
          <p class="mt-1 text-xs text-[var(--ink-2)]">None of today’s SRO hotels is recorded standing that near by then.</p>
        {/if}

        {#if c.tales.length}
          <p class="font-display mt-3 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Hotel stories within 400 m</p>
          <ul class="mt-1 flex flex-col items-start gap-1">
            {#each c.tales as t (t.name)}
              <li><button type="button" onclick={() => onTale(t.card, t.name)} class="cursor-pointer text-left text-xs text-[var(--ink-2)] underline decoration-dotted hover:text-[#8e4233]">◆ {t.name} <span class="text-[var(--ink-3)] tabular-nums">({t.span[0]} to {t.span[1]}, {t.metres} m away)</span> →</button></li>
            {/each}
          </ul>
        {/if}

        {#if c.cards.length}
          <p class="font-display mt-3 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Told around that time</p>
          <ul class="mt-1 flex flex-col items-start gap-1">
            {#each c.cards as id (id)}
              {@const other = cards.get(id)}
              {#if other}
                <li><button type="button" onclick={() => onCard(id)} class="cursor-pointer text-left text-xs text-[var(--ink-2)] underline decoration-dotted hover:text-[#8e4233]">Chapter {other.chapter} · {other.title} <span class="text-[var(--ink-3)]">({other.kicker})</span> →</button></li>
              {/if}
            {/each}
          </ul>
        {/if}

        <button type="button" onclick={another} class="font-display mt-3 cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Take it off the map</button>
      {:else if mode === 'photo'}
        <p class="text-sm leading-relaxed text-[var(--ink-2)]">Add an archival photograph and say when and where it was taken. The map is then built around it: the city of that year, its hotels in red, and what the story tells of that place and time.</p>

        <label class="font-display mt-3 block text-[10px] tracking-widest text-[var(--ink-3)] uppercase" for="ask-photo-file">1 · The photograph</label>
        <input id="ask-photo-file" type="file" accept="image/*" onchange={chooseFile} class="mt-1 block w-full text-xs text-[var(--ink-2)] file:mr-2 file:cursor-pointer file:border-0 file:bg-[#1f1f1f] file:px-2 file:py-1 file:text-xs file:text-white" />
        {#if photoUrl}<img src={photoUrl} alt="The photograph chosen" class="mt-2 max-h-36 w-full object-contain grayscale" />{/if}

        <label class="font-display mt-3 block text-[10px] tracking-widest text-[var(--ink-3)] uppercase" for="ask-photo-year">2 · The year it was taken</label>
        <input id="ask-photo-year" type="number" min="1860" max={new Date().getFullYear()} bind:value={photoYear} placeholder="e.g. 1912" class="mt-1 w-28 border border-black/20 bg-white px-2 py-1 text-sm tabular-nums outline-none focus:border-[#8e4233]" />

        <p class="font-display mt-3 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">3 · Where it was taken</p>
        <div class="mt-1 flex flex-wrap items-center gap-2">
          <button type="button" onclick={pickOnMap} class="font-display cursor-pointer border px-2 py-1 text-[11px] tracking-wide uppercase {picking ? 'border-[#8e4233] bg-[#8e4233] text-white' : 'border-black/30 text-[var(--ink-2)]'}">{picking ? 'Now click the map…' : 'Click the map'}</button>
          <select aria-label="Or choose a hotel" onchange={(e) => chooseHotel(e.currentTarget.value)} class="min-w-0 flex-1 border border-black/20 bg-white px-1 py-1 text-xs">
            <option value="">or choose a hotel</option>
            {#each drawnHotels as h (h.name)}
              <option value={h.name}>{nice(h.name)}</option>
            {/each}
          </select>
        </div>
        {#if photoAt}<p class="mt-1.5 text-xs text-[var(--ink-2)]">Placed {photoAt.label}.</p>{/if}

        <button type="button" onclick={build} disabled={!photoUrl || !yearOk || !photoAt} class="font-display mt-4 cursor-pointer bg-[#1f1f1f] px-3 py-1.5 text-xs tracking-wide text-white uppercase disabled:cursor-default disabled:opacity-40">Build the map around it</button>
        <p class="mt-3 text-[10px] leading-snug text-[var(--ink-3)]">The photograph stays in this browser and is not sent anywhere. No AI reads it: its year and place are as you give them, and are not checked.</p>
      {:else if busy}
        <p class="font-display text-sm font-semibold">{asked}</p>
        <p class="mt-2 text-sm text-[var(--ink-3)]">Reading the record…</p>
      {:else if error}
        <p class="font-display text-sm font-semibold">{asked}</p>
        <p class="mt-2 text-sm text-[#8e4233]">{error}</p>
        {#if demo}
          <ul class="mt-3 flex flex-col items-start gap-1.5">
            {#each EXAMPLES as example (example)}
              <li><button type="button" onclick={() => send(example)} class="cursor-pointer text-left text-xs text-[var(--ink-2)] underline decoration-dotted hover:text-[#8e4233]">{example}</button></li>
            {/each}
          </ul>
        {/if}
      {:else if reply}
        <p class="font-display text-sm font-semibold">{asked}</p>
        {#if !reply.inRecord}
          <p class="font-display mt-2 text-[10px] tracking-widest text-[#8e4233] uppercase">Not in the record</p>
        {/if}
        <p class="mt-2 text-sm leading-relaxed text-[var(--ink-2)]">{reply.answer}</p>

        {#if reply.filter}
          <!-- worked out from the hotel list, not written by the model -->
          <div class="mt-3 border-l-4 border-[#8e4233] bg-[#8e4233]/8 px-3 py-2.5">
            {#if matches.length}
              <p class="font-display text-2xl font-semibold tracking-tight tabular-nums">{fmt(matches.length)} <span class="text-sm font-normal">{matches.length === 1 ? 'building' : 'buildings'},</span> {fmt(rooms)} <span class="text-sm font-normal">rooms</span></p>
            {:else}
              <p class="text-sm">No building on the list matches.</p>
            {/if}
            <p class="mt-1 text-xs text-[var(--ink-2)]">{filterWords(reply.filter).join(' · ') || 'every building on the list'}</p>
            {#if matches.length}
              <ul class="mt-2 flex max-h-28 flex-wrap gap-1 overflow-y-auto">
                {#each matches as r (r.name)}
                  <li>
                    {#if r.drawn}
                      <button type="button" onclick={() => onHotel(r.name)} title="{r.address} · {r.rooms} rooms" class="font-display cursor-pointer border border-[#8e4233] px-1.5 py-0.5 text-[10px] tracking-wide text-[#8e4233] uppercase hover:bg-[#8e4233] hover:text-white">{nice(r.name)}</button>
                    {:else}
                      <span title="{r.address} · {r.rooms} rooms · no footprint in the project" class="font-display inline-block border border-dashed border-[var(--ink-3)] px-1.5 py-0.5 text-[10px] tracking-wide text-[var(--ink-3)] uppercase">{nice(r.name)}</span>
                    {/if}
                  </li>
                {/each}
              </ul>
            {/if}
            <p class="mt-2 text-[11px] leading-snug text-[var(--ink-3)]">
              Counted from the project’s list of the 2024 survey’s 143 buildings, not by the model.{#if offMap} {offMap} of these {offMap === 1 ? 'has' : 'have'} no footprint in the project and {offMap === 1 ? 'is' : 'are'} not on the map (dashed).{/if}
            </p>
          </div>
        {/if}

        {#if reply.stops.length}
          <p class="font-display mt-3 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Told on</p>
          <ul class="mt-1 flex flex-col items-start gap-1">
            {#each reply.stops as id (id)}
              {@const card = cards.get(id)}
              {#if card}
                <li><button type="button" onclick={() => onCard(id)} class="cursor-pointer text-left text-xs text-[var(--ink-2)] underline decoration-dotted hover:text-[#8e4233]">Chapter {card.chapter} · {card.title} <span class="text-[var(--ink-3)]">({card.kicker})</span> →</button></li>
              {/if}
            {/each}
          </ul>
        {/if}

        {#if reply.sources.length}
          <p class="font-display mt-3 text-[10px] tracking-widest text-[var(--ink-3)] uppercase">Sources</p>
          <ul class="mt-1 space-y-0.5 text-[11px] leading-snug text-[var(--ink-3)]">
            {#each reply.sources as id (id)}
              {@const s = sourceById.get(id)}
              {#if s}
                <li>{#if s.url}<a href={s.url} target="_blank" rel="noreferrer" class="underline">{s.title}</a>{:else}{s.title}{/if}, {s.author}, {s.year}</li>
              {/if}
            {/each}
          </ul>
        {/if}

        <button type="button" onclick={clear} class="font-display mt-3 cursor-pointer text-[10px] tracking-widest text-[var(--ink-3)] uppercase underline hover:text-[var(--ink)]">Clear</button>
      {:else}
        <p class="text-sm leading-relaxed text-[var(--ink-2)]">Ask about the hotels, the rooms or anything told on these cards. The answer comes only from this page’s record, and the map shows it.</p>
        <ul class="mt-3 flex flex-col items-start gap-1.5">
          {#each EXAMPLES as example (example)}
            <li><button type="button" onclick={() => send(example)} class="cursor-pointer text-left text-xs text-[var(--ink-2)] underline decoration-dotted hover:text-[#8e4233]">{example}</button></li>
          {/each}
        </ul>
      {/if}
    </div>

    {#if mode === 'ask'}
    <form class="flex gap-2 border-t border-black/10 px-5 py-3" onsubmit={(e) => { e.preventDefault(); send() }}>
      <input bind:this={field} bind:value={question} maxlength="400" placeholder="Ask a question" aria-label="Your question" disabled={busy} class="min-w-0 flex-1 border border-black/20 bg-white px-2 py-1.5 text-sm outline-none focus:border-[#8e4233]" />
      <button type="submit" disabled={busy || !question.trim()} class="font-display cursor-pointer bg-[#1f1f1f] px-3 py-1.5 text-xs tracking-wide text-white uppercase disabled:cursor-default disabled:opacity-40">Ask</button>
    </form>
    <p class="px-5 pb-3 text-[10px] leading-snug text-[var(--ink-3)]">{#if demo}Demonstration: no AI model is connected. The four example answers were written ahead of time from the cards they name; the counts and the buildings on the map are worked out live from the hotel list.{:else}The words are written by an AI model (Claude) from this page’s cards, hotel list and sources. It can misread them: the cards and sources it names are where to check.{/if}</p>
    {/if}
  </aside>
{/if}
