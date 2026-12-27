// What is printed on the skills ribbon: every group drawn side by side, one loop's worth wide.
import { maxRows, panelBox, type RibbonShape } from './shape'
import type { SkillGroup } from '../../models'

const WHITE_LOGOS = ['Next.js', 'Unity', 'Cursor', 'GitHub Copilot', 'AWS', 'IoT'] // see Skill.vue

const images = new Map<string, Promise<HTMLImageElement | null>>()
const loadImage = (src: string) => {
  if (!images.has(src)) {
    images.set(
      src,
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = () => resolve(null)
        img.src = src
      }),
    )
  }
  return images.get(src)
}

// Split a label over at most two lines that fit `max` px
function lines(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return [text]
  const words = text.split(' ')
  for (let i = words.length - 1; i > 0; i--) {
    const first = words.slice(0, i).join(' ')
    if (ctx.measureText(first).width <= max) return [first, words.slice(i).join(' ')]
  }
  return [text]
}

// One white silhouette per logo (blurred a little, so the height map has rounded bevels)
const silhouette = (img: CanvasImageSource, size: number) => {
  const c = document.createElement('canvas')
  c.width = c.height = Math.ceil(size)
  const x = c.getContext('2d')!
  x.drawImage(img, 0, 0, c.width, c.height)
  x.globalCompositeOperation = 'source-in'
  x.fillStyle = '#fff'
  x.fillRect(0, 0, c.width, c.height)
  return c
}

interface AtlasOptions {
  /** The print, and the logos' height map (white = raised). */
  canvas: HTMLCanvasElement
  bump: HTMLCanvasElement
  loop: RibbonShape
  groups: SkillGroup[]
  title: (group: SkillGroup) => string
  /** The element whose colours and font it takes. */
  el: Element
  /** Whether a newer one is being drawn already. */
  stale: () => boolean
}

/** Draw every group side by side; false when it was overtaken. */
export async function drawAtlas({ canvas, bump, loop, groups, title: titleOf, el, stale }: AtlasOptions) {
  const all = await Promise.all(groups.map((g) => Promise.all(g.items.map((s) => loadImage(s.image)))))
  if (stale()) return false

  const cs = getComputedStyle(el)
  const css = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback
  const light = css('--light', '#ffffff')
  const accent = css('--accent', light)
  const font = cs.fontFamily || 'sans-serif'
  const lightTheme = document.documentElement.getAttribute('data-theme') === 'light'

  const panelW = (Math.PI * 2 * loop.r) / loop.groups
  const k = Math.min(Math.min(2, window.devicePixelRatio || 1), 8192 / (panelW * loop.groups))
  for (const c of [canvas, bump]) {
    c.width = Math.round(panelW * loop.groups * k)
    c.height = Math.round(loop.h * k)
  }
  const ctx = canvas.getContext('2d')!
  const bx = bump.getContext('2d')!
  ctx.setTransform(k, 0, 0, k, 0, 0)
  bx.setTransform(k, 0, 0, k, 0, 0)
  ctx.clearRect(0, 0, panelW * loop.groups, loop.h)
  bx.fillStyle = '#000'
  bx.fillRect(0, 0, panelW * loop.groups, loop.h)
  bx.filter = `blur(${1.6 * k}px)` // ignored where unsupported: sharper bevels, still fine

  const { bw, bh, logo, label, lineH, pad, idx: idxPx, title, headY, ruleY, top, rowH, col, u } = panelBox(loop)

  groups.forEach((g, gi) => {
    // each panel is drawn in its own on-screen frame (x right, y down, bw × bh); upright, that frame
    // is turned a quarter onto the loop: screen down = along the loop, screen right = up the band
    const x0 = gi * panelW
    for (const c of [ctx, bx]) {
      if (loop.upright) c.setTransform(0, -k, k, 0, x0 * k, loop.h * k)
      else c.setTransform(k, 0, 0, k, x0 * k, 0)
    }
    const sideX = 18 * u
    const right = bw - 18 * u

    // header: index · title
    ctx.textBaseline = 'alphabetic'
    ctx.font = `500 ${idxPx}px ${font}`
    ctx.fillStyle = accent
    const idx = String(gi + 1).padStart(2, '0')
    ctx.fillText(idx, sideX, headY)
    const idxW = ctx.measureText(idx).width
    ctx.font = `500 ${title}px ${font}`
    ctx.fillStyle = light
    ctx.fillText(titleOf(g), sideX + idxW + 12 * u, headY, right - sideX - idxW - 12 * u)

    ctx.fillStyle = 'rgba(255,255,255,0.14)'
    ctx.fillRect(sideX, ruleY, right - sideX, 1)

    // grid, centred in what's left
    // up to 3 rows with as few columns as that allows, items spread evenly (longer rows first) and
    // every row centred: 9 → 3·3·3, 7 → 3·2·2, 6 → 2·2·2, 4 → 2·2, 2 → 1·1
    // (a group can set its own `rows` in src/data/skills.ts, e.g. [3, 3])
    // (upright: at most 2 rows, 9 → 5·4, 6 → 3·3)
    const n = g.items.length
    const rowsMax = maxRows(loop)
    const across = Math.min(loop.cols, Math.ceil(n / rowsMax))
    const auto = Math.ceil(n / across)
    const perRow =
      g.rows?.length && g.rows.length <= rowsMax
        ? g.rows
        : Array.from({ length: auto }, (_, r) => Math.floor(n / auto) + (r < n % auto ? 1 : 0))
    const rows = perRow.length
    const place: { r: number; cw: number; x: number }[] = []
    perRow.forEach((count, r) => {
      // upright, a short row spreads out over the width (as if it had 3 columns) instead of bunching up
      const cw = loop.upright ? Math.min((bw - 24 * u) / Math.max(3, count), col * 1.7) : col
      for (let c = 0; c < count; c++) place.push({ r, cw, x: (bw - count * cw) / 2 + c * cw + cw / 2 })
    })
    const gridH = rows * rowH
    const gy = top + Math.max(0, (bh - pad * 0.7 - top - gridH) / 2)

    g.items.forEach((s, si) => {
      const cx = place[si].x
      const cy = gy + place[si].r * rowH + logo / 2
      const img = all[gi][si]
      if (img) {
        // colour, with a soft shadow cast onto the glass
        ctx.save()
        ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
        ctx.shadowBlur = 6 * k
        ctx.shadowOffsetX = 1.5 * k
        ctx.shadowOffsetY = 3 * k
        if (lightTheme && WHITE_LOGOS.includes(s.name)) ctx.filter = 'invert(1) hue-rotate(180deg)'
        ctx.drawImage(img, cx - logo / 2, cy - logo / 2, logo, logo)
        ctx.restore()
        // height
        bx.drawImage(silhouette(img, logo * k), cx - logo / 2, cy - logo / 2, logo, logo)
      }

      ctx.font = `${label}px ${font}`
      ctx.fillStyle = light
      ctx.textAlign = 'center'
      const cw = place[si].cw
      lines(ctx, s.name, cw - 4).forEach((line, li) => {
        ctx.fillText(line, cx, cy + logo / 2 + 8 * u + label + li * lineH, cw - 2)
      })
      ctx.textAlign = 'left'
    })
  })
  bx.filter = 'none'
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  bx.setTransform(1, 0, 0, 1, 0, 0)
  return true
}
