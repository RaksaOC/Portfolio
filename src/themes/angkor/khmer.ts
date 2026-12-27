// Khmer temples, built stone by stone in code: redented lotus-bud towers with their tiers of antefixes, vaulted galleries
// on pillars, baluster windows, lobed pediments, steep stairs and the smiling face towers of Jayavarman VII.
// The face is a relief baked from the Cleveland Museum of Art's scan of a Khmer head of about 1200 (MODEL-CREDITS.md).
// 1 unit = 1 m. Everything is flat-shaded masonry in one material: see sandstone().
import * as THREE from 'three'
import { SIMPLE_NOISE } from '../shared/scene/stage'
import stoneUrl from './textures/stone.webp'
import stoneNUrl from './textures/stone-normal.webp'
import faceHUrl from './textures/face-height.png'
import faceNUrl from './textures/face-normal.webp'
import faceSUrl from './textures/face-shade.webp'
import type { CopyPlace } from '../../models/scene'

const { PI, sin, cos, min, max, abs, hypot } = Math

// ------------------------------------------------------------------ a small mesh builder: flat faces, with a local frame
// `tone` darkens what sits in the shade of a recess; `rib` (metres along a roof, 0 = none) draws the rows of stone tiles
export class Masonry {
  declare p: number[]
  declare n: number[]
  declare s: number[]
  declare m: THREE.Matrix4
  declare stack: THREE.Matrix4[]
  declare tone: number
  declare rib: number

  constructor() {
    this.p = []
    this.n = []
    this.s = []
    this.m = new THREE.Matrix4()
    this.stack = []
    this.tone = 1
    this.rib = 0
  }
  at(x: number, y: number, z: number, ry: number, fn: (m: this) => void, sx = 1, sy = sx, sz = sx) {
    this.stack.push(this.m.clone())
    this.m.multiply(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromAxisAngle(Y, ry || 0),
        new THREE.Vector3(sx, sy, sz),
      ),
    )
    fn(this)
    this.m.copy(this.stack.pop()!)
    return this
  }
  tri(a: number[], b: number[], c: number[], ra = 0, rb = 0, rc = 0) {
    const e = this.m.elements,
      X = (v: number[]) => e[0] * v[0] + e[4] * v[1] + e[8] * v[2] + e[12],
      Yy = (v: number[]) => e[1] * v[0] + e[5] * v[1] + e[9] * v[2] + e[13],
      Z = (v: number[]) => e[2] * v[0] + e[6] * v[1] + e[10] * v[2] + e[14]
    const ax = X(a),
      ay = Yy(a),
      az = Z(a),
      bx = X(b),
      by = Yy(b),
      bz = Z(b),
      cx = X(c),
      cy = Yy(c),
      cz = Z(c)
    const ux = bx - ax,
      uy = by - ay,
      uz = bz - az,
      vx = cx - ax,
      vy = cy - ay,
      vz = cz - az
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz)
    if (l < 1e-6) return
    nx /= l
    ny /= l
    nz /= l
    this.p.push(ax, ay, az, bx, by, bz, cx, cy, cz)
    this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz)
    this.s.push(this.tone, ra, this.tone, rb, this.tone, rc)
  }
  quad(a: number[], b: number[], c: number[], d: number[], r0 = 0, r1 = 0) {
    this.tri(a, b, c, r0, r1, r1)
    this.tri(a, c, d, r0, r1, r0)
  }
  box(w: number, h: number, d: number, x = 0, y = 0, z = 0, bottom = false) {
    // y = its underside
    const a = x - w / 2,
      b = x + w / 2,
      e = z - d / 2,
      f = z + d / 2,
      t = y + h
    this.quad([a, y, f], [b, y, f], [b, t, f], [a, t, f])
    this.quad([b, y, e], [a, y, e], [a, t, e], [b, t, e])
    this.quad([b, y, f], [b, y, e], [b, t, e], [b, t, f])
    this.quad([a, y, e], [a, y, f], [a, t, f], [a, t, e])
    this.quad([a, t, f], [b, t, f], [b, t, e], [a, t, e])
    if (bottom) this.quad([a, y, e], [b, y, e], [b, y, f], [a, y, f])
    return this
  }
  // a ground plan ([x, z], seen from above, going round so faces look out) pulled through a profile of [scale, y, tone?]
  loft(plan: number[][], prof: number[][], cap = true) {
    const was = this.tone
    for (let i = 0; i < prof.length - 1; i++) {
      const [s0, y0] = prof[i],
        [s1, y1, t] = prof[i + 1]
      this.tone = t ?? was
      for (let k = 0; k < plan.length; k++) {
        const [x0, z0] = plan[k],
          [x1, z1] = plan[(k + 1) % plan.length]
        this.quad([x0 * s0, y0, z0 * s0], [x1 * s0, y0, z1 * s0], [x1 * s1, y1, z1 * s1], [x0 * s1, y1, z0 * s1])
      }
    }
    this.tone = was
    if (cap) {
      const [s, y] = prof[prof.length - 1]
      for (let k = 0; k < plan.length; k++) {
        const [x0, z0] = plan[k],
          [x1, z1] = plan[(k + 1) % plan.length]
        this.tri([0, y, 0], [x0 * s, y, z0 * s], [x1 * s, y, z1 * s])
      }
    }
    return this
  }
  // a profile of [z, y, tone?, rib?] pulled along x from -len/2 to len/2
  run(prof: number[][], len: number, ends = false) {
    const a = -len / 2,
      b = len / 2,
      was = this.tone
    for (let i = 0; i < prof.length - 1; i++) {
      const [z0, y0] = prof[i],
        [z1, y1, t, rib] = prof[i + 1]
      this.tone = t ?? was
      this.quad([a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1], rib ? 0.001 : 0, rib ? len : 0)
    }
    this.tone = was
    if (ends)
      for (const s of [1, -1])
        for (let i = 1; i < prof.length - 1; i++) {
          const q = [prof[0], prof[i], prof[i + 1]].map(([z, y]) => [s * b, y, z])
          s > 0 ? this.tri(q[0], q[2], q[1]) : this.tri(...(q as [number[], number[], number[]]))
        }
    return this
  }
  // a flat outline ([x, y], counter-clockwise from the front) given thickness
  slab(outline: number[][], d: number, z = 0) {
    const n = outline.length,
      cx = outline.reduce((t, q) => t + q[0], 0) / n,
      cy = outline.reduce((t, q) => t + q[1], 0) / n
    for (let i = 0; i < n; i++) {
      const [x0, y0] = outline[i],
        [x1, y1] = outline[(i + 1) % n]
      this.tri([cx, cy, z + d / 2], [x0, y0, z + d / 2], [x1, y1, z + d / 2])
      this.tri([cx, cy, z - d / 2], [x1, y1, z - d / 2], [x0, y0, z - d / 2])
      this.quad([x0, y0, z - d / 2], [x1, y1, z - d / 2], [x1, y1, z + d / 2], [x0, y0, z + d / 2])
    }
    return this
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('cut', new THREE.Float32BufferAttribute(this.s, 2))
    return g
  }
}
const Y = new THREE.Vector3(0, 1, 0)

// ------------------------------------------------------------------ the stone: scanned blocks from three sides, black lichen, moss
let maps: { d: THREE.Texture; n: THREE.Texture } | null = null
const textures = () => {
  if (maps) return maps
  const t = new THREE.TextureLoader(),
    get = (u: string, srgb?: boolean) => {
      const m = t.load(u)
      m.wrapS = m.wrapT = THREE.RepeatWrapping
      m.anisotropy = 8
      if (srgb) m.colorSpace = THREE.SRGBColorSpace
      return m
    }
  return (maps = { d: get(stoneUrl, true), n: get(stoneNUrl) })
}
interface SandstoneOptions extends THREE.MeshStandardMaterialParameters {
  color?: THREE.ColorRepresentation
  tile?: number
  moss?: number
  lichen?: number
  carve?: number
  bump?: number
  dark?: number
  cut?: boolean
}
export function sandstone({
  color = 0xffffff,
  tile = 5.2,
  moss = 0.35,
  lichen = 0.6,
  carve = 0,
  bump = 1,
  dark = 0,
  cut = true,
  ...rest
}: SandstoneOptions = {}) {
  const { d, n } = textures()
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.96, metalness: 0, envMapIntensity: 0.5, ...rest })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tD: { value: d }, tN: { value: n } })
    s.vertexShader = `varying vec3 vWp, vWn; varying vec2 vCut; ${cut ? 'attribute vec2 cut;' : ''}\n${s.vertexShader}`.replace(
      '#include <fog_vertex>',
      `#include <fog_vertex>
      { vec4 p = vec4(transformed, 1.); vec3 q = objectNormal;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; q = mat3(instanceMatrix) * q;
      #endif
      vWp = (modelMatrix * p).xyz; vWn = mat3(modelMatrix) * q; vCut = ${cut ? 'cut' : 'vec2(1., 0.)'}; }`,
    )
    s.fragmentShader = `varying vec3 vWp, vWn; varying vec2 vCut; uniform sampler2D tD, tN; ${SIMPLE_NOISE}\n${s.fragmentShader}`
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 gN = normalize(vWn); vec3 tw = pow(abs(gN), vec3(5.)); tw /= tw.x + tw.y + tw.z; vec3 tq = vWp / ${tile.toFixed(2)};
        vec3 c0 = texture2D(tD, tq.zy).rgb * tw.x + texture2D(tD, tq.xz).rgb * tw.y + texture2D(tD, tq.xy).rgb * tw.z;
        float lum = dot(c0, vec3(.3, .55, .15)); c0 = mix(c0, vec3(lum) * vec3(1.02, 1., .90), .62) * 1.5;
        vec3 q1 = vWp * .09; float big = fb(q1), mid = fb(vWp * .55 + 7.); float run = fb(vec3(vWp.x * .5, vWp.y * .07, vWp.z * .5) + 3.);
        c0 *= .70 + .62 * big; c0 = mix(c0, c0 * vec3(1.10, .97, .80), smoothstep(.45, .7, mid) * .6);
        float li = smoothstep(.36, .62, run * .66 + mid * .28 + max(gN.y, 0.) * .12) * ${lichen.toFixed(2)}; c0 = mix(c0, vec3(lum) * vec3(.26, .27, .25), li);
        float mo = smoothstep(.50, .70, fb(vWp * .23 + 11.) + max(gN.y, 0.) * .16) * ${moss.toFixed(2)}; c0 = mix(c0, vec3(.17, .21, .085) * (.55 + lum), mo);
        ${carve ? `{ vec2 cu = abs(gN.x) > .7 ? vWp.zy : vWp.xy; float flat0 = smoothstep(.8, .95, max(abs(gN.x), abs(gN.z))); vec2 g0 = cu * ${(1 / carve).toFixed(3)}; vec2 f0 = fract(g0) - .5; float a0 = atan(f0.y, f0.x), r0 = length(f0); float leaf = sin(a0 * 8. + r0 * 16.) * .5 + sin(r0 * 34.) * .5; float fr = smoothstep(.5, .42, max(abs(f0.x), abs(f0.y))); c0 *= 1. - flat0 * .40 * smoothstep(95., 25., length(vViewPosition)) * (1. - smoothstep(-.35, .35, leaf) * fr); }` : ''}
        c0 *= mix(.42, 1., vCut.x); if (vCut.y > 0.) { float rb = abs(fract(vCut.y / .46) - .5) * 2.; c0 *= mix(1.08, .42, smoothstep(.62, .98, rb)); }
        diffuseColor.rgb *= c0 * ${(1 - dark).toFixed(2)};`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        { vec3 a = texture2D(tN, tq.zy).xyz * 2. - 1., b = texture2D(tN, tq.xz).xyz * 2. - 1., c = texture2D(tN, tq.xy).xyz * 2. - 1.;
          vec3 wn = vec3(0., a.y, a.x) * tw.x + vec3(b.x, 0., -b.y) * tw.y + vec3(c.x, c.y, 0.) * tw.z; wn.z *= 1.;
          normal = normalize(normal + mat3(viewMatrix) * wn * ${(0.85 * bump).toFixed(2)}); }`,
      )
  }
  m.customProgramCacheKey = () => `sandstone${tile}${moss}${lichen}${carve}${bump}${dark}${cut}`
  return m
}

// ------------------------------------------------------------------ plans and mouldings
/** A square of half-size 1 whose corners step back r times, with an optional bay pushed out on each side. */
export const redented = (r = 4, w = 0.5, bay = 0, bw = 0.3) => {
  const q = [] // one side, facing +z, left to right
  if (bay) q.push([-bw, 1], [-bw, 1 + bay], [bw, 1 + bay], [bw, 1])
  const st = (1 - w) / r
  const corner = [[w, 1]]
  for (let i = 0; i < r; i++) corner.push([w + i * st, 1 - (i + 1) * st], [w + (i + 1) * st, 1 - (i + 1) * st]) // steps toward the +x side
  const side = [...q, ...corner]
  const out: number[][] = []
  for (let k = 0; k < 4; k++) {
    const c = cos((k * PI) / 2),
      s = sin((k * PI) / 2)
    side.forEach(([x, z]) => out.push([x * c + z * s, z * c - x * s]))
  }
  return out
}
const round = (n: number) => Array.from({ length: n }, (_, i) => [sin((i / n) * PI * 2), cos((i / n) * PI * 2)])
const SQUARE = [
  [-1, 1],
  [1, 1],
  [1, -1],
  [-1, -1],
]
/** Plinth moulding of height h around a half-size r: the lotus-and-torus section every Khmer base has. */
const base = (r: number, h: number, y = 0, out = 0.5) =>
  [
    [1.12, 0],
    [1.12, 0.16],
    [1.06, 0.2],
    [1.09, 0.27],
    [1.04, 0.34],
    [1.0, 0.4, 0.75],
    [1.0, 0.46, 0.7],
    [1.035, 0.52],
    [1.0, 0.58, 0.75],
    [1.0, 0.66, 0.7],
    [1.04, 0.72],
    [1.09, 0.79],
    [1.06, 0.84],
    [1.12, 0.88],
    [1.12, 1],
  ].map(([s, t, k]) => [r + ((s - 1) / 0.12) * out, y + t * h, k])

/** A leaf-shaped antefix, the small flame that stands on every corner of a tier. */
const leaf = (m: Masonry, w: number, h: number, d = w * 0.35) => {
  const a = [-w * 0.42, 0, 0],
    b = [w * 0.42, 0, 0],
    e = [w * 0.5, h * 0.42, 0],
    f = [-w * 0.5, h * 0.42, 0],
    t = [0, h, 0]
  for (const z of [d * 0.7, -d * 0.7]) {
    const c = [0, h * 0.3, z],
      o = [a, b, e, t, f]
    for (let i = z > 0 ? 0 : 1; i < 5; i++) {
      const p = o[i],
        q = o[(i + 1) % 5]
      z > 0 ? m.tri(c, p, q) : m.tri(c, q, p)
    }
  }
}

/** The lobed, flame-edged front over every door, with the naga heads rearing at its ends. */
export function pediment(m: Masonry, w: number, h: number, d = 0.8, tone = 1) {
  const arch = (k: number, up: number) => {
    const o = []
    for (let i = 0; i <= 16; i++) {
      const t = (i / 16) * 2 - 1,
        y = h * (1 - abs(t) ** 2.3) * up,
        lob = 0.05 * h * abs(sin(t * PI * 2.5))
      o.unshift([((t * w) / 2) * k, y * 0.94 + lob + (abs(t) < 0.07 ? h * 0.12 : 0)])
    }
    return o
  }
  m.tone = 0.92 * tone
  m.slab(arch(1, 1), d)
  m.tone = 0.62 * tone
  m.at(0, h * 0.06, d * 0.06, 0, () => m.slab(arch(0.8, 0.78), d))
  m.tone = 0.95 * tone
  m.at(0, h * 0.08, d * 0.16, 0, () => m.slab(arch(0.6, 0.56), d))
  for (let i = -6; i <= 6; i++) {
    const t = i / 7
    m.at(((t * w) / 2) * 0.98, h * (1 - abs(t) ** 2.3) * 0.95 + 0.05, 0, 0, () => leaf(m, w * 0.085, h * 0.2 * (i ? 1 : 1.6), d * 0.5))
  }
  for (const s of [1, -1])
    m.at(s * w * 0.52, 0, 0, 0, () => {
      for (let i = -1; i <= 1; i++)
        m.at(s * w * 0.02 + i * w * 0.035, h * 0.03, 0, 0, () => leaf(m, w * 0.07, h * (i ? 0.3 : 0.38), d * 1.1))
    })
  m.tone = tone
}
/** A doorway: colonettes, lintel, pediment; open (dark inside) or a carved false door. */
export function doorway(m: Masonry, w: number, h: number, { open = true, ped = true, d = 1.1 } = {}) {
  m.tone = open ? 0.02 : 0.6
  m.box(w, h, 0.2, 0, 0, -d * 0.3)
  m.tone = 1
  if (!open) {
    m.tone = 0.8
    m.box(w * 0.1, h, 0.36, 0, 0, -d * 0.24)
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) m.box(w * 0.26, h * 0.17, 0.3, s * w * 0.25, h * (0.05 + i * 0.24), -d * 0.24)
    m.tone = 1
  }
  for (const s of [1, -1]) {
    m.box(w * 0.2, h, d, s * w * 0.6, 0, 0)
    m.at(s * w * 0.78, 0, d * 0.45, 0, () =>
      m.loft(round(8), [
        [0.17 * w * 0.6, 0],
        [0.17 * w * 0.6, h * 0.1],
        ...Array.from({ length: 10 }, (_, i) => [w * (i % 2 ? 0.1 : 0.075), h * (0.12 + i * 0.08)]),
        [0.17 * w * 0.6, h * 0.92],
        [0.17 * w * 0.6, h],
      ]),
    )
    m.box(w * 0.3, h * 1.06, d * 0.9, s * w * 1.06, 0, -0.1)
  }
  m.box(w * 1.95, h * 0.2, d * 1.15, 0, h, 0.05)
  m.box(w * 2.5, h * 0.07, d * 1.4, 0, h * 1.2, 0)
  if (ped) m.at(0, h * 1.27, d * 0.1, 0, () => pediment(m, w * 2.5, h * 0.72, d * 0.9))
}

/** A lotus-bud tower (prang): cella with four porches, tiers that shrink upward, lotus crown. r = half width at the base. */
export function prang(m: Masonry, r: number, h: number, { tiers = 8, doors = true, detail = 1, body = 0.3 } = {}) {
  const plan = redented(4, 0.46, 0.09, 0.24)
  const hb = h * body,
    ht = h * (0.9 - body),
    P = []
  m.loft(
    plan,
    [
      ...base(r, hb * 0.2, 0, r * 0.1),
      [r * 0.97, hb * 0.2],
      [r * 0.96, hb * 0.82, 0.9],
      [r * 1.0, hb * 0.84],
      [r * 1.03, hb * 0.88],
      [r * 1.01, hb * 0.91],
      [r * 1.08, hb * 0.95],
      [r * 1.08, hb],
    ],
    false,
  )
  if (doors)
    for (let k = 0; k < 4; k++)
      m.at(0, 0, 0, (k * PI) / 2, () =>
        m.at(0, hb * 0.2, r * 1.16, 0, () => {
          const w = r * 0.3,
            dh = hb * 0.5
          doorway(m, w, dh, { d: r * 0.2 })
          m.box(w * 3.1, dh * 1.28, r * 0.5, 0, 0, -r * 0.34)
          m.at(0, dh * 1.5, -r * 0.2, 0, () => pediment(m, w * 3.3, dh * 1.15, r * 0.14))
        }),
      )
  let y = hb,
    sum = 0
  const hs = Array.from({ length: tiers }, (_, i) => 0.875 ** i)
  hs.forEach((v) => {
    sum += v
  })
  for (let i = 0; i < tiers; i++) {
    const t = (y - hb) / ht,
      th = (hs[i] / sum) * ht
    const R = (k: number) => r * (0.985 - 0.02 * k - 0.74 * max(0, k) ** 2.25) // the bud: nearly straight, then closing fast
    const r0 = R(t),
      r1 = R(t + th / ht)
    m.loft(
      plan,
      [
        [r0 * 0.99, y],
        [r0 * 0.99, y + th * 0.08],
        [r0 * 0.9, y + th * 0.13, 0.7],
        [r0 * 0.875, y + th * 0.18, 0.6],
        [r0 * 0.865, y + th * 0.6, 0.72],
        [r0 * 0.9, y + th * 0.64],
        [r0 * 0.93, y + th * 0.7],
        [r0 * 0.915, y + th * 0.74, 0.8],
        [r0 * 0.985, y + th * 0.8],
        [r0 * 0.985, y + th * 0.9],
        [r0 * 1.02, y + th * 0.93],
        [r0 * 1.02, y + th],
        [r1 * 0.95, y + th],
      ],
      i === tiers - 1,
    )
    // the antefixes stand on the ledge, the tall ones in the middle of each side
    if (detail)
      for (let k = 0; k < 4; k++)
        m.at(0, y + th * 0.06, 0, (k * PI) / 2, () => {
          const z = r0 * 1.0
          m.at(0, 0, z * 1.08, 0, () => {
            pediment(m, r0 * 0.5, th * 1.02, r0 * 0.07)
          })
          m.at(0, 0, z * 1.1, 0, () => {
            m.tone = 0.45
            m.box(r0 * 0.16, th * 0.55, r0 * 0.1, 0, 0, 0)
            m.tone = 1
          })
          const st = 0.54 / 4
          for (const s of [1, -1]) {
            m.at(s * r0 * 0.37, 0, z, 0, () => leaf(m, r0 * 0.15, th * 0.82))
            for (let q = 0; q < 4; q++) {
              const c = 0.46 + q * st + st * 0.1
              m.at(s * r0 * c * 0.985, 0, z * (1 - q * st) * 0.985, ((s * PI) / 4) * (q / 4 + 0.2), () =>
                leaf(m, r0 * 0.13, th * (0.92 - q * 0.02)),
              )
            }
          }
        })
    y += th
  }
  const rt = r * 0.235,
    hc = h - y // the crown: rings of lotus petals and a bud
  const ring = (R: number, y0: number, H: number, n: number) => {
    for (let i = 0; i < n; i++) m.at(0, y0, 0, (i / n) * PI * 2, () => m.at(0, 0, R, 0, () => leaf(m, (R * 5.4) / n, H, R * 0.25)))
  }
  m.loft(round(16), [
    [rt * 1.06, y],
    [rt * 1.2, y + hc * 0.1],
    [rt * 1.12, y + hc * 0.2],
    [rt * 0.8, y + hc * 0.26, 0.7],
    [rt * 1.0, y + hc * 0.36],
    [rt * 0.86, y + hc * 0.46],
    [rt * 0.58, y + hc * 0.5, 0.7],
    [rt * 0.7, y + hc * 0.6],
    [rt * 0.5, y + hc * 0.72],
    [rt * 0.3, y + hc * 0.76],
    [rt * 0.4, y + hc * 0.82],
    [rt * 0.16, y + hc * 0.95],
    [0.02, y + hc * 1.04],
  ])
  if (detail) {
    ring(rt * 1.1, y + hc * 0.02, hc * 0.24, 14)
    ring(rt * 0.9, y + hc * 0.28, hc * 0.2, 12)
    ring(rt * 0.62, y + hc * 0.52, hc * 0.16, 10)
  }
  return m
}

// ------------------------------------------------------------------ galleries
const vault = (hw: number, y: number, h: number, tone = 1) => {
  const o = []
  for (let i = 0; i <= 12; i++) {
    const t = (i / 12) * 2 - 1
    o.push([-t * hw, y + h * (1 - abs(t) ** 2.4) ** 0.8 + (abs(t) < 0.01 ? h * 0.05 : 0), tone, 1])
  }
  return o
}
/** A vaulted gallery along x: plinth, outer row of pillars with a half vault, wall, main vault with its crest. */
/** ruin(t): whether the stone at t (0 to 1 along it) is gone. */
export interface GalleryOptions {
  plinth?: number
  h?: number
  deep?: number
  aisle?: number
  both?: boolean
  windows?: boolean
  crest?: boolean
  ends?: boolean
  ruin?: ((t: number) => boolean) | null
}
export function gallery(
  m: Masonry,
  len: number,
  {
    plinth = 2.4,
    h = 3.5,
    deep = 5.4,
    aisle = 2.3,
    both = false,
    windows = false,
    crest = true,
    ends = true,
    ruin = null,
  }: GalleryOptions = {},
) {
  const hw = deep / 2,
    out = hw + aisle,
    y = plinth,
    bay = 2.5,
    n = max(1, Math.round(len / bay)),
    b = len / n
  const plate = base(0, plinth, 0, 0.55).map(([z, yy, t]) => [z, yy, t])
  const zf = out + 0.6
  m.run(
    [
      ...plate.map(([z, yy, t]) => [zf + z, yy, t]),
      ...plate
        .slice()
        .reverse()
        .map(([z, yy, t]) => [-(both ? zf : hw + 0.5) - z, yy, t]),
    ],
    len,
    ends,
  )
  const keep = (i: number) => !ruin || ruin(i / n)
  const sides = both ? [1, -1] : [1]
  for (const s of sides)
    m.at(0, 0, 0, s > 0 ? 0 : PI, () => {
      if (windows) {
        // a wall of baluster windows
        for (let i = 0; i < n; i++)
          if (keep(i))
            m.at(-len / 2 + (i + 0.5) * b, y, out - 0.3, 0, () => {
              m.box(b, h * 0.24, 0.7)
              m.box(b, h * 0.2, 0.7, 0, h * 0.8)
              m.box(b * 0.26, h, 0.8, -b / 2 + b * 0.13)
              m.box(b * 0.26, h, 0.8, b / 2 - b * 0.13)
              m.tone = 0.08
              m.box(b * 0.5, h * 0.6, 0.1, 0, h * 0.22, -0.3)
              m.tone = 0.9
              for (let k = 0; k < 5; k++)
                m.at((k - 2) * b * 0.096, h * 0.24, 0.08, 0, () =>
                  m.loft(
                    round(6),
                    [
                      [0.1, 0],
                      [0.075, h * 0.05],
                      [0.11, h * 0.11],
                      [0.075, h * 0.17],
                      [0.11, h * 0.28],
                      [0.075, h * 0.39],
                      [0.11, h * 0.45],
                      [0.075, h * 0.51],
                      [0.1, h * 0.57],
                    ],
                    false,
                  ),
                )
              m.tone = 1
            })
      } else
        for (let i = 0; i <= n; i++)
          if (keep(min(i, n - 1)))
            m.at(-len / 2 + i * b, y, out - 0.3, 0, () => {
              m.box(0.78, 0.34, 0.78)
              m.box(0.66, 0.16, 0.66, 0, 0.34)
              m.box(0.52, h - 0.98, 0.52, 0, 0.5)
              m.box(0.66, 0.16, 0.66, 0, h - 0.48)
              m.box(0.82, 0.32, 0.82, 0, h - 0.32)
            })
      const seg = ruin ? n : 1,
        sl = len / seg
      for (let i = 0; i < seg; i++)
        if (keep(i))
          m.at(-len / 2 + (i + 0.5) * sl, 0, 0, 0, () => {
            m.run(
              [
                [out - 0.75, y + h, 0.5],
                [out + 0.1, y + h],
                [out + 0.16, y + h + 0.26],
                [out + 0.04, y + h + 0.32, 0.8],
                [out + 0.3, y + h + 0.56],
                [out + 0.34, y + h + 0.74],
                [out + 0.1, y + h + 1.0, 1, 1],
                [out - 0.5, y + h + 1.42, 1, 1],
                [out - 1.2, y + h + 1.7, 1, 1],
                [hw + 0.1, y + h + 1.84, 1, 1],
              ],
              sl,
              !!ruin,
            ) // the half vault
            m.tone = 0.34
            m.run(
              [
                [hw, y],
                [hw, y + h + 1.84],
              ],
              sl,
            )
            m.tone = 1 // the wall behind the pillars, in shade
            m.run(
              [
                [hw, y + h + 1.7, 0.7],
                [hw, y + h + 2.7, 0.78],
                [hw + 0.2, y + h + 2.86],
                [hw + 0.12, y + h + 2.94, 0.8],
                [hw + 0.42, y + h + 3.2],
                [hw + 0.42, y + h + 3.36],
              ],
              sl,
            )
          })
      if (crest)
        for (let x = -len / 2 + 0.5; x < len / 2; x += 0.95)
          if (keep((x + len / 2) / len)) m.at(x, y + h + 0.74, out + 0.22, 0, () => leaf(m, 0.5, 0.6, 0.16))
    })
  if (!both) {
    m.tone = 0.8
    m.run(
      [
        [-hw - 0.1, y + h + 3.36],
        [-hw - 0.1, 0],
      ],
      len,
    )
    m.tone = 1
  }
  const seg = ruin ? n : 1,
    sl = len / seg
  for (let i = 0; i < seg; i++)
    if (keep(i)) m.at(-len / 2 + (i + 0.5) * sl, 0, 0, 0, () => m.run(vault(hw + 0.36, y + h + 3.36, 2.9), sl, true))
  if (crest)
    for (let x = -len / 2 + 0.4; x < len / 2; x += 0.8)
      if (keep((x + len / 2) / len)) m.at(x, y + h + 6.3, 0, PI / 2, () => leaf(m, 0.42, 0.95, 0.3))
}

/** A cross-shaped pavilion where galleries meet or are entered, with stepped pediments on each arm. */
export function pavilion(m: Masonry, r: number, { plinth = 2.4, h = 4.4, arms = [1, 1, 1, 1], tower = 0 } = {}) {
  m.loft(SQUARE, [...base(r * 1.25, plinth, 0, 0.5), [r * 0.72, plinth], [r * 0.72, plinth + h * 1.7]], true)
  arms.forEach((on, k) => {
    if (on)
      m.at(0, 0, 0, (k * PI) / 2, () => {
        for (let i = 0; i < 2; i++) {
          // two telescoping bays, the outer one lower
          const w = r * (1.06 - i * 0.2),
            z1 = r * (0.95 + i * 0.36),
            hh = h * (1.25 - i * 0.25)
          m.box(w * 1.1, hh + plinth, z1, 0, 0, z1 / 2)
          m.at(0, plinth + hh, z1 / 2, PI / 2, () => {
            m.run(
              [
                [w * 0.62, -0.4],
                [w * 0.64, 0],
                [w * 0.7, 0.3],
              ],
              z1,
            )
            m.run(
              [
                [-w * 0.7, 0.3],
                [-w * 0.64, 0],
                [-w * 0.62, -0.4],
              ],
              z1,
            )
            m.run(vault(w * 0.62, 0.2, w * 0.62), z1, true)
          })
          m.at(0, plinth + hh * (i ? 1 : 1.02), z1 + 0.1, 0, () => pediment(m, w * 1.45, w * 0.98, 0.7))
        }
        m.at(0, plinth, r * 1.31 + 0.45, 0, () => doorway(m, r * 0.3, h * 0.66, { ped: false, d: 0.9 }))
      })
  })
  if (tower) m.at(0, plinth + h * 1.62, 0, 0, () => prang(m, r * 0.74, tower, { tiers: 5, doors: false, body: 0.16 }))
}

/** Steep steps going down toward +z. */
export function stairs(m: Masonry, w: number, h: number, run: number, rails = true) {
  const n = Math.round(h / 0.42)
  for (let i = 0; i < n; i++) {
    const y = h * (1 - (i + 1) / n),
      z = (run * i) / n
    m.quad(
      [-w / 2, y, z + run / n],
      [w / 2, y, z + run / n],
      [w / 2, y + h / n, z + (run / n) * 0.9],
      [-w / 2, y + h / n, z + (run / n) * 0.9],
    )
    m.quad(
      [-w / 2, y + h / n, z + (run / n) * 0.9],
      [w / 2, y + h / n, z + (run / n) * 0.9],
      [w / 2, y + h / n, z - 0.02],
      [-w / 2, y + h / n, z - 0.02],
    )
  }
  if (rails)
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) m.box(w * 0.16, h * (1 - i / 4), run / 4, s * w * 0.58, 0, (run * (i + 0.5)) / 4)
}

/** Angkor Wat, front toward +z, centred on its highest tower. The proportions follow the plan; the far side is left out. */
export async function angkorWat(breathe: () => Promise<unknown>) {
  const m = new Masonry()
  const X1 = 92,
    Z1 = 72,
    B1 = -96 // the outer gallery with its bas-reliefs
  const terr = (x: number, zf: number, zb: number, y0: number, h: number) =>
    m.at(0, y0, 0, 0, () => {
      const w = x * 2,
        d = zf - zb
      m.at(0, 0, zf, 0, () => m.run(base(0, h, 0, 1.1), w + 2))
      for (const s of [1, -1]) m.at(s * x, 0, (zf + zb) / 2, (s * PI) / 2, () => m.run(base(0, h, 0, 1.1), d + 2))
      m.quad([-x - 1.1, h, zf + 1.1], [x + 1.1, h, zf + 1.1], [x + 1.1, h, zb], [-x - 1.1, h, zb])
    })
  terr(X1 + 7, Z1 + 7, B1, 0, 3.2)
  for (const s of [1, -1]) {
    m.at(s * (X1 / 2 + 11), 3.2, Z1, 0, () => gallery(m, X1 - 34, { plinth: 2.2 }))
    m.at(s * X1, 3.2, (Z1 + B1) / 2 - 8, (s * PI) / 2, () => gallery(m, Z1 - B1 - 16, { plinth: 2.2 }))
    m.at(s * X1, 3.2, Z1, 0, () => pavilion(m, 8.4, { plinth: 2.2, h: 4.7 }))
    m.at(s * 25, 3.2, Z1 + 1, 0, () => pavilion(m, 7.2, { plinth: 2.2, h: 4.8 }))
  }
  m.at(0, 3.2, Z1 + 2.5, 0, () => pavilion(m, 10, { plinth: 2.2, h: 6 }))
  for (const x of [0, 25, -25]) m.at(x, 0, Z1 + 2 + (x ? 11 : 16), 0, () => stairs(m, 7, 5.4, 6.4))
  m.box(120, 2.6, 16, 0, 0, Z1 + 12)
  m.box(34, 2.6, 34, 0, 0, Z1 + 22) // the terrace in front
  for (const s of [1, -1]) for (let x = 12; x < 60; x += 2.4) m.box(0.5, 1.1, 0.5, s * x, 2.6, Z1 + 19.6)
  await breathe()
  // the covered way up to the second level
  for (const x of [-13, 0, 13]) m.at(x, 4.4, 50, PI / 2, () => gallery(m, 36, { plinth: 1.6, both: true, aisle: 1.6, deep: 4, crest: !x }))
  await breathe()
  // second gallery, on its own tall base, with corner towers
  const X2 = 52,
    Z2 = 30,
    B2 = -84
  terr(X2 + 4, Z2 + 4, B2, 3.2, 7)
  for (const s of [1, -1]) {
    m.at(s * (X2 / 2 + 4), 10.2, Z2, 0, () => gallery(m, X2 - 20, { plinth: 1.2, windows: true, aisle: 1 }))
    m.at(s * X2, 10.2, (Z2 + B2) / 2, (s * PI) / 2, () => gallery(m, Z2 - B2 - 12, { plinth: 1.2, windows: true, aisle: 1 }))
    m.at(s * X2, 9.6, Z2, 0, () => {
      pavilion(m, 7.6, { plinth: 1.8, h: 4.6, tower: 21 })
    })
    m.at(s * X2, 9.6, B2 + 6, 0, () => {
      pavilion(m, 7.6, { plinth: 1.8, h: 4.6, tower: 21 })
    })
  }
  m.at(0, 10, Z2, 0, () => pavilion(m, 7.4, { plinth: 1.4, h: 5 }))
  m.at(0, 3.2, Z2 + 10, 0, () => stairs(m, 6, 7, 5))
  await breathe()
  // the Bakan: the steep mountain with the five towers
  const R3 = 29,
    Z3 = -30
  m.at(0, 10.2, Z3, 0, () => {
    const bk = [
      [0, 0],
      [1, 1],
      [2, 2],
    ].flatMap(([i]) => base(R3 + 5.4 - i * 2.5, 4, i * 4, 0.9))
    m.loft(
      redented(2, 0.82, 0.05, 0.2),
      bk.map(([r, y, t]) => [r, y, t]),
    )
    for (let k = 0; k < 4; k++)
      m.at(0, 0, 0, (k * PI) / 2, () => {
        for (const x of [0, 21, -21]) m.at(x, 0, R3 + 3.2, 0, () => stairs(m, x ? 4.2 : 5.4, 12, 6.8))
      })
    for (let k = 0; k < 4; k++)
      m.at(0, 12, 0, (k * PI) / 2, () => {
        for (const s of [1, -1]) m.at(s * 14.2, 0, R3 - 3, 0, () => gallery(m, 15, { plinth: 1, windows: true, aisle: 1.2, h: 3.6 }))
        m.at(0, 0, R3 - 3, 0, () => pavilion(m, 5.8, { plinth: 1, h: 5 }))
        m.at(0, 0, R3 / 2 - 1, PI / 2, () => gallery(m, R3 - 14, { plinth: 1, both: true, deep: 4, aisle: 1.5 }))
      })
  })
  await breathe()
  m.at(0, 10.2, Z3, 0, () => {
    for (const sx of [1, -1]) for (const sz of [1, -1]) m.at(sx * (R3 - 3.4), 12, sz * (R3 - 3.4), 0, () => prang(m, 6.4, 33.5))
    m.at(0, 12, 0, 0, () => {
      m.loft(redented(3, 0.6, 0.12, 0.34), base(10.5, 4.4, 0, 1))
      m.at(0, 4.4, 0, 0, () => prang(m, 8.6, 43, { tiers: 9 }))
    })
  })
  return m.geometry()
}

// ------------------------------------------------------------------ the face towers
let faceData = null
const loadFace = () =>
  (faceData ??= new Promise((ok, no) => {
    const i = new Image()
    i.onload = () => {
      const c = document.createElement('canvas')
      c.width = i.width
      c.height = i.height
      const x = c.getContext('2d', { willReadFrequently: true })!
      x.drawImage(i, 0, 0)
      const d = x.getImageData(0, 0, c.width, c.height).data
      ok({
        w: c.width,
        h: c.height,
        at: (u: number, v: number) => {
          const X = u * (c.width - 1),
            Y0 = v * (c.height - 1),
            a = Math.floor(X),
            b = Math.floor(Y0),
            f = X - a,
            g = Y0 - b,
            q = (p: number, r: number) => d[(min(r, c.height - 1) * c.width + min(p, c.width - 1)) * 4] / 255
          return (q(a, b) * (1 - f) + q(a + 1, b) * f) * (1 - g) + (q(a, b + 1) * (1 - f) + q(a + 1, b + 1) * f) * g
        },
      })
    }
    i.onerror = no
    i.src = faceHUrl
  }))
/** One great face, 1 unit wide and 1.12 tall, standing on y = 0 and looking toward +z. */
export async function faceGeometry(nx = 56, ny = 64) {
  const f = await loadFace(),
    g = new THREE.PlaneGeometry(1, 1.125, nx, ny).translate(0, 0.5625, 0),
    p = g.attributes.position,
    uv = g.attributes.uv
  const h = (u: number, v: number) => f.at(u, 1 - v) * 0.285
  for (let i = 0; i < p.count; i++) p.setZ(i, h(uv.getX(i), uv.getY(i)))
  g.computeVertexNormals()
  return g
}
export function faceMaterial(opts: { color: number; moss: number; lichen: number }) {
  const t = new THREE.TextureLoader(),
    n = t.load(faceNUrl),
    s = t.load(faceSUrl)
  n.anisotropy = 8
  return sandstone({
    tile: 6.5,
    cut: false,
    bump: 0.5,
    normalMap: n,
    normalScale: new THREE.Vector2(1.3, 1.3),
    aoMap: s,
    map: null,
    ...opts,
  })
}
/** The tower the four faces are carved on: 2 units wide at the faces, about 4.4 tall. The faces go at y = FACE_Y. */
export const FACE_Y = 1.02,
  FACE_W = 1.62
export function faceTower() {
  const m = new Masonry(),
    plan = redented(3, 0.62, 0.05, 0.4)
  m.loft(plan, [
    ...base(1.04, 0.42, 0, 0.1),
    [0.98, 0.42],
    [0.96, 0.8, 0.85],
    [1.02, 0.84],
    [1.06, 0.92],
    [1.0, 1.0],
    [0.86, 1.02, 0.8],
    [0.84, 1.9],
    [0.8, 2.5],
    [0.74, 2.86],
    [0.86, 2.9],
    [0.9, 2.97],
    [0.82, 3.02],
  ])
  for (let k = 0; k < 4; k++)
    m.at(0, 0, 0, (k * PI) / 2, () => {
      m.at(0, 0.42, 1.04, 0, () => doorway(m, 0.26, 0.34, { open: true, d: 0.14 })) // niches under the chins, ornaments beside the ears
      for (const s of [1, -1])
        m.at(s * 0.86, 0, 0.86, (s * PI) / 4, () => {
          for (let i = 0; i < 6; i++) m.at(0, 1.05 + i * 0.3, -0.06 * i - 0.03, 0, () => leaf(m, 0.26, 0.34, 0.1))
        })
    })
  // the lotus crown: ring over ring of petals
  const c = [
    [0.86, 2.98, 0.46, 18],
    [0.72, 3.3, 0.4, 16],
    [0.56, 3.58, 0.36, 14],
    [0.4, 3.82, 0.3, 12],
    [0.26, 4.02, 0.24, 9],
  ]
  m.loft(round(18), [
    [0.84, 2.96],
    [0.86, 3.1],
    [0.7, 3.3, 0.7],
    [0.72, 3.42],
    [0.54, 3.58, 0.7],
    [0.56, 3.68],
    [0.38, 3.82, 0.7],
    [0.4, 3.9],
    [0.22, 4.04, 0.7],
    [0.26, 4.12],
    [0.1, 4.3],
    [0.01, 4.42],
  ])
  for (const [R, y, H, n] of c)
    for (let i = 0; i < n; i++)
      m.at(0, y, 0, ((i + (n % 4) * 0.12) / n) * PI * 2, () => m.at(0, 0, R, 0, () => leaf(m, (R * 5.6) / n, H, 0.09)))
  return m.geometry()
}
/** Places face towers: [{ p, s (half width), r, sy }]. Returns a group of two instanced meshes. */
export async function faceTowers(places: CopyPlace[], mat: THREE.MeshStandardMaterial, faceMat: THREE.MeshStandardMaterial, detail = true) {
  const g = new THREE.Group(),
    tg = faceTower(),
    fg = await faceGeometry(detail ? 56 : 30, detail ? 64 : 34)
  const tm = new THREE.InstancedMesh(tg, mat, places.length),
    fm = new THREE.InstancedMesh(fg, faceMat, places.length * 4)
  const o = new THREE.Object3D(),
    f = new THREE.Object3D(),
    M = new THREE.Matrix4()
  places.forEach(({ p, s = 1, r = 0, sy = 1 }, i) => {
    o.position.set(...p)
    o.rotation.y = r
    o.scale.set(s, s * sy, s)
    o.updateMatrix()
    tm.setMatrixAt(i, o.matrix)
    for (let k = 0; k < 4; k++) {
      const a = (k * PI) / 2
      f.position.set(sin(a) * 0.79, FACE_Y - 0.02, cos(a) * 0.79)
      f.rotation.set(-0.05, a, 0, 'YXZ')
      f.scale.set(FACE_W, FACE_W * 1.06, FACE_W * 1.12)
      f.updateMatrix()
      fm.setMatrixAt(i * 4 + k, M.multiplyMatrices(o.matrix, f.matrix))
    }
  })
  tm.computeBoundingSphere()
  fm.computeBoundingSphere()
  g.add(tm, fm)
  return g
}

/** The South Gate of Angkor Thom under its three towers: a tall corbelled passage with elephants on the corners. */
export function southGate() {
  const m = new Masonry()
  for (const s of [1, -1]) {
    m.at(s * 7.4, 0, 0, 0, () => {
      m.loft(
        redented(2, 0.7, 0.04, 0.4).map(([x, z]) => [x * 0.95, z * 1.5]),
        [...base(4.6, 2.4, 0, 0.5), [4.4, 2.4], [4.3, 10.6, 0.9], [4.6, 10.9], [4.9, 11.5], [4.6, 11.8], [4.9, 12.3], [4.2, 12.5]],
      )
    })
    // the three-headed elephants: trunks as pillars, plucking lotuses
    for (const sz of [1, -1])
      for (const dx of [0, 1.5, -1.5])
        m.at(s * 9.6 + dx, 0, sz * (7.4 - abs(dx) * 0.4), 0, () => {
          m.loft(round(8), [
            [0.5, 0],
            [0.62, 0.5],
            [0.42, 1.1],
            [0.4, 3.6],
            [0.52, 5.2],
            [0.8, 6.2],
            [1.05, 7.2],
            [0.95, 8.2],
            [0.5, 8.9],
            [0.05, 9.2],
          ])
          for (const e of [1, -1]) m.at(e * 0.9, 7.2, -sz * 0.2, e * 0.5, () => leaf(m, 0.9, 1.5, 0.2))
        })
  }
  // the passage narrows upward, course by course
  for (let i = 0; i < 8; i++) {
    const y = 7.2 + i * 0.66,
      w = 3.6 * (1 - ((i + 1) / 8) ** 1.6)
    for (const s of [1, -1]) m.box(4.3 - w, 0.66, 11.5, s * (w + (4.3 - w) / 2), y, 0, true)
  }
  m.box(17, 1.6, 12, 0, 12.4, 0)
  for (const r of [0, PI])
    m.at(0, 0, 0, r, () => {
      m.at(0, 11.6, 6.6, 0, () => pediment(m, 11.5, 6.2, 1))
      m.at(0, 13.4, 5.2, 0, () => pediment(m, 14, 7, 1))
    })
  return m.geometry()
}
