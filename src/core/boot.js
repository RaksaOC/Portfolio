// The loading screen (#boot, in index.html): the theme's own art, the name with its letters stretching, and how far along
// it is. Behind it everything that would otherwise be prepared the first time it scrolls into view is drawn once: the
// world at every stop of its journey (Background.vue), then each section's 3D icon and the skill ribbon. The graphics
// card builds a program the first time a thing is drawn, and those builds were the stutters between sections.
//
// With a random theme the reel (ThemeIntro.vue) comes first, and the theme it lands on arrives as this screen.
import { nextTick } from 'vue'
import { i18n } from '../i18n'
import { findLook } from '../themes'
import { nameFontCss } from '../themes/fonts'
import { intro, prefs, theme } from './prefs'
import { lenis } from './lenis'

const SCENES = ['atomic', 'desert', 'futuristic', 'nature', 'neon-terminal', 'retro', 'volcano'] // ...of their opening (public/images/boot)
const FILMS = ['angkor', 'japan', 'interstellar', 'deep-ocean', 'cyberpunk'] // worlds with a picture (public/videos/worlds)
const LEAST = 1300, MOST = 16000 // ms on screen
const el = document.getElementById('boot')
const root = document.documentElement
const jobs = new Set()
let reel = false, shownAt = 0, state = 'idle', done, world, worldReady = false
export const booted = new Promise((ok) => { done = ok })
const worldIn = new Promise((ok) => { world = ok })
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
/** Is the loading screen up (or about to be)? */
export const booting = () => state !== 'done'

/** Something to prepare behind the loading screen: an async function. Returns a function that takes it back. */
export function warm(fn) { jobs.add(fn); return () => jobs.delete(fn) }
const bar = (p) => el?.style.setProperty('--p', p.toFixed(3))
/** The background scene: how much of it is in (0-1), and that it is there. */
export const worldProgress = (p) => { if (state === 'on' && !worldReady) bar(0.06 + 0.72 * p) }
// (not the plain scene the reel spins over: that one comes and goes before this screen is up)
export const worldDone = () => { if (state === 'on' || !intro.running) { worldReady = true; world() } }

const letters = (word) => { try { return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(word)].map((s) => s.segment) } catch { return [word] } }

function dress() {
  const look = findLook(prefs.look), mode = theme.value, sw = look.sw[mode], locale = i18n.global.locale.value ?? i18n.global.locale
  const art = FILMS.includes(look.id) ? `/videos/worlds/${look.id}-${mode}${innerWidth > innerHeight ? '-wide' : ''}.webp` : ''
  el.style.setProperty('--bg', sw[0]); el.style.setProperty('--a', sw[1]); el.style.setProperty('--b', sw[2])
  const pic = SCENES.includes(look.id) ? `/images/boot/${look.id}-${mode}${innerWidth > innerHeight ? '-wide' : ''}.webp` : ''
  el.style.setProperty('--art', art || pic ? `url(${art || pic})` : 'none')
  el.dataset.look = look.id || 'mono' // its design: styles/boot.css
  el.classList.toggle('light', mode === 'light')
  try { localStorage.setItem('bootArt', JSON.stringify({ look: look.id, mode, sw })) } catch { /* storage blocked */ }
  const word = el.querySelector('p'), font = nameFontCss(look, locale) || 'var(--poppins)'
  word.style.fontFamily = font
  word.classList.toggle('km', locale === 'km')
  word.replaceChildren(...letters(i18n.global.t('name.first')).map((ch, i) => { const s = document.createElement('u'); s.textContent = ch; s.style.setProperty('--i', i); return s }))
  // the letters come in once their font is there, so they never change shape
  Promise.race([wait(60).then(() => document.fonts.load(`700 60px ${font.replace(/var\([^)]*\)/g, 'sans-serif')}`, word.textContent)).catch(() => {}), wait(1500)]).then(() => word.classList.add('in'))
}

/** Put it on screen, in the current theme. The scroll is held until it opens. */
export function showBoot() {
  if (!el || state !== 'idle') return
  state = 'on'
  reel = intro.running // its last row is still folding away underneath
  shownAt = performance.now()
  dress()
  bar(0.06)
  el.classList.add('on')
  lenis.stop()
  root.classList.add('intro-lock')
  if (!findLook(prefs.look).loadScene) setTimeout(worldDone, 60) // no scene to wait for
  run()
}

async function run() {
  const late = wait(MOST)
  await Promise.race([worldIn, late])
  await nextTick()
  const all = [...jobs]
  let i = 0
  for (const job of all) {
    if (performance.now() - shownAt > MOST) break
    try { await Promise.race([job(), wait(4000)]) } catch (e) { console.warn('warm', e) }
    bar(0.8 + 0.2 * (++i / all.length))
    await wait(0)
  }
  bar(1)
  await wait(Math.max(180, (reel ? 2500 : LEAST) - (performance.now() - shownAt)))
  state = 'done'
  el.classList.add('go')
  if (!intro.running) root.classList.remove('intro-lock')
  lenis.start()
  done()
  setTimeout(() => el.remove(), 1200)
}

/** Without the reel the page opens with it straight away (main.js). */
export function startBoot() {
  if (!el) { state = 'done'; done(); return }
  if (!intro.running) showBoot()
}
