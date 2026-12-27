// What the server answers: the API, the old resume address, files from dist/, and index.html for everything else.
import http from 'node:http'
import path from 'node:path'
import chat from './api/chat.js'
import requestCv from './api/request-cv.js'
import { fileFor, sendFile } from './lib/static.js'
import type { ApiHandler } from './lib/http.js'

const API: Record<string, ApiHandler> = { '/api/chat': chat, '/api/request-cv': requestCv }
const REDIRECTS: Record<string, string> = { '/ORY-CHANRAKSA-RESUME.pdf': '/documents/ORY-CHANRAKSA-RESUME.pdf' }

export const createApp = () =>
  http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url!, 'http://localhost')
    try {
      if (API[pathname]) {
        return await API[pathname](req, res)
      }
      if (REDIRECTS[pathname]) {
        res.writeHead(308, { Location: REDIRECTS[pathname] })
        return res.end()
      }
      if (pathname.startsWith('/api/')) {
        res.writeHead(404, { 'Content-Type': 'application/json' })
        return res.end('{"error":"Not found"}')
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD' })
        return res.end()
      }
      // real file, else the app shell (client-side routes / anchors)
      const found = fileFor(pathname) || (path.extname(pathname) ? null : fileFor('/index.html'))
      if (found) return sendFile(req, res, found)
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Not found')
    } catch (err) {
      console.error(`[server] ${req.method} ${pathname}:`, err)
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end('{"error":"Server error"}')
    }
  })
