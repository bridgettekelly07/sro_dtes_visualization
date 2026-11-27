// Writes the record a question is answered from (src/lib/ask/corpus.ts) to worker/record.json, for the
// hosted function that answers questions on the published site. Run it again whenever the cards, the hotel
// list or the sources change, before deploying the function:
//   node scripts/build-ask-corpus.mjs
import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const record = await server.ssrLoadModule('/src/lib/ask/corpus.ts')
  const corpus = record.buildCorpus()
  writeFileSync(new URL('../worker/record.json', import.meta.url), JSON.stringify({ corpus, stopIds: record.stopIds, sourceIds: record.sourceIds, hotelNames: record.hotelNames }))
  console.log(`record.json: ${record.stopIds.length} cards, ${record.hotelNames.length} hotels, ${record.sourceIds.length} sources, ${corpus.length.toLocaleString()} characters (about ${Math.round(corpus.length / 4).toLocaleString()} tokens)`)
} finally {
  await server.close()
}
