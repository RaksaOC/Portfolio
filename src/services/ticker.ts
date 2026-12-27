// One frame clock for every WebGL canvas (3D background, section icons, skill ribbon).
//
// Each canvas that changes forces the browser to re-composite the page, and every glass panel
// (backdrop-filter) over it is filtered again. Separate requestAnimationFrame loops drift apart: on a
// 120 Hz screen the background on even vsyncs and an icon on odd ones meant 120 full re-composites a
// second. Here they all draw on the same frames, under the Graphics fps cap (gfx.ts; 0 = display rate).
import { gfxActive } from '../state/gfx'

/** Seconds since the last frame, and the browser's clock in milliseconds. */
export type FrameJob = (dt: number, now: number) => void
const subs = new Set<FrameJob>()
let raf = 0
let last = 0
let pending = 0 // time since the last frame handed out, for the cap
const holders = new Set<string>() // who is holding the canvases still (the settings overlay, the project viewer)
let frozen = false
let awakeUntil = 0

function tick(now: number) {
  raf = subs.size ? requestAnimationFrame(tick) : 0
  if (frozen && now > awakeUntil) {
    last = 0 // no jump when it starts again
    return
  }
  if (!last) {
    // first frame after being idle: draw straight away, with no time step
    last = now
    pending = 0
    for (const fn of [...subs]) fn(0, now)
    return
  }
  pending += (now - last) / 1000
  last = now
  const cap = gfxActive.value.fps
  if (cap && pending < 1 / cap - 0.002) return
  const dt = Math.min(pending, 0.1)
  pending = 0
  for (const fn of [...subs]) fn(dt, now)
}

/** Hold every canvas still (the settings overlay, the project viewer): glass over a still picture costs nothing
 *  to keep on screen. Each holder lets go for itself, so one closing doesn't wake the page under the other. */
export function freezeFrames(on: boolean, who = 'settings') {
  if (on) holders.add(who)
  else holders.delete(who)
  frozen = holders.size > 0
}
/** Keep drawing for `ms` even while frozen, e.g. to show a theme that was just picked. */
export function wakeFrames(ms = 2500) {
  awakeUntil = Math.max(awakeUntil, performance.now() + ms)
}

/** Call fn(dt, now) on every rendered frame until the returned function is called. */
export function onFrame(fn: FrameJob) {
  subs.add(fn)
  if (!raf) {
    last = 0
    raf = requestAnimationFrame(tick)
  }
  return () => subs.delete(fn)
}
