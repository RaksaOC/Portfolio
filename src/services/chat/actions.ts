// What the AI chat can do on the page, besides talk: take the visitor to a part of the site and point at it.
//
// The answer carries tags the visitor never sees (stripped in chat.ts, rules in server/services/knowledge.ts):
//   [[show:about]]            go to a place and mark it: text gets an underline drawn under it, a box a light that runs
//   [[show:exp:quicknews]]    round its border
//   [[show:project:ccn]]
//   [[open:ccn]]              open a project in the full-screen viewer
//   [[set:theme=angkor]]      change a setting (theme, mode, language, nav, random, worlds, music, graphics and its advanced knobs)
//   [[do:settings]]           open Settings (or: close-settings, showcase, hide, show-page, next-section, previous-section, top, bottom)
//   [[ask:Which one?|A|B|C]]  a question with choices, when the request is unclear (chat.ts / ChatBot.vue show it)
// Links in an answer to #show:… / #open:… do the same when clicked (ChatBot.vue).
//
// Places are marked in the markup with data-ai="<target>" (data-ai-mark="text" for text); sections by their id.
import { nextTick } from 'vue'
import { lenis } from '../lenis'
import { chat } from './chat'
import { lightbox, openProject } from '../../state/lightbox'
import { projects, descKeys } from '../../data/projects'
import { skillGroups } from '../../data/skills'
import { prefs, ui, theme, setTheme, navSide, setNavSide, setRandomLook /* , setWorlds3d */ } from '../../state/prefs'
import { i18n, setLocale } from '../../i18n'
import { changeLook } from '../changeLook'
import { LOOKS, findLook } from '../../themes'
import { gfx, LEVELS, setAdvanced } from '../../state/gfx'
import { setEnabled, setMuted } from '../music'
import type { ChatAsk, ChatTag, GraphicsLevel, GraphicsPreset } from '../../models'

export const SECTIONS = ['home', 'about', 'skills', 'projects', 'experience', 'contact']
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

const find = (target: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-ai="${CSS.escape(target)}"]`) ||
  (SECTIONS.includes(target) ? document.getElementById(target) : null)

/** Where the page has to be for `el` to sit in the middle of the screen (inside a pinned sideways track too). */
function scrollFor(el: Element) {
  const stop = el.closest('.pin-outer') && el.closest('.track > *')
  if (stop) {
    // Experience: scrolling down slides the track sideways
    const outer = el.closest<HTMLElement>('.pin-outer'),
      viewport = outer!.querySelector('.track-viewport')
    const along = (stop as HTMLElement).offsetLeft + (stop as HTMLElement).offsetWidth / 2 - (viewport?.clientWidth || innerWidth) / 2
    const most = Math.max(0, outer!.offsetHeight - innerHeight)
    return outer!.getBoundingClientRect().top + scrollY + Math.min(most, Math.max(0, along))
  }
  const box = el.getBoundingClientRect(),
    top = box.top + scrollY
  return box.height > innerHeight * 0.8 ? top - 90 : top + box.height / 2 - innerHeight / 2
}

const goTo = (y: number) =>
  new Promise<void>((resolve) => {
    const max = document.documentElement.scrollHeight - innerHeight,
      to = Math.max(0, Math.min(max, y))
    if (Math.abs(to - scrollY) < 4) return resolve()
    const done = () => {
      clearTimeout(guard)
      resolve()
    }
    const guard = setTimeout(done, 2600) // never wait forever (the scroll was taken over)
    lenis.scrollTo(to, { duration: reduce ? 0 : Math.min(2, 0.8 + Math.abs(to - scrollY) / 4000), onComplete: done })
  })

/* ---------- marks ---------- */
// Text: an underline drawn along the text, line by line (CSS Custom Highlight API: no change to the page's markup),
// held, then taken away from the start. Styled in styles/global.css (::highlight(ai-mark)).
let markRun = 0
async function underline(el: HTMLElement) {
  if (!globalThis.CSS?.highlights || typeof Highlight === 'undefined') return ring(el)
  const run = ++markRun,
    nodes: Text[] = []
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => ((n as Text).data.trim() ? 1 : 2) })
  while (walk.nextNode()) nodes.push(walk.currentNode as Text)
  const total = nodes.reduce((t, n) => t + n.data.length, 0)
  if (!total) return
  const paint = (from: number, to: number) => {
    // characters [from, to) of the whole text
    const ranges = []
    let at = 0
    for (const n of nodes) {
      const a = Math.max(from - at, 0),
        b = Math.min(to - at, n.data.length)
      if (b > a && n.isConnected) {
        const r = new Range()
        r.setStart(n, a)
        r.setEnd(n, b)
        ranges.push(r)
      }
      at += n.data.length
    }
    CSS.highlights.set('ai-mark', new Highlight(...ranges))
  }
  const sweep = (ms: number, fn: (e: number) => void) =>
    new Promise((resolve) => {
      const t0 = performance.now()
      const step = (now: number) => {
        if (run !== markRun) return resolve(false)
        const k = Math.min(1, (now - t0) / ms),
          e = 1 - (1 - k) ** 3
        fn(e)
        k < 1 ? requestAnimationFrame(step) : resolve(true)
      }
      requestAnimationFrame(step)
    })
  const drawMs = reduce ? 1 : Math.min(1600, 500 + total * 2.2)
  if (!(await sweep(drawMs, (e) => paint(0, Math.round(total * e))))) return
  await wait(3800)
  if (run !== markRun) return
  if (await sweep(reduce ? 1 : 700, (e) => paint(Math.round(total * e), total))) CSS.highlights.delete('ai-mark')
}

// A box: a light runs round its border (a ring laid over it, following it while the page moves), then fades away.
let ringEl: HTMLElement | null = null,
  ringRun = 0
async function ring(el: Element) {
  const run = ++ringRun
  ringEl?.remove()
  const r = (ringEl = document.createElement('i'))
  r.className = 'ai-ring'
  r.setAttribute('aria-hidden', 'true')
  r.style.borderRadius = getComputedStyle(el).borderRadius
  document.body.appendChild(r)
  const t0 = performance.now(),
    life = 5200
  const follow = (now: number) => {
    if (run !== ringRun || !r.isConnected) return
    const b = el.getBoundingClientRect()
    Object.assign(r.style, { left: `${b.left - 3}px`, top: `${b.top - 3}px`, width: `${b.width + 6}px`, height: `${b.height + 6}px` })
    if (now - t0 > life) {
      r.classList.add('out')
      setTimeout(() => r.remove(), 600)
      return
    }
    requestAnimationFrame(follow)
  }
  requestAnimationFrame((now) => {
    follow(now)
    r.classList.add('on')
  })
}

const mark = (el: HTMLElement) => (el.dataset.aiMark === 'text' ? underline(el) : ring(el))

/* ---------- actions ---------- */
const projectBy = (key: string) => projects.find((p) => descKeys[p.number] === key)

// the model sometimes writes a target a little off (open:project:ccn, show:ccn, show:quicknews): take what it meant
const projectKey = (t: string) => {
  const k = t.replace(/^project:/, '')
  return projectBy(k) ? k : null
}
const resolve = (t: string) => {
  if (find(t) || SECTIONS.includes(t) || t.includes(':')) return t
  return projectBy(t) ? `project:${t}` : `exp:${t}`
}

// Skills: the groups are printed on one turning WebGL ribbon (SkillRibbon.vue), so there is no box to find: the page goes to
// where the ribbon has that group at the front, and the ribbon lights it up itself
async function showSkill(key: string): Promise<void> {
  const i = skillGroups.findIndex((g) => g.key === key),
    outer = document.querySelector<HTMLElement>('#skills .pin-outer')
  if (i < 0 || !outer) return show('skills')
  const panel = find(`skills:${key}`) // the flat fallback without WebGL has a panel per group
  if (panel) {
    await goTo(scrollFor(panel))
    return ring(panel)
  }
  const travel = Math.max(0, outer.offsetHeight - (outer.querySelector<HTMLElement>('.pin-sticky')?.offsetHeight || innerHeight))
  await goTo(outer.getBoundingClientRect().top + scrollY + (skillGroups.length > 1 ? i / (skillGroups.length - 1) : 0) * travel)
  await wait(150)
  window.dispatchEvent(new CustomEvent('ai:skills-mark'))
}

async function show(target: string): Promise<void> {
  target = resolve(target)
  if (target.startsWith('skills:')) return showSkill(target.slice(7))
  let el = find(target)
  if (!el && target.startsWith('project:') && projectBy(target.slice(8))) {
    // not among the featured ones: show them all
    window.dispatchEvent(new CustomEvent('ai:all-projects'))
    await nextTick()
    await wait(450) // the list settles
    el = find(target)
  }
  if (!el) return
  await goTo(scrollFor(el))
  const off = () => {
    const b = el!.getBoundingClientRect()
    return b.bottom < 60 || b.top > innerHeight - 60
  } // it moved meanwhile
  if (off()) await goTo(scrollFor(el))
  await wait(120)
  if (!SECTIONS.includes(target) || el.dataset.ai) mark(el)
}

async function open(key: string) {
  key = projectKey(key) || key
  const p = projectBy(key)
  if (!p) return
  const card = find(`project:${key}`)
  if (card) {
    // from its card, where the viewer pours out of
    await goTo(scrollFor(card))
    await wait(150)
  }
  openProject(p, card)
}

/* ---------- settings ---------- */
const on = (v: string) => /^(on|true|yes|1)$/i.test(v),
  off = (v: string) => /^(off|false|no|0)$/i.test(v)
const lookId = (v: string) => {
  const k = v.toLowerCase().replace(/[\s_]+/g, '-')
  if (k === 'mono' || k === 'monochrome') return ''
  return LOOKS.find((l) => l.id === k || l.name.toLowerCase().replace(/\s+/g, '-') === k)?.id ?? null
}
type Knob = Exclude<keyof GraphicsPreset, 'fps' | 'thickness'>
const KNOBS: Record<Knob, 'bool' | [min: number, max: number]> = {
  // Graphics → Advanced: [min, max] or 'bool'
  refraction: 'bool',
  models: 'bool',
  lite: 'bool',
  strength: [0, 100],
  aberration: [0, 1],
  blur: [0, 12],
  edge: [0, 0.3],
  resolution: [0.5, 2],
}
// A new theme reloads the page (services/changeLook.ts): after the answer is complete and everything else it asked for is done
let lookNext: string | null = null
function changeLookLast(id: string) {
  const idle = lookNext === null
  lookNext = id
  if (!idle) return
  const timer = setInterval(async () => {
    const q = queue
    if (chat.typing) return
    await q
    if (q !== queue || chat.typing || lookNext === null) return
    clearInterval(timer)
    changeLook(lookNext)
    lookNext = null
  }, 300)
}
async function set(pair: string) {
  const [rawKey, ...rest] = pair.split('='),
    key = rawKey.trim().toLowerCase(),
    v = rest.join('=').trim()
  if (key === 'theme' || key === 'look') {
    const ids = LOOKS.map((l) => l.id),
      at = ids.indexOf(prefs.look)
    const id =
      v === 'next'
        ? ids[(at + 1) % ids.length]
        : v === 'previous' || v === 'prev'
          ? ids[(at - 1 + ids.length) % ids.length]
          : v === 'random'
            ? ids.filter((x) => x !== prefs.look)[Math.floor(Math.random() * (ids.length - 1))]
            : lookId(v)
    if (id !== null && id !== undefined) changeLookLast(findLook(id).id)
  } else if (key === 'mode') setTheme(v === 'toggle' ? (theme.value === 'dark' ? 'light' : 'dark') : v)
  else if (key === 'language' || key === 'lang')
    setLocale(/^(km|kh|khmer)/i.test(v) ? 'km' : v === 'toggle' ? (i18n.global.locale.value === 'km' ? 'en' : 'km') : 'en')
  else if (key === 'nav') setNavSide(v === 'toggle' ? !navSide.value : v === 'side')
  else if (key === 'random') setRandomLook(on(v))
  // else if (key === 'worlds') setWorlds3d(v === '3d' || v === 'on')
  else if (key === 'music') {
    if (on(v)) setEnabled(true)
    else if (off(v)) setEnabled(false)
  } else if (key === 'mute') setMuted(on(v))
  else if (key === 'graphics') {
    if (v === 'advanced') setAdvanced(true)
    else if (LEVELS.includes(v as GraphicsLevel)) {
      setAdvanced(false)
      gfx.level = v as GraphicsLevel
    }
  } else if (key === 'fps') {
    setAdvanced(true)
    gfx.custom.fps = /max|0/.test(v) ? 0 : Number(v) >= 45 ? 60 : 30
  } else if (KNOBS[key as Knob]) {
    const range = KNOBS[key as Knob],
      custom = gfx.custom as unknown as Record<string, boolean | number>
    setAdvanced(true)
    if (range === 'bool') custom[key] = on(v)
    else if (Number.isFinite(Number(v))) custom[key] = Math.min(range[1], Math.max(range[0], Number(v)))
  }
}
async function run(what: string) {
  const w = what.toLowerCase()
  const { startTour, stage } = await import('../showcase') // it imports the chat itself: not at load time
  if (w === 'settings') {
    if (lightbox.open) lightbox.open = false
    ui.settingsOpen = true
  } else if (w === 'close-settings') ui.settingsOpen = false
  else if (w === 'showcase') {
    if (chat.view !== 'dock') chat.open = false
    startTour()
  } else if (w === 'hide') {
    chat.open = false
    stage.hidden = true
  } else if (w === 'show-page') stage.hidden = false
  else if (w === 'next-section' || w === 'previous-section') (await import('../shortcuts')).toSection(w === 'next-section' ? 1 : -1)
  else if (w === 'top') lenis.scrollTo(0, { duration: 1.6 })
  else if (w === 'bottom') lenis.scrollTo(document.documentElement.scrollHeight - innerHeight, { duration: 1.6 })
}

let queue: Promise<unknown> = Promise.resolve()
/** Run one action ('show' | 'open', target); several run one after the other. */
export function act(kind: string, target: string) {
  if (kind === 'set' || kind === 'do') {
    // nothing to scroll to: straight away, in order
    queue = queue
      .then(() => (kind === 'set' ? set(target) : run(target)))
      .then(() => wait(kind === 'set' ? 250 : 0))
      .catch(() => {})
    return queue
  }
  if (kind !== 'show' && kind !== 'open') return
  queue = queue
    .then(async () => {
      if (lightbox.open) {
        lightbox.open = false
        await wait(700)
      }
      if (chat.view === 'overlay' || chat.view === 'sheet') {
        chat.open = false
        await wait(350)
      } // it covers the page
      await (kind === 'open' ? open(target) : show(target))
      await wait(kind === 'show' ? 2200 : 700) // a moment on it before the next one, if there is one
    })
    .catch(() => {})
  return queue
}

// [[show:about]] / [[open:ccn]] / [[set:mode=dark]] / [[do:settings]] / [[ask:Which?|A|B]] in a streamed answer
export const TAG = /\[\[\s*(show|open|set|do|ask)\s*:\s*([^\]]+?)\s*\]\]/g
/** The answer as shown (tags out, and a tag still arriving hidden), the tags found, and its question with choices. */
export function splitTags(raw: string) {
  const tags: ChatTag[] = []
  let ask: ChatAsk | null = null
  const text = raw
    .replace(TAG, (_, kind: string, target: string) => {
      if (kind === 'ask') {
        const [q, ...options] = target
          .split('|')
          .map((x: string) => x.trim())
          .filter(Boolean)
        if (q && options.length) ask = { q, options: options.slice(0, 6) }
      } else tags.push([kind, target.trim()])
      return ''
    })
    .replace(/\[\[[^\]]*\]?$/, '') // half a tag at the end of what has streamed so far
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd()
  return { text, tags, ask }
}
