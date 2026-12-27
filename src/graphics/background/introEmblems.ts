// The loading screen's centrepiece: a wireframe emblem of the theme (a pagoda for Japan, temple towers for Angkor, a planet
// for Interstellar...). It pops in as each theme passes the front of the ring, and the one it stops at stays while that
// theme loads. Built on first sight, kept, lines only. night.ts draws it.
import * as THREE from 'three'

import type { SceneNode, Vec3 } from '../../models'
const { PI, sin, cos } = Math
const TAU = PI * 2
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
const V2 = (x: number, y: number) => new THREE.Vector2(x, y)

type Point = [x: number, y: number, z?: number]
/** The tools an emblem is drawn with: edges, wires, lines and circles, all in one material. */
type EmblemKit = ReturnType<typeof kit>
interface Emblem {
  group: THREE.Object3D
  update?: (t: number) => void
}

function kit(mat: THREE.LineBasicMaterial) {
  const edges = (g: THREE.BufferGeometry, at: Vec3 = [0, 0, 0], rot?: Vec3, deg = 20) => {
    const m = new THREE.LineSegments(new THREE.EdgesGeometry(g, deg), mat)
    g.dispose()
    m.position.set(...at)
    if (rot) m.rotation.set(...rot)
    return m
  }
  const wire = (g: THREE.BufferGeometry, at: Vec3 = [0, 0, 0], rot?: Vec3) => {
    const m = new THREE.LineSegments(new THREE.WireframeGeometry(g), mat)
    g.dispose()
    m.position.set(...at)
    if (rot) m.rotation.set(...rot)
    return m
  }
  const lines = (pairs: Point[][]) => {
    const g = new THREE.BufferGeometry().setFromPoints(pairs.flat().map((p) => V(...p)))
    return new THREE.LineSegments(g, mat)
  }
  const path = (pts: Point[], closed = false) => {
    const g = new THREE.BufferGeometry().setFromPoints(pts.map((p) => V(...p)))
    return new (closed ? THREE.LineLoop : THREE.Line)(g, mat)
  }
  const circle = (r: number, n = 64, at: Vec3 = [0, 0, 0], rot?: Vec3) => {
    const m = path(
      Array.from({ length: n }, (_, i) => [cos((i / n) * TAU) * r, sin((i / n) * TAU) * r, 0] as Vec3),
      true,
    )
    m.position.set(...at)
    if (rot) m.rotation.set(...rot)
    return m
  }
  const ext = (shape: THREE.Shape | THREE.Shape[] | undefined, depth = 1) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 })
    g.translate(0, 0, -depth / 2)
    return g
  }
  const gear = (teeth: number, r0: number, r1: number, hole: number) => {
    const s = new THREE.Shape(),
      st = TAU / teeth
    for (let i = 0; i < teeth; i++)
      (
        [
          [0, r0],
          [0.18, r1],
          [0.5, r1],
          [0.68, r0],
        ] as [number, number][]
      ).forEach(([f, r], j) => {
        const a = (i + f) * st
        if (!i && !j) s.moveTo(cos(a) * r, sin(a) * r)
        else s.lineTo(cos(a) * r, sin(a) * r)
      })
    const h = new THREE.Path()
    h.absarc(0, 0, hole, 0, TAU, true)
    s.holes.push(h)
    return s
  }
  const group = (...kids: THREE.Object3D[]) => {
    const g = new THREE.Group()
    if (kids.length) g.add(...kids)
    return g
  }
  return { edges, wire, lines, path, circle, ext, gear, group }
}

/** Each returns { group, update?(t) }: about 10 tall, centred on the origin. */
const EMBLEMS: Record<string, (k: EmblemKit) => Emblem> = {
  // the original: a globe in a cube
  monochrome: (k) => ({ group: k.group(k.wire(new THREE.BoxGeometry(10, 10, 10)), k.wire(new THREE.SphereGeometry(5, 16, 12))) }),

  nature: (k) => {
    const tree = (s: number, x: number) =>
      k.group(
        k.wire(new THREE.CylinderGeometry(0.45 * s, 0.75 * s, 3.4 * s, 7, 2), [x, -3.6 * s, 0]),
        ...[
          [4, -0.6],
          [3.2, 1.7],
          [2.2, 3.7],
        ].map(([r, y]) => k.wire(new THREE.ConeGeometry(r * s, 3.6 * s, 9, 2, true), [x, y * s, 0])),
      )
    const a = tree(1, -1),
      b = tree(0.55, 4.6)
    b.position.y = -2.4
    return {
      group: k.group(a, b),
      update: (t) => {
        a.rotation.z = sin(t * 0.9) * 0.03
        b.rotation.z = sin(t * 1.1 + 1) * 0.04
      },
    }
  },

  cyberpunk: (k) => {
    const g = k.group(),
      H = [
        [-3.6, -2, 9],
        [-1.2, -3, 12],
        [1.6, -1.6, 7],
        [3.8, -2.6, 10.5],
        [-2.4, 1.6, 6],
        [0.4, 1.2, 8.5],
        [3, 1.4, 5],
      ]
    H.forEach(([x, z, h], i) =>
      g.add(k.wire(new THREE.BoxGeometry(2 + (i % 2) * 0.5, h, 2, 1, Math.round(h / 1.2), 1), [x, -5 + h / 2, z])),
    )
    const car = k.edges(new THREE.BoxGeometry(1.2, 0.35, 0.6), [0, 2, 3])
    g.add(car)
    return {
      group: g,
      update: (t) => {
        car.position.set(sin(t * 0.8) * 5, 2 + sin(t * 1.6) * 0.4, 3)
        car.rotation.y = cos(t * 0.8) > 0 ? 0 : PI
      },
    }
  },

  futuristic: (k) => {
    const core = k.wire(new THREE.OctahedronGeometry(2.6, 0)),
      hex = k.edges(new THREE.CylinderGeometry(4.6, 4.6, 1, 6, 1, true), [0, 0, 0], [0.5, 0, 0]),
      r1 = k.circle(6, 72, [0, 0, 0], [1.2, 0.3, 0]),
      r2 = k.circle(5.4, 72, [0, 0, 0], [-0.9, 0.6, 0])
    return {
      group: k.group(core, hex, r1, r2),
      update: (t) => {
        core.rotation.y = t * 1.2
        hex.rotation.y = -t * 0.4
        r1.rotation.z = t * 0.6
        r2.rotation.z = -t * 0.5
      },
    }
  },

  // a striped sun over a grid running to the horizon
  retro: (k) => {
    const sun: Point[] = [],
      R = 4.2,
      cy = 1.2
    for (let i = 0; i <= 48; i++) {
      const a = PI * (i / 48)
      sun.push([cos(a) * R, cy + sin(a) * R, 0])
    }
    const bands: Point[][] = []
    for (let y = -R + 0.4; y < 0.6; y += 0.7 - y * 0.08) {
      const w = Math.sqrt(R * R - y * y)
      bands.push([
        [-w, cy + y, 0],
        [w, cy + y, 0],
      ])
    }
    const half: Point[] = []
    for (let i = 0; i <= 48; i++) {
      const a = PI + PI * (i / 48)
      half.push([cos(a) * R, cy + sin(a) * R, 0])
    }
    const grid: Point[][] = []
    for (let x = -8; x <= 8; x += 2)
      grid.push([
        [x * 0.18, -3, -6],
        [x, -5, 4],
      ])
    const rows = k.group()
    for (let z = 0; z < 6; z++)
      rows.add(
        k.lines([
          [
            [-8, 0, 0],
            [8, 0, 0],
          ],
        ]),
      )
    return {
      group: k.group(k.path(sun), k.path(half), k.lines(bands), k.lines(grid), rows),
      update: (t) =>
        rows.children.forEach((r, i) => {
          const f = ((i + t * 0.5) % 6) / 6
          r.position.set(0, -3 - f * 2, -6 + f * 10)
          r.scale.x = 0.18 + f * 0.82
        }),
    }
  },

  // an open book, its pages lifting
  'reading-room': (k) => {
    const g = k.group(),
      pages: [page: THREE.Group, side: number][] = []
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const pts: Point[] = []
        for (let j = 0; j <= 20; j++) {
          const x = (j / 20) * 5.2
          pts.push([s * x, -1 + sin((j / 20) * PI) * (0.9 - i * 0.12) - i * 0.06 + (x / 5.2) * 0.3, 0])
        }
        const front = k.path(pts),
          p = k.group(
            front,
            k.lines([
              [
                [s * 5.2, pts[20][1], 0],
                [s * 5.2, pts[20][1], -3.6],
              ],
            ]),
          )
        const back = k.path(pts)
        back.position.z = -3.6
        p.add(back)
        g.add(p)
        if (i === 5) pages.push([p, s])
      }
    g.add(
      k.lines([
        [
          [0, -1, 0],
          [0, -1, -3.6],
        ],
      ]),
    )
    g.rotation.x = 0.55
    g.position.z = 1.8
    const wrap = k.group(g)
    wrap.position.y = -1
    return {
      group: wrap,
      update: (t) =>
        pages.forEach(([p, s]) => {
          p.rotation.z = s * (0.06 + 0.06 * sin(t * 1.2))
        }),
    }
  },

  gallery: (k) => {
    const frame = new THREE.Shape([V2(-4.4, -3.2), V2(4.4, -3.2), V2(4.4, 3.2), V2(-4.4, 3.2)])
    frame.holes.push(new THREE.Path([V2(-3.6, -2.4), V2(-3.6, 2.4), V2(3.6, 2.4), V2(3.6, -2.4)]))
    return {
      group: k.group(
        k.edges(k.ext(frame, 0.5), [0, 1.6, -2]),
        k.wire(new THREE.BoxGeometry(2.2, 4, 2.2, 1, 2, 1), [0, -3, 1.6]),
        k.wire(new THREE.SphereGeometry(1.3, 12, 9), [0, 0.3, 1.6]),
        k.wire(new THREE.CylinderGeometry(0.6, 1, 1.2, 10, 1, true), [0, -0.9, 1.6]),
      ),
    }
  },

  'open-house': (k) => {
    const roof = new THREE.Shape([V2(-4.2, 0), V2(4.2, 0), V2(0, 3.6)])
    return {
      group: k.group(
        k.edges(new THREE.BoxGeometry(7, 5, 6), [0, -2.5, 0]),
        k.edges(k.ext(roof, 6.6), [0, 0, 0]),
        k.edges(new THREE.BoxGeometry(0.9, 2.2, 0.9), [2.2, 2.6, 0.5]),
        k.edges(new THREE.BoxGeometry(1.4, 2.6, 0.1), [0, -3.7, 3.05]),
        k.edges(new THREE.BoxGeometry(1.4, 1.2, 0.1), [-2.2, -2, 3.05]),
        k.edges(new THREE.BoxGeometry(1.4, 1.2, 0.1), [2.2, -2, 3.05]),
      ),
    }
  },

  machined: (k) => {
    const g = k.edges(k.ext(k.gear(14, 4, 5, 1.6), 1.4)),
      nut = k.edges(new THREE.CylinderGeometry(1.4, 1.4, 2.2, 6), [0, 0, 0], [PI / 2, 0, 0])
    return {
      group: k.group(g, nut),
      update: (t) => {
        g.rotation.z = t * 0.5
        nut.rotation.y = t * 0.5
      },
    }
  },

  // a double helix
  'deep-lab': (k) => {
    const a: Point[] = [],
      b: Point[] = [],
      rungs: Point[][] = []
    for (let i = 0; i <= 120; i++) {
      const f = i / 120,
        y = -5.5 + f * 11,
        ang = f * TAU * 2.2
      a.push([cos(ang) * 2.6, y, sin(ang) * 2.6])
      b.push([cos(ang + PI) * 2.6, y, sin(ang + PI) * 2.6])
      if (i % 6 === 3) rungs.push([a[i], b[i]])
    }
    const g = k.group(k.path(a), k.path(b), k.lines(rungs))
    return {
      group: g,
      update: (t) => {
        g.rotation.y = t * 0.6
      },
    }
  },

  'neon-poster': (k) => {
    const bolt = new THREE.Shape(
      [V2(0.8, 5.5), V2(-2.8, -0.4), V2(-0.3, -0.4), V2(-1.4, -5.5), V2(2.9, 1.2), V2(0.4, 1.2), V2(1.8, 5.5)].map((p) => V2(p.x, p.y)),
    )
    const burst: Point[][] = []
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU
      burst.push([
        [cos(a) * 5.4, sin(a) * 5.4, -1],
        [cos(a) * (6.4 + (i % 2) * 1.2), sin(a) * (6.4 + (i % 2) * 1.2), -1],
      ])
    }
    const rays = k.lines(burst)
    return {
      group: k.group(k.edges(k.ext(bolt, 1)), rays),
      update: (t) => {
        rays.rotation.z = t * 0.2
        rays.scale.setScalar(1 + 0.05 * sin(t * 6))
      },
    }
  },

  orbit: (k) => {
    const sat = k.group(
      k.edges(new THREE.BoxGeometry(1, 1, 1.4)),
      k.wire(new THREE.BoxGeometry(2.4, 0.05, 0.9, 3, 1, 1), [-1.8, 0, 0]),
      k.wire(new THREE.BoxGeometry(2.4, 0.05, 0.9, 3, 1, 1), [1.8, 0, 0]),
    )
    const ring = k.group(k.circle(6.2, 90), sat)
    ring.rotation.set(1.25, 0.2, 0)
    return {
      group: k.group(k.wire(new THREE.SphereGeometry(2.8, 16, 12)), ring),
      update: (t) => {
        const a = t * 0.7
        sat.position.set(cos(a) * 6.2, sin(a) * 6.2, 0)
        sat.rotation.z = a
      },
    }
  },

  // a record on the deck, the arm resting on it
  'night-session': (k) => {
    const rec = k.group()
    for (let r = 1.3; r <= 5.2; r += 0.55) rec.add(k.circle(r, 72))
    rec.add(
      k.circle(1.1, 40),
      k.lines([
        [
          [0.4, 0, 0],
          [1.1, 0, 0],
        ],
      ]),
    )
    rec.rotation.x = -1.05
    const arm = k.path([
      [6, 3.5, -1],
      [6, 2.6, -1],
      [5.4, 0.6, 0],
      [3.6, -0.4, 1.4],
    ])
    return {
      group: k.group(rec, arm, k.circle(0.5, 20, [6, 3.5, -1])),
      update: (t) => {
        rec.rotation.z = t * 1.2
      },
    }
  },

  frosted: (k) => {
    const flake = (s: number) => {
      const L: Point[][] = []
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU,
          c = cos(a),
          d = sin(a),
          arm = (x: number, y: number): Point => [c * x - d * y, d * x + c * y, 0]
        L.push([arm(0, 0), arm(5 * s, 0)])
        for (const [at, len] of [
          [1.8, 1.3],
          [3.2, 1.0],
          [4.3, 0.6],
        ]) {
          L.push([arm(at * s, 0), arm((at + len * 0.7) * s, len * 0.7 * s)])
          L.push([arm(at * s, 0), arm((at + len * 0.7) * s, -len * 0.7 * s)])
        }
      }
      return k.lines(L)
    }
    const a = flake(1),
      b = flake(0.32),
      c = flake(0.22)
    b.position.set(5.6, 3.6, 1)
    c.position.set(-5.4, -3.4, 1.4)
    return {
      group: k.group(a, b, c, k.edges(new THREE.CylinderGeometry(1, 1, 0.2, 6), [0, 0, 0], [PI / 2, 0, 0])),
      update: (t) => {
        a.rotation.z = t * 0.2
        b.rotation.z = -t * 0.5
        c.rotation.z = t * 0.6
      },
    }
  },

  // a pot on the wheel, and a bowl
  clay: (k) => {
    const vase = new THREE.LatheGeometry(
      [
        [0, -5],
        [2.4, -5],
        [3.6, -3],
        [3.8, -1],
        [2.6, 1.4],
        [1.5, 2.8],
        [1.4, 4],
        [2, 4.8],
      ].map(([x, y]) => V2(x, y)),
      14,
    )
    const bowl = new THREE.LatheGeometry(
      [
        [0, -5],
        [1.2, -5],
        [2.2, -4],
        [2.5, -3.1],
      ].map(([x, y]) => V2(x, y)),
      12,
    )
    const v = k.wire(vase, [-1, 0, 0])
    return {
      group: k.group(v, k.wire(bowl, [4.6, 0, 1.2]), k.circle(4.6, 64, [-1, -5.2, 0], [PI / 2, 0, 0])),
      update: (t) => {
        v.rotation.y = t * 0.8
      },
    }
  },

  'pop-block': (k) => {
    const cubes = [
      [0, -3, 0, 4, 0],
      [-1.6, 0.9, 0.4, 2.6, 0.4],
      [1.8, 0.4, -0.4, 1.8, -0.3],
      [0.2, 3.4, 0, 2, 0.8],
      [-4, -4, 1, 1.4, 0.2],
      [4.2, -4.2, 0.6, 1.2, -0.5],
    ]
    const list = cubes.map(([x, y, z, s, r]) => k.edges(new THREE.BoxGeometry(s, s, s), [x, y, z], [0, r, r * 0.6]))
    return {
      group: k.group(...list),
      update: (t) =>
        list.forEach((c, i) => {
          c.rotation.y = cubes[i][4] + sin(t * 1.4 + i) * 0.25
          c.position.y = cubes[i][1] + Math.abs(sin(t * 1.8 + i * 1.3)) * 0.35
        }),
    }
  },

  // a monitor with a prompt
  'neon-terminal': (k) => {
    const caret = k.lines([
      [
        [-0.5, -2.1, 0.35],
        [0.9, -2.1, 0.35],
      ],
    ])
    const text: Point[][] = []
    ;[
      [-3.4, 1.6, 4.6],
      [-3.4, 0.7, 2.8],
      [-3.4, -0.2, 5.6],
      [-3.4, -1.1, 3.4],
    ].forEach(([x, y, w]) =>
      text.push([
        [x, y, 0.35],
        [x + w, y, 0.35],
      ]),
    )
    caret.position.x = 0
    return {
      group: k.group(
        k.edges(new THREE.BoxGeometry(10, 7, 0.6), [0, 0.5, 0]),
        k.edges(new THREE.BoxGeometry(8.8, 5.8, 0.1), [0, 0.5, 0.3]),
        k.lines([
          [
            [-3.6, -1.6, 0.35],
            [-2.9, -2.1, 0.35],
          ],
          [
            [-2.9, -2.1, 0.35],
            [-3.6, -2.6, 0.35],
          ],
        ]),
        k.lines(text),
        caret,
        k.edges(new THREE.CylinderGeometry(0.5, 0.7, 2, 8), [0, -4, -0.2]),
        k.edges(new THREE.BoxGeometry(4, 0.3, 2.4), [0, -5.1, -0.2]),
      ),
      update: (t) => {
        caret.visible = (t * 2) % 2 < 1.2
        caret.position.x = -2.4
      },
    }
  },

  'brass-works': (k) => {
    const a = k.edges(k.ext(k.gear(16, 3.4, 4.2, 1.1), 1), [-1.8, 1, 0]),
      b = k.edges(k.ext(k.gear(10, 1.9, 2.7, 0.7), 1), [3.6, -3, 0.2])
    return {
      group: k.group(a, b, k.circle(1.6, 32, [-1.8, 1, 0.6]), k.edges(new THREE.CylinderGeometry(0.6, 0.6, 9, 8, 1, true), [-5.6, -1, -1])),
      update: (t) => {
        a.rotation.z = t * 0.4
        b.rotation.z = -t * 0.4 * (16 / 10) + 0.16
      },
    }
  },

  interstellar: (k) => {
    const planet = k.wire(new THREE.SphereGeometry(3.4, 20, 14)),
      rings = k.group(k.circle(4.8, 90), k.circle(5.6, 90), k.circle(6.6, 90)),
      moon = k.wire(new THREE.SphereGeometry(0.7, 10, 8))
    rings.rotation.set(1.3, 0.35, 0)
    return {
      group: k.group(planet, rings, moon),
      update: (t) => {
        planet.rotation.y = t * 0.3
        moon.position.set(cos(t * 0.6) * 8, sin(t * 0.6) * 2.4, sin(t * 0.6) * 3)
      },
    }
  },

  // the five towers of the temple on their terraces
  angkor: (k) => {
    const prang = (s: number) =>
      new THREE.LatheGeometry(
        [
          [0, 0],
          [1.6, 0],
          [1.6, 0.8],
          [1.35, 1],
          [1.45, 1.8],
          [1.15, 2],
          [1.25, 2.8],
          [0.95, 3],
          [1, 3.8],
          [0.7, 4],
          [0.72, 4.7],
          [0.42, 5],
          [0.3, 5.6],
          [0, 6.2],
        ].map(([x, y]) => V2(x * s, y * s)),
        8,
      )
    const g = k.group(k.wire(prang(1.25), [0, -2.8, 0]))
    for (const [x, z] of [
      [-4, -3],
      [4, -3],
      [-4, 3],
      [4, 3],
    ])
      g.add(k.wire(prang(0.8), [x, -3, z]))
    g.add(k.edges(new THREE.BoxGeometry(11, 1, 9), [0, -3.6, 0]), k.edges(new THREE.BoxGeometry(13, 1, 11), [0, -4.6, 0]))
    return { group: g }
  },

  // a jellyfish drifting, and a small fish
  'deep-ocean': (k) => {
    const bell = k.wire(new THREE.SphereGeometry(3.2, 16, 8, 0, TAU, 0, PI / 2)),
      tent: THREE.Line[] = []
    for (let i = 0; i < 9; i++) {
      const l = k.path(Array.from({ length: 18 }, () => [0, 0, 0]))
      l.frustumCulled = false
      tent.push(l)
    }
    const fish = k.path([
      [1.6, 0, 0],
      [0.6, 0.6, 0],
      [-0.6, 0.5, 0],
      [-1.4, 0, 0],
      [-2, 0.6, 0],
      [-2, -0.6, 0],
      [-1.4, 0, 0],
      [-0.6, -0.5, 0],
      [0.6, -0.6, 0],
      [1.6, 0, 0],
    ])
    const jelly = k.group(bell, ...tent)
    return {
      group: k.group(jelly, fish),
      update: (t) => {
        const pulse = 1 + 0.08 * sin(t * 2.4)
        bell.scale.set(pulse, 1 / pulse, pulse)
        jelly.position.y = 1.6 + sin(t * 1.2) * 0.5
        tent.forEach((l, i) => {
          const a = (i / 9) * TAU,
            p = l.geometry.attributes.position
          for (let j = 0; j < 18; j++) {
            const f = j / 17,
              r = 2.4 * (1 - f * 0.4) + sin(t * 2 + f * 6 + i) * 0.3 * f
            p.setXYZ(j, cos(a) * r, -f * 7.5, sin(a) * r)
          }
          p.needsUpdate = true
        })
        fish.position.set(sin(t * 0.5) * 6, -3 + sin(t) * 0.5, 2.5)
        fish.scale.x = cos(t * 0.5) > 0 ? 1 : -1
      },
    }
  },

  volcano: (k) => {
    const cone = new THREE.LatheGeometry(
      [
        [0, 2.6],
        [1.4, 2.6],
        [1.8, 3.2],
        [2.6, 1.2],
        [4.4, -2.4],
        [6.8, -5],
      ]
        .map(([x, y]) => V2(x, y))
        .reverse(),
      16,
    )
    const puffs = [0, 1, 2, 3].map((i) => k.wire(new THREE.IcosahedronGeometry(0.9 + i * 0.35, 0)))
    return {
      group: k.group(k.wire(cone), ...puffs),
      update: (t) =>
        puffs.forEach((p, i) => {
          const f = (t * 0.25 + i / 4) % 1
          p.position.set(sin(f * 4 + i) * 1.2 * f, 3.4 + f * 5, 0)
          p.scale.setScalar(0.4 + f)
          p.rotation.y = t + i
        }),
    }
  },

  atomic: (k) => {
    const orbits = [0, 1, 2].map((i) => {
      const o = k.group(
        k.path(Array.from({ length: 81 }, (_, j) => [cos((j / 80) * TAU) * 5.8, sin((j / 80) * TAU) * 2.2, 0])),
        k.wire(new THREE.SphereGeometry(0.35, 8, 6)),
      )
      o.rotation.z = (i / 3) * PI
      return o
    })
    return {
      group: k.group(k.wire(new THREE.IcosahedronGeometry(1.4, 1)), ...orbits),
      update: (t) =>
        orbits.forEach((o, i) => {
          const a = t * (1.6 + i * 0.3) + i * 2
          o.children[1].position.set(cos(a) * 5.8, sin(a) * 2.2, 0)
        }),
    }
  },

  // a five-storey pagoda and a torii
  japan: (k) => {
    const g = k.group()
    for (let i = 0; i < 5; i++) {
      const s = 1 - i * 0.13,
        y = -5 + i * 1.75
      g.add(k.edges(new THREE.BoxGeometry(2.8 * s, 1, 2.8 * s), [0, y + 0.5, 0]))
      g.add(k.edges(new THREE.ConeGeometry(3.4 * s, 0.75, 4, 1, true), [0, y + 1.38, 0], [0, PI / 4, 0]))
    }
    g.add(
      k.lines([
        [
          [0, 3.6, 0],
          [0, 6, 0],
        ],
      ]),
      ...[4, 4.5, 5].map((y) => k.circle(0.32, 16, [0, y, 0], [PI / 2, 0, 0])),
    )
    const torii = k.group(
      k.edges(new THREE.CylinderGeometry(0.16, 0.2, 4.4, 8), [-1.4, -2.8, 0]),
      k.edges(new THREE.CylinderGeometry(0.16, 0.2, 4.4, 8), [1.4, -2.8, 0]),
      k.edges(new THREE.BoxGeometry(4.2, 0.3, 0.4), [0, -0.5, 0]),
      k.edges(new THREE.BoxGeometry(3.4, 0.2, 0.3), [0, -1.3, 0]),
    )
    torii.position.set(5.2, 0, 2)
    torii.scale.setScalar(0.85)
    g.add(torii)
    g.position.x = -1
    return { group: g }
  },

  desert: (k) => {
    const pyr = (s: number, x: number, z: number) => k.edges(new THREE.ConeGeometry(4 * s, 6 * s, 4, 1), [x, -5 + 3 * s, z], [0, PI / 4, 0])
    const dune = k.path(Array.from({ length: 41 }, (_, i) => [-8 + i * 0.4, -5 + 0.5 * sin(i * 0.4) + 0.3 * sin(i * 0.9), 3]))
    return { group: k.group(pyr(1.4, -1, -2), pyr(1, 4, 0), pyr(0.65, -5.6, 1), dune, k.circle(1.3, 40, [4.6, 4.4, -4])) }
  },
}

export function introEmblems() {
  const mat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  const k = kit(mat)
  const root = new THREE.Group()
  root.position.set(0, 0, -20)
  root.visible = false
  const made = new Map<string, Emblem>()
  let cur: Emblem | null = null,
    curId: string | null = null,
    pop = 1,
    fade = 0,
    t = 0
  const get = (id: string) => {
    if (!made.has(id)) {
      const e = (EMBLEMS[id] || EMBLEMS.monochrome)(k)
      e.group.visible = false
      root.add(e.group)
      made.set(id, e)
    }
    return made.get(id)!
  }
  return {
    root,
    mat,
    /** id: the theme on the payline, or null when the intro is over. color: the eased colour of that theme */
    update(dt: number, id: string | null, color: THREE.Color, mobile: boolean) {
      t += dt
      fade += ((id ? 1 : 0) - fade) * Math.min(1, dt * (id ? 3 : 2.5))
      root.visible = fade > 0.01
      if (!root.visible) return 0
      if (id && id !== curId) {
        if (cur) cur.group.visible = false
        curId = id
        cur = get(id)
        cur!.group.visible = true
        pop = 0
      }
      pop = Math.min(1, pop + dt * 6)
      const e = 1 - (1 - pop) ** 3
      root.scale.setScalar((mobile ? 0.9 : 1.3) * (0.8 + 0.2 * e))
      root.rotation.set(0.12 + sin(t * 0.4) * 0.05, sin(t * 0.45) * 0.6 + (1 - e) * 0.8, 0)
      cur?.update?.(t)
      mat.color.copy(color)
      const m = Math.max(mat.color.r, mat.color.g, mat.color.b)
      if (m > 0.001) mat.color.multiplyScalar(1 / m)
      mat.opacity = 0.75 * fade * (0.5 + 0.5 * e)
      return fade
    },
    dispose() {
      root.traverse((o: SceneNode) => o.geometry?.dispose())
      mat.dispose()
    },
  }
}
