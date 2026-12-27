// From one shot to the next on the same device: the Mac or iPhone stays where it is and only its screen changes,
// with a transition in the theme's own material (the style names of sectionFlavors.ts, as the loader and the video
// bar use). Each effect draws onto the screen's 2D canvas from two pictures of the same size, the old screen and
// the new one, at p = 0..1 (0: all old, 1: all new).

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2)
const out = (p: number) => 1 - (1 - p) ** 3
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
// fixed random numbers, so an effect's pattern doesn't flicker from frame to frame
const rnd = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

function rgba(hex: string, a: number) {
  const h = String(hex || '#ffffff').replace('#', '')
  const f =
    h.length === 3
      ? h
          .split('')
          .map((c) => c + c)
          .join('')
      : h.padEnd(6, '0').slice(0, 6)
  const n = parseInt(f, 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

// a small canvas, reused for masks
let maskC: HTMLCanvasElement | null = null
const mask = (w: number, h: number) => {
  maskC ??= document.createElement('canvas')
  if (maskC.width !== w || maskC.height !== h) {
    maskC.width = w
    maskC.height = h
  }
  return maskC
}
let tmpC: HTMLCanvasElement | null = null
const tmp = (w: number, h: number) => {
  tmpC ??= document.createElement('canvas')
  if (tmpC.width !== w || tmpC.height !== h) {
    tmpC.width = w
    tmpC.height = h
  }
  return tmpC
}

/** Draw the screen on its way from the old picture to the new one, at p = 0..1, in the theme's accent. */
type SwapEffect = (
  x: CanvasRenderingContext2D,
  from: CanvasImageSource,
  to: CanvasImageSource,
  W: number,
  H: number,
  p: number,
  accent: string,
) => void

const EFFECTS: Record<string, SwapEffect> = {
  // glass: a soft cross-fade, the old screen lifting slightly away
  glass(x, a, b, W, H, p) {
    const e = ease(p),
      k = 1 + 0.05 * e
    x.drawImage(b, 0, 0)
    x.globalAlpha = 1 - e
    x.drawImage(a, (W - W * k) / 2, (H - H * k) / 2, W * k, H * k)
    x.globalAlpha = 1
  },

  // neon: the signal breaks up into shifted bands with a colour split, then locks onto the new picture
  neon(x, a, b, W, H, p, c) {
    const e = ease(p),
      hit = Math.sin(Math.PI * p) // strongest in the middle
    x.drawImage(e < 0.5 ? a : b, 0, 0)
    const bands = 14,
      frame = Math.floor(p * 30)
    for (let i = 0; i < bands; i++) {
      const r = rnd(i * 7 + frame)
      if (r > 0.25 + 0.55 * (1 - hit)) continue
      const y = Math.floor(rnd(i * 13 + frame) * H),
        h = Math.max(4, Math.floor(rnd(i + frame * 3) * H * 0.08))
      const dx = (rnd(i * 5 + frame) - 0.5) * W * 0.12 * hit,
        src = rnd(i * 3 + frame) < e ? b : a
      x.drawImage(src, 0, y, W, h, dx, y, W, h)
      x.globalCompositeOperation = 'lighter'
      x.globalAlpha = 0.35 * hit
      x.drawImage(src, 0, y, W, h, dx + W * 0.012, y, W, h)
      x.globalAlpha = 1
      x.globalCompositeOperation = 'source-over'
    }
    x.fillStyle = rgba(c, 0.12 * hit)
    for (let y = 0; y < H; y += 6) x.fillRect(0, y, W, 2) // scanlines
  },

  // metal: a set of steel slats turns closed over the old picture and opens on the new one
  metal(x, a, b, W, H, p) {
    const n = 9,
      sh = H / n,
      closing = p < 0.5,
      q = closing ? ease(p * 2) : 1 - ease((p - 0.5) * 2)
    x.drawImage(closing ? a : b, 0, 0)
    for (let i = 0; i < n; i++) {
      const d = clamp(q * 1.25 - (i / n) * 0.25),
        h = sh * d,
        y = i * sh + (sh - h) / 2
      if (h < 0.5) continue
      const g = x.createLinearGradient(0, y, 0, y + h)
      g.addColorStop(0, '#f2f4f6')
      g.addColorStop(0.45, '#9aa1aa')
      g.addColorStop(0.55, '#7d848d')
      g.addColorStop(1, '#d9dde2')
      x.fillStyle = g
      x.fillRect(0, y, W, h)
    }
  },

  // lacquer: a diagonal brush stroke sweeps across, a gold edge leading it
  lacquer(x, a, b, W, H, p, c) {
    const e = ease(p),
      slant = H * 0.45,
      edge = -slant + e * (W + slant * 2)
    x.drawImage(a, 0, 0)
    x.save()
    x.beginPath()
    x.moveTo(0, 0)
    x.lineTo(edge + slant / 2, 0)
    x.lineTo(edge - slant / 2, H)
    x.lineTo(0, H)
    x.closePath()
    x.clip()
    x.drawImage(b, 0, 0)
    x.restore()
    const w = W * 0.035
    const g = x.createLinearGradient(edge - w, 0, edge + w, 0)
    g.addColorStop(0, 'rgba(224,181,90,0)')
    g.addColorStop(0.5, rgba(c, 0.85))
    g.addColorStop(0.62, 'rgba(241,213,140,0.9)')
    g.addColorStop(1, 'rgba(224,181,90,0)')
    x.save()
    x.translate(edge, H / 2)
    x.transform(1, 0, -slant / H, 1, 0, 0)
    x.fillStyle = g
    x.translate(-edge, -H / 2)
    x.fillRect(edge - w, 0, w * 2, H)
    x.restore()
  },

  // stone: the picture is set block by block, each one dropping into place
  stone(x, a, b, W, H, p) {
    const cols = 12,
      rows = Math.max(4, Math.round((cols * H) / W)),
      cw = W / cols,
      ch = H / rows
    x.drawImage(a, 0, 0)
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const start = 0.55 * (rnd(i * 31 + j * 17) * 0.6 + (i / cols) * 0.4),
          t = clamp((p - start) / 0.4)
        if (!t) continue
        const k = 0.7 + 0.3 * out(t),
          w = cw * k,
          h = ch * k,
          sx = i * cw,
          sy = j * ch
        x.globalAlpha = clamp(t * 2)
        x.drawImage(b, sx, sy, cw, ch, sx + (cw - w) / 2, sy + (ch - h) / 2 - (1 - out(t)) * ch * 0.3, w, h)
      }
    x.globalAlpha = 1
  },

  // sand: the new picture pours in grain by grain, from the top down
  sand(x, a, b, W, H, p) {
    const mw = 160,
      mh = Math.max(40, Math.round((mw * H) / W)),
      m = mask(mw, mh),
      mx = m.getContext('2d')!
    const img = mx.createImageData(mw, mh),
      d = img.data,
      e = ease(p) * 1.5
    for (let j = 0; j < mh; j++)
      for (let i = 0; i < mw; i++) {
        const on = rnd(i * 0.731 + j * 91.17) * 0.5 + (j / mh) * 0.5 < e
        d[(j * mw + i) * 4 + 3] = on ? 255 : 0
      }
    mx.putImageData(img, 0, 0)
    const t = tmp(W, H),
      tx = t.getContext('2d')!
    tx.globalCompositeOperation = 'source-over'
    tx.clearRect(0, 0, W, H)
    tx.drawImage(b, 0, 0)
    tx.globalCompositeOperation = 'destination-in'
    tx.imageSmoothingEnabled = false
    tx.drawImage(m, 0, 0, W, H)
    tx.imageSmoothingEnabled = true
    tx.globalCompositeOperation = 'source-over'
    x.drawImage(a, 0, 0)
    x.drawImage(t, 0, 0)
  },

  // clay: a round opening grows from the middle, overshooting a little like soft clay
  clay(x, a, b, W, H, p) {
    const k = 1.5,
      q = 1 + (k + 1) * (p - 1) ** 3 + k * (p - 1) ** 2 // ease out, past the edge and back
    const r = Math.max(0, q) * Math.hypot(W, H) * 0.56
    x.drawImage(a, 0, 0)
    x.save()
    x.beginPath()
    x.ellipse(W / 2, H / 2, r * 1.04, r * 0.96, 0, 0, Math.PI * 2)
    x.clip()
    x.drawImage(b, 0, 0)
    x.restore()
  },

  // ice: frost creeps down the screen, the new picture clearing behind it
  ice(x, a, b, W, H, p) {
    const e = ease(p),
      y = -H * 0.2 + e * H * 1.4,
      band = H * 0.16
    x.drawImage(a, 0, 0)
    x.save()
    x.beginPath()
    x.rect(0, 0, W, Math.max(0, y))
    x.clip()
    x.drawImage(b, 0, 0)
    x.restore()
    const g = x.createLinearGradient(0, y - band, 0, y + band * 0.4)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(0.7, 'rgba(235,246,255,0.75)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.fillRect(0, y - band, W, band * 1.4)
  },

  // paper: the next page slides in over the last, casting a soft shadow
  paper(x, a, b, W, H, p) {
    const e = ease(p),
      left = (1 - e) * W
    x.drawImage(a, -e * W * 0.25, 0)
    x.fillStyle = `rgba(0,0,0,${0.35 * e})`
    x.fillRect(0, 0, W, H)
    const s = x.createLinearGradient(left - W * 0.05, 0, left, 0)
    s.addColorStop(0, 'rgba(0,0,0,0)')
    s.addColorStop(1, 'rgba(0,0,0,0.35)')
    x.fillStyle = s
    x.fillRect(left - W * 0.05, 0, W * 0.05, H)
    x.drawImage(b, left, 0)
  },

  // wire: an old screen switching channels, squeezing to a bright line and opening out again
  wire(x, a, b, W, H, p, c) {
    const first = p < 0.5,
      q = first ? ease(p * 2) : 1 - ease((p - 0.5) * 2),
      src = first ? a : b
    x.fillStyle = '#000'
    x.fillRect(0, 0, W, H)
    const h = Math.max(2, H * (1 - q)),
      w = W * (q > 0.85 ? 1 - (q - 0.85) * 4 : 1)
    x.drawImage(src, (W - w) / 2, (H - h) / 2, w, h)
    x.fillStyle = rgba(c, 0.9 * q)
    x.fillRect((W - w) / 2, H / 2 - 2, w, 4)
  },

  // lava: the old picture melts and runs down in drips, the new one behind it
  lava(x, a, b, W, H, p, c) {
    const n = 40,
      cw = W / n
    x.drawImage(b, 0, 0)
    for (let i = 0; i < n; i++) {
      // neighbours run at nearly the same speed, so it sags in tongues rather than falling apart in bars
      const f = i / n,
        speed = 1 + 0.35 * Math.sin(f * 9.4) + 0.2 * Math.sin(f * 23 + 1) + 0.08 * rnd(i)
      const delay = 0.12 + 0.12 * Math.sin(f * 6.1 + 2),
        t = clamp((p - delay) / (1 - delay))
      const dy = t * t * H * speed * 1.2
      if (dy >= H) continue
      x.drawImage(a, i * cw, 0, cw + 1, H, i * cw, dy, cw + 1, H)
      if (dy > 1) {
        const g = x.createLinearGradient(0, dy - 10, 0, dy + 2)
        g.addColorStop(0, rgba(c, 0))
        g.addColorStop(1, rgba(c, 0.8))
        x.fillStyle = g
        x.fillRect(i * cw, dy - 10, cw + 1, 12)
      }
    }
  },

  // wave: a wave rolls across the screen, the new picture in its wake
  wave(x, a, b, W, H, p) {
    const e = ease(p),
      strip = Math.max(4, Math.round(H / 140))
    for (let y = 0; y < H; y += strip) {
      const bx = -W * 0.15 + e * W * 1.3 + Math.sin((y / H) * Math.PI * 3 + p * 6) * W * 0.05 * Math.sin(Math.PI * p)
      const cut = clamp(bx, 0, W)
      if (cut > 0) x.drawImage(b, 0, y, cut, strip, 0, y, cut, strip)
      if (cut < W) x.drawImage(a, cut, y, W - cut, strip, cut, y, W - cut, strip)
    }
  },
}

/** the theme's effect: (ctx, old, new, width, height, p, accent) => void */
export const swapEffect = (style: string) => EFFECTS[style] || EFFECTS.glass
export const SWAP_MS = 700
