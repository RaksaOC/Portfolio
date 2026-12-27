// ~1,780 real satellites, moved with SGP4 to where they are right now. The orbits are a CelesTrak snapshot
// (satellites.txt, 17 Dec 2026: the stations, Hubble, GPS, weather, Earth observation, a sample of geostationary and
// Starlink); the two crewed stations are refreshed from CelesTrak when it answers, since low orbits go stale in weeks.
import type { SatRec } from 'satellite.js'
import { twoline2satrec, propagate, gstime } from 'satellite.js'
import snapshotUrl from './satellites.txt?url'

export const RE = 6378.137
export const GROUPS: Record<string, number> = { S: 0xffffff, P: 0x7dff9a, W: 0x5fe3ff, E: 0xc9a2ff, G: 0xffc457, L: 0x9db9ff }
const LIVE = 'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle'
const IDS: Record<number, string> = { 25544: 'iss', 48274: 'css', 20580: 'hubble' }

const parse = (text: string, coded: boolean) => {
  const L = text.split(/\r?\n/).filter((l) => l.trim())
  const out = []
  for (let i = 0; i + 2 < L.length; i += 3)
    out.push({ code: coded ? L[i][0] : 'S', a: L[i + 1], b: L[i + 2], id: IDS[Number(L[i + 1].slice(2, 7))] })
  return out
}

export async function loadSatellites({ max = Infinity } = {}) {
  const list = parse(await (await fetch(snapshotUrl)).text(), true).slice(0, max)
  const sats = list.map((s) => ({ code: s.code, id: s.id, rec: twoline2satrec(s.a, s.b) })).filter((s) => !s.rec.error)
  const n = sats.length
  // Earth-fixed position (in Earth radii, x through 0°E, y north) and velocity (per second), as of `at[i]`
  const pos = new Float32Array(n * 3),
    vel = new Float32Array(n * 3),
    at = new Float64Array(n),
    ok = new Uint8Array(n)

  const solve = (rec: SatRec, date: Date, out: number[], o: number) => {
    const p = propagate(rec, date)?.position
    if (!p || Number.isNaN(p.x)) return false
    const g = gstime(date),
      c = Math.cos(g),
      s = Math.sin(g)
    out[o] = (p.x * c + p.y * s) / RE
    out[o + 1] = p.z / RE
    out[o + 2] = -(-p.x * s + p.y * c) / RE
    return true
  }
  const a = [0, 0, 0],
    b = [0, 0, 0]
  const refresh = (i: number, now: number) => {
    const { rec } = sats[i]
    if (!(ok[i] = solve(rec, new Date(now), a, 0) && solve(rec, new Date(now + 1000), b, 0) ? 1 : 0)) return
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = a[k]
      vel[i * 3 + k] = b[k] - a[k]
    }
    at[i] = now
  }
  // a few per frame, round and round: each one is re-solved every couple of seconds and glides in between
  let next = 0
  const named = Object.fromEntries(sats.map((s, i) => [s.id, i] as const).filter(([id]) => id)) as Record<string, number>
  const step = (count = 14) => {
    const now = Date.now()
    for (let k = 0; k < count; k++) {
      refresh(next, now)
      next = (next + 1) % n
    }
    for (const i of Object.values(named)) refresh(i, now)
  }
  const now = Date.now()
  for (let i = 0; i < n; i++) refresh(i, now)

  /** One lap of a named satellite, as Earth-fixed points. */
  const track = (id: string, points = 180) => {
    const i = named[id]
    if (i === undefined) return []
    const T = (2 * Math.PI) / sats[i].rec.no // minutes
    const t0 = Date.now(),
      g0 = gstime(new Date(t0))
    return Array.from({ length: points + 1 }, (_, k) => {
      const p = propagate(sats[i].rec, new Date(t0 + (k / points) * T * 60000))?.position
      if (!p) return [0, 0, 0]
      const c = Math.cos(g0),
        s = Math.sin(g0) // the orbit's shape in space, not its ground track
      return [(p.x * c + p.y * s) / RE, p.z / RE, -(-p.x * s + p.y * c) / RE]
    })
  }

  fetch(LIVE, { signal: AbortSignal.timeout?.(8000) })
    .then((r) => (r.ok ? r.text() : ''))
    .then((t) => {
      for (const s of parse(t, false)) if (s.id in named) sats[named[s.id]].rec = twoline2satrec(s.a, s.b)
    })
    .catch(() => {
      /* offline or busy: the snapshot is fine */
    })

  return { n, sats, pos, vel, at, ok, named, step, track }
}

/** The satellites and where they are now, a few of them worked out again on every step. */
export type Satellites = Awaited<ReturnType<typeof loadSatellites>>
