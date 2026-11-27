import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/**
 * Asking the map, while developing: POST /api/ask is answered by server/ask.ts inside the dev server,
 * with the record built from the project's own data. The API key (GEMINI_API_KEY, or ANTHROPIC_API_KEY) is
 * read from the environment or from .env or .env.local, which git ignores; it never reaches the page.
 * The published site is static, so it needs the same handler hosted somewhere: see worker/.
 */
function askDev(): Plugin {
  return {
    name: 'ask-dev',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      const keys = { GEMINI_API_KEY: env.GEMINI_API_KEY, ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY }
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
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [tailwindcss(), svelte(), askDev()],
  // the published build is served from GitHub Pages at /sro_dtes_visualization/
  base: command === 'build' ? '/sro_dtes_visualization/' : '/',
}))
