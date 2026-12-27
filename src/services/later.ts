// Work that can wait a moment: run one job at a time, each in a task of its own, between frames and input.
// A theme change used to repaint the skill ribbon, every section icon and more in one long frame (≈300 ms on a
// phone), so a tap on "close" or a swipe waited for all of it. Queued here they run one after another, and the
// browser handles a tap in between. A job queued again under the same key replaces the waiting one.
const queue = new Map<unknown, () => void>()
let running = false

const nextSlot = ((): ((fn: () => void) => void) => {
  try {
    if (globalThis.scheduler?.postTask) return (fn) => scheduler!.postTask(fn, { priority: 'user-visible' })
  } catch {
    /* no scheduler */
  }
  // a frame, then a fresh task after it: the frame's input and paint go first
  return (fn) => requestAnimationFrame(() => setTimeout(fn, 0))
})()

function pump() {
  const first = queue.keys().next()
  if (first.done) {
    running = false
    return
  }
  const fn = queue.get(first.value)!
  queue.delete(first.value)
  try {
    fn()
  } catch (e) {
    console.warn('later', e)
  }
  nextSlot(pump)
}

/** Run fn soon, in its own task, after the jobs already waiting. key: a newer job under it replaces an older one. */
export function later(key: unknown, fn: () => void) {
  queue.delete(key)
  queue.set(key, fn)
  if (!running) {
    running = true
    nextSlot(pump)
  }
}
