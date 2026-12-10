// Stills of the app for the deck's tool section, at 3840 x 2160, into docs/deck-images/.
// Run with the dev server up: node scripts/record-demo/shots.mjs. One live AI reading is made (about two minutes).
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
const out = 'docs/deck-images/'
const photo = 'chapter-4/hastings-south-side-near-main-c1925_am54-str-n47-1.jpg'
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  `--user-data-dir=${mkdtempSync(tmpdir() + '/sro-shots-')}`, '--remote-debugging-port=9333', '--app=about:blank', '--window-size=1280,752', '--window-position=40,40',
  '--auto-accept-this-tab-capture', '--no-first-run', '--no-default-browser-check', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling', '--hide-crash-restore-bubble', '--disable-features=Translate',
], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let target
for (let i = 0; i < 40 && !target; i++) { await sleep(500); try { target = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page') } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r))
let id = 0; const waits = new Map()
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waits.has(d.id)) { waits.get(d.id)(d); waits.delete(d.id) } }
const send = (method, params = {}) => new Promise((r) => { waits.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 600)); return r.result?.result?.value }
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(out + name, Buffer.from(r.result.data, 'base64')); console.log('saved', name) }
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 3, mobile: false })
await send('Page.navigate', { url: 'http://localhost:5173/?shots=1' })
await sleep(15000)
// a tab that is being captured keeps drawing even when its window is behind others
await run(`navigator.mediaDevices.getDisplayMedia({ video: true, preferCurrentTab: true }).then((s) => { window.__s = s; return 1 }).catch(() => 0)`).catch(() => 0)
console.log('view', await run(`[innerWidth, innerHeight, devicePixelRatio, document.visibilityState].join(' ')`))
const go = (title) => run(`[...document.querySelectorAll('article h2')].find((h) => h.textContent.trim() === ${JSON.stringify(title)}).scrollIntoView({ behavior: 'smooth', block: 'center' })`)
await go('The hotels go up'); await sleep(10500); await shot('07a-card-and-map.png')
await go('The boom ends'); await sleep(8000)
await run(`[...document.querySelectorAll('button')].find((b) => /^\\u25cc?\\s*Add to the story$/.test(b.textContent.trim())).click()`); await sleep(1500)
await shot('08a-add-panel.png')
await run(`(async () => { const blob = await (await fetch('/images/${photo}')).blob(); const dt = new DataTransfer(); dt.items.add(new File([blob], 'hastings-near-main.jpg', { type: 'image/jpeg' }))
  const zone = [...document.querySelectorAll('aside p')].find((e) => /^drop a file$/i.test(e.textContent.trim()))
  zone.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt })); zone.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); return 1 })()`)
await sleep(3000); await shot('10b-reading.png')
for (let i = 0; i < 100; i++) { await sleep(3000); if (!/READING IT/i.test(await run(`document.querySelector('aside')?.innerText || ''`))) break }
await sleep(5000); await shot('10c-read-and-placed.png')
const read = await run(`document.querySelector('aside')?.innerText || ''`); writeFileSync(out + '10c-reading.txt', read); console.log(read.slice(0, 900))
await run(`(() => { const b = [...document.querySelectorAll('aside button')].filter((b) => /^Add to the story$/i.test(b.textContent.trim())).pop(); b?.click(); return !!b })()`).then((ok) => console.log('added', ok))
await sleep(5000); await shot('10d-added.png')
copyFileSync('public/images/' + photo, out + '10a-photograph.jpg')
ws.close(); chrome.kill(); await sleep(500); process.exit(0)
