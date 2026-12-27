// The skills ribbon's size and layout: how big the loop is, and what fits on one group's panel.
//
// Two layouts:
//  - across (desktop): the loop lies flat and turns sideways; each group panel is a slice of it, as wide
//    as 1/N of the loop and as tall as the band.
//  - upright (phones, < 700px wide): the same loop flipped 90° so it stands like a drum and spins
//    vertically as the page scrolls; a panel is as wide as the band and as tall as 1/N of the loop.
//    Its artwork is drawn turned a quarter so it reads upright on screen.
// Everything printed on a panel (logos, labels, header) is sized from one factor u (1 = full desktop size).

/** The loop as it is laid out now, in CSS px. */
export interface RibbonShape {
  /** How many groups it carries, and the angle each takes. */
  groups: number
  groupAngle: number
  /** Its radius, and the band's height. */
  r: number
  h: number
  /** Columns of logos on a panel. */
  cols: number
  upright: boolean
  /** Leaning towards the viewer, in radians. */
  tilt: number
  /** Where its axis is on the canvas, which is cropped to what the sheet reaches. */
  cx: number
  cy: number
}

// seen from slightly above (or, upright on phones, slightly from the side), so the far side shows
export const TILT_ACROSS = 0.15
export const TILT_UPRIGHT = 0.1
export const AMP_UPRIGHT = 0.55 // upright, the sideways wave / twist is calmer, so the band can be wider
export const CAMERA_DIST = 1800 // like a CSS perspective: at the front of the loop 1 unit = 1 CSS px
export const MIN_R = 260

export const createShape = (groups: number): RibbonShape => ({
  groups,
  groupAngle: (Math.PI * 2) / groups,
  r: 640,
  h: 466,
  cols: 3,
  upright: false,
  tilt: TILT_ACROSS,
  cx: 0,
  cy: 0,
})

/** The width of a desktop panel, which the sizes below are designed at. */
export const refPanel = (loop: RibbonShape) => (Math.PI * 2 * 640) / loop.groups
// across: 3 columns × up to 3 rows; upright panels are wide and short: up to 5 columns × 2 rows
export const maxRows = (loop: RibbonShape) => (loop.upright ? 2 : 3)

/** Sizes on one group panel `bw` px wide at scale u. */
export function layout(loop: RibbonShape, u: number, bw: number) {
  const logo = Math.round(72 * u)
  const label = Math.max(12, 16 * u)
  const lineH = label * 1.2
  const pad = 20 * u
  const idx = Math.max(12.5, 17 * u)
  const title = Math.max(16, 25 * u)
  const headY = pad + title * 0.8 // header baseline
  const ruleY = headY + 16 * u // line under the header
  const top = ruleY + 16 * u // grid starts
  const rowH = logo + 10 * u + lineH * 2 // logo + up to two lines of label
  const col = (bw - 24 * u) / loop.cols
  const height = Math.round(top + maxRows(loop) * rowH + 14 * u)
  return { u, logo, label, lineH, pad, idx, title, headY, ruleY, top, rowH, col, height }
}

/** Across: panel width follows from the loop, the band's height from the panel's content. */
export const metrics = (loop: RibbonShape, r: number) =>
  layout(loop, (Math.PI * 2 * r) / loop.groups / refPanel(loop), (Math.PI * 2 * r) / loop.groups)

/** The panel box (CSS px, as seen on screen) and its layout. */
export function panelBox(loop: RibbonShape) {
  const along = (Math.PI * 2 * loop.r) / loop.groups
  if (!loop.upright) return { bw: along, bh: loop.h, ...metrics(loop, loop.r) }
  // upright: as large as the band's width allows, shrunk until it fits the panel's height
  let u = loop.h / refPanel(loop)
  let m = layout(loop, u, loop.h)
  while (m.height > along && u > 0.3) m = layout(loop, (u *= 0.97), loop.h)
  return { bw: loop.h, bh: along, ...m }
}
