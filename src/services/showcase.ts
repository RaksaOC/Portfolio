// Hiding the page to enjoy the background.
//   hidden   the visitor pressed H: the page fades away, the scene still follows the scroll
//   touring  the screensaver: after 15 quiet seconds, or with S, a Living World shows itself off in slow panning shots
//            (`scene.tour` in the theme's index.ts). Any movement brings the page back exactly where it was.
// <html class="stage"> hides everything but the background (styles/global.css). Between two shots each world cuts in
// its own way, with the last picture of the old shot on top as a "ghost" (services/cuts.ts, Showcase.vue); where it has none
// the picture melts out of focus (`stage-soft`), dissolves into the next one, and sharpens again.
import { reactive, watch } from 'vue'
import { findLook } from '../themes'
import { prefs, intro, ui } from '../state/prefs'
import { chat } from './chat/chat'
import { lightbox } from '../state/lightbox'
import { onFrame } from './ticker'
import { tour } from '../state/tour'
import { CUTS } from './cuts'
import type { Cut } from './cuts'

const IDLE = 15000
const SOFT = 900 // ms to lose focus (the transition in Showcase.vue)
export const stage = reactive({ hidden: false, touring: false })
const shots = () => findLook(prefs.look).scene.tour
const root = document.documentElement
watch(
  () => [stage.hidden, stage.touring],
  ([h, t]) => {
    root.classList.toggle('stage', h || t)
    root.classList.toggle('touring', t)
  },
)

let cutting = false,
  stopFrames: (() => void) | null = null,
  at = 0,
  clock = 0,
  timers: number[] = [],
  since = 0,
  moved = 0
const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms))
const clear = () => {
  timers.forEach(clearTimeout)
  timers = []
}

const soft = (on: boolean) => root.classList.toggle('stage-soft', on)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
/** This world's own way of cutting (services/cuts.ts); none = through a blur. */
const cutOf = () => (calm ? null : CUTS[prefs.look])
/** Keep the picture on screen as the ghost, run `change` underneath it, and take the ghost away: with the world's own
 *  cut, or by dissolving it while both are out of focus. */
function dissolve(change: () => void, speed = 1) {
  const cut = cutOf(),
    off = onFrame(() => {
      // right after the scene has drawn, while its picture can still be read
      off()
      const ghost = document.getElementById('stage-ghost') as HTMLCanvasElement | null,
        w = cut ? Math.min(1280, innerWidth) : 480,
        h = Math.max(1, Math.round((w * innerHeight) / innerWidth))
      if (ghost) {
        const old = document.createElement('canvas')
        for (const c of [old, ghost]) {
          c.width = w
          c.height = h
        }
        const g = old.getContext('2d')!
        g.fillStyle = getComputedStyle(root).getPropertyValue('--dark') || '#000'
        g.fillRect(0, 0, w, h)
        document.querySelectorAll<HTMLCanvasElement>('#bg-root canvas').forEach((c) => {
          const o = [c, c.closest('.sx-cesium')].reduce<number>((v, el) => v * (el ? +getComputedStyle(el).opacity : 1), 1)
          if (o < 0.01 || !c.width) return
          g.globalAlpha = o
          // the film (Living Worlds → Video) is cropped to fill the screen (object-fit: cover), the 3D drawn to it
          const k = c.id === 'bg-film' ? Math.max(w / c.width, h / c.height) : 0
          try {
            if (k) g.drawImage(c, (w - c.width * k) / 2, (h - c.height * k) / 2, c.width * k, c.height * k)
            else g.drawImage(c, 0, 0, w, h)
          } catch {
            /* not readable */
          }
        })
        ghost.getAnimations().forEach((a) => a.cancel())
        ghost.classList.toggle('sharp', !!cut)
        const top = ghost.getContext('2d')!
        if (cut) play(cut, ghost, top, old, speed)
        else {
          top.drawImage(old, 0, 0)
          ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1100 / speed, easing: 'ease-in-out', fill: 'both' })
        }
      }
      change()
      later(() => soft(false), cut ? 0 : 500 / speed)
    })
}
let playing = 0
function play(cut: Cut, ghost: HTMLCanvasElement, g: CanvasRenderingContext2D, old: HTMLCanvasElement, speed: number) {
  const sw = findLook(prefs.look).sw,
    c = { acc: sw.dark[1], alt: sw.dark[2] },
    start = performance.now(),
    ms = cut.ms / speed,
    mine = ++playing
  ghost.style.opacity = '1'
  if (cut.zoom)
    document
      .getElementById('bg-root')
      ?.animate([{ scale: cut.zoom }, { scale: cut.zoom, offset: 0.35 }, { scale: 1 }], {
        duration: ms * 1.25,
        easing: 'cubic-bezier(0.16, 0.8, 0.3, 1)',
      })
  const step = () => {
    if (mine !== playing) return
    const p = Math.min(1, (performance.now() - start) / ms)
    g.clearRect(0, 0, ghost.width, ghost.height)
    g.save()
    if (p < 1) cut.draw(g, ghost.width, ghost.height, old, p, c)
    g.restore()
    if (p < 1) requestAnimationFrame(step)
    else ghost.style.opacity = ''
  }
  step()
}

function frame(dt: number) {
  const list = shots()
  if (!list) return stopTour()
  const [from, to, secs, yaw = 0, pitch = 0] = list[at]
  clock += dt
  const k = Math.min(1, clock / secs),
    e = k * 0.7 + k * k * (3 - 2 * k) * 0.3
  tour.u = from + (to - from) * e
  tour.yaw = yaw * (0.5 - e) * 2 // swings from one side to the other
  tour.pitch = pitch * (0.5 - e) * 2
  if (!cutOf() && clock > secs - SOFT / 1000 && clock < secs) soft(true)
  if (clock >= secs && !cutting) {
    cutting = true
    dissolve(() => {
      at = (at + 1) % list.length
      clock = 0
      cutting = false
    })
  }
}

function begin() {
  const list = shots()!,
    u = window.__scene?.track?.u ?? 0
  at = 0
  list.forEach((s, i) => {
    if (Math.abs(s[0] - u) < Math.abs(list[at][0] - u)) at = i
  }) // start with the shot nearest to where we are
  dissolve(() => {
    clock = 0
    cutting = false
    stopFrames ??= onFrame(frame)
  })
}

export function startTour() {
  if (stage.touring || intro.running || ui.settingsOpen || ui.menuOpen) return
  if (!shots()) {
    stage.hidden = true
    return
  } // the other themes have no tour: just show the background
  stage.touring = true
  since = performance.now()
  moved = 0
  later(() => soft(!cutOf()), 350)
  later(begin, cutOf() ? 800 : 350 + SOFT)
}
export function stopTour() {
  if (!stage.touring) return
  clear()
  soft(!cutOf())
  stage.touring = false // the page starts to come back at once
  later(
    () =>
      dissolve(() => {
        stopFrames?.()
        stopFrames = null
        tour.u = null
        tour.yaw = tour.pitch = 0
      }, 1.8),
    cutOf() ? 0 : 200,
  )
}
export const toggleHidden = () => {
  stage.touring ? stopTour() : (stage.hidden = !stage.hidden)
}

// another theme while touring: its own tour, or back to the page
watch(
  () => prefs.look,
  () => {
    if (!stage.touring) return
    clear()
    stopFrames?.()
    stopFrames = null
    tour.u = null
    if (!shots()) {
      stage.touring = false
      soft(false)
      return
    }
    later(() => soft(!cutOf()), 400)
    later(begin, 2200) // once the new world has loaded
  },
)

// ---------------------------------------------------------------- 15 quiet seconds
let idle = 0
const busy = () =>
  intro.running ||
  ui.settingsOpen ||
  ui.menuOpen ||
  chat.open ||
  lightbox.open ||
  document.hidden ||
  stage.touring ||
  !shots() ||
  /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')
const arm = () => {
  clearTimeout(idle)
  idle = setTimeout(() => (busy() ? arm() : startTour()), IDLE)
}
const active = (e: Event) => {
  arm()
  if (!stage.touring || e.type === 'keydown') return // keys: services/shortcuts.ts
  if (e.type === 'pointermove') {
    // a nudge of the desk, or letting go of the mouse, isn't coming back
    moved += Math.abs((e as PointerEvent).movementX) + Math.abs((e as PointerEvent).movementY)
    if (performance.now() - since < 900) moved = 0
    if (moved < 14) return
  }
  stopTour()
}
for (const ev of ['pointermove', 'pointerdown', 'wheel', 'touchstart', 'keydown', 'scroll'])
  window.addEventListener(ev, active, { passive: true, capture: true })
document.addEventListener('visibilitychange', arm)
arm()
