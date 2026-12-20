// Films a Living World's scroll journey for Settings → Living Worlds → Video (public/videos/worlds, Background.vue):
// the page scrolled top to bottom over N frames, then a tail while the camera settles, the canvas read on a fixed clock
// (smooth however slow the scene draws). Needs `npm i --no-save playwright-core` and Chrome. Portrait (a phone):
//   SITE=http://localhost:5173 W=390 H=844 DPR=2 node scripts/films/record.mjs <look> <dark|light> 1200 <framesdir>
// Wide: WIDE=1 W=1280 H=720 DPR=1.5 ...; then encode.sh <framesdir> public/videos/worlds/<look>-<mode>[-wide] 780|1440
// (CRF=27 for wide). The frame count is FILM_FRAMES in Background.vue.
// Record one at a time: two at once can lose the graphics card for a moment (black frames).
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const [look, mode, frames = '1200', out = 'frames'] = process.argv.slice(2)
const TAIL = 30, touch = !process.env.WIDE
const FPS = 30
fs.mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=0,0', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] })
const ctx = await browser.newContext({ viewport: { width: Number(process.env.W || 390), height: Number(process.env.H || 844) }, deviceScaleFactor: Number(process.env.DPR || 2), isMobile: touch, hasTouch: touch, reducedMotion: 'reduce' })
await ctx.addInitScript(([look, mode]) => {
  localStorage.setItem('randomLook', 'off')
  localStorage.setItem('look', look)
  localStorage.setItem('theme', mode)
  localStorage.setItem('worlds', '3d')
  window.__filming = true // full sharpness even where a scene caps it (Background.vue)
  localStorage.setItem('gfx', JSON.stringify({ level: 'quality', advanced: false }))
  // a clock we drive: rAF callbacks run only when we step, and performance.now follows
  let t = 0, q = []
  const realNow = performance.now.bind(performance)
  window.__clock = { manual: false }
  const realRaf = window.requestAnimationFrame.bind(window)
  const waiting = new Set()
  window.requestAnimationFrame = (fn) => {
    if (window.__clock.manual) { q.push(fn); return q.length }
    waiting.add(fn)
    return realRaf((now) => { if (waiting.delete(fn)) fn(now) })
  }
  performance.now = () => (window.__clock.manual ? t : realNow())
  window.__step = (ms) => {
    t += ms
    const run = q; q = []
    for (const fn of run) { try { fn(t) } catch (e) { console.error(e) } }
  }
  window.__startManual = () => { t = realNow(); window.__clock.manual = true; q.push(...waiting); waiting.clear() }
}, [look, mode])
const page = await ctx.newPage()
page.on('pageerror', (e) => console.error('pageerror', e.message))
await page.goto(`${process.env.SITE || 'http://localhost:5173'}/?look=${look}`, { waitUntil: 'load' })
// wait until the world is built and shown
await page.waitForFunction(() => window.__bgStats?.().decor && getComputedStyle(document.getElementById('canvas')).opacity === '1', null, { timeout: 120000, polling: 500 })
await page.waitForTimeout(2500)
await page.evaluate(() => window.__startManual())
// run in for a moment so nothing is mid-fade
await page.evaluate(() => { for (let i = 0; i < 120; i++) window.__step(1000 / 60) })
const n = Number(frames)
for (let i = 0; i < n + TAIL; i++) {
  // two 60 Hz frames per kept frame: the page's frame-rate guard (Background.vue keepUp) sees a smooth 60
  const url = await page.evaluate(([f]) => {
    const max = document.documentElement.scrollHeight - innerHeight
    window.scrollTo({ top: Math.round(Math.min(1, f) * max), behavior: 'instant' })
    window.dispatchEvent(new Event('scroll'))
    window.__step(1000 / 60); window.__step(1000 / 60)
    return document.getElementById('canvas').toDataURL('image/jpeg', 0.93)
  }, [i / (n - 1)])
  fs.writeFileSync(`${out}/f${String(i).padStart(4, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64'))
}
console.log('scroll end', await page.evaluate(() => [scrollY, document.documentElement.scrollHeight - innerHeight]))
console.log('frames', n, await page.evaluate(() => JSON.stringify(window.__bgStats())))
await browser.close()
