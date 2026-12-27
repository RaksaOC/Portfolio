// Visitor preferences shared by the settings overlay: theme (look), light/dark mode and whether the
// overlay is open. Theme data lives in src/themes; fonts in src/themes/fonts.ts.
import { reactive, ref, watch } from 'vue'
import { LOOKS, LOOK_WEIGHTS, findLook } from '../themes'
import { loadLookFonts } from '../themes/fonts'
import { applyCursor } from '../services/cursors'
import './gfx'

import type { Arrival, ThemeMode } from '../models'
// navCompact: desktop navbar is shrunk to the logo pill (other sticky bits can use the freed space)
// navShown: the navbar has slid in (past the welcome screen); the music button waits for it
export const ui = reactive({ settingsOpen: false, navCompact: false, navShown: false, navDrip: false, musicPeek: 0, menuOpen: false })

/* ---------- Navigation ---------- */

// desktop: a pill of icons down the left side (SideNav.vue, the default) or the bar at the top. Phones always have their own bar
const readSide = () => {
  try {
    return localStorage.getItem('nav') !== 'top'
  } catch {
    return true
  }
}
export const navSide = ref(readSide())
export function setNavSide(on: boolean) {
  navSide.value = !!on
  try {
    localStorage.setItem('nav', on ? 'side' : 'top')
  } catch {
    /* storage blocked */
  }
}

/* ---------- Theme (look) ---------- */

// "Randomize on reload" (settings): on = a random theme on every load (weighted, see LOOK_WEIGHTS; never
// the same one twice in a row) with the reel intro; off = keep the theme the visitor last chose, no intro.
// A first-time visitor always lands on Angkor.
const readRandom = () => {
  try {
    return localStorage.getItem('randomLook') !== 'off'
  } catch {
    return true
  }
}
export const randomLook = ref(readRandom())
export function setRandomLook(on: boolean) {
  randomLook.value = !!on
  try {
    localStorage.setItem('randomLook', on ? 'on' : 'off')
  } catch {
    /* storage blocked */
  }
}

// `?look=retro` (or nature / cyberpunk / futuristic / mono) forces one, e.g. for sharing a link.
let forcedLook = false
// A theme was just picked and the page reloaded for it (changeLook.ts): { look, place, chat }, once
export const arrival = ((): Arrival | null => {
  try {
    const a: Arrival | null = JSON.parse(sessionStorage.getItem('arrival')!)
    sessionStorage.removeItem('arrival')
    return a
  } catch {
    return null
  }
})()
function initialLook() {
  if (arrival) return findLook(arrival.look).id
  try {
    const forced = new URLSearchParams(location.search).get('look')
    if (forced !== null) {
      forcedLook = true
      return findLook(forced === 'mono' ? '' : forced).id
    }
  } catch {
    /* no URL access */
  }
  let last: string | null = null
  try {
    last = localStorage.getItem('look')
  } catch {
    /* storage blocked */
  }
  if (last === null) return FIRST_LOOK // first visit ever
  if (!randomLook.value) return findLook(last).id
  return pickWeighted(last)
}

// Randomize odds: LOOK_WEIGHTS in themes/index.ts (they add up to 100, so each is that theme's % chance,
// before the "never the same twice in a row" rule removes the previous theme and the rest scale up).
export const FIRST_LOOK = 'angkor'

function pickWeighted(exclude: string | null) {
  const pool = LOOKS.map((l) => l.id).filter((id) => id !== exclude)
  const total = pool.reduce((t, id) => t + LOOK_WEIGHTS[id], 0)
  let r = Math.random() * total
  for (const id of pool) {
    r -= LOOK_WEIGHTS[id]
    if (r < 0) return id
  }
  return pool[pool.length - 1] ?? ''
}

// The loading screen (boot.ts) covers the page until its theme is ready (`intro.running`). With a random theme it opens on
// a ring of all of them (`intro.reel`, ThemeIntro.vue), which stops at this one; not for reduced-motion visitors.
const reduceMotion = (() => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
})()
const target = initialLook()
const reel = !reduceMotion && !arrival && (randomLook.value || forcedLook)
// preview: id of the theme at the front of the ring (the wireframe model and the big name follow it)
export const intro = reactive({ reel, running: true, preview: (reel ? null : target) as string | null })
export const prefs = reactive({ look: target })

/** Set data-look on <html> and load that look's Latin font. */
export function applyLook(id: string) {
  const look = findLook(id)
  const root = document.documentElement
  if (look.id) root.setAttribute('data-look', look.id)
  else root.removeAttribute('data-look')
  applyCursor()
  loadLookFonts(look)
}

// Remember the last theme only so the next load can pick a different one
const remember = (id: string) => {
  try {
    localStorage.setItem('look', id)
  } catch {
    /* storage blocked */
  }
}
applyLook(prefs.look)
remember(target)
watch(
  () => prefs.look,
  (id) => {
    applyLook(id)
    remember(id)
  },
)

/* ---------- Light / dark mode ---------- */

function initialTheme(): ThemeMode {
  try {
    return localStorage.getItem('theme') === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export const theme = ref<ThemeMode>(initialTheme())
document.documentElement.setAttribute('data-theme', theme.value)
applyCursor()

export function setTheme(mode: string) {
  theme.value = mode === 'light' ? 'light' : 'dark'
  document.documentElement.setAttribute('data-theme', theme.value)
  applyCursor()
  try {
    localStorage.setItem('theme', theme.value)
  } catch {
    /* storage blocked */
  }
}

/* ---------- Living Worlds: always live 3D ---------- */
// The film of each world (public/videos/worlds, Background.vue) is switched off; the files and the player are still there.
// To bring the choice back: use the lines below in place of `worlds3d = ref(true)`, and uncomment the row in
// SettingsOverlay.vue, `worlds` in chat/actions.ts and its line in server/services/knowledge.ts.
export const worlds3d = ref(true)
// const readWorlds3d = () => {
//   try { const v = localStorage.getItem('worlds'); return v ? v === '3d' : !isMobile } catch { return !isMobile }
// }
// export const worlds3d = ref(readWorlds3d())
// export function setWorlds3d(on) {
//   worlds3d.value = !!on
//   try { localStorage.setItem('worlds', on ? '3d' : 'video') } catch { /* storage blocked */ }
// }
