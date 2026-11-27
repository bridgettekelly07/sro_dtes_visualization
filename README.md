# SRO DTES Visualization

**Live app: https://bridgettekelly07.github.io/sro_dtes_visualization/**

The site is rebuilt and published by GitHub Actions on every push to `chapter-8`, `chapter-6`, `chapter-5` or `main`.

Svelte 5 + TypeScript + Tailwind CSS, built with Vite.

```bash
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # production build to dist/
npm run check    # type-check
```

## Study a photograph

The page's one AI component, for now (`src/lib/study/PhotoStudy.svelte`). A visitor adds an archival
photograph and the map is built around it at once, with no steps between:

- In the Downtown Eastside, the story's map goes to the city of that year, stands where the camera stood
  and looks the way it looked, with the SRO hotels of that year in red; the panel lists the hotels in front
  of the camera and what each is now, the hotels nearby, and the cards of that time.
- Anywhere else, a map of that place drawn from open data, with a handful of numbered points picked out on
  it. Choosing a point tells what the sources say of it (`src/lib/study/places.ts`, each statement with its
  source and how the point was placed).

A place's storyline runs along the bottom of its map as a line of numbered points, the chapter rail turned
on its side. Choosing a point redraws the place as it stood then (`src/lib/study/scenes.ts`): forest where
it had not been cut, only the streets and buildings there yet, and what has since gone put back; "Today"
ends the line. The scenes are staged by rule from the sources' account, not surveyed, and each says what it
assumes.

Where and when a photograph was taken is meant to be read from it by an AI model, and no model is connected
yet. The sample photographs carry readings written ahead of time (`src/lib/study/demo.ts`), marked DEMO and
folded away under "How it was placed"; a visitor's own photograph is not read, stays in their browser, and
they are asked its year and place before the map is built.

A photograph can be dropped anywhere on the page. One taken outside the Downtown Eastside is retraced on
a map of its own place, drawn from open data in the same manner (`src/lib/study/PlaceMap.svelte`). A place
is drawn ahead of time by `node scripts/build-place.mjs <slug> "<name>" <west> <south> <east> <north>`,
which fetches OpenStreetMap and open terrain tiles and writes `public/data/places/<slug>.json`; Ioco is the
one drawn so far. Such a map shows the ground and what is mapped there today, not what stood in the past:
the nearest it comes is to draw solid the buildings inside a mapped heritage conservation area and the rest
faint. A map of a photograph's own time would need a plan of that time traced onto the ground, as Goad's
atlas was for the Downtown Eastside.

Two things are switched off in `MapStory.svelte` while this is developed, each by one flag, with their code
and data kept: the hotels' side stories (`SIDE_STORIES`) and the question box below (`ASK_BOX`).

## Ask the map (switched off)

A visitor can put a question to the map. A language model (Claude) answers it from the page's own record
and nothing else, and the map answers with it:

- A question about which of today's hotels match something ("privately owned and built by 1914") comes back
  from the model as a filter over the hotel list. The page applies the filter to its own data, turns the
  matching buildings red, and shows the count, the rooms and the names. Those figures are counted from the
  data, never written by the model.
- Any other answer names the cards and sources it rests on; choosing a card goes to it.
- A question about one hotel can go and stand in front of it.

Where things are:

| | |
|---|---|
| `src/lib/ask/AskBox.svelte` | the box on the page |
| `src/lib/ask/hotels.ts` | the hotel list as one table, and the filter applied to it |
| `src/lib/ask/corpus.ts` | the record the model reads: every card, side story, room count, hotel and source |
| `server/ask.ts` | the one place the model is called, with its instructions |
| `worker/` | the same handler as a Cloudflare Worker, for the published site (not yet deployed) |

While developing, the dev server answers questions itself. It needs an Anthropic API key, in a file named
`.env.local` beside this README (git ignores it):

```
ANTHROPIC_API_KEY=...
```

Without a key, and on the published site (which is static and cannot hold one), the box runs as a
demonstration: it is marked DEMO and answers only its four example questions, from replies written ahead of
time in `src/lib/ask/demo.ts`. The map's side of each answer (the filter, the count, the red buildings, the
links, going to a hotel) is real either way. For real answers on the published site, build it with
`VITE_ASK_URL` set to the address of a deployed handler. To deploy the one in `worker/`: run
`node scripts/build-ask-corpus.mjs` (again whenever the cards or data change), then from `worker/` run
`npx wrangler secret put ANTHROPIC_API_KEY` and `npx wrangler deploy`. Each question costs money on the
key's account, so set a spending limit on it before the address is public.
