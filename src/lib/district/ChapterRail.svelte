<script lang="ts">
  /**
   * Where you are in the story, and the way around it: a dotted line along the bottom of the window (from a
   * window 640 px wide up), clear of the cards, with every dot spaced evenly along it: a large dot for each
   * chapter and, after the chapter being told, a small dot for each of its cards. Dots fill in as you reach them.
   * Choosing a chapter's dot goes to that chapter's first card; choosing a card's dot goes to the card.
   * A name shows above its dot when the dot is pointed at, so the line stays out of the way of the map.
   * A card that carries a hotel's side story has a small red diamond above its dot.
   * A chapter or a card that people have added to has a small dotted ring above its dot.
   */
  let {
    chapters,
    current,
    cards,
    added = {},
    active,
    onGo,
    onChapter,
  }: {
    chapters: { id: string; index: number; title: string; period: { start: number; end: number | null } }[]
    current: string
    cards: { title: string; kicker: string; tale?: boolean; added?: number }[]
    /** How many photographs people have added to each chapter, by its id. */
    added?: Record<string, number>
    active: number
    onGo: (card: number) => void
    onChapter: (id: string) => void
  } = $props()

  const currentIndex = $derived(chapters.find((c) => c.id === current)?.index ?? 0)
  // a name above its dot, shown when the dot is pointed at; near either end of the line it keeps inside the window
  const side = $derived(currentIndex <= 2 ? 'left-0' : currentIndex >= chapters.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2')
  const sideOf = (index: number) => (index <= 2 ? 'left-0' : index >= chapters.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2')
  const label =
    'font-display pointer-events-none absolute bottom-full mb-3 rounded-sm bg-white/95 px-1.5 py-0.5 tracking-wide whitespace-nowrap uppercase shadow-sm transition-opacity opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
</script>

<nav aria-label="Chapters" class="pointer-events-none fixed right-6 bottom-3 left-6 z-20 hidden sm:block">
  <ol class="relative flex w-full items-center justify-between">
    <!-- the dotted line behind the dots -->
    <span aria-hidden="true" class="absolute top-1/2 right-1.5 left-1.5 -translate-y-1/2 border-t border-dotted border-[var(--ink-3)]"></span>
    {#each chapters as chapter (chapter.id)}
      {@const reached = chapter.index <= currentIndex}
      <li class="relative flex w-3 justify-center">
        <button
          type="button"
          onclick={() => onChapter(chapter.id)}
          aria-label="Chapter {chapter.index}: {chapter.title}"
          aria-current={chapter.id === current ? 'step' : undefined}
          class="group pointer-events-auto relative flex cursor-pointer items-center px-1.5 py-2"
        >
          <span class="block h-3 w-3 shrink-0 rounded-full border border-[var(--ink)] transition-colors duration-500 group-hover:ring-2 group-hover:ring-[var(--ink)]/25 {reached ? 'bg-[var(--ink)]' : 'bg-[var(--m3-sky)]'}"></span>
          {#if added[chapter.id] && chapter.id !== current}<span aria-hidden="true" title="{added[chapter.id]} added" class="absolute -top-1 left-1/2 block h-2 w-2 -translate-x-1/2 rounded-full border border-dotted border-[#2f5d62] bg-white"></span>{/if}
          <span class="{label} {sideOf(chapter.index)} text-[10px] {chapter.id === current ? 'font-semibold text-[var(--ink)]' : 'text-[var(--ink-2)]'}">{chapter.index} · {chapter.title}{added[chapter.id] ? ` · ${added[chapter.id]} added` : ''}</span>
        </button>
      </li>
      {#if chapter.id === current}
        {#each cards as card, i (i)}
          <li class="relative flex w-3 justify-center">
            <button
              type="button"
              onclick={() => onGo(i)}
              aria-label="{card.kicker}: {card.title}{card.tale ? ' (with a hotel side story)' : ''}{card.added ? ' (added)' : ''}"
              aria-current={i === active ? 'step' : undefined}
              class="group pointer-events-auto relative flex cursor-pointer items-center px-1.5 py-2.5"
            >
              <span class="block h-1.5 w-1.5 shrink-0 rounded-full border transition-colors duration-500 group-hover:ring-2 group-hover:ring-[var(--ink)]/25 {card.added ? 'border-[#2f5d62]' : 'border-[var(--ink)]'} {i <= active ? (card.added ? 'bg-[#2f5d62]' : 'bg-[var(--ink)]') : 'bg-[var(--m3-sky)]'} {i === active ? 'ring-2 ring-[var(--ink)]/25' : ''}"></span>
              <!-- a card that carries a hotel's side story: a red mark above its dot -->
              {#if card.tale}<span aria-hidden="true" class="absolute top-0 left-1/2 block h-1.5 w-1.5 -translate-x-1/2 rotate-45 bg-[#8e4233]"></span>{/if}
              <!-- a card someone added: a dotted ring around its dot -->
              {#if card.added}<span aria-hidden="true" class="absolute top-1/2 left-1/2 block h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dotted border-[#2f5d62]"></span>{/if}
              <span class="{label} {side} text-[9px] {i === active ? 'font-semibold text-[var(--ink)]' : 'text-[var(--ink-3)]'}">{card.kicker} · {card.title}</span>
            </button>
          </li>
        {/each}
      {/if}
    {/each}
  </ol>
</nav>
