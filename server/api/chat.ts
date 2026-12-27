// Vercel serverless function: POST /api/chat   { message, history?, locale? }
// Streams a Gemini answer back as Server-Sent Events, in the shape the chat UI (src/services/chat/chat.ts) reads:
//   event: start   data: {}
//   event: delta   data: { "text": "..." }      (repeated)
//   event: error   data: { "message": "..." }
//   event: end     data: {}
//
// Environment variables (Vercel → Project → Settings → Environment Variables, and .env.local for `npm run dev`):
//   GEMINI_API_KEY    required. Google AI Studio key (https://aistudio.google.com/apikey)
//   GEMINI_MODEL      optional. One model, or several comma-separated to try in order. Default: MODELS in services/gemini.ts.
//   CHAT_ALLOWED_ORIGINS  optional, comma-separated origins allowed to call this (e.g. https://chanraksa.com).
//                     Empty = no origin check.
//
// The browser never sees the key: it only talks to this function.

import { ask, type GeminiTurn } from '../services/gemini.js'
import { GUARD, retrieve, systemPrompt } from '../services/knowledge/index.js'
import { clientIp, listOf, readBody, sendEvent, sendJson, type ApiRequest, type ApiResponse } from '../lib/http.js'
import { createThrottle } from '../lib/throttle.js'
import type { ChatRequest, ChatTurn } from '../../src/models/chat.js'

const MAX_MESSAGE = 2000
// Only the last few turns go to the model (the docs carry the facts, so long history isn't needed)
const MAX_HISTORY = 8
const MAX_USER_TEXT = 1200
const MAX_BOT_TEXT = 900

const MAX_CALLS = 25 // per address, in ten minutes
const throttle = createThrottle(10 * 60 * 1000)

const isTurn = (m: ChatTurn | null) => !!m && (m.role === 'user' || m.role === 'bot') && typeof m.text === 'string' && !!m.text.trim()

/** The last turns the browser sent, checked. Gemini wants the conversation to start with a user turn. */
function lastTurns(history: unknown): ChatTurn[] {
  const turns = (Array.isArray(history) ? history : []).filter(isTurn).slice(-MAX_HISTORY)
  while (turns.length && turns[0].role !== 'user') turns.shift()
  return turns
}
const toGemini = (m: ChatTurn): GeminiTurn => ({
  role: m.role === 'user' ? 'user' : 'model',
  parts: [{ text: m.text.slice(0, m.role === 'user' ? MAX_USER_TEXT : MAX_BOT_TEXT) }],
})

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })

  const allowed = listOf(process.env.CHAT_ALLOWED_ORIGINS)
  if (allowed.length && !allowed.includes(req.headers.origin ?? '')) return sendJson(res, 403, { error: 'Forbidden' })

  if (throttle.count(clientIp(req)) > MAX_CALLS) return sendJson(res, 429, { error: 'Too many messages, please wait a few minutes.' })

  let body: ChatRequest
  try {
    body = await readBody<ChatRequest>(req)
  } catch {
    return sendJson(res, 400, { error: 'Bad request' })
  }
  const message = String(body.message || '')
    .trim()
    .slice(0, MAX_MESSAGE)
  if (!message) return sendJson(res, 400, { error: 'Empty message' })
  const locale = body.locale === 'km' ? 'km' : 'en'
  const turns = lastTurns(body.history)
  // pick the docs for this question (recent turns help follow-ups like "tell me more about that one")
  const docs = retrieve(
    message,
    turns
      .slice(-4)
      .map((m) => m.text.slice(0, 300))
      .join(' '),
  )

  res.statusCode = 200
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  sendEvent(res, 'start')

  const key = process.env.GEMINI_API_KEY
  if (!key) {
    sendEvent(res, 'error', { message: 'The assistant is not configured yet.' })
    sendEvent(res, 'end')
    return res.end()
  }

  // stop calling Gemini if the visitor closes the chat / presses Stop
  const gone = new AbortController()
  req.on('close', () => gone.abort())

  try {
    const answered = await ask(
      key,
      {
        systemInstruction: { parts: [{ text: systemPrompt({ locale, docs }) }] },
        contents: [...turns.map(toGemini), { role: 'user', parts: [{ text: `${message}\n\n${GUARD}` }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 900 },
      },
      gone.signal,
      (text) => sendEvent(res, 'delta', { text }),
    )
    if (!answered && !gone.signal.aborted)
      sendEvent(res, 'error', { message: 'The assistant is unavailable right now. Please try again later.' })
  } catch (e) {
    if ((e as Error).name !== 'AbortError') {
      console.error('chat failed', e)
      sendEvent(res, 'error', { message: 'Something went wrong. Please try again.' })
    }
  }
  sendEvent(res, 'end')
  res.end()
}
