// The skills ribbon's sheet: its mesh (outer face, inner face and the two edges of an open band), and the vertex shader's bend
// again on the CPU, for the outline of the layer that refracts the page behind it.
import * as THREE from 'three'
import { AMP_UPRIGHT, CAMERA_DIST, type RibbonShape } from './shape'

const THICKNESS = 12 // px between the sheet's two faces
const SLACK = 8 + 6 + 7 // px kept round the sheet: margin + the float animation + the tap ripple's lift
const DEG = Math.PI / 180

// A point of the outer face at view angle `th` (0 = front) and height y, bent like the vertex shader,
// projected to canvas CSS px
function bandPoint(loop: RibbonShape, th: number, y: number, rot: number, phase: number, flex: number): [x: number, y: number] {
  const theta = th - rot
  const side = 1 - Math.min(1, Math.max(0, Math.cos(th)))
  const wave = 2 * theta + phase
  const amp = loop.upright ? AMP_UPRIGHT : 1
  const lift = Math.sin(wave) * (4 + 24 * side + flex * 1.4) * amp
  const phi = Math.cos(wave) * (1.5 + 13 * side + flex * 0.9) * DEG * amp
  const r = loop.r - y * Math.sin(phi)
  const py = y * Math.cos(phi) + lift
  const px = Math.sin(th) * r
  const pz = Math.cos(th) * r
  // group: rotation.x = TILT, then pushed back by R; camera at CAMERA_DIST looking down -z
  const y2 = py * Math.cos(loop.tilt) - pz * Math.sin(loop.tilt)
  const z2 = py * Math.sin(loop.tilt) + pz * Math.cos(loop.tilt) - loop.r
  const k = CAMERA_DIST / (CAMERA_DIST - z2)
  // upright: the whole loop turned -90° in the screen plane (x → down, up → right)
  if (loop.upright) return [loop.cx + y2 * k, loop.cy + px * k]
  return [loop.cx + px * k, loop.cy - y2 * k]
}

// How far the sheet can reach from the loop's axis on screen (CSS px), at the strongest flex: the tilt
// drops the near edge and lifts the far one, the travelling wave and flex move both
export function reach(loop: RibbonShape) {
  const e = { up: 0, down: 0, left: 0, right: 0 }
  for (let i = 0; i < 48; i++) {
    const th = (i / 48) * Math.PI * 2
    for (let p = 0; p < 8; p++) {
      for (const y of [-loop.h / 2, loop.h / 2]) {
        const [x, yy] = bandPoint(loop, th, y, 0, (p / 8) * Math.PI * 2, 16)
        const dx = x - loop.cx
        const dy = yy - loop.cy
        e.up = Math.max(e.up, -dy)
        e.down = Math.max(e.down, dy)
        e.left = Math.max(e.left, -dx)
        e.right = Math.max(e.right, dx)
      }
    }
  }
  for (const key of ['up', 'down', 'left', 'right'] as const) e[key] += SLACK
  return e
}

// Seen from slightly above, the sheet's outline is the far top edge (right → left) plus the near bottom
// edge (left → right)
export function outline(loop: RibbonShape, rot: number, phase: number, flex: number) {
  const pts = []
  const STEPS = 40
  for (let i = 0; i <= STEPS; i++) pts.push(bandPoint(loop, Math.PI / 2 + (i / STEPS) * Math.PI, loop.h / 2, rot, phase, flex))
  for (let i = 0; i <= STEPS; i++) pts.push(bandPoint(loop, -Math.PI / 2 + (i / STEPS) * Math.PI, -loop.h / 2, rot, phase, flex))
  return `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`
}

/** The band's mesh, coarser on phones. */
export function buildBand(loop: RibbonShape, isPhone: boolean) {
  const SEG = isPhone ? 200 : 360 // round the loop
  const ROWS = isPhone ? 12 : 24 // up the sheet
  const band: number[] = []
  const kind: number[] = []
  const uvs: number[] = []
  const index: number[] = []
  const start = -loop.groupAngle / 2 // group 0 is centred on angle 0

  // a grid of (angle, a, b) points; `at` maps the grid to (height, radius). `ccw`: the triangles'
  // front faces point outward / up (counter-clockwise seen from there)
  const grid = (k: number, cols: number, rows: number, at: (v: number) => number[], ccw: boolean) => {
    const base = band.length / 3
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const u = i / cols
        const [y, r] = at(j / rows)
        band.push(start + u * Math.PI * 2, y, r)
        kind.push(k)
        uvs.push(u, j / rows)
      }
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = base + j * (cols + 1) + i
        const b = a + 1
        const c = a + cols + 1
        const d = c + 1
        if (ccw) index.push(a, b, c, b, d, c)
        else index.push(a, c, b, b, c, d)
      }
    }
  }

  grid(0, SEG, ROWS, (v) => [v * loop.h - loop.h / 2, loop.r], true) // outer face (faces out), v = 0 at the bottom
  grid(1, SEG, ROWS, (v) => [v * loop.h - loop.h / 2, loop.r - THICKNESS], false) // inner face (faces in)
  grid(2, SEG, 1, (v) => [loop.h / 2, loop.r - THICKNESS + v * THICKNESS], false) // top edge (faces up)
  grid(2, SEG, 1, (v) => [-loop.h / 2, loop.r - THICKNESS + v * THICKNESS], true) // bottom edge (faces down)

  const g = new THREE.BufferGeometry()
  g.setAttribute('aBand', new THREE.Float32BufferAttribute(band, 3))
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  // three needs a position attribute; the real positions are computed in the shader
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(band.length), 3))
  g.setIndex(index)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), loop.r + loop.h)
  return g
}
