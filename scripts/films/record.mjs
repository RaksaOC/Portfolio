// Films a Living World for phones (public/videos/worlds, used by Background.vue): its background canvas, frame by frame
// on a fixed clock, so the clip is smooth however slow the scene draws. Needs `npm i --no-save playwright-core` and Chrome.
// usage: SITE=http://localhost:5173 node scripts/films/record.mjs <look> <dark|light> 10 <framesdir>, then encode.sh
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const [look, mode, secs = '10', out = 'frames', probe] = process.argv.slice(2)
const FPS = 30
fs.mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=0,0', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: false, hasTouch: false, reducedMotion: 'reduce' })
await ctx.addInitScript(([look, mode]) => {
  localStorage.setItem('randomLook', 'off')
  localStorage.setItem('look', look)
  localStorage.setItem('theme', mode)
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
const n = probe ? 1 : Math.round(Number(secs) * FPS)
for (let i = 0; i < n; i++) {
  // two 60 Hz frames per kept frame: the page's frame-rate guard (Background.vue keepUp) sees a smooth 60 and keeps full resolution
  const url = await page.evaluate(() => { window.__step(1000 / 60); window.__step(1000 / 60); return document.getElementById('canvas').toDataURL('image/jpeg', 0.95) })
  fs.writeFileSync(`${out}/f${String(i).padStart(4, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64'))
}
console.log('frames', n, await page.evaluate(() => JSON.stringify(window.__bgStats())))
await browser.close()
