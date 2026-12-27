// The "CR" favicon in the colours of the current theme (public/favicon.svg is the first paint / no-JS version,
// in Angkor's colours). Both draw the same shape: keep them in step.
import { watchEffect } from 'vue'
import { findLook } from '../themes'
import { prefs, theme } from '../state/prefs'

// a lighter start for the stroke's gradient (colours are #rrggbb)
const lighten = (hex: string) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.6 + 255 * 0.4)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')

const draw = (bg: string, ink: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="8" y1="14" x2="56" y2="50" gradientUnits="userSpaceOnUse"><stop stop-color="${lighten(ink)}"/><stop offset="1" stop-color="${ink}"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="${bg}"/><g transform="translate(-1.5)" fill="none" stroke="url(#g)" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"><path d="M28 47h-4a15 15 0 0 1 0-30h20a8.5 8.5 0 0 1 0 17H36l17 13"/><path d="M36 27v20"/></g></svg>`

export function initFavicon() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]')
  if (!link) return
  watchEffect(() => {
    const sw = findLook(prefs.look).sw[theme.value]
    link.href = `data:image/svg+xml,${encodeURIComponent(draw(sw[0], sw[1]))}`
  })
}
