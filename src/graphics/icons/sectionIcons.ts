// The 3D icons over the sections (SectionIcon.vue): each built from extruded shapes in the materials it is given, which
// take the theme's colours and flavour (graphics/frames/sectionFlavors.ts).
import * as THREE from 'three'
import { portraitFrame, type PortraitFrame } from '../frames/portraitFrames'
import type { SceneNode } from '../../models'

export type SectionIconName = 'about' | 'skills' | 'projects' | 'experience' | 'contact'
/** The theme's colours behind the portrait. */
export interface PhotoColors {
  accent: THREE.Color
  light: THREE.Color
  dark: THREE.Color
}
/** What an icon is made of. The portrait adds the two functions that repaint it. */
export interface IconMaterials {
  fill: THREE.MeshStandardMaterial
  edge: THREE.LineBasicMaterial
  dash: THREE.LineDashedMaterial & { dashOffset?: number }
  solid: THREE.MeshBasicMaterial
  photo: THREE.MeshBasicMaterial
  back: THREE.MeshStandardMaterial
  metal: THREE.MeshStandardMaterial
  metal2: THREE.MeshStandardMaterial
  matte: THREE.MeshStandardMaterial
  matte2: THREE.MeshStandardMaterial
  dark: THREE.MeshStandardMaterial
  alt: THREE.MeshBasicMaterial
  dust: THREE.PointsMaterial
  night: boolean
  /** Repaint the photo's backdrop in the theme's colours. */
  photoPaint?: (colors: PhotoColors) => void
  /** Put the photo in the theme's frame. */
  frameFor?: (id: string) => void
}
export type PartMaker = (geometry: THREE.BufferGeometry, edgeAngle?: number) => THREE.Group
interface SectionIcon {
  group: THREE.Group
  update: (t: number) => void
}
type IconBuilder = (part: PartMaker, mats: IconMaterials, image: string | string[]) => SectionIcon

/* ---------- 2D shape helpers ---------- */

// Thick polyline → closed polygon (miter joins)
function stroke(pts: number[][], w: number) {
  const v = pts.map(([x, y]) => new THREE.Vector2(x, y))
  const left: THREE.Vector2[] = [],
    right: THREE.Vector2[] = []
  v.forEach((p, i) => {
    const prev = v[i - 1],
      next = v[i + 1]
    const nOf = (a: THREE.Vector2, b: THREE.Vector2) => {
      const d = b.clone().sub(a).normalize()
      return new THREE.Vector2(-d.y, d.x)
    }
    let n,
      len = w / 2
    if (!prev) n = nOf(p, next)
    else if (!next) n = nOf(prev, p)
    else {
      const n1 = nOf(prev, p),
        n2 = nOf(p, next)
      n = n1.clone().add(n2).normalize()
      len = w / 2 / Math.max(0.3, n.dot(n1))
    }
    left.push(p.clone().addScaledVector(n, len))
    right.push(p.clone().addScaledVector(n, -len))
  })
  return new THREE.Shape([...left, ...right.reverse()])
}

function roundedRect(path: THREE.Shape, x: number, y: number, w: number, h: number, r: number) {
  path.moveTo(x + r, y)
  path.lineTo(x + w - r, y)
  path.quadraticCurveTo(x + w, y, x + w, y + r)
  path.lineTo(x + w, y + h - r)
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  path.lineTo(x + r, y + h)
  path.quadraticCurveTo(x, y + h, x, y + h - r)
  path.lineTo(x, y + r)
  path.quadraticCurveTo(x, y, x + r, y)
  return path
}

function gearShape(teeth: number, rRoot: number, rTip: number, rHole: number) {
  const s = new THREE.Shape()
  const step = (Math.PI * 2) / teeth
  for (let i = 0; i < teeth; i++) {
    const a = i * step
    const pts = [
      [a, rRoot],
      [a + step * 0.18, rTip],
      [a + step * 0.5, rTip],
      [a + step * 0.68, rRoot],
    ]
    pts.forEach(([ang, r], j) => {
      const x = Math.cos(ang) * r,
        y = Math.sin(ang) * r
      if (i === 0 && j === 0) s.moveTo(x, y)
      else s.lineTo(x, y)
    })
  }
  s.closePath()
  const hole = new THREE.Path()
  hole.absarc(0, 0, rHole, 0, Math.PI * 2, true)
  s.holes.push(hole)
  return s
}

const extrude = (shape: THREE.Shape, depth = 0.45, bevel = 0.06) => {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 32,
  })
  g.center()
  return g
}

/* ---------- the icons ---------- */

export function makeParts(mats: IconMaterials): PartMaker {
  // Mesh with translucent fill + crisp edge lines
  return (geom, edgeAngle = 30) => {
    const g = new THREE.Group()
    g.add(new THREE.Mesh(geom, mats.fill))
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, edgeAngle), mats.edge))
    return g
  }
}

export const ICONS: Record<SectionIconName, IconBuilder> = {
  skills(part) {
    const group = new THREE.Group()
    const w = 0.34
    const lt = part(
      extrude(
        stroke(
          [
            [-0.7, 1],
            [-1.65, 0],
            [-0.7, -1],
          ],
          w,
        ),
      ),
    )
    const gt = part(
      extrude(
        stroke(
          [
            [0.7, 1],
            [1.65, 0],
            [0.7, -1],
          ],
          w,
        ),
      ),
    )
    const sl = part(
      extrude(
        stroke(
          [
            [0.38, 1.25],
            [-0.38, -1.25],
          ],
          w,
        ),
      ),
    )
    lt.position.x = -1.15
    gt.position.x = 1.15
    group.add(lt, gt, sl)
    return {
      group,
      update(t: number) {
        const k = Math.sin(t * 1.4) * 0.12
        lt.position.x = -1.15 - k
        gt.position.x = 1.15 + k
        sl.rotation.y = t * 0.8
      },
    }
  },

  // three layers, stacked (the side pill's icon): they breathe apart and the top one turns
  projects(part) {
    const group = new THREE.Group()
    const plate = (s: number, d: number) => {
      const g = extrude(roundedRect(new THREE.Shape(), -s / 2, -s / 2, s, s, 0.22), d, 0.05)
      g.rotateX(-Math.PI / 2)
      g.rotateY(Math.PI / 4)
      return part(g, 25)
    }
    const layers = [plate(2.5, 0.16), plate(2.5, 0.16), plate(2.5, 0.16)]
    layers.forEach((l) => group.add(l))
    group.rotation.x = 0.42
    return {
      group,
      update(t: number) {
        const gap = 0.78 + Math.sin(t * 1.3) * 0.14
        layers.forEach((l, i) => {
          l.position.y = (1 - i) * gap
        })
        layers[0].rotation.y = Math.sin(t * 0.8) * 0.35
        layers[2].rotation.y = -Math.sin(t * 0.8) * 0.12
      },
    }
  },

  experience(part) {
    const group = new THREE.Group()
    const body = part(extrude(roundedRect(new THREE.Shape(), -1.6, -1.05, 3.2, 2.1, 0.28), 0.8, 0.08))
    const handle = part(
      extrude(
        stroke(
          [
            [-0.5, 0],
            [-0.5, 0.45],
            [0.5, 0.45],
            [0.5, 0],
          ],
          0.2,
        ),
        0.3,
      ),
    )
    handle.position.set(0, 1.3, 0)
    const band = part(new THREE.BoxGeometry(3.25, 0.14, 0.95))
    band.position.y = 0.15
    const clasp = part(extrude(roundedRect(new THREE.Shape(), -0.25, -0.18, 0.5, 0.36, 0.08), 0.12, 0.03))
    clasp.position.set(0, 0.15, 0.5)
    group.add(body, handle, band, clasp)
    return {
      group,
      update(t: number) {
        handle.rotation.x = Math.sin(t * 1.2) * 0.12
      },
    }
  },

  contact(part, mats) {
    const group = new THREE.Group()
    // Folded paper plane (nose along +x)
    const N = [1.9, 0, 0],
      C = [-1.1, 0, 0],
      L = [-1.4, 0.05, 1.3],
      R = [-1.4, 0.05, -1.3],
      K = [-1.25, -0.55, 0]
    const tri = [N, C, L, N, R, C, N, C, K].flat()
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3))
    geom.computeVertexNormals()
    const plane = part(geom, 1)
    plane.rotation.set(-0.35, -0.5, 0.35)

    // Dashed flight trail behind it
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.2, -1.7, -0.5),
      new THREE.Vector3(-3.0, -0.4, 0),
      new THREE.Vector3(-2.2, -1.3, 0.2),
      new THREE.Vector3(-1.2, -0.45, 0),
    ])
    const trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(60)), mats.dash)
    trail.computeLineDistances()

    const flyer = new THREE.Group()
    flyer.add(plane)
    group.add(flyer, trail)
    return {
      group,
      update(t: number) {
        flyer.position.set(Math.sin(t * 0.9) * 0.15, Math.sin(t * 1.3) * 0.2, 0)
        plane.rotation.x = -0.35 + Math.sin(t * 1.3) * 0.12
        mats.dash.dashOffset = -t * 0.8
      },
    }
  },

  about(part, mats, img) {
    const group = new THREE.Group()
    const photo = new THREE.Mesh(new THREE.BufferGeometry(), mats.photo)
    // The photo is a cut-out (transparent background): it's composited onto a studio-style backdrop painted
    // in the active theme's colours (repainted when the theme / look changes, see paint() below): the
    // theme's background tinted with its accent, a soft light behind the head and shoulders, a vignette,
    // and a soft shadow under the portrait to lift it off the backdrop.
    // Several photos: every SWAP_EVERY seconds (while on screen) the card turns edge-on, swaps to a random
    // different one and turns back. Only the current and the next picture are ever loaded.
    const list = ([] as string[]).concat(img || []).filter(Boolean)
    let swap: (() => boolean) | null = null // () => true once the next picture is shown, false while it's still loading
    let nextReady = () => false
    if (list.length) {
      const S = 768
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = S
      const tex = new THREE.CanvasTexture(canvas)
      tex.colorSpace = THREE.SRGBColorSpace
      const load = (src: string) => {
        const im = new Image()
        im.decoding = 'async'
        im.src = src
        return im
      }
      // a random index other than i
      const other = (i: number) => (list.length < 2 ? i : (i + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length)
      let idx = Math.floor(Math.random() * list.length)
      let pic: HTMLImageElement | null = load(list[idx])
      let nextIdx = other(idx)
      let nextPic: HTMLImageElement | null = null
      let colors: PhotoColors | null = null
      const rgba = (c: THREE.Color, a: number) => `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${a})`
      const draw = () => {
        if (!colors || !pic!.naturalWidth) return
        const g = canvas.getContext('2d')!
        const { accent, dark: bg } = colors
        const white = new THREE.Color(1, 1, 1)
        const lum = 0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b
        const night = lum < 0.5
        // backdrop: the page background, tinted by the accent, a touch lighter toward the top
        const base = g.createLinearGradient(0, 0, 0, S)
        base.addColorStop(0, rgba(bg.clone().lerp(accent, night ? 0.34 : 0.1), 1))
        base.addColorStop(
          1,
          rgba(
            bg
              .clone()
              .lerp(accent, night ? 0.1 : 0.2)
              .lerp(new THREE.Color(0.5, 0.5, 0.5), night ? 0 : 0.18),
            1,
          ),
        )
        g.fillStyle = base
        g.fillRect(0, 0, S, S)
        // studio light behind the head and shoulders
        const glow = g.createRadialGradient(S * 0.5, S * 0.34, 0, S * 0.5, S * 0.42, S * 0.6)
        const lamp = accent.clone().lerp(white, night ? 0.55 : 0.9)
        glow.addColorStop(0, rgba(lamp, night ? 0.5 : 0.75))
        glow.addColorStop(0.55, rgba(lamp, night ? 0.14 : 0.25))
        glow.addColorStop(1, rgba(lamp, 0))
        g.fillStyle = glow
        g.fillRect(0, 0, S, S)
        // vignette
        const vig = g.createRadialGradient(S * 0.5, S * 0.45, S * 0.35, S * 0.5, S * 0.5, S * 0.78)
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
        vig.addColorStop(1, `rgba(0, 0, 0, ${night ? 0.38 : 0.14})`)
        g.fillStyle = vig
        g.fillRect(0, 0, S, S)
        // the portrait, square-cropped (portraits keep the upper part: face, shoulders, crossed arms)
        const w = pic!.naturalWidth,
          h = pic!.naturalHeight
        const side = Math.min(w, h)
        const sx = (w - side) / 2
        const sy = h > w ? (h - side) * 0.28 : 0
        g.save()
        g.shadowColor = `rgba(0, 0, 0, ${night ? 0.45 : 0.25})`
        g.shadowBlur = S * 0.035
        g.shadowOffsetY = S * 0.012
        g.drawImage(pic!, sx, sy, side, side, 0, 0, S, S)
        g.restore()
        tex.needsUpdate = true
      }
      pic.onload = () => {
        mats.photo.map = tex
        mats.photo.needsUpdate = true
        draw()
        if (list.length > 1) nextPic = load(list[nextIdx])
      }
      nextReady = () => !!nextPic?.complete && nextPic.naturalWidth > 0
      swap = () => {
        if (!nextReady()) return false
        pic = nextPic
        idx = nextIdx
        draw()
        nextIdx = other(idx)
        nextPic = load(list[nextIdx])
        return true
      }
      mats.photoPaint = (c) => {
        colors = c
        draw()
      }
    }
    // The frame belongs to the theme (portraitFrames.ts): rebuilt when the theme or light / dark changes
    const back = new THREE.Mesh(new THREE.BufferGeometry(), mats.back)
    let frame: PortraitFrame | null = null
    mats.frameFor = (id) => {
      if (frame) {
        for (const g of [frame.card, frame.still]) {
          g.removeFromParent()
          g.remove(photo, back)
          g.traverse((o: SceneNode) => {
            o.geometry?.dispose()
            if (o.material && !Object.values(mats).includes(o.material)) (o.material as THREE.Material).dispose()
          })
        }
      }
      frame = portraitFrame(id, mats, part)
      const { shape, r, x = 0, y = 0 } = frame
      photo.geometry.dispose()
      photo.geometry = new THREE.ShapeGeometry(shape, 24)
      const uv = photo.geometry.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + r) / (2 * r), (uv.getY(i) + r) / (2 * r))
      photo.position.set(x, y, 0.02)
      back.geometry.dispose()
      back.geometry = new THREE.ShapeGeometry((frame.back as THREE.Shape) || shape, 24)
      back.position.set(x, y, -0.05)
      back.visible = frame.back !== false
      frame.card.add(back, photo)
      group.add(frame.card, frame.still)
    }
    const SWAP_EVERY = 10 // s
    const PHOTO_OPACITY = mats.photo.opacity
    const FLIP = 0.9 // s for the whole turn
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let lastSwap: number | null = null
    let flipAt: number | null = null
    let swapped = false
    return {
      group,
      update(t: number) {
        // real time for the photo timer (t runs slower with reduced motion)
        const now = performance.now() / 1000
        if (lastSwap === null) lastSwap = now
        const sway = Math.sin(t * 0.6) * 0.35
        let turn = sway
        if (swap && flipAt === null && now - lastSwap >= SWAP_EVERY && nextReady()) {
          if (reduce) {
            swap()
            lastSwap = now
          } else {
            flipAt = now
            swapped = false
          }
        }
        if (flipAt !== null) {
          // turn to exactly edge-on (±90°), swap the photo there, come back round from the other side;
          // the photo fades softly out as it turns away and back in with the new one
          const p = Math.min(1, (now - flipAt) / FLIP)
          let fade
          if (p < 0.5) {
            const e = (p * 2) ** 2
            turn = sway + (Math.PI / 2 - sway) * e
            fade = 1 - 0.75 * e
          } else {
            if (!swapped) swapped = swap!() || true
            const e = 1 - (1 - (p - 0.5) * 2) ** 2
            turn = -Math.PI / 2 + (sway + Math.PI / 2) * e
            fade = 0.25 + 0.75 * e
          }
          if (p >= 1) {
            flipAt = null
            lastSwap = now
            fade = 1
          }
          mats.photo.opacity = PHOTO_OPACITY * fade
        }
        if (!frame) return
        frame.card.rotation.y = turn
        frame.update?.(t)
      },
    }
  },
}
