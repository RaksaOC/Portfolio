// The Living Worlds answer the mouse.
//
// A light: a real point light hangs a little in front of whatever is under the cursor, so stone, wood, metal and
// water catch it as they would a lamp held up to them (shading, highlights and falloff come from the scene's own
// materials; nothing is faked). Where it hangs comes from a one-pixel depth read under the cursor, done on the GPU
// every few frames and read back without stalling (a raycast through a temple of thousands of stones costs tens of ms).
// Each world picks the colour: a torch at Angkor, starlight in space, a lantern under the sea, neon in the city.
//
// Things: a scene hands over the few objects worth touching (`ctx.touch.add`): a boat, a small temple, an animal, a
// planet. Under the cursor they rise a little, or come closer; some can be dragged round (planets, spacecraft). The
// object is wrapped in a pivot, so the scene keeps moving it as before and the reaction rides on top.
//
// On computers with a mouse. Used by components/background/Background.vue for `scene.bare` looks.
import * as THREE from 'three'

import type { TouchLight, TouchOptions, TouchThing } from '../../../models'

import type { SceneNode } from '../../../models'
interface TouchSetup {
  canvas: HTMLCanvasElement
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  isDark: () => boolean
}
interface Thing extends TouchThing {
  spin: THREE.Quaternion
  rest: THREE.Vector3
}
// the page's own things: no grabbing through them (the light still follows)
const CONTENT =
  'a,button,input,textarea,select,label,img,video,p,h1,h2,h3,h4,h5,h6,li,dl,table,nav,dialog,[role=dialog],[class*=card],[class*=glass],[class*=panel],[class*=tile],[class*=chip],[class~=tag],[class*=-tag],[class*=chat]'
const UP = new THREE.Vector3(0, 1, 0)

export function useTouch({ canvas, scene, camera, renderer, isDark }: TouchSetup) {
  const fine = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches

  // ---------------------------------------------------------------- the pointer
  let x = 0,
    y = 0,
    inside = false,
    free = false,
    moved = true
  const onMove = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    x = ((e.clientX - box.left) / box.width) * 2 - 1
    y = -((e.clientY - box.top) / box.height) * 2 + 1
    inside = true
    moved = true
    const hit = (e.target as Element | null)?.closest?.(CONTENT)
    free = !hit || hit === document.documentElement || hit === document.body // the page itself (html.stage) is not content
    if (drag) onDragMove(e)
  }
  const onLeave = () => {
    inside = false
  }

  // ---------------------------------------------------------------- the light
  const lamp = new THREE.PointLight(0xffffff, 0, 10, 2)
  lamp.name = 'touch-light'
  let style: TouchLight = { color: null, power: 1 }
  const colour = new THREE.Color()
  let accent = new THREE.Color(1, 0.9, 0.75)
  let level = 0 // fades in and out
  let seen = 0,
    Ds = 0,
    glow = 0 // eased: is there a surface, how far it is, how bright the lamp is
  const aim = new THREE.Vector3()

  // where the cursor points: a one-pixel depth read, async
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType, depthBuffer: true })
  const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  depthMat.side = THREE.DoubleSide
  const probeCam = new THREE.PerspectiveCamera()
  const px = new Uint8Array(4)
  const white = new THREE.Color(1, 1, 1),
    was = new THREE.Color()
  let pending = false,
    frame = 0,
    hitD = 0,
    hitAt = 0,
    probes = 0,
    probeErr = ''
  let skipList: THREE.Object3D[] = [],
    skipAt = -1e9
  const listSkips = (root: THREE.Object3D) => {
    skipList = []
    root.traverse((o: SceneNode) => {
      const m = o.material
      const ms = Array.isArray(m) ? m : m ? [m] : []
      if (
        o.isReflector ||
        o.isWater ||
        o.isPoints ||
        o.isSprite ||
        o.isLine ||
        o.name === 'touch-light' ||
        ms.some((k) => k.depthWrite === false || k.side === THREE.BackSide || (k.transparent && k.opacity < 0.6) || k.colorWrite === false)
      )
        skipList.push(o)
    })
  }
  function probe(root: THREE.Object3D) {
    if (pending || !renderer.readRenderTargetPixelsAsync) return
    const now = performance.now()
    if (now - skipAt > 1500) {
      skipAt = now
      listSkips(root)
    }
    const W = canvas.clientWidth || 1,
      H = canvas.clientHeight || 1
    probeCam.copy(camera)
    probeCam.setViewOffset(W, H, ((x + 1) / 2) * W, ((1 - y) / 2) * H, 1, 1)
    probeCam.updateProjectionMatrix()
    const hidden: THREE.Object3D[] = []
    for (const o of skipList)
      if (o.visible) {
        o.visible = false
        hidden.push(o)
      }
    const keep = [
      renderer.getRenderTarget(),
      scene.overrideMaterial,
      scene.background,
      renderer.shadowMap.autoUpdate,
      renderer.shadowMap.needsUpdate,
      renderer.getClearAlpha(),
    ] as const
    renderer.getClearColor(was)
    scene.overrideMaterial = depthMat
    scene.background = null
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.needsUpdate = false
    renderer.setRenderTarget(target)
    renderer.setClearColor(white, 1)
    renderer.clear()
    try {
      renderer.render(scene, probeCam)
    } finally {
      renderer.setRenderTarget(keep[0])
      scene.overrideMaterial = keep[1]
      scene.background = keep[2]
      renderer.shadowMap.autoUpdate = keep[3]
      renderer.shadowMap.needsUpdate = keep[4]
      renderer.setClearColor(was, keep[5])
      for (const o of hidden) o.visible = true
    }
    const near = probeCam.near,
      far = probeCam.far
    const fwd = camera.getWorldDirection(new THREE.Vector3()),
      dir = ray.ray.direction.clone()
    pending = true
    renderer
      .readRenderTargetPixelsAsync(target, 0, 0, 1, 1, px)
      .then(() => {
        // unpackRGBAToDepth (three's packing.glsl)
        const s = 255 / 256,
          d = (px[0] / 255) * s + ((px[1] / 255) * s) / 256 + ((px[2] / 255) * s) / 65536 + px[3] / 255 / 16777216
        if (d > 0.9999) {
          hitD = 0
          return
        }
        const viewZ = (near * far) / ((far - near) * d - far)
        hitD = -viewZ / Math.max(0.2, dir.dot(fwd))
        hitAt = performance.now()
      })
      .catch((e) => {
        hitD = 0
        probeErr = String(e).slice(0, 120)
      })
      .finally(() => {
        pending = false
        probes++
      })
  }

  // ---------------------------------------------------------------- the things
  const things: Thing[] = []
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const c = new THREE.Vector3(),
    v = new THREE.Vector3(),
    w = new THREE.Vector3(),
    m4 = new THREE.Matrix4(),
    m5 = new THREE.Matrix4(),
    q = new THREE.Quaternion()
  const sphere = new THREE.Sphere()
  let over: Thing | null = null,
    drag: Thing | null = null

  /**
   * object: what can be touched. o.radius (world units; default: its bounding box), o.centre (local offset to its middle),
   * o.kind: 'lift' (rises and sways a little), 'near' (comes closer and can be dragged round; o.keep: how close at most),
   * o.react(h, thing): the scene does the reaction itself (h = 0..1); o.moved(worldCentre): told where it went.
   */
  function add(object: THREE.Object3D | null | undefined, o: TouchOptions = {}) {
    if (!fine || !object?.parent) return
    const pivot = new THREE.Group()
    pivot.name = 'touch-pivot'
    object.parent.add(pivot)
    pivot.add(object) // removed from its old parent by three
    let radius = o.radius,
      centre = o.centre ? new THREE.Vector3(...o.centre) : null
    if (!radius || !centre) {
      const box = new THREE.Box3().setFromObject(object, true)
      if (!box.isEmpty()) {
        object.updateWorldMatrix(true, false)
        const inv = object.matrixWorld.clone().invert()
        centre ??= box.getCenter(new THREE.Vector3()).applyMatrix4(inv)
        radius ??= box.getSize(new THREE.Vector3()).length() * 0.42
      }
    }
    things.push({
      object,
      pivot,
      kind: o.kind || 'lift',
      radius: radius || 1,
      centre: centre || new THREE.Vector3(),
      react: o.react,
      moved: o.moved,
      lift: o.lift,
      pull: o.pull ?? 0.32,
      keep: o.keep,
      base: Math.abs(object.scale.x) || 1,
      h: 0,
      spin: new THREE.Quaternion(),
      vx: 0,
      vy: 0,
      ph: Math.random() * 6,
      rest: new THREE.Vector3(),
    })
  }
  const size = (t: Thing) => (t.radius * Math.abs(t.object.scale.x)) / t.base // grows and shrinks with the object
  const shown = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false
    return true
  }

  // dragging round (the 'near' ones)
  let lastX = 0,
    lastY = 0,
    dragged = 0
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || !over || over.kind !== 'near' || !free) return
    drag = over
    lastX = e.clientX
    lastY = e.clientY
    dragged = 0
    document.documentElement.classList.add('touch-drag')
    e.preventDefault()
  }
  const onDragMove = (e: PointerEvent) => {
    const dx = e.clientX - lastX,
      dy = e.clientY - lastY
    lastX = e.clientX
    lastY = e.clientY
    dragged += Math.abs(dx) + Math.abs(dy)
    drag!.vx = dx * 0.012
    drag!.vy = dy * 0.012
    turn(drag!, drag!.vx, drag!.vy)
  }
  const onUp = () => {
    if (!drag) return
    drag = null
    document.documentElement.classList.remove('touch-drag')
  }
  const onClick = (e: MouseEvent) => {
    if (dragged > 6) {
      e.stopPropagation()
      e.preventDefault()
      dragged = 0
    }
  }
  const onSelect = (e: Event) => {
    if (drag) e.preventDefault()
  }
  const right = new THREE.Vector3(),
    camUp = new THREE.Vector3()
  function turn(t: Thing, ax: number, ay: number) {
    right.setFromMatrixColumn(camera.matrixWorld, 0)
    camUp.setFromMatrixColumn(camera.matrixWorld, 1)
    q.setFromAxisAngle(camUp, ax)
    t.spin.premultiply(q)
    q.setFromAxisAngle(right, ay)
    t.spin.premultiply(q).normalize()
  }

  if (fine) {
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('pointerup', onUp, true)
    window.addEventListener('pointercancel', onUp, true)
    window.addEventListener('click', onClick, true)
    document.addEventListener('selectstart', onSelect, true)
    document.documentElement.addEventListener('pointerleave', onLeave)
  }

  // the reaction, as the pivot's transform: a move T and a turn R about the object's resting centre
  function place(t: Thing, dt: number, time: number) {
    const target = t === over && free ? 1 : 0,
      before = t.h
    t.h += (target - t.h) * Math.min(1, dt * (target ? 5 : 3))
    if (Math.abs(target - t.h) < 1e-3) t.h = target
    const still = t.h === before && t !== drag && !t.vx && !t.vy // nothing to tell the scene
    if (t !== drag && (t.vx || t.vy)) {
      // let go: it keeps turning a moment
      t.vx *= Math.exp(-dt * 2.2)
      t.vy *= Math.exp(-dt * 2.2)
      if (Math.abs(t.vx) + Math.abs(t.vy) < 1e-4) t.vx = t.vy = 0
      else turn(t, t.vx * dt * 60, t.vy * dt * 60)
    }
    if (t.react) {
      t.react(t.h, t)
      return
    }
    const parent = t.pivot.parent!
    t.object.updateMatrix()
    m4.multiplyMatrices(parent.matrixWorld, t.object.matrix)
    t.rest.copy(t.centre).applyMatrix4(m4) // where its middle is, untouched
    const h = t.h * t.h * (3 - 2 * t.h)
    v.set(0, 0, 0)
    q.identity()
    if (t.kind === 'near') {
      const dist = t.rest.distanceTo(camera.position)
      const pull = Math.max(0, Math.min(dist * t.pull, dist - (t.keep ?? size(t) * 2.6))) // never into the camera
      v.subVectors(camera.position, t.rest)
        .normalize()
        .multiplyScalar(pull * h)
      q.copy(t.spin)
    } else {
      v.copy(UP).multiplyScalar((t.lift ?? size(t) * 0.12) * h)
      w.setFromMatrixColumn(camera.matrixWorld, 2)
      q.setFromAxisAngle(w, Math.sin(time * 1.6 + t.ph) * 0.035 * h)
    }
    if (!h && t.kind !== 'near') {
      if (t.pivot.position.lengthSq() || t.pivot.quaternion.w !== 1) {
        t.pivot.position.set(0, 0, 0)
        t.pivot.quaternion.identity()
        t.moved?.(t.rest)
      }
      return
    }
    // world: T(rest + v) · R · T(-rest), then into the parent's space
    m5.makeTranslation(-t.rest.x, -t.rest.y, -t.rest.z)
    m4.makeRotationFromQuaternion(q).multiply(m5)
    m5.makeTranslation(t.rest.x + v.x, t.rest.y + v.y, t.rest.z + v.z)
    m4.premultiply(m5)
    m5.copy(parent.matrixWorld).invert()
    m4.premultiply(m5).multiply(parent.matrixWorld)
    m4.decompose(t.pivot.position, t.pivot.quaternion, t.pivot.scale)
    if (!still || t.kind === 'near') t.moved?.(c.copy(t.rest).add(v))
  }

  // ---------------------------------------------------------------- each frame
  let attached = false
  return {
    /** Before a Living World is built: the light is in the scene before any material compiles (no recompiling later). */
    attach() {
      if (!fine || attached) return
      scene.add(lamp)
      attached = true
      style = { color: null, power: 1 }
    },
    /** When it goes. */
    detach() {
      if (attached) scene.remove(lamp)
      attached = false
      things.length = 0
      skipList = [] // it held the last world's objects (and their geometry) until the next one was built
      skipAt = -1e9
      over = drag = null
      level = seen = Ds = glow = 0
      lamp.intensity = 0
      document.documentElement.classList.remove('touch-drag', 'touch-grab')
    },
    add,
    /** The world's lamp: color (css or number), power (how bright where it lands; 1 = the default). */
    light(o: TouchLight) {
      Object.assign(style, o)
    },
    /** The theme's accent, the lamp's colour when a world picks none. */
    tint(css: string) {
      try {
        accent = new THREE.Color(css).lerp(new THREE.Color(1, 0.95, 0.86), 0.45)
      } catch {
        /* not a colour */
      }
    },
    /** Each frame, after the scene has moved; `off` = something else has the scene (the intro, the showcase). */
    update(dt: number, root: THREE.Object3D | null | undefined, off = false) {
      if (!fine || !attached) return
      const time = performance.now() / 1000
      camera.updateMatrixWorld()
      ndc.set(x, y)
      ray.setFromCamera(ndc, camera)
      const on = inside && !off && !document.hidden && !!root

      // which thing is under the cursor: spheres only, a handful of them
      over = null
      if (on && !drag) {
        let best = Infinity
        for (const t of things) {
          if (!shown(t.object)) continue
          t.object.updateMatrix()
          m4.multiplyMatrices(t.pivot.parent!.matrixWorld, t.object.matrix)
          sphere.center.copy(t.centre).applyMatrix4(m4)
          sphere.radius = size(t) // tested where it rests, so a thing that came closer stays under the cursor
          const hit = ray.ray.intersectSphere(sphere, v)
          if (hit) {
            const d = v.distanceTo(camera.position)
            if (d < best) {
              best = d
              over = t
              hitD = d
              hitAt = performance.now()
            }
          }
        }
      } else if (drag) over = drag
      document.documentElement.classList.toggle('touch-grab', !!(over && over.kind === 'near' && free && on))
      for (const t of things) place(t, dt, time)

      // the light
      if (on && root && (moved || ++frame % 4 === 0) && !over) {
        moved = false
        probe(root)
      }
      level += ((on ? 1 : 0) - level) * Math.min(1, dt * (on ? 3 : 6))
      const fresh = performance.now() - hitAt < 1500 && hitD > 0
      const ease = (rate: number) => 1 - Math.exp(-dt * rate)
      seen += ((fresh ? 1 : 0) - seen) * ease(fresh ? 5 : 3)
      // the distance glides (in ratios, so a step from a roof at 40 m to a hill at 300 m is as soft as from 4 to 30)
      if (fresh) Ds = Ds > 0 ? Math.exp(Math.log(Ds) + (Math.log(hitD) - Math.log(Ds)) * ease(7)) : hitD
      if (level * seen < 0.003 || !(Ds > 0)) {
        lamp.intensity = 0
        glow = 0
        return
      }
      const off2 = Math.min(Math.max(Ds * 0.12, 0.35), 60) // how far in front of the surface it hangs
      aim.copy(ray.ray.origin).addScaledVector(ray.ray.direction, Math.max(camera.near * 2, Ds - off2))
      if (lamp.intensity === 0) lamp.position.copy(aim)
      else lamp.position.lerp(aim, ease(14)) // follows the cursor a breath behind
      colour.set(style.color ?? accent)
      lamp.color.copy(colour)
      const lux = (isDark() ? 1.5 : 0.9) * (style.power ?? 1) * (over ? 1.25 : 1)
      glow += (lux * level * seen - glow) * ease(6)
      lamp.intensity = glow * off2 * off2 * 2.2
      lamp.distance = off2 * 7
    },
    get active() {
      return level > 0.01
    },
    /** (dev) where the visible things are on screen: [index, x, y] in 0..1 from the top left */
    where: () =>
      things
        .map((t, i) => [i, t] as const)
        .filter(([, t]) => shown(t.object))
        .map(([i, t]) => {
          const p = t.rest.clone().project(camera)
          return [i, +(p.x * 0.5 + 0.5).toFixed(3), +(0.5 - p.y * 0.5).toFixed(3), p.z]
        })
        .filter((a) => a[3] < 1 && a[1] > 0.05 && a[1] < 0.95 && a[2] > 0.05 && a[2] < 0.95)
        .map((a) => a.slice(0, 3)),
    /** (dev) what it's doing */
    get state() {
      return {
        light: +lamp.intensity.toFixed(2),
        at: +hitD.toFixed(2),
        over: over ? things.indexOf(over) : -1,
        things: things.length,
        drag: !!drag,
        probes,
        probeErr,
      }
    },
    dispose() {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('pointerup', onUp, true)
      window.removeEventListener('pointercancel', onUp, true)
      window.removeEventListener('click', onClick, true)
      document.removeEventListener('selectstart', onSelect, true)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      scene.remove(lamp)
      target.dispose()
      depthMat.dispose()
    },
  }
}
