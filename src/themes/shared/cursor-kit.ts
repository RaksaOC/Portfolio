// Drawing helpers for the themed mouse cursors (each theme's cursor.ts). Shapes are SVG snippets in a 32x32
// box, coloured from the theme's palette c = { a: accent, l: light, d: dark }; each returns { svg, x, y } where
// x / y is the hotspot. services/cursors.ts turns them into CSS cursor URLs.

// the classic arrow outline
import type { CursorColors, CursorShape } from '../../models'

export const ARROW = 'M4 3L4 25L9.8 19.6L13.6 28L17.8 26.2L14 17.9L21.8 17.8Z'

/** Default arrow (plus optional extra SVG on top). */
export const arrow = (c: CursorColors, extra = ''): CursorShape => ({
  svg: `<path d="${ARROW}" fill="${c.a}" stroke="${c.l}" stroke-width="1.6" stroke-linejoin="round"/>${extra}`,
  x: 4,
  y: 3,
})

/** Default "clickable" ring. */
export const ring = (c: CursorColors, extra = ''): CursorShape => ({
  svg: `<circle cx="16" cy="16" r="9" fill="${c.a}" fill-opacity="0.22" stroke="${c.a}" stroke-width="2.2"/><circle cx="16" cy="16" r="9" fill="none" stroke="${c.l}" stroke-width="0.8" stroke-opacity="0.7"/><circle cx="16" cy="16" r="2.6" fill="${c.l}"/>${extra}`,
  x: 16,
  y: 16,
})

/** Pixel art: rows of characters, o = outline, f = fill. */
export function pixels(rows: string[], c: CursorColors, px = 1.7, ox = 3, oy = 2) {
  let out = ''
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === 'o' || ch === 'f') {
        out += `<rect x="${(ox + x * px).toFixed(2)}" y="${(oy + y * px).toFixed(2)}" width="${px + 0.05}" height="${px + 0.05}" fill="${ch === 'o' ? c.l : c.a}"/>`
      }
    }),
  )
  return `<g shape-rendering="crispEdges">${out}</g>`
}

/** SVG path of a gear with a round hole (fill-rule evenodd). */
export function gearPath(cx: number, cy: number, teeth: number, ro: number, ri: number, hole: number) {
  const pts: string[] = []
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * Math.PI * 2
    const r = i % 4 < 2 ? ro : ri
    pts.push(`${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}`)
  }
  const h = `M${cx + hole} ${cy}a${hole} ${hole} 0 1 0 ${-hole * 2} 0a${hole} ${hole} 0 1 0 ${hole * 2} 0Z`
  return `M${pts.join('L')}Z${h}`
}

/* ---------- Every other cursor ----------
   The browser's own cursors (text caret, grab hand, resize arrows, ...) redrawn in the theme's colours: the accent
   with the theme's light outline, like its arrow. Where a cursor means "busy" or "what's this" the theme's own
   "clickable" motif (its pointer) comes along, small. A theme's cursor.ts may draw any of them itself. */

// a stroke drawn twice: a wide outline in c.l under the accent line
const line = (c: CursorColors, d: string, w = 2.4) =>
  `<path d="${d}" fill="none" stroke="${c.l}" stroke-width="${w + 2.8}" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="${d}" fill="none" stroke="${c.a}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
// filled shapes as one silhouette: all the outlines first, then all the fills (so the overlaps don't show)
const solid = (c: CursorColors, shapes: string, w = 3.2) =>
  `<g fill="${c.l}" stroke="${c.l}" stroke-width="${w}" stroke-linejoin="round">${shapes}</g><g fill="${c.a}">${shapes}</g>`
const turn = (deg: number, svg: string) => `<g transform="rotate(${deg} 16 16)">${svg}</g>`
// the theme's pointer, small, in the lower right
const badge = (p: CursorShape) => `<g transform="translate(15.5 15.5) scale(0.5)">${p.svg}</g>`

const RESIZE = 'M5 16H27M9.5 11.5L5 16L9.5 20.5M22.5 11.5L27 16L22.5 20.5'
const SPLIT = 'M13.8 7V25M18.2 7V25M3.8 16H9.4M6.6 13.2L3.8 16L6.6 18.8M22.6 16H28.2M25.4 13.2L28.2 16L25.4 18.8'
const fingers = (top: number) =>
  [9.3, 12.8, 16.3, 19.8]
    .map((x, i) => `<rect x="${x}" y="${top + (i === 0 || i === 3 ? 1.6 : 0)}" width="3.2" height="${15 - top}" rx="1.6"/>`)
    .join('')

/** Every other cursor for colours c, the theme's arrow `a` and pointer `p` (both { svg, x, y }). */
export function extraCursors(c: CursorColors, a: CursorShape, p: CursorShape): Record<string, CursorShape> {
  const at = (svg: string, x = 16, y = 16): CursorShape => ({ svg, x, y })
  const resize = (deg: number) => at(turn(deg, line(c, RESIZE)))
  const hand = (top: number) =>
    at(
      solid(
        c,
        `${fingers(top)}<rect x="8.6" y="13.5" width="15" height="13" rx="5.5"/>` +
          `<rect x="4.8" y="15.6" width="3.2" height="8.4" rx="1.6" transform="rotate(-38 6.4 19.8)"/>`,
      ),
    )
  const lens = (plus: boolean) =>
    at(
      `<circle cx="13" cy="13" r="7.4" fill="${c.a}" fill-opacity="0.25" stroke="${c.l}" stroke-width="5"/>` +
        `<circle cx="13" cy="13" r="7.4" fill="none" stroke="${c.a}" stroke-width="2.4"/>${line(c, 'M18.6 18.6L26.5 26.5', 3)}` +
        `<path d="M9.6 13H16.4${plus ? 'M13 9.6V16.4' : ''}" stroke="${c.l}" stroke-width="2" stroke-linecap="round"/>`,
      13,
      13,
    )
  return {
    text: at(
      line(
        c,
        'M11.5 6.5C14.5 6.5 16 7.5 16 9.5C16 7.5 17.5 6.5 20.5 6.5M16 9.5V22.5M11.5 25.5C14.5 25.5 16 24.5 16 22.5C16 24.5 17.5 25.5 20.5 25.5M13.2 16H18.8',
        1.9,
      ),
    ),
    grab: hand(6.5),
    grabbing: hand(11),
    move: at(line(c, `${RESIZE}M16 5V27M11.5 9.5L16 5L20.5 9.5M11.5 22.5L16 27L20.5 22.5`)),
    'ew-resize': resize(0),
    'ns-resize': resize(90),
    'nwse-resize': resize(45),
    'nesw-resize': resize(-45),
    'col-resize': at(line(c, SPLIT, 2)),
    'row-resize': at(turn(90, line(c, SPLIT, 2))),
    crosshair: at(
      line(c, 'M16 3.5V12M16 20V28.5M3.5 16H12M20 16H28.5', 2) +
        `<circle cx="16" cy="16" r="1.8" fill="${c.a}" stroke="${c.l}" stroke-width="1"/>`,
    ),
    'not-allowed': at(
      `<circle cx="16" cy="16" r="9.5" fill="none" stroke="${c.l}" stroke-width="6"/><circle cx="16" cy="16" r="9.5" fill="none" stroke="${c.a}" stroke-width="3"/>` +
        `<path d="M9.3 22.7L22.7 9.3" stroke="${c.l}" stroke-width="6" stroke-linecap="round"/><path d="M9.3 22.7L22.7 9.3" stroke="${c.a}" stroke-width="3" stroke-linecap="round"/>`,
    ),
    'zoom-in': lens(true),
    'zoom-out': lens(false),
    wait: { ...p },
    progress: { svg: a.svg + badge(p), x: a.x, y: a.y },
    help: {
      svg:
        a.svg +
        `<circle cx="24" cy="24" r="6.6" fill="${c.a}" stroke="${c.l}" stroke-width="1.6"/>` +
        `<path d="M21.9 22.3C21.9 19.6 26.2 19.6 26.2 22.2C26.2 23.9 24 24 24 25.6" fill="none" stroke="${c.l}" stroke-width="1.8" stroke-linecap="round"/><circle cx="24" cy="28" r="1.05" fill="${c.l}"/>`,
      x: a.x,
      y: a.y,
    },
    copy: {
      svg:
        a.svg +
        `<circle cx="24" cy="24" r="6.6" fill="${c.a}" stroke="${c.l}" stroke-width="1.6"/><path d="M24 20.6V27.4M20.6 24H27.4" stroke="${c.l}" stroke-width="2" stroke-linecap="round"/>`,
      x: a.x,
      y: a.y,
    },
  }
}
