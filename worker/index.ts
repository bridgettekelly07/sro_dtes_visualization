/**
 * Asking the map, for the published site: the same handler the dev server uses (server/ask.ts), as a
 * Cloudflare Worker. The site on GitHub Pages is static and cannot hold an API key, so questions go here.
 *
 * To put it up (see "Ask the map" in the README): build the record, set the key as a secret, deploy, and give the
 * site the Worker's address as VITE_ASK_URL when it is built.
 */
import { ask, modelFor } from '../server/ask.ts'
import record from './record.json' with { type: 'json' }

interface Env {
  /** One of these, set as a secret: Gemini is used when both are. */
  GEMINI_API_KEY?: string
  ANTHROPIC_API_KEY?: string
  /** The site allowed to ask, e.g. https://bridgettekelly07.github.io */
  ALLOWED_ORIGIN?: string
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') ?? ''
    const allowed = !env.ALLOWED_ORIGIN || origin === env.ALLOWED_ORIGIN
    const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': allowed ? origin || '*' : 'null', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' }
    const send = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers })
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (request.method !== 'POST') return send(405, { error: 'POST a question.' })
    if (!allowed) return send(403, { error: 'Questions are taken only from the site itself.' })
    const raw = await request.text()
    if (raw.length > 20_000) return send(413, { error: 'Too long.' })
    let body: unknown
    try {
      body = JSON.parse(raw)
    } catch {
      return send(400, { error: 'The question could not be read.' })
    }
    const result = await ask(body, record, modelFor(env))
    return send(result.ok ? 200 : result.status, result.ok ? result.reply : { error: result.error })
  },
}
