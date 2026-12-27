// A Living World's film (Settings → Living Worlds → Video), shown frame by frame on a canvas.
//
// A <video> can't follow a scroll: each seek waits on the decoder (choppy), and iOS loads nothing until the video
// has played (blank). So the .mp4 is read here instead: it streams in, its H.264 frames are decoded with WebCodecs a
// keyframe group (GOP) at a time and kept in a small pool of WebGL textures (2D canvases where WebGL is missing). Any
// frame can then be drawn at once, back or forth, and between two frames the next one fades in, so the motion has no
// steps. Until the first frame is decoded (and where WebCodecs is missing) the canvas shows the poster behind it.
//
// createFilm(url, canvas) → { want(s), steps, ready, stats(), destroy() }
//   want(s): show the journey at step s (a float; between two frames the next fades in). Call it on every frame.
// The frames are not evenly spaced: there are more where the camera moves fast. <film>.json lists the step of each one.
/** A box of the mp4: its name and where its content starts and ends. */
interface Box {
  type: string
  start: number
  end: number
  full: number
}
/** Everything needed to find and decode each frame of the film. */
interface FilmMeta {
  codec: string
  description: Uint8Array
  width: number
  height: number
  n: number
  sizes: Uint32Array
  offsets: Float64Array
  keys: number[]
}
/** One decoded frame kept: a WebGL texture (t), or a canvas (c) where there is no WebGL. */
interface Slot {
  t?: WebGLTexture | null
  w?: number
  h?: number
  c?: HTMLCanvasElement
}
/** Where decoded frames are kept and drawn. */
interface Surface {
  kind: string
  make(): Slot
  put(slot: Slot, frame: VideoFrame): void
  /** a, with b faded in over it by t. */
  show(a: Slot, b: Slot | null | undefined, t: number): void
  free(slot: Slot): void
  lost(): boolean
  destroy(): void
}
/** A film on its canvas. */
export interface Film {
  steps: number
  ready: boolean
  readonly failed?: boolean
  want(step: number): void
  stats(): Record<string, unknown>
  destroy(): void
}

const POOL = 36 // decoded frames kept (each ≈ 5 MB of video memory at 780×1688): the GOP in view and one each side

export function filmSupported() {
  return typeof window !== 'undefined' && 'VideoDecoder' in window && 'EncodedVideoChunk' in window
}

// --- the bits of the mp4 needed to find each frame (moov → trak → mdia → minf → stbl) ---------------------------
const u32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0
const tag = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3])
function* boxes(b: Uint8Array, from: number, to: number): Generator<Box, undefined> {
  for (let o = from; o + 8 <= to;) {
    let size = u32(b, o),
      head = 8
    if (size === 1) {
      size = u32(b, o + 8) * 2 ** 32 + u32(b, o + 12)
      head = 16
    } else if (size === 0) size = to - o
    if (size < head) return
    yield { type: tag(b, o + 4), start: o + head, end: Math.min(to, o + size), full: o + size }
    o += size
  }
}
const child = (b: Uint8Array, box: Pick<Box, 'start' | 'end'>, type: string): Box | null => {
  for (const c of boxes(b, box.start, box.end)) if (c.type === type) return c
  return null
}
const path = (b: Uint8Array, box: Box, ...types: string[]) => types.reduce<Box | null>((at, t) => at && child(b, at, t), box)

function parseMoov(b: Uint8Array, moov: Box): FilmMeta | null {
  for (const trak of boxes(b, moov.start, moov.end)) {
    if (trak.type !== 'trak') continue
    const stbl = path(b, trak, 'mdia', 'minf', 'stbl')
    const stsd = stbl && child(b, stbl, 'stsd')
    if (!stsd) continue
    const entry = boxes(b, stsd.start + 8, stsd.end).next().value
    if (!entry || !/^avc[13]$/.test(entry.type)) continue
    const width = (b[entry.start + 24] << 8) | b[entry.start + 25],
      height = (b[entry.start + 26] << 8) | b[entry.start + 27]
    const avcC = child(b, { start: entry.start + 78, end: entry.end }, 'avcC')
    if (!avcC) continue
    const description = b.slice(avcC.start, avcC.end)
    const hex = (n: number) => n.toString(16).padStart(2, '0')
    const codec = `avc1.${hex(description[1])}${hex(description[2])}${hex(description[3])}`
    // sizes
    const stsz = child(b, stbl, 'stsz'),
      fixed = u32(b, stsz!.start + 4),
      n = u32(b, stsz!.start + 8)
    const sizes = new Uint32Array(n)
    for (let i = 0; i < n; i++) sizes[i] = fixed || u32(b, stsz!.start + 12 + i * 4)
    // chunk offsets, then each sample's offset through the sample-to-chunk table
    const stco = child(b, stbl, 'stco'),
      co64 = child(b, stbl, 'co64')
    const chunks = []
    if (stco) for (let i = 0, c = u32(b, stco.start + 4); i < c; i++) chunks.push(u32(b, stco.start + 8 + i * 4))
    else
      for (let i = 0, c = u32(b, co64!.start + 4); i < c; i++)
        chunks.push(u32(b, co64!.start + 8 + i * 8) * 2 ** 32 + u32(b, co64!.start + 12 + i * 8))
    const stsc = child(b, stbl, 'stsc'),
      runs = []
    for (let i = 0, c = u32(b, stsc!.start + 4); i < c; i++)
      runs.push([u32(b, stsc!.start + 8 + i * 12), u32(b, stsc!.start + 12 + i * 12)])
    const offsets = new Float64Array(n)
    for (let ci = 0, s = 0, r = 0; ci < chunks.length && s < n; ci++) {
      while (r + 1 < runs.length && runs[r + 1][0] <= ci + 1) r++
      let at = chunks[ci]
      for (let k = 0; k < runs[r][1] && s < n; k++, s++) {
        offsets[s] = at
        at += sizes[s]
      }
    }
    // keyframes (no stss: every frame is one)
    const stss = child(b, stbl, 'stss'),
      keys = []
    if (stss) for (let i = 0, c = u32(b, stss.start + 4); i < c; i++) keys.push(u32(b, stss.start + 8 + i * 4) - 1)
    else for (let i = 0; i < n; i++) keys.push(i)
    return { codec, description, width, height, n, sizes, offsets, keys }
  }
  return null
}

// Where decoded frames live and how two of them are put on screen, the second faded in over the first
function glSurface(canvas: HTMLCanvasElement): Surface | null {
  // preserveDrawingBuffer: the screensaver copies the picture between frames (services/showcase.ts)
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true })
  if (!gl) return null
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)
    gl.shaderSource(s!, src)
    gl.compileShader(s!)
    return s
  }
  const prog = gl.createProgram()
  gl.attachShader(
    prog,
    sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}')!,
  )
  gl.attachShader(
    prog,
    sh(
      gl.FRAGMENT_SHADER,
      'precision mediump float;varying vec2 uv;uniform sampler2D a,b;uniform float t;void main(){gl_FragColor=vec4(mix(texture2D(a,uv).rgb,texture2D(b,uv).rgb,t),1.);}',
    )!,
  )
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'p')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  gl.uniform1i(gl.getUniformLocation(prog, 'a'), 0)
  gl.uniform1i(gl.getUniformLocation(prog, 'b'), 1)
  const uT = gl.getUniformLocation(prog, 't')
  let scratch: HTMLCanvasElement | null = null // for browsers that can't upload a VideoFrame straight to a texture
  return {
    kind: 'webgl',
    make() {
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, k, v)
      return { t, w: 0, h: 0 }
    },
    put(slot, frame) {
      gl.bindTexture(gl.TEXTURE_2D, slot.t!)
      let src: VideoFrame | HTMLCanvasElement = frame
      if (scratch) {
        scratch.getContext('2d')!.drawImage(frame, 0, 0)
        src = scratch
      }
      const w = frame.displayWidth,
        h = frame.displayHeight
      try {
        if (slot.w === w && slot.h === h) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src)
        else {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
          slot.w = w
          slot.h = h
        }
      } catch (e) {
        if (scratch) throw e
        scratch = document.createElement('canvas')
        scratch.width = w
        scratch.height = h
        return this.put(slot, frame)
      }
    },
    show(a, b, t) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, a.t!)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, (b || a).t!)
      gl.uniform1f(uT, b ? t : 0)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    },
    free(slot) {
      gl.deleteTexture(slot.t!)
    },
    lost: () => gl.isContextLost(),
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

function canvasSurface(canvas: HTMLCanvasElement): Surface {
  const ctx = canvas.getContext('2d')!
  return {
    kind: '2d',
    make: () => ({ c: document.createElement('canvas') }),
    put(slot, frame) {
      const c = slot.c!
      if (c.width !== frame.displayWidth || c.height !== frame.displayHeight) {
        c.width = frame.displayWidth
        c.height = frame.displayHeight
      }
      c.getContext('2d', { alpha: false })!.drawImage(frame, 0, 0)
    },
    show(a, b, t) {
      ctx.globalAlpha = 1
      ctx.drawImage(a.c!, 0, 0)
      if (b && t > 0) {
        ctx.globalAlpha = t
        ctx.drawImage(b.c!, 0, 0)
        ctx.globalAlpha = 1
      }
    },
    free(slot) {
      slot.c!.width = slot.c!.height = 0
    },
    lost: () => false,
    destroy() {},
  }
}

export function createFilm(url: string, canvas: HTMLCanvasElement): Film {
  const abort = new AbortController()
  let buf = new Uint8Array(0),
    got = 0,
    meta: FilmMeta | null = null,
    decoder: VideoDecoder | null = null,
    surface: Surface | null = null,
    dead = false,
    failed = false
  const cache = new Map<number, Slot>() // frame → slot
  const spare: Slot[] = []
  let busy = false,
    target = 0,
    dir = 1,
    drawn = -1,
    drawnA = -1,
    draws = 0,
    decoded = 0
  let wanted = 0,
    speed = 0,
    rate = 0.4 // frames per ms: how fast the page runs through them, how fast they decode
  let times: number[] | null = null // the step of each frame
  const film = { steps: 0, ready: false, want, stats, destroy }

  // --- stream the file in ---------------------------------------------------------------------------------------
  const timing = fetch(url.replace('.mp4', '.json'), { signal: abort.signal })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
  ;(async () => {
    try {
      const res = await fetch(url, { signal: abort.signal })
      if (!res.ok) throw new Error(`film ${res.status}`)
      const total = Number(res.headers.get('content-length')) || 0
      buf = new Uint8Array(total || 4 << 20)
      const reader = res.body!.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done || dead) break
        if (got + value.length > buf.length) {
          const b = new Uint8Array(Math.max(buf.length * 2, got + value.length))
          b.set(buf.subarray(0, got))
          buf = b
        }
        buf.set(value, got)
        got += value.length
        if (!meta) findMeta()
      }
    } catch (e) {
      if (!dead) {
        failed = true
        console.warn('film', e)
      }
    }
  })()

  function findMeta() {
    for (const box of boxes(buf, 0, got)) {
      if (box.type !== 'moov') continue
      if (box.full > got) return // not all here yet
      meta = parseMoov(buf, box)
      if (!meta) {
        failed = true
        return
      }
      start()
      return
    }
  }

  async function start() {
    try {
      const t = await timing
      if (dead) return
      times = Array.isArray(t) && t.length === meta!.n ? t : Array.from({ length: meta!.n }, (_, i) => i) // none: a frame a step
      film.steps = times[meta!.n - 1] + 1
      const config = {
        codec: meta!.codec,
        description: meta!.description,
        codedWidth: meta!.width,
        codedHeight: meta!.height,
        optimizeForLatency: true,
      }
      const ok = await VideoDecoder.isConfigSupported(config)
      if (!ok.supported || dead) {
        failed = !dead
        return
      }
      canvas.width = meta!.width
      canvas.height = meta!.height
      surface = glSurface(canvas) || canvasSurface(canvas)
      decoder = new VideoDecoder({
        output: keep,
        error: (e) => {
          failed = true
          console.warn('film decode', e)
        },
      })
      decoder.configure(config)
    } catch (e) {
      failed = true
      console.warn('film', e)
    }
  }

  // a decoded frame into the pool, pushing out the one furthest from where the page is
  function keep(frame: VideoFrame) {
    try {
      const i = Math.round(frame.timestamp / 1000)
      if (dead || cache.has(i)) return
      if (cache.size >= POOL) {
        let far = -1,
          farD = -1
        for (const k of cache.keys()) {
          const d = Math.abs(k - target)
          if (d > farD) {
            farD = d
            far = k
          }
        }
        if (farD < Math.abs(i - target)) return // this one is the furthest
        spare.push(cache.get(far)!)
        cache.delete(far)
        if (far === drawn) drawn = -1
      }
      const slot = spare.pop() || surface!.make()
      surface!.put(slot, frame)
      cache.set(i, slot)
      decoded++
    } catch (e) {
      failed = true
      console.warn('film frame', e)
    } finally {
      frame.close()
    }
  }

  const isKey = (i: number) => meta!.keys[gopOf(i)] === i
  const gopOf = (i: number) => {
    const k = meta!.keys
    let lo = 0,
      hi = k.length - 1
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1
      if (k[m] <= i) lo = m
      else hi = m - 1
    }
    return lo
  }
  const gopRange = (g: number) => [meta!.keys[g], g + 1 < meta!.keys.length ? meta!.keys[g + 1] : meta!.n]
  const arrived = (g: number) => {
    const e = gopRange(g)[1] - 1
    return meta!.offsets[e] + meta!.sizes[e] <= got
  }
  const decodeGop = (g: number) => {
    const [s, e] = gopRange(g)
    decode(Array.from({ length: e - s }, (_, i) => s + i))
  }
  const whole = (g: number) => {
    const [s, e] = gopRange(g)
    for (let i = s; i < e; i++) if (!cache.has(i)) return false
    return true
  }

  // decode some frames (each run starts at a keyframe), and note how fast this device does it
  async function decode(list: number[]) {
    busy = true
    const t0 = performance.now()
    try {
      for (const i of list) {
        decoder!.decode(
          new EncodedVideoChunk({
            type: isKey(i) ? 'key' : 'delta',
            timestamp: i * 1000,
            data: buf.subarray(meta!.offsets[i], meta!.offsets[i] + meta!.sizes[i]),
          }),
        )
      }
      await decoder!.flush()
      if (list.length > 6) rate += (list.length / Math.max(1, performance.now() - t0) - rate) * 0.3
    } catch (e) {
      if (!dead) {
        failed = true
        console.warn('film decode', e)
      }
    }
    busy = false
    if (!dead) pump()
  }

  // decode what the page needs next: the GOP in view, then the one it is heading into
  function pump() {
    if (!decoder || busy || failed || dead || decoder.state !== 'configured') return
    const k = Math.min(meta!.n - 1, Math.max(0, Math.floor(target)))
    const next = Math.min(meta!.n - 1, k + 1)
    if (speed > rate) {
      // flicked past faster than frames decode: keyframes only, here and just ahead
      const list = []
      for (let g = gopOf(k), i = 0; i < 4 && g >= 0 && g < meta!.keys.length; i++, g += dir)
        if (!cache.has(meta!.keys[g]) && arrived(g)) list.push(meta!.keys[g])
      if (list.length) decode(list)
      return
    }
    if (!cache.has(k) || !cache.has(next)) {
      const g = gopOf(cache.has(k) ? next : k)
      if (arrived(g)) decodeGop(g)
      return
    }
    const ahead = gopOf(k) + dir
    if (ahead >= 0 && ahead < meta!.keys.length && !whole(ahead) && arrived(ahead)) decodeGop(ahead)
  }

  function nearest(k: number) {
    if (cache.has(k)) return k
    let best = -1,
      bd = Infinity
    for (const i of cache.keys()) {
      const d = Math.abs(i - k)
      if (d < bd) {
        bd = d
        best = i
      }
    }
    return best
  }

  // a step → its place among the frames (12.4 = frame 12 with 40% of frame 13 over it)
  function placeOf(s: number) {
    let lo = 0,
      hi = meta!.n - 1
    if (s <= times![0]) return 0
    if (s >= times![hi]) return hi
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1
      if (times![m] <= s) lo = m
      else hi = m
    }
    return lo + (s - times![lo]) / (times![hi] - times![lo] || 1)
  }

  function want(s: number) {
    if (!times || dead) return
    const p = placeOf(s)
    if (p !== target) dir = p > target ? 1 : -1
    const now = performance.now(),
      dt = Math.min(100, Math.max(1, now - wanted))
    wanted = now
    speed += (Math.abs(p - target) / dt - speed) * Math.min(1, dt / 50)
    target = p
    pump()
    if (!surface || surface.lost()) return
    const k = Math.floor(p),
      at = nearest(k)
    if (at < 0) return
    const b = at === k ? cache.get(k + 1) : null
    const a = b ? Math.round((p - k) * 32) / 32 : 0 // the fade in 32 steps: no redraw for changes no one sees
    if (at === drawn && a === drawnA) return
    surface.show(cache.get(at)!, a > 0 ? b : null, a)
    drawn = at
    drawnA = a
    draws++
    film.ready = true
  }

  function stats() {
    return {
      frames: meta?.n || 0,
      draws,
      decoded,
      got,
      total: buf.length,
      cached: cache.size,
      drawn,
      target: +target.toFixed(2),
      busy,
      failed,
      surface: surface?.kind,
      rate: +rate.toFixed(2),
      state: decoder?.state,
    }
  }

  function destroy() {
    dead = true
    abort.abort()
    try {
      if (decoder && decoder.state !== 'closed') decoder.close()
    } catch {
      /* gone */
    }
    if (surface) {
      for (const s of [...cache.values(), ...spare]) surface.free(s)
      surface.destroy()
    }
    cache.clear()
    spare.length = 0
  }

  Object.defineProperty(film, 'failed', { get: () => failed })
  return film
}
