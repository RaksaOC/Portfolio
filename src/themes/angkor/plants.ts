// Plants of Angkor, grown in code: broadleaf trees with real leaf clusters, sugar palms (thnot), the giants whose roots
// hold Ta Prohm, lotus, ferns and grass. One picture (drawn here) holds the leaves and the bark, so all of it is one material.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { PlantSpot } from '../../models/scene'

const { PI, sin, cos, max, min, abs } = Math
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const seeded = (s: number) => () => {
  s = (s * 16807 + 11) % 2147483647
  return (s & 0xfffffff) / 0x10000000
}

// ------------------------------------------------------------------ the picture: leaves | fan of grass / bark | fern
// cells, as [u, v, size]: where each lives on the sheet
const CELL: Record<string, number[]> = { leafA: [0, 0.5], leafB: [0.5, 0.5], bark: [0, 0], grass: [0.5, 0] }
function drawSheet() {
  const S = 1024,
    h = S / 2,
    c = document.createElement('canvas')
  c.width = c.height = S
  const x = c.getContext('2d')!,
    R = seeded(77)
  const oneLeaf = (px: number, py: number, a: number, L: number, w: number, hue: number, li: number) => {
    x.save()
    x.translate(px, py)
    x.rotate(a)
    const g = x.createLinearGradient(0, -w, 0, w)
    g.addColorStop(0, `hsl(${hue} 42% ${li * 1.25}%)`)
    g.addColorStop(0.5, `hsl(${hue} 46% ${li}%)`)
    g.addColorStop(1, `hsl(${hue + 6} 44% ${li * 0.72}%)`)
    x.fillStyle = g
    x.beginPath()
    x.moveTo(0, 0)
    x.bezierCurveTo(L * 0.25, -w, L * 0.7, -w * 0.9, L, 0)
    x.bezierCurveTo(L * 0.7, w * 0.9, L * 0.25, w, 0, 0)
    x.fill()
    x.strokeStyle = `hsl(${hue - 6} 40% ${min(90, li * 1.5)}% / .55)`
    x.lineWidth = 1.4
    x.beginPath()
    x.moveTo(0, 0)
    x.lineTo(L * 0.94, 0)
    x.stroke()
    x.restore()
  }
  const cluster = (ox: number, oy: number, n: number, L0: number, w0: number, spread: number) => {
    x.save()
    x.beginPath()
    x.rect(ox + 3, oy + 3, h - 6, h - 6)
    x.clip()
    x.strokeStyle = 'hsl(60 18% 24%)'
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI * 2 + R()
      x.lineWidth = 4
      x.beginPath()
      x.moveTo(ox + h / 2, oy + h / 2)
      x.quadraticCurveTo(
        ox + h / 2 + cos(a) * h * 0.2,
        oy + h / 2 + sin(a) * h * 0.2 - 12,
        ox + h / 2 + cos(a + 0.2) * h * 0.4,
        oy + h / 2 + sin(a + 0.2) * h * 0.4,
      )
      x.stroke()
    }
    for (let i = 0; i < n; i++) {
      const k = i / n,
        a = R() * PI * 2,
        r = h * spread * Math.sqrt(R()) * (1 - k * 0.18)
      oneLeaf(
        ox + h / 2 + cos(a) * r,
        oy + h / 2 + sin(a) * r,
        a + (R() - 0.5) * 1.5,
        L0 * (0.7 + R() * 0.6),
        w0 * (0.8 + R() * 0.4),
        74 + R() * 26,
        26 + k * 24 + R() * 10,
      )
    }
    x.restore()
  }
  cluster(0, 0, 210, 58, 13, 0.4) // top half of the sheet = v above 0.5
  cluster(h, 0, 120, 86, 20, 0.36)
  // bark, opaque
  const id = x.createImageData(h, h)
  const no = (a: number, b: number) => {
    const s = sin(a * 12.9898 + b * 78.233) * 43758.5453
    return s - Math.floor(s)
  }
  const sm = (a: number, b: number) => {
    const i = Math.floor(a),
      j = Math.floor(b),
      f = a - i,
      g = b - j,
      u = f * f * (3 - 2 * f),
      w = g * g * (3 - 2 * g)
    return (
      (no(i % 64, j % 64) * (1 - u) + no((i + 1) % 64, j % 64) * u) * (1 - w) +
      (no(i % 64, (j + 1) % 64) * (1 - u) + no((i + 1) % 64, (j + 1) % 64) * u) * w
    )
  }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < h; i++) {
      const r = sm(i / 8 + 3 * sm(i / 60, j / 60), j / 64) * 0.55 + sm(i / 3, j / 22) * 0.3 + sm(i / 40, j / 40) * 0.35,
        k = (j * h + i) * 4,
        l = 60 + r * 120
      id.data.set([l * 1.02, l * 0.96, l * 0.82, 255], k)
    }
  x.putImageData(id, 0, h)
  // a tuft of grass
  x.save()
  x.beginPath()
  x.rect(h + 3, h + 3, h - 6, h - 6)
  x.clip()
  for (let i = 0; i < 90; i++) {
    const bx = h + h * (0.3 + R() * 0.4),
      t = (R() - 0.5) * 1.3,
      L = h * (0.45 + R() * 0.5),
      w = 4 + R() * 5
    x.fillStyle = `hsl(${66 + R() * 30} 40% ${22 + (i / 90) * 26 + R() * 8}%)`
    x.beginPath()
    x.moveTo(bx - w, S)
    x.quadraticCurveTo(bx + t * L * 0.25, S - L * 0.6, bx + t * L * 0.62, S - L)
    x.quadraticCurveTo(bx + t * L * 0.25 + w, S - L * 0.55, bx + w, S)
    x.fill()
  }
  x.restore()
  // bleed the colours under the transparent parts, or the edges turn dark in the distance
  const all = x.getImageData(0, 0, S, S),
    p = all.data
  for (let k = 0; k < p.length; k += 4)
    if (p[k + 3] < 8) {
      p[k] = 96
      p[k + 1] = 112
      p[k + 2] = 52
    }
  x.putImageData(all, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
let sheet = null
/** The material of every plant. `wind` moves the leaves (they carry how much in the `sway` attribute). */
export function plantMaterial({ time, light = false, glow = 0.22 }: { time: THREE.IUniform<number>; light?: boolean; glow?: number }) {
  sheet ??= drawSheet()
  const m = new THREE.MeshLambertMaterial({ map: sheet, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true })
  m.onBeforeCompile = (s) => {
    s.uniforms.wTime = time
    s.vertexShader = `attribute float sway; uniform float wTime; varying float vLeaf;\n${s.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vLeaf = sway; { vec3 o = vec3(0.);
      #ifdef USE_INSTANCING
        o = instanceMatrix[3].xyz;
      #endif
      float w = sway * (.6 + .4 * sin(wTime * .4 + o.x * .02)); transformed.x += sin(wTime * 1.3 + o.x * .3 + position.y * 2. + position.z * 3.) * .018 * w; transformed.z += cos(wTime * 1.1 + o.z * .3 + position.x * 3.) * .018 * w; }`,
    )
    // leaves let light through: both sides are lit alike, and a little comes from behind
    s.fragmentShader = `varying float vLeaf;\n${s.fragmentShader}`
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vLeaf > 0.) normal = normalize(vNormal);')
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight += diffuseColor.rgb * step(.001, vLeaf) * ${glow.toFixed(2)} * directLight.color * .25 * max(0., .4 + .6 * dot(-directLight.direction, normalize(vViewPosition)));\n#include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => `plant${glow}`
  return m
}

// ------------------------------------------------------------------ pieces
const finish = (pos: number[], nor: number[], uv: number[], col: number[], sway: number[], idx: number[]) => {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 1))
  g.setIndex(idx)
  return g
}
class Plant {
  declare pos: number[]
  declare nor: number[]
  declare uv: number[]
  declare col: number[]
  declare sway: number[]
  declare idx: number[]

  constructor() {
    this.pos = []
    this.nor = []
    this.uv = []
    this.col = []
    this.sway = []
    this.idx = []
  }
  vert(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, c: number[], w: number) {
    this.pos.push(p.x, p.y, p.z)
    this.nor.push(n.x, n.y, n.z)
    this.uv.push(u, v)
    this.col.push(...c)
    this.sway.push(w)
    return this.pos.length / 3 - 1
  }
  /** A limb along points, with a radius at each; `wob(angle, t)` scales the radius (flutes, buttresses). */
  limb(
    pts: THREE.Vector3[],
    rad: number[],
    sides = 7,
    tint = [1, 1, 1],
    wob: ((q: number, t: number) => number) | null = null,
    vScale = 0.22,
  ) {
    const [cu, cv] = CELL.bark,
      rows = [],
      up = V(0.31, 0.1, 0.94)
    let len = 0
    for (let i = 0; i < pts.length; i++) {
      const d = V()
          .subVectors(pts[min(i + 1, pts.length - 1)], pts[max(i - 1, 0)])
          .normalize(),
        a = V().crossVectors(d, up).normalize(),
        b = V().crossVectors(d, a),
        row = []
      if (i) len += pts[i].distanceTo(pts[i - 1])
      const tv = abs(((len * vScale) % 2) - 1)
      for (let k = 0; k <= sides; k++) {
        const q = (k / sides) * PI * 2,
          n = V().addScaledVector(a, cos(q)).addScaledVector(b, sin(q)),
          r = rad[i] * (wob ? wob(q, i / (pts.length - 1)) : 1)
        row.push(
          this.vert(
            V().copy(pts[i]).addScaledVector(n, r),
            n,
            cu + 0.01 + abs((((k / sides) * 2) % 2) - 1) * 0.48,
            cv + 0.01 + tv * 0.48,
            tint,
            0,
          ),
        )
      }
      rows.push(row)
    }
    for (let i = 0; i < rows.length - 1; i++)
      for (let k = 0; k < sides; k++) {
        const [a, b, c, d] = [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]]
        this.idx.push(a, b, d, b, c, d)
      }
  }
  /** A card of leaves at p, facing roughly along n, lit as part of a round crown around c. */
  card(p: THREE.Vector3, n: THREE.Vector3, size: number, cell: string, centre: THREE.Vector3, tint: number[], R: () => number, w = 1) {
    const [cu, cv] = CELL[cell],
      a = V(R() - 0.5, R() - 0.5, R() - 0.5)
        .cross(n)
        .normalize(),
      b = V().crossVectors(n, a).normalize(),
      id = []
    for (const [s, t] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const q = V()
        .copy(p)
        .addScaledVector(a, (s * size) / 2)
        .addScaledVector(b, (t * size) / 2)
        .addScaledVector(n, -abs(s * t) * size * 0.1)
      const m = V().subVectors(q, centre)
      m.y = m.y * 1.1 + size * 0.2
      m.normalize()
      id.push(this.vert(q, m, cu + 0.006 + ((s + 1) / 2) * 0.488, cv + 0.006 + ((t + 1) / 2) * 0.488, tint, w))
    }
    this.idx.push(id[0], id[1], id[2], id[0], id[2], id[3])
  }
  geometry() {
    return finish(this.pos, this.nor, this.uv, this.col, this.sway, this.idx)
  }
}

/** A jungle tree about 1 unit tall and wide-ish. detail 2: to stand under, 1: the middle distance, 0: the far forest. */
export function tree(seed: number, detail = 1, { tall = 0.5, spread = 0.36, flat = 0.62 } = {}) {
  const m = new Plant(),
    R = seeded(seed * 991 + 7),
    bark = [0.62, 0.56, 0.46]
  const lean = V((R() - 0.5) * 0.12, 0, (R() - 0.5) * 0.12),
    top = V(lean.x, tall, lean.z)
  const sides = [5, 7, 10][detail]
  m.limb(
    [V(0, -0.03, 0), V(lean.x * 0.2, tall * 0.12, lean.z * 0.2), V(lean.x * 0.5, tall * 0.5, lean.z * 0.5), top],
    [0.046, 0.027, 0.022, 0.017],
    sides,
    bark,
    detail ? (q, t) => 1 + (1 - t) ** 5 * 0.5 * max(0, sin(q * 5 + seed)) : null,
    9,
  )
  const lobes: [THREE.Vector3, number][] = [],
    n = [4, 6, 8][detail]
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + R() * 0.8,
      r = spread * (0.45 + R() * 0.35),
      c = V(top.x + cos(a) * r, tall + 0.1 + R() * 0.2, top.z + sin(a) * r)
    lobes.push([c, spread * (0.46 + R() * 0.2)])
    if (detail) {
      const mid = V().lerpVectors(top, c, 0.5)
      mid.y -= 0.03
      m.limb([V(top.x, tall * (0.72 + R() * 0.26), top.z), mid, c], [0.013, 0.009, 0.004], 5, bark, null, 9)
    }
  }
  lobes.push([V(top.x, tall + 0.3, top.z), spread * 0.62])
  const per = [9, 20, 46][detail],
    size = [0.3, 0.215, 0.15][detail],
    mid = V(top.x, tall + 0.08, top.z)
  for (const [c, r] of lobes) {
    const shade = 0.8 + R() * 0.35
    for (let i = 0; i < per; i++) {
      const d = V(R() - 0.5, R() * 0.9 - 0.32, R() - 0.5).normalize(),
        p = V()
          .copy(c)
          .addScaledVector(d, r * (0.62 + R() * 0.42))
      p.y = c.y + (p.y - c.y) * flat
      const deep = max(0, min(1, (p.y - tall) / 0.36)),
        k = shade * (0.52 + 0.56 * deep)
      m.card(
        p,
        V(d.x + (R() - 0.5) * 0.9, d.y + 0.35, d.z + (R() - 0.5) * 0.9).normalize(),
        size * (0.8 + R() * 0.5),
        R() < 0.6 ? 'leafA' : 'leafB',
        mid,
        [k * (0.95 + R() * 0.15), k, k * (0.8 + R() * 0.2)],
        R,
      )
    }
  }
  return m.geometry()
}

/** The sugar palm (thnot), emblem of the Cambodian plain: a ringed trunk and a globe of stiff, folded fans. About 1 unit tall. */
export function sugarPalm(seed = 1, detail = 1) {
  const m = new Plant(),
    R = seeded(seed * 37 + 5),
    pts = [],
    rad = [],
    n = detail ? 16 : 6,
    bend = (R() - 0.5) * 0.05
  for (let i = 0; i <= n; i++) {
    const t = i / n
    pts.push(V(bend * t * t, t * 0.84, 0))
    rad.push((0.024 + 0.016 * (1 - t) ** 6 + 0.004 * sin(t * 9)) * (i % 2 ? 0.94 : 1.05))
  }
  m.limb(pts, rad, detail ? 9 : 6, [0.56, 0.52, 0.47], null, 14)
  const c = pts[n],
    [gu, gv] = CELL.bark
  const fan = (a: number, e: number, L: number, dead: boolean) => {
    const d = V(cos(a) * cos(e), sin(e), sin(a) * cos(e)),
      side = V(-sin(a), 0, cos(a)),
      nn = V().crossVectors(side, d).normalize(),
      hub = V()
        .copy(c)
        .addScaledVector(d, L * 0.5),
      blades = detail ? 22 : 12,
      span = PI * 1.35
    const tint = dead ? [0.62, 0.5, 0.33] : [0.36 + R() * 0.1, 0.5 + R() * 0.1, 0.22],
      w = dead ? 0.2 : 0.7
    m.limb(
      [
        c,
        V()
          .lerpVectors(c, hub, 0.5)
          .add(V(0, 0.008, 0)),
        hub,
      ],
      [0.004, 0.003, 0.003],
      4,
      tint,
      null,
      9,
    )
    const at = (q: number, r: number, up: number) =>
      V()
        .copy(hub)
        .addScaledVector(d, cos(q) * r)
        .addScaledVector(side, sin(q) * r)
        .addScaledVector(nn, up - r * r * (dead ? 2.2 : 0.9) * abs(sin(q) * 0.6 + 0.4))
        .add(V(0, dead ? -r * 0.5 : -r * r * 0.8, 0))
    for (let i = 0; i < blades; i++) {
      // each blade is a folded strip, narrowing to a point
      const q0 = (i / blades - 0.5) * span,
        q1 = ((i + 1) / blades - 0.5) * span,
        qm = (q0 + q1) / 2,
        r1 = L * 0.62,
        r2 = L * (0.98 - 0.16 * abs(qm)),
        u = gu + 0.1 + R() * 0.2
      const k = 0.75 + R() * 0.4,
        ca = tint.map((v) => v * k),
        cb = tint.map((v) => v * k * 1.35)
      const i0 = m.vert(hub, nn, u, gv + 0.1, ca, 0.01),
        a1 = m.vert(at(q0, r1, 0), nn, u, gv + 0.3, ca, w),
        b1 = m.vert(at(qm, r1, 0.008), nn, u + 0.05, gv + 0.3, cb, w),
        c1 = m.vert(at(q1, r1, 0), nn, u + 0.1, gv + 0.3, ca, w),
        tip = m.vert(at(qm, r2, -0.006), nn, u + 0.05, gv + 0.45, cb, w)
      m.idx.push(i0, a1, b1, i0, b1, c1, a1, tip, b1, b1, tip, c1)
    }
  }
  const N = detail ? 34 : 20
  for (let i = 0; i < N; i++) {
    const t = i / N
    fan(i * 2.39996, 1.35 - t * 1.95 + (R() - 0.5) * 0.2, 0.135 + R() * 0.03, false)
  }
  for (let i = 0; i < (detail ? 9 : 3); i++) fan(i * 1.1 + R(), -0.95 - R() * 0.35, 0.1, true)
  if (detail)
    for (let i = 0; i < 14; i++) {
      const a = R() * 6.3,
        g = V(c.x + cos(a) * 0.03, c.y - 0.02 - R() * 0.05, c.z + sin(a) * 0.03)
      m.limb(
        [V(g.x, g.y - 0.009, g.z), V(g.x, g.y - 0.004, g.z), V(g.x, g.y + 0.004, g.z), V(g.x, g.y + 0.009, g.z)],
        [0.001, 0.0095, 0.0095, 0.001],
        6,
        [0.14, 0.1, 0.12],
      )
    }
  return m.geometry()
}

/** One of the giants of Ta Prohm, in metres: a pale fluted trunk standing on a wall of height `wall`, its roots running down both sides. */
export function giant(
  seed: number,
  {
    wall = 8,
    height = 46,
    spread = 17,
    roots = 15,
    along = 1,
    half = 3.2,
  }: { wall?: number; half?: number; roots?: number; height?: number; spread?: number; along?: number } = {},
) {
  const m = new Plant(),
    R = seeded(seed * 131 + 3),
    pale = [0.98, 0.94, 0.82]
  const trunk = [],
    rad = [],
    lean = (R() - 0.5) * 5,
    flutes = R() * 6
  for (let i = 0; i <= 18; i++) {
    const t = i / 18
    trunk.push(V(lean * t * t + sin(t * 4 + seed) * 0.5, wall - 0.5 + t * height, cos(t * 3.4 + seed) * 0.6 - 0.6))
    rad.push(1.55 * (1 - t * 0.62) + 1.6 * (1 - t) ** 9)
  }
  m.limb(
    trunk,
    rad,
    22,
    pale,
    (q, t) => 1 + 0.34 * (1 - t) ** 5 * sin(q * 5 + flutes) + 0.1 * (1 - t) * sin(q * 9 + t * 8) + 0.03 * sin(q * 17),
    0.16,
  )
  // roots: they grope along the roof, find an edge, pour down the wall like wax and sprawl on the ground
  for (let i = 0; i < roots; i++) {
    const front = i % 5 < 3 ? 1 : -1,
      lane = ((i / (roots - 1)) * 2 - 1) * along,
      x0 = trunk[0].x + lane * 1.2,
      pts = [],
      rr = [],
      out = (R() * 5 + 3) * (1 + abs(lane) * 0.3),
      fat = 0.36 + R() * 0.42,
      w0 = R() * 6
    const X = (t: number) => x0 + lane * 7.5 * t ** 0.8 + sin(t * 7 + w0) * 0.5
    const P = [
      [0.0, 2.6, 0.6],
      [0.14, 1.0, 1.4],
      [0.28, 0.35, half * 0.82],
      [0.36, 0.0, half + 0.12],
    ]
    for (const [t, up, z] of P) {
      pts.push(V(X(t), wall + up, front * z))
      rr.push(fat * (1.5 - t * 1.2))
    }
    for (let k = 1; k <= 5; k++) {
      const t = 0.36 + k * 0.064
      pts.push(V(X(t) + sin(k * 1.3 + w0) * 0.25, wall * (1 - k / 5) + 0.15, front * (half + 0.2 + k * k * 0.03)))
      rr.push(fat * (1 + 0.15 * sin(k * 2 + w0)))
    }
    for (let k = 1; k <= 6; k++) {
      const t = 0.68 + k * 0.055
      pts.push(V(X(t) + sin(k * 1.1 + w0 * 2) * 0.9, 0.24 * (1 - k / 7), front * (half + 0.6 + out * (k / 6))))
      rr.push(fat * (1.05 - k * 0.15))
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5),
      N = 44,
      cp = [],
      cr = []
    for (let k = 0; k <= N; k++) {
      const t = k / N,
        j = t * (rr.length - 1),
        a = Math.floor(j),
        f = j - a
      cp.push(curve.getPoint(t))
      cr.push(max(0.05, rr[a] * (1 - f) + (rr[a + 1] ?? 0.05) * f) * (1 + 0.16 * sin(k * 1.7 + w0)))
    }
    m.limb(
      cp,
      cr,
      9,
      pale.map((v) => v * (0.82 + R() * 0.25)),
      (q, t) => 1 + 0.12 * sin(q * 3 + t * 20),
      0.3,
    )
    if (i % 2) {
      // a side root parts from it half way down the wall
      const s0 = cp[20],
        s = lane >= 0 ? 1 : -1,
        sp = [s0.clone()]
      for (let k = 1; k <= 6; k++)
        sp.push(V(s0.x + s * k * 0.75 + sin(k + w0) * 0.2, max(0.15, s0.y * (1 - k / 5.5)), s0.z + front * (0.05 + k * k * 0.06)))
      m.limb(
        sp,
        sp.map((_, k) => fat * 0.5 * (1 - k * 0.11)),
        7,
        pale.map((v) => v * 0.85),
        null,
        0.3,
      )
    }
  }
  const top = trunk[18],
    limbs = 7
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * PI * 2 + R() * 0.6,
      from = trunk[11 + (i % 7)],
      end = V(top.x + cos(a) * spread * (0.55 + R() * 0.25), top.y + 1 + R() * 7, top.z + sin(a) * spread * (0.55 + R() * 0.25)),
      mid = V()
        .lerpVectors(from, end, 0.5)
        .add(V(0, 2.4, 0))
    m.limb([from, V().lerpVectors(from, mid, 0.5), mid, end], [0.6, 0.45, 0.32, 0.1], 7, pale, null, 0.2)
    for (let k = 0; k < 46; k++) {
      const d = V(R() - 0.5, R() * 0.7 - 0.2, R() - 0.5).normalize(),
        p = V()
          .copy(end)
          .addScaledVector(d, spread * 0.36 * (0.55 + R() * 0.5))
      p.y = end.y + (p.y - end.y) * 0.55
      const kk = 0.62 + 0.45 * max(0, d.y + 0.35) + R() * 0.12
      m.card(
        p,
        V(d.x, d.y + 0.5, d.z).normalize(),
        spread * (0.17 + R() * 0.08),
        R() < 0.6 ? 'leafA' : 'leafB',
        V(top.x, top.y - 4, top.z),
        [kk, kk, kk * 0.85],
        R,
      )
    }
  }
  return m.geometry()
}

/** A tuft of grass or low fern: three crossed cards, 1 unit high. */
export function tuft() {
  const m = new Plant(),
    [u, v] = CELL.grass
  for (let k = 0; k < 3; k++) {
    const a = (k * PI) / 3,
      dx = cos(a) * 0.6,
      dz = sin(a) * 0.6,
      n = V(0, 1, 0),
      q = [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ].map(([s, t]) =>
        m.vert(V(s * dx, t, s * dz), n, u + 0.006 + ((s + 1) / 2) * 0.488, v + 0.006 + t * 0.488, t ? [1, 1, 1] : [0.5, 0.5, 0.5], t),
      )
    m.idx.push(q[0], q[1], q[2], q[0], q[2], q[3])
  }
  return m.geometry()
}

/** An open lotus, 1 unit across: four rings of cupped petals around the seed pod. Vertex colours carry the pink. */
export function lotus() {
  const geos = [],
    petal = (len: number, wid: number, cup: number) => {
      const g = new THREE.PlaneGeometry(1, 1, 6, 9),
        p = g.attributes.position,
        c = new Float32Array(p.count * 3)
      for (let i = 0; i < p.count; i++) {
        const s = p.getX(i) * 2,
          t = p.getY(i) + 0.5,
          w = wid * sin(min(1, t * 0.94 + 0.08) * PI) ** 0.65 * (1 - t * 0.25)
        p.setXYZ(i, (s * w) / 2, t * len, cup * (t * t * 0.55 - t * 0.5) * len + s * s * w * 0.28)
        const k = t ** 1.6,
          vein = 0.94 + 0.06 * cos(s * 16)
        c.set([1 * vein, (0.93 - 0.5 * k) * vein, (0.88 - 0.22 * k) * vein], i * 3)
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3))
      g.computeVertexNormals()
      return g
    }
  ;[
    [6, 0.5, 0.2, 0.22, 1],
    [8, 0.52, 0.23, 0.62, 1],
    [8, 0.54, 0.25, 1.02, 0.9],
    [9, 0.5, 0.24, 1.34, 0.7],
  ].forEach(([n, len, wid, open, cup], r) => {
    for (let i = 0; i < n; i++)
      geos.push(
        petal(len, wid, cup)
          .rotateX(open)
          .rotateY(((i + r * 0.5) / n) * PI * 2),
      )
  })
  const pod = new THREE.CylinderGeometry(0.1, 0.05, 0.13, 14).translate(0, 0.12, 0),
    pc = new Float32Array(pod.attributes.position.count * 3)
  for (let i = 0; i < pc.length; i += 3) pc.set([0.95, 0.78, 0.22], i)
  pod.setAttribute('color', new THREE.BufferAttribute(pc, 3))
  geos.push(pod)
  return mergeGeometries(
    geos.map((g) => {
      g.deleteAttribute('uv')
      return g
    }),
  )
}
/** A floating lotus leaf with its notch, veins and lifted rim. */
export function lotusPad() {
  const g = new THREE.CircleGeometry(1, 40, 0.16, PI * 2 - 0.32),
    p = g.attributes.position,
    pos = [],
    col = [],
    rings = 5,
    idx = [],
    n = 40
  for (let r = 0; r <= rings; r++)
    for (let i = 0; i <= n; i++) {
      const a = 0.14 + (i / n) * (PI * 2 - 0.28),
        k = r / rings
      pos.push(cos(a) * k, 0.02 + 0.07 * k ** 6 + 0.012 * k * sin(a * 11), sin(a) * k)
      const v = 0.82 + 0.3 * max(0, cos(a * 20)) ** 10 * k - 0.1 * k
      col.push(v * 0.95, v, v * 0.8)
    }
  for (let r = 0; r < rings; r++)
    for (let i = 0; i < n; i++) {
      const a = r * (n + 1) + i,
        b = a + n + 1
      idx.push(a, a + 1, b, a + 1, b + 1, b)
    }
  g.dispose()
  void p
  const o = new THREE.BufferGeometry()
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  o.setIndex(idx)
  o.computeVertexNormals()
  return o
}

/** Scatter instances in square cells, so whatever is behind you is never drawn. spots: [{ x, y, z, s, sy, r, c }] */
export function scatter(geo: THREE.BufferGeometry, mat: THREE.Material, spots: PlantSpot[], { cell = 260, shadow = false } = {}) {
  const group = new THREE.Group(),
    cells = new Map<string, PlantSpot[]>(),
    o = new THREE.Object3D(),
    c = new THREE.Color()
  for (const s of spots) {
    const k = `${Math.floor(s.x / cell)},${Math.floor(s.z / cell)}`
    ;(cells.get(k) ?? cells.set(k, []).get(k))!.push(s)
  }
  for (const list of cells.values()) {
    const im = new THREE.InstancedMesh(geo, mat, list.length)
    list.forEach((s, i) => {
      o.position.set(s.x, s.y || 0, s.z)
      o.rotation.set(0, s.r || 0, 0)
      o.scale.set(s.s, s.sy || s.s, s.s)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
      if (s.c !== undefined) im.setColorAt(i, c.set(s.c).multiplyScalar(s.k || 1))
    })
    im.computeBoundingSphere()
    im.castShadow = shadow
    im.receiveShadow = shadow
    group.add(im)
  }
  return group
}
