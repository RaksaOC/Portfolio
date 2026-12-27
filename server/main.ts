// Self-hosting server (VPS, home server, Docker ...): `npm run build`, then `npm start`.
// Does what Vercel does for this site, with no extra dependencies:
//   - /api/chat and /api/request-cv run the handlers in server/api/
//   - everything else is served from dist/ (hashed assets cached for a year, Range requests for audio / video)
//   - unknown paths fall back to index.html; the old resume URL redirects to /documents/
// Listens on HOST:PORT (default 127.0.0.1:3000); put Caddy or nginx in front of it for HTTPS.
import fs from 'node:fs'
import path from 'node:path'
import { createApp } from './app.js'
import { DIST, listenOn, loadEnv } from './config.js'

loadEnv()
if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/ is missing: run `npm run build` first.')
  process.exit(1)
}
const { port, host } = listenOn()
createApp().listen(port, host, () => console.log(`Portfolio running at http://${host}:${port}`))
