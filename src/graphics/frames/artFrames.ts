// Picture frames for designed art, one per theme. Each has its own edge (scalloped, toothed, torn, chamfered,
// crenellated...), its own stuff, its own ornaments (a torii over Japan, temple towers over Angkor, a roof over Open
// House, gears on the brass one...) and things floating or orbiting round it. artFrame() returns a group whose
// userData.update(t) animates it and userData.dispose() frees what it alone owns.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { makeWeather } from './sectionFlavors'
import type { Weather } from './sectionFlavors'

type Corners = [number, number, number, number]
type EdgeName = 'round' | 'chamfer' | 'pixel' | 'notch' | 'scallop' | 'wave' | 'gear' | 'jag' | 'crenel'
type OrbiterName =
  'sphere' | 'star' | 'flake' | 'note' | 'cube' | 'hex' | 'planet' | 'fish' | 'blob' | 'electron' | 'rock' | 'rocket' | 'petal'
type FrameColor = 'accent' | 'a2' | 'a3' | 'text' | 'bg'
type Animate = (t: number) => void
/** What an ornament works with: the frame's numbers and colours, and the group it adds to. */
interface FrameKit {
  g: THREE.Group
  /** The picture's size, the border's width and the depth. */
  PW: number
  PH: number
  B: number
  D: number
  /** The outer size. */
  ow: number
  oh: number
  C: Record<FrameColor, THREE.Color>
  title: string
  look: string
  rnd: () => number
  anim: Animate[]
  orbitTilt: number
  mat: THREE.Material & { color?: THREE.Color }
  stepMat?: THREE.Material
  outline: THREE.Shape
  neon?: THREE.Color | null
  neon2?: THREE.Color | null
  hot?: THREE.MeshBasicMaterial
}
/** A theme's frame. edge null: the ornaments make the frame. */
interface FrameLook {
  edge: [EdgeName, ...unknown[]] | null
  mat?: (k: FrameKit) => FrameKit['mat']
  step?: (k: FrameKit) => THREE.Material
  deco?: OrnamentName[]
  lip: 'none' | 'dark' | 'gold' | 'glow'
  lipColor?: number
  neon?: string | number
  neon2?: string | number
  orbit?: [OrbiterName, number]
  depth?: number
  bevel?: number
}
type OrnamentName =
  | 'torii'
  | 'prangs'
  | 'roof'
  | 'plaque'
  | 'books'
  | 'bricks'
  | 'tape'
  | 'bolts'
  | 'rivets'
  | 'gears'
  | 'icicles'
  | 'lava'
  | 'moon'
  | 'sun'
  | 'brackets'
  | 'terminal'
  | 'vines'
  | 'cactus'
  | 'seaweed'
  | 'blobs'
  | 'atom'
  | 'hud'
  | 'saturn'
  | 'tube'
  | 'steps'
  | 'neon'
export interface ArtFrame extends THREE.Group {
  userData: { update: Animate; dispose: () => void }
}

const { PI, sin, cos, abs, floor, max, min, hypot } = Math
const TAU = PI * 2
const V2 = (x: number, y: number) => new THREE.Vector2(x, y)
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

// the picture is ART_H tall; the frame round it is ART_B wide (thin), ornaments stick out beyond that
export const ART_H = 12,
  ART_B = 0.6
export const artAspect = (a: number) => (ART_H * a + ART_B * 2) / (ART_H + ART_B * 2)

function rrect(w: number, h: number, r: number, cx = 0, cy = 0) {
  const s = new THREE.Shape(),
    x = cx - w / 2,
    y = cy - h / 2
  r = max(0.001, min(r, w / 2, h / 2))
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.absarc(x + w - r, y + r, r, -PI / 2, 0)
  s.lineTo(x + w, y + h - r)
  s.absarc(x + w - r, y + h - r, r, 0, PI / 2)
  s.lineTo(x + r, y + h)
  s.absarc(x + r, y + h - r, r, PI / 2, PI)
  s.lineTo(x, y + r)
  s.absarc(x + r, y + r, r, PI, PI * 1.5)
  return s
}

// a seeded random, so a theme's frame comes out the same every time
function rng(seed: string) {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h ^= h << 13
    h ^= h >>> 17
    h ^= h << 5
    return ((h >>> 0) % 100000) / 100000
  }
}

/* ---------- edges ---------- */
// a rounded box pushed out along its length by bump(s, x, y), s being the distance round it
function edged(w: number, h: number, r: number, bump: (s: number, x: number, y: number) => number, n = 900) {
  const base = rrect(w, h, r).getSpacedPoints(n)
  const pts = []
  let s = 0
  for (let i = 0; i < n; i++) {
    const p = base[i],
      a = base[(i + n - 1) % n],
      b = base[(i + 1) % n]
    const tx = b.x - a.x,
      ty = b.y - a.y,
      l = hypot(tx, ty) || 1
    if (i) s += p.distanceTo(base[i - 1])
    const d = bump(s, p.x, p.y)
    pts.push(V2(p.x + (ty / l) * d, p.y - (tx / l) * d))
  }
  return new THREE.Shape(pts)
}
// a corner cut into steps (pixel) or straight (chamfer); u runs along the edge coming in, v along the one going out
const CORNERS = (x: number, y: number) => [
  [V2(x, -y), V2(1, 0), V2(0, 1)],
  [V2(x, y), V2(0, 1), V2(-1, 0)],
  [V2(-x, y), V2(-1, 0), V2(0, -1)],
  [V2(-x, -y), V2(0, -1), V2(1, 0)],
]
const EDGES = {
  round: (w: number, h: number, r = 0.3) => rrect(w, h, r),
  chamfer: (w: number, h: number, c = 0.7, cuts: Corners = [1, 1, 1, 1]) => {
    const pts: THREE.Vector2[] = []
    CORNERS(w / 2, h / 2).forEach(([C, u, v], i) => {
      const k = max(0.002, c * cuts[i])
      pts.push(C.clone().addScaledVector(u, -k), C.clone().addScaledVector(v, k))
    })
    return new THREE.Shape(pts)
  },
  pixel: (w: number, h: number, q = 0.32, n = 2) => {
    const pts = []
    for (const [C, u, v] of CORNERS(w / 2, h / 2)) {
      for (let i = 0; i < n; i++) {
        pts.push(
          C.clone()
            .addScaledVector(u, -(n - i) * q)
            .addScaledVector(v, i * q),
        )
        pts.push(
          C.clone()
            .addScaledVector(u, -(n - i) * q)
            .addScaledVector(v, (i + 1) * q),
        )
      }
    }
    return new THREE.Shape(pts)
  },
  notch: (w: number, h: number, r = 0.7) => {
    const s = new THREE.Shape(),
      x = w / 2,
      y = h / 2
    s.moveTo(-x + r, -y)
    s.lineTo(x - r, -y)
    s.absarc(x, -y, r, PI, PI / 2, true)
    s.lineTo(x, y - r)
    s.absarc(x, y, r, PI * 1.5, PI, true)
    s.lineTo(-x + r, y)
    s.absarc(-x, y, r, 0, -PI / 2, true)
    s.lineTo(-x, -y + r)
    s.absarc(-x, -y, r, PI / 2, 0, true)
    return s
  },
  scallop: (w: number, h: number, A = 0.24, l = 0.95) => edged(w, h, 0.5, (s) => A * abs(sin((PI * s) / l))),
  wave: (w: number, h: number, A = 0.16, l = 1.7) => edged(w, h, 0.6, (s) => A * sin((TAU * s) / l)),
  gear: (w: number, h: number, A = 0.24, l = 0.75) => edged(w, h, 0.5, (s) => (sin((TAU * s) / l) > 0 ? A : 0), 1800),
  jag: (w: number, h: number, A = 0.4, l = 0.55, seed = 'jag') => {
    const r = rng(seed),
      amp: number[] = []
    return edged(
      w,
      h,
      0.2,
      (s) => {
        const k = floor(s / l),
          f = s / l - k
        amp[k] ??= 0.25 + r()
        return A * amp[k] * (1 - abs(2 * f - 1))
      },
      1500,
    )
  },
  crenel: (w: number, h: number, A = 0.36, l = 1.15) =>
    edged(w, h, 0.04, (s, x, y) => (abs(y) > h / 2 - 0.02 && sin((TAU * s) / l) > 0 ? A : 0), 1800),
}

// the edges by name, each with its own numbers after the size
const edgeOf = (name: EdgeName) => EDGES[name] as (w: number, h: number, ...args: unknown[]) => THREE.Shape

// the frame body: the edge with the picture's hole through it, given depth and a small bevel
function ring(outer: THREE.Shape, PW: number, PH: number, depth: number, bev = 0.05) {
  outer.holes.push(new THREE.Path(rrect(PW, PH, 0.04).getPoints(4).reverse()))
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: max(0.02, depth - bev * 2),
    bevelEnabled: bev > 0,
    bevelThickness: bev,
    bevelSize: bev,
    bevelSegments: 3,
    curveSegments: 12,
  })
  geo.translate(0, 0, bev)
  return geo
}
const extrude = (shape: THREE.Shape | THREE.Shape[], depth: number, bev = 0.03, seg = 12) => {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bev > 0,
    bevelThickness: bev,
    bevelSize: bev,
    bevelSegments: 2,
    curveSegments: seg,
  })
  g.center()
  return g
}
// a closed line straight from point to point (so chamfers and steps stay sharp), by distance along it
class Loop extends THREE.Curve<THREE.Vector3> {
  declare pts: THREE.Vector3[]
  declare acc: number[]
  constructor(pts: THREE.Vector3[]) {
    super()
    this.pts = pts
    this.acc = [0]
    for (let i = 0; i < pts.length; i++) this.acc.push(this.acc[i] + pts[i].distanceTo(pts[(i + 1) % pts.length]))
  }
  override getPoint(t: number, out = new THREE.Vector3()) {
    const { pts, acc } = this,
      L = acc[acc.length - 1],
      d = (((t % 1) + 1) % 1) * L
    let lo = 0,
      hi = pts.length - 1
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1
      if (acc[m] <= d) lo = m
      else hi = m - 1
    }
    const a = pts[lo],
      b = pts[(lo + 1) % pts.length],
      f = (d - acc[lo]) / (acc[lo + 1] - acc[lo] || 1)
    return out.copy(a).lerp(b, f)
  }
}
// a tube along a closed outline (neon, glass), corners kept fairly sharp
function tubeAlong(pts2: THREE.Vector2[], z: number, r: number, mat: THREE.Material) {
  const pts = pts2.map((p) => V3(p.x, p.y, z))
  if (pts[0].distanceTo(pts[pts.length - 1]) < 1e-4) pts.pop()
  const curve = new Loop(pts)
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, max(400, min(1600, pts.length * 4)), r, 8, true), mat)
  m.userData.curve = curve
  return m
}

/* ---------- small shapes ---------- */
function starShape(r1: number, r2: number, n = 5) {
  const s = new THREE.Shape()
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1,
      a = PI / 2 + (i * PI) / n
    i ? s.lineTo(cos(a) * r, sin(a) * r) : s.moveTo(cos(a) * r, sin(a) * r)
  }
  return s
}
function leafShape(l: number, w: number) {
  const s = new THREE.Shape()
  s.moveTo(0, -l / 2)
  s.quadraticCurveTo(w, 0, 0, l / 2)
  s.quadraticCurveTo(-w, 0, 0, -l / 2)
  return s
}
function crescent(R: number, d: number) {
  const s = new THREE.Shape(),
    y = Math.sqrt(R * R - (d * d) / 4),
    a = Math.atan2(y, d / 2)
  s.absarc(0, 0, R, a, TAU - a, false)
  s.absarc(d, 0, R, PI + a, PI - a, true)
  return s
}
function gearShape(r: number, teeth: number, depth = 0.22) {
  const s = new THREE.Shape(),
    n = teeth * 4
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU,
      rr = i % 4 < 2 ? r : r - depth
    i ? s.lineTo(cos(a) * rr, sin(a) * rr) : s.moveTo(cos(a) * rr, sin(a) * rr)
  }
  s.holes.push(new THREE.Path().absarc(0, 0, r * 0.28, 0, TAU, true))
  return s
}
function noteShape() {
  const s = new THREE.Shape()
  s.absellipse(0, 0, 0.26, 0.19, 0, TAU, false, -0.4)
  const st = new THREE.Shape()
  st.moveTo(0.2, 0.05)
  st.lineTo(0.27, 0.05)
  st.lineTo(0.27, 0.95)
  st.quadraticCurveTo(0.55, 0.8, 0.5, 0.5)
  st.quadraticCurveTo(0.62, 0.85, 0.2, 1.02)
  st.closePath()
  return [s, st]
}
function fishShape() {
  const s = new THREE.Shape()
  s.moveTo(0.55, 0)
  s.quadraticCurveTo(0.2, 0.32, -0.25, 0.05)
  s.lineTo(-0.55, 0.28)
  s.lineTo(-0.48, 0)
  s.lineTo(-0.55, -0.28)
  s.lineTo(-0.25, -0.05)
  s.quadraticCurveTo(0.2, -0.32, 0.55, 0)
  return s
}

/* ---------- stuff ---------- */
const phys = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o)
const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o)
const glow = (color: THREE.ColorRepresentation, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity })
const GOLD = () => phys({ color: 0xe2b65c, metalness: 1, roughness: 0.28 })

// wood grain or rough stone, drawn once into a small canvas
function grain(kind: 'wood' | 'stone', base: string, seed: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')!,
    r = rng(seed)
  x.fillStyle = base
  x.fillRect(0, 0, 256, 256)
  if (kind === 'wood') {
    for (let i = 0; i < 70; i++) {
      x.strokeStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.04 + r() * 0.08})`
      x.lineWidth = 0.6 + r() * 2.2
      const y0 = r() * 256
      x.beginPath()
      for (let k = 0; k <= 256; k += 16) x.lineTo(k, y0 + sin(k * 0.03 + i) * 4 + (r() - 0.5) * 2)
      x.stroke()
    }
  } else {
    for (let i = 0; i < 2600; i++) {
      x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.12})`
      const s = 1 + r() * 3
      x.fillRect(r() * 256, r() * 256, s, s)
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(0.14, 0.14)
  return t
}
function label(
  text: string,
  w: number,
  h: number,
  {
    bg = '#00000000',
    fg = '#fff',
    font = '600 46px Georgia, serif',
    align = 'center',
  }: { bg?: string; fg?: string; font?: string; align?: CanvasTextAlign } = {},
) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = Math.round((512 * h) / w)
  const x = c.getContext('2d')!
  x.fillStyle = bg
  x.fillRect(0, 0, c.width, c.height)
  x.fillStyle = fg
  x.font = font
  x.textAlign = align
  x.textBaseline = 'middle'
  let size = parseFloat(font.match(/(\d+)px/)![1])
  while (x.measureText(text).width > c.width * 0.86 && size > 12) {
    size -= 2
    x.font = font.replace(/\d+px/, `${size}px`)
  }
  x.fillText(text, align === 'left' ? c.width * 0.07 : c.width / 2, c.height / 2 + 2)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/* ---------- ornaments: each gets k (the frame's numbers and colours) and adds to k.g ---------- */
function put<M extends THREE.Material | THREE.Material[]>(
  k: FrameKit,
  geo: THREE.BufferGeometry,
  mat: M,
  x = 0,
  y = 0,
  z = 0,
  parent: THREE.Object3D = k.g,
) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
const DECO: Record<OrnamentName, (k: FrameKit) => void> = {
  // the frame becomes a torii: posts up from its sides, a red tie beam, the black top beam turned up at the ends
  torii(k) {
    const red = phys({ color: 0xc8352a, clearcoat: 1, roughness: 0.22 }),
      blk = phys({ color: 0x151313, clearcoat: 1, roughness: 0.3 })
    const top = k.oh / 2,
      px = k.PW / 2 + k.B / 2,
      H = 1.7,
      span = k.ow + 2.8,
      hw = span / 2
    for (const s of [-1, 1]) {
      put(k, new THREE.BoxGeometry(k.B * 0.9, H, k.B * 0.9), red, s * px, top + H / 2, k.D / 2)
      put(k, new THREE.BoxGeometry(k.B * 1.5, 0.45, k.B * 1.4), blk, s * px, -k.oh / 2 - 0.2, k.D / 2) // the black feet
    }
    put(k, new THREE.BoxGeometry(k.ow + 1.4, 0.32, 0.4), red, 0, top + 0.5, k.D / 2) // nuki, through the posts
    put(k, new THREE.BoxGeometry(span - 0.7, 0.3, 0.55), red, 0, top + H - 0.08, k.D / 2) // shimaki
    put(k, new THREE.BoxGeometry(0.55, H - 0.75, 0.3), blk, 0, top + 0.5 + (H - 0.5) / 2 - 0.05, k.D / 2 + 0.05) // the plaque
    const s = new THREE.Shape()
    s.moveTo(-hw, 0.3)
    s.quadraticCurveTo(0, -0.05, hw, 0.3)
    s.lineTo(hw + 0.25, 0.8)
    s.quadraticCurveTo(0, 0.42, -hw - 0.25, 0.8)
    s.closePath()
    put(k, extrude(s, 0.7, 0.04, 24), blk, 0, top + H + 0.32, k.D / 2)
  },
  // three temple towers on a plinth over the top, like Angkor Wat's
  prangs(k) {
    const m = k.mat,
      top = k.oh / 2 + 0.3
    put(k, new THREE.BoxGeometry(k.ow + 0.3, 0.3, k.D + 0.3), m, 0, top - 0.05, k.D / 2)
    const prof = [V2(0.001, 0), V2(0.62, 0), V2(0.62, 0.3)]
    let y = 0.3
    for (let i = 0; i < 6; i++) {
      const r = 0.56 - i * 0.08
      prof.push(V2(r + 0.06, y), V2(r + 0.06, y + 0.08), V2(r, y + 0.1), V2(r, y + 0.32))
      y += 0.32
    }
    prof.push(V2(0.1, y + 0.35), V2(0.001, y + 0.55))
    const geo = new THREE.LatheGeometry(prof, 8)
    for (const [x, s] of [
      [0, 1.35],
      [-(k.ow / 2 - 0.55), 0.85],
      [k.ow / 2 - 0.55, 0.85],
    ]) {
      const t = put(k, geo, m, x, top + 0.1, k.D / 2)
      t.scale.setScalar(s)
    }
  },
  // a gable roof and a chimney that puffs
  roof(k) {
    const hw = k.ow / 2 + 0.8,
      rh = min(k.ow * 0.42, 3.4),
      top = k.oh / 2 - 0.05
    const s = new THREE.Shape([V2(-hw, 0), V2(hw, 0), V2(0, rh)])
    put(k, extrude(s, k.D + 0.9, 0.12), std({ color: k.C.accent.clone().multiplyScalar(0.85), roughness: 0.9 }), 0, top + rh / 2, k.D / 2)
    const cx = hw * 0.5,
      cy = top + rh * (1 - 0.5) + 0.5
    put(k, new RoundedBoxGeometry(0.7, 1.5, 0.7, 2, 0.12), std({ color: 0xd9cbb8, roughness: 1 }), cx, cy, k.D / 2 - 0.1)
    const puff = new THREE.SphereGeometry(0.28, 14, 10),
      pm = std({ color: 0xffffff, roughness: 1, transparent: true })
    const puffs = [0, 1, 2, 3].map(() => {
      const p = put(k, puff, pm.clone(), cx, cy, k.D / 2 - 0.1)
      p.userData.noFit = true
      return p
    })
    k.anim.push((t) =>
      puffs.forEach((p, i) => {
        const f = (t * 0.35 + i / 4) % 1
        p.position.set(cx + sin(f * 5 + i) * 0.25 + f * 0.6, cy + 0.9 + f * 2.6, k.D / 2 - 0.1)
        p.scale.setScalar(0.6 + f * 1.4)
        p.material.opacity = 0.85 * (1 - f)
      }),
    )
  },
  // a brass plate with the title, and a picture light above
  plaque(k) {
    const w = min(4.2, k.ow * 0.8)
    const p = put(
      k,
      new THREE.BoxGeometry(w, 0.9, 0.1),
      [
        GOLD(),
        GOLD(),
        GOLD(),
        GOLD(),
        std({
          map: label(k.title || 'Untitled', w, 0.9, { bg: '#caa257', fg: '#3b2a10', font: 'italic 600 52px Georgia, serif' }),
          metalness: 0.6,
          roughness: 0.35,
        }),
        GOLD(),
      ],
      0,
      -k.oh / 2 - 0.95,
      k.D * 0.5,
    )
    p.userData.plaque = true
    const lampY = k.oh / 2 + 0.75,
      z = k.D + 0.7
    put(k, new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), GOLD(), 0, k.oh / 2 + 0.35, k.D * 0.6).rotation.x = 0.9
    const shade = put(k, new THREE.CylinderGeometry(0.22, 0.22, Math.min(3, k.ow * 0.5), 18, 1, false, 0, PI), GOLD(), 0, lampY, z)
    shade.rotation.z = PI / 2
    shade.rotation.x = -0.6
    const beam = put(
      k,
      new THREE.ConeGeometry(Math.min(3.4, k.ow * 0.6), 4.5, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff1c9, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }),
      0,
      lampY - 2.3,
      z - 0.2,
    )
    beam.userData.noFit = true
  },
  // a few books lying on the top
  books(k) {
    const cols = [k.C.accent, new THREE.Color(0x2f4a3a), new THREE.Color(0x7a2e2e), k.C.a2]
    let y = k.oh / 2
    ;[
      [2.3, 0.36, 1.5],
      [2.0, 0.3, 1.35],
      [1.75, 0.34, 1.2],
    ].forEach(([w, h, d], i) => {
      const b = put(
        k,
        new RoundedBoxGeometry(w, h, d, 2, 0.04),
        std({ color: cols[i % cols.length], roughness: 0.7 }),
        k.ow / 2 - 1.4 - (i % 2) * 0.15,
        y + h / 2,
        k.D / 2,
      )
      b.rotation.y = (k.rnd() - 0.5) * 0.5
      y += h
    })
  },
  // toy bricks for the frame itself, studs on top, a colour each
  bricks(k) {
    const cols = [k.C.accent, k.C.a2, new THREE.Color(0xffd166), new THREE.Color(0x06d6a0)]
    const stud = new THREE.CylinderGeometry(0.19, 0.19, 0.16, 18)
    const parts = [
      [k.ow, k.B, 0, (k.oh - k.B) / 2],
      [k.ow, k.B, 0, -(k.oh - k.B) / 2],
      [k.B, k.PH, -(k.ow - k.B) / 2, 0],
      [k.B, k.PH, (k.ow - k.B) / 2, 0],
    ]
    parts.forEach(([w, h, x, y], i) => {
      const m = phys({ color: cols[i], roughness: 0.25, clearcoat: 0.7 })
      put(k, new RoundedBoxGeometry(w - 0.02, h - 0.02, k.D, 2, 0.05), m, x, y, k.D / 2)
      const n = max(1, floor(max(w, h) / 0.62))
      for (let j = 0; j < n; j++) {
        const f = (j + 0.5) / n - 0.5
        const s = put(k, stud, m, x + (w > h ? f * w : 0), y + (w > h ? 0 : f * h), k.D + 0.08)
        s.rotation.x = PI / 2
      }
    })
  },
  // two strips of tape on the top corners and a hard black shadow behind, like a pasted-up poster
  tape(k) {
    const tm = std({ color: 0xf6e7a6, transparent: true, opacity: 0.78, roughness: 0.9, side: THREE.DoubleSide })
    for (const s of [-1, 1]) {
      const t = put(k, new THREE.PlaneGeometry(2.4, 0.75), tm, s * (k.PW / 2 - 0.1), k.PH / 2 - 0.1, k.D + 0.03)
      t.rotation.z = -s * 0.75
    }
    const sh = put(
      k,
      new THREE.ShapeGeometry(EDGES.jag(k.ow, k.oh, 0.12, 0.25, 'shadow'), 1),
      new THREE.MeshBasicMaterial({ color: 0x0b0b0b }),
      0.45,
      -0.45,
      -0.25,
    )
    sh.userData.noFit = true
  },
  // hex bolts at the corners and halfway along
  bolts(k) {
    const geo = new THREE.CylinderGeometry(0.2, 0.2, 0.14, 6),
      slot = new THREE.BoxGeometry(0.26, 0.04, 0.05),
      m = phys({ color: 0xc9ced6, metalness: 1, roughness: 0.3 }),
      dm = std({ color: 0x222222 })
    const x = k.PW / 2 + k.B / 2,
      y = k.PH / 2 + k.B / 2
    for (const [px, py] of [
      [x, y],
      [-x, y],
      [x, -y],
      [-x, -y],
      [0, y],
      [0, -y],
      [x, 0],
      [-x, 0],
    ]) {
      const b = put(k, geo, m, px, py, k.D + 0.07)
      b.rotation.x = PI / 2
      b.rotation.y = k.rnd()
      put(k, slot, dm, px, py, k.D + 0.15).rotation.z = k.rnd() * PI
    }
  },
  rivets(k) {
    const geo = new THREE.SphereGeometry(0.08, 10, 6, 0, TAU, 0, PI / 2),
      m = phys({ color: 0xe6c27a, metalness: 1, roughness: 0.25 })
    const w = k.PW + k.B,
      h = k.PH + k.B,
      per = 2 * (w + h),
      n = floor(per / 0.55)
    for (let i = 0; i < n; i++) {
      let s = (i / n) * per,
        x: number,
        y: number
      if (s < w) {
        x = -w / 2 + s
        y = -h / 2
      } else if ((s -= w) < h) {
        x = w / 2
        y = -h / 2 + s
      } else if ((s -= h) < w) {
        x = w / 2 - s
        y = h / 2
      } else {
        s -= w
        x = -w / 2
        y = h / 2 - s
      }
      put(k, geo, m, x, y, k.D).rotation.x = PI / 2
    }
  },
  // two meshing gears turning at a corner, behind the frame
  gears(k) {
    const m = phys({ color: k.mat.color ? k.mat.color.clone() : 0xb8a060, metalness: 1, roughness: 0.32 })
    const g1 = put(k, extrude(gearShape(1.5, 14), 0.25, 0.03), m, k.ow / 2 - 0.1, -k.oh / 2 + 0.3, -0.05)
    const g2 = put(k, extrude(gearShape(0.95, 9), 0.25, 0.03), m, k.ow / 2 + 1.6, -k.oh / 2 + 1.55, 0.25)
    const g3 = put(k, extrude(gearShape(1.0, 10), 0.25, 0.03), m, -k.ow / 2 + 0.05, k.oh / 2 - 0.2, -0.05)
    k.anim.push((t) => {
      g1.rotation.z = t * 0.35
      g2.rotation.z = -t * 0.35 * (14 / 9) + 0.2
      g3.rotation.z = -t * 0.3
    })
  },
  // icicles hanging under, crystals growing up at the top corners
  icicles(k) {
    const m = phys({ color: 0xeaf7ff, transparent: true, opacity: 0.75, roughness: 0.05, clearcoat: 1 })
    for (let i = 0; i < 14; i++) {
      const x = (k.rnd() - 0.5) * (k.ow - 0.6),
        l = 0.4 + k.rnd() * 1.4
      const c = put(k, new THREE.ConeGeometry(0.1 + k.rnd() * 0.12, l, 6), m, x, -k.oh / 2 - l / 2 + 0.1, k.D * (0.3 + k.rnd() * 0.5))
      c.rotation.x = PI
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const l = 0.6 + k.rnd() * 1.2,
          c = put(k, new THREE.ConeGeometry(0.16, l, 5), m, s * (k.ow / 2 - 0.3 - i * 0.35), k.oh / 2 + l / 2 - 0.15, k.D / 2)
        c.rotation.z = -s * (0.15 + i * 0.12)
      }
  },
  // glowing cracks in the rock, lava dripping off the bottom
  lava(k) {
    const hot = glow(0xff6a1f)
    k.hot = hot
    for (let i = 0; i < 9; i++) {
      // along the border, zigzagging across its width
      const side = i % 4,
        n = 7,
        pts = []
      const L = side < 2 ? k.ow * 0.4 : k.oh * 0.3,
        start = (k.rnd() - 0.5) * (side < 2 ? k.ow - L : k.oh - L)
      for (let j = 0; j <= n; j++) {
        const along = start + (j / n) * L,
          across = (k.rnd() - 0.5) * k.B * 0.7
        const p =
          side === 0
            ? V3(along, k.oh / 2 - k.B / 2 + across, k.D + 0.01)
            : side === 1
              ? V3(along, -k.oh / 2 + k.B / 2 + across, k.D + 0.01)
              : side === 2
                ? V3(k.ow / 2 - k.B / 2 + across, along, k.D + 0.01)
                : V3(-k.ow / 2 + k.B / 2 + across, along, k.D + 0.01)
        pts.push(p)
      }
      put(k, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.035, 5), hot)
    }
    for (let i = 0; i < 6; i++) {
      const l = 0.3 + k.rnd() * 1.0,
        x = (k.rnd() - 0.5) * (k.ow - 1)
      put(k, new THREE.CapsuleGeometry(0.1 + k.rnd() * 0.08, l, 4, 8), hot, x, -k.oh / 2 - l / 2, k.D * 0.6)
    }
    k.anim.push((t) => hot.color.setHSL(0.05, 1, 0.5 + 0.08 * sin(t * 2.2)))
  },
  // a crescent moon and a few stars at a top corner
  moon(k) {
    const m = put(
      k,
      extrude(crescent(1.05, 0.75), 0.3, 0.06, 40),
      std({ color: 0xfff2b8, emissive: 0xffe28a, emissiveIntensity: 0.8, roughness: 0.6 }),
      k.ow / 2 - 0.4,
      k.oh / 2 + 0.5,
      k.D / 2 + 0.3,
    )
    m.rotation.z = -0.5
    const sm = glow(0xfff6d0)
    for (const [x, y, s] of [
      [-1.6, 0.9, 0.22],
      [-2.4, 0.2, 0.14],
      [-0.9, 1.7, 0.12],
    ])
      put(k, extrude(starShape(s, s * 0.42), 0.06, 0), sm, k.ow / 2 + x, k.oh / 2 + y, k.D / 2 + 0.3)
  },
  // a synthwave sun rising behind the top, two neon tubes along the edge
  sun(k) {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const x = c.getContext('2d')!,
      gr = x.createLinearGradient(0, 0, 0, 256)
    gr.addColorStop(0, '#ffd35a')
    gr.addColorStop(0.55, '#ff6b8b')
    gr.addColorStop(1, '#a23cff')
    x.fillStyle = gr
    x.beginPath()
    x.arc(128, 128, 126, 0, TAU)
    x.fill()
    x.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 7; i++) {
      const y = 140 + i * 17,
        hgt = 2 + i * 1.6
      x.fillRect(0, y, 256, hgt)
    }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    const r = min(k.ow * 0.75, 6.5)
    put(
      k,
      new THREE.PlaneGeometry(r, r),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }),
      0,
      k.oh / 2 + r * 0.12,
      -0.6,
    )
  },
  // glowing L brackets off the corners, a glitch bar or two
  brackets(k) {
    const x = k.ow / 2 + 0.35,
      y = k.oh / 2 + 0.35,
      L = 1.5,
      T = 0.09,
      z = k.D + 0.35
    const ms = [glow(k.C.accent), glow(k.C.a2)]
    const grp = new THREE.Group()
    k.g.add(grp)
    ;[
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ].forEach(([sx, sy], i) => {
      put(k, new THREE.BoxGeometry(L, T, T), ms[i % 2], sx * (x - L / 2), sy * y, z, grp)
      put(k, new THREE.BoxGeometry(T, L, T), ms[i % 2], sx * x, sy * (y - L / 2), z, grp)
    })
    const bars = [0, 1].map((i) => {
      const b = put(k, new THREE.PlaneGeometry(k.ow * 0.6, 0.08), ms[i], 0, 0, k.D + 0.5)
      b.userData.noFit = true
      return b
    })
    k.anim.push((t) => {
      grp.position.x = sin(t * 23) > 0.97 ? 0.12 : 0
      bars.forEach((b, i) => {
        b.visible = sin(t * 5 + i * 9) > 0.75
        b.position.set(sin(t * 3 + i) * k.ow * 0.4, (((t * 0.9 + i * 0.37) % 1) - 0.5) * k.oh, k.D + 0.5)
      })
    })
  },
  // a tab on top like a terminal's, with the path, and a blinking cursor under
  terminal(k) {
    const gc = k.C.accent
    const tw = min(4, k.ow * 0.7)
    put(
      k,
      new THREE.PlaneGeometry(tw, 0.8),
      new THREE.MeshBasicMaterial({
        map: label('~/projects $', tw, 0.8, {
          bg: '#06110a',
          fg: `#${gc.getHexString()}`,
          font: '600 44px "JetBrains Mono", Menlo, monospace',
          align: 'left',
        }),
        toneMapped: false,
      }),
      -k.ow / 2 + tw / 2,
      k.oh / 2 + 0.45,
      k.D / 2,
    )
    const cur = put(k, new THREE.PlaneGeometry(0.45, 0.8), glow(gc), k.ow / 2 - 0.3, -k.oh / 2 - 0.65, k.D / 2)
    k.anim.push((t) => {
      cur.visible = (t * 1.6) % 1 < 0.55
    })
  },
  // a vine with leaves round two corners, the leaves stirring
  vines(k) {
    const stem = std({ color: 0x3d5a2a, roughness: 0.8 })
    const greens = [0x5f9e48, 0x3f7f39, 0x86b85a].map((c) => std({ color: c, roughness: 0.6, side: THREE.DoubleSide }))
    const leaf = extrude(leafShape(0.75, 0.42), 0.02, 0)
    const leaves: THREE.Mesh[] = []
    for (const [cx, cy, sx, sy, n] of [
      [-1, 1, 1, -1, 14],
      [1, -1, -1, 1, 9],
    ]) {
      const pts = []
      for (let i = 0; i <= 12; i++) {
        const f = i / 12,
          onTop = f < 0.5,
          g = onTop ? f * 2 : (f - 0.5) * 2
        const x = (cx * k.ow) / 2 + (onTop ? sx * g * k.ow * 0.45 : 0),
          y = (cy * k.oh) / 2 + (onTop ? 0 : sy * g * k.oh * 0.4)
        pts.push(V3(x + sin(i * 1.7) * 0.12, y + cos(i * 1.3) * 0.12, k.D + 0.08))
      }
      const curve = new THREE.CatmullRomCurve3(pts)
      put(k, new THREE.TubeGeometry(curve, 60, 0.06, 6), stem)
      for (let i = 0; i < n; i++) {
        const p = curve.getPointAt((i + 0.5) / n)
        const l = put(k, leaf, greens[i % 3], p.x, p.y, p.z + 0.05)
        l.rotation.z = (i % 2 ? 1 : -1) * (0.9 + k.rnd() * 0.6) + (cx < 0 ? 0 : PI)
        l.rotation.x = 0.3
        l.userData.r = l.rotation.z
        leaves.push(l)
      }
    }
    k.anim.push((t) =>
      leaves.forEach((l, i) => {
        l.rotation.z = l.userData.r + sin(t * 1.6 + i) * 0.08
      }),
    )
  },
  // a saguaro by the corner and a low sun behind
  cactus(k) {
    const m = std({ color: 0x4f7d4a, roughness: 0.75 })
    const g = new THREE.Group()
    g.position.set(k.ow / 2 + 0.25, -k.oh / 2 + 0.1, k.D * 0.5 + 0.5)
    k.g.add(g)
    put(k, new THREE.CapsuleGeometry(0.34, 2.6, 6, 12), m, 0, 1.6, 0, g)
    for (const [s, y, h] of [
      [-1, 1.2, 0.9],
      [1, 1.8, 0.7],
    ]) {
      put(k, new THREE.CapsuleGeometry(0.2, 0.5, 4, 10), m, s * 0.45, y, 0, g).rotation.z = PI / 2
      put(k, new THREE.CapsuleGeometry(0.2, h, 4, 10), m, s * 0.75, y + h / 2, 0, g)
    }
    put(k, new THREE.SphereGeometry(0.9, 16, 8, 0, TAU, 0, PI / 2), std({ color: 0xd9b98a, roughness: 1 }), 0, -0.05, 0, g).scale.set(
      1.3,
      0.35,
      1,
    )
    put(k, new THREE.CircleGeometry(min(2.2, k.ow * 0.3), 40), glow(0xffcf6e, 0.9), -k.ow / 2 + 0.6, k.oh / 2 - 0.2, -0.5)
  },
  // seaweed swaying up from the bottom corners
  seaweed(k) {
    const ms = [0x2f8f6a, 0x1f6d5a, 0x58b38a].map((c) => std({ color: c, roughness: 0.7 }))
    const strands: THREE.Mesh[] = []
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const h = 1.6 + k.rnd() * 1.8,
          pts = []
        for (let j = 0; j <= 8; j++) pts.push(V3(sin(j * 0.9 + i) * 0.18, (j / 8) * h, 0))
        const g = put(
          k,
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.07, 6),
          ms[i],
          s * (k.ow / 2 - 0.2 - i * 0.4),
          -k.oh / 2 - 0.3,
          k.D * 0.5 + 0.2 + i * 0.12,
        )
        strands.push(g)
      }
    k.anim.push((t) =>
      strands.forEach((g, i) => {
        g.rotation.z = sin(t * 1.1 + i * 1.3) * 0.14
      }),
    )
  },
  // clay balls stuck on the corners
  blobs(k) {
    const cols = [k.C.accent, k.C.a2, k.C.a3, new THREE.Color(0xffd166)]
    ;[
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ].forEach(([sx, sy], i) => {
      const r = 0.55 + k.rnd() * 0.35
      put(
        k,
        new THREE.SphereGeometry(r, 24, 16),
        std({ color: cols[i], roughness: 0.9 }),
        (sx * k.ow) / 2,
        (sy * k.oh) / 2,
        k.D * 0.7,
      ).scale.set(1, 0.85, 0.6)
    })
  },
  // an atom at a corner, its electrons going round
  atom(k) {
    const g = new THREE.Group()
    g.position.set(-k.ow / 2 + 0.2, k.oh / 2 + 0.2, k.D + 0.4)
    k.g.add(g)
    put(k, new THREE.SphereGeometry(0.3, 20, 14), glow(k.C.a2), 0, 0, 0, g)
    const es: THREE.Mesh[] = []
    for (let i = 0; i < 3; i++) {
      const o = new THREE.Group()
      o.rotation.z = (i * PI) / 3
      g.add(o)
      put(k, new THREE.TorusGeometry(1, 0.03, 6, 80), glow(k.C.accent), 0, 0, 0, o).scale.set(1.5, 0.55, 1)
      es.push(put(k, new THREE.SphereGeometry(0.11, 12, 8), glow(0xffffff), 0, 0, 0, o))
    }
    k.anim.push((t) =>
      es.forEach((e, i) => {
        const a = t * 2.2 + i * 2.1
        e.position.set(cos(a) * 1.5, sin(a) * 0.55, 0)
      }),
    )
  },
  // HUD arcs turning behind the frame
  hud(k) {
    const r = k.oh / 2 + 0.8,
      arcs: THREE.Mesh[] = []
    ;[
      [0.06, 1.3, 0],
      [0.03, 2.2, 1.2],
      [0.05, 0.7, 3.4],
      [0.025, 3.2, 4.5],
    ].forEach(([tube, arc, rot], i) => {
      const a = put(
        k,
        new THREE.TorusGeometry(r + i * 0.3, tube, 4, 120, arc),
        glow(i % 2 ? k.C.a2 : k.C.accent, 0.85),
        0,
        0,
        -0.7 - i * 0.1,
      )
      a.rotation.z = rot
      a.userData.noFit = true
      arcs.push(a)
    })
    k.anim.push((t) =>
      arcs.forEach((a, i) => {
        a.rotation.z += (i % 2 ? -1 : 1) * 0.003 * (1 + i * 0.4)
      }),
    )
  },
  // a planet's ring round the frame, tilted, passing just outside the picture
  saturn(k) {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 4
    const x = c.getContext('2d')!
    for (let i = 0; i < 256; i++) {
      x.fillStyle = `rgba(255,255,255,${(0.25 + 0.75 * abs(sin(i * 0.11) * sin(i * 0.037))).toFixed(2)})`
      x.fillRect(i, 0, 1, 4)
    }
    const tex = new THREE.CanvasTexture(c)
    const geo = new THREE.RingGeometry(0.86, 1, 160, 1)
    const p = geo.attributes.position,
      uv = geo.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, (hypot(p.getX(i), p.getY(i)) - 0.86) / 0.14, 0.5)
    const r = put(
      k,
      geo,
      new THREE.MeshBasicMaterial({
        map: tex,
        color: k.C.accent.clone().lerp(new THREE.Color(0xffffff), 0.4),
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      }),
      0,
      0,
      k.D / 2,
    )
    // behind the frame, tilted, so it rings it without crossing the picture
    r.scale.set(k.ow / 2 + 3, k.oh / 2 + 1.8, 1)
    r.rotation.set(0.5, 0, 0.12)
    r.position.z = -(k.oh / 2 + 1.8) * sin(0.5) - 0.4
    r.userData.noFit = true
  },
  // a glass tube for the frame, liquid inside, bubbles running round it
  tube(k) {
    const path = rrect(k.PW + k.B, k.PH + k.B, 0.5)
      .getSpacedPoints(160)
      .slice(0, -1)
    k.g.add(
      tubeAlong(
        path,
        k.D * 0.6,
        k.B * 0.55,
        phys({ color: 0xffffff, transparent: true, opacity: 0.28, roughness: 0.03, clearcoat: 1, depthWrite: false }),
      ),
    )
    const inner = tubeAlong(
      path,
      k.D * 0.6,
      k.B * 0.33,
      std({ color: k.C.accent, emissive: k.C.accent, emissiveIntensity: 0.45, transparent: true, opacity: 0.85, roughness: 0.2 }),
    )
    k.g.add(inner)
    const curve = inner.userData.curve as Loop,
      bub = new THREE.SphereGeometry(0.07, 8, 6),
      bm = glow(0xffffff, 0.9)
    const bs = Array.from({ length: 18 }, () => put(k, bub, bm, 0, 0, 0))
    k.anim.push((t) =>
      bs.forEach((b, i) => {
        b.position.copy(curve.getPointAt(((t * 0.03 + i / 18) % 1) * 0.9999))
        b.position.z += 0.1
      }),
    )
  },
  // the inner step of a carved or layered moulding
  steps(k) {
    const s = rrect(k.PW + k.B * 0.95, k.PH + k.B * 0.95, 0.06)
    put(k, ring(s, k.PW, k.PH, 0.22, 0.03), k.stepMat || k.mat, 0, 0, k.D - 0.04)
  },
  // neon tubes round the edge
  neon(k) {
    if (k.neon) k.g.add(tubeAlong(k.outline.getPoints(6), k.D + 0.02, 0.055, glow(k.neon)))
    if (k.neon2) k.g.add(tubeAlong(rrect(k.PW + 0.25, k.PH + 0.25, 0.2).getPoints(6), k.D + 0.02, 0.04, glow(k.neon2)))
  },
}

/* ---------- things that go round it: small solids on a tilted ellipse just outside the picture ---------- */
const ORBIT: Record<OrbiterName, (k: FrameKit, i: number) => [THREE.BufferGeometry, THREE.Material, boolean?]> = {
  sphere: (k) => [new THREE.SphereGeometry(0.32, 24, 16), phys({ color: 0xe8eaee, metalness: 1, roughness: 0.08 })],
  star: (k, i) => [
    extrude(starShape(0.4, 0.17), 0.12, 0.03),
    std({ color: [k.C.accent, k.C.a2, 0xffd166][i % 3], emissive: [k.C.accent, k.C.a2, 0xffd166][i % 3], emissiveIntensity: 0.5 }),
  ],
  flake: (k) => [
    extrude(starShape(0.45, 0.1, 6), 0.06, 0.01),
    phys({ color: 0xffffff, transparent: true, opacity: 0.85, roughness: 0.1, clearcoat: 1 }),
  ],
  note: (k, i) => [extrude(noteShape(), 0.1, 0.02), glow(i % 2 ? k.C.accent : k.C.a2)],
  cube: (k, i) => [
    new RoundedBoxGeometry(0.55, 0.55, 0.55, 2, 0.06),
    phys({ color: [k.C.accent, k.C.a2, 0xffd166, 0x06d6a0][i % 4], roughness: 0.25, clearcoat: 0.7 }),
  ],
  hex: (k, i) => [extrude(starShape(0.4, 0.4, 3), 0.1, 0.02), glow(i % 2 ? k.C.accent : k.C.a2)],
  planet: (k, i) => [
    new THREE.SphereGeometry(0.28 + (i % 3) * 0.12, 24, 16),
    std({ color: [k.C.accent, k.C.a2, k.C.a3][i % 3], roughness: 0.6 }),
  ],
  fish: (k, i) => [extrude(fishShape(), 0.14, 0.03), std({ color: [0xffa24c, 0xffd166, k.C.accent][i % 3], roughness: 0.4 }), true],
  blob: (k, i) => [new THREE.SphereGeometry(0.34, 20, 14), std({ color: [k.C.accent, k.C.a2, k.C.a3, 0xffd166][i % 4], roughness: 0.9 })],
  electron: (k, i) => [new THREE.SphereGeometry(0.14, 12, 8), glow(i % 2 ? k.C.accent : 0xffffff)],
  rock: (k) => [
    new THREE.DodecahedronGeometry(0.32, 0),
    std({ color: 0x2b2421, roughness: 1, flatShading: true, emissive: 0xff5a10, emissiveIntensity: 0.15 }),
  ],
  rocket(k, i) {
    if (i) return [new THREE.SphereGeometry(0.22 + i * 0.08, 20, 14), std({ color: i % 2 ? k.C.accent : k.C.a2, roughness: 0.6 })]
    const g = new THREE.LatheGeometry([V2(0.001, -0.5), V2(0.18, -0.45), V2(0.22, 0), V2(0.18, 0.3), V2(0.001, 0.6)], 16)
    return [g, phys({ color: 0xf2f2f2, metalness: 0.3, roughness: 0.3 }), true]
  },
  petal: (k) => [extrude(leafShape(0.5, 0.3), 0.02, 0), std({ color: 0xffb7c9, roughness: 0.7, side: THREE.DoubleSide })],
}
function orbiters(k: FrameKit, kind?: OrbiterName, n?: number, speed = 0.12) {
  if (!kind || !n) return
  const rx = k.ow / 2 + 1.3,
    ry = k.oh / 2 + 1.1
  const plane = new THREE.Group()
  plane.rotation.set(k.orbitTilt, 0, 0.12)
  plane.position.z = k.D / 2
  k.g.add(plane)
  const items: THREE.Mesh[] = []
  for (let i = 0; i < n; i++) {
    const [geo, mat, along] = ORBIT[kind](k, i)
    const m = new THREE.Mesh(geo, mat)
    m.userData.noFit = true
    m.userData.along = along
    plane.add(m)
    items.push(m)
  }
  const bounce = kind === 'blob'
  k.anim.push((t) =>
    items.forEach((m, i) => {
      const a = t * speed + (i / n) * TAU
      m.position.set(cos(a) * rx, sin(a) * ry, bounce ? abs(sin(t * 3 + i)) * 0.6 : 0)
      if (m.userData.along)
        m.rotation.set(0, 0, kind === 'rocket' ? a : a + PI / 2) // nose along the way it goes
      else m.rotation.set(t * 0.7 + i, t * 0.9 + i * 2, 0)
    }),
  )
}

/* ---------- the themes ---------- */
// edge: [kind, ...args] (null: the ornaments make the frame), mat(k), lip, deco, orbit: [kind, count]
const wood = (base: string) => (k: FrameKit) => std({ map: grain('wood', base, k.look), roughness: 0.55 })
const stone = (base: string) => (k: FrameKit) => std({ map: grain('stone', base, k.look), roughness: 1, flatShading: true })
const LOOKS: Record<string, FrameLook> = {
  monochrome: {
    edge: ['round', 0.15],
    mat: () => phys({ color: 0x111113, clearcoat: 1, roughness: 0.25 }),
    step: () => phys({ color: 0xf2f2f2, roughness: 0.4 }),
    deco: ['steps'],
    lip: 'none',
    orbit: ['sphere', 5],
  },
  nature: { edge: ['round', 0.5], mat: wood('#7a5a3a'), deco: ['vines'], lip: 'dark' },
  cyberpunk: {
    edge: ['chamfer', 0.8, [1, 0.2, 1, 0.2]],
    mat: () => std({ color: 0x0c0c12, roughness: 0.45, metalness: 0.3 }),
    deco: ['neon', 'brackets'],
    neon: 'accent',
    lip: 'glow',
    orbit: ['hex', 4],
  },
  futuristic: {
    edge: ['chamfer', 0.9, [0, 1, 0, 1]],
    mat: () => phys({ color: 0xf2f4f7, clearcoat: 1, roughness: 0.2 }),
    deco: ['neon', 'hud'],
    neon2: 'accent',
    neon: 'none',
    lip: 'glow',
    orbit: ['hex', 3],
  },
  retro: {
    edge: ['round', 0.9],
    mat: () => phys({ color: 0x141018, metalness: 0.6, roughness: 0.3, clearcoat: 1 }),
    deco: ['sun', 'neon'],
    neon: 'accent',
    neon2: 'a2',
    lip: 'none',
    orbit: ['star', 4],
  },
  'reading-room': { edge: ['notch', 0.75], mat: wood('#4a2e1c'), deco: ['books'], lip: 'gold' },
  gallery: {
    edge: ['round', 0.05],
    mat: () => std({ color: 0xf1ede4, roughness: 0.85 }),
    step: GOLD,
    deco: ['steps', 'plaque'],
    lip: 'gold',
    depth: 0.9,
  },
  'open-house': {
    edge: ['round', 0.45],
    mat: (k) => std({ color: k.C.text.clone().lerp(new THREE.Color(0xffffff), 0.75), roughness: 0.95 }),
    deco: ['roof'],
    lip: 'dark',
  },
  machined: {
    edge: ['chamfer', 0.55],
    mat: () => phys({ color: 0xb8bec6, metalness: 1, roughness: 0.35 }),
    deco: ['bolts', 'gears'],
    lip: 'dark',
  },
  'deep-lab': { edge: null, deco: ['tube'], lip: 'none', orbit: ['electron', 6] },
  'neon-poster': {
    edge: ['jag', 0.12, 0.25, 'poster'],
    mat: (k) => std({ color: k.C.accent, roughness: 1 }),
    deco: ['tape', 'neon'],
    neon: 0x0b0b0b,
    lip: 'dark',
    orbit: ['star', 5],
  },
  orbit: {
    edge: ['round', 0.6],
    mat: () => phys({ color: 0x8e96a3, metalness: 1, roughness: 0.3 }),
    deco: ['saturn'],
    lip: 'dark',
    orbit: ['planet', 3],
  },
  'night-session': {
    edge: ['round', 0.4],
    mat: () => std({ color: 0x101018, roughness: 0.5 }),
    deco: ['neon', 'moon'],
    neon: 'a2',
    lip: 'glow',
    orbit: ['note', 5],
  },
  frosted: {
    edge: ['jag', 0.32, 0.5, 'frost'],
    mat: () => phys({ color: 0xe8f6ff, transparent: true, opacity: 0.7, roughness: 0.05, clearcoat: 1 }),
    deco: ['icicles'],
    lip: 'none',
    orbit: ['flake', 5],
  },
  clay: {
    edge: ['scallop', 0.26, 1.0],
    mat: (k) => std({ color: k.C.accent.clone().lerp(new THREE.Color(0xffffff), 0.25), roughness: 0.95 }),
    deco: ['blobs'],
    lip: 'dark',
    bevel: 0.14,
    depth: 0.9,
    orbit: ['blob', 4],
  },
  'pop-block': { edge: null, deco: ['bricks'], lip: 'dark', orbit: ['cube', 4] },
  'neon-terminal': {
    edge: ['chamfer', 0.35],
    mat: (k) => new THREE.MeshBasicMaterial({ color: k.C.accent, transparent: true, opacity: 0.07 }),
    deco: ['neon', 'terminal'],
    neon: 'accent',
    lip: 'glow',
  },
  'brass-works': {
    edge: ['gear', 0.24, 0.75],
    mat: () => phys({ color: 0xc9a24a, metalness: 1, roughness: 0.3 }),
    deco: ['rivets', 'gears'],
    lip: 'dark',
  },
  interstellar: {
    edge: ['chamfer', 1.0],
    mat: () => phys({ color: 0xd9dde3, metalness: 0.8, roughness: 0.35 }),
    deco: ['bolts', 'neon'],
    neon2: 'accent',
    neon: 'none',
    lip: 'glow',
    orbit: ['rocket', 3],
  },
  angkor: { edge: ['crenel', 0.36, 1.15], mat: stone('#9c8866'), deco: ['steps', 'prangs'], lip: 'gold', bevel: 0.03 },
  'deep-ocean': {
    edge: ['wave', 0.18, 1.7],
    mat: (k) =>
      phys({
        color: k.C.accent.clone().lerp(new THREE.Color(0x0a4a5a), 0.5),
        transparent: true,
        opacity: 0.8,
        roughness: 0.08,
        clearcoat: 1,
      }),
    deco: ['seaweed'],
    lip: 'dark',
    orbit: ['fish', 4],
  },
  volcano: { edge: ['jag', 0.45, 0.6, 'lava'], mat: stone('#2a2220'), deco: ['lava'], lip: 'glow', lipColor: 0xff6a1f, orbit: ['rock', 4] },
  atomic: {
    edge: ['round', 0.3],
    mat: () => std({ color: 0x0d1016, roughness: 0.45, metalness: 0.4 }),
    deco: ['neon', 'atom'],
    neon: 'accent',
    lip: 'glow',
    orbit: ['electron', 6],
  },
  japan: { edge: ['round', 0.06], mat: () => phys({ color: 0xc8352a, clearcoat: 1, roughness: 0.2 }), deco: ['torii'], lip: 'gold' },
  desert: { edge: ['wave', 0.12, 2.6], mat: stone('#d2b483'), deco: ['cactus'], lip: 'dark' },
}

export function artFrame(
  tex: THREE.Texture,
  a: number,
  look: string,
  th: Record<'accent' | 'accent2' | 'accent3' | 'text' | 'bg', string>,
  title = '',
): ArtFrame {
  const R = LOOKS[look] || LOOKS.monochrome!
  const g = new THREE.Group()
  const PW = ART_H * a,
    PH = ART_H,
    B = ART_B,
    D = R.depth || 0.7
  const col = (c: THREE.ColorRepresentation) => new THREE.Color(c)
  const C = { accent: col(th.accent), a2: col(th.accent2), a3: col(th.accent3), text: col(th.text), bg: col(th.bg) }
  const k = {
    g,
    PW,
    PH,
    B,
    D,
    ow: PW + B * 2,
    oh: PH + B * 2,
    C,
    title,
    look,
    rnd: rng(look),
    anim: [],
    orbitTilt: 0.45,
  } as unknown as FrameKit
  const pick = (v?: string | number | null) =>
    v === 'none' ? null : typeof v === 'string' ? C[v as FrameColor] : v != null ? col(v) : null
  k.neon = pick(R.neon ?? 'accent')
  k.neon2 = pick(R.neon2)
  if (R.edge) {
    k.outline = edgeOf(R.edge[0])(k.ow, k.oh, ...R.edge.slice(1))
    k.mat = R.mat!(k)
    if (R.step) k.stepMat = R.step(k)
    // a copy of the outline for the neon to follow (ring() puts the hole into the one it is given)
    const body = edgeOf(R.edge[0])(k.ow, k.oh, ...R.edge.slice(1))
    g.add(new THREE.Mesh(ring(body, PW, PH, D, R.bevel ?? 0.05), k.mat))
  } else {
    k.mat = std({ color: C.accent })
    k.outline = rrect(k.ow, k.oh, 0.3)
  }
  for (const d of R.deco || []) DECO[d](k)

  // the picture, in a thin lip
  const picZ = D * 0.45
  if (R.lip !== 'none') {
    const s = rrect(PW + 0.16, PH + 0.16, 0.06)
    s.holes.push(new THREE.Path(rrect(PW, PH, 0.03).getPoints(4).reverse()))
    const lm =
      R.lip === 'gold' ? GOLD() : R.lip === 'glow' ? glow(R.lipColor ?? k.neon ?? C.accent) : std({ color: 0x15151a, roughness: 0.6 })
    put(k, new THREE.ShapeGeometry(s, 4), lm, 0, 0, picZ + 0.012)
  }
  put(k, new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, picZ)
  // the back: a plain board
  const board = put(k, new THREE.PlaneGeometry(k.ow - 0.2, k.oh - 0.2), std({ color: 0x8a6f4d, roughness: 1 }), 0, 0, 0.03)
  board.rotation.y = PI

  orbiters(k, ...(R.orbit || ([] as [OrbiterName?, number?])))

  // the theme's weather drifting round it (shared sprites: not ours to free)
  const night = document.documentElement.dataset.theme !== 'light'
  let weather: Weather | null = null
  const wk = THEME_WEATHER[look]
  if (wk) {
    weather = makeWeather(wk, { accent: C.accent, second: C.a2, light: C.text, night })
    const o = weather.obj
    o.scale.setScalar(2.7)
    o.material.size *= 2.7
    o.material.opacity = 0.7
    o.position.z = D / 2
    o.userData.noFit = true
    o.userData.shared = true
    g.add(o)
  }

  g.userData.update = (t: number) => {
    for (const f of k.anim) f(t)
    weather?.update(t)
  }
  g.userData.dispose = () => weather?.dispose()
  return g as unknown as ArtFrame
}
const THEME_WEATHER: Record<string, string> = {
  nature: 'leaves',
  cyberpunk: 'rain',
  retro: 'stars',
  'reading-room': 'dust',
  gallery: 'dust',
  'deep-lab': 'bubbles',
  'neon-poster': 'confetti',
  orbit: 'stars',
  'night-session': 'stars',
  frosted: 'snow',
  'neon-terminal': 'code',
  'brass-works': 'embers',
  interstellar: 'stars',
  angkor: 'dust',
  'deep-ocean': 'bubbles',
  volcano: 'embers',
  japan: 'petals',
  desert: 'dust',
  'open-house': 'leaves',
  atomic: 'sparks',
  futuristic: 'sparks',
}
