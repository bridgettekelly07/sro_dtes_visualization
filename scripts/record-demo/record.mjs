// Records the app walking through its cards, with each card's text swapped for the concise narrative.
// Run with the dev server up: node scripts/record-demo/record.mjs docs/demo-narrative.mp4 [how many cards] [first card]
// Drives the installed Chrome over its debugging port; the tab records itself and posts the video here.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { createWriteStream, readFileSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
const [out, limit = '99', start = '0'] = process.argv.slice(2)
const measuring = out.endsWith('.json') // node record.mjs scripts/record-demo/dwell.json measures; an .mp4 records
const here = fileURLToPath(new URL('.', import.meta.url))
const concise = JSON.parse(readFileSync(here + 'concise.json', 'utf8'))
const file = measuring ? { write() {}, end() {} } : createWriteStream(out)
const rest = existsSync(here + 'dwell.json') ? JSON.parse(readFileSync(here + 'dwell.json', 'utf8')) : {}
let got = 0
const srv = createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*'); res.setHeader('Access-Control-Allow-Private-Network', 'true')
  if (req.method === 'OPTIONS') return res.end()
  req.on('data', (d) => { file.write(d); got += d.length }); req.on('end', () => res.end('ok'))
}).listen(9444, '127.0.0.1')
const profile = mkdtempSync(tmpdir() + '/sro-rec-') // a throwaway Chrome profile, apart from the user's own
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  `--user-data-dir=${profile}`, '--remote-debugging-port=9333', '--app=http://localhost:5173/?rec=1', '--window-size=1280,752', '--window-position=40,40',
  '--auto-accept-this-tab-capture', '--no-first-run', '--no-default-browser-check', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling', '--hide-crash-restore-bubble', '--disable-features=Translate',
], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let target
for (let i = 0; i < 40 && !target; i++) { await sleep(500); try { target = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page' && t.url.includes('5173')) } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r))
let id = 0; const waits = new Map()
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waits.has(d.id)) { waits.get(d.id)(d); waits.delete(d.id) } }
const send = (method, params = {}) => new Promise((r) => { waits.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 600)); return r.result?.result?.value }
await sleep(14000) // the map loads and draws
console.log('view', await run(`[innerWidth, innerHeight, devicePixelRatio, document.visibilityState].join(' ')`))
// the concise narrative in place of each card's text; the small controls that are not part of the story put away
console.log('cards', await run(`(() => { const t = ${JSON.stringify(concise)}; let n = 0
  for (const a of document.querySelectorAll('article')) { const h = a.querySelector('h2'); const s = h && t[h.textContent.trim()]; if (!s) continue
    const ps = a.querySelectorAll('p.leading-relaxed'); if (!ps.length) continue; ps[0].textContent = s; for (let i = 1; i < ps.length; i++) ps[i].remove(); n++ }
  return n })()`))
if (!measuring) {
await run(`(async () => { window.__s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: 1920, height: 1080 }, audio: false, preferCurrentTab: true }); return 1 })()`)
await sleep(1500)
// the bar Chrome shows while a tab is shared takes height from the page: the window is made taller by as much
for (let n = 0; n < 6; n++) {
  const short = 720 - (await run(`innerHeight`)); if (!short) break
  const { result: w } = await send('Browser.getWindowForTarget'); await send('Browser.setWindowBounds', { windowId: w.windowId, bounds: { height: w.bounds.height + short } }); await sleep(1500)
}
await sleep(2500)
console.log('recording', await run(`(() => { const s = window.__s
  const type = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9'].find((m) => MediaRecorder.isTypeSupported(m))
  const rec = new MediaRecorder(s, { mimeType: type, videoBitsPerSecond: 3.5e6 }); let chain = Promise.resolve()
  rec.ondataavailable = (e) => { if (e.data.size) chain = chain.then(() => fetch('http://127.0.0.1:9444/', { method: 'POST', body: e.data })).catch(() => {}) }
  window.__rec = { done: () => new Promise((r) => { rec.onstop = () => chain.then(r); rec.stop(); s.getTracks().forEach((t) => t.stop()) }) }
  rec.start(1000); const g = s.getVideoTracks()[0].getSettings(); return [type, g.width, g.height, innerWidth, innerHeight].join(' ') })()`))
}
const titles = await run(`[...document.querySelectorAll('article h2')].map((h) => h.textContent.trim())`)
const from = +start, to = Math.min(titles.length, from + +limit)
// a small picture of the map, to tell when it moves
const look = async () => (await send('Page.captureScreenshot', { format: 'png', clip: { x: 300, y: 0, width: 980, height: 660, scale: 0.25 } })).result.data
const found = {}
for (let i = from; i < to; i++) {
  await run(`document.querySelectorAll('article h2')[${i}].scrollIntoView({ behavior: 'smooth', block: 'center' })`)
  const t0 = Date.now()
  if (measuring) {
    // some animations start seconds after the card arrives, so the whole 20 s is watched
    let last = '', moved = 0
    while (Date.now() - t0 < 20000) { await sleep(450); const now = await look(); if (now !== last) moved = Date.now() - t0; last = now }
    found[titles[i]] = moved; console.log(i + 1, titles[i], moved)
  } else {
    // a card stays until its map has come to rest (measured beforehand), and a still card only briefly
    await sleep((rest[titles[i]] ?? 9) * 1000)
    console.log(i + 1, titles[i], Math.round((Date.now() - t0) / 100) / 10 + ' s')
  }
}
if (measuring) writeFileSync(out, JSON.stringify(found, null, 1))
if (!measuring) { await run(`window.__rec.done()`); await sleep(1500) }
console.log('bytes', got)
ws.close(); chrome.kill(); file.end(); srv.close(); await sleep(500); process.exit(0)
