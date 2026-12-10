import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { execFile } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Asking the map, while developing: POST /api/ask is answered by server/ask.ts inside the dev server,
 * with the record built from the project's own data. The API key (ANTHROPIC_API_KEY) is
 * read from the environment or from .env or .env.local, which git ignores; it never reaches the page.
 * The published site is static, so it needs the same handler hosted somewhere: see worker/.
 */
function askDev(): Plugin {
  return {
    name: 'ask-dev',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      const keys = { ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY }
      server.middlewares.use('/api/ask', async (req, res) => {
        const send = (status: number, body: object) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(body))
        }
        if (req.method !== 'POST') return send(405, { error: 'POST a question.' })
        try {
          let raw = ''
          for await (const chunk of req) {
            raw += chunk
            if (raw.length > 20_000) return send(413, { error: 'Too long.' })
          }
          const { ask, modelFor } = await server.ssrLoadModule('/server/ask.ts')
          const record = await server.ssrLoadModule('/src/lib/ask/corpus.ts')
          const result = await ask(JSON.parse(raw || '{}'), { corpus: record.buildCorpus(), stopIds: record.stopIds, sourceIds: record.sourceIds, hotelNames: record.hotelNames }, modelFor(keys))
          send(result.ok ? 200 : result.status, result.ok ? result.reply : { error: result.error })
        } catch (error) {
          send(500, { error: error instanceof Error ? error.message : 'The question could not be answered.' })
        }
      })
      // A place the project has no map of, drawn on the spot for "Study a photograph": POST /api/place with the
      // name the model gave. The name is looked up in OpenStreetMap's gazetteer (Nominatim), so the position is
      // OpenStreetMap's and not the model's; then scripts/build-place.mjs draws about 2 km around it from open
      // data. The maps are kept in .cache/places (git ignores it) and served from there below.
      const drawn = resolve(process.cwd(), '.cache/places')
      const AGENT = 'place-map-builder/0.1'
      const slugOf = (name: string) => 'x-' + name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)
      const build = (args: string[]) => new Promise<string | null>((done) => execFile(process.execPath, ['scripts/build-place.mjs', ...args], { env: { ...process.env, PLACE_OUT: drawn }, timeout: 150_000 }, (error, _out, err) => done(error ? err || error.message : null)))
      server.middlewares.use('/api/place', async (req, res) => {
        const send = (status: number, body: object) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(body))
        }
        if (req.method !== 'POST') return send(405, { error: 'POST a place.' })
        try {
          let raw = ''
          for await (const chunk of req) {
            raw += chunk
            if (raw.length > 2000) return send(413, { error: 'Too long.' })
          }
          const asked = JSON.parse(raw || '{}') as { query?: unknown; area?: unknown }
          const names = [asked.query, asked.area].filter((n): n is string => typeof n === 'string' && !!n.trim()).map((n) => n.trim().slice(0, 160))
          if (!names.length) return send(400, { error: 'No place was named.' })
          let hit: { lat: string; lon: string; name?: string; display_name: string } | undefined, under = ''
          for (const name of names) {
            const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(name)}`, { headers: { 'User-Agent': AGENT } })
            if (!r.ok) return send(502, { error: `OpenStreetMap’s gazetteer could not be asked (${r.status}).` })
            hit = ((await r.json()) as (typeof hit)[])[0]
            under = name
            if (hit) break
          }
          if (!hit) return send(404, { error: `OpenStreetMap’s gazetteer has no place called “${names[0]}”.` })
          const lon = Number(hit.lon), lat = Number(hit.lat)
          const name = hit.name || hit.display_name.split(',')[0]
          const slug = slugOf(hit.display_name.split(',').slice(0, 3).join(' '))
          if (!existsSync(resolve(drawn, `${slug}.json`))) {
            // about 2.2 km across; where that holds more than OpenStreetMap hands out at once (a city centre), a smaller piece
            let failed: string | null = null
            for (const half of [1100, 600, 320]) {
              const dy = half / 110540, dx = half / (111320 * Math.cos((lat * Math.PI) / 180))
              failed = await build([slug, name, ...[lon - dx, lat - dy, lon + dx, lat + dy].map((v) => v.toFixed(5))])
              if (!failed) break
            }
            if (failed) {
              console.error('place:', failed)
              return send(502, { error: 'The map of this place could not be drawn from open data.' })
            }
          }
          send(200, { slug, name, found: hit.display_name, under, lon, lat })
        } catch (error) {
          send(500, { error: error instanceof Error ? error.message : 'The place could not be drawn.' })
        }
      })
      // A first site history of a place drawn on the spot, drafted by the model (server/story.ts): POST /api/story.
      // The things the place's map names are read from its file here, so a point's position is the map's own.
      // A draft is kept beside the map in .cache/places, so the same place is not researched twice.
      server.middlewares.use('/api/story', async (req, res) => {
        const send = (status: number, body: object) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(body))
        }
        if (req.method !== 'POST') return send(405, { error: 'POST a place.' })
        try {
          let raw = ''
          for await (const chunk of req) {
            raw += chunk
            if (raw.length > 20_000) return send(413, { error: 'Too long.' })
          }
          const asked = JSON.parse(raw || '{}') as { slug?: string; again?: boolean }
          if (typeof asked.slug !== 'string' || !/^x-[a-z0-9-]+$/.test(asked.slug)) return send(400, { error: 'Only a place drawn on the spot can be drafted.' })
          const file = resolve(drawn, `${asked.slug}.json`), keep = resolve(drawn, `${asked.slug}.story.json`)
          if (!existsSync(file)) return send(404, { error: 'This place has not been drawn yet.' })
          if (existsSync(keep) && !asked.again) return send(200, JSON.parse(readFileSync(keep, 'utf8')))
          type Named = { name?: string; lon?: number; lat?: number; ring?: [number, number][] }
          type Line = [number, number][]
          const place = JSON.parse(readFileSync(file, 'utf8')) as { bbox: number[]; named: Named[]; green: Named[]; ponds: Named[]; heritage: Named[]; sites: Named[]; buildings?: Named[]; roads?: Line[]; rail?: Line[]; piers?: Line[] }
          const mid = (ring: [number, number][]) => ({ lon: ring.reduce((t, q) => t + q[0], 0) / ring.length, lat: ring.reduce((t, q) => t + q[1], 0) / ring.length })
          const seen = new Set<string>()
          // what a point of the history can be tied to: the things the map names (buildings too), and, where a
          // place names little, the unnamed things a history most often speaks of: its piers, its railway, its main road
          const longest = (lines: Line[] = []) => lines.filter((l) => l?.length > 1).sort((p, q) => q.length - p.length)[0]
          const halfway = (l: Line) => ({ lon: l[l.length >> 1][0], lat: l[l.length >> 1][1] })
          const plain = [
            ...(place.piers ?? []).filter((l) => l?.length > 1).slice(0, 3).map((l, k, all) => ({ name: all.length > 1 ? `(a pier or wharf, unnamed, ${k + 1} of ${all.length})` : '(the pier or wharf, unnamed)', ...halfway(l) })),
            ...[longest(place.rail)].filter(Boolean).map((l) => ({ name: '(the railway line, unnamed)', ...halfway(l) })),
            ...[longest(place.roads)].filter(Boolean).map((l) => ({ name: '(the longest road, unnamed)', ...halfway(l) })),
          ]
          const ringed = (list: Named[], kind?: 'area' | 'building') => list.filter((a) => a.name && a.ring?.length).map((a) => ({ name: a.name, kind, ...mid(a.ring!) }))
          // areas and named buildings first, so a name the map also has as a bare point keeps its kind
          type Thing = { name?: string; kind?: 'area' | 'building'; lon?: number; lat?: number }
          const features = ([...ringed([...place.sites, ...place.heritage], 'area'), ...ringed(place.buildings ?? [], 'building'), ...place.named, ...ringed([...place.green, ...place.ponds]), ...plain] as Thing[])
            .filter((f) => f.name && Number.isFinite(f.lon) && Number.isFinite(f.lat) && !seen.has(f.name) && !!seen.add(f.name))
            .slice(0, 90)
            .map((f, k) => ({ id: `f${k + 1}`, name: f.name!, kind: f.kind, lon: f.lon!, lat: f.lat! }))
          const { draftStory } = await server.ssrLoadModule('/server/story.ts')
          const result = await draftStory(asked, features, { lon: (place.bbox[0] + place.bbox[2]) / 2, lat: (place.bbox[1] + place.bbox[3]) / 2, across: place.bbox[2] - place.bbox[0], up: place.bbox[3] - place.bbox[1] }, keys)
          if (result.ok) writeFileSync(keep, JSON.stringify(result.reply))
          send(result.ok ? 200 : result.status, result.ok ? result.reply : { error: result.error })
        } catch (error) {
          send(500, { error: error instanceof Error ? error.message : 'The storyline could not be drafted.' })
        }
      })
      server.middlewares.use('/data/places', (req, res, next) => {
        const slug = /^\/(x-[a-z0-9-]+)\.json$/.exec((req.url ?? '').split('?')[0])?.[1]
        const file = slug && resolve(drawn, `${slug}.json`)
        if (!file || !existsSync(file)) return next()
        res.setHeader('Content-Type', 'application/json')
        res.end(readFileSync(file))
      })
      // Reading what is added to the story (a photograph, a map, a document, a story): POST /api/study, answered by server/study.ts.
      server.middlewares.use('/api/study', async (req, res) => {
        const send = (status: number, body: object) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(body))
        }
        if (req.method !== 'POST') return send(405, { error: 'POST a photograph.' })
        try {
          const chunks: Buffer[] = []
          let size = 0
          for await (const chunk of req) {
            chunks.push(chunk as Buffer)
            size += (chunk as Buffer).length
            if (size > 6_100_000) return send(413, { error: 'The photograph is too large.' })
          }
          const { study, readerFor } = await server.ssrLoadModule('/server/study.ts')
          const { gazetteer } = await server.ssrLoadModule('/src/lib/study/gazetteer.ts')
          // the cards of the story, so the model can say which one a thing belongs beside
          const { story } = await server.ssrLoadModule('/src/lib/ask/corpus.ts')
          const { hiddenStops } = await server.ssrLoadModule('/src/lib/data/stops.ts')
          const { setAside } = await server.ssrLoadModule('/src/lib/data/demoCards.ts')
          const cards = [
            ...(story as { stops: { id: string; kicker?: string; title: string }[] }[]).flatMap((c, n) => c.stops.filter((s) => !(hiddenStops as Set<string>).has(s.id)).map((s) => ({ id: s.id, note: `Chapter ${n + 1}, ${s.kicker ?? ''}: ${s.title}` }))),
            // cards set aside from the story, which an addition can bring back (demoCards.ts)
            ...Object.entries(setAside as Record<string, { note: string }>).map(([id, c]) => ({ id, note: c.note })),
          ]
          const result = await study(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'), gazetteer, readerFor(keys), cards)
          send(result.ok ? 200 : result.status, result.ok ? result.reply : { error: result.error })
        } catch (error) {
          send(500, { error: error instanceof Error ? error.message : 'The photograph could not be read.' })
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [tailwindcss(), svelte(), askDev()],
  // the published build is served from GitHub Pages at /sro_dtes_visualization/
  base: command === 'build' ? '/sro_dtes_visualization/' : '/',
}))
