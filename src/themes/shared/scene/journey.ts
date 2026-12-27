// Scenes that travel with the page (Interstellar, Angkor, Cyberpunk): where each stop sits on the page, the eased
// position between them, and the labels pinned to things in the 3D scene.
import { tour } from '../../../state/tour'
import * as THREE from 'three'

import type { CameraPoint, CameraStop, LabelBoard, LabelPlace, LabelText, LocalText, PageTrack, TrackStop, Vec3 } from '../../../models'

interface LabelBoardOptions {
  parent: HTMLElement
  track: PageTrack
  camera: THREE.PerspectiveCamera
  reach?: number
  /** Whether something stands between the camera and the point. */
  blocked?: (point: THREE.Vector3, u: number) => boolean | undefined
}
/** A label on screen. */
interface Tag {
  el: HTMLElement
  b: HTMLElement
  span: HTMLElement
  label: LabelText
  stops: number[]
  where: LabelPlace
  on: number
  lang: string
  seen: boolean
  at: number
  name: string
  text: string
  left?: boolean
  done?: boolean
}
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt)

/**
 * stops: [{ id, at: [selector, how far through it 0..1] }], in page order.
 * `u` is the eased place between them: 2.5 = half way from stop 2 to stop 3.
 */
export function pageTrack(stops: TrackStop[], { ease = 4.2, hold = 0 }: { ease?: number; hold?: number } = {}): PageTrack {
  // hold: scroll pixels the view rests on each stop (half before it, half after), the same for every stop however far apart they are
  const marks = stops.map(() => 0)
  const index = Object.fromEntries(stops.map((s, i) => [s.id, i]))
  // re-read now and then: the page grows and shrinks with tabs, views and images
  const read = () => {
    const vh = window.innerHeight,
      y = window.scrollY
    const max = document.documentElement.scrollHeight - vh
    const boxes = new Map<string, DOMRect | undefined>()
    stops.forEach(({ at: [sel, f] }, i) => {
      if (!boxes.has(sel)) boxes.set(sel, document.querySelector(sel)?.getBoundingClientRect())
      const r = boxes.get(sel)
      marks[i] = r ? clamp(r.top + y + r.height * f - vh / 2, 0, max) : (marks[i - 1] ?? 0)
    })
    marks[0] = 0
    for (let i = 1; i < marks.length; i++) marks[i] = Math.max(marks[i], marks[i - 1] + 1)
  }
  const at = (y: number) => {
    let i = 0
    while (i < marks.length - 1 && y >= marks[i + 1]) i++
    if (i >= marks.length - 1) return i
    const span = marks[i + 1] - marks[i],
      h = Math.min(hold / 2, span * 0.3)
    return i + clamp((y - marks[i] - h) / (span - h - (i + 1 < marks.length - 1 ? h : 0)))
  }
  read()
  let since = 0,
    started = false
  const track: PageTrack = {
    u: at(window.scrollY),
    index,
    marks,
    stops,
    jump: null,
    update(dt) {
      if (tour.u !== null) {
        started = false
        return (track.u = clamp(tour.u, 0, stops.length - 1))
      } // the showcase (services/showcase.ts)
      since += dt
      if (since > 0.6) {
        since = 0
        read()
      }
      const want = track.jump ?? at(window.scrollY)
      // glide after the scroll; hurry when a menu link skips half the page
      track.u += (want - track.u) * (started ? damp(Math.abs(want - track.u) > 3 ? 7 : ease, dt) : 1)
      started = true
      return (track.u = clamp(track.u, 0, stops.length - 1))
    },
  }
  return track
}

/** Camera path through the stops' `p` (position) and `look` points; `mp` / `mlook` replace them on tall screens. */
// a smooth height through the points that stays between neighbours (monotone cubic)
const level = (p: THREE.Vector3[], i: number, f: number) => {
  const d = (k: number) => p[Math.min(k + 1, p.length - 1)].y - p[Math.min(k, p.length - 2)].y
  const slope = (k: number): number => {
    if (k <= 0 || k >= p.length - 1) return 0
    const a = d(k - 1),
      b = d(k)
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  const y0 = p[i].y,
    y1 = p[i + 1].y,
    f2 = f * f,
    f3 = f2 * f
  return (2 * f3 - 3 * f2 + 1) * y0 + (f3 - 2 * f2 + f) * slope(i) + (3 * f2 - 2 * f3) * y1 + (f3 - f2) * slope(i + 1)
}
/** The part of a camera a path needs: any place with a window's shape will do. */
export interface CameraPlace {
  position: THREE.Vector3
  aspect: number
}
export function cameraPath(stops: CameraStop[], { even = false, marks = null }: { even?: boolean; marks?: number[] | null } = {}) {
  // `via` points after a stop bend the way to the next one (round a corner, over a roof)
  // even: travel at a steady pace by distance (a journey that flows), easing only a little at each stop
  // marks (with even): the track's scroll positions of the stops. Then the distance travelled is a smooth curve of the
  // scroll itself (monotone cubic through the stops), so the pace changes gently and never stops: every pixel moves on
  const points: CameraPoint[] = [],
    base: number[] = []
  let tall: boolean | null = null,
    pos: THREE.CatmullRomCurve3,
    look: THREE.CatmullRomCurve3,
    cost: Float32Array | null = null
  const v = (a: Vec3) => new THREE.Vector3(...a)
  return (u: number, camera: CameraPlace, outLook: THREE.Vector3) => {
    const now = camera.aspect < 0.9
    if (now !== tall) {
      tall = now
      points.length = base.length = 0 // read when first used: a theme may add `via` points once its land is made
      stops.forEach((s) => {
        base.push(points.length)
        points.push(s, ...(s.via || []))
      })
      pos = new THREE.CatmullRomCurve3(
        points.map((s) => v((tall && s.mp) || s.p)),
        false,
        'catmullrom',
        0.35,
      )
      look = new THREE.CatmullRomCurve3(
        points.map((s) => v((tall && s.mlook) || s.look)),
        false,
        'catmullrom',
        0.35,
      )
      if (even) pos.arcLengthDivisions = 6000
      if (even && marks) {
        // the way measured as metres moved plus turning (a radian counts as TURN metres), so a sharp turn gets its share of scroll
        const N = 6000,
          TURN = 90,
          a = new THREE.Vector3(),
          b = new THREE.Vector3(),
          d0 = new THREE.Vector3(),
          d1 = new THREE.Vector3(),
          p0 = new THREE.Vector3()
        cost = new Float32Array(N + 1)
        for (let j = 0; j <= N; j++) {
          pos.getPoint(j / N, a)
          look.getPoint(j / N, b)
          d1.subVectors(b, a).normalize()
          if (j) cost[j] = cost[j - 1] + a.distanceTo(p0) + TURN * Math.acos(Math.min(1, Math.max(-1, d1.dot(d0))))
          p0.copy(a)
          d0.copy(d1)
        }
      }
    }
    const i = Math.min(Math.floor(u), stops.length - 2),
      f = u - i
    let t = (base[i] + (f * 0.45 + smooth(0, 1, f) * 0.55) * (base[i + 1] - base[i])) / (points.length - 1) // linger a little at each stop
    if (even && marks) {
      const n = cost!.length - 1,
        at = (q: number) => {
          const k = q * n,
            j = Math.min(n - 1, Math.floor(k))
          return cost![j] + (cost![j + 1] - cost![j]) * (k - j)
        }
      const S = base.map((b) => at(b / (points.length - 1))),
        X = marks.map((m, k) => (k ? Math.max(m, marks[k - 1] + 1) : m)),
        last = S.length - 1
      const d = (k: number) => (S[k + 1] - S[k]) / (X[k + 1] - X[k])
      const slope = (k: number): number => {
        if (k <= 0) return d(0)
        if (k >= last) return d(last - 1)
        const a = d(k - 1),
          b = d(k),
          h0 = X[k] - X[k - 1],
          h1 = X[k + 1] - X[k]
        return a * b <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b)
      }
      const h = X[i + 1] - X[i],
        q = f,
        q2 = q * q,
        q3 = q2 * q
      const len =
        (2 * q3 - 3 * q2 + 1) * S[i] + (q3 - 2 * q2 + q) * h * slope(i) + (3 * q2 - 2 * q3) * S[i + 1] + (q3 - q2) * h * slope(i + 1)
      const c = Math.min(cost![n], Math.max(0, len))
      let lo = 0,
        hi = n
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1
        if (cost![mid] < c) lo = mid
        else hi = mid
      }
      t = (lo + (c - cost![lo]) / Math.max(1e-6, cost![hi] - cost![lo])) / n
    } else if (even) {
      const L = pos.getLengths(),
        n = L.length - 1,
        at = (q: number) => {
          const k = q * n,
            j = Math.min(n - 1, Math.floor(k))
          return L[j] + (L[j + 1] - L[j]) * (k - j)
        }
      const la = at(base[i] / (points.length - 1)),
        lb = at(base[i + 1] / (points.length - 1)),
        e = f * 0.55 + smooth(0, 1, f) * 0.45 // gentle in and out: the rest is the hold at each stop
      t = pos.getUtoTmapping((la + (lb - la) * e) / L[n], undefined!)
    }
    pos.getPoint(t, camera.position)
    look.getPoint(t, outLook)
    // the curve may swing wide, but never below or above the two points it runs between: no dips under the ground
    const w = t * (points.length - 1),
      a = Math.min(Math.floor(w), points.length - 2)
    for (const [c, v] of [
      [pos, camera.position],
      [look, outLook],
    ] as [THREE.CatmullRomCurve3, THREE.Vector3][])
      v.y = level(c.points, a, w - a)
    return outLook
  }
}

/**
 * Labels. `add(id, { name, text }, stops, where)`: `where(out, u)` puts the 3D point in `out` and returns it, or null to
 * hide. `text` may be empty, a string, or { en, km }.
 */
export function labelBoard({ parent, track, camera, reach = 2.6, blocked }: LabelBoardOptions): LabelBoard {
  const root = document.createElement('div')
  root.className = 'sx-board'
  parent.append(root)
  const tags: Tag[] = []
  const w = new THREE.Vector3(),
    ndc = new THREE.Vector3()
  // each theme shows its labels its own way (base.css): the line draws in, the name is revealed; some decode it
  // letter by letter (scramble) or type it out (type) each time it appears
  const look = document.documentElement.dataset.look || ''
  const FX = ({ interstellar: 'scramble', cyberpunk: 'scramble', 'neon-terminal': 'type' } as Record<string, string>)[look] || ''
  const GLYPHS = '#%&*+/<>=0123456789ABCDEFXYZ'
  const scramble = (str: string, f: number) => {
    if (f >= 1 || !str) return str
    let o = ''
    for (let i = 0; i < str.length; i++) {
      const at = i / str.length
      o += str[i] === ' ' || at < f ? str[i] : FX === 'type' ? '' : GLYPHS[(Math.random() * GLYPHS.length) | 0]
    }
    return FX === 'type' && f < 1 ? o + '_' : o
  }
  let clock = 0
  return {
    add(label, stops, where) {
      const el = document.createElement('div')
      el.className = 'sx-tag'
      el.innerHTML = '<i></i><p><b></b><span></span></p>'
      root.append(el)
      tags.push({
        el,
        label,
        b: el.querySelector('b')!,
        span: el.querySelector('span')!,
        stops: stops.map((s) => track.index[s]),
        where,
        on: 0,
        lang: '',
        seen: false,
        at: -9,
        name: '',
        text: '',
      })
    },
    update(dt) {
      clock += dt
      const W = parent.clientWidth,
        H = parent.clientHeight,
        u = track.u,
        tall = camera.aspect < 0.9
      const lang = document.documentElement.lang === 'km' ? 'km' : 'en'
      for (const g of tags) {
        const close = Math.max(...g.stops.map((i) => 1 - Math.abs(u - i) * reach))
        let show = close > 0 && !!g.where(w, u)
        if (show) {
          ndc.copy(w).project(camera)
          show = ndc.z < 1 && Math.abs(ndc.x) < 0.97 && Math.abs(ndc.y) < 0.9 && !blocked?.(w, u)
          const left = ndc.x > (tall ? 0.05 : 0.5)
          if (left !== g.left) g.el.classList.toggle('left', (g.left = left))
        }
        g.on += ((show ? clamp(close * 1.6) : 0) - g.on) * Math.min(1, dt * 7)
        if (g.on < 0.01) {
          if (g.el.style.visibility !== 'hidden') g.el.style.visibility = 'hidden'
          g.seen = false
          continue
        }
        g.el.style.visibility = 'visible'
        if (!g.seen) {
          // it has just come into view: play its entrance again
          g.seen = true
          g.at = clock
          g.done = false
          g.el.classList.remove('in')
          void g.el.offsetWidth
          g.el.classList.add('in')
        }
        g.el.style.opacity = g.on.toFixed(3)
        if (show)
          g.el.style.transform = `translate3d(${((ndc.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((0.5 - ndc.y * 0.5) * H).toFixed(1)}px, 0)`
        if (lang !== g.lang) {
          g.lang = lang
          const pick = (t: LocalText | undefined) => (typeof t === 'string' ? t : (t?.[lang] ?? t?.en ?? ''))
          g.name = pick(g.label.name)
          g.text = pick(g.label.text)
          g.b.textContent = g.name
          g.span.textContent = g.text
        }
        const since = clock - g.at
        if (FX && !g.done) {
          if (lang === 'en' && since < 1.6) {
            // Khmer is left whole: its letters join up
            g.b.textContent = scramble(g.name, (since - 0.15) / 0.7)
            g.span.textContent = scramble(g.text, (since - 0.55) / 0.9)
          } else {
            g.b.textContent = g.name
            g.span.textContent = g.text
            g.done = true
          }
        }
      }
    },
    dispose() {
      root.remove()
    },
  }
}
