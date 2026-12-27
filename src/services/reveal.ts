// How a theme arrives. The new page is cut into view by a shape of the theme's own (a View Transition whose clip-path is
// a polygon worked out here, frame by frame), while a canvas on top draws the edge and what flies off it: Angkor's
// skyline rises, the sea floods in, the neon city glitches in strips, a sakura opens, the terminal types itself out...
// Used by the loading screen when it opens (boot.ts).
//   REVEALS[id] = { ms, shape(k) -> loops of [x, y] (k runs 0-1; the number of points must not change), bits, edge, fx }
import { nextTick } from 'vue'
import { theme } from '../state/prefs'
import { findLook } from '../themes'

type Point = [number, number]
type Loop = Point[]
/** The outline at k (0 to 1). */
type Outline = (k: number) => Loop[]
type Shapes = ReturnType<typeof shapes>
type BitName = 'dust' | 'star' | 'bubble' | 'square' | 'petal' | 'sand' | 'ember' | 'leaf' | 'heart'
interface RevealSpec {
  ms: number
  shape: (s: Shapes, W: number, H: number, x: number, y: number) => Outline
  bits?: BitName
  edge?: number
  rings?: number
  fx?: EffectName
}
/** What the extra drawing knows: the window, where it starts and the theme's colours. */
interface RevealContext {
  W: number
  H: number
  x: number
  y: number
  R: number
  acc: string
  alt: string
  paper: string
}
type Effect = (g: CanvasRenderingContext2D, k: number, c: RevealContext, loops: Loop[]) => void
type EffectName = 'disc' | 'glitch' | 'orbits' | 'sun' | 'page' | 'iris' | 'cross' | 'arcs' | 'type'
/** Something that flew off the edge. */
interface Bit {
  x: number
  y: number
  vx: number
  vy: number
  a: number
  w: number
  s: number
  life: number
  alt: boolean
}

const { PI, sin, cos, abs, min, max, hypot, floor } = Math
const TAU = PI * 2
const clamp = (v: number) => min(1, max(0, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const rnd = (i: number, s = 1) => {
  const v = sin(i * 127.1 + s * 311.7) * 43758.5453
  return v - floor(v)
}
const range = <T>(n: number, fn: (i: number) => T) => Array.from({ length: n }, (_, i) => fn(i))

/** Shapes for a window of W x H, starting from (x, y). */
function shapes(W: number, H: number, x: number, y: number) {
  const R = hypot(max(x, W - x), max(y, H - y)) + 60
  const radial =
    (f: (a: number, k: number) => number, n = 120): Outline =>
    (k) => [
      range<Point>(n, (i) => {
        const a = (i / n) * TAU,
          r = R * k * f(a, k)
        return [x + cos(a) * r, y + sin(a) * r]
      }),
    ]
  // everything under a line that climbs from the bottom; f(u, k) lifts it (in window heights) at u = 0-1 across
  const rise =
    (f: (u: number, k: number) => number, n = 170): Outline =>
    (k) => [
      [
        ...range<Point>(n, (i) => {
          const u = i / (n - 1)
          return [u * W, H - f(u, k) * H]
        }),
        [W, H + 60],
        [0, H + 60],
      ],
    ]
  const rect = (a: number, b: number, w: number, h: number): Loop => [
    [a, b],
    [a + w, b],
    [a + w, b + h],
    [a, b + h],
  ]
  return {
    R,
    radial,
    rise,
    rect,
    rows:
      (n: number, fn: (i: number, k: number, y: number, h: number) => Loop): Outline =>
      (k) =>
        range(n, (i) => fn(i, k, (H / n) * i, H / n + 1)),
    cols:
      (n: number, fn: (i: number, k: number, x: number, w: number) => Loop): Outline =>
      (k) =>
        range(n, (i) => fn(i, k, (W / n) * i, W / n + 1)),
  }
}

// the outline of Angkor Wat as a height (0-1) across the window
const SKYLINE = (u: number) => {
  const bud = (c: number, w: number, h: number) => {
    const d = abs(u - c) / w
    if (d > 1) return 0
    const step = floor(d * 7) / 7
    return h * (1 - (d * 0.45 + step * 0.55) ** 1.7)
  }
  const gallery = u > 0.08 && u < 0.92 ? 0.13 + (abs(((u * 60) % 1) - 0.5) < 0.2 ? 0.015 : 0) : 0.03
  return max(gallery, bud(0.5, 0.075, 1), bud(0.355, 0.055, 0.74), bud(0.645, 0.055, 0.74), bud(0.2, 0.05, 0.5), bud(0.8, 0.05, 0.5))
}

const REVEALS: Record<string, RevealSpec> = {
  '': { ms: 900, shape: (s) => s.radial(() => 1.03), rings: 3 },
  angkor: {
    ms: 1500,
    shape: (s) => s.rise((u, k) => k * 1.12 + SKYLINE(u) * 0.5 * smooth(0, 0.35, k) - 0.14 * (1 - k)),
    bits: 'dust',
    edge: 2.5,
  },
  interstellar: {
    ms: 1500,
    shape: (s) => s.radial((a, k) => 0.98 + 0.34 * cos(2 * a - 7 * k) * (1 - k) + 0.1 * k, 150),
    bits: 'star',
    edge: 3,
    fx: 'disc',
  },
  'deep-ocean': {
    ms: 1500,
    shape: (s) => s.rise((u, k) => k * 1.22 - 0.06 + (0.045 * sin(u * 9 + k * 9) + 0.025 * sin(u * 23 - k * 13)) * (1.2 - k)),
    bits: 'bubble',
    edge: 3,
  },
  cyberpunk: {
    ms: 1150,
    shape: (s, W) =>
      s.rows(26, (i, k, y, h) => {
        const q = smooth(rnd(i) * 0.5, rnd(i) * 0.5 + 0.42, k),
          w = W * 1.04 * q,
          j = q > 0 && q < 1 ? (rnd(i, floor(k * 16)) - 0.5) * 70 : 0
        return s.rect(i % 2 ? W * 1.02 - w + j : -W * 0.02 + j, y, w, h)
      }),
    bits: 'square',
    edge: 0,
    fx: 'glitch',
  },
  japan: {
    ms: 1300,
    shape: (s) =>
      s.radial((a, k) => {
        const b = a + k * 1.1 - PI / 2,
          p = abs(cos(b * 2.5))
        return (0.74 + 0.34 * p ** 0.7 - 0.09 * p ** 22) * (1 + 0.38 * k ** 3)
      }, 180),
    bits: 'petal',
    edge: 3,
  },
  desert: {
    ms: 1300,
    shape: (s, W, H) => (k) => {
      const n = 90,
        f = k * 1.42 - 0.16
      return [
        [
          [-60, -20],
          ...range<Point>(n, (i) => {
            const v = i / (n - 1)
            return [W * (f + 0.05 * sin(v * 7 + k * 4) + 0.02 * sin(v * 19 - k * 8) - 0.12 * v), v * (H + 40) - 20]
          }),
          [-60, H + 20],
        ],
      ]
    },
    bits: 'sand',
    edge: 1.5,
  },
  volcano: {
    ms: 1150,
    shape: (s) =>
      s.radial((a, k) => {
        const i = (a / TAU) * 46,
          j = floor(i),
          f = i - j,
          n = (q: number) => 0.78 + 0.5 * rnd(q % 46, 2)
        return (n(j) * (1 - f) + n(j + 1) * f) * (1 + 0.32 * k ** 2)
      }, 184),
    bits: 'ember',
    edge: 5,
  },
  atomic: { ms: 1050, shape: (s) => s.radial(() => 1.03), bits: 'square', rings: 2, fx: 'orbits' },
  futuristic: {
    ms: 1250,
    shape: (s, W, H, x, y) => {
      const c = W / 13,
        cells: [number, number, number][] = []
      for (let r = -1; r * c * 0.866 < H + c; r++)
        for (let q = -1; q * c < W + c; q++) cells.push([(q + (r % 2 ? 0.5 : 0)) * c, r * c * 0.866, rnd(r * 31 + q)])
      return (k) =>
        cells.map(([a, b, j]) => {
          const d = hypot(a - x, b - y) / s.R,
            z = smooth(d * 0.72 + j * 0.06, d * 0.72 + 0.2 + j * 0.06, k) * c * 0.6
          return range<Point>(6, (i) => [a + cos((i * PI) / 3 + PI / 6) * z, b + sin((i * PI) / 3 + PI / 6) * z])
        })
    },
    edge: 1.5,
  },
  retro: {
    ms: 1150,
    shape: (s, W) =>
      s.rows(15, (i, k, y, h) => {
        const d = abs(i - 7.5) / 8,
          q = smooth(d * 0.5, d * 0.5 + 0.48, k)
        return s.rect(-5, y + (h * (1 - q)) / 2, W + 10, h * q + (q >= 1 ? 1 : 0))
      }),
    edge: 2.5,
    fx: 'sun',
  },
  nature: {
    ms: 1300,
    shape: (s) =>
      s.radial((a, k) => {
        const p = abs(sin(a * 4 + k * 0.7))
        return (0.7 + 0.42 * p ** 1.4) * (1 + 0.46 * k ** 3)
      }, 176),
    bits: 'leaf',
    edge: 2.5,
  },
  'night-session': {
    ms: 1200,
    shape: (s, W, H) =>
      s.cols(34, (i, k, a, w) => {
        const d = abs(i - 16.5) / 17,
          q = smooth(d * 0.28, d * 0.28 + 0.7, k),
          h = H * 1.04 * min(1, q * (1 + 0.22 * sin(k * 26 + i * 2.1) * (1 - q)))
        return s.rect(a, H - h, w, h + 10)
      }),
    edge: 2,
  },
  'reading-room': {
    ms: 1150,
    shape: (s, W, H) => (k) => {
      const n = 60,
        f = 1.12 - k * 1.3
      return [
        [
          [W + 40, -20],
          [W + 40, H + 20],
          ...range<Point>(n, (i) => {
            const v = 1 - i / (n - 1)
            return [W * (f + 0.1 * sin(v * PI) * sin(k * PI) - 0.1 * (1 - v) * sin(k * PI)), v * (H + 40) - 20]
          }),
        ],
      ]
    },
    fx: 'page',
  },
  gallery: {
    ms: 1000,
    shape: (s, W, H, x, y) => (k) => [
      [
        [x * (1 - k) - 20 * k, y * (1 - k) - 20 * k],
        [x + (W + 20 - x) * k, y * (1 - k) - 20 * k],
        [x + (W + 20 - x) * k, y + (H + 20 - y) * k],
        [x * (1 - k) - 20 * k, y + (H + 20 - y) * k],
      ],
    ],
    edge: 9,
  },
  'open-house': {
    ms: 1050,
    shape: (s, W, H, x, y) => (k) => {
      const q = s.R * 2.1 * k
      return [
        [
          [x, y - q * 1.12],
          [x + q, y - q * 0.2],
          [x + q * 0.78, y - q * 0.2],
          [x + q * 0.78, y + q * 0.8],
          [x - q * 0.78, y + q * 0.8],
          [x - q * 0.78, y - q * 0.2],
          [x - q, y - q * 0.2],
        ],
      ]
    },
    bits: 'heart',
    edge: 4,
  },
  machined: {
    ms: 1150,
    shape: (s, W, H, x, y) => (k) => [
      range<Point>(8, (i) => {
        const a = (i / 8) * TAU + k * 1.9,
          r = s.R * 1.12 * k
        return [x + cos(a) * r, y + sin(a) * r]
      }),
    ],
    edge: 3,
    fx: 'iris',
  },
  'deep-lab': {
    ms: 1100,
    shape: (s, W, H, x, y) => (k) => {
      const a = smooth(0, 0.42, k),
        b = smooth(0.36, 1, k)
      return [s.rect(x - (x + 10) * a, y - 2 * min(1, k * 20) - (y + 10) * b, (W + 20) * a, 4 * min(1, k * 20) + (H + 20) * b)]
    },
    edge: 2,
    fx: 'cross',
  },
  'neon-poster': {
    ms: 1000,
    shape: (s) =>
      s.radial((a, k) => {
        const i = (a / TAU) * 36
        return (abs((i % 2) - 1) * 0.42 + 0.72) * (1 + 0.4 * k ** 2)
      }, 144),
    bits: 'square',
    edge: 4,
  },
  orbit: {
    ms: 1100,
    shape: (s, W, H) => (k) => {
      const r = hypot(W, H) * 1.06 * k
      return [
        range<Point>(100, (i) => {
          const a = (-PI / 2) * (i / 98)
          return i < 99 ? [cos(a) * r - 4, H + 4 + sin(a) * r] : [-4, H + 4]
        }),
      ]
    },
    edge: 5,
    fx: 'arcs',
  },
  frosted: {
    ms: 1100,
    shape: (s, W, H) => (k) =>
      range(5, (i) => {
        const w = (W + H * 0.5) / 5,
          q = smooth(i * 0.11, i * 0.11 + 0.56, k),
          a = i * w - H * 0.5
        return [
          [a + H * 0.5, -10 + (1 - q) * -(H + 30)],
          [a + H * 0.5 + w + 2, -10 + (1 - q) * -(H + 30)],
          [a + w + 2, H + 10 + (1 - q) * -(H + 30)],
          [a, H + 10 + (1 - q) * -(H + 30)],
        ]
      }),
    edge: 1.5,
  },
  clay: {
    ms: 1150,
    shape: (s) => s.radial((a, k) => 1.02 + 0.13 * sin(3 * a + k * 7) * (1 - k) + 0.09 * sin(5 * a - k * 9) * (1 - k) + 0.06 * k),
    edge: 12,
  },
  'pop-block': {
    ms: 1150,
    shape: (s, W, H, x, y) => {
      const n = 11,
        m = max(4, Math.round((n * H) / W)),
        w = W / n,
        h = H / m
      return (k) =>
        range(n * m, (i) => {
          const a = ((i % n) + 0.5) * w,
            b = (floor(i / n) + 0.5) * h,
            d = (hypot(a - x, b - y) / s.R) * 0.5 + rnd(i) * 0.16,
            q = smooth(d, d + 0.3, k),
            z = q + 0.14 * sin(q * PI)
          return s.rect(a - (w * z) / 2 - 0.5, b - (h * z) / 2 - 0.5, w * z + 1, h * z + 1)
        })
    },
    edge: 3.5,
  },
  'neon-terminal': {
    ms: 1250,
    shape: (s, W) => s.rows(24, (i, k, y, h) => s.rect(-2, y, (W + 8) * clamp(k * 1.06 * 4.2 - i * 0.14), h)),
    edge: 0,
    fx: 'type',
  },
  'brass-works': {
    ms: 1200,
    shape: (s) =>
      s.radial((a, k) => {
        const t = (((a + k * 1.3) / TAU) * 18) % 1
        return (t < 0.5 ? 1.12 : 0.98) * (1 + 0.04 * k)
      }, 216),
    bits: 'ember',
    edge: 5,
  },
}

const bits: Record<BitName, [number, number, number, number]> = {
  // what flies off the edge: [how many a frame, gravity, drift, size]
  dust: [5, -0.05, 0.5, 2.2],
  star: [6, 0, 2.2, 1.6],
  bubble: [4, -0.12, 0.7, 7],
  square: [5, 0, 2.4, 6],
  petal: [4, 0.05, 1.5, 9],
  sand: [22, 0.02, 4, 1.7],
  ember: [8, -0.06, 2, 2.6],
  leaf: [3, 0.06, 1.5, 11],
  heart: [3, -0.05, 1.3, 9],
}
function drawBit(g: CanvasRenderingContext2D, kind: BitName, s: number) {
  g.beginPath()
  if (kind === 'petal') {
    g.moveTo(0, s)
    g.bezierCurveTo(s, s * 0.2, s * 0.7, -s, 0, -s * 0.65)
    g.bezierCurveTo(-s * 0.7, -s, -s, s * 0.2, 0, s)
  } else if (kind === 'leaf') {
    g.moveTo(0, -s)
    g.quadraticCurveTo(s * 0.8, 0, 0, s)
    g.quadraticCurveTo(-s * 0.8, 0, 0, -s)
  } else if (kind === 'heart') {
    g.moveTo(0, s * 0.9)
    g.bezierCurveTo(-s * 1.5, -s * 0.3, -s * 0.6, -s * 1.2, 0, -s * 0.35)
    g.bezierCurveTo(s * 0.6, -s * 1.2, s * 1.5, -s * 0.3, 0, s * 0.9)
  } else if (kind === 'square') g.rect(-s / 2, -s / 2, s, s)
  else g.arc(0, 0, s / 2, 0, TAU)
  kind === 'bubble' ? g.stroke() : g.fill()
}

/** Extra drawing for some themes, over the edge. */
const FX: Record<EffectName, Effect> = {
  disc(g, k, c) {
    // a tilted disc of light winds around the opening
    for (let i = 0; i < 3; i++) {
      g.save()
      g.translate(c.x, c.y)
      g.rotate(-0.3 + k * 1.2 + i * 0.12)
      g.scale(1, 0.3)
      g.beginPath()
      g.arc(0, 0, c.R * k * (0.95 + i * 0.13), k * 9 + i, k * 9 + i + 4.2)
      g.lineWidth = (14 - i * 4) * (1 - k) + 1
      g.strokeStyle = i % 2 ? c.alt : c.acc
      g.globalAlpha = 0.75 * (1 - k)
      g.stroke()
      g.restore()
    }
  },
  glitch(g, k, c) {
    for (let i = 0; i < 16; i++) {
      const s = floor(k * 22),
        y = rnd(i, s) * c.H,
        w = 60 + rnd(i, s + 9) * 420
      g.globalAlpha = 0.55 * (1 - k)
      g.fillStyle = [c.acc, c.alt, '#f6ff3b'][i % 3]
      g.fillRect(rnd(i, s + 4) * c.W - w / 2, y, w, 2 + rnd(i, s + 2) * 12)
    }
  },
  orbits(g, k, c) {
    for (let i = 0; i < 3; i++) {
      g.save()
      g.translate(c.x, c.y)
      g.rotate((i * PI) / 3 + k)
      g.scale(1, 0.34)
      const r = c.R * k * 0.96
      g.globalAlpha = 0.8 * (1 - k * k)
      g.beginPath()
      g.arc(0, 0, r, 0, TAU)
      g.lineWidth = 3
      g.strokeStyle = c.acc
      g.stroke()
      g.restore()
      const a = k * 11 + i * 2,
        px = cos(a) * r,
        py = sin(a) * r * 0.34,
        q = (i * PI) / 3 + k
      g.beginPath()
      g.arc(c.x + px * cos(q) - py * sin(q), c.y + px * sin(q) + py * cos(q), 9, 0, TAU)
      g.fillStyle = c.alt
      g.globalAlpha = 1 - k * k
      g.fill()
    }
  },
  sun(g, k, c) {
    const r = min(c.W, c.H) * 0.34 * (0.6 + k * 0.6),
      y = c.H * 0.5,
      q = g.createLinearGradient(0, y - r, 0, y + r)
    q.addColorStop(0, '#ffd166')
    q.addColorStop(1, c.acc)
    g.globalAlpha = 0.85 * sin(k * PI)
    g.fillStyle = q
    for (let i = 0; i < 9; i++) {
      const a = y - r + (i * 2 * r) / 9,
        h = ((2 * r) / 9) * (1 - i * 0.075),
        m = a + h / 2 - y,
        w = Math.sqrt(max(0, r * r - m * m))
      g.fillRect(c.W / 2 - w, a, w * 2, h)
    }
  },
  page(g, k, c, loops) {
    // the lifted edge of the paper, with its shadow
    const p = loops[0].slice(2),
      w = 150 * sin(k * PI)
    for (const [dx, a, col] of [
      [-w * 1.3, 0.0, null],
      [-w, 1, 1],
    ]) {
      void dx
      void a
      if (!col) continue
      const x0 = p[0][0],
        gr = g.createLinearGradient(x0 - w, 0, x0 + 26, 0)
      gr.addColorStop(0, 'rgba(0,0,0,0)')
      gr.addColorStop(0.62, 'rgba(0,0,0,.28)')
      gr.addColorStop(0.63, c.paper)
      gr.addColorStop(1, c.paper)
      g.beginPath()
      p.forEach(([a1, b]) => g.lineTo(a1, b))
      p.slice()
        .reverse()
        .forEach(([a1, b]) => g.lineTo(a1 - w, b))
      g.closePath()
      g.globalAlpha = 1
      g.fillStyle = gr
      g.fill()
    }
  },
  iris(g, k, c, loops) {
    // the blades of a shutter
    const p = loops[0]
    g.lineWidth = 2
    g.strokeStyle = c.acc
    g.globalAlpha = 0.7 * (1 - k)
    p.forEach(([a, b], i) => {
      const [u, v] = p[(i + 1) % p.length],
        l = hypot(u - a, v - b) || 1
      g.beginPath()
      g.moveTo(a, b)
      g.lineTo(u + ((u - a) / l) * c.R, v + ((v - b) / l) * c.R)
      g.stroke()
    })
  },
  cross(g, k, c) {
    g.globalAlpha = 0.8 * (1 - k)
    g.strokeStyle = c.acc
    g.lineWidth = 1.5
    g.beginPath()
    g.moveTo(c.x, 0)
    g.lineTo(c.x, c.H)
    g.moveTo(0, c.y)
    g.lineTo(c.W, c.y)
    g.stroke()
    g.beginPath()
    g.arc(c.x, c.y, 60 + k * 380, 0, TAU)
    g.stroke()
  },
  arcs(g, k, c) {
    for (let i = 1; i < 5; i++) {
      g.beginPath()
      g.arc(0, c.H, hypot(c.W, c.H) * 1.06 * k * (1 - i * 0.07), -PI / 2, 0)
      g.lineWidth = 5 - i
      g.strokeStyle = i % 2 ? c.alt : c.acc
      g.globalAlpha = (0.7 - i * 0.1) * (1 - k * k)
      g.stroke()
    }
  },
  type(g, k, c, loops) {
    // a cursor runs along every line, leaving characters behind for a moment
    g.font = `600 ${floor(c.H / 34)}px ui-monospace, monospace`
    g.textBaseline = 'middle'
    loops.forEach((p, i) => {
      const x = p[1][0],
        y = p[0][1],
        h = p[2][1] - y
      if (x < 2 || x > c.W + 2) return
      g.globalAlpha = 1
      g.fillStyle = c.acc
      g.fillRect(x, y + 3, h * 0.5, h - 6)
      for (let j = 1; j < 12; j++) {
        g.globalAlpha = 0.8 - j * 0.066
        g.fillText('01<>/{}=;$#_'[floor(rnd(i * 13 + j, floor(x / 14)) * 12)], x - j * h * 0.5, y + h / 2)
      }
    })
  },
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
let running = false
const ease = (k: number) => 1 - (1 - k) ** 2.1

/** Show the page in theme `id` with its own entrance, from (x, y). swap(cut) uncovers it; cut: false where there is no entrance. */
export async function revealLook(
  id: string,
  { x = innerWidth / 2, y = innerHeight / 2, swap }: { x?: number; y?: number; swap: (cut: boolean) => void },
) {
  const apply = async (cut: boolean) => {
    swap(cut)
    await nextTick()
  }
  if (running || !document.startViewTransition || reduced() || document.hidden) return apply(false)
  running = true
  const root = document.documentElement,
    W = innerWidth,
    H = innerHeight,
    look = findLook(id)
  const spec = REVEALS[look.id] || REVEALS['']!,
    s = shapes(W, H, x, y),
    at = spec.shape(s, W, H, x, y)
  const sw = look.sw[theme.value],
    c = { W, H, x, y, R: s.R, acc: sw[1], alt: look.sw.dark[2], paper: sw[0] }
  const canvas = document.createElement('canvas')
  canvas.className = 'reveal-fx'
  canvas.width = W
  canvas.height = H
  root.classList.add('look-reveal')
  const vt = document.startViewTransition(async () => {
    await apply(true)
    document.body.append(canvas)
  })
  try {
    await vt.ready
    // one outline through every loop: out to it and back along the same line, which covers nothing
    const path = (loops: Loop[]) =>
      `polygon(${(loops.length === 1 ? loops[0] : loops.flatMap((l) => [[-50, -50], ...l, l[0]]).concat([[-50, -50]])).map(([a, b]) => `${a.toFixed(1)}px ${b.toFixed(1)}px`).join(',')})`
    const n = 34
    root.animate(
      { clipPath: range(n + 1, (i) => path(at(ease(i / n)))) },
      { duration: spec.ms, easing: 'linear', pseudoElement: '::view-transition-new(root)' },
    )
    const g = canvas.getContext('2d')!,
      live: Bit[] = [],
      t0 = performance.now()
    const kind = spec.bits && bits[spec.bits]
    const tick = () => {
      const p = clamp((performance.now() - t0) / spec.ms),
        k = ease(p),
        loops = at(k)
      g.globalAlpha = 1
      g.clearRect(0, 0, W, H)
      FX[spec.fx!]?.(g, k, c, loops)
      if (spec.edge) {
        g.globalAlpha = loops.length > 3 ? (1 - p) ** 0.8 : 1 - p ** 3 // a grid's lines would linger
        g.strokeStyle = c.acc
        g.lineWidth = spec.edge
        g.lineJoin = 'round'
        if (loops.length < 30) {
          g.shadowColor = c.acc
          g.shadowBlur = 22
        }
        for (const l of loops) {
          g.beginPath()
          l.forEach(([a, b]) => g.lineTo(a, b))
          g.closePath()
          g.stroke()
        }
        g.shadowBlur = 0
      }
      for (let i = 1; i <= (spec.rings || 0); i++) {
        g.beginPath()
        g.arc(x, y, s.R * k * (1 - i * 0.12), 0, TAU)
        g.globalAlpha = (0.6 / i) * (1 - p)
        g.lineWidth = 5 - i
        g.strokeStyle = c.acc
        g.stroke()
      }
      if (kind) {
        const [count, fall, drift, size] = kind
        if (p < 0.85)
          for (let i = 0; i < count; i++) {
            const l = loops[0],
              j = floor(Math.random() * l.length),
              [a, b] = l[j]
            if (a > -20 && a < W + 20 && b > -20 && b < H + 20)
              live.push({
                x: a,
                y: b,
                vx: (Math.random() - 0.3) * drift * (a < x && !/sand|bubble|dust/.test(spec.bits!) ? -1 : 1),
                vy: (Math.random() - 0.5) * drift,
                a: Math.random() * TAU,
                w: (Math.random() - 0.5) * 0.16,
                s: size * (0.5 + Math.random()),
                life: 1,
                alt: Math.random() < 0.35,
              })
          }
        for (const q of live) {
          q.x += q.vx * 2
          q.y += q.vy * 2
          q.vy += fall
          q.a += q.w
          q.life -= 0.022
          if (q.life <= 0) continue
          g.save()
          g.translate(q.x, q.y)
          g.rotate(q.a)
          g.globalAlpha = min(1, q.life * 1.6) * (1 - p ** 5)
          g.fillStyle = g.strokeStyle = q.alt ? c.alt : c.acc
          g.lineWidth = 1.5
          drawBit(g, spec.bits!, q.s)
          g.restore()
        }
      }
      if (p < 1) requestAnimationFrame(tick)
    }
    tick()
    await vt.finished
  } catch {
    /* skipped: the new theme is simply there */
  }
  canvas.remove()
  root.classList.remove('look-reveal')
  running = false
}
