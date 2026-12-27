import type { IncomingMessage, ServerResponse } from 'node:http'

/** A request as node, Vite or Vercel hands it over; Vercel has already read the body. */
export type ApiRequest = IncomingMessage & { body?: unknown }
export type ApiResponse = ServerResponse
export type ApiHandler = (req: ApiRequest, res: ApiResponse) => unknown

export function sendJson(res: ApiResponse, status: number, body: object) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

/** The JSON body. Its fields come from outside: check each before using it. Throws when it isn't JSON. */
export async function readBody<T extends object>(req: ApiRequest): Promise<T> {
  if (req.body && typeof req.body === 'object') return req.body as T
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}')
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk)
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
}

/** The visitor's address: the first the proxy names, else the socket's. */
export const clientIp = (req: ApiRequest) =>
  String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '')
    .split(',')[0]
    .trim()

/** A comma-separated setting as a list. */
export const listOf = (value: string | undefined) =>
  (value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

/** One Server-Sent Event. */
export const sendEvent = (res: ApiResponse, event: string, data: object = {}) =>
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
