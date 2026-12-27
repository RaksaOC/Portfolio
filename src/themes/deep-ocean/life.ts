// The animals of the Deep Ocean theme: smooth bodies built and coloured in code, and moved in the shader.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rand, dotTexture } from '../shared/scene/kit'
import type { Vec3 } from '../../models/geometry'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

/** Let a material's vertices move: `body` is GLSL that changes `transformed` (time = uTime). */
export function moving(mat: THREE.MeshPhongMaterial, time: { value: number }, body: string, key: string) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = time
    s.vertexShader = `uniform float uTime;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n${body}`)
  }
  mat.customProgramCacheKey = () => key
  return mat
}

// ---------------------------------------------------------------- building bodies
/**
 * A smooth body along +Z. `stations`: [z, half width, height above, depth below, centre x, centre y], tail to nose.
 * The ring closes on itself, so there is no seam in the light.
 */
function loft(stations: number[][], rings = 28, around = 16) {
  const curve = new THREE.CubicInterpolant(
    stations.map((_, i) => i),
    stations.flatMap((s) => [s[0], s[1], s[2], s[3], s[4] ?? 0, s[5] ?? 0]),
    6,
  )
  const pos = [],
    idx = []
  for (let i = 0; i <= rings; i++) {
    const [z, w, up, down, cx, cy] = curve.evaluate((i / rings) * (stations.length - 1))
    for (let k = 0; k < around; k++) {
      const c = Math.cos((k / around) * Math.PI * 2),
        s = Math.sin((k / around) * Math.PI * 2)
      pos.push(cx + s * Math.max(w, 1e-4), cy + c * Math.max(c > 0 ? up : down, 1e-4), z)
      if (i < rings) {
        const p = i * around + k,
          q = i * around + ((k + 1) % around)
        idx.push(p, p + around, q, q, p + around, q + around)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}
/** A fin or wing reaching out to one side (±1 = ±X). `stations`: [reach, half chord, thickness, swept back by, raised by] */
const wing = (stations: number[][], side = 1, rings = 14, around = 10) =>
  loft(
    stations.map(([r, chord, t, back = 0, up = 0]) => [r, chord, t, t, back * side, up]),
    rings,
    around,
  ).rotateY((side * Math.PI) / 2)
const upright = (stations: number[][], ...size: number[]) => wing(stations, 1, ...size).rotateZ(Math.PI / 2) // the same fin, standing up

/** Colour a body by place: paint(geometry, (x, y, z, colour) => …) */
function paint(geo: THREE.BufferGeometry, fn: (x: number, y: number, z: number, c: THREE.Color) => void) {
  if (geo.attributes.uv) geo.deleteAttribute('uv')
  const p = geo.attributes.position,
    col = new Float32Array(p.count * 3),
    c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    fn(p.getX(i), p.getY(i), p.getZ(i), c)
    col.set([c.r, c.g, c.b], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return geo
}
const plain = (geo: THREE.BufferGeometry, color: number | THREE.Color) => paint(geo, (x, y, z, c) => c.set(color))
const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
} // a may be above b
const ball = (r: number, x: number, y: number, z: number, color: THREE.Color | number, detail = 10) =>
  plain(new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7)).translate(x, y, z), color)
/** Dark back, pale belly: the way nearly everything in open water is coloured. */
const countershade = (
  geo: THREE.BufferGeometry,
  back: THREE.Color | number,
  belly: THREE.Color | number,
  from: number,
  to: number,
  mark?: (x: number, y: number, z: number, c: THREE.Color) => void,
) => {
  const a = new THREE.Color(back),
    b = new THREE.Color(belly)
  return paint(geo, (x, y, z, c) => {
    c.copy(b).lerp(a, smooth(y, from, to))
    mark?.(x, y, z, c)
  })
}
const wet = (extra?: { emissive?: number; emissiveIntensity?: number; shininess?: number; specular?: number }) =>
  new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 34, specular: 0x33434d, ...extra })

// fish pointing to +Z, 1 long; their colour comes from the school, these only shade and mark it
const grey = (k: number) => new THREE.Color(k, k, k)
const tiny = (stations: number[][]) => upright(stations, 5, 6) // there are hundreds of fish
const FISH: Record<string, () => THREE.BufferGeometry[]> = {
  // tall and flat, with a pale band: the reef fish
  reef() {
    const body = countershade(
      loft(
        [
          [-0.5, 0.012, 0.05, 0.05],
          [-0.4, 0.028, 0.075, 0.075],
          [-0.2, 0.07, 0.24, 0.24],
          [0.06, 0.1, 0.31, 0.31],
          [0.28, 0.095, 0.24, 0.25],
          [0.44, 0.055, 0.11, 0.13],
          [0.5, 0.008, 0.02, 0.03],
        ],
        18,
        12,
      ),
      grey(0.62),
      grey(1.12),
      -0.16,
      0.22,
      (x, y, z, c) => {
        const band = Math.max(smooth(Math.abs(z - 0.22), 0.045, 0), smooth(Math.abs(z + 0.16), 0.05, 0))
        c.lerp(new THREE.Color(1.5, 1.5, 1.5), band * 0.75)
      },
    )
    const fins = [
      tiny([
        [0.2, 0.2, 0.012, 0.08],
        [0.34, 0.16, 0.01, 0.14],
        [0.43, 0.05, 0.004, 0.26],
      ]),
      tiny([
        [0.2, 0.12, 0.012, 0.12],
        [0.34, 0.09, 0.008, 0.2],
        [0.41, 0.03, 0.004, 0.28],
      ]).rotateZ(Math.PI),
      tiny([
        [-0.02, 0.05, 0.012, 0.5],
        [0.12, 0.09, 0.008, 0.58],
        [0.25, 0.035, 0.004, 0.7],
      ]),
      tiny([
        [-0.02, 0.05, 0.012, 0.5],
        [0.12, 0.09, 0.008, 0.58],
        [0.25, 0.035, 0.004, 0.7],
      ]).rotateZ(Math.PI),
    ]
    return [body, ...fins.map((f) => plain(f, grey(0.78)))]
  },
  // long and silver, with a forked tail: the shoals of open water
  open() {
    const body = countershade(
      loft(
        [
          [-0.5, 0.01, 0.028, 0.028],
          [-0.38, 0.022, 0.04, 0.04],
          [-0.15, 0.06, 0.1, 0.115],
          [0.12, 0.078, 0.135, 0.15],
          [0.34, 0.066, 0.105, 0.12],
          [0.46, 0.035, 0.05, 0.06],
          [0.5, 0.006, 0.012, 0.016],
        ],
        18,
        10,
      ),
      grey(0.5),
      grey(1.25),
      -0.02,
      0.09,
      (x, y, z, c) => {
        c.lerp(new THREE.Color(1.5, 1.5, 1.5), smooth(Math.abs(y - 0.025), 0.022, 0) * 0.45)
      },
    )
    const fork = [
      [-0.01, 0.03, 0.01, 0.48],
      [0.1, 0.05, 0.007, 0.57],
      [0.23, 0.014, 0.003, 0.7],
    ]
    const fins = [
      tiny(fork),
      tiny(fork).rotateZ(Math.PI),
      tiny([
        [0.09, 0.09, 0.01, 0.02],
        [0.17, 0.05, 0.006, 0.08],
        [0.22, 0.014, 0.003, 0.13],
      ]),
      tiny([
        [0.08, 0.06, 0.01, 0.2],
        [0.15, 0.035, 0.006, 0.24],
        [0.18, 0.012, 0.003, 0.28],
      ]).rotateZ(Math.PI),
    ]
    return [body, ...fins.map((f) => plain(f, grey(0.62)))]
  },
}
function fishGeometry(kind: string) {
  const parts = FISH[kind]()
  const reef = kind === 'reef',
    y = reef ? 0.05 : 0.02,
    x = reef ? 0.062 : 0.048,
    z = reef ? 0.37 : 0.385
  for (const s of [1, -1]) {
    parts.push(
      ball(reef ? 0.036 : 0.026, s * x, y, z, grey(1.4), 6),
      ball(reef ? 0.024 : 0.018, s * (x + 0.016), y, z + 0.006, grey(0.02), 5),
    )
    parts.push(
      plain(
        wing(
          [
            [0, 0.035, 0.01, 0],
            [0.1, 0.045, 0.006, 0.07],
            [0.17, 0.012, 0.003, 0.14],
          ],
          s,
          4,
          6,
        )
          .rotateZ(-s * 0.7)
          .translate(s * x, -0.03, 0.2),
        grey(0.8),
      ),
    )
  }
  return mergeGeometries(parts)
}

/** Schools of fish following their own loops. Each: { n, kind, size, colors, at: [x, y, z], loop: [rx, ry, rz], speed, spread } */
export function fishSchools(
  list: {
    n: number
    kind?: string
    size: number
    colors: string[]
    at: number[]
    loop: number[]
    speed: number
    spread: number
    glow?: number
  }[],
  time: { value: number },
) {
  const shapes: Record<string, THREE.BufferGeometry> = { reef: fishGeometry('reef'), open: fishGeometry('open') }
  const group = new THREE.Group()
  const o = new THREE.Object3D(),
    c = new THREE.Color(),
    p = V(),
    q = V()
  const schools = list.map((s) => {
    const mat = moving(
      wet({ emissive: s.glow ?? 0x000000, emissiveIntensity: s.glow ? 0.9 : 0 }),
      time,
      'transformed.x += sin(uTime * 9. + instanceMatrix[3][0] * .6 + position.z * 4.) * .13 * smoothstep(.35, -.7, position.z);',
      'fish',
    )
    const mesh = new THREE.InstancedMesh(shapes[s.kind ?? 'open'], mat, s.n)
    mesh.frustumCulled = false
    const fish = Array.from({ length: s.n }, (_, i) => {
      mesh.setColorAt(i, c.set(s.colors[i % s.colors.length]).multiplyScalar(rand(0.8, 1.15)))
      const d = V()
        .randomDirection()
        .multiplyScalar(Math.cbrt(Math.random()) * s.spread)
      return { d: [d.x, d.y * 0.5, d.z], lag: rand(-0.12, 0.12), k: rand(0.75, 1.25), w: rand(0.5, 1.4), ph: rand(0, 6) }
    })
    group.add(mesh)
    return { ...s, mesh, fish, ph: rand(0, 6) }
  })
  const path = (
    s: {
      mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshPhongMaterial>
      fish: { d: number[]; lag: number; k: number; w: number; ph: number }[]
      ph: number
      n: number
      kind?: string
      size: number
      colors: string[]
      at: number[]
      loop: number[]
      speed: number
      spread: number
      glow?: number
    },
    a: number,
    out: THREE.Vector3,
  ) => out.set(s.at[0] + Math.cos(a) * s.loop[0], s.at[1] + Math.sin(a * 2 + s.ph) * s.loop[1], s.at[2] + Math.sin(a) * s.loop[2])
  return {
    group,
    update(t: number, seen: (at: number, margin: number) => boolean) {
      for (const s of schools) {
        if (!(s.mesh.visible = seen(s.at[1], 130))) continue
        s.fish.forEach((f, i) => {
          const a = t * s.speed + s.ph + f.lag
          path(s, a, p)
          path(s, a + 0.06 * Math.sign(s.speed), q)
          const x = Math.sin(t * f.w + f.ph) * 1.6,
            y = Math.cos(t * f.w * 0.8 + f.ph) * 1.1
          o.position.set(p.x + f.d[0] + x, p.y + f.d[1] + y, p.z + f.d[2])
          o.lookAt(q.x + f.d[0] + x, q.y + f.d[1] + y, q.z + f.d[2])
          o.scale.setScalar(s.size * f.k)
          o.updateMatrix()
          s.mesh.setMatrixAt(i, o.matrix)
        })
        s.mesh.instanceMatrix.needsUpdate = true
      }
    },
  }
}

const mesh = (g: THREE.BufferGeometry, m: THREE.MeshPhongMaterial | THREE.MeshBasicMaterial, p: Vec3 = [0, 0, 0]) => {
  const o = new THREE.Mesh(g, m)
  o.position.set(...p)
  return o
}

export function turtle() {
  const g = new THREE.Group()
  // the shell: scutes, dark in the middle and pale along the seams
  const seam = (x: number, z: number) => {
    const mid = Math.abs(x) < 0.27,
      u = mid ? x / 0.27 : (Math.abs(x) - 0.27) / 0.5,
      v = ((z + 1.2) / 0.46 + (mid ? 0 : 0.5)) % 1
    return Math.max(smooth(mid ? Math.abs(u) : 1 - Math.max(u, 0), 0.8, 1), smooth(Math.abs(v - 0.5) * 2, 0.8, 1))
  }
  const dark = new THREE.Color(0x4a3f1f),
    olive = new THREE.Color(0x7d7434),
    pale = new THREE.Color(0xcfc182)
  const shell = paint(
    loft(
      [
        [-1.16, 0.02, 0.02, 0.02],
        [-1.02, 0.3, 0.14, 0.05],
        [-0.6, 0.68, 0.36, 0.09],
        [0, 0.88, 0.5, 0.11],
        [0.55, 0.8, 0.42, 0.1],
        [0.92, 0.46, 0.2, 0.07],
        [1.04, 0.06, 0.03, 0.03],
      ],
      64,
      56,
    ),
    (x, y, z, c) => {
      c.copy(dark)
        .lerp(olive, 0.5 + 0.5 * Math.sin(x * 23 + Math.sin(z * 17) * 1.6) * Math.cos(z * 21))
        .lerp(pale, seam(x, z) * 0.7)
    },
  )
  const belly = plain(
    loft(
      [
        [-1.05, 0.05, 0.02, 0.03],
        [-0.5, 0.6, 0.03, 0.17],
        [0.2, 0.74, 0.03, 0.2],
        [0.95, 0.2, 0.03, 0.08],
      ],
      14,
      14,
    ),
    0xe2d8a6,
  )
  // head and neck: blotched skin, a blunt beak
  const blotch = (x: number, y: number, z: number, c: THREE.Color) => {
    c.set(0x7f9a5c).lerp(pale, smooth(Math.sin(x * 31 + z * 9) * Math.cos(z * 27 + y * 13), -0.1, -0.5) * 0.65)
  }
  const head = paint(
    loft(
      [
        [0.8, 0.2, 0.16, 0.16, 0, 0],
        [1.08, 0.18, 0.15, 0.15, 0, 0.04],
        [1.32, 0.24, 0.22, 0.19, 0, 0.1],
        [1.54, 0.19, 0.18, 0.15, 0, 0.09],
        [1.7, 0.08, 0.07, 0.09, 0, 0.05],
        [1.74, 0.01, 0.01, 0.02, 0, 0.03],
      ],
      24,
      18,
    ),
    blotch,
  )
  const parts = [
    shell,
    belly,
    head,
    paint(
      loft(
        [
          [-1.42, 0.01, 0.01, 0.01],
          [-1.0, 0.09, 0.06, 0.06],
        ],
        4,
        8,
      ),
      blotch,
    ),
  ]
  for (const s of [1, -1]) parts.push(ball(0.05, s * 0.19, 0.17, 1.46, 0x0c0d08))
  const skin = wet({ shininess: 22 })
  g.add(mesh(mergeGeometries(parts), skin))
  const FRONT = [
    [0, 0.2, 0.07, 0],
    [0.45, 0.25, 0.055, 0.02],
    [1, 0.22, 0.035, 0.3],
    [1.5, 0.12, 0.02, 0.72],
    [1.78, 0.02, 0.008, 1.02],
  ]
  const BACK = [
    [0, 0.16, 0.06, 0],
    [0.35, 0.22, 0.04, 0.12],
    [0.66, 0.17, 0.02, 0.34],
    [0.82, 0.03, 0.008, 0.5],
  ]
  const flip = (x: number, z: number, form: number[][]) => {
    const p = new THREE.Group()
    p.position.set(x, 0, z)
    p.add(mesh(paint(wing(form, Math.sign(x), 18), blotch), skin))
    g.add(p)
    return p
  }
  const f = [flip(0.62, 0.62, FRONT), flip(-0.62, 0.62, FRONT), flip(0.5, -0.8, BACK), flip(-0.5, -0.8, BACK)]
  g.userData.swim = (t: number) => {
    f.forEach((p, i) => {
      const s = i % 2 ? -1 : 1
      p.rotation.z = s * Math.sin(t * 1.7 + (i > 1 ? 1 : 0)) * (i > 1 ? 0.25 : 0.5)
      p.rotation.y = s * (0.12 + Math.cos(t * 1.7) * 0.2)
    })
  }
  return g
}

export function manta(time: { value: number }) {
  const wave = 'float w = abs(position.x) / 3.1; transformed.y += sin(uTime * 1.3 - w * 1.5) * w * w * 1.35;'
  const back = new THREE.Color(0x24405a),
    belly = new THREE.Color(0xd3e0e6),
    patch = new THREE.Color(0x8fb0c4)
  // one skin from wing tip to wing tip: broad at the shoulders, swept to a point
  const span = [],
    N = 12
  for (let i = -N; i <= N; i++) {
    const x = (i / N) * 3.1,
      a = Math.abs(i / N)
    const chord = 0.03 + 1.02 * (1 - a) ** 0.78 * (1 - 0.18 * Math.sin(a * Math.PI)),
      t = 0.3 * (1 - a) ** 1.15 + 0.012
    span.push([x, chord, t, t * 0.8, -(a ** 1.5) * -0.95 + a * 0.05])
  }
  const body = loft(span, 72, 26).rotateY(Math.PI / 2)
  paint(body, (x, y, z, c) => {
    const a = Math.abs(x)
    c.copy(back).lerp(belly, smooth(-y, 0.0, 0.05))
    if (y > 0)
      c.lerp(patch, smooth(Math.abs(z - 0.52 + a * 0.55), 0.34, 0.1) * smooth(a, 0.18, 0.4) * smooth(a, 1.5, 0.8) * 0.8) // the pale shoulders
    else if (a > 0.16 && a < 0.5 && z > -0.05 && z < 0.5 && Math.sin(z * 58) > 0.5) c.multiplyScalar(0.35) // gill slits
  })
  const parts = [
    body,
    plain(
      loft(
        [
          [-3.7, 0.004, 0.004, 0.004],
          [-2, 0.02, 0.02, 0.02],
          [-0.8, 0.06, 0.06, 0.05],
        ],
        14,
        7,
      ),
      0x1c3247,
    ),
    plain(
      upright([
        [0.05, 0.12, 0.02, 0.98],
        [0.2, 0.05, 0.01, 1.1],
        [0.25, 0.01, 0.004, 1.16],
      ]),
      0x24405a,
    ),
  ]
  for (const s of [1, -1])
    parts.push(
      countershade(
        loft(
          [
            [0.75, 0.1, 0.12, 0.12, s * 0.46, 0],
            [1.08, 0.06, 0.13, 0.14, s * 0.44, -0.02],
            [1.36, 0.035, 0.09, 0.12, s * 0.36, -0.07],
            [1.48, 0.01, 0.02, 0.03, s * 0.32, -0.1],
          ],
          12,
          10,
        ),
        0x24405a,
        0xb9ccd6,
        -0.1,
        0,
      ),
      ball(0.04, s * 0.56, 0.02, 0.86, 0x05070a),
    )
  const g = new THREE.Group()
  g.add(mesh(mergeGeometries(parts), moving(wet(), time, wave, 'manta')))
  return g
}

export function whale(time: { value: number }) {
  const a = new THREE.Color(0x2f4f66),
    b = new THREE.Color(0xc3d5dd)
  const body = loft(
    [
      [-1.36, 0.02, 0.03, 0.03, 0, 0.02],
      [-1.15, 0.075, 0.1, 0.09, 0, 0.02],
      [-0.85, 0.2, 0.22, 0.2, 0, 0.02],
      [-0.45, 0.4, 0.4, 0.38],
      [0, 0.52, 0.5, 0.54],
      [0.4, 0.52, 0.42, 0.56],
      [0.72, 0.42, 0.27, 0.45, 0, -0.02],
      [0.96, 0.22, 0.12, 0.22, 0, -0.06],
      [1.06, 0.03, 0.02, 0.04, 0, -0.08],
    ],
    72,
    72,
  )
  const p = body.attributes.position
  for (let i = 0; i < p.count; i++) {
    // pleats under the throat, cut into the skin
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = smooth(-y, 0.08, 0.3) * smooth(z, -0.25, 0.1) * smooth(z, 1, 0.85)
    const cut = 1 - k * 0.035 * (0.5 + 0.5 * Math.cos(Math.atan2(x, -y) * 24))
    p.setXY(i, x * cut, y * cut)
  }
  body.computeVertexNormals()
  paint(body, (x, y, z, c) => {
    const under = smooth(-y, 0.1, 0.32) * smooth(z, -0.7, -0.1),
      pleat = smooth(z, -0.25, 0.1) * (0.5 + 0.5 * Math.cos(Math.atan2(x, -y) * 24))
    c.copy(a)
      .lerp(b, under * (0.95 - pleat * 0.45))
      .multiplyScalar(0.94 + 0.09 * Math.sin(x * 19 + z * 13) * Math.sin(z * 23 + y * 11))
    if (z > 0.5) c.multiplyScalar(1 - 0.55 * smooth(Math.abs(y + 0.1 - (0.96 - z) * 0.1), 0.022, 0)) // the line of the mouth
  })
  const parts = [
    body,
    countershade(
      upright([
        [0.36, 0.15, 0.03, 0.56],
        [0.5, 0.08, 0.02, 0.68],
        [0.57, 0.015, 0.006, 0.8],
      ]),
      0x27435a,
      0x27435a,
      0,
      1,
    ),
  ]
  for (const s of [1, -1]) {
    parts.push(
      plain(
        wing(
          [
            [0, 0.07, 0.03, 1.2],
            [0.25, 0.13, 0.024, 1.27],
            [0.5, 0.08, 0.014, 1.4],
            [0.7, 0.01, 0.005, 1.56],
          ],
          s,
          16,
        ),
        0x27435a,
      ),
    )
    parts.push(
      countershade(
        wing(
          [
            [0, 0.1, 0.045, 0],
            [0.3, 0.12, 0.035, 0.1],
            [0.62, 0.08, 0.02, 0.3],
            [0.8, 0.012, 0.006, 0.48],
          ],
          s,
          16,
        ),
        0x27435a,
        0xb4c8d1,
        -0.02,
        0.01,
      )
        .rotateZ(-s * 0.5)
        .translate(s * 0.4, -0.24, 0.42),
    )
    parts.push(ball(0.022, s * 0.455, -0.12, 0.62, 0x07090b))
  }
  const g = new THREE.Group()
  g.add(
    mesh(
      mergeGeometries(parts),
      moving(
        wet({ shininess: 18, specular: 0x22303a }),
        time,
        'float k = smoothstep(.2, -1.5, position.z); transformed.y += sin(uTime * .8 + position.z * 1.2) * k * .22;',
        'whale',
      ),
    ),
  )
  return g
}

export function dolphin(time: { value: number }) {
  const parts = [
    countershade(
      loft(
        [
          [-1.0, 0.02, 0.035, 0.035],
          [-0.8, 0.045, 0.075, 0.07],
          [-0.45, 0.13, 0.17, 0.15],
          [-0.05, 0.225, 0.26, 0.25],
          [0.3, 0.225, 0.24, 0.25],
          [0.56, 0.18, 0.2, 0.2],
          [0.72, 0.11, 0.13, 0.12, 0, -0.01],
          [0.8, 0.052, 0.045, 0.055, 0, -0.05],
          [0.98, 0.038, 0.026, 0.034, 0, -0.06],
          [1.06, 0.008, 0.008, 0.01, 0, -0.06],
        ],
        44,
        22,
      ),
      0x56788f,
      0xe4eef2,
      -0.13,
      0.05,
    ),
    plain(
      upright([
        [0.2, 0.15, 0.025, 0.05],
        [0.33, 0.1, 0.017, 0.14],
        [0.44, 0.045, 0.01, 0.27],
        [0.48, 0.008, 0.004, 0.34],
      ]),
      0x4c6d84,
    ),
  ]
  for (const s of [1, -1]) {
    parts.push(
      plain(
        wing(
          [
            [0, 0.05, 0.02, 0.93],
            [0.14, 0.08, 0.015, 0.98],
            [0.28, 0.045, 0.008, 1.08],
            [0.36, 0.008, 0.003, 1.17],
          ],
          s,
          12,
        ),
        0x4c6d84,
      ),
    )
    parts.push(
      plain(
        wing(
          [
            [0, 0.075, 0.025, 0],
            [0.16, 0.07, 0.018, 0.08],
            [0.32, 0.035, 0.009, 0.2],
            [0.38, 0.008, 0.003, 0.27],
          ],
          s,
          12,
        )
          .rotateZ(-s * 0.65)
          .translate(s * 0.17, -0.13, 0.32),
        0x4c6d84,
      ),
    )
    parts.push(ball(0.017, s * 0.128, 0, 0.66, 0x0a0d10))
  }
  const g = new THREE.Group()
  g.add(
    mesh(
      mergeGeometries(parts),
      moving(
        wet({ shininess: 60, specular: 0x4d6470 }),
        time,
        'float k = smoothstep(.3, -1.2, position.z); transformed.y += sin(uTime * 5. + position.z * 2.) * k * .16;',
        'dolphin',
      ),
    ),
  )
  return g
}

/** Jellyfish: a glowing bell that pulses, with trailing arms. */
export function jelly(time: { value: number }, color: string, light: boolean) {
  const g = new THREE.Group()
  const uniforms = { uTime: time, color: { value: new THREE.Color(color) }, ph: { value: rand(0, 6) }, light: { value: light ? 1 : 0 } }
  const blending = light ? THREE.NormalBlending : THREE.AdditiveBlending
  const pulse = 'float s = sin(uTime * 1.5 + ph);'
  g.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending,
        vertexShader: `uniform float uTime, ph; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ ${pulse} vec3 p = position; float e = 1. - smoothstep(-.1, 1., p.y); p.xz *= 1. + s * .14 * e; p.y *= 1. - s * .10; vP = position; vec4 w = modelViewMatrix * vec4(p, 1.); vV = normalize(-w.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * w; }`,
        fragmentShader:
          'uniform vec3 color; uniform float light; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ float r = pow(1. - abs(dot(normalize(vN), vV)), 1.7); float a = atan(vP.z, vP.x); float rib = pow(.5 + .5 * cos(a * 12.), 10.) * smoothstep(1., .2, vP.y); float core = smoothstep(.75, .1, length(vP - vec3(0., .35, 0.))); float k = .13 + r * .75 + rib * .2 + core * .4; gl_FragColor = vec4(mix(color * (k + r * .3), color * .8, light), light > .5 ? k * .7 : k); }',
      }),
    ),
  )
  // the frilled arms under the bell: four ribbons, ruffled at the edges
  const ribbon = []
  for (let i = 0; i < 4; i++) {
    const r = new THREE.PlaneGeometry(0.34, 1.9, 6, 30).translate(0, -0.95, 0),
      a = r.attributes.position
    for (let k = 0; k < a.count; k++) {
      const x = a.getX(k),
        y = a.getY(k),
        e = 1 + y / 2.6
      a.setXYZ(k, x * e, y, Math.sin(y * 13 + i) * x * x * 2.4 * e)
    }
    ribbon.push(r.translate(0, 0.25, 0.14).rotateY((i * Math.PI) / 2))
  }
  g.add(
    new THREE.Mesh(
      mergeGeometries(ribbon),
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending,
        vertexShader:
          'uniform float uTime, ph; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; float k = clamp(-p.y, 0., 2.); p.x += sin(uTime * 1.3 + ph - k * 2.2) * k * .16; p.z += cos(uTime * 1.1 + ph - k * 1.8) * k * .14; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
        fragmentShader:
          'uniform vec3 color; uniform float light; varying vec2 vUv; void main(){ float e = abs(vUv.x * 2. - 1.); float k = (.10 + .42 * pow(e, 3.)) * smoothstep(0., .55, vUv.y); gl_FragColor = vec4(mix(color * (k + .1), color * .8, light), k); }',
      }),
    ),
  )
  const N = 15,
    K = 26
  const pos = new Float32Array(N * (K - 1) * 6),
    off = new Float32Array(N * (K - 1) * 2 * 2)
  let o = 0
  for (let i = 0; i < N; i++)
    for (let k = 0; k < K - 1; k++)
      for (const kk of [k, k + 1]) {
        const a = (i / N) * Math.PI * 2,
          r = i % 3 ? 0.86 : 0.5
        pos.set([Math.cos(a) * r, -0.12 - (kk / K) * (i % 3 ? 3.4 : 2.2), Math.sin(a) * r], o * 3)
        off.set([a, kk / K], o * 2)
        o++
      }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('off', new THREE.BufferAttribute(off, 2))
  g.add(
    new THREE.LineSegments(
      geo,
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending,
        vertexShader:
          'attribute vec2 off; uniform float uTime, ph; varying float vA; void main(){ vec3 p = position; float k = off.y; p.x += sin(uTime * 1.5 + ph - k * 5. + off.x) * k * .42; p.z += cos(uTime * 1.2 + ph - k * 4. + off.x * 2.) * k * .34; vA = 1. - k; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
        fragmentShader: 'uniform vec3 color; varying float vA; void main(){ gl_FragColor = vec4(color, vA * .75); }',
      }),
    ),
  )
  return g
}

export function angler() {
  const g = new THREE.Group()
  const skin = wet({ shininess: 20, specular: 0x1c1512, emissive: 0x120b08 })
  const hide = new THREE.Color(0x6b584c),
    under = new THREE.Color(0x3d2f2a)
  const rough = (geo: THREE.BufferGeometry, k: number) => {
    // warts and folds
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        b = 1 + k * (Math.sin(x * 11 + z * 7) * Math.cos(y * 12 + z * 5) + 0.5 * Math.sin(x * 23) * Math.sin(y * 21 + z * 19))
      p.setXY(i, x * b, y * b)
    }
    geo.computeVertexNormals()
    return paint(geo, (x, y, z, c) =>
      c
        .copy(under)
        .lerp(hide, smooth(y, -0.5, 0.5))
        .multiplyScalar(0.85 + 0.3 * Math.sin(x * 17 + z * 9) * Math.sin(y * 15)),
    )
  }
  // the head closes over an open mouth; the lower jaw hangs in front of it
  const parts = [
    rough(
      loft(
        [
          [-1.5, 0.05, 0.12, 0.12],
          [-1.2, 0.18, 0.28, 0.26],
          [-0.6, 0.55, 0.68, 0.62],
          [0, 0.82, 0.95, 0.85],
          [0.5, 0.86, 0.92, 0.72, 0, 0.02],
          [0.86, 0.72, 0.62, 0.2, 0, 0.12],
          [1.04, 0.42, 0.26, 0.05, 0, 0.2],
          [1.08, 0.05, 0.03, 0.02, 0, 0.22],
        ],
        44,
        36,
      ),
      0.035,
    ),
    rough(
      loft(
        [
          [0.2, 0.7, 0.05, 0.3, 0, -0.56],
          [0.7, 0.74, 0.04, 0.24, 0, -0.5],
          [1.1, 0.58, 0.05, 0.17, 0, -0.4],
          [1.34, 0.26, 0.06, 0.1, 0, -0.32],
          [1.4, 0.03, 0.02, 0.02, 0, -0.3],
        ],
        20,
        24,
      ),
      0.03,
    ),
    plain(new THREE.SphereGeometry(0.6, 18, 12).scale(1.06, 0.62, 0.95).translate(0, -0.16, 0.5), 0x140504),
  ]
  for (const s of [1, -1]) {
    parts.push(
      rough(
        wing(
          [
            [0, 0.18, 0.05, 0],
            [0.3, 0.26, 0.03, 0.12],
            [0.55, 0.14, 0.012, 0.3],
          ],
          s,
          10,
        )
          .rotateZ(-s * 0.3)
          .translate(s * 0.7, -0.2, -0.25),
        0.03,
      ),
    )
    parts.push(
      rough(
        upright([
          [-0.05, 0.1, 0.05, 1.4],
          [0.3, 0.26, 0.025, 1.72],
          [0.6, 0.1, 0.01, 2.05],
        ]).rotateZ(s > 0 ? 0 : Math.PI),
        0.02,
      ),
    )
  }
  for (let i = 0; i < 4; i++)
    parts.push(
      rough(
        upright([
          [0.7, 0.06, 0.03, 0.15 + i * 0.2],
          [1.12 - i * 0.12, 0.02, 0.01, 0.35 + i * 0.22],
        ]),
        0.02,
      ),
    ) // spines along the back
  g.add(mesh(mergeGeometries(parts), skin))
  const teeth: THREE.BufferGeometry[] = []
  const fang = (a: number, up: boolean, h: number) => {
    // long, thin, leaning in: the upper row hangs, the lower stands
    const r = up ? [0.6, 0.98] : [0.62, 1.2],
      y = up ? 0.12 : -0.42
    teeth.push(
      plain(
        new THREE.ConeGeometry(0.036, h, 7)
          .translate(0, h / 2, 0)
          .rotateX(up ? Math.PI + 0.12 : -0.18)
          .rotateY(a)
          .translate(Math.sin(a) * r[0], y, 0.12 + Math.cos(a) * (r[1] - 0.12)),
        0xe9f2e4,
      ),
    )
  }
  for (let i = 0; i < 11; i++) {
    const a = (i / 10 - 0.5) * 2.5
    fang(a, true, 0.2 + 0.16 * Math.abs(Math.sin(i * 2.3)))
    if (i < 10) fang(a + 0.12, false, 0.24 + 0.2 * Math.abs(Math.sin(i * 1.7 + 1)))
  }
  g.add(mesh(mergeGeometries(teeth), wet({ emissive: 0x33403a, shininess: 70 })))
  for (const s of [1, -1])
    g.add(
      mesh(new THREE.SphereGeometry(0.085, 14, 10), new THREE.MeshBasicMaterial({ color: 0xbfe9d8 }), [s * 0.6, 0.52, 0.78]),
      mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0x06100e }), [s * 0.64, 0.535, 0.835]),
    )
  const rod = new THREE.QuadraticBezierCurve3(V(0, 0.9, 0.2), V(0, 1.9, 0.9), V(0, 1.1, 1.9))
  g.add(new THREE.Mesh(new THREE.TubeGeometry(rod, 24, 0.026, 7), new THREE.MeshLambertMaterial({ color: 0x3a2f29 })))
  const lure = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: dotTexture(),
      color: 0x7dffe0,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  lure.position.set(0, 1.1, 1.9)
  const lamp = new THREE.PointLight(0x7dffe0, 90, 34)
  lamp.position.copy(lure.position)
  g.add(lure, lamp)
  g.userData.swim = (t: number) => {
    const k = 0.8 + 0.2 * Math.sin(t * 2.6) + 0.1 * Math.sin(t * 9)
    lure.scale.setScalar(1.7 * k)
    lamp.intensity = 90 * k
  }
  return g
}
