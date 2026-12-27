// The spacecraft, built from simple shapes after the real ones. Each builder returns a
// group about 1 unit across, with its antenna or nose towards +Z.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Vec3 } from '../../models/geometry'

let kit: {
  cells: THREE.CanvasTexture
  crumple: THREE.CanvasTexture
  seams: THREE.CanvasTexture
  gold: THREE.MeshStandardMaterial
  white: THREE.MeshStandardMaterial
  hull: THREE.MeshStandardMaterial
  grey: THREE.MeshStandardMaterial
  dark: THREE.MeshStandardMaterial
  silver: THREE.MeshStandardMaterial
  mirror: THREE.MeshStandardMaterial
  foil: THREE.MeshStandardMaterial
  black: THREE.MeshStandardMaterial
  shield: THREE.MeshStandardMaterial
} | null = null
function materials() {
  if (kit) return kit
  // solar cells: dark blue silicon with clipped corners, thin silver contacts, no two quite alike
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#8fa0c4'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const x = i * 128,
        y = j * 128,
        k = 9
      const s = g.createLinearGradient(x, y, x + 128, y + 128),
        dim = (i + j) % 2 ? 0.86 : 1
      for (const [at, r2, g2, b2] of [
        [0, 40, 72, 150],
        [0.5, 22, 42, 100],
        [1, 13, 26, 66],
      ])
        s.addColorStop(at, `rgb(${r2 * dim} ${g2 * dim} ${b2 * dim})`)
      g.fillStyle = s
      g.beginPath()
      g.moveTo(x + 4 + k, y + 4)
      g.lineTo(x + 124 - k, y + 4)
      g.lineTo(x + 124, y + 4 + k)
      g.lineTo(x + 124, y + 124 - k)
      g.lineTo(x + 124 - k, y + 124)
      g.lineTo(x + 4 + k, y + 124)
      g.lineTo(x + 4, y + 124 - k)
      g.lineTo(x + 4, y + 4 + k)
      g.fill()
      g.fillStyle = 'rgba(190, 205, 235, .16)'
      for (let q = 1; q < 12; q++) g.fillRect(x + 4, y + 4 + q * 10, 120, 1)
      g.fillStyle = 'rgba(205, 216, 240, .5)'
      for (const q of [36, 90]) g.fillRect(x + q, y + 4, 2.5, 120)
    }
  // relief, as height drawn in grey: crumpled foil, and the seams and rivets of a hull
  const relief = (paint: (q: CanvasRenderingContext2D, S: number) => void) => {
    const S = 256,
      k = document.createElement('canvas')
    k.width = k.height = S
    const q = k.getContext('2d')!
    q.fillStyle = '#808080'
    q.fillRect(0, 0, S, S)
    paint(q, S)
    const t = new THREE.CanvasTexture(k)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    return t
  }
  let seed = 7
  const R = () => {
    seed = (seed * 16807 + 11) % 2147483647
    return (seed & 0xfffffff) / 0x10000000
  }
  const crumple = relief((q, S) => {
    for (let i = 0; i < 150; i++) {
      // facets, each tilted its own way; drawn nine times over so the edges meet
      const x = R() * S,
        y = R() * S,
        r = 14 + R() * 40,
        a = R() * 6.3,
        up = R() < 0.5 ? 255 : 0,
        n = 3 + Math.floor(R() * 3),
        turn = Array.from({ length: n }, (_, p) => a + ((p + R() * 0.6) / n) * 6.283)
      for (let dx = -S; dx <= S; dx += S)
        for (let dy = -S; dy <= S; dy += S) {
          const l = q.createLinearGradient(
            x + dx - Math.cos(a) * r,
            y + dy - Math.sin(a) * r,
            x + dx + Math.cos(a) * r,
            y + dy + Math.sin(a) * r,
          )
          l.addColorStop(0, `rgba(${up}, ${up}, ${up}, .42)`)
          l.addColorStop(1, `rgba(${255 - up}, ${255 - up}, ${255 - up}, .1)`)
          q.fillStyle = l
          q.beginPath()
          turn.forEach((t, p) => q[p ? 'lineTo' : 'moveTo'](x + dx + Math.cos(t) * r, y + dy + Math.sin(t) * r))
          q.fill()
        }
    }
  })
  const seams = relief((q, S) => {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        const v = 122 + R() * 14
        q.fillStyle = `rgb(${v} ${v} ${v})`
        q.fillRect(i * 64, j * 128, 64, 128)
      }
    q.fillStyle = '#383838'
    for (let i = 0; i < 4; i++) q.fillRect(i * 64, 0, 2, S)
    for (let j = 0; j < 2; j++) q.fillRect(0, j * 128, S, 2)
    q.fillStyle = '#b4b4b4'
    for (let i = 0; i < 4; i++)
      for (let y = 6; y < S; y += 12) {
        q.fillRect(i * 64 + 5, y, 2, 2)
        q.fillRect(i * 64 + 58, y, 2, 2)
      }
  })
  const cells = new THREE.CanvasTexture(c)
  cells.wrapS = cells.wrapT = THREE.RepeatWrapping
  cells.colorSpace = THREE.SRGBColorSpace
  cells.anisotropy = 8
  const std = (color: number, metalness: number, roughness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra })
  kit = {
    cells,
    crumple,
    seams,
    gold: std(0xd69a3c, 0.95, 0.3, { bumpMap: crumple, bumpScale: 2.2 }),
    white: std(0xe9ecf2, 0.12, 0.52, { side: THREE.DoubleSide }),
    hull: std(0xe6e9ef, 0.18, 0.5, { bumpMap: seams, bumpScale: 0.9 }),
    grey: std(0x9aa3b2, 0.7, 0.42),
    dark: std(0x23262d, 0.5, 0.6),
    silver: std(0xd3dae4, 0.95, 0.3, { bumpMap: seams, bumpScale: 0.8 }),
    mirror: std(0xffc861, 1, 0.12, { side: THREE.DoubleSide }),
    foil: std(0xb9a6d9, 0.85, 0.28, { side: THREE.DoubleSide, bumpMap: crumple, bumpScale: 0.6 }),
    black: std(0x0c0d10, 0.2, 0.8),
    shield: std(0xf3efe6, 0.05, 0.85),
  }
  return kit
}
export function disposeCrafts() {
  if (!kit) return
  for (const m of Object.values(kit)) m.dispose() // materials and textures alike
  kit = null
}

const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, p: Vec3 = [0, 0, 0], r: Vec3 = [0, 0, 0]) => {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(...p)
  m.rotation.set(...r)
  return m
}
const box = (w: number, h: number, d: number, mat: THREE.MeshStandardMaterial, p?: Vec3, r?: Vec3) =>
  mesh(new THREE.BoxGeometry(w, h, d), mat, p, r)
const cyl = (r1: number, r2: number, h: number, mat: THREE.MeshStandardMaterial, p?: Vec3, r?: Vec3, n = 40) =>
  mesh(new THREE.CylinderGeometry(r1, r2, h, n), mat, p, r)
const X: Vec3 = [0, 0, Math.PI / 2]
const Z: Vec3 = [Math.PI / 2, 0, 0]
const rod = (a: Vec3, b: Vec3, mat: THREE.MeshStandardMaterial, r = 0.005) => {
  const A = new THREE.Vector3(...a),
    B = new THREE.Vector3(...b)
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), mat)
  m.position.copy(A).add(B).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize())
  return m
}
function panel(w: number, h: number, p: Vec3, r: Vec3 = [0, 0, 0], tile = 0.12) {
  const k = materials()
  const map = k.cells.clone()
  map.repeat.set(Math.max(1, Math.round(w / tile)), Math.max(1, Math.round(h / tile)))
  map.needsUpdate = true
  const face = new THREE.MeshStandardMaterial({ map, metalness: 0.55, roughness: 0.3, emissive: 0x0a1638, emissiveIntensity: 0.7 })
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.006), [k.grey, k.grey, k.grey, k.grey, face, k.gold])
  // a thin frame, and the hinges between the leaves of a long wing
  const t = Math.min(w, h) * 0.035,
    long = Math.max(w, h),
    folds = Math.round(long / Math.min(w, h))
  const bars = [
    [w, t, 0, h / 2],
    [w, t, 0, -h / 2],
    [t, h, w / 2, 0],
    [t, h, -w / 2, 0],
  ]
  if (folds > 1)
    for (let i = 1; i < folds; i++) {
      const at = (i / folds - 0.5) * long
      bars.push(w > h ? [t, h, at, 0] : [w, t, 0, at])
    }
  m.add(
    new THREE.Mesh(
      mergeGeometries(bars.map(([bw, bh, x, y]) => new THREE.BoxGeometry(bw + (bw > bh ? t : 0), bh, 0.012).translate(x, y, 0))),
      k.grey,
    ),
  )
  m.position.set(...p)
  m.rotation.set(...r)
  return m
}
// a dish opening towards +Z
function dish(radius: number, p: Vec3 = [0, 0, 0], depth = 0.24) {
  const k = materials()
  const pts = Array.from({ length: 14 }, (_, i) => new THREE.Vector2((i / 13) * radius, (i / 13) ** 2 * radius * depth * 2))
  const g = new THREE.Group()
  const e = radius * 0.02,
    bowl = [
      ...pts.map((v) => new THREE.Vector2(v.x, v.y - e)),
      new THREE.Vector2(radius * 1.015, radius * depth * 2),
      ...pts.slice().reverse(),
    ] // with a rolled rim
  g.add(mesh(new THREE.LatheGeometry(bowl, 64), k.white, [0, 0, 0], Z))
  g.add(cyl(radius * 0.2, radius * 0.12, radius * 0.16, k.grey, [0, 0, -radius * 0.105], Z)) // its mount
  const f = radius * 0.8
  g.add(cyl(radius * 0.1, radius * 0.14, radius * 0.12, k.grey, [0, 0, f], Z))
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    g.add(rod([Math.cos(a) * radius * 0.8, Math.sin(a) * radius * 0.8, radius * depth * 1.3], [0, 0, f], k.grey, radius * 0.012))
  }
  g.position.set(...p)
  return g
}
const group = (...parts: THREE.Object3D[]) => {
  const g = new THREE.Group()
  g.add(...parts)
  return g
}

export const CRAFTS: Record<string, () => THREE.Group> = {
  iss() {
    const k = materials()
    // the truss: four long rails, laced together
    const g = new THREE.Group(),
      T = 0.013,
      bay = 0.043,
      lace: THREE.CylinderGeometry[] = []
    const bar = (a: number[], b: number[], r: number) => {
      const A = new THREE.Vector3(...a),
        B = new THREE.Vector3(...b),
        q = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 5)
      q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()))
      const m = A.add(B).multiplyScalar(0.5)
      lace.push(q.translate(m.x, m.y, m.z))
    }
    for (const [y, z] of [
      [T, T],
      [T, -T],
      [-T, T],
      [-T, -T],
    ])
      bar([-0.43, y, z], [0.43, y, z], 0.0026)
    for (let i = 0; i < 20; i++) {
      const x = -0.43 + i * bay,
        f = i % 2 ? 1 : -1
      for (const s of [1, -1]) {
        bar([x, -T * f, s * T], [x + bay, T * f, s * T], 0.0014)
        bar([x, s * T, -T * f], [x + bay, s * T, T * f], 0.0014)
        bar([x, -T, s * T], [x, T, s * T], 0.0016)
        bar([x, s * T, -T], [x, s * T, T], 0.0016)
      }
    }
    g.add(new THREE.Mesh(mergeGeometries(lace), k.silver))
    for (const s of [1, -1]) {
      for (const x of [0.42, 0.3])
        for (const y of [1, -1]) {
          g.add(
            panel(0.042, 0.23, [s * x - 0.024, y * 0.145, 0], [0, 0, 0], 0.042),
            panel(0.042, 0.23, [s * x + 0.024, y * 0.145, 0], [0, 0, 0], 0.042),
            rod([s * x, 0, 0], [s * x, y * 0.26, 0], k.silver, 0.003),
          )
        }
      g.add(box(0.07, 0.004, 0.15, k.white, [s * 0.13, -0.01, -0.1], [0.12, 0, 0]), cyl(0.02, 0.02, 0.03, k.gold, [s * 0.36, 0, 0], X))
    }
    // the modules: Destiny and Harmony ahead, Columbus and Kibo to the sides, the Russian segment behind
    g.add(
      cyl(0.032, 0.032, 0.15, k.hull, [0, -0.04, 0.11], Z),
      cyl(0.032, 0.032, 0.1, k.silver, [0, -0.04, 0.24], Z),
      cyl(0.03, 0.03, 0.1, k.hull, [0.08, -0.04, 0.24], X),
      cyl(0.032, 0.032, 0.15, k.hull, [-0.11, -0.04, 0.24], X),
      box(0.07, 0.01, 0.07, k.grey, [-0.22, -0.055, 0.24]),
      cyl(0.03, 0.03, 0.09, k.silver, [0, -0.04, -0.01], Z),
      cyl(0.026, 0.034, 0.16, k.gold, [0, -0.04, -0.14], [-Math.PI / 2, 0, 0]),
      cyl(0.034, 0.026, 0.14, k.hull, [0, -0.04, -0.3], [-Math.PI / 2, 0, 0]),
      panel(0.16, 0.04, [0.11, -0.04, -0.3], [0, 0, 0], 0.04),
      panel(0.16, 0.04, [-0.11, -0.04, -0.3], [0, 0, 0], 0.04),
      cyl(0.02, 0.026, 0.09, k.dark, [0, -0.11, -0.16]),
      cyl(0.026, 0.026, 0.08, k.silver, [0, 0.03, 0.1]),
      cyl(0.03, 0.022, 0.07, k.hull, [0, -0.1, 0.1]),
    )
    return g
  },
  hubble() {
    const k = materials()
    return group(
      cyl(0.12, 0.12, 0.5, k.silver, [0, 0, 0.1], Z),
      cyl(0.14, 0.14, 0.26, k.silver, [0, 0, -0.26], Z),
      cyl(0.112, 0.112, 0.02, k.black, [0, 0, 0.352], Z),
      mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.012, 24), k.silver, [0, 0.1, 0.43], [0.7, 0, 0]),
      panel(0.34, 0.2, [0.36, 0, -0.04], [0.3, 0, 0], 0.07),
      panel(0.34, 0.2, [-0.36, 0, -0.04], [0.3, 0, 0], 0.07),
      cyl(0.008, 0.008, 0.76, k.grey, [0, 0, -0.04], X),
      rod([0, 0.12, 0], [0, 0.36, 0.05], k.grey),
      dish(0.06, [0, 0.36, 0.05]),
      rod([0, -0.12, 0], [0, -0.36, 0.05], k.grey),
      dish(0.06, [0, -0.36, 0.05]),
    )
  },
  webb() {
    const k = materials()
    const g = new THREE.Group()
    // five sunshield layers, kite shaped
    const s = new THREE.Shape(
      [
        [0, 0.56],
        [0.27, 0.24],
        [0.27, -0.24],
        [0, -0.56],
        [-0.27, -0.24],
        [-0.27, 0.24],
      ].map((p) => new THREE.Vector2(...p)),
    )
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.ShapeGeometry(s), k.foil, [0, -0.16 - i * 0.022, 0], [-Math.PI / 2, 0, 0]).rotateZ(0))
    // 18 gold hexagons
    const hex = new THREE.CylinderGeometry(0.062, 0.062, 0.012, 6)
    const R = 0.113
    for (let q = -2; q <= 2; q++)
      for (let r = -2; r <= 2; r++) {
        const s3 = -q - r
        const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(s3))
        if (ring === 0 || ring > 2) continue
        g.add(mesh(hex, k.mirror, [R * (q + r / 2), 0.16 + R * 0.866 * r, 0.02 * ring], [Math.PI / 2, (Math.PI / 6) * 0, 0]))
      }
    const tip: Vec3 = [0, 0.16, 0.42]
    g.add(
      rod([0.2, 0.0, 0.05], tip, k.dark, 0.006),
      rod([-0.2, 0.0, 0.05], tip, k.dark, 0.006),
      rod([0, 0.38, 0.05], tip, k.dark, 0.006),
      cyl(0.035, 0.035, 0.015, k.mirror, tip, Z),
      box(0.16, 0.2, 0.1, k.dark, [0, 0.02, -0.08]),
      box(0.18, 0.08, 0.18, k.gold, [0, -0.32, 0]),
      panel(0.14, 0.34, [0, -0.36, -0.3], [-Math.PI / 2, 0, 0], 0.07),
    )
    return g
  },
  roman() {
    const k = materials()
    return group(
      cyl(0.15, 0.15, 0.36, k.silver, [0, 0, 0.1], Z),
      cyl(0.14, 0.14, 0.01, k.black, [0, 0, 0.285], Z),
      box(0.3, 0.3, 0.22, k.gold, [0, 0, -0.18]),
      panel(0.2, 0.42, [0, 0.2, 0.04], [-Math.PI / 2, 0, 0], 0.07),
      panel(0.18, 0.42, [0.21, 0.19, 0.04], [-Math.PI / 2, 0.12, 0], 0.07),
      panel(0.18, 0.42, [-0.21, 0.19, 0.04], [-Math.PI / 2, -0.12, 0], 0.07),
      rod([0, -0.15, -0.2], [0, -0.32, -0.2], k.grey),
      dish(0.12, [0, -0.34, -0.18]),
    )
  },
  lro() {
    const k = materials()
    return group(
      box(0.22, 0.26, 0.24, k.gold),
      panel(0.46, 0.3, [0.42, 0, 0], [0, 0.25, 0], 0.1),
      box(0.12, 0.12, 0.1, k.silver, [0, -0.05, 0.16]),
      cyl(0.03, 0.03, 0.12, k.black, [0.06, 0.06, 0.16], Z),
      rod([-0.1, 0.1, 0], [-0.42, 0.22, 0], k.grey),
      dish(0.1, [-0.44, 0.23, 0]),
    )
  },
  parker() {
    const k = materials()
    const g = group(
      cyl(0.26, 0.26, 0.035, k.shield, [0, 0, 0.34], Z, 40),
      cyl(0.25, 0.25, 0.012, k.black, [0, 0, 0.318], Z, 40),
      cyl(0.06, 0.13, 0.2, k.grey, [0, 0, 0.21], [-Math.PI / 2, 0, 0], 12),
      cyl(0.12, 0.12, 0.26, k.gold, [0, 0, -0.02], Z, 6),
      panel(0.2, 0.07, [0.22, 0, 0.02], [0, 0.5, 0], 0.05),
      panel(0.2, 0.07, [-0.22, 0, 0.02], [0, -0.5, 0], 0.05),
      rod([0, 0, -0.15], [0, 0, -0.52], k.grey),
    )
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2
      g.add(rod([0, 0, 0.26], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.24], k.dark, 0.004))
    }
    return g
  },
  bepi() {
    const k = materials()
    return group(
      box(0.26, 0.3, 0.2, k.white),
      box(0.2, 0.02, 0.24, k.dark, [0, 0.16, 0]),
      panel(0.62, 0.14, [0.46, 0, 0], [0.6, 0, 0], 0.07),
      dish(0.09, [-0.2, 0.06, 0.08]),
      rod([-0.12, -0.1, 0], [-0.5, -0.18, -0.08], k.grey),
    )
  },
  mro() {
    const k = materials()
    return group(
      box(0.2, 0.34, 0.2, k.gold),
      dish(0.2, [0, 0.36, 0.02]),
      panel(0.4, 0.2, [0.36, 0.02, 0], [-0.35, 0, 0.18], 0.08),
      panel(0.4, 0.2, [-0.36, 0.02, 0], [-0.35, 0, -0.18], 0.08),
      cyl(0.05, 0.05, 0.16, k.black, [0, -0.14, 0.14], Z),
      rod([0, -0.1, 0], [0.5, -0.24, 0], k.grey),
      rod([0, -0.1, 0], [-0.5, -0.24, 0], k.grey),
    )
  },
  psyche() {
    const k = materials()
    const g = group(box(0.16, 0.24, 0.16, k.gold), dish(0.09, [0, 0.16, 0.05]))
    for (const s of [1, -1]) {
      g.add(
        panel(0.16, 0.14, [s * 0.2, 0, 0], [0, 0, 0], 0.07),
        panel(0.16, 0.14, [s * 0.38, 0, 0], [0, 0, 0], 0.07),
        panel(0.16, 0.14, [s * 0.56, 0, 0], [0, 0, 0], 0.07),
        panel(0.16, 0.14, [s * 0.38, 0.16, 0], [0, 0, 0], 0.07),
        panel(0.16, 0.14, [s * 0.38, -0.16, 0], [0, 0, 0], 0.07),
      )
    }
    g.add(mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: 0x7fc4ff }), [0, -0.15, 0]))
    return g
  },
  juno() {
    const k = materials()
    const g = group(cyl(0.1, 0.1, 0.12, k.gold, [0, 0, 0], Z, 6), dish(0.11, [0, 0, 0.07]))
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2
      const arm = new THREE.Group()
      arm.add(panel(0.4, 0.13, [0.32, 0, 0], [0, 0, 0], 0.065), rod([0.08, 0, 0], [0.14, 0, 0], k.grey))
      if (i === 0) arm.add(rod([0.52, 0, 0], [0.66, 0, 0], k.grey, 0.01))
      arm.rotation.z = a
      g.add(arm)
    }
    return g
  },
  clipper() {
    const k = materials()
    const g = group(
      cyl(0.07, 0.07, 0.26, k.gold),
      box(0.16, 0.1, 0.16, k.silver, [0, 0.14, 0]),
      dish(0.13, [0, 0.02, 0.1]),
      rod([0, -0.1, 0], [0, -0.1, -0.4], k.grey),
    )
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) g.add(panel(0.096, 0.21, [s * (0.16 + i * 0.1), 0, 0], [0, 0, 0], 0.05))
    return g
  },
  juice() {
    const k = materials()
    const g = group(
      box(0.18, 0.24, 0.2, k.dark),
      dish(0.12, [0, 0.02, 0.12]),
      rod([0, 0.1, -0.08], [0.1, 0.2, -0.6], k.grey),
      rod([-0.5, 0.2, 0.05], [0.5, 0.2, 0.05], k.grey, 0.003),
    )
    for (const s of [1, -1])
      g.add(
        panel(0.13, 0.14, [s * 0.18, 0, 0], [0, 0, 0], 0.07),
        panel(0.13, 0.14, [s * 0.33, 0, 0], [0, 0, 0], 0.07),
        panel(0.13, 0.14, [s * 0.48, 0, 0], [0, 0, 0], 0.07),
        panel(0.13, 0.14, [s * 0.33, 0.16, 0], [0, 0, 0], 0.07),
        panel(0.13, 0.14, [s * 0.33, -0.16, 0], [0, 0, 0], 0.07),
      )
    return g
  },
  horizons() {
    const k = materials()
    const t = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 3), k.gold, [0, 0, -0.06], [Math.PI / 2, 0, 0])
    return group(
      t,
      dish(0.24, [0, 0, 0.03], 0.16),
      cyl(0.04, 0.04, 0.28, k.black, [0.32, -0.12, -0.06], X, 8),
      ...[0, 1, 2, 3].map((i) => box(0.26, 0.13, 0.004, k.dark, [0.32, -0.12, -0.06], [(i * Math.PI) / 4, 0, 0])),
      box(0.1, 0.06, 0.06, k.silver, [-0.2, -0.1, -0.02]),
    )
  },
  voyager() {
    const k = materials()
    const g = group(cyl(0.11, 0.11, 0.07, k.gold, [0, 0, -0.06], Z, 10), dish(0.24, [0, 0, 0.0], 0.2))
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.006, 32), k.mirror, [0, 0.112, -0.06])) // the Golden Record
    for (let i = 0; i < 3; i++)
      g.add(cyl(0.025, 0.025, 0.085, k.dark, [0.28 + i * 0.095, -0.1 - i * 0.03, -0.08], [0, 0, Math.PI / 2 - 0.3], 10))
    g.add(
      rod([0.1, -0.04, -0.07], [0.5, -0.17, -0.08], k.grey),
      rod([-0.1, 0.02, -0.07], [-0.46, 0.12, -0.08], k.grey, 0.008),
      box(0.08, 0.06, 0.08, k.silver, [-0.46, 0.14, -0.08]),
      cyl(0.02, 0.02, 0.1, k.white, [-0.46, 0.2, -0.05], Z),
      rod([0, -0.1, -0.07], [0.12, -0.72, -0.4], k.grey, 0.004),
      rod([0.06, -0.08, -0.1], [0.62, 0.3, -0.5], k.grey, 0.002),
      rod([0.06, -0.08, -0.1], [-0.3, -0.55, -0.6], k.grey, 0.002),
    )
    return g
  },
}
