// Single smooth-scroll instance, shared so overlays can pause it.
//
// Desktop: Lenis (the eased wheel). Touch screens: the browser's own scrolling, behind the same small API
// (scrollTo / stop / start / isScrolling / targetScroll / velocity). Lenis listens to every touch with
// listeners that can't be passive, so on a phone each swipe waited for the page's JavaScript: while a theme
// was being built, nothing scrolled at all. A finger already scrolls smoothly; it needs no help.
import Lenis from 'lenis'

const touchOnly = (() => {
  try {
    return matchMedia('(hover: none) and (pointer: coarse)').matches
  } catch {
    return false
  }
})()

export interface ScrollToOptions {
  immediate?: boolean
  duration?: number
  onComplete?: () => void
}
/** What the page uses of either one. */
export interface Scroller {
  isScrolling: boolean | 'native' | 'smooth'
  velocity: number
  readonly targetScroll: number
  scrollTo(to: number | string | HTMLElement, options?: ScrollToOptions): void
  stop(): void
  start(): void
  on(event: 'scroll', run: () => void): unknown
  raf(time: number): void
}

function nativeScroll(): Scroller {
  const root = document.documentElement
  let done: (() => void) | null = null,
    timer = 0
  const finish = () => {
    clearTimeout(timer)
    window.removeEventListener('scrollend', finish)
    api.isScrolling = false
    const fn = done
    done = null
    fn?.()
  }
  const api: Scroller = {
    isScrolling: false,
    velocity: 0,
    get targetScroll() {
      return window.scrollY
    },
    scrollTo(to, { immediate = false, duration = 1, onComplete } = {}) {
      const top = Math.max(0, typeof to === 'number' ? to : Number(to) || 0)
      if (done) finish()
      if (immediate || !duration || Math.abs(top - window.scrollY) < 1) {
        window.scrollTo({ top, behavior: 'instant' })
        onComplete?.()
        return
      }
      done = onComplete || null
      api.isScrolling = 'smooth'
      window.addEventListener('scrollend', finish, { once: true })
      timer = setTimeout(finish, duration * 1000 + 800) // where scrollend isn't fired
      window.scrollTo({ top, behavior: 'smooth' })
    },
    stop() {
      root.classList.add('lenis-stopped')
    },
    start() {
      root.classList.remove('lenis-stopped')
    },
    on() {},
    raf() {},
  }
  // stopped: the page under an overlay doesn't move (the overlay itself still scrolls)
  const st = document.createElement('style')
  st.textContent = 'html.lenis-stopped,html.lenis-stopped body{overflow:hidden!important;overscroll-behavior:none}'
  document.head.appendChild(st)
  return api
}

function smoothScroll() {
  const l = new Lenis({
    duration: 1.5, // slows down scroll
  })
  function raf(time: number) {
    l.raf(time)
    requestAnimationFrame(raf)
  }
  requestAnimationFrame(raf)
  return l
}

export const lenis: Scroller = touchOnly ? nativeScroll() : smoothScroll()
