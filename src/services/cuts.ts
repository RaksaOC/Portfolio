// How the showcase goes from one shot to the next, per Living World (services/showcase.ts). Each draws the last picture of the old
// shot (`old`, a canvas) over the new one, which is already running underneath, until nothing of it is left.
//   CUTS[theme] = { ms, zoom?, draw(g, W, H, old, p, c) }   p runs 0-1; c = { acc, alt } the theme's colours
// A theme without one melts through a blur instead (Angkor).
const { PI, sin, cos, floor, min, max } = Math
const TAU = PI * 2
const rnd = (i: number, s = 1) => {
  const v = sin(i * 127.1 + s * 311.7) * 43758.5453
  return v - floor(v)
}
const smooth = (a: number, b: number, v: number) => {
  const t = min(1, max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** The picture in one colour only, to pull red, green and blue apart. */
const tinted = new WeakMap<HTMLCanvasElement, Record<string, HTMLCanvasElement>>()
function channel(old: HTMLCanvasElement, color: string) {
  const all = tinted.get(old) || tinted.set(old, {}).get(old)!
  if (!all[color]) {
    const c = (all[color] = document.createElement('canvas')),
      g = c.getContext('2d')!
    c.width = old.width
    c.height = old.height
    g.drawImage(old, 0, 0)
    g.globalCompositeOperation = 'multiply'
    g.fillStyle = color
    g.fillRect(0, 0, c.width, c.height)
  }
  return all[color]
}

export interface Cut {
  ms: number
  zoom?: number
  /** p runs 0-1. */
  draw: (g: CanvasRenderingContext2D, W: number, H: number, old: HTMLCanvasElement, p: number, c: { acc: string; alt: string }) => void
}
export const CUTS: Record<string, Cut | undefined> = {
  // a bad signal: the picture jumps, its colours come apart, and it drops out strip by strip
  cyberpunk: {
    ms: 820,
    draw(g, W, H, old, p, c) {
      const beat = floor(p * 17),
        rough = sin(min(1, p * 1.25) * PI),
        n = 30,
        h = H / n,
        gone = smooth(0.34, 0.96, p)
      for (let i = 0; i < n; i++) {
        const block = floor(i / (1 + floor(rnd(beat, 3) * 4)))
        if (rnd(block * 7 + 1, beat) < gone) continue
        const jump = rnd(block, beat + 5) > 0.55 ? (rnd(block, beat) - 0.5) * W * 0.22 * rough : 0,
          split = W * 0.012 * rough * (0.4 + rnd(block, beat + 2))
        g.globalCompositeOperation = 'source-over'
        g.fillStyle = '#000'
        g.fillRect(0, i * h, W, h + 1)
        g.globalCompositeOperation = 'lighter'
        for (const [color, d] of [
          ['#f00', -split],
          ['#0f0', 0],
          ['#00f', split],
        ] as [string, number][])
          g.drawImage(channel(old, color), 0, i * h, W, h, jump + d, i * h, W, h + 0.5)
      }
      g.globalCompositeOperation = 'source-over'
      for (let i = 0; i < 12 * rough; i++) {
        // stray blocks of data
        g.globalAlpha = 0.35 + rnd(i, beat) * 0.5
        g.fillStyle = [c.acc, c.alt, '#f6ff3b', '#fff'][floor(rnd(i, beat + 8) * 4)]
        g.fillRect(
          rnd(i, beat + 1) * W,
          floor(rnd(i, beat + 2) * n) * h,
          (0.02 + rnd(i, beat + 3) * 0.2) * W,
          h * (rnd(i, beat + 4) > 0.7 ? 1 : 0.22),
        )
      }
      g.globalAlpha = 0.16 * rough
      g.fillStyle = '#000'
      for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.5)
      g.globalAlpha = 1
    },
  },
  // a jump to light speed: the old sky rushes past the edges, stars stretch into lines, and the next place falls into view
  interstellar: {
    ms: 1350,
    zoom: 1.35,
    draw(g, W, H, old, p) {
      const rush = p ** 2.2,
        fade = 1 - smooth(0.36, 0.72, p)
      for (let i = 0; i < 7 && fade > 0; i++) {
        // a zoom blur: the same picture at growing sizes
        const s = 1 + rush * 2.6 + i * 0.05 * (0.15 + rush * 3)
        g.globalAlpha = fade * (i ? 0.34 : 1)
        g.drawImage(old, (W - W * s) / 2, (H - H * s) / 2, W * s, H * s)
      }
      const k = sin(min(1, p * 1.06) * PI)
      g.lineCap = 'round'
      for (let i = 0; i < 190; i++) {
        const a = rnd(i) * TAU,
          speed = 0.5 + rnd(i, 2),
          d = ((rnd(i, 3) + p * speed * 1.5) % 1) ** 2.2 * W * 0.72,
          len = d * 0.5 * k * speed
        g.globalAlpha = min(1, d / (W * 0.1)) * k * (0.35 + rnd(i, 4) * 0.65)
        g.strokeStyle = i % 5 ? '#cfe0ff' : '#ffd9a8'
        g.lineWidth = 0.7 + rnd(i, 5) * 1.8
        g.beginPath()
        g.moveTo(W / 2 + cos(a) * d, H / 2 + sin(a) * d)
        g.lineTo(W / 2 + cos(a) * (d + len + 1), H / 2 + sin(a) * (d + len + 1))
        g.stroke()
      }
      const flash = sin(smooth(0.3, 0.75, p) * PI),
        glow = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.55)
      glow.addColorStop(0, 'rgba(225, 236, 255, .85)')
      glow.addColorStop(0.35, 'rgba(120, 160, 255, .28)')
      glow.addColorStop(1, 'rgba(60, 90, 220, 0)')
      g.globalAlpha = flash * 0.75
      g.fillStyle = glow
      g.fillRect(0, 0, W, H)
      g.globalAlpha = 1
    },
  },
  // a swell rises and washes the old picture away; it wobbles just above the water, and bubbles come up behind the line
  'deep-ocean': {
    ms: 1700,
    draw(g, W, H, old, p, c) {
      const top = H * (1.14 - smooth(0, 1, p) * 1.34),
        line = (x: number, k = 0) => top + k + H * (0.035 * sin((x / W) * 7 + p * 9) + 0.018 * sin((x / W) * 17 - p * 14))
      const edge = (k: number) => {
        g.beginPath()
        g.moveTo(0, -10)
        g.lineTo(W, -10)
        for (let x = W; x >= 0; x -= W / 48) g.lineTo(x, line(x, k))
        g.closePath()
      }
      g.save()
      edge(0)
      g.clip()
      const rows = 70,
        h = H / rows
      for (let i = 0; i < rows; i++) {
        // refraction: rows swim more the nearer they are to the water
        const y = i * h,
          near = max(0, 1 - max(0, top - y) / (H * 0.32))
        g.drawImage(old, 0, y, W, h + 1, sin(y * 0.09 + p * 34) * near * near * W * 0.02, y, W, h + 1)
      }
      g.restore()
      for (const [k, a, w] of [
        [0, 0.95, 3],
        [H * 0.02, 0.4, 2],
        [H * 0.05, 0.2, 1.4],
      ]) {
        g.beginPath()
        for (let x = 0; x <= W; x += W / 60) g.lineTo(x, line(x, k))
        g.globalAlpha = a
        g.lineWidth = w
        g.strokeStyle = k ? c.acc : '#eafcff'
        g.stroke()
      }
      const deep = g.createLinearGradient(0, top, 0, top + H * 0.3)
      deep.addColorStop(0, c.acc)
      deep.addColorStop(1, 'transparent')
      g.globalAlpha = 0.34
      g.fillStyle = deep
      g.beginPath()
      for (let x = 0; x <= W; x += W / 48) g.lineTo(x, line(x))
      g.lineTo(W, top + H * 0.32)
      g.lineTo(0, top + H * 0.32)
      g.fill()
      g.strokeStyle = '#dff8ff'
      for (let i = 0; i < 70; i++) {
        const y = top + rnd(i) * H * 0.55 - p * H * 0.25 * rnd(i, 4),
          x = rnd(i, 2) * W + sin(p * 12 + i) * 8,
          r = ((1.5 + rnd(i, 3) ** 2 * 9) * W) / 960
        if (y < line(x)) continue
        g.globalAlpha = 0.65 * (1 - (y - top) / (H * 0.6))
        g.lineWidth = 1.2
        g.beginPath()
        g.arc(x, y, r, 0, TAU)
        g.stroke()
        g.globalAlpha *= 0.8
        g.beginPath()
        g.arc(x - r * 0.35, y - r * 0.35, r * 0.18, 0, TAU)
        g.fillStyle = '#fff'
        g.fill()
      }
      g.globalAlpha = 1
    },
  },
}
