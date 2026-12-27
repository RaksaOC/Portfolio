// The 14" MacBook Pro of the project viewer (deviceStage.ts), modelled in three.js. Sizes are in cm.
// The keyboard sits in a well cut into the metal, so its keys end level with it; the speakers run from the keys to the
// edges. Engraved: the site's CR mark, polished into the lid, and the name on the underside in the theme's font.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { CR } from './deviceStickers'

export const MAC = { W: 31.26, D: 22.12, T: 1.02, LH: 21.67, SW: 30.52, SH: 19.82, CHIN: 1.32 }

// rounded rectangle; `rb` rounds the bottom corners differently (0.001 for nearly square)
export function roundRect(w: number, h: number, r: number, cx = 0, cy = 0, rb = r) {
  const s = new THREE.Shape()
  const x = cx - w / 2,
    y = cy - h / 2
  r = Math.max(r, 0.001)
  rb = Math.max(rb, 0.001)
  s.moveTo(x + rb, y)
  s.lineTo(x + w - rb, y)
  s.absarc(x + w - rb, y + rb, rb, -Math.PI / 2, 0)
  s.lineTo(x + w, y + h - r)
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2)
  s.lineTo(x + r, y + h)
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI)
  s.lineTo(x, y + rb)
  s.absarc(x + rb, y + rb, rb, Math.PI, Math.PI * 1.5)
  return s
}

// a flat rounded rectangle whose UVs run 0..1 across it (for the screens)
export function panel(w: number, h: number, r: number, rb = r) {
  const g = new THREE.ShapeGeometry(roundRect(w, h, r, 0, 0, rb), 12)
  const p = g.attributes.position,
    uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5)
  uv.needsUpdate = true
  return g
}

// the keyboard of a 14" MacBook Pro: rows of [width in key units, legend]. Every row is 14.5 units.
// legend: c = one centred letter, t/b = shifted symbol over the key's own, bl/br = word in a bottom corner,
// tl/tr = modifier symbol in a top corner (with b, its name), fn = function key icon + name
/** What is printed on a key (see above). */
interface Legend {
  c?: string
  small?: boolean
  t?: string
  b?: string
  l?: string
  r?: string
  text?: string
  ic?: string
  fn?: string
  touch?: boolean
  led?: boolean
  globe?: boolean
  arrows?: boolean
  sign?: string
  word?: string
  end?: boolean
}
type KeySpec = [width: number, legend: Legend]
interface KeyCap {
  x: number
  z: number
  w: number
  d: number
  lg: Legend
}
const FN_ICONS = ['☼', '☀', '▤', '⌕', '◉', '☾', '◀◀', '▶‖', '▶▶', '◁', '◁)', '◁))']
const KEYS: KeySpec[][] = [
  [[1.5, { text: 'esc' }], ...FN_ICONS.map((ic, i): KeySpec => [1, { ic, fn: `F${i + 1}` }]), [1, { touch: true }]],
  [
    [1, { t: '~', b: '`' }],
    ...'1!2@3#4$5%6^7&8*9(0)'.match(/../g)!.map((p): KeySpec => [1, { t: p[1], b: p[0] }]),
    [1, { t: '_', b: '-' }],
    [1, { t: '+', b: '=' }],
    [1.5, { r: 'del' }],
  ],
  [
    [1.5, { l: 'tab' }],
    ...'QWERTYUIOP'.split('').map((c): KeySpec => [1, { c }]),
    [1, { t: '{', b: '[' }],
    [1, { t: '}', b: ']' }],
    [1, { t: '|', b: '\\' }],
  ],
  [
    [1.8, { l: 'caps', led: true }],
    ...'ASDFGHJKL'.split('').map((c): KeySpec => [1, { c }]),
    [1, { t: ':', b: ';' }],
    [1, { t: '"', b: "'" }],
    [1.7, { r: 'ret' }],
  ],
  [
    [2.3, { l: 'shift' }],
    ...'ZXCVBNM'.split('').map((c): KeySpec => [1, { c }]),
    [1, { t: '<', b: ',' }],
    [1, { t: '>', b: '.' }],
    [1, { t: '?', b: '/' }],
    [2.2, { r: 'shift' }],
  ],
  [
    [1, { globe: true }],
    [1, { sign: '⌃', word: 'control' }],
    [1, { sign: '⌥', word: 'option' }],
    [1.25, { sign: '⌘', word: 'command' }],
    [5, {}],
    [1.25, { sign: '⌘', word: 'command', end: true }],
    [1, { sign: '⌥', word: 'option', end: true }],
    [3, { arrows: true }],
  ],
]
const U = 1.88,
  GAP = 0.2,
  FN_PITCH = U,
  PAD = 0.2 // the function row is full height, as on every MacBook Pro since 2021
const KB_W = 14.5 * U + PAD * 2 - GAP,
  KB_D = FN_PITCH + 5 * U + PAD * 2 - GAP

// every key cap: centre (x, z from the top-left of the keyboard well), size and legend
function keyCaps() {
  const caps: KeyCap[] = []
  let z = PAD
  KEYS.forEach((row, r) => {
    const pitch = r === 0 ? FN_PITCH : U,
      d = pitch - GAP
    let x = PAD
    for (const [w, lg] of row) {
      if (lg.arrows) {
        const hd = (d - 0.08) / 2
        caps.push({ x: x + U / 2 - GAP / 2, z: z + d - hd / 2, w: U - GAP, d: hd, lg: { c: '◀', small: true } })
        caps.push({ x: x + U * 1.5 - GAP / 2, z: z + hd / 2, w: U - GAP, d: hd, lg: { c: '▲', small: true } })
        caps.push({ x: x + U * 1.5 - GAP / 2, z: z + d - hd / 2, w: U - GAP, d: hd, lg: { c: '▼', small: true } })
        caps.push({ x: x + U * 2.5 - GAP / 2, z: z + d - hd / 2, w: U - GAP, d: hd, lg: { c: '▶', small: true } })
      } else {
        caps.push({ x: x + (w * U - GAP) / 2, z: z + d / 2, w: w * U - GAP, d, lg })
      }
      x += w * U
    }
    z += pitch
  })
  return caps
}

// the signs on the keys, each on a 24 square
const SIGN: Record<string, string> = {
  tab: 'M2 12h16.500M12 5.500L18.500 12 12 18.500M21.500 5.500v13',
  shift: 'M12 3.500L3.500 12.500H8V20h8v-7.500h4.500z',
  caps: 'M12 2L3.500 10.500H8V16h8v-5.500h4.500zM8 19h8v3H8z',
  ret: 'M20.500 5.500v5a3 3 0 0 1-3 3H4M8.500 8.500l-5 5 5 5',
  del: 'M8 5.500h14v13H8L2 12zM12 9l6 6M18 9l-6 6',
  dim: 'M12 8.700a3.300 3.300 0 1 0 .01 0zM12 3.500v.6M12 19.900v.6M3.500 12h.6M19.900 12h.6M6 6l.4.4M17.600 17.600l.4.4M18 6l-.4.4M6.400 17.600l-.4.4',
  bright:
    'M12 8a4 4 0 1 0 .01 0zM12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M19 5l-1.700 1.700M6.700 17.300L5 19',
  mission: 'M2 5h9v6H2zM2 14h9v5H2zM14.500 5H22v14h-7.500z',
  search: 'M10 3.500a6.500 6.500 0 1 0 .01 0zM15 15l6 6',
  mic: 'M12 2.500a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0v-6a3 3 0 0 1 3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V22M8.500 22h7',
  moon: 'M9 3.500A9 9 0 1 0 20.500 15 8 8 0 0 1 9 3.500z',
  rew: 'M12 6v12L2.500 12zM22 6v12l-9.500-6z',
  play: 'M2.500 5.500v13L13 12zM16.500 5.500v13M21 5.500v13',
  ff: 'M12 6v12l9.500-6zM2 6v12l9.500-6z',
  mute: 'M3 9.500h4L12 5v14l-5-4.500H3zM3 3l18 18',
  low: 'M5 9.500h4L14 5v14l-5-4.500H5zM17.500 9.500a4 4 0 0 1 0 5',
  loud: 'M1.500 9.500h4L10.500 5v14l-5-4.500h-4zM14 9.500a4 4 0 0 1 0 5M17 7.500a7.500 7.500 0 0 1 0 9M20 5.500a11 11 0 0 1 0 13',
}
const FSIGN = ['dim', 'bright', 'mission', 'search', 'mic', 'moon', 'rew', 'play', 'ff', 'mute', 'low', 'loud']
// the legends, white on transparent, drawn to lie on the key tops. Places and sizes are measured from a real keyboard
function legendTexture(caps: KeyCap[]) {
  const k = 80 // px per cm
  const c = document.createElement('canvas')
  c.width = Math.round(KB_W * k)
  c.height = Math.round(KB_D * k)
  const x = c.getContext('2d')!
  x.fillStyle = x.strokeStyle = '#fff'
  x.textBaseline = 'middle'
  x.lineJoin = x.lineCap = 'round'
  const text = (s: string, a: number, b: number, px: number, wt = 500, al: CanvasTextAlign = 'center') => {
    x.font = `${wt} ${px}px -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif`
    x.textAlign = al
    x.fillText(s, a, b)
  }
  const sign = (n: string, a: number, b: number, z = 34, w = 2) => {
    x.save()
    x.translate(a - z / 2, b - z / 2)
    x.scale(z / 24, z / 24)
    x.lineWidth = w
    x.stroke(new Path2D(SIGN[n]))
    x.restore()
  }
  let f = 0
  for (const { x: cx0, z: cz0, w, d, lg } of caps) {
    const cx = cx0 * k,
      cy = cz0 * k,
      hw = (w * k) / 2,
      hd = (d * k) / 2,
      L = cx - hw + 13,
      R = cx + hw - 13
    if (lg.c && lg.small) {
      const [ux, uy] = ({ '◀': [-1, 0], '▲': [0, -1], '▼': [0, 1], '▶': [1, 0] } as Record<string, number[]>)[lg.c],
        q = 9
      x.beginPath()
      x.moveTo(cx + ux * q, cy + uy * q)
      x.lineTo(cx - ux * q + uy * q, cy - uy * q + ux * q)
      x.lineTo(cx - ux * q - uy * q, cy - uy * q - ux * q)
      x.fill()
    } else if (lg.c) text(lg.c, cx, cy + 2, 43, 400)
    if (lg.t) {
      const num = /[0-9`]/.test(lg.b!)
      text(lg.t, cx, cy - (num ? 32 : 28), num ? 31 : 35, 480)
      text(lg.b!, cx, cy + (num ? 20 : 26), num ? 41 : 35, 450)
    }
    if (lg.word) {
      text(lg.word, cx, cy + 33, 33, 560)
      const half = x.measureText(lg.word).width / 2 // the sign stands over the word's outer end
      const z = 38,
        a = lg.end ? cx + half - z / 2 : cx - half + z / 2
      x.lineWidth = 2.6
      x.save()
      x.translate(a, cy - 32)
      x.scale(1.36, 1.36)
      x.translate(-a, 32 - cy)
      if (lg.sign === '⌃') {
        x.beginPath()
        x.moveTo(a - 10, cy - 27)
        x.lineTo(a, cy - 38)
        x.lineTo(a + 10, cy - 27)
        x.stroke()
      } else if (lg.sign === '⌥') {
        x.beginPath()
        x.moveTo(a - 14, cy - 43)
        x.lineTo(a - 5, cy - 43)
        x.lineTo(a + 5, cy - 22)
        x.lineTo(a + 14, cy - 22)
        x.moveTo(a + 4, cy - 43)
        x.lineTo(a + 14, cy - 43)
        x.stroke()
      } else {
        const s = 5,
          o = 13,
          b = cy - 32
        x.beginPath()
        x.rect(a - s, b - s, s * 2, s * 2)
        for (const [i, j] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const r = (o - s) / 2
          x.moveTo(a + i * s, b + j * s)
          x.lineTo(a + i * s, b + j * (s + r))
          x.arc(
            a + i * (s + r),
            b + j * (s + r),
            r,
            i < 0 ? 0 : Math.PI,
            (i < 0 ? 0 : Math.PI) + i * j * -1.5 * Math.PI * -1,
            i * j > 0 ? false : true,
          )
          x.lineTo(a + i * s, b + j * s)
        }
        x.stroke()
      }
      x.restore()
    }
    if (lg.text) text(lg.text, L, cy + 31, 34, 560, 'left')
    if (lg.l) sign(lg.l, L + 20, cy + 28, 43, 2.1)
    if (lg.r) sign(lg.r, R - 20, cy + 28, 43, 2.1)
    if (lg.led) {
      x.beginPath()
      x.arc(L + 5, cy - 34, 5, 0, 7)
      x.fill()
    }
    if (lg.fn) {
      sign(FSIGN[f++], cx, cy - 22, 48, 2)
      text(lg.fn, cx, cy + 33, 26, 650)
    }
    if (lg.globe) {
      const gx = cx - 34,
        gy = cy + 30,
        r = 18
      text('fn', cx + 27, cy + 32, 34, 560)
      x.lineWidth = 2.2
      x.beginPath()
      x.arc(gx, gy, r, 0, Math.PI * 2)
      x.stroke()
      x.beginPath()
      x.ellipse(gx, gy, r * 0.45, r, 0, 0, Math.PI * 2)
      x.moveTo(gx - r, gy)
      x.lineTo(gx + r, gy)
      x.moveTo(gx, gy - r)
      x.lineTo(gx, gy + r)
      x.moveTo(gx - 13, gy - 7)
      x.lineTo(gx + 13, gy - 7)
      x.moveTo(gx - 13, gy + 7)
      x.lineTo(gx + 13, gy + 7)
      x.stroke()
    }
    if (lg.touch) {
      x.lineWidth = 2
      x.globalAlpha = 0.35
      x.beginPath()
      x.arc(cx, cy, Math.min(hw, hd) - 0.12 * k, 0, Math.PI * 2)
      x.stroke()
      x.globalAlpha = 1
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// speaker grille: rows of tiny holes
function grilleTexture(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.round(w / 0.125) * 8
  c.height = Math.round(h / 0.125) * 8
  const x = c.getContext('2d')!
  x.fillStyle = '#000'
  for (let j = 4; j < c.height; j += 8)
    for (let i = 4; i < c.width - 2; i += 8) {
      x.beginPath()
      x.arc(i, j, 2, 0, Math.PI * 2)
      x.fill()
    }
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 16
  return t
}

// a flat-sided slab with crisp edges: a rounded outline (corners rTop / rBot) pushed out by `depth`
export function slab(w: number, h: number, rTop: number, rBot: number, depth: number, bevel = 0.045, hole: THREE.Path | null = null) {
  const s = roundRect(w - bevel * 2, h - bevel * 2, rTop - bevel, 0, 0, rBot - bevel)
  if (hole) s.holes.push(hole)
  const g = new THREE.ExtrudeGeometry(s, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 20,
  })
  g.translate(0, 0, bevel)
  return g
}

const KEY_H = 0.006,
  KEY_Y = -0.15 // the legends and the middle of a key, from the top of the metal
const MARK = 5.4 // the side of the square the CR mark is drawn in; the mark itself is a little over half of it

/* ---------- engravings: white on black, used as alpha ---------- */
function engraving(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d')!
  x.fillStyle = '#000'
  x.fillRect(0, 0, w, h)
  x.fillStyle = x.strokeStyle = '#fff'
  draw(x)
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 16
  return t
}
const markTexture = () =>
  engraving(1024, 1024, (x) => {
    x.scale(16, 16) // its box is 64 units
    x.lineWidth = 7
    x.lineCap = x.lineJoin = 'round'
    CR.forEach((p) => x.stroke(p))
  })
const nameTexture = () =>
  engraving(2048, 512, (x) => {
    const font = getComputedStyle(document.documentElement).getPropertyValue('--look-display').trim() || 'system-ui, sans-serif'
    const set = (px: number) => {
      x.font = `800 ${px}px ${font}`
    }
    set(300)
    set(Math.min(380, (300 * 1940) / x.measureText('CHANRAKSA').width))
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillText('CHANRAKSA', 1024, 266)
  })

/** the laptop; `vid` in its userData is a plane over the screen for a playing video */
export function laptop(
  m: {
    alu: THREE.MeshPhysicalMaterial
    well: THREE.MeshStandardMaterial
    pad: THREE.MeshPhysicalMaterial
    key: THREE.MeshStandardMaterial
    hinge: THREE.MeshStandardMaterial
    glass: THREE.MeshPhysicalMaterial
    phone: THREE.MeshPhysicalMaterial
    backGlass: THREE.MeshPhysicalMaterial
    lens: THREE.MeshStandardMaterial
    glint: THREE.MeshBasicMaterial
    flash: THREE.MeshStandardMaterial
    port: THREE.MeshStandardMaterial
    mirror: THREE.MeshStandardMaterial
    edge: THREE.MeshStandardMaterial
    cut: THREE.MeshStandardMaterial
    feet: THREE.MeshStandardMaterial
  },
  screenMat: THREE.MeshBasicMaterial,
  shadowTex: THREE.CanvasTexture,
  stickerMat: THREE.MeshStandardMaterial,
) {
  const { W, D, T, LH, SW, SH, CHIN } = MAC
  const g = new THREE.Group()

  // the base: flat sides, crisp top edge, round corners seen from above
  // the keyboard sits in a well cut into it, so its keys end level with the metal
  const top = T + 0.003,
    wellZ = -D / 2 + 1.0 + KB_D / 2,
    WELL = 0.36,
    RIM = 0.06
  const hole = () =>
    new THREE.Path(
      roundRect(KB_W + RIM * 2, KB_D + RIM * 2, 0.4)
        .getPoints(10)
        .map((p) => new THREE.Vector2(p.x, p.y - wellZ))
        .reverse(),
    )
  const baseGeo = slab(W, D, 1.0, 1.0, T, 0.045, hole())
  baseGeo.rotateX(-Math.PI / 2) // outline in x/z, thickness up
  const base = new THREE.Mesh(baseGeo, m.alu)
  g.add(base)
  // ports: MagSafe, two Thunderbolt and the headphone jack on the left; HDMI, Thunderbolt and SD on the right
  const port = (side: number, z: number, len: number, hgt: number, y = T * 0.5) => {
    const p = new THREE.Mesh(new RoundedBoxGeometry(0.04, hgt, len, 2, Math.min(hgt, len) * 0.45), m.port)
    p.position.set(side * (W / 2 + 0.003), y, z)
    g.add(p)
  }
  // all in the back half, as in Apple's side views: left MagSafe, Thunderbolt x2, audio; right HDMI, Thunderbolt, SD
  port(-1, -8.4, 1.6, 0.3)
  port(-1, -6.4, 0.86, 0.28)
  port(-1, -5.1, 0.86, 0.28)
  port(-1, -3.7, 0.36, 0.36)
  port(1, -8.4, 1.45, 0.36)
  port(1, -6.4, 0.86, 0.28)
  port(1, -4.0, 2.3, 0.12)
  // the scoop at the front edge, to open the lid
  const scoop = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(6.2, 0.34, 0.17), 8), m.well)
  scoop.position.set(0, T - 0.2, D / 2 + 0.003)
  scoop.material = m.hinge
  g.add(scoop)
  // feet
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 28), m.feet)
      f.position.set(sx * (W / 2 - 2.0), -0.05, sz * (D / 2 - 2.0))
      g.add(f)
    }

  const wellGeo = new THREE.ShapeGeometry(roundRect(KB_W + RIM * 2, KB_D + RIM * 2, 0.4), 8)
  const floor = new THREE.Mesh(wellGeo, m.well)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, T - WELL, wellZ)
  // the well's black walls, and the metal that closes it underneath
  const wall = new THREE.Mesh(
    new THREE.ExtrudeGeometry(
      (() => {
        const s = roundRect(KB_W + RIM * 2 + 0.2, KB_D + RIM * 2 + 0.2, 0.5)
        s.holes.push(
          new THREE.Path(
            roundRect(KB_W + 0.02, KB_D + 0.02, 0.36)
              .getPoints(10)
              .reverse(),
          ),
        )
        return s
      })(),
      { depth: WELL - 0.07, bevelEnabled: false, curveSegments: 10 },
    ),
    m.well,
  )
  wall.rotation.x = -Math.PI / 2
  wall.position.set(0, T - WELL, wellZ)
  const lidUnder = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(KB_W + RIM * 2 + 0.01, KB_D + RIM * 2 + 0.01, 0.4), 10), m.alu)
  lidUnder.rotation.x = Math.PI / 2
  lidUnder.position.set(0, -0.001, wellZ)
  g.add(floor, wall, lidUnder)

  const caps = keyCaps()
  const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 0.3, 1, 2, 0.05), m.key, caps.length)
  const o = new THREE.Object3D()
  caps.forEach((cp, i) => {
    o.position.set(cp.x - KB_W / 2, T + KEY_Y, wellZ - KB_D / 2 + cp.z)
    o.scale.set(cp.w, 1, cp.d)
    o.updateMatrix()
    keys.setMatrixAt(i, o.matrix)
  })
  g.add(keys)
  const legends = new THREE.Mesh(
    new THREE.PlaneGeometry(KB_W, KB_D),
    new THREE.MeshBasicMaterial({ map: legendTexture(caps), color: 0xf2f2f4, transparent: true, depthWrite: false, toneMapped: false }),
  )
  legends.rotation.x = -Math.PI / 2
  legends.position.set(0, top + KEY_H, wellZ)
  g.add(legends)

  // speaker grilles either side of the keyboard: from its well to the edge of the metal, and as deep as the keys
  const gIn = KB_W / 2 + RIM + 0.14,
    gOut = W / 2 - 0.3,
    gD = KB_D + RIM * 2,
    gt = grilleTexture(gOut - gIn, gD)
  for (const s of [-1, 1]) {
    const gr = new THREE.Mesh(
      new THREE.PlaneGeometry(gOut - gIn, gD),
      new THREE.MeshBasicMaterial({ map: gt, transparent: true, opacity: 0.55, depthWrite: false }),
    )
    gr.rotation.x = -Math.PI / 2
    gr.position.set((s * (gIn + gOut)) / 2, top + 0.012, wellZ)
    g.add(gr)
  }

  // trackpad, with the fine gap around it
  const padZ = wellZ + KB_D / 2 + 0.5 + 4.25
  const rim = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(15.06, 8.56, 0.58), 8), m.hinge)
  rim.rotation.x = -Math.PI / 2
  rim.position.set(0, top, padZ)
  g.add(rim)
  const pad = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(15, 8.5, 0.55), 8), m.pad)
  pad.rotation.x = -Math.PI / 2
  pad.position.set(0, top + 0.015, padZ)
  g.add(pad)

  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, W - 6, 24), m.hinge)
  hinge.rotation.z = Math.PI / 2
  hinge.position.set(0, T - 0.3, -D / 2 + 0.12) // tucked in at the back, behind the lid
  g.add(hinge)

  // the lid, hinged at the back, turned just past upright: a thin slab, the screen almost to its edges
  const lid = new THREE.Group()
  lid.position.set(0, T + 0.02, -D / 2 + 0.45)
  lid.rotation.x = -0.2
  // as deep as the base: it reaches a little under the hinge, so shut the two are one block
  const shellGeo = slab(W, D, 1.0, 1.0, 0.48, 0.035)
  shellGeo.translate(0, D / 2 - 0.45, -0.48)
  lid.add(new THREE.Mesh(shellGeo, m.alu))
  const bezel = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(W - 0.12, LH - 0.12, 0.9, 0, 0, 0.26), 12), m.glass)
  bezel.position.set(0, LH / 2, 0.01)
  lid.add(bezel)
  const screen = new THREE.Mesh(panel(SW, SH, 0.55, 0.08), screenMat)
  screen.position.set(0, CHIN + SH / 2, 0.03)
  lid.add(screen)
  // a video plays on its own small texture, laid over the window (cheaper than redrawing the whole desktop)
  const vid = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }))
  vid.position.z = 0.012
  vid.visible = false
  screen.add(vid)
  g.userData.vid = vid
  // the notch, cut into the top of the screen, and its camera
  const notch = new THREE.Mesh(
    new THREE.ShapeGeometry(roundRect(2.6, 0.62, 0.0, 0, 0, 0.16), 6),
    new THREE.MeshBasicMaterial({ color: 0x000000 }),
  )
  notch.position.set(0, CHIN + SH - 0.18, 0.05)
  lid.add(notch)
  const cam = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), m.lens)
  cam.position.set(0, CHIN + SH - 0.1, 0.06)
  lid.add(cam)
  g.add(lid)

  // the back of the lid: the stickers, and the mark polished into the metal like a mirror, with a dark edge above it
  const backY = D / 2 - 0.45
  const stk = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.4, D - 1.4), stickerMat)
  stk.rotation.y = Math.PI
  stk.position.set(0, backY, -0.485)
  lid.add(stk)
  const markMap = markTexture(),
    markGeo = new THREE.PlaneGeometry(MARK, MARK)
  m.mirror.alphaMap = m.edge.alphaMap = markMap
  const mark = new THREE.Mesh(markGeo, m.mirror),
    edge = new THREE.Mesh(markGeo, m.edge)
  mark.rotation.y = edge.rotation.y = Math.PI
  mark.position.set(0, backY, -0.492)
  edge.position.set(0.025, backY + 0.05, -0.489)
  mark.renderOrder = 2
  edge.renderOrder = 1
  lid.add(edge, mark)

  // the name cut into the underside
  m.cut.alphaMap = nameTexture()
  const name = new THREE.Mesh(new THREE.PlaneGeometry(24, 6), m.cut)
  name.rotation.x = Math.PI / 2
  name.position.y = -0.008
  g.add(name)

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 1.55, D * 1.7),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(0, -0.6, 0.5)
  shadow.userData.noFit = true
  g.add(shadow)
  return g
}
