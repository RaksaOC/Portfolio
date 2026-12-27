// The chat's language model: Google Gemini, streamed.
import { listOf } from '../lib/http.js'

// Tried in order: when one is retired (404), overloaded (429 / 5xx) or doesn't start answering in time, the
// next one takes the question. Lite first: answers come from the docs, so it's quick and plenty smart.
const MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash']
const models = () =>
  listOf(process.env.GEMINI_MODEL)
    .concat(MODELS)
    .filter((m, i, all) => all.indexOf(m) === i)
const START_TIMEOUT_MS = 15000 // per model, until Gemini starts the response
const RETRY = new Set([404, 408, 429, 500, 502, 503, 504])

export interface GeminiTurn {
  role: 'user' | 'model'
  parts: { text: string }[]
}
export interface GeminiPayload {
  systemInstruction: { parts: { text: string }[] }
  contents: GeminiTurn[]
  generationConfig: { temperature: number; maxOutputTokens: number }
}
/** The part of a streamed line that is read. */
interface GeminiChunk {
  candidates?: { content?: { parts?: { text?: string }[] } }[]
}

/** The first model that starts a response wins; null when none does (or the visitor has gone). */
async function open(key: string, body: string, gone: AbortSignal) {
  for (const model of models()) {
    if (gone.aborted) return null
    const slow = new AbortController()
    const timer = setTimeout(() => slow.abort(), START_TIMEOUT_MS)
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
        {
          method: 'POST',
          signal: AbortSignal.any([gone, slow.signal]),
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body,
        },
      )
      if (r.ok && r.body) return r.body
      console.error('gemini error', model, r.status, (await r.text().catch(() => '')).slice(0, 500))
      if (!RETRY.has(r.status)) return null // bad key / request: another model won't help
    } catch (e) {
      if (gone.aborted) throw e
      console.error('gemini error', model, slow.signal.aborted ? 'timed out' : (e as Error).message)
    } finally {
      clearTimeout(timer)
    }
  }
  return null
}

/** Ask, and pass the answer on piece by piece. False when no model would answer. */
export async function ask(key: string, payload: GeminiPayload, gone: AbortSignal, onText: (text: string) => void) {
  const stream = await open(key, JSON.stringify(payload), gone)
  if (!stream) return false
  const reader = stream.getReader(),
    dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return true
    buf += dec.decode(value, { stream: true })
    let i
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim()
      buf = buf.slice(i + 1)
      if (!line.startsWith('data:')) continue
      try {
        const chunk: GeminiChunk = JSON.parse(line.slice(5))
        const text = (chunk.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('')
        if (text) onText(text)
      } catch {
        /* partial / keep-alive line */
      }
    }
  }
}
