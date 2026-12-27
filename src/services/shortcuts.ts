// Keyboard shortcuts (listed in Settings; labels in i18n → shortcuts.<id>).
//   ← → previous / next theme · T light or dark · L Khmer or English · E English · K Khmer · H hide the page · S settings · N side/top navigation · P showcase · M mute · C chat · Shift+T top · Shift+B bottom · arrows: section by section · Esc back
import { prefs, intro, ui, theme, setTheme, navSide, setNavSide } from '../state/prefs'
import { i18n, setLocale } from '../i18n'
import { chat } from './chat/chat'
import { lightbox } from '../state/lightbox'
import { lenis } from './lenis'
import { music, toggleMuted, setEnabled } from './music'
import { stage, startTour, stopTour, toggleHidden } from './showcase'
import { changeLook, leaving } from './changeLook'
import { WORLD_LOOKS, FEATURED_LOOKS, OTHER_LOOKS } from '../themes'

export const SHORTCUTS = [
  { id: 'theme', keys: ['←', '→'] },
  { id: 'mode', keys: ['T'] },
  { id: 'language', keys: ['L'] },
  { id: 'chat', keys: ['C'] },
  { id: 'english', keys: ['E'] },
  { id: 'khmer', keys: ['K'] },
  { id: 'hide', keys: ['H'] },
  { id: 'settings', keys: ['S'] },
  { id: 'nav', keys: ['N'] },
  { id: 'showcase', keys: ['P'] },
  { id: 'mute', keys: ['M'] },
  { id: 'section', keys: ['↑', '↓'] },
  { id: 'top', keys: ['Shift', 'T'] },
  { id: 'bottom', keys: ['Shift', 'B'] },
]

const ORDER = [...WORLD_LOOKS, ...FEATURED_LOOKS, ...OTHER_LOOKS] // as in Settings
const stepTheme = (dir: number) => {
  const i = ORDER.findIndex((l) => l.id === (leaving.look ?? prefs.look)) // pressed again before the page has gone: one further
  changeLook(ORDER[(i + dir + ORDER.length) % ORDER.length].id)
}

// the same places the menu links go to
let goal: number | null = null,
  goalTimer = 0
export const toSection = (dir: number) => {
  // also the AI chat's [[do:next-section]] (services/chat/actions.ts)
  const max = document.documentElement.scrollHeight - innerHeight
  const marks = ['welcome', 'home', 'about', 'skills', 'projects', 'experience', 'contact']
    .map((id) => {
      const el = document.getElementById(id)
      return el
        ? Math.max(0, Math.min(max, el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0)))
        : null
    })
    .filter((y) => y !== null)
    .sort((a, b) => a - b)
  const y = goal ?? scrollY
  const to = dir > 0 ? marks.find((m) => m > y + 12) : marks.findLast((m) => m < y - 12)
  if (to === undefined) return
  goal = to
  clearTimeout(goalTimer)
  goalTimer = setTimeout(() => {
    goal = null
  }, 1300)
  lenis.scrollTo(to, { duration: 1.2 })
}

const typing = (el: HTMLElement | null) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT|LG-SLIDER)$/.test(el.tagName))

const toggleMode = () => setTheme(theme.value === 'dark' ? 'light' : 'dark')
const toggleLanguage = () => setLocale(i18n.global.locale.value === 'km' ? 'en' : 'km')

// What each shortcut does; `dir` picks the key of a pair (← / →, ↑ / ↓). Also run by clicking a key in Settings,
// where the ones that act on the page itself close the overlay first.
const ACTIONS: Record<string, (dir: number) => void> = {
  theme: (dir) => stepTheme(dir),
  mode: toggleMode,
  language: toggleLanguage,
  english: () => setLocale('en'),
  khmer: () => setLocale('km'),
  hide: toggleHidden,
  settings: () => {
    ui.settingsOpen = !ui.settingsOpen
  },
  nav: () => setNavSide(!navSide.value),
  showcase: startTour,
  mute: () => {
    music.enabled ? toggleMuted() : setEnabled(true)
    ui.musicPeek = performance.now()
  }, // the corner dock opens to show it
  chat: () => {
    stage.hidden = false
    chat.open = !chat.open
  },
  section: (dir) => toSection(dir),
  top: () => lenis.scrollTo(0, { duration: 1.6 }),
  bottom: () => lenis.scrollTo(document.documentElement.scrollHeight - innerHeight, { duration: 1.6 }),
}
/** What a key runs, and which way. */
type Hit = [action: string, dir?: number]
const ON_PAGE = new Set(['hide', 'showcase', 'chat', 'section', 'top', 'bottom'])

/** Run a shortcut as if its key were pressed (Settings → Keyboard shortcuts) */
export function runShortcut(id: string, dir = 1) {
  if (ui.settingsOpen && (ON_PAGE.has(id) || id === 'settings')) {
    ui.settingsOpen = false
    if (id === 'settings') return
    setTimeout(() => ACTIONS[id](dir), 80) // once the page scrolls again
    return
  }
  ACTIONS[id]?.(dir)
}

window.addEventListener('keydown', (e) => {
  if (e.repeat && !/^Arrow(Up|Down)$/.test(e.key)) return // held, only the sections keep going (a theme at a time)
  if (
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.defaultPrevented ||
    intro.running ||
    typing(e.composedPath()[0] as HTMLElement) ||
    typing(document.activeElement as HTMLElement)
  )
    return
  // by the letter where the layout has one, by the place of the key otherwise (a Khmer keyboard)
  const key = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : e.key
  if (ui.settingsOpen || ui.menuOpen || lightbox.open) {
    // they have keys of their own; language and light / dark still work over them
    const over = ({ e: 'english', k: 'khmer', l: 'language', t: 'mode' } as Record<string, string>)[key]
    if (over && !e.shiftKey) {
      e.preventDefault()
      ACTIONS[over](1)
    }
    return
  }
  if (stage.touring && key !== 'm' && key !== 'ArrowLeft' && key !== 'ArrowRight') {
    // any other key ends the showcase
    if (!/^(Shift|CapsLock|Tab|Audio|Media)/.test(e.key)) {
      e.preventDefault()
      stopTour()
    }
    return
  }
  if (key === 'Escape' && stage.hidden) {
    stage.hidden = false
    e.preventDefault()
    return
  }
  const plain: Record<string, Hit> = {
    ArrowRight: ['theme', 1],
    ArrowLeft: ['theme', -1],
    ArrowDown: ['section', 1],
    ArrowUp: ['section', -1],
    t: ['mode'],
    l: ['language'],
    e: ['english'],
    k: ['khmer'],
    h: ['hide'],
    s: ['settings'],
    n: ['nav'],
    p: ['showcase'],
    m: ['mute'],
    c: ['chat'],
  }
  const hit = e.shiftKey ? ({ t: ['top'], b: ['bottom'] } as Record<string, Hit>)[key] : plain[key]
  if (!hit) return
  e.preventDefault()
  ACTIONS[hit[0]](hit[1] ?? 1)
})
