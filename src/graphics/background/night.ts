// The loading screen's background: a black sky of twinkling stars and, in the middle, a wireframe of the theme that is
// passing or arriving (introEmblems.ts). It has a canvas of its own, drawn from a worker where the browser can
// (night.worker.ts), so it keeps turning smoothly while the page behind it is busy building the theme's world.
// Lines and points only: a few dozen lines of WebGL instead of a second copy of three's renderer.
import { Color, Matrix4, PerspectiveCamera } from 'three'
import type * as THREE from 'three'
import { introEmblems } from './introEmblems'

const LINE = [
  `attribute vec3 position; uniform mat4 m; void main() { gl_Position = m * vec4(position, 1.0); }`,
  `precision mediump float; uniform vec4 c; void main() { gl_FragColor = c; }`,
]
const STAR = [
  `
  attribute vec3 position; attribute vec2 look; uniform mat4 m; uniform float t, px; varying float tw;
  void main() {
    tw = 0.55 + 0.45 * sin(t * (1.2 + fract(look.y * 3.7) * 2.2) + look.y);
    gl_PointSize = look.x * px * (0.8 + 0.4 * tw);
    gl_Position = m * vec4(position, 1.0);
  }`,
  `
  precision mediump float; uniform vec4 c; varying float tw;
  void main() {
    float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(mix(c.rgb, vec3(1.0), a * a * a * 0.35), a * a * tw * c.a); // tinted glow, near-white core
  }`,
]

export interface NightOptions {
  mobile: boolean
  /** No movement (reduced motion). */
  still: boolean
}
/** The sky, wherever it is drawn. */
export interface Night {
  size(w: number, h: number, ratio: number): void
  /** The theme passing by, in its colour. */
  show(id: string, hex: number): void
  stop(): void
}
/** What the worker is told: a method of the sky and its arguments, or 'start' with the canvas. */
export type NightCall =
  | [what: 'start', canvas: OffscreenCanvas, options: NightOptions]
  | [what: 'size', ...args: Parameters<Night['size']>]
  | [what: 'show', ...args: Parameters<Night['show']>]

export function createNight(canvas: HTMLCanvasElement | OffscreenCanvas, { mobile, still }: NightOptions): Night {
  const gl = (canvas as HTMLCanvasElement).getContext('webgl', { alpha: false, antialias: true, depth: false })
  if (!gl) return { size() {}, show() {}, stop() {} }
  const program = ([v, f]: string[]) => {
    const p = gl.createProgram()
    for (const [type, src] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ] as [number, string][]) {
      const s = gl.createShader(type)
      gl.shaderSource(s!, src)
      gl.compileShader(s!)
      gl.attachShader(p, s!)
    }
    gl.bindAttribLocation(p, 0, 'position')
    gl.linkProgram(p)
    const u: Record<string, WebGLUniformLocation | null> = {}
    for (const n of ['m', 'c', 't', 'px']) u[n] = gl.getUniformLocation(p, n)
    return { p, u, look: gl.getAttribLocation(p, 'look') }
  }
  const line = program(LINE),
    star = program(STAR)
  const upload = (data: Float32Array, buffer = gl.createBuffer()) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    return buffer
  }

  // uniform over the whole sphere around the camera, so the sky is full edge to edge
  const n = mobile ? 900 : 2200,
    at = new Float32Array(n * 3),
    look = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1,
      a = Math.random() * Math.PI * 2,
      r = 200 + Math.random() * 180,
      s = Math.sqrt(1 - u * u)
    at.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3)
    look.set([Math.random() < 0.08 ? 3 + Math.random() * 1.5 : 1 + Math.random() * 1.6, Math.random() * Math.PI * 2], i * 2)
  }
  const starAt = upload(at),
    starLook = upload(look)

  const camera = new PerspectiveCamera(90, 1, 0.1, 1000),
    emblem = introEmblems(),
    m = new Matrix4(),
    view = new Matrix4()
  camera.position.z = 5
  camera.updateMatrixWorld()
  const wire = new Color(0xffffff),
    target = new Color(0xffffff),
    c = new Color()
  let id: string | null = null,
    px = 1,
    sky = 0,
    t = 0,
    last = 0,
    raf = 0,
    first = true
  const buffers = new Map<unknown, { buffer: WebGLBuffer; version: number }>()

  function draw(now: number) {
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0)
    last = now
    t += dt
    sky += (1 - sky) * Math.min(1, dt * 1.5)
    wire.lerp(target, Math.min(1, dt * 7))
    emblem.update(still ? (first ? 5 : 0) : dt, id!, wire, mobile)
    gl!.clearColor(0, 0, 0, 1)
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    gl!.enable(gl!.BLEND)
    gl!.blendFunc(gl!.SRC_ALPHA, gl!.ONE)
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)

    // the stars take the colour of the theme, at full strength so the dark ones still glow
    c.copy(wire)
    const most = Math.max(c.r, c.g, c.b)
    if (most > 0.001) c.multiplyScalar(1 / most)
    gl!.useProgram(star.p)
    gl!.uniformMatrix4fv(star.u.m, false, m.makeRotationY(t * 0.006).premultiply(view).elements)
    gl!.uniform4f(star.u.c, c.r + (1 - c.r) * 0.08, c.g + (1 - c.g) * 0.08, c.b + (1 - c.b) * 0.08, still ? 1 : sky)
    gl!.uniform1f(star.u.t, t)
    gl!.uniform1f(star.u.px, px)
    gl!.bindBuffer(gl!.ARRAY_BUFFER, starAt)
    gl!.enableVertexAttribArray(0)
    gl!.vertexAttribPointer(0, 3, gl!.FLOAT, false, 0, 0)
    gl!.bindBuffer(gl!.ARRAY_BUFFER, starLook)
    gl!.enableVertexAttribArray(star.look)
    gl!.vertexAttribPointer(star.look, 2, gl!.FLOAT, false, 0, 0)
    gl!.drawArrays(gl!.POINTS, 0, n)
    gl!.disableVertexAttribArray(star.look)

    if (emblem.root.visible) {
      gl!.useProgram(line.p)
      c.copy(emblem.mat.color).convertLinearToSRGB()
      gl!.uniform4f(line.u.c, c.r, c.g, c.b, emblem.mat.opacity)
      emblem.root.updateMatrixWorld()
      emblem.root.traverseVisible((node) => {
        const o = node as THREE.Line & { isLineSegments?: boolean; isLineLoop?: boolean }
        const p = o.isLine && o.geometry.attributes.position
        if (!p) return
        let b = buffers.get(p)
        if (!b) buffers.set(p, (b = { buffer: upload(p.array as Float32Array), version: (p as THREE.BufferAttribute).version }))
        else if (b.version !== (p as THREE.BufferAttribute).version) {
          upload(p.array as Float32Array, b.buffer)
          b.version = (p as THREE.BufferAttribute).version
        }
        gl!.bindBuffer(gl!.ARRAY_BUFFER, b.buffer)
        gl!.vertexAttribPointer(0, 3, gl!.FLOAT, false, 0, 0)
        gl!.uniformMatrix4fv(line.u.m, false, m.multiplyMatrices(view, o.matrixWorld).elements)
        gl!.drawArrays(o.isLineSegments ? gl!.LINES : o.isLineLoop ? gl!.LINE_LOOP : gl!.LINE_STRIP, 0, p.count)
      })
    }
    first = first && !id
  }
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop)
    draw(now)
  }
  const once = () => {
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(draw)
  }
  if (!still) raf = requestAnimationFrame(loop)

  return {
    size(w, h, ratio) {
      px = ratio
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      gl.viewport(0, 0, canvas.width, canvas.height)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      if (still) once()
    },
    show(look, hex) {
      if (id === null || still) wire.setHex(hex)
      target.setHex(hex)
      id = look || 'monochrome'
      if (still) {
        first = true
        once()
      }
    },
    stop() {
      cancelAnimationFrame(raf)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

/** The same, from a worker where that works. */
export function startNight(canvas: HTMLCanvasElement | null, options: NightOptions) {
  let night: Night
  try {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || !canvas!.transferControlToOffscreen) throw 0
    if (!new OffscreenCanvas(1, 1).getContext('webgl')) throw 0 // Safari before 17
    const worker = new Worker(new URL('./night.worker', import.meta.url), { type: 'module' })
    const off = canvas!.transferControlToOffscreen()
    worker.postMessage(['start', off, options], [off])
    night = {
      size: (...a) => worker.postMessage(['size', ...a]),
      show: (...a) => worker.postMessage(['show', ...a]),
      stop: () => worker.terminate(),
    }
  } catch {
    night = createNight(canvas!, options)
  }
  const size = () => night.size(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2))
  size()
  addEventListener('resize', size)
  return {
    show: night.show,
    stop() {
      removeEventListener('resize', size)
      night.stop()
    },
  }
}
