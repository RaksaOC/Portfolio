// Files from dist/: hashed assets cached for a year, Range requests for audio and video.
import fs from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { DIST } from '../config.js'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
}

/** A file to serve, with its size and age. */
export interface StaticFile {
  file: string
  st: fs.Stats
}

/** Resolve a URL path to a file inside dist/ (null if missing or outside it). */
export function fileFor(urlPath: string): StaticFile | null {
  let p: string
  try {
    p = decodeURIComponent(urlPath)
  } catch {
    return null
  }
  const file = path.join(DIST, path.normalize(p))
  if (!file.startsWith(DIST + path.sep) && file !== DIST) return null
  try {
    const st = fs.statSync(file)
    if (st.isFile()) return { file, st }
    if (st.isDirectory()) return fileFor(path.join(p, 'index.html'))
  } catch {
    /* not found */
  }
  return null
}

/** Send it: not modified, a part of it (Range), or all of it. */
export function sendFile(req: IncomingMessage, res: ServerResponse, { file, st }: StaticFile) {
  const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream'
  const hashed = file.startsWith(path.join(DIST, 'assets') + path.sep)
  res.setHeader('Content-Type', type)
  res.setHeader(
    'Cache-Control',
    hashed ? 'public, max-age=31536000, immutable' : file.endsWith('.html') ? 'no-cache' : 'public, max-age=3600',
  )
  res.setHeader('Accept-Ranges', 'bytes')
  // Video, audio and pictures are compressed already. Saying so keeps the proxy in front (Coolify's Traefik gzips
  // everything else) off them: a gzipped copy has no length, so Cloudflare caches it and then can't answer ranges,
  // and without ranges Safari won't play a video at all
  if (/^(video|audio)\/|^image\/(?!svg)/.test(type)) res.setHeader('Content-Encoding', 'identity')
  res.setHeader('Last-Modified', st.mtime.toUTCString())
  if (req.headers['if-modified-since'] && new Date(req.headers['if-modified-since']) >= new Date(st.mtime.toUTCString())) {
    res.statusCode = 304
    return res.end()
  }
  // Range requests: Safari needs them to play audio / video, and they make seeking work
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
  let start = 0,
    end = st.size - 1
  if (range) {
    start = range[1] ? Number(range[1]) : Math.max(0, st.size - Number(range[2]))
    end = range[1] && range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1
    if (start > end || start >= st.size) {
      res.statusCode = 416
      res.setHeader('Content-Range', `bytes */${st.size}`)
      return res.end()
    }
    res.statusCode = 206
    res.setHeader('Content-Range', `bytes ${start}-${end}/${st.size}`)
  }
  res.setHeader('Content-Length', end - start + 1)
  if (req.method === 'HEAD') return res.end()
  fs.createReadStream(file, { start, end }).pipe(res)
}
