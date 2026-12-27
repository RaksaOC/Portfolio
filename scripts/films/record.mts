// Films a Living World's scroll journey for Settings → Living Worlds → Video (public/videos/worlds, Background.vue).
// The page is scrolled top to bottom on a fixed clock (smooth however slow the scene draws): 1200 steps of 1/30 s, then
// a tail while the camera settles. It goes through twice: first small, to measure how much the picture moves at each
// step, then for real, with the frames placed by that motion: up to 5 a step where the camera flies, fewer where it
// rests. <framesdir>/steps.json says which step each frame is. Needs Chrome.
// Portrait (a phone):
//   SITE=http://localhost:5173 W=390 H=844 DPR=2 node scripts/films/record.mts <look> <dark|light> 2600 <framesdir>
// Wide: WIDE=1 W=1280 H=720 DPR=1.5 ...; then encode.sh <framesdir> public/videos/worlds/<look>-<mode>[-wide] 780|1920
// HEADLESS=1 films without a window. NOW=<date> sets the clock (Interstellar's Earth is lit as it is at that moment;
// ours is 2026-12-20T20:00:00+07:00, Asia at night).
// Record one at a time: two at once can lose the graphics card for a moment (black frames).
import { chromium } from 'playwright-core'
import fs from 'node:fs'

declare global {
  /** What this script puts on the page: a clock it drives, and the picture on screen. */
  interface Window {
    __clock: { manual: boolean }
    __startManual: () => void
    __step: (ms: number) => void
    /** Scroll to a step (a float), the clock moved on by as much. */
    __to: (step: number) => void
    __rewind: () => void
    __picture: () => HTMLCanvasElement
    __both?: HTMLCanvasElement
    __small?: HTMLCanvasElement
    __was?: Uint8ClampedArray
  }
}

const [look, mode, frames = '2600', out = 'frames'] = process.argv.slice(2)
const n = Number(frames),
  touch = !process.env.WIDE
const STEPS = 1200,
  TAIL = 30 // FILM_STEPS in Background.vue
const LEAST = 0.7,
  MOST = 5 // frames a step
fs.mkdirSync(out, { recursive: true })

const browser = await chromium.launch({
  channel: 'chrome',
  headless: !!process.env.HEADLESS,
  args: [
    '--use-angle=metal',
    '--window-position=0,0',
    '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
const ctx = await browser.newContext({
  viewport: { width: Number(process.env.W || 390), height: Number(process.env.H || 844) },
  deviceScaleFactor: Number(process.env.DPR || 2),
  isMobile: touch,
  hasTouch: touch,
  reducedMotion: 'reduce',
})
await ctx.addInitScript(
  ([look, mode, now]: (string | undefined)[]) => {
    if (now) {
      const Real = Date,
        off = Real.parse(now) - Real.now()
      window.Date = class extends Real {
        constructor(...a: [] | [string | number]) {
          a.length ? super(...a) : super(Real.now() + off)
        }
        static override now() {
          return Real.now() + off
        }
      } as DateConstructor
    }
    localStorage.setItem('randomLook', 'off')
    localStorage.setItem('look', look!)
    localStorage.setItem('theme', mode!)
    localStorage.setItem('worlds', '3d')
    // the close-up Earth (Cesium) is a canvas of its own over the scene: a frame is both, read back after they are drawn
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, o?: object) {
      return getContext.call(this, type, /webgl/.test(type) ? { ...o, preserveDrawingBuffer: true } : o)
    } as typeof getContext
    window.__picture = () => {
      const main = document.getElementById('canvas') as HTMLCanvasElement,
        root = document.querySelector('.sx-cesium'),
        over = root?.querySelector('canvas')
      const k = over ? +getComputedStyle(root!).opacity : 0
      if (!k) return main
      const c = (window.__both ||= document.createElement('canvas'))
      if (c.width !== main.width || c.height !== main.height) {
        c.width = main.width
        c.height = main.height
      }
      const g = c.getContext('2d')!
      g.globalAlpha = 1
      g.drawImage(main, 0, 0)
      g.globalAlpha = k
      g.drawImage(over!, 0, 0, c.width, c.height)
      const credits = document.querySelector<HTMLElement>('.sx-credits')!,
        text = credits?.innerText.replace(/\s+/g, ' ').trim() // the maps' makers, as on the page
      if (text) {
        const at = credits.getBoundingClientRect(),
          look = getComputedStyle(credits),
          px = c.width / innerWidth
        g.font = `${parseFloat(look.fontSize) * px}px ${look.fontFamily}`
        g.fillStyle = look.color
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(text, (at.left + at.width / 2) * px, (at.top + at.height / 2) * px)
        g.globalAlpha = 1
      }
      return c
    }
    window.__filming = true // full sharpness even where a scene caps it (Background.vue)
    localStorage.setItem('gfx', JSON.stringify({ level: 'quality', advanced: false }))
    // a clock we drive: rAF callbacks run only when we step, and performance.now follows
    let t = 0,
      q: FrameRequestCallback[] = []
    const realNow = performance.now.bind(performance)
    window.__clock = { manual: false }
    const realRaf = window.requestAnimationFrame.bind(window)
    const waiting = new Set<FrameRequestCallback>()
    window.requestAnimationFrame = (fn) => {
      if (window.__clock.manual) {
        q.push(fn)
        return q.length
      }
      waiting.add(fn)
      return realRaf((now) => {
        if (waiting.delete(fn)) fn(now)
      })
    }
    performance.now = () => (window.__clock.manual ? t : realNow())
    window.__step = (ms: number) => {
      t += ms
      const run = q
      q = []
      for (const fn of run) {
        try {
          fn(t)
        } catch (e) {
          console.error(e)
        }
      }
    }
    window.__startManual = () => {
      t = realNow()
      window.__clock.manual = true
      q.push(...waiting)
      waiting.clear()
    }
  },
  [look, mode, process.env.NOW],
)
const page = await ctx.newPage()
page.on('pageerror', (e: Error) => console.error('pageerror', e.message))
await page.goto(`${process.env.SITE || 'http://localhost:5173'}/?look=${look}`, { waitUntil: 'load' })
// wait until the world is built and shown
await page.waitForFunction(
  () =>
    (window.__bgStats?.() as { decor?: unknown } | undefined)?.decor &&
    getComputedStyle(document.getElementById('canvas')!).opacity === '1',
  null,
  { timeout: 120000, polling: 500 },
)
await page.waitForTimeout(2500)
if (look === 'interstellar' && !touch)
  await page.waitForFunction(() => /ready|off/.test(String(window.__scene?.cesium)), null, { timeout: 40000, polling: 300 })
await page.evaluate(() => window.__startManual())
// run in for a moment so nothing is mid-fade
await page.evaluate(() => {
  for (let i = 0; i < 120; i++) window.__step(1000 / 60)
})
const last = STEPS - 1 + TAIL
// the page at a step (a float), the clock moved on by as much
await page.evaluate(
  ([STEPS]: number[]) => {
    let at = 0
    window.__to = (s) => {
      const parts = Math.max(1, Math.ceil((s - at) * 2 - 1e-6)) // at most 1/60 s at a time
      const from = at
      for (let k = 1; k <= parts; k++) {
        at = from + ((s - from) * k) / parts
        const max = document.documentElement.scrollHeight - innerHeight
        window.scrollTo({ top: Math.min(1, at / (STEPS - 1)) * max, behavior: 'instant' })
        window.dispatchEvent(new Event('scroll'))
        window.__step(((s - from) / parts) * (1000 / 30))
      }
    }
    window.__rewind = () => {
      at = 0
      scrollTo({ top: 0, behavior: 'instant' })
      dispatchEvent(new Event('scroll'))
      for (let i = 0; i < 300; i++) window.__step(1000 / 60)
    }
  },
  [STEPS],
)
// 1. how much the picture changes, every quarter of a step
const motion: number[] = []
for (let i = 0; i < last * 4; i += 80) {
  motion.push(
    ...(await page.evaluate(
      ([i, end]: number[]) => {
        const c = (window.__small ||= Object.assign(document.createElement('canvas'), {
          width: 64,
          height: Math.round((64 * innerHeight) / innerWidth),
        }))
        const g = c.getContext('2d', { willReadFrequently: true })!,
          out = []
        g.imageSmoothingQuality = 'high'
        for (let k = i; k < end; k++) {
          window.__to((k + 1) / 4)
          g.drawImage(window.__picture(), 0, 0, c.width, c.height)
          const d = g.getImageData(0, 0, c.width, c.height).data,
            was = window.__was
          let sum = 0
          if (was)
            for (let j = 0; j < d.length; j += 4)
              sum += Math.abs(d[j] - was[j]) + Math.abs(d[j + 1] - was[j + 1]) + Math.abs(d[j + 2] - was[j + 2])
          out.push(sum / (d.length / 4) / 3)
          window.__was = d
        }
        return out
      },
      [i, Math.min(last * 4, i + 80)],
    )),
  )
}
// 2. frames per step, by the motion around it, scaled until they add up to the count asked for
const near = motion.map((_, i) => {
  const w = motion.slice(Math.max(0, i - 6), i + 7)
  return w.reduce((a, b) => a + b, 0) / w.length
})
const density = (k: number) => near.map((m) => Math.min(MOST, Math.max(LEAST, m * k)))
let lo = 0,
  hi = 1000
for (let i = 0; i < 60; i++) {
  const k = (lo + hi) / 2
  if (density(k).reduce((a, b) => a + b, 0) / 4 < n) lo = k
  else hi = k
}
const steps = [0]
let sum = 0
density(lo).forEach((d, i) => {
  const was = sum
  sum += d / 4
  while (steps.length <= sum + 1e-9) steps.push(+((i + (steps.length - was) / (d / 4)) / 4).toFixed(2))
})
if (steps.at(-1)! < last) steps.push(last)
fs.writeFileSync(`${out}/steps.json`, JSON.stringify(steps))
// 3. the film
await page.evaluate(() => window.__rewind())
for (let i = 0; i < steps.length; i++) {
  const url = await page.evaluate(
    async ([s]: number[]) => {
      window.__to(s)
      for (let k = 0; k < 40 && window.__scene?.loading; k++) {
        await new Promise((r) => setTimeout(r, 20))
        window.__step(0)
      } // its map tiles
      return window.__picture().toDataURL('image/jpeg', 0.95)
    },
    [steps[i]],
  )
  fs.writeFileSync(`${out}/f${String(i).padStart(4, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64'))
}
console.log('scroll end', await page.evaluate(() => [scrollY, document.documentElement.scrollHeight - innerHeight]))
console.log('frames', steps.length, await page.evaluate(() => JSON.stringify(window.__bgStats!())))
await browser.close()
