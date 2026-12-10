// Records "Add to the story" for the deck, on the photograph of the Women's Memorial March: the model reads it and
// it brings back the march card (demoCards.ts), whose route and places then draw on the map.
// node scripts/record-demo/add-clip.mjs capture      makes one live AI reading and saves its replies (readings.json)
// node scripts/record-demo/add-clip.mjs docs/add.mp4 records the clip, the saved replies given after a short wait
// The reading in the clip is the real one; only the minute or two it takes is shortened.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { createWriteStream, readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
const [out] = process.argv.slice(2)
const capture = out === 'capture'
const here = fileURLToPath(new URL('.', import.meta.url))
const saved = capture ? {} : JSON.parse(readFileSync(here + 'readings.json', 'utf8'))
const WAIT = { study: 6500, place: 400 }
const photo = 'chapter-6/womens-memorial-march-2010_commons-kim-kim.jpg'
const record = "The 19th annual Women's Memorial March, Vancouver, 14 February 2010. kim kim, CC BY 2.0, Wikimedia Commons"
const START = 'Evicted for the fair'
const file = capture ? { write() {}, end() {} } : createWriteStream(out)
let got = 0
const srv = createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*'); res.setHeader('Access-Control-Allow-Private-Network', 'true')
  if (req.method === 'OPTIONS') return res.end()
  req.on('data', (d) => { file.write(d); got += d.length }); req.on('end', () => res.end('ok'))
}).listen(9444, '127.0.0.1')
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  `--user-data-dir=${mkdtempSync(tmpdir() + '/sro-clip-')}`, '--remote-debugging-port=9333', '--app=about:blank', '--window-size=1280,752', '--window-position=40,40',
  '--auto-accept-this-tab-capture', '--no-first-run', '--no-default-browser-check', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling', '--hide-crash-restore-bubble', '--disable-features=Translate',
], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let target
for (let i = 0; i < 40 && !target; i++) { await sleep(500); try { target = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page') } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r))
let id = 0; const waits = new Map()
const send = (method, params = {}) => new Promise((r) => { waits.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
const kind = (url) => (url.includes('/api/study') ? 'study' : url.includes('/api/place') ? 'place' : null)
ws.onmessage = async (m) => {
  const d = JSON.parse(m.data)
  if (d.id && waits.has(d.id)) { waits.get(d.id)(d); waits.delete(d.id); return }
  if (d.method !== 'Fetch.requestPaused') return
  const { requestId, request, responseStatusCode } = d.params; const k = kind(request.url)
  if (capture) {
    if (responseStatusCode) { const b = await send('Fetch.getResponseBody', { requestId }); saved[k] = b.result.base64Encoded ? b.result.body : Buffer.from(b.result.body).toString('base64'); writeFileSync(here + 'readings.json', JSON.stringify(saved)); console.log('saved', k) }
    send('Fetch.continueRequest', { requestId })
  } else if (saved[k]) {
    await sleep(WAIT[k]); send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: saved[k] })
  } else send('Fetch.continueRequest', { requestId })
}
const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 600)); return r.result?.result?.value }
await send('Fetch.enable', { patterns: [{ urlPattern: '*/api/study*', requestStage: capture ? 'Response' : 'Request' }, { urlPattern: '*/api/place*', requestStage: capture ? 'Response' : 'Request' }] })
await send('Page.navigate', { url: 'http://localhost:5173/?clip=1' })
await sleep(15000)
await run(`[...document.querySelectorAll('article h2')].find((h) => h.textContent.trim() === ${JSON.stringify(START)}).closest('article').scrollIntoView({ behavior: 'instant', block: 'center' })`)
await sleep(9000)
// the question box is not part of this flow
await run(`document.querySelectorAll('button').forEach((b) => { if (b.textContent.trim() === 'Ask the map') b.style.display = 'none' })`)
if (!capture) {
  await run(`(async () => { window.__s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: 1920, height: 1080 }, audio: false, preferCurrentTab: true }); return 1 })()`)
  await sleep(1500)
  for (let n = 0; n < 6; n++) {
    const short = 720 - (await run(`innerHeight`)); if (!short) break
    const { result: w } = await send('Browser.getWindowForTarget'); await send('Browser.setWindowBounds', { windowId: w.windowId, bounds: { height: w.bounds.height + short } }); await sleep(1500)
  }
  await sleep(2000)
  console.log('recording', await run(`(() => { const s = window.__s
    const type = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9'].find((m) => MediaRecorder.isTypeSupported(m))
    const rec = new MediaRecorder(s, { mimeType: type, videoBitsPerSecond: 3.5e6 }); let chain = Promise.resolve()
    rec.ondataavailable = (e) => { if (e.data.size) chain = chain.then(() => fetch('http://127.0.0.1:9444/', { method: 'POST', body: e.data })).catch(() => {}) }
    window.__rec = { done: () => new Promise((r) => { rec.onstop = () => chain.then(r); rec.stop(); s.getTracks().forEach((t) => t.stop()) }) }
    rec.start(1000); const g = s.getVideoTracks()[0].getSettings(); return [type, g.width, g.height, innerWidth, innerHeight].join(' ') })()`))
}
const t0 = Date.now(); const mark = (s) => console.log(((Date.now() - t0) / 1000).toFixed(1), s)
await sleep(3000); mark('open the panel')
await run(`[...document.querySelectorAll('button')].find((b) => /^\\u25cc?\\s*Add to the story$/.test(b.textContent.trim())).click()`)
await sleep(3000); mark('give its record')
await run(`(() => { const t = document.querySelector('#study-record'); t.focus(); t.value = ${JSON.stringify(record)}; t.dispatchEvent(new Event('input', { bubbles: true })); return 1 })()`)
await sleep(3500); mark('drop the photograph')
await run(`(async () => { const blob = await (await fetch('/images/${photo}')).blob(); const dt = new DataTransfer(); dt.items.add(new File([blob], 'womens-memorial-march-2010.jpg', { type: 'image/jpeg' }))
  const zone = [...document.querySelectorAll('aside p')].find((e) => /^drop a file$/i.test(e.textContent.trim()))
  zone.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt })); zone.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); return 1 })()`)
for (let i = 0; i < 100; i++) { await sleep(1000); if (!/READING IT/i.test(await run(`document.querySelector('aside')?.innerText || ''`))) break }
mark('read')
await sleep(capture ? 3000 : 11000)
if (capture) { console.log((await run(`document.querySelector('aside')?.innerText || ''`)).slice(0, 600)); ws.close(); chrome.kill(); srv.close(); process.exit(0) }
mark('show its doubt')
await run(`(() => { const a = [...document.querySelectorAll('aside')].find((e) => /what it adds/i.test(e.innerText)); const sc = [a, ...a.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 20 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)); if (sc) sc.scrollTo({ top: sc.scrollHeight, behavior: 'smooth' }); return !!sc })()`).then((x) => console.log('scrolled', x))
await sleep(8000)
await run(`(() => { const a = [...document.querySelectorAll('aside')].find((e) => /what it adds/i.test(e.innerText)); const sc = [a, ...a.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 20 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)); if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' }); return 1 })()`)
await sleep(3000); mark('add it')
console.log('added', await run(`(() => { const b = [...document.querySelectorAll('aside button')].filter((b) => /^Add to the story/i.test(b.textContent.trim())).pop(); b?.click(); return !!b })()`))
await sleep(16000); mark('end')
await run(`window.__rec.done()`); await sleep(1500)
console.log('bytes', got)
ws.close(); chrome.kill(); file.end(); srv.close(); await sleep(500); process.exit(0)
