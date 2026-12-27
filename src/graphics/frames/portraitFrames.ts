// The frame around the portrait in the About section, one per theme: a root-grown temple window for Angkor, a spacecraft window for
// Interstellar, a diving helmet, a neon bracket, a torii, a record sleeve... Everything is drawn in the theme's own colours.
//
// Each entry is a function (k) => parts. It adds meshes to k.card (turns with the photo) or k.still (stays behind or around
// it) and returns { shape, r, update(t), back }:
//   shape   outline of the photo (THREE.Shape); r: half the width of the square the picture is mapped to
//   update  called every frame;  back: false when the frame brings its own back plate
// Sizes: the photo is about 2.6 units wide; everything should stay within about 2.9 of the centre.
import * as THREE from 'three'

type Point = [number, number]
type Place = [number, number, number]
/** The materials of the section icons, which the portrait's frame shares. */
export interface FrameMaterials {
  edge: THREE.Material
  dust: THREE.PointsMaterial
  dark: THREE.Material
  solid: THREE.MeshBasicMaterial
  alt: THREE.MeshBasicMaterial
  metal: THREE.Material
  metal2: THREE.Material
  matte: THREE.Material
  matte2: THREE.Material
  night: boolean
}
/** Which of the theme's two colours: 1 its accent, 2 the other. */
type Tone = number
interface FrameParts {
  x?: number
  shape: THREE.Shape
  r: number
  y?: number
  back?: THREE.Shape | false
  update?: (t: number) => void
}
export interface PortraitFrame extends FrameParts {
  card: THREE.Group
  still: THREE.Group
}
type PartMaker = (geometry: THREE.BufferGeometry, edgeAngle?: number) => THREE.Object3D

const { PI, sin, cos, abs, max, min } = Math
const TAU = PI * 2
const V2 = (x: number, y: number) => new THREE.Vector2(x, y)
const poly = (pts: Point[]) => new THREE.Shape(pts.map(([x, y]) => V2(x, y)))
const around = <T>(n: number, fn: (angle: number, index: number) => T, from = 0, to = TAU) =>
  Array.from({ length: n }, (_, i) => fn(from + (i / (to - from >= TAU - 1e-6 ? n : n - 1)) * (to - from), i))
const disc = (r: number) => {
  const s = new THREE.Shape()
  s.absarc(0, 0, r, 0, TAU)
  return s
}
const ring = (a: number, b: number) => {
  const s = disc(b),
    h = new THREE.Path()
  h.absarc(0, 0, a, 0, TAU, true)
  s.holes.push(h)
  return s
}
const box = (w: number, h: number, r = 0.3) => {
  const s = new THREE.Shape(),
    x = w / 2,
    y = h / 2
  s.moveTo(-x + r, -y)
  s.lineTo(x - r, -y)
  s.quadraticCurveTo(x, -y, x, -y + r)
  s.lineTo(x, y - r)
  s.quadraticCurveTo(x, y, x - r, y)
  s.lineTo(-x + r, y)
  s.quadraticCurveTo(-x, y, -x, y - r)
  s.lineTo(-x, -y + r)
  s.quadraticCurveTo(-x, -y, -x + r, -y)
  return s
}
const cut = (w: number, h: number, c: number) =>
  poly([
    [-w / 2, -h / 2],
    [w / 2 - c, -h / 2],
    [w / 2, -h / 2 + c],
    [w / 2, h / 2],
    [-w / 2 + c, h / 2],
    [-w / 2, h / 2 - c],
  ])
const hole = (outer: THREE.Shape, inner: THREE.Shape) => {
  outer.holes.push(new THREE.Path(inner.getPoints(48).reverse()))
  return outer
}
const arch = (w: number, bottom: number, spring: number, top: number) => {
  const s = new THREE.Shape()
  s.moveTo(-w, bottom)
  s.lineTo(w, bottom)
  s.lineTo(w, spring)
  s.bezierCurveTo(w, spring + (top - spring) * 0.62, w * 0.42, top - 0.06, 0, top)
  s.bezierCurveTo(-w * 0.42, top - 0.06, -w, spring + (top - spring) * 0.62, -w, spring)
  s.lineTo(-w, bottom)
  return s
}
const rnd = (i: number, s = 1) => {
  const v = sin(i * 127.1 + s * 311.7) * 43758.5453
  return v - Math.floor(v)
}

const FRAMES: Record<string, (k: PortraitKit) => FrameParts> = {
  // the original: a plain card inside two electron orbits
  monochrome(k) {
    k.add(k.card, k.part(k.ext(box(2.9, 2.9, 0.4), 0.12)), 0, 0, -0.12)
    const o = k.orbits([
      [2.3, 1.35, 0.45],
      [2.65, 1.15, -0.5],
    ])
    return { shape: box(2.6, 2.6, 0.32), r: 1.3, update: o }
  },

  // a window in an old wall at Ta Prohm: worn sandstone blocks, and the roots of a tree that found its way over them
  angkor(k) {
    const G = k.card,
      W = 1.2,
      Hh = 1.3,
      stone: THREE.Material[] = [],
      lit = !k.night,
      tones = lit ? ['#94876c', '#83785f', '#a09274', '#756d58'] : ['#5f5745', '#4c4739', '#6b614c', '#434034']
    tones.forEach((c) => stone.push(k.mat({ color: c, roughness: 0.95, metalness: 0, flatShading: true, vertexColors: true })))
    const bark = k.mat({ vertexColors: true, color: lit ? '#7d6b54' : '#54463a', roughness: 0.85, metalness: 0 }),
      moss = k.mat({ color: lit ? '#5f7340' : '#36452a', roughness: 1, metalness: 0 }),
      green = [
        k.mat({ color: lit ? '#4c7436' : '#34572b', roughness: 0.8, metalness: 0, side: THREE.DoubleSide }),
        k.mat({ color: lit ? '#688a42' : '#4f7035', roughness: 0.8, metalness: 0, side: THREE.DoubleSide }),
      ]
    // blocks laid in courses around the opening, each a little out of true, two of them gone
    let n = 0
    const block = (w: number, h: number, x: number, y: number) => {
      n++
      const g = new THREE.BoxGeometry(w - 0.025, h - 0.025, 0.34, 9, 7, 2),
        p = g.attributes.position
      for (let q = 0; q < p.count; q++) {
        const a = p.getX(q),
          b = p.getY(q),
          c = p.getZ(q),
          e = rnd(Math.round(a * 97) + n * 13, Math.round(b * 89) + Math.round(c * 7))
        p.setXYZ(q, a + (e - 0.5) * 0.035, b + (rnd(e * 99, 3) - 0.5) * 0.035, c + (rnd(e * 77, 5) - 0.5) * 0.04)
      }
      const col = new Float32Array(p.count * 3)
      for (let q = 0; q < p.count; q++) {
        const e = max(abs(p.getX(q)) / (w / 2), abs(p.getY(q)) / (h / 2)),
          v = (1.2 - 0.5 * e ** 4) * (0.72 + 0.5 * rnd(q, n))
        col.set([v, v, v * 0.96], q * 3)
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      g.computeVertexNormals()
      const m = k.add(G, new THREE.Mesh(g, stone[n % 4]), x, y, (rnd(n) - 0.5) * 0.07)
      m.rotation.z = (rnd(n, 4) - 0.5) * 0.03
      return m
    }
    for (const s of [1, -1])
      [0.58, 0.5, 0.64, 0.46, 0.5].reduce((y, h, q) => {
        if (!(s > 0 && q === 4)) block(0.42 + (q % 2) * 0.1, h, s * (W + 0.21 + (q % 2) * 0.05), y + h / 2)
        return y + h
      }, -Hh)
    ;[
      [-1.2, 0.74],
      [-0.42, 0.8],
      [0.4, 0.82],
      [1.16, 0.68],
    ].forEach(([x, w]) => block(w, 0.36, x, Hh + 0.19))
    ;[
      [-0.86, 0.9],
      [0.06, 0.92],
    ].forEach(([x, w]) => block(w, 0.3, x, Hh + 0.53))
    ;[
      [-1.22, 0.86],
      [-0.34, 0.88],
      [0.56, 0.9],
      [1.36, 0.68],
    ].forEach(([x, w]) => block(w, 0.34, x, -Hh - 0.18))
    block(0.5, 0.26, 2.02, -1.72).rotation.z = 0.35
    // roots: thick over the lintel, thinning as they run down both sides, with side roots
    const root = (pts: Place[], r0: number, r1: number, side = 9) => {
      const c = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))),
        N = 46,
        g = new THREE.TubeGeometry(c, N, 1, side),
        p = g.attributes.position,
        o = new THREE.Vector3()
      for (let q = 0; q <= N; q++) {
        const t = q / N
        c.getPointAt(t, o)
        const r = (r0 + (r1 - r0) * t ** 0.8) * (1 + 0.16 * sin(t * 23 + r0 * 60))
        for (let b = 0; b <= side; b++) {
          const v = q * (side + 1) + b,
            f = r * (1 + 0.12 * sin(b * 2.1 + t * 9))
          p.setXYZ(v, o.x + (p.getX(v) - o.x) * f, o.y + (p.getY(v) - o.y) * f, o.z + (p.getZ(v) - o.z) * f)
        }
      }
      const col = new Float32Array(p.count * 3)
      for (let q = 0; q < p.count; q++) {
        const b = q % (side + 1),
          v = 0.62 + 0.5 * rnd(b % side, Math.floor(q / (side + 1) / 5)) + 0.12 * sin(b * 2.1)
        col.set([v, v * 0.97, v * 0.92], q * 3)
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      g.computeVertexNormals()
      return k.add(G, new THREE.Mesh(g, bark))
    }
    root(
      [
        [0.75, 2.62, -0.1],
        [0.62, 2.16, 0.12],
        [0.1, 1.9, 0.26],
        [-0.7, 1.82, 0.28],
        [-1.28, 1.5, 0.3],
        [-1.46, 0.8, 0.3],
        [-1.36, 0.1, 0.3],
        [-1.52, -0.6, 0.3],
        [-1.42, -1.3, 0.3],
        [-1.75, -1.86, 0.26],
      ],
      0.2,
      0.045,
    )
    root(
      [
        [0.82, 2.6, -0.1],
        [0.92, 2.1, 0.14],
        [1.2, 1.72, 0.28],
        [1.44, 1.2, 0.3],
        [1.36, 0.5, 0.3],
        [1.54, -0.2, 0.3],
        [1.42, -0.9, 0.3],
        [1.6, -1.5, 0.28],
        [1.5, -1.95, 0.24],
      ],
      0.18,
      0.04,
    )
    root(
      [
        [0.7, 2.5, 0],
        [0.45, 2.0, 0.22],
        [0.5, 1.72, 0.3],
        [0.2, 1.5, 0.3],
        [0.28, 1.26, 0.28],
      ],
      0.1,
      0.02,
    )
    root(
      [
        [-0.6, 1.84, 0.26],
        [-0.72, 1.62, 0.32],
        [-0.6, 1.42, 0.32],
        [-0.74, 1.2, 0.28],
      ],
      0.075,
      0.016,
    )
    root(
      [
        [-1.46, 0.75, 0.3],
        [-1.7, 0.4, 0.28],
        [-1.74, -0.2, 0.26],
        [-1.92, -0.7, 0.2],
      ],
      0.07,
      0.016,
    )
    root(
      [
        [1.44, 0.0, 0.3],
        [1.72, -0.4, 0.28],
        [1.78, -1.0, 0.24],
        [1.96, -1.5, 0.2],
      ],
      0.065,
      0.016,
    )
    root(
      [
        [-1.5, -0.7, 0.3],
        [-1.2, -1.2, 0.34],
        [-0.7, -1.46, 0.34],
        [-0.2, -1.5, 0.3],
      ],
      0.06,
      0.014,
    )
    // moss in the joints, young leaves that stir
    for (let q = 0; q < 26; q++) {
      const a = rnd(q, 8) < 0.5,
        s = rnd(q, 9) < 0.5 ? 1 : -1,
        m = k.add(
          G,
          new THREE.Mesh(new THREE.SphereGeometry(0.05 + rnd(q) * 0.07, 10, 8), moss),
          a ? (rnd(q, 2) - 0.5) * 3 : s * (1.42 + (rnd(q, 2) - 0.5) * 0.4),
          a ? (s > 0 ? 1.4 + rnd(q, 3) * 0.3 : -1.36) : (rnd(q, 3) - 0.5) * 2.6,
          0.17,
        )
      m.scale.set(1.5, 0.75, 0.35)
    }
    const l = new THREE.Shape()
    l.moveTo(0, 0)
    l.bezierCurveTo(0.1, 0.05, 0.11, 0.2, 0, 0.32)
    l.bezierCurveTo(-0.11, 0.2, -0.1, 0.05, 0, 0)
    const lg = new THREE.ShapeGeometry(l, 10),
      lp = lg.attributes.position
    for (let q = 0; q < lp.count; q++) lp.setZ(q, abs(lp.getX(q)) * 0.5)
    lg.computeVertexNormals()
    const leaves: THREE.Mesh[] = []
    ;[
      [0.75, 2.2, 7],
      [-1.35, 1.62, 5],
      [1.42, 1.3, 5],
      [-1.72, 0.3, 4],
      [1.72, -0.5, 4],
      [-0.3, -1.46, 3],
      [-1.55, -1.4, 3],
    ].forEach(([x, y, c], g) => {
      for (let q = 0; q < c; q++) {
        const m = k.add(
          G,
          new THREE.Mesh(lg, green[(q + g) % 2]),
          x + (rnd(q, g + 1) - 0.5) * 0.26,
          y + (rnd(q, g + 20) - 0.5) * 0.2,
          0.38 + rnd(q, g) * 0.08,
        )
        m.userData.a = (q / c) * TAU + g
        m.scale.setScalar(0.7 + rnd(q, g + 5) * 0.6)
        leaves.push(m)
      }
    })
    G.scale.setScalar(0.93)
    const N = 26,
      fp = new Float32Array(N * 3),
      dust = k.points(fp, 0.06)
    k.still.add(dust) // fireflies
    return {
      shape: box(W * 2 + 0.04, Hh * 2 + 0.04, 0.02),
      r: 1.33,
      update: (t) => {
        leaves.forEach((m, q) => {
          m.rotation.set(-0.35 + 0.16 * sin(t * 1.3 + q), 0.2 * sin(t + q * 2), m.userData.a + 0.1 * sin(t * 1.1 + q * 1.7))
        })
        for (let q = 0; q < N; q++)
          fp.set(
            [
              (rnd(q, 3) - 0.5) * 5 + sin(t * 0.5 + q) * 0.35,
              (rnd(q, 2) - 0.5) * 4.6 + sin(t * 0.7 + q * 2) * 0.3,
              (rnd(q, 4) - 0.3) * 1.5,
            ],
            q * 3,
          )
        dust.geometry.attributes.position.needsUpdate = true
        dust.material.opacity = 0.6 + 0.3 * sin(t * 1.9)
      },
    }
  },

  // the portrait as the heart of a black hole: a thin ring of light, its disc of hot gas bent over the top and passing in
  // front below, and a ring-shaped ship going round it
  interstellar(k) {
    const R = 1.38,
      NOISE =
        'float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }'
    const gas = (front: boolean) =>
      k.shader(
        new THREE.PlaneGeometry(6.4, 5.4),
        `varying vec2 p; uniform float t, night; uniform vec3 c1; ${NOISE}
      void main(){ const float R = ${R.toFixed(2)}; float r = length(p); vec2 u = p / max(r, .001);
        float a = 0.; float beam = clamp(1. - p.x * .30, .35, 1.75); // the side coming toward us is brighter
        vec2 q = vec2(p.x, (p.y + .62) / .17); float rd = length(q), an = t * .9 / max(rd * .6, .4); vec2 uq = q / max(rd, .001); uq = mat2(cos(an), -sin(an), sin(an), cos(an)) * uq;
        float gasq = .35 + .85 * vn(vec3(uq * 2.2, rd * 9.)) * (.6 + .7 * vn(vec3(uq * 5., rd * 24.))); float disc = smoothstep(R * 1.02, R * 1.22, rd) * smoothstep(3.1, 1.75, rd) * gasq;
        ${
          front
            ? 'a = disc * smoothstep(-.46, -.64, p.y) * .95;'
            : `a = disc * smoothstep(-.82, -.62, p.y);
        float an2 = -t * .55 / max(r * .5, .4); vec2 uu = mat2(cos(an2), -sin(an2), sin(an2), cos(an2)) * u; float str = .4 + .8 * vn(vec3(uu * 2.6, r * 11.)) * (.6 + .7 * vn(vec3(uu * 6., r * 30.)));
        float halo = smoothstep(R * .99, R * 1.05, r) * exp(-(r - R) * 3.1) * str * (.55 + .45 * smoothstep(-.9, .5, u.y)); a += halo * 1.15 + exp(-abs(r - R * 1.035) * 46.) * 1.1 + exp(-max(r - R, 0.) * 1.6) * .10;`
        }
        a *= beam; float hot = clamp(a * .85, 0., 1.); vec3 c = mix(c1 * vec3(1., .78, .62), mix(c1, vec3(1., .97, .90), .78), hot * hot); if (night < .5) { vec3 g = pow(c1, vec3(.4545)); c = mix(g * vec3(1., .86, .74), mix(g, vec3(1., .80, .46), .7), hot); a *= .85; } gl_FragColor = vec4(c, clamp(a, 0., 1.) * smoothstep(3.2, 2.5, abs(p.x)) * smoothstep(2.7, 2.2, abs(p.y))); }`,
      )
    const tilt = new THREE.Group(),
      back = gas(false),
      front = gas(true)
    back.position.z = -0.35
    front.position.z = 0.42
    tilt.add(back, front)
    tilt.rotation.z = -0.16
    k.still.add(tilt)
    k.add(k.card, k.metal(new THREE.TorusGeometry(R + 0.015, 0.03, 12, 110)), 0, 0, 0.03)
    // the ship: twelve modules on a turning wheel
    const ship = new THREE.Group(),
      wheel = new THREE.Group()
    around(12, (a, i) => {
      const m = k.metal(new THREE.BoxGeometry(0.075, 0.1, 0.085), i % 3 ? 2 : 1)
      m.position.set(cos(a) * 0.24, sin(a) * 0.24, 0)
      m.rotation.z = a
      wheel.add(m)
    })
    wheel.add(
      k.metal(new THREE.TorusGeometry(0.24, 0.018, 8, 40), 2),
      k.metal(new THREE.BoxGeometry(0.48, 0.025, 0.03), 2),
      k.metal(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 14).rotateX(PI / 2)),
    )
    ship.add(wheel)
    k.still.add(ship)
    const N = 420,
      sp = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) {
      const a = rnd(i) * TAU,
        r = 1.9 + rnd(i, 2) * 1.4
      sp.set([cos(a) * r, sin(a) * r * 0.85, (rnd(i, 3) - 0.6) * 1.6], i * 3)
    }
    const stars = k.points(sp, 0.026)
    k.still.add(stars)
    return {
      shape: disc(R),
      r: R,
      back: disc(R),
      update: (t) => {
        back.material.uniforms.t.value = front.material.uniforms.t.value = t
        wheel.rotation.z = t * 0.9
        const a = t * 0.32 + 0.6
        ship.position.set(cos(a) * 2.5, sin(a) * 1.15 + 0.35, sin(a) * -1.1)
        ship.rotation.set(0.5, 0.6 + 0.3 * sin(t * 0.4), 0)
        ship.scale.setScalar(1.1)
        stars.rotation.z = t * 0.02
      },
    }
  },

  // the faceplate of an old diving helmet: heavy rim, wing nuts, a pipe; bubbles and two fish outside
  'deep-ocean'(k) {
    k.add(k.card, k.metal(new THREE.TorusGeometry(1.56, 0.17, 16, 80)), 0, 0, 0.04)
    k.add(k.card, k.metal(k.ext(ring(1.7, 1.98), 0.1, 0.04), 2), 0, 0, -0.1)
    around(8, (a) => {
      const g = k.add(
        k.card,
        k.metal(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 10).rotateX(PI / 2)),
        cos(a + 0.39) * 1.84,
        sin(a + 0.39) * 1.84,
        0.06,
      )
      g.rotation.z = a
      const w = k.add(k.card, k.metal(new THREE.CapsuleGeometry(0.03, 0.15, 3, 8)), cos(a + 0.39) * 1.84, sin(a + 0.39) * 1.84, 0.15)
      w.rotation.z = a * 2
    })
    const bubbles = Array.from({ length: 16 }, (_, i) => {
      const m = k.part(new THREE.SphereGeometry(0.05 + rnd(i) * 0.1, 14, 10))
      m.children[1].visible = false
      k.still.add(m)
      return m
    })
    const body = poly(around(26, (a) => [cos(a) * 0.26 - (cos(a) < -0.9 ? 0 : 0), sin(a) * 0.12 * (1 + 0.35 * cos(a))])),
      tail = poly([
        [-0.2, 0],
        [-0.42, 0.15],
        [-0.36, 0],
        [-0.42, -0.15],
      ])
    const fish = [0, 1].map((i) => {
      const g = new THREE.Group()
      g.add(k.metal(k.ext(body, 0.05, 0.03), i ? 2 : 1), k.metal(k.ext(tail, 0.03, 0.01), i ? 2 : 1))
      k.still.add(g)
      return g
    })
    return {
      shape: disc(1.42),
      r: 1.42,
      back: disc(1.6),
      update: (t) => {
        bubbles.forEach((b, i) => {
          const q = (t * (0.16 + rnd(i, 4) * 0.14) + rnd(i, 5)) % 1,
            s = i % 2 ? 1 : -1
          b.position.set(s * (2.15 + rnd(i, 6) * 0.6) + sin(t * 1.6 + i) * 0.1, -2.6 + q * 5.2, rnd(i, 7) - 0.4)
          b.scale.setScalar(0.5 + q * 0.8)
        })
        fish.forEach((f, i) => {
          const a = t * (0.42 + i * 0.1) + i * 2.6
          f.position.set(cos(a) * 2.45, sin(a * 2) * 0.35 + (i ? -0.9 : 0.8), sin(a) * 1.5)
          f.rotation.y = sin(a) > 0 ? PI + 0.2 * sin(t * 9) : 0.2 * sin(t * 9)
        })
      },
    }
  },

  // neon: chamfered glass in two tubes of light, corner brackets, hazard stripes, a scanning line that glitches
  cyberpunk(k) {
    const outline = (w: number, h: number, c: number, z: number, m?: Tone) => {
      const g = k.tube(cut(w, h, c), 0.028)
      const o = k.add(k.card, m === 2 ? k.glow(g, 2) : k.glow(g), 0, 0, z)
      return o
    }
    k.add(k.card, k.part(k.ext(cut(3.0, 3.0, 0.5), 0.1)), 0, 0, -0.14)
    const a = outline(2.86, 2.86, 0.46, 0.04),
      b = outline(3.2, 3.2, 0.56, -0.02, 2)
    for (const [x, y, r] of [
      [-1.86, 1.86, 0],
      [1.86, -1.86, PI],
    ]) {
      const g = k.add(
        k.card,
        k.glow(
          k.ext(
            poly([
              [0, 0],
              [0.9, 0],
              [0.9, -0.07],
              [0.07, -0.07],
              [0.07, -0.9],
              [0, -0.9],
            ]),
            0.03,
            0,
          ),
        ),
        x,
        y,
        0,
      )
      g.rotation.z = r
    }
    for (let i = 0; i < 6; i++)
      k.add(
        k.card,
        k.glow(
          k.ext(
            poly([
              [0, 0],
              [0.1, 0],
              [0.2, 0.17],
              [0.1, 0.17],
            ]),
            0.02,
            0,
          ),
          i % 2 ? 2 : 1,
        ),
        0.55 + i * 0.17,
        1.66,
        0.02,
      )
    for (let i = 0; i < 9; i++)
      k.add(k.card, k.glow(new THREE.BoxGeometry(0.035, 0.08 + rnd(i) * 0.2, 0.02), 2), -1.72, -0.2 - i * 0.12, 0).rotation.z = PI / 2
    const line = k.add(k.card, k.glow(new THREE.PlaneGeometry(2.6, 0.022), 2), 0, 0, 0.07),
      slices = [0, 1, 2].map((i) => {
        const m = k.add(k.card, k.glow(new THREE.PlaneGeometry(1, 0.07), i % 2 ? 2 : 1), 0, 0, 0.08)
        m.material = m.material.clone()
        m.material.transparent = true
        m.material.opacity = 0.55
        return m
      })
    return {
      shape: cut(2.7, 2.7, 0.42),
      r: 1.35,
      update: (t) => {
        line.position.y = 1.28 - ((t * 0.55) % 1) * 2.56
        const g = rnd(Math.floor(t * 11)) > 0.86
        a.position.x = g ? 0.05 : 0
        b.position.x = g ? -0.06 : 0
        b.visible = rnd(Math.floor(t * 17), 3) > 0.04
        slices.forEach((s, i) => {
          s.visible = g
          if (g) {
            s.position.set((rnd(Math.floor(t * 20) + i, 2) - 0.5) * 2.4, (rnd(Math.floor(t * 20) + i, 5) - 0.5) * 2.5, 0.08)
          }
        })
      },
    }
  },

  // a round moon window under a torii, petals coming down
  japan(k) {
    k.add(k.card, k.metal(k.ext(ring(1.28, 1.42), 0.14, 0.03)), 0, -0.3, 0)
    const beam = (w: number, h: number, up: number) => {
      const s = new THREE.Shape()
      s.moveTo(-w, up)
      s.quadraticCurveTo(0, -up * 0.6, w, up)
      s.lineTo(w * 1.03, up + h)
      s.quadraticCurveTo(0, h - up * 0.6, -w * 1.03, up + h)
      s.lineTo(-w, up)
      return s
    }
    k.add(k.still, k.metal(k.ext(beam(2.45, 0.2, 0.2), 0.3, 0.02)), 0, 1.72, -0.3)
    k.add(k.still, k.metal(k.ext(beam(2.5, 0.1, 0.2), 0.36, 0.02), 2), 0, 1.94, -0.3)
    k.add(k.still, k.metal(new THREE.BoxGeometry(4.1, 0.17, 0.16)), 0, 1.28, -0.3)
    k.add(k.still, k.metal(new THREE.BoxGeometry(0.3, 0.42, 0.1), 2), 0, 1.55, -0.2)
    for (const s of [1, -1]) {
      const p = k.add(k.still, k.metal(new THREE.CylinderGeometry(0.12, 0.15, 4.1, 18)), s * 1.72, -0.24, -0.3)
      p.rotation.z = s * 0.035
      k.add(k.still, k.metal(new THREE.CylinderGeometry(0.2, 0.22, 0.26, 18), 2), s * 1.8, -2.18, -0.3)
    }
    const pe = k.ext(
        poly([
          [0, 0],
          [0.07, 0.08],
          [0.05, 0.17],
          [0, 0.14],
          [-0.05, 0.17],
          [-0.07, 0.08],
        ]),
        0.004,
        0.002,
      ),
      petals = Array.from({ length: 22 }, (_, i) => k.add(k.still, k.solidMesh(pe, i % 3 ? 1 : 2), 0, 0, 0))
    return {
      shape: disc(1.3),
      r: 1.3,
      y: -0.3,
      back: disc(1.34),
      update: (t) =>
        petals.forEach((p, i) => {
          const q = (t * (0.07 + rnd(i) * 0.05) + rnd(i, 2)) % 1
          p.position.set((rnd(i, 3) - 0.5) * 5.6 + sin(t * 0.8 + i) * 0.4 - q * 0.8, 2.7 - q * 5.4, (rnd(i, 4) - 0.35) * 1.6)
          p.rotation.set(t * 1.1 + i, t * 0.7 + i, t * 0.5)
        }),
    }
  },

  // an arch of canyon stone with the sun's rays behind it and two saguaros
  desert(k) {
    const inner = arch(1.2, -1.4, 0.3, 1.32)
    for (let i = 0; i < 11; i++) {
      const a = (PI * (i + 0.5)) / 11
      k.add(
        k.card,
        k.metal(
          k.ext(
            poly([
              [-0.27, 0],
              [0.27, 0],
              [0.33, 0.42],
              [-0.33, 0.42],
            ]),
            0.22,
            0.03,
          ),
          i % 2 ? 1 : 2,
        ),
        cos(a) * 1.26,
        0.28 + sin(a) * 1.12,
        0,
      ).rotation.z = a - PI / 2
    }
    for (const s of [1, -1])
      for (let j = 0; j < 4; j++)
        k.add(k.card, k.metal(new THREE.BoxGeometry(0.42, 0.38, 0.28), j % 2 ? 1 : 2), s * (1.43 + (j % 2) * 0.03), -1.24 + j * 0.42, 0)
    const rays = new THREE.Group()
    around(18, (a, i) => {
      const m = k.solidMesh(
        k.ext(
          poly([
            [-0.05, 0],
            [0.05, 0],
            [0, i % 2 ? 0.45 : 0.75],
          ]),
          0.02,
          0,
        ),
      )
      m.position.set(cos(a) * 1.95, sin(a) * 1.95, 0)
      m.rotation.z = a - PI / 2
      rays.add(m)
    })
    rays.position.set(0, 0.2, -0.5)
    k.still.add(rays)
    for (const s of [1, -1]) {
      const g = new THREE.Group(),
        c = (r: number, h: number, x: number, y: number, z = 0) => {
          const m = k.part(new THREE.CapsuleGeometry(r, h, 4, 10))
          m.position.set(x, y, 0)
          m.rotation.z = z
          g.add(m)
        }
      c(0.13, 1.1, 0, 0)
      c(0.08, 0.34, 0.3, 0.22)
      c(0.075, 0.2, 0.16, 0, PI / 2)
      c(0.08, 0.26, -0.28, 0.42)
      c(0.075, 0.18, -0.15, 0.24, PI / 2)
      g.position.set(s * 2.25, -1.1, 0.1)
      g.scale.set(s, s > 0 ? 1 : 0.8, 1)
      k.still.add(g)
    }
    return {
      shape: inner,
      r: 1.4,
      back: arch(1.28, -1.44, 0.34, 1.42),
      update: (t) => {
        rays.rotation.z = t * 0.08
      },
    }
  },

  // splinters of obsidian with lava in the cracks, embers going up
  volcano(k) {
    const rim = around(13, (a, i) => {
      const r = 1.44 + (i % 2 ? 0.08 : -0.02) + rnd(i) * 0.08
      return [cos(a + 0.2) * r, sin(a + 0.2) * r] as Point
    })
    around(17, (a, i) => {
      const L = 0.42 + rnd(i, 2) * 0.62,
        w = 0.26 + rnd(i, 3) * 0.12,
        m = k.add(
          k.card,
          k.dark(
            k.ext(
              poly([
                [-w, 0],
                [w, 0.03],
                [w * 0.2, L],
                [-w * 0.35, L * 0.7],
              ]),
              0.2 + rnd(i, 5) * 0.14,
              0.03,
            ),
          ),
          cos(a) * 1.4,
          sin(a) * 1.4,
          -0.04,
        )
      m.rotation.z = a - PI / 2 + (rnd(i, 4) - 0.5) * 0.5
    })
    const crack = k.add(k.card, k.glow(k.tube(poly(rim), 0.035)), 0, 0, 0.07)
    crack.material = crack.material.clone()
    const N = 60,
      p = new Float32Array(N * 3),
      em = k.points(p, 0.075)
    k.still.add(em)
    return {
      shape: poly(rim),
      r: 1.5,
      back: false,
      update: (t) => {
        for (let i = 0; i < N; i++) {
          const q = (t * (0.14 + rnd(i) * 0.2) + rnd(i, 2)) % 1
          p.set([(rnd(i, 3) - 0.5) * 4.6 + sin(t + i) * 0.15, -2.2 + q * 5, (rnd(i, 4) - 0.5) * 1.6], i * 3)
        }
        em.geometry.attributes.position.needsUpdate = true
        crack.material.opacity = 0.75 + 0.25 * sin(t * 3) * sin(t * 1.7)
        crack.material.transparent = true
      },
    }
  },

  // the nucleus of an atom: three shells with electrons
  atomic(k) {
    k.add(k.card, k.metal(new THREE.TorusGeometry(1.44, 0.07, 12, 80)), 0, 0, 0)
    const o = k.orbits(
      [
        [2.5, 1.3, 0],
        [2.5, 1.3, 1.05],
        [2.5, 1.3, -1.05],
      ],
      'flat',
    )
    return { shape: disc(1.4), r: 1.4, back: disc(1.44), update: o }
  },

  // a HUD: hexagon inside broken rings that turn against each other
  futuristic(k) {
    const hex = (r: number) => poly(around(6, (a) => [cos(a + PI / 6) * r, sin(a + PI / 6) * r]))
    k.add(k.card, k.part(k.ext(hex(1.72), 0.1)), 0, 0, -0.12)
    k.add(k.card, k.glow(k.tube(hex(1.6), 0.025)), 0, 0, 0.03)
    const arcs = [
      [1.98, 3, 0.62],
      [2.2, 2, 0.8],
      [2.42, 24, 0.5],
    ].map(([r, n, f], j) => {
      const g = new THREE.Group()
      for (let i = 0; i < n; i++)
        g.add(k.glow(new THREE.RingGeometry(r, r + (j === 2 ? 0.09 : 0.04), 40, 1, (i / n) * TAU, (TAU / n) * f), j === 1 ? 2 : 1))
      k.still.add(g)
      return g
    })
    const tri = around(3, (a) =>
      k.add(
        k.still,
        k.glow(
          k.ext(
            poly([
              [-0.08, 0],
              [0.08, 0],
              [0, -0.13],
            ]),
            0.01,
            0,
          ),
        ),
        cos(a + PI / 2) * 2.75,
        sin(a + PI / 2) * 2.75,
        0,
      ),
    )
    tri.forEach((m, i) => {
      m.rotation.z = (i * TAU) / 3
    })
    return {
      shape: hex(1.55),
      r: 1.55,
      update: (t) => {
        arcs[0].rotation.z = t * 0.5
        arcs[1].rotation.z = -t * 0.35
        arcs[2].rotation.z = t * 0.08
        arcs.forEach((a, i) => {
          a.rotation.x = 0.2 * sin(t * 0.5 + i)
        })
      },
    }
  },

  // a television set from the eighties, with the synthwave sun setting behind it
  retro(k) {
    k.add(k.card, k.metal(k.ext(hole(box(3.5, 3.05, 0.42), box(2.62, 2.46, 0.5)), 0.3, 0.06)), 0, 0, -0.06)
    k.add(k.card, k.dark(new THREE.BoxGeometry(3.1, 2.7, 0.3)), 0, 0, -0.3)
    for (const y of [0.8, 0.42]) k.add(k.card, k.metal(new THREE.CylinderGeometry(0.12, 0.13, 0.12, 20).rotateX(PI / 2), 2), 1.53, y, 0.22)
    for (let i = 0; i < 6; i++) k.add(k.card, k.dark(new THREE.BoxGeometry(0.24, 0.035, 0.05)), 1.53, -0.25 - i * 0.12, 0.2)
    for (const s of [1, -1]) {
      const m = k.add(k.card, k.metal(new THREE.CylinderGeometry(0.02, 0.025, 1.25, 8), 2), s * 0.42, 2.02, -0.1)
      m.rotation.z = -s * 0.62
      k.add(k.card, k.glow(new THREE.SphereGeometry(0.06, 12, 10), 2), s * 0.8, 2.55, -0.1)
      k.add(k.card, k.metal(new THREE.CylinderGeometry(0.05, 0.03, 0.42, 10), 2), s * 1.1, -1.72, 0).rotation.z = s * 0.25
    }
    for (let i = 0; i < 7; i++) {
      const y0 = -1.5 + i * 0.55,
        h = 0.48 - i * 0.015,
        r = 2.7,
        pts = []
      for (let j = 0; j <= 1; j++) {
        const y = y0 + j * h
        pts.push(Math.sqrt(max(0, r * r - y * y)))
      }
      k.add(
        k.still,
        k.glow(
          k.ext(
            poly([
              [-pts[0], y0],
              [pts[0], y0],
              [pts[1], y0 + h],
              [-pts[1], y0 + h],
            ]),
            0.01,
            0,
          ),
          i < 3 ? 1 : 2,
        ),
        0,
        0,
        -0.9,
      ).material.opacity = 0.5
    }
    const scan = k.add(k.card, k.glow(new THREE.PlaneGeometry(2.5, 0.05), 2), 0, 0, 0.06)
    scan.material = scan.material.clone()
    scan.material.transparent = true
    scan.material.opacity = 0.35
    return {
      shape: box(2.66, 2.5, 0.5),
      r: 1.34,
      back: false,
      update: (t) => {
        scan.position.y = 1.15 - ((t * 0.28) % 1) * 2.3
      },
    }
  },

  // a wreath: two rings of leaves and a few berries
  nature(k) {
    k.add(k.card, k.metal(new THREE.TorusGeometry(1.5, 0.06, 10, 80), 2), 0, 0, -0.02)
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.bezierCurveTo(0.2, 0.12, 0.2, 0.42, 0, 0.66)
    s.bezierCurveTo(-0.2, 0.42, -0.2, 0.12, 0, 0)
    const lf = k.ext(s, 0.02, 0.012)
    const leaves = around(44, (a, i) => {
      const m = k.add(
        k.card,
        i % 3 ? k.part(lf) : k.metal(lf, 2),
        cos(a) * (1.5 + (i % 2) * 0.1),
        sin(a) * (1.5 + (i % 2) * 0.1),
        0.02 + (i % 3) * 0.05,
      )
      m.userData.a = a - PI / 2 - 0.75 + (i % 2) * 1.35
      m.scale.setScalar(0.75 + rnd(i) * 0.45)
      return m
    })
    around(9, (a, i) =>
      k.add(k.card, k.glow(new THREE.SphereGeometry(0.07, 14, 10)), cos(a + 0.2) * 1.62, sin(a + 0.2) * 1.62, 0.2 + (i % 2) * 0.05),
    )
    return {
      shape: disc(1.45),
      r: 1.45,
      back: disc(1.48),
      update: (t) =>
        leaves.forEach((m, i) => {
          m.rotation.z = m.userData.a + 0.09 * sin(t * 1.4 + i * 0.5)
          m.rotation.y = 0.3 * sin(t + i)
        }),
    }
  },

  // a record half out of its sleeve, an equaliser below
  'night-session'(k) {
    const rec = new THREE.Group()
    rec.add(k.dark(k.ext(ring(0.12, 1.72), 0.05, 0.01)))
    for (let i = 0; i < 7; i++) rec.add(k.line(around(90, (a) => [cos(a) * (0.75 + i * 0.14), sin(a) * (0.75 + i * 0.14), 0.05])))
    rec.add(k.glow(k.ext(ring(0.12, 0.55), 0.07, 0)))
    const dot = k.glow(new THREE.CircleGeometry(0.07, 14), 2)
    dot.position.set(0.35, 0, 0.09)
    rec.add(dot)
    rec.position.set(1.15, 0.1, -0.35)
    k.still.add(rec)
    k.add(k.card, k.metal(k.ext(box(2.95, 2.95, 0.16), 0.1, 0.03)), -0.5, 0.1, -0.16)
    const bars = Array.from({ length: 19 }, (_, i) =>
      k.add(k.still, k.glow(new THREE.BoxGeometry(0.11, 1, 0.05), i % 4 ? 1 : 2), -1.9 + i * 0.2, -2.0, 0),
    )
    return {
      shape: box(2.7, 2.7, 0.1),
      r: 1.35,
      x: -0.5,
      y: 0.1,
      back: false,
      update: (t) => {
        rec.rotation.z = -t * 1.6
        bars.forEach((b, i) => {
          const h = 0.08 + 0.5 * abs(sin(t * (2 + rnd(i) * 3) + i)) * (0.5 + rnd(i, 2) * 0.5)
          b.scale.y = h
          b.position.y = -2.2 + h / 2
        })
      },
    }
  },

  // a cabinet portrait: oval in a carved mat, a ribbon like a bookmark
  'reading-room'(k) {
    const el = (a: number, b: number) => {
      const s = new THREE.Shape()
      s.absellipse(0, 0, a, b, 0, TAU)
      return s
    }
    k.add(k.card, k.part(k.ext(hole(box(3.1, 3.6, 0.1), el(1.24, 1.46)), 0.08, 0.02)), 0, 0, -0.04)
    k.add(k.card, k.metal(k.tube(el(1.26, 1.48), 0.05)), 0, 0, 0.06)
    k.add(k.card, k.metal(k.tube(box(2.9, 3.4, 0.08), 0.022)), 0, 0, 0.06)
    for (const a of [1, -1])
      for (const b of [1, -1])
        for (let i = 0; i < 3; i++)
          k.add(k.card, k.metal(new THREE.TorusGeometry(0.1 + i * 0.07, 0.014, 6, 24, PI / 2)), a * 1.36, b * 1.6, 0.06).rotation.z =
            ((a > 0 ? (b > 0 ? 2 : 1) : b > 0 ? 3 : 0) * PI) / 2
    const rib = k.add(
      k.card,
      k.metal(
        k.ext(
          poly([
            [-0.14, 0],
            [0.14, 0],
            [0.14, -1.15],
            [0, -0.98],
            [-0.14, -1.15],
          ]),
          0.02,
          0.005,
        ),
        2,
      ),
      1.1,
      1.95,
      0.1,
    )
    return {
      shape: el(1.24, 1.46),
      r: 1.46,
      back: el(1.3, 1.5),
      update: (t) => {
        rib.rotation.z = 0.04 * sin(t * 1.2)
      },
    }
  },

  // a museum wall: mitred frame, white mat, a picture light above
  gallery(k) {
    const w = 1.78,
      i = 1.5
    for (let q = 0; q < 4; q++) {
      const g = k.add(
        k.card,
        k.metal(
          k.ext(
            poly([
              [-w, w],
              [w, w],
              [i, i],
              [-i, i],
            ]),
            0.22,
            0.02,
          ),
          2,
        ),
        0,
        0,
        0,
      )
      g.rotation.z = (q * PI) / 2
    }
    k.add(k.card, k.part(k.ext(hole(box(3.02, 3.02, 0.02), box(2.2, 2.2, 0.02)), 0.02, 0)), 0, 0, 0.02)
    k.add(k.still, k.metal(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 16).rotateZ(PI / 2)), 0, 2.28, 0.35)
    k.add(k.still, k.metal(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8)), 0, 2.08, 0.16).rotation.x = -0.9
    const beam = k.add(
      k.still,
      k.glow(
        k.ext(
          poly([
            [-0.6, 2.2],
            [0.6, 2.2],
            [1.6, -1.6],
            [-1.6, -1.6],
          ]),
          0.005,
          0,
        ),
      ),
      0,
      0,
      0.3,
    )
    beam.material = beam.material.clone()
    beam.material.transparent = true
    beam.material.opacity = 0.05
    beam.material.depthWrite = false
    return { shape: box(2.2, 2.2, 0.02), r: 1.1, back: box(3, 3, 0.02) }
  },

  // a little house: roof, chimney with smoke in hearts, a window sill with flowers
  'open-house'(k) {
    const home = (w: number, h: number, p: number, r: number) =>
      poly([
        [-w, -h],
        [w, -h],
        [w, r],
        [0, p],
        [-w, r],
      ])
    k.add(k.card, k.part(k.ext(home(1.5, 1.5, 1.86, 0.7), 0.16, 0.04)), 0, 0, -0.16)
    for (const s of [1, -1]) {
      const m = k.add(k.card, k.metal(k.ext(box(2.5, 0.22, 0.1), 0.3, 0.03)), s * 0.93, 1.4, 0)
      m.rotation.z = -s * 0.655
    }
    k.add(k.card, k.metal(new THREE.BoxGeometry(0.32, 0.75, 0.3), 2), 0.98, 1.95, -0.14)
    k.add(k.card, k.metal(k.ext(box(3.3, 0.16, 0.06), 0.44, 0.02), 2), 0, -1.6, 0.06)
    for (let i = -3; i <= 3; i++) {
      k.add(k.card, k.glow(new THREE.SphereGeometry(0.11, 12, 10), i % 2 ? 1 : 2), i * 0.42, -1.36 + abs(i % 2) * 0.07, 0.3)
      k.add(k.card, k.metal(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 6)), i * 0.42, -1.5, 0.3)
    }
    const hs = new THREE.Shape()
    hs.moveTo(0, -0.12)
    hs.bezierCurveTo(-0.24, 0.06, -0.1, 0.2, 0, 0.08)
    hs.bezierCurveTo(0.1, 0.2, 0.24, 0.06, 0, -0.12)
    const hearts = [0, 1, 2].map(() => k.add(k.still, k.glow(k.ext(hs, 0.04, 0.01)), 0, 0, 0))
    return {
      shape: home(1.34, 1.42, 1.62, 0.62),
      r: 1.62,
      update: (t) =>
        hearts.forEach((h, i) => {
          const q = (t * 0.22 + i / 3) % 1
          h.position.set(1.0 + sin(t + i * 2) * 0.14, 2.35 + q * 0.75, -0.1)
          h.scale.setScalar(0.4 + q * 0.8 - max(0, q - 0.8) * 5)
        }),
    }
  },

  // milled plate: hex bolts, a knurled bezel turning a notch at a time, two gears in mesh
  machined(k) {
    k.add(k.card, k.metal(k.ext(hole(cut(3.5, 3.5, 0.34), disc(1.5)), 0.2, 0.03), 2), 0, 0, -0.1)
    for (const a of [1, -1])
      for (const b of [1, -1]) {
        k.add(k.card, k.metal(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 6).rotateX(PI / 2)), a * 1.46, b * 1.46, 0.18)
        k.add(k.card, k.dark(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 6).rotateX(PI / 2)), a * 1.46, b * 1.46, 0.19)
      }
    const gear = (r: number, n: number, w: number) =>
      k.ext(
        hole(
          poly(
            around(n * 4, (a, i) => {
              const q = i % 4 < 2 ? r + w : r
              return [cos(a) * q, sin(a) * q]
            }),
          ),
          disc(r * 0.45),
        ),
        0.14,
        0.02,
      )
    const bez = k.add(
        k.card,
        k.metal(
          k.ext(
            hole(
              poly(
                around(120, (a, i) => {
                  const q = i % 2 ? 1.63 : 1.58
                  return [cos(a) * q, sin(a) * q]
                }),
              ),
              disc(1.42),
            ),
            0.18,
            0.02,
          ),
        ),
        0,
        0,
        0.04,
      ),
      g1 = k.add(k.still, k.metal(gear(0.46, 12, 0.11)), 2.28, 1.0, -0.2),
      g2 = k.add(k.still, k.metal(gear(0.3, 8, 0.11), 2), 2.28 + 0.1, 0.12, -0.2)
    return {
      shape: disc(1.42),
      r: 1.42,
      back: disc(1.5),
      update: (t) => {
        const st = Math.floor(t) + min(1, (t % 1) * 5)
        bez.rotation.z = st * 0.1047
        g1.rotation.z = t * 0.5
        g2.rotation.z = -t * 0.75 + 0.2
      },
    }
  },

  // a specimen under the microscope: cross hairs, tick marks, a moving caliper
  'deep-lab'(k) {
    k.add(k.card, k.metal(new THREE.TorusGeometry(1.48, 0.035, 8, 90), 2), 0, 0, 0)
    const sc = new THREE.Group()
    around(72, (a, i) => {
      const l = i % 6 ? 0.09 : 0.2,
        m = k.glow(new THREE.PlaneGeometry(0.018, l), i % 6 ? 2 : 1)
      m.position.set(cos(a) * (1.72 + l / 2), sin(a) * (1.72 + l / 2), 0)
      m.rotation.z = a - PI / 2
      sc.add(m)
    })
    k.card.add(sc)
    for (let q = 0; q < 4; q++) {
      const g = k.add(k.card, k.glow(new THREE.PlaneGeometry(0.5, 0.022)), cos((q * PI) / 2) * 2.3, sin((q * PI) / 2) * 2.3, 0)
      g.rotation.z = (q * PI) / 2
    }
    for (const a of [1, -1])
      for (const b of [1, -1]) {
        const g = k.add(
          k.still,
          k.glow(
            k.ext(
              poly([
                [0, 0],
                [0.45, 0],
                [0.45, -0.03],
                [0.03, -0.03],
                [0.03, -0.45],
                [0, -0.45],
              ]),
              0.01,
              0,
            ),
            2,
          ),
          a * 2.5,
          b * 2.25,
          0,
        )
        g.scale.set(-a, b, 1)
      }
    const arm = new THREE.Group()
    arm.add(
      k.glow(
        k.ext(
          poly(
            [
              [1.98, -0.07],
              [2.2, 0],
              [1.98, 0.07],
            ].map(([x, y]) => [4.1 - x, y]),
          ),
          0.01,
          0,
        ),
      ),
    )
    k.card.add(arm)
    return {
      shape: disc(1.45),
      r: 1.45,
      back: disc(1.48),
      update: (t) => {
        sc.rotation.z = t * 0.04
        arm.rotation.z = 1.2 * sin(t * 0.5) + 0.6
      },
    }
  },

  // a gig poster: marquee bulbs chasing round it, a star burst in the corner
  'neon-poster'(k) {
    k.add(k.card, k.dark(k.ext(box(3.15, 3.4, 0.08), 0.12, 0.02)), 0, 0, -0.14)
    const bulbs: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = []
    const P: Point[] = []
    for (let i = 0; i < 9; i++) P.push([-1.44 + i * 0.36, 1.58], [1.44 - i * 0.36, -1.58])
    for (let i = 1; i < 9; i++) P.push([1.46, 1.58 - i * 0.351], [-1.46, -1.58 + i * 0.351])
    P.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0])).forEach(([x, y], i) => {
      const m = k.add(k.card, k.glow(new THREE.SphereGeometry(0.065, 12, 10), i % 2 ? 2 : 1), x, y, 0.06)
      bulbs.push(m)
    })
    const star = k.add(
      k.card,
      k.glow(
        k.ext(
          poly(
            around(24, (a, i) => {
              const r = i % 2 ? 0.3 : 0.5
              return [cos(a) * r, sin(a) * r]
            }),
          ),
          0.06,
          0.01,
        ),
      ),
      1.5,
      1.6,
      0.16,
    )
    k.add(k.card, k.glow(k.tube(box(3.45, 3.7, 0.14), 0.025)), 0, 0, -0.06)
    return {
      shape: box(2.62, 2.86, 0.04),
      r: 1.43,
      back: false,
      update: (t) => {
        const s = Math.floor(t * 6)
        bulbs.forEach((b, i) => b.scale.setScalar((i + s) % 4 ? 0.75 : 1.35))
        star.rotation.z = t * 0.5
      },
    }
  },

  // a terminal window: title bar, three buttons, a prompt that types
  'neon-terminal'(k) {
    k.add(k.card, k.dark(k.ext(box(3.2, 3.7, 0.12), 0.1, 0.02)), 0, 0, -0.14)
    k.add(k.card, k.glow(k.tube(box(3.2, 3.7, 0.12), 0.018)), 0, 0, -0.02)
    k.add(k.card, k.glow(new THREE.PlaneGeometry(3.16, 0.016)), 0, 1.5, 0.01)
    for (let i = 0; i < 3; i++) k.add(k.card, k.glow(new THREE.CircleGeometry(0.065, 18), i ? 2 : 1), -1.4 + i * 0.22, 1.67, 0.02)
    k.add(
      k.card,
      k.glow(
        k.ext(
          poly([
            [0, 0.09],
            [0.1, 0],
            [0, -0.09],
            [0.03, 0],
          ]),
          0.01,
          0,
        ),
      ),
      -1.42,
      -1.62,
      0.02,
    )
    const typed = Array.from({ length: 13 }, (_, i) =>
        k.add(k.card, k.glow(new THREE.PlaneGeometry(0.1, 0.1), 2), -1.2 + i * 0.15, -1.62, 0.02),
      ),
      cur = k.add(k.card, k.glow(new THREE.PlaneGeometry(0.1, 0.17)), 0, -1.62, 0.03)
    return {
      shape: box(2.86, 2.86, 0.02),
      r: 1.43,
      back: false,
      update: (t) => {
        const n = min(13, Math.floor((t * 4) % 22))
        typed.forEach((m, i) => {
          m.visible = i < n
          m.scale.set(1, 0.5 + rnd(i) * 0.8, 1)
        })
        cur.position.x = -1.2 + n * 0.15
        cur.visible = (t * 2) % 1 < 0.6
      },
    }
  },

  // a planet's view: big arcs at different tilts, each carrying a moon
  orbit(k) {
    k.add(k.card, k.metal(new THREE.TorusGeometry(1.5, 0.09, 14, 90)), 0, 0, -0.02)
    const a = k.orbits(
      [
        [2.0, 1.2, 0.25],
        [2.35, 1.32, -0.3],
        [2.7, 1.12, 0.1],
      ],
      'moons',
    )
    return { shape: disc(1.45), r: 1.45, back: disc(1.5), update: a }
  },

  // three panes of frosted glass, sliding a little against each other
  frosted(k) {
    const panes = [
      [0.34, -0.3, -0.5],
      [-0.3, 0.26, -0.36],
    ].map(([x, y, z], i) => {
      const m = k.add(k.still, k.part(k.ext(box(2.9, 2.9, 0.75), 0.05, 0.02)), x, y, z)
      m.userData = { x, y, i }
      return m
    })
    k.add(k.card, k.part(k.ext(hole(box(3.0, 3.0, 0.8), box(2.62, 2.62, 0.64)), 0.1, 0.04)), 0, 0, -0.02)
    const dots = [0, 1].map((i) =>
      k.add(k.still, k.glow(new THREE.SphereGeometry(i ? 0.2 : 0.3, 26, 18)), i ? 1.95 : -1.9, i ? 1.5 : -1.35, i ? 0.3 : -0.8),
    )
    return {
      shape: box(2.64, 2.64, 0.64),
      r: 1.32,
      back: box(2.8, 2.8, 0.7),
      update: (t) => {
        panes.forEach((m) => {
          m.position.x = m.userData.x * (1 + 0.35 * sin(t * 0.7 + m.userData.i * 2))
          m.position.y = m.userData.y * (1 + 0.35 * cos(t * 0.6 + m.userData.i))
        })
        dots.forEach((m, i) => {
          m.position.y = (i ? 1.5 : -1.35) + 0.16 * sin(t + i * 3)
        })
      },
    }
  },

  // rolled clay: a lumpy ring pressed by thumbs, balls and a flower stuck on
  clay(k) {
    const g = new THREE.TorusGeometry(1.62, 0.24, 20, 90),
      p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        a = Math.atan2(y, x),
        q = 1 + 0.035 * sin(a * 9) + 0.02 * sin(a * 17 + 1)
      p.setXYZ(i, x * q, y * q, p.getZ(i) * (1 + 0.12 * sin(a * 11)))
    }
    g.computeVertexNormals()
    k.add(k.card, k.matte(g), 0, 0, 0)
    const balls = [
      [-1.6, 1.35, 0.3],
      [1.75, -1.1, 0.24],
      [1.95, -0.62, 0.15],
      [-1.95, 0.85, 0.15],
    ].map(([x, y, r], i) => k.add(k.card, k.matte(new THREE.SphereGeometry(r, 24, 18), i % 2 ? 1 : 2), x, y, 0.15))
    const fl = new THREE.Group()
    around(6, (a) => {
      const m = k.matte(new THREE.SphereGeometry(0.15, 18, 14), 2)
      m.position.set(cos(a) * 0.21, sin(a) * 0.21, 0)
      m.scale.z = 0.6
      fl.add(m)
    })
    const c = k.matte(new THREE.SphereGeometry(0.13, 18, 14))
    c.position.z = 0.07
    fl.add(c)
    fl.position.set(1.3, 1.35, 0.24)
    k.card.add(fl)
    return {
      shape: disc(1.5),
      r: 1.5,
      back: disc(1.5),
      update: (t) => {
        balls.forEach((b, i) => {
          const s = 1 + 0.07 * sin(t * 2.4 + i * 1.6)
          b.scale.set(s, 2 - s, s)
        })
        fl.rotation.z = 0.25 * sin(t * 0.9)
      },
    }
  },

  // cut paper: a hard shadow, fat outline, loose shapes bouncing around it
  'pop-block'(k) {
    k.add(k.card, k.solidMesh(k.ext(box(3.0, 3.0, 0.1), 0.02, 0), 1), 0.24, -0.24, -0.3)
    k.add(k.card, k.solidMesh(k.ext(hole(box(3.0, 3.0, 0.1), box(2.7, 2.7, 0.04)), 0.12, 0), 2), 0, 0, -0.03)
    const bits = (
      [
        [
          k.ext(
            poly([
              [-0.3, -0.25],
              [0.3, -0.25],
              [0, 0.3],
            ]),
            0.08,
            0,
          ),
          -1.95,
          1.35,
          1,
        ],
        [k.ext(ring(0.13, 0.27), 0.08, 0), 2.05, 1.3, 2],
        [k.ext(box(0.42, 0.42, 0.02), 0.08, 0), 2.0, -1.5, 1],
        [
          k.ext(
            poly([
              [-0.42, 0],
              [-0.21, 0.2],
              [0, 0],
              [0.21, 0.2],
              [0.42, 0],
              [0.42, -0.12],
              [0.21, 0.08],
              [0, -0.12],
              [-0.21, 0.08],
              [-0.42, -0.12],
            ]),
            0.08,
            0,
          ),
          -2.0,
          -1.3,
          2,
        ],
      ] as [THREE.BufferGeometry, number, number, Tone][]
    ).map(([g, x, y, c]) => {
      const m = k.add(k.still, k.solidMesh(g, c), x, y, 0.1)
      m.userData = { y }
      return m
    })
    return {
      shape: box(2.72, 2.72, 0.04),
      r: 1.36,
      back: false,
      update: (t) =>
        bits.forEach((b, i) => {
          b.rotation.z = 0.35 * sin(t * 1.3 + i * 1.8)
          b.position.y = b.userData.y + abs(sin(t * 1.9 + i)) * 0.18
        }),
    }
  },

  // a boiler-room porthole: rivets, a gear train behind, a pressure gauge
  'brass-works'(k) {
    const gear = (r: number, n: number) =>
      k.ext(
        hole(
          poly(
            around(n * 4, (a, i) => {
              const q = i % 4 < 2 ? r + 0.13 : r
              return [cos(a) * q, sin(a) * q]
            }),
          ),
          disc(r * 0.62),
        ),
        0.14,
        0.02,
      )
    k.add(k.card, k.metal(k.ext(ring(1.4, 1.74), 0.2, 0.05)), 0, 0, 0)
    around(16, (a) => k.add(k.card, k.metal(new THREE.SphereGeometry(0.065, 12, 10), 2), cos(a) * 1.57, sin(a) * 1.57, 0.2))
    const g = [
      [1.9, 20, 0, 0, -0.4, 1],
      [0.55, 9, 2.28, 1.2, -0.3, 2],
      [0.42, 7, -2.2, -1.15, -0.3, 2],
    ].map(([r, n, x, y, z, c]) => k.add(k.still, k.metal(gear(r, n), c), x, y, z))
    const ga = new THREE.Group()
    ga.add(k.metal(new THREE.TorusGeometry(0.34, 0.05, 10, 40)), k.dark(new THREE.CircleGeometry(0.33, 30)))
    const nd = k.glow(
      k.ext(
        poly([
          [-0.02, -0.05],
          [0.02, -0.05],
          [0.008, 0.27],
          [-0.008, 0.27],
        ]),
        0.01,
        0,
      ),
    )
    nd.position.z = 0.05
    ga.add(nd)
    ga.position.set(-1.55, 1.6, 0.25)
    k.card.add(ga)
    return {
      shape: disc(1.4),
      r: 1.4,
      back: disc(1.46),
      update: (t) => {
        g[0].rotation.z = t * 0.16
        g[1].rotation.z = -t * 0.5
        g[2].rotation.z = -t * 0.66
        nd.rotation.z = 0.5 + 0.9 * sin(t * 0.8) + 0.05 * sin(t * 21)
      },
    }
  },
}

/** Builds the frame of a theme. mats: { edge, solid, alt, metal, metal2, dark, matte, matte2 } from SectionIcon.vue */
export function portraitFrame(id: string, mats: FrameMaterials, part: PartMaker): PortraitFrame {
  const k = makeKit(mats, part)
  const f = (FRAMES[id] || FRAMES.monochrome!)(k)
  return { ...f, card: k.card, still: k.still }
}

/** What the frames are made with. */
function makeKit(mats: FrameMaterials, part: PartMaker) {
  const k = {
    card: new THREE.Group(),
    still: new THREE.Group(),
    last: null as THREE.Object3D | null,
    ext: (shape: THREE.Shape, depth = 0.12, bevel = 0.04) => {
      const g = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        curveSegments: 32,
      })
      g.translate(0, 0, -depth / 2)
      return g
    },
    tube: (shape: THREE.Shape, r: number) =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          shape
            .getSpacedPoints(160)
            .slice(0, -1)
            .map((p) => new THREE.Vector3(p.x, p.y, 0)),
          true,
          'catmullrom',
          0,
        ),
        320,
        r,
        7,
        true,
      ),
    part: (g: THREE.BufferGeometry) => part(g, 25),
    metal: (g: THREE.BufferGeometry, c: Tone = 1) => new THREE.Mesh(g, c === 2 ? mats.metal2 : mats.metal),
    matte: (g: THREE.BufferGeometry, c: Tone = 1) => new THREE.Mesh(g, c === 2 ? mats.matte2 : mats.matte),
    dark: (g: THREE.BufferGeometry) => new THREE.Mesh(g, mats.dark),
    glow: (g: THREE.BufferGeometry, c: Tone = 1) => new THREE.Mesh(g, c === 2 ? mats.alt : mats.solid),
    solidMesh: (g: THREE.BufferGeometry, c: Tone = 1) => new THREE.Mesh(g, c === 2 ? mats.alt : mats.solid),
    line: (pts: (Point | Place)[]) =>
      new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z))), mats.edge),
    points: (p: Float32Array, size: number) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(p, 3))
      const m = new THREE.Points(g, mats.dust.clone())
      m.material.size = size
      m.material.color = mats.solid.color
      m.frustumCulled = false
      return m
    },
    // a glowing picture: the fragment shader gets `p` (place), `t` (time), `c1` (accent) and `night`
    shader: (g: THREE.BufferGeometry, frag: string) => {
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          uniforms: { t: { value: 0 }, c1: { value: mats.solid.color.clone() }, night: { value: mats.night ? 1 : 0 } },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: mats.night ? THREE.AdditiveBlending : THREE.NormalBlending,
          vertexShader:
            'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: frag,
        }),
      )
      m.renderOrder = 3
      return m
    },
    night: mats.night,
    mat: (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ envMapIntensity: 0.35, ...o }),
    add: <T extends THREE.Object3D>(to: THREE.Object3D, m: T, x = 0, y = 0, z = 0) => {
      m.position.set(x, y, z)
      to.add(m)
      k.last = m
      return m
    },
    // orbits: [[radius, tilt x, tilt]]; 'flat' spins them like petals of an atom, 'moons' gives each its own size of ball
    orbits: (list: Place[], kind = '') => {
      const os = list.map(([r, x, y], i) => {
        const o = new THREE.Group(),
          w = kind ? new THREE.Group() : null
        o.add(k.line(around(110, (a) => [cos(a) * r, sin(a) * r])))
        const b =
          kind === 'moons'
            ? k.metal(new THREE.SphereGeometry([0.1, 0.17, 0.13][i], 20, 14), i % 2 ? 2 : 1)
            : k.glow(new THREE.SphereGeometry(0.095, 16, 12), i % 2 ? 2 : 1)
        o.add(b)
        if (kind === 'flat') {
          o.rotation.x = x
          w!.add(o)
          w!.rotation.z = y
        } else o.rotation.set(x, y, 0)
        k.still.add(w && kind === 'flat' ? w : o)
        return [b, r, i] as const
      })
      return (t: number) =>
        os.forEach(([b, r, i]) => {
          const a = t * (0.85 + i * 0.3) + i * 2.1
          b.position.set(cos(a) * r, sin(a) * r, 0)
        })
    },
  }
  return k
}
type PortraitKit = ReturnType<typeof makeKit>
