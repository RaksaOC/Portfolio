// Keyboard shortcuts (listed in Settings; labels in i18n → shortcuts.<id>).
//   T theme · L light · D dark · E English · K Khmer · H hide the page · S showcase · M mute · C chat · Shift+T top · Shift+B bottom · arrows: section by section · Esc back
import { prefs, intro, ui, setTheme } from './prefs'
import { setLocale } from '../i18n'
import { chat } from './chat/chat'
import { lightbox } from './lightbox'
import { lenis } from './lenis'
import { music, toggleMuted, setEnabled } from './music'
import { stage, startTour, stopTour, toggleHidden } from './showcase'
import { revealLook } from './reveal'
import { WORLD_LOOKS, FEATURED_LOOKS, OTHER_LOOKS } from '../themes'

export const SHORTCUTS = [
  { id: 'theme', keys: ['T'] }, { id: 'chat', keys: ['C'] }, { id: 'light', keys: ['L'] }, { id: 'dark', keys: ['D'] },
  { id: 'english', keys: ['E'] }, { id: 'khmer', keys: ['K'] }, { id: 'hide', keys: ['H'] }, { id: 'showcase', keys: ['S'] }, { id: 'mute', keys: ['M'] },
  { id: 'section', keys: ['↑', '↓'] }, { id: 'top', keys: ['Shift', 'T'] }, { id: 'bottom', keys: ['Shift', 'B'] },
]

const ORDER = [...WORLD_LOOKS, ...FEATURED_LOOKS, ...OTHER_LOOKS] // as in Settings
const nextTheme = () => {
  const i = ORDER.findIndex((l) => l.id === prefs.look)
  revealLook(ORDER[(i + 1) % ORDER.length].id)
  ui.themeNamed = performance.now() // shows its name for a moment (Showcase.vue)
}

// the same places the menu links go to
let goal = null, goalTimer = 0
const toSection = (dir) => {
  const max = document.documentElement.scrollHeight - innerHeight
  const marks = ['welcome', 'home', 'about', 'skills', 'projects', 'experience', 'contact'].map((id) => {
    const el = document.getElementById(id)
    return el ? Math.max(0, Math.min(max, el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0))) : null
  }).filter((y) => y !== null).sort((a, b) => a - b)
  const y = goal ?? scrollY
  const to = dir > 0 ? marks.find((m) => m > y + 12) : marks.findLast((m) => m < y - 12)
  if (to === undefined) return
  goal = to
  clearTimeout(goalTimer)
  goalTimer = setTimeout(() => { goal = null }, 1300)
  lenis.scrollTo(to, { duration: 1.2 })
}

const typing = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT|LG-SLIDER)$/.test(el.tagName))

window.addEventListener('keydown', (e) => {
  if (e.repeat && !e.key.startsWith('Arrow')) return
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || intro.running || typing(e.composedPath()[0]) || typing(document.activeElement)) return
  if (ui.settingsOpen || ui.menuOpen || lightbox.open) return // they have keys of their own
  // by the letter where the layout has one, by the place of the key otherwise (a Khmer keyboard)
  const key = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : e.key
  if (stage.touring && key !== 'm' && !(key === 't' && !e.shiftKey)) { // any other key ends the showcase
    if (!/^(Shift|CapsLock|Tab|Audio|Media)/.test(e.key)) { e.preventDefault(); stopTour() }
    return
  }
  if (key === 't' && e.shiftKey) lenis.scrollTo(0, { duration: 1.6 })
  else if (key === 'b' && e.shiftKey) lenis.scrollTo(document.documentElement.scrollHeight - innerHeight, { duration: 1.6 })
  else if (e.shiftKey) return
  else if (key === 't') nextTheme()
  else if (key === 'l') setTheme('light')
  else if (key === 'd') setTheme('dark')
  else if (key === 'e') setLocale('en')
  else if (key === 'k') setLocale('km')
  else if (key === 'h') toggleHidden()
  else if (key === 's') startTour()
  else if (key === 'm') { music.enabled ? toggleMuted() : setEnabled(true); ui.musicPeek = performance.now() } // the corner dock opens to show it
  else if (key === 'c') { stage.hidden = false; chat.open = !chat.open }
  else if (key === 'ArrowDown') toSection(1)
  else if (key === 'ArrowUp') toSection(-1)
  else if (key === 'Escape' && stage.hidden) stage.hidden = false
  else return
  e.preventDefault()
})
