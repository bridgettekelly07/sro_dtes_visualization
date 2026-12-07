<script lang="ts">
  /**
   * What people have added to a card of the story (src/lib/study/contributions.svelte.ts), shown inside the card
   * under its own heading and in its own colour, apart from the story's text. One is open at a time; choosing
   * one shows where it is on the map.
   */
  import { pictureOf, type Contribution } from '../study/contributions.svelte'

  let {
    items,
    open = null,
    onOpen,
    onRemove,
    onAdd,
  }: {
    items: Contribution[]
    /** The id of the one that is open. */
    open?: string | null
    onOpen: (id: string | null) => void
    onRemove: (id: string) => void
    onAdd: () => void
  } = $props()
  const current = $derived(items.find((c) => c.id === open) ?? null)
  const WHAT = { photograph: 'Photograph', map: 'Map', document: 'Document', story: 'Story' }
</script>

<div class="mt-4 border-t border-dotted border-[#2f5d62] pt-3">
  <p class="font-display flex items-baseline justify-between text-[10px] tracking-widest text-[#2f5d62] uppercase">
    <span><button type="button" onclick={onAdd} aria-label="Add to the story" title="Add to the story" class="-my-1 -ml-1 cursor-pointer px-1 py-1 text-sm leading-none hover:text-[var(--ink)]">◌</button>Added to this part of the story{#if items.length} <span class="tabular-nums">· {items.length}</span>{/if}</span>
    <button type="button" onclick={onAdd} class="cursor-pointer underline decoration-dotted hover:text-[var(--ink)]">Add to the story</button>
  </p>
  {#if items.length}
    <ul class="mt-2 flex gap-1.5 overflow-x-auto">
      {#each items as c (c.id)}
        <li>
          <button
            type="button"
            onclick={() => onOpen(c.id === open ? null : c.id)}
            aria-pressed={c.id === open}
            aria-label="{c.title}, {c.when}"
            title="{c.title}, {c.when}"
            class="block h-12 w-16 shrink-0 cursor-pointer overflow-hidden rounded-sm border-2 {c.id === open ? 'border-[#2f5d62]' : 'border-transparent opacity-80 hover:opacity-100'}"
          >
            {#if c.image}
              <img src={pictureOf(c)} alt="" class="h-full w-full object-cover grayscale" />
            {:else}
              <!-- words: their opening, set small, as a slip of paper -->
              <span class="block h-full w-full bg-[#2f5d62]/10 px-1 py-0.5 text-left text-[7px] leading-[1.25] text-[#2f5d62]">“{(c.text ?? c.title).slice(0, 60)}</span>
            {/if}
          </button>
        </li>
      {/each}
    </ul>
    {#if current}
      <figure class="mt-2 border-l-4 border-[#2f5d62] bg-[#2f5d62]/8 p-2.5">
        {#if current.image}
          <img src={pictureOf(current)} alt={current.title} class="max-h-[24vh] w-full rounded-sm object-contain" />
        {:else if current.text}
          <blockquote class="max-h-[30vh] overflow-y-auto text-sm leading-relaxed whitespace-pre-line text-[var(--ink)]">{current.text}</blockquote>
        {/if}
        <figcaption class="mt-2 text-xs leading-snug text-[var(--ink-2)]">
          <span class="font-display font-semibold tracking-wide text-[var(--ink)] uppercase">{current.title}</span>
          <span class="tabular-nums"> · {current.when}</span>
          <span class="font-display ml-1 text-[9px] tracking-widest text-[#2f5d62] uppercase">{WHAT[current.kind ?? 'photograph']}</span>
          <span class="block text-[var(--ink-3)]">{current.place}</span>
          {#if current.note}<span class="mt-1.5 block leading-relaxed">“{current.note}”</span>{/if}
          <span class="mt-1.5 block text-[var(--ink-3)]">
            Added by {current.by || 'a visitor'}{current.example ? ', as an example' : ''}, {current.added}.
            {#if current.credit}{#if current.url}<a href={current.url} target="_blank" rel="noreferrer" class="underline decoration-dotted">{current.credit}</a>{:else}{current.credit}{/if}.{/if}
            {current.read === 'model' ? 'Its year, place and card were read by an AI model and agreed by the person adding it.' : 'Its year and place were given by the person adding it.'}
            Not checked by the project.
          </span>
          {#if !current.example}
            <button type="button" onclick={() => onRemove(current.id)} class="mt-1.5 block cursor-pointer text-[var(--ink-3)] underline decoration-dotted hover:text-[#8e4233]">Take it off the map</button>
          {/if}
        </figcaption>
      </figure>
    {/if}
  {:else}
    <p class="mt-1.5 text-xs leading-snug text-[var(--ink-3)]">Nothing has been added here yet. A photograph, a map, a document or a story you hold of this time and place can stand beside the story.</p>
  {/if}
</div>
