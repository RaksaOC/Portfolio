// The loading screen (#boot, in index.html). A black sky with the wireframe model of the theme (background/night.ts), the
// big name, and in front of the model the themes on a ring (ThemeIntro.vue). When the ring has stopped it becomes the
// loader: the winner's name stays, its bar fills, and the letters of the big name move the way that theme moves
// (styles/boot.css). The page behind it is already in the new theme, and everything that would otherwise be prepared the
// first time it scrolls into view is drawn once: the world at every stop of its journey (Background.vue), then each
// section's 3D icon and the skill ribbon. The graphics card builds a program the first time a thing is drawn, and those
// builds were the stutters between sections. Then the theme cuts its way in (reveal.ts).
//
// Without the ring (a theme just picked, Randomize off, reduced motion) it is the loader from the start.
import { nextTick, watch } from 'vue'
import { findLook } from '../themes'
import { arrival, intro, prefs } from '../state/prefs'
import { lenis } from './lenis'
import { revealLook } from './reveal'
import { placeY } from '../state/place'
import { chat } from './chat/chat'
import { startNight } from '../graphics/background/night'

const LEAST = 1400,
  MOST = 16000 // ms as the loader
const el = document.getElementById('boot')
const root = document.documentElement
const jobs = new Set<() => Promise<void>>()
let shownAt = 0,
  state = 'idle',
  done: (value?: unknown) => void,
  world: (value?: unknown) => void,
  worldReady = false,
  start: (value?: unknown) => void
export const booted = new Promise((ok) => {
  done = ok
})
/** The world is built once the ring has stopped, so the ring turns undisturbed */
export const ringStopped = new Promise((ok) => {
  start = ok
})
const worldIn = new Promise((ok) => {
  world = ok
})
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
/** Is the loading screen up? */
export const booting = () => state !== 'done'

/** Something to prepare behind the loading screen: an async function. Returns a function that takes it back. */
export function warm(fn: () => Promise<void>) {
  jobs.add(fn)
  return () => jobs.delete(fn)
}
let filled = 0
const bar = (p: number) => {
  filled = Math.max(filled, p)
  el!.style.setProperty('--p', filled.toFixed(3))
} // files still coming in never take it back
/** The background scene: how much of it is in (0-1), and that it is there. */
export const worldProgress = (p: number) => {
  if (state === 'on' && !worldReady) bar(0.06 + 0.72 * p)
}
export const worldDone = () => {
  worldReady = true
  world()
}

const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const night = startNight(el!.querySelector('canvas'), { mobile: innerWidth < 978, still })
const stopNight = watch(
  () => intro.preview,
  (id) => {
    if (id !== null) night.show(id, findLook(id).scene.wire.dark)
  },
  { immediate: true, flush: 'sync' },
)
root.classList.add('intro-lock')
lenis.stop()
if (intro.reel || arrival) {
  try {
    history.scrollRestoration = 'manual'
  } catch {
    /* ignore */
  }
  window.scrollTo(0, 0)
}

/** The ring has stopped (or there is none): load the theme. from(): where on the screen it will burst out. */
export async function load(from: () => { x: number; y: number }) {
  const look = findLook(prefs.look),
    sw = look.sw.dark
  state = 'on'
  shownAt = performance.now()
  el!.style.setProperty('--a', sw[1])
  el!.style.setProperty('--b', sw[2])
  el!.dataset.look = look.id || 'mono' // its design: styles/boot.css
  bar(0.06)
  start()
  await Promise.race([worldIn, wait(MOST)])
  await nextTick()
  const all = [...jobs]
  let i = 0
  for (const job of all) {
    if (performance.now() - shownAt > MOST) break
    try {
      await Promise.race([job(), wait(4000)])
    } catch (e) {
      console.warn('warm', e)
    }
    bar(0.8 + 0.2 * (++i / all.length))
    await wait(0)
  }
  bar(1)
  await wait(Math.max(260, LEAST - (performance.now() - shownAt)))
  // back to where the theme was picked: scrolled there once it has opened, or there already for who wants no movement
  const back = () => (arrival ? placeY(arrival.place) : 0)
  if (still && back() > 4) window.scrollTo(0, back())
  await revealLook(look.id, {
    ...from?.(),
    swap: (cut) => {
      // in the same step: the loading screen away, the page's own controls in
      el!.classList.add(cut ? 'off' : 'go')
      state = 'done'
      intro.running = false
      root.classList.remove('intro-lock')
    },
  })
  lenis.start()
  stopNight()
  done()
  setTimeout(() => {
    night.stop()
    el!.remove()
  }, 900)
  if (arrival?.chat) chat.open = true
  if (!still && back() > 4) lenis.scrollTo(back(), { duration: Math.min(2.2, 1 + back() / 5000) })
}
