// The project viewer opening and closing (ImageLightbox.vue): the genie.
//
// The image is laid out at its final size; a transform carries it from the thumbnail to there, while a
// clip-path funnel (narrow at the edge nearest the thumbnail, opening up away from it) makes it look
// like it pours out. Same number of polygon points in every frame so the browser can interpolate.
const N = 10
function funnel(pinch: number, edge: string) {
  // pinch 0..1: how much the edge facing the thumbnail is squeezed (0 = plain rectangle)
  const left: string[] = []
  const right: string[] = []
  for (let i = 0; i <= N; i++) {
    const f = i / N // 0 at the far edge, 1 at the thumbnail edge
    const inset: string = (pinch * 46 * f * f * (3 - 2 * f)).toFixed(2) // smoothstep curve
    const pos = (edge === 'top' ? 1 - f : f) * 100
    left.push(`${inset}% ${pos}%`)
    right.push(`${(100 - Number(inset)).toFixed(2)}% ${pos}%`)
  }
  return `polygon(${[...left, ...right.reverse()].join(', ')})`
}

function genieFrames(from: DOMRect, to: DOMRect) {
  // origin below the image -> squeeze the bottom edge, otherwise the top
  const edge = from.top + from.height / 2 > to.top + to.height / 2 ? 'bottom' : 'top'
  const at = (k: number, sx: number, sy: number) => {
    const x = from.left - to.left
    const y = from.top + (edge === 'bottom' ? from.height : 0) - (to.top + (edge === 'bottom' ? to.height : 0))
    return `translate(${x * k}px, ${y * k}px) scale(${sx}, ${sy})`
  }
  const sx0 = Math.max(0.02, from.width / to.width)
  const sy0 = Math.max(0.02, from.height / to.height)
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k
  return {
    edge,
    frames: [
      { transform: at(1, sx0, sy0), clipPath: funnel(0, edge), opacity: 0, offset: 0 },
      // stretches along the pour first while still narrow where it leaves the thumbnail
      { transform: at(0.55, lerp(sx0, 1, 0.45), lerp(sy0, 1, 0.8)), clipPath: funnel(0.9, edge), opacity: 0.3, offset: 0.4 },
      { transform: at(0.15, lerp(sx0, 1, 0.88), 1.02), clipPath: funnel(0.35, edge), opacity: 0.6, offset: 0.72 },
      { transform: 'translate(0px, 0px) scale(1, 1)', clipPath: funnel(0, edge), opacity: 1, offset: 1 },
    ],
  }
}

const EASE_OUT = 'cubic-bezier(0.3, 0.7, 0.2, 1)'
const EASE_IN = 'cubic-bezier(0.6, 0, 0.8, 0.4)'

/** Pour `el` out of the thumbnail at `from`. */
export function pourOut(el: HTMLElement, from: DOMRect, delay = 0) {
  const { frames, edge } = genieFrames(from, el.getBoundingClientRect())
  el.style.transformOrigin = edge === 'bottom' ? '0 100%' : '0 0'
  return el.animate(frames, { duration: 620, delay, easing: EASE_OUT, fill: 'backwards' }).finished.catch(() => {})
}

/** ...and back into it: the opening frames played backwards. */
export function pourIn(el: HTMLElement, from: DOMRect, delay = 0) {
  const { frames, edge } = genieFrames(from, el.getBoundingClientRect())
  el.style.transformOrigin = edge === 'bottom' ? '0 100%' : '0 0'
  const back = frames
    .slice()
    .reverse()
    .map((f) => ({ ...f, offset: 1 - f.offset }))
  return el.animate(back, { duration: 480, delay, easing: EASE_IN, fill: 'both' }).finished.catch(() => {})
}
