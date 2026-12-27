// Mouse cursors: Interstellar: a small spacecraft; a ringed planet to click
// Each shape gets the theme's colours c = { a: accent, l: light, d: dark } and returns { svg, x, y } (32x32, hotspot x/y).
import type { CursorSet } from '../../models'

export default {
  arrow: (c) => ({
    svg: `<g transform="rotate(-45 16 16)"><path d="M16 2c3 3.2 4.2 7 4.2 11v7h-8.4v-7c0-4 1.2-7.8 4.2-11z" fill="${c.l}" stroke="${c.d}" stroke-width="1"/><path d="M11.8 14.5 6.5 21.5v2.5l5.3-2zM20.2 14.5l5.3 7v2.5l-5.3-2z" fill="${c.a}" stroke="${c.d}" stroke-width=".8"/><circle cx="16" cy="11" r="1.9" fill="${c.a}"/><path d="M13.5 21h5L16 28z" fill="${c.a}"/></g>`,
    x: 6,
    y: 6,
  }),
  pointer: (c) => ({
    svg: `<circle cx="16" cy="16" r="7" fill="${c.a}" stroke="${c.d}" stroke-width="1"/><path d="M11 12.5a7 7 0 0 1 6-3" stroke="${c.l}" stroke-width="1.4" fill="none" stroke-linecap="round"/><ellipse cx="16" cy="16" rx="13.5" ry="4.2" transform="rotate(-22 16 16)" fill="none" stroke="${c.l}" stroke-width="1.7" stroke-dasharray="30 12.5" stroke-dashoffset="-3"/>`,
    x: 16,
    y: 16,
  }),
} satisfies CursorSet
