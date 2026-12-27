<template>
  <div id="bg-root" ref="rootRef">
    <!-- While a theme's scene loads: a blurred picture of it (or a glow in its colours), and how far along it is -->
    <div class="bg-wait" :class="{ on: waiting && !intro.running }" :style="waitStyle" aria-hidden="true"></div>
    <canvas id="canvas" ref="canvasRef"></canvas>
    <!-- Living Worlds → Video: a film of the world's journey instead of the live 3D (no touch, far lighter), drawn frame
         by frame with the scroll (filmPlayer.js). Its poster shows behind it until the first frame is in -->
    <canvas v-if="clip" ref="filmRef" :key="clip" id="bg-film" class="bg-film" :style="{ backgroundImage: `url(${clip}.webp)` }"
      aria-hidden="true"></canvas>
    <Teleport to="body">
      <i class="bg-bar" :class="{ on: waiting && !intro.running }" :style="{ '--p': progress }" aria-hidden="true"></i>
    </Teleport>
  </div>
</template>

<script setup>
import * as THREE from 'three'
import { computed, ref, onMounted, onUnmounted, watch } from 'vue'
import { prefs, intro, ui, worlds3d } from '../../core/prefs'
import { findLook } from '../../themes'
import { gfxActive } from '../../core/gfx'
import { chat } from '../../core/chat/chat'
import { onFrame, wakeFrames } from '../../core/ticker'
import { useTouch } from '../../themes/shared/scene/touch'
import { introEmblems } from './introEmblems'
import { tour } from '../../core/tour'
import { booting, worldDone, worldProgress } from '../../core/boot'
import { createFilm, filmSupported } from './filmPlayer'

const rootRef = ref(null)

// Loading state. The Living Worlds stay hidden until every model is in (so nothing pops in half built); meanwhile a
// blurred picture of the world (public/images/placeholders, ~500 bytes each) stands in for it, and a thin line
// shows how much has arrived. Other themes get a soft glow in their own colours.
const PREVIEWS = ['angkor', 'interstellar', 'deep-ocean', 'cyberpunk']
const waiting = ref(false), progress = ref(0), shownLook = ref(findLook(prefs.look)), shownDark = ref(true)
const waitStyle = computed(() => {
  const l = shownLook.value, sw = l.sw?.[shownDark.value ? 'dark' : 'light'] || ['#0e0e0e', '#888', '#bbb']
  return {
    '--w-bg': sw[0], '--w-a': sw[1], '--w-b': sw[2],
    backgroundImage: PREVIEWS.includes(l.id) ? `url(/images/placeholders/${l.id}-${shownDark.value ? 'dark' : 'light'}.webp)` : 'none',
  }
})
const canvasRef = ref(null)

// Settings → Living Worlds: Video plays a film of the world instead of the live 3D (the default on phones):
// public/videos/worlds/<id>-<dark|light>[-wide]: .mp4 and a .webp poster; portrait or wide to fit the window.
// Data Saver (or no WebCodecs) keeps to the poster.
const FILMS = new Set(['angkor', 'japan', 'interstellar', 'deep-ocean', 'cyberpunk'])
const saveData = (() => { try { return !!navigator.connection?.saveData } catch { return false } })()
const filmOf = (id, dark) => (!worlds3d.value && FILMS.has(id)
  ? `/videos/worlds/${id}-${dark ? 'dark' : 'light'}${window.innerWidth > window.innerHeight ? '-wide' : ''}` : '')
const clip = ref('')
const filmRef = ref(null)
// The film is the page scrolled top to bottom over FILM_STEPS steps, the camera FILM_LAG steps behind the scroll
// as in the live scene (scripts/films/record.mjs), then a short tail while it settles
const FILM_STEPS = 1200, FILM_LAG = 8, FILM_FPS = 30
const FILM_V = 4 // ?v: a new cut, and past copies the CDN cached gzipped (server.js)
let player = null
watch(clip, (c) => {
  player?.destroy()
  player = c && filmRef.value && filmSupported() && !saveData ? createFilm(`${c}.mp4?v=${FILM_V}`, filmRef.value) : null
}, { flush: 'post' })
onUnmounted(() => { player?.destroy(); player = null })

let cleanup = () => {}

const isDark = () => (document.documentElement.getAttribute('data-theme') || localStorage.getItem('theme') || 'dark') === 'dark'
const cssColor = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#0e0e0e'

onMounted(() => {
  const canvas = canvasRef.value
  document.documentElement.style.removeProperty('background') // set early by index.html; left on <html> it would hide the scene under <body>'s colour
  const mobile = window.innerWidth < 978

  // Setup ------------------------------------------------------------------------------------------------
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(90, window.innerWidth / window.innerHeight, 0.1, 1000)
  camera.position.z = 5
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  })
  renderer.debug.checkShaderErrors = import.meta.env.DEV // reading the logs back holds everything up
  // Always fills the window. When the AI chat is docked the scene keeps running under the glass panel, but
  // its centre (vanishing point) moves to the middle of the page that's left: the camera frames the page
  // strip exactly as if the window were that narrow, and the view is extended to the right under the panel
  const root = rootRef.value
  const boxW = () => root.clientWidth || window.innerWidth
  const boxH = () => root.clientHeight || window.innerHeight
  let dockNow = 0 // eased panel width the projection is currently built for
  const project = () => {
    const w = boxW(), h = boxH()
    const page = Math.max(1, w - dockNow)
    camera.aspect = page / h
    if (dockNow > 0.5) camera.setViewOffset(page, h, 0, 0, w, h)
    else camera.clearViewOffset()
    camera.updateProjectionMatrix()
  }
  project()
  renderer.setSize(boxW(), boxH())
  // Graphics setting caps the pixel ratio (render resolution)
  let look = findLook(prefs.look)
  const px = { value: 1 } // shared uniform: the pixel ratio in use, for point sizes
  let ease = 1 // below 1 when this computer can't keep up with a heavy scene (see keepUp)
  const applyResolution = () => {
    const full = Math.min(window.devicePixelRatio || 1, gfxActive.value.resolution, (!window.__filming && look.scene.maxRatio) || 9) // a film is recorded sharp (scripts/films)
    px.value = Math.max(Math.min(full, 0.9), full * ease)
    renderer.setPixelRatio(px.value)
  }
  applyResolution()

  // The big scenes: if frames come too slowly for a while, draw a little fewer pixels. If that doesn't help (the
  // browser itself is holding back, e.g. on a low battery), go back to full sharpness and stop trying.
  let seen = 0, total = 0, before = 0, misses = 0, settled = false
  let owed = false, scrolledAt = 0 // a change of sharpness holds a frame up, so it waits for the page to rest
  const restartKeepUp = (wait = 120) => { owed = false; seen = -wait; total = 0; before = 0; misses = 0; settled = false }
  const keepUp = (dt) => {
    if (owed) {
      if (performance.now() - scrolledAt < 220) return
      owed = false
      seen = -12
      return applyResolution()
    }
    if (settled || !look.scene.bare || !decor || dt > 0.09 || !dt) return
    if (++seen <= 0) return
    total += dt
    if (seen < 60) return
    const mean = total / seen
    seen = total = 0
    if (before && mean > before * 0.94 && ++misses > 2) { // fewer pixels change nothing
      ease = 1
      settled = true
    } else if (mean > 1.22 / (gfxActive.value.fps || 60) && ease > 0.6) {
      before = mean
      ease *= 0.82
      seen = -12
    } else { before = 0; misses = 0; return }
    owed = true
  }

  const onResize = () => {
    project()
    renderer.setSize(boxW(), boxH())
    if (clip.value) clip.value = filmOf(look.id, shownDark.value) // turned: the portrait or the wide film
  }
  window.addEventListener('resize', onResize)
  const boxObserver = new ResizeObserver(onResize)
  boxObserver.observe(root)

  // The Living Worlds: a light that follows the mouse, and things to touch (themes/shared/scene/touch.js)
  const touch = useTouch({ canvas, scene, camera, renderer, isDark })
  if (import.meta.env.DEV) window.__touch = touch // tests read touch.state

  // Base objects -----------------------------------------------------------------------------------------
  const wireMaterials = []
  const wireMat = () => {
    const m = new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: 0.1 })
    wireMaterials.push(m)
    return m
  }

  // Infinite ground grid: two planes leapfrogging toward the camera
  const PLANE = 600
  const gridGeo = new THREE.PlaneGeometry(PLANE, PLANE, 40, 40)
  const gridMat = wireMat()
  // While the reload intro is picking a theme only the globe shows; the grid fades in with the theme
  const gridTarget = () => (intro.running && !look.id ? 0 : look.scene.gridOpacity)
  const planes = [0, -PLANE].map((z) => {
    const p = new THREE.Mesh(gridGeo, gridMat)
    p.rotation.x = -Math.PI / 2
    p.position.set(0, -40, z)
    scene.add(p)
    return p
  })

  // Wireframe sphere-in-cube props
  const props = []
  function sphereInCube(x, y, z) {
    const size = mobile ? 7 : 10
    const cube = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), wireMat())
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(size / 2), wireMat())
    cube.position.set(x, y, z)
    sphere.position.set(x, y, z)
    scene.add(cube, sphere)
    props.push({ cube, sphere })
  }
  sphereInCube(0, 0, -20) // welcome screen
  sphereInCube(40, 25, 0) // hero
  sphereInCube(-40, 25, 0)

  // Night sky for the reload intro: while the reel is picking a theme the background goes pitch black and
  // a field of twinkling stars fades in around the camera; it fades away again as the theme is revealed.
  const STARS = mobile ? 900 : 2200
  const starPos = new Float32Array(STARS * 3)
  const starSize = new Float32Array(STARS)
  const starPhase = new Float32Array(STARS)
  for (let i = 0; i < STARS; i++) {
    // uniform over the whole sphere around the camera, so the sky is full edge to edge
    const u = Math.random() * 2 - 1
    const a = Math.random() * Math.PI * 2
    const r = 200 + Math.random() * 180
    const s = Math.sqrt(1 - u * u)
    starPos.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3)
    starSize[i] = Math.random() < 0.08 ? 3 + Math.random() * 1.5 : 1 + Math.random() * 1.6
    starPhase[i] = Math.random() * Math.PI * 2
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  starGeo.setAttribute('size', new THREE.BufferAttribute(starSize, 1))
  starGeo.setAttribute('phase', new THREE.BufferAttribute(starPhase, 1))
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uOpacity: { value: 0 }, uPx: { value: renderer.getPixelRatio() },
      uColor: { value: new THREE.Color(0.85, 0.9, 1.0) }, // tint of the theme on the reel's payline
    },
    vertexShader: `
      attribute float size; attribute float phase; uniform float uTime; uniform float uPx; varying float vTw;
      void main() {
        vTw = 0.55 + 0.45 * sin(uTime * (1.2 + fract(phase * 3.7) * 2.2) + phase);
        gl_PointSize = size * uPx * (0.8 + 0.4 * vTw);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uOpacity; uniform vec3 uColor; varying float vTw;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        // tinted glow, near-white core: still reads as starlight
        gl_FragColor = vec4(mix(uColor, vec3(1.0), a * a * a * 0.35), a * a * vTw * uOpacity);
      }`,
  })
  const stars = new THREE.Points(starGeo, starMat)
  stars.renderOrder = -1
  stars.frustumCulled = false
  stars.visible = false
  scene.add(stars)
  const BLACK = new THREE.Color(0x000000)
  // ...and in the globe's place, a wireframe emblem of the theme on the payline (introEmblems.js)
  const emblem = introEmblems()
  scene.add(emblem.root)
  let globeOn = true

  // Look / theme --------------------------------------------------------------------------------------------
  // Colours actually on screen; the intro reel eases these toward the theme it's passing
  const curBg = new THREE.Color()
  const curWire = new THREE.Color()
  const tmp = new THREE.Color()
  let darkNow = true

  function paint() {
    look = findLook(prefs.look)
    const dark = isDark()
    darkNow = dark
    const bg = new THREE.Color(cssColor('--dark'))
    curBg.copy(bg)
    curWire.setHex(look.scene.wire[dark ? 'dark' : 'light'])
    wireMaterials.forEach((m) => m.color.setHex(look.scene.wire[dark ? 'dark' : 'light']))
    // Themes with their own centrepiece (forest, temples, volcano) hide the centre globe (scene.globe: false)
    globeOn = look.scene.globe !== false
    props[0].cube.visible = props[0].sphere.visible = globeOn
    // `bare` scenes bring everything themselves, and fly the camera (Interstellar)
    for (const p of props.slice(1)) p.cube.visible = p.sphere.visible = !look.scene.bare
    for (const p of planes) p.visible = !look.scene.bare
    scene.fog = new THREE.Fog(bg, 100, 300)
    touch.tint(cssColor('--accent'))
    renderer.setClearColor(bg, 1)
  }

  // Theme decor (lights, particles, models): each theme's own scene module (themes/<id>/scene.js) ---------------------
  let decor = null
  let decorToken = 0
  // The big scenes are shown only when all of it is there (models and pictures too): nothing pops in half built
  let loading = false
  THREE.DefaultLoadingManager.onStart = () => { loading = true }
  THREE.DefaultLoadingManager.onLoad = () => { loading = false }
  THREE.DefaultLoadingManager.onProgress = (url, done, total) => { if (waiting.value) progress.value = Math.max(progress.value, 0.12 + 0.83 * (done / Math.max(1, total))) }
  const doneWaiting = () => { worldDone(); if (!waiting.value) return; progress.value = 1; waiting.value = false }
  let waited = 0, calm = 0
  const reveal = (dt) => {
    waited += dt
    calm = loading ? 0 : calm + 1
    if (calm < 4 && waited < 9) return wakeFrames(400)
    canvas.style.transition = 'opacity 1.1s ease'
    canvas.style.opacity = 1
    doneWaiting()
    waited = -1
    wakeFrames(1800)
  }
  // Put the page's camera back exactly as it starts: the Living Worlds fly it about (position, turn, lens), and
  // a theme that only eases it in and out (z, see onScroll) would otherwise open wherever the last walk ended
  const resetCamera = () => {
    camera.position.set(0, 0, 5)
    camera.quaternion.identity()
    camera.up.set(0, 1, 0)
    camera.zoom = 1
    camera.layers.set(0)
    Object.assign(camera, { fov: 90, near: 0.1, far: 1000 })
    project()
    camera.updateMatrixWorld(true)
  }
  const dropDecor = () => {
    decorToken++ // a scene still being built for the last pick stops at its next check
    const had = !!decor
    decor?.dispose()
    decor = null
    resetCamera()
    // three keeps a draw list per depth of nested render (the water's reflection draws inside the main draw), and
    // a list no longer used keeps the old world's meshes, and their geometry, alive: ~100 MB after Angkor or Japan
    if (had) { renderer.renderLists.dispose(); flushNested() }
  }
  // ...and its light lists for that depth too, which nothing public clears: one draw that nests a second, so the
  // inner one resets them (an empty mesh whose onBeforeRender draws the scene again; nothing visible changes)
  let flushing = false
  const flushMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: true }))
  flushMesh.frustumCulled = false
  flushMesh.onBeforeRender = (r) => {
    if (flushing) return
    flushing = true
    try { r.render(scene, camera) } finally { flushing = false }
  }
  function flushNested() {
    scene.add(flushMesh)
    try { renderer.render(scene, camera) } catch { /* nothing to free then */ }
    scene.remove(flushMesh)
  }
  // Before a big scene is shown: its shaders compiled (in parallel where the browser can) and its pictures sent
  // to the graphics card a few at a time, so the first frames don't stall the page
  const settle = () => new Promise((ok) => setTimeout(ok, 0))
  async function warmUp(token) {
    try { await renderer.compileAsync(scene, camera) } catch { /* compiled on first render instead */ }
    const seen = new Set()
    scene.traverse((o) => {
      for (const m of [].concat(o.material || [])) for (const k in m) if (m[k]?.isTexture && !m[k].isRenderTargetTexture) seen.add(m[k])
    })
    let t0 = performance.now()
    for (const tex of seen) {
      if (token !== decorToken) return
      try { renderer.initTexture(tex) } catch { /* sent on first use instead */ }
      if (performance.now() - t0 > 12) { await settle(); t0 = performance.now() }
    }
    // ...and its shapes: drawn once, a few at a time, while the canvas is still hidden (even the ones out of view,
    // which would otherwise arrive in a lump the first time the walk turns towards them)
    const meshes = []
    scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine) && o.visible) meshes.push(o) })
    const culled = meshes.map((o) => o.frustumCulled)
    meshes.forEach((o) => { o.visible = false })
    try {
      let i = 0, batch = 8
      while (i < meshes.length) {
        if (token !== decorToken) return
        const part = meshes.slice(i, i + batch)
        part.forEach((o) => { o.visible = true; o.frustumCulled = false })
        const a = performance.now()
        try { renderer.render(scene, camera) } catch { /* drawn later instead */ }
        part.forEach((o, k) => { o.visible = false; o.frustumCulled = culled[i + k] })
        i += part.length
        const took = performance.now() - a
        batch = Math.max(1, Math.min(64, Math.round(batch * (took > 10 ? 0.5 : 1.6))))
        if (performance.now() - t0 > 10) { await settle(); t0 = performance.now() }
      }
    } finally {
      meshes.forEach((o, k) => { o.visible = true; o.frustumCulled = culled[k] })
    }
  }
  // ...and the whole journey once, stop by stop, still hidden: lamps, shadows and reflections change along the way, and
  // each new mix of them needs programs of its own. Built on the spot they froze the page for up to a second
  async function rehearse(token, built) {
    if (tour.u !== null) return // the screensaver is using the camera
    const last = Math.max(1, ...(look.scene.tour || []).flatMap((s) => [s[0], s[1]])), n = Math.max(12, Math.ceil(last * 2))
    const t0 = performance.now(), culled = []
    scene.traverse((o) => { if (o.frustumCulled && (o.isMesh || o.isPoints || o.isLine)) { culled.push(o); o.frustumCulled = false } }) // what is out of view too
    try {
      for (let i = n; i >= 0; i--) { // backwards: it ends where the page begins
        tour.u = (last * i) / n
        built.update(0.016, t)
        try { await Promise.race([renderer.compileAsync(scene, camera), new Promise((ok) => setTimeout(ok, 1500))]) } catch { /* compiled as it's drawn */ }
        if (token !== decorToken) return
        if (built.render) built.render()
        else renderer.render(scene, camera)
        worldProgress(0.6 + 0.4 * (1 - i / n))
        await settle()
        if (token !== decorToken) return
        if (performance.now() - t0 > 7000) break
      }
      await built.warm?.((u) => { tour.u = u; built.update(0.016, t) }) // something of its own to get ready (Interstellar's close-up Earth)
    } catch (e) { console.warn('rehearse', e) } finally { tour.u = null; culled.forEach((o) => { o.frustumCulled = true }) }
  }
  let building = false // a Living World being put together: hidden, so it isn't drawn (and compiled) piece by piece

  async function setDecor() {
    dropDecor()
    const token = decorToken
    touch.detach()
    ease = 1
    restartKeepUp()
    applyResolution()
    onScroll() // the camera's usual place, in case the last scene moved it
    canvas.style.animation = 'none' // the first-load fade would win over the opacity below
    canvas.style.transition = 'none'
    canvas.style.opacity = look.scene.bare ? 0 : 1
    waited = calm = 0
    shownLook.value = look
    shownDark.value = isDark()
    clip.value = filmOf(look.id, shownDark.value)
    if (clip.value) { // the film stands in for it: nothing to build, nothing to draw
      canvas.style.opacity = 0
      waiting.value = false
      worldDone()
      return
    }
    progress.value = 0.04
    waiting.value = !!look.loadScene
    if (!look.loadScene) return worldDone()
    if (look.scene.bare) touch.attach() // its light is there before anything compiles
    building = !!look.scene.bare
    const { default: buildScene } = await look.loadScene()
    if (token !== decorToken) return
    progress.value = Math.max(progress.value, 0.12)
    const built = await buildScene({
      scene,
      camera,
      renderer,
      px,
      isDark: isDark(),
      mobile: mobile || gfxActive.value.lite,
      models: gfxActive.value.models,
      speed: () => look.scene.speed,
      look,
      touch: look.scene.bare ? touch : null, // the mouse's light, and the things it can touch (themes/shared/scene/touch.js)
      cancelled: () => token !== decorToken,
    })
    if (token !== decorToken) return built?.dispose()
    if (look.scene.bare) {
      await warmUp(token)
      if (token !== decorToken) return built?.dispose()
      if (booting()) await rehearse(token, built)
      if (token !== decorToken) return built?.dispose()
    }
    building = false
    decor = built
    wakeFrames(1500) // picked in the settings overlay, which holds the scene still
  }

  window.__bgStats = () => ({ film: player?.stats(), decor: !!decor, look: look.id || 'monochrome', ratio: px.value, gpu: { ...renderer.info.memory, programs: renderer.info.programs?.length } })

  // Re-style when the look or light/dark theme changes
  // wait for CSS vars to update; the old scene goes first, since its clean-up puts back the fog and clear colour it found
  const refresh = () => requestAnimationFrame(() => { dropDecor(); paint(); setDecor() })
  const themeObserver = new MutationObserver(refresh)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-look'] })
  const onStorage = (e) => { if (e.key === 'theme') refresh() }
  // Phones take the graphics memory back under pressure (iOS above all): say we want it back rather than leave a
  // blank page, and rebuild the scene when it returns
  const onLost = (e) => { e.preventDefault(); decorToken++ }
  const onRestored = () => { dropDecor(); paint(); setDecor() }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)
  window.addEventListener('storage', onStorage)


  // The intro painted the sky black; when it ends, put the look's own background back (needed for Monochrome,
  // which doesn't change data-look so nothing else repaints it)
  const stopIntro = watch(() => intro.running, (running) => { if (!running) requestAnimationFrame(paint) })

  // Living Worlds switched between 3D and film
  const stopWorlds = watch(worlds3d, () => refresh())

  // Graphics changes: resolution applies live, models / lite rebuild the theme decor
  const stopGfx = watch(gfxActive, (g, old) => {
    ease = 1
    restartKeepUp()
    applyResolution()
    if (!old || g.models !== old.models || g.lite !== old.lite) { dropDecor(); paint(); setDecor() }
  })

  paint()
  gridMat.opacity = gridTarget()
  setDecor()

  // Camera eases back as the hero scrolls away
  function onScroll() {
    scrolledAt = performance.now()
    if (look.scene.bare && decor) return
    const y = window.scrollY
    camera.position.z = 5 + Math.min(y, 300) * 0.09
  }
  window.addEventListener('scroll', onScroll, { passive: true })

  // Single render loop ------------------------------------------------------------------------------------
  // (core/ticker.js: drawn on the same frames as the other WebGL canvases, under the Graphics fps cap)
  let t = 0
  function animate(dt) {
    if (clip.value && !intro.running) return film(dt) // a film stands in for the 3D
    t += dt
    const speed = look.scene.speed * 60 * dt

    // follow the docked chat panel (eased like its slide-in; instant-ish while its edge is dragged)
    const dockTarget = document.documentElement.classList.contains('chat-docked') ? chat.dockWidth : 0
    if (Math.abs(dockTarget - dockNow) > 0.5) {
      dockNow += (dockTarget - dockNow) * Math.min(1, dt * 14)
      project()
    } else if (dockNow !== dockTarget) {
      dockNow = dockTarget
      project()
    }

    gridMat.opacity += (gridTarget() - gridMat.opacity) * Math.min(1, dt * 2.5)
    // Reload intro: pitch-black starry sky while the reel spins, the globe tinted to the theme on the payline
    const night = intro.running && !look.id
    if (night) {
      const k = Math.min(1, dt * 3)
      curBg.lerp(BLACK, k)
      renderer.setClearColor(curBg, 1)
      scene.fog.color.copy(curBg)
      if (intro.preview != null) {
        const pv = findLook(intro.preview)
        curWire.lerp(tmp.setHex(pv.scene.wire[darkNow ? 'dark' : 'light']), Math.min(1, dt * 7))
        wireMaterials.forEach((m) => m.color.copy(curWire))
      }
    }
    const so = starMat.uniforms.uOpacity
    so.value += ((night ? 1 : 0) - so.value) * Math.min(1, dt * (night ? 1.5 : 2.5))
    stars.visible = so.value > 0.01
    if (stars.visible) {
      starMat.uniforms.uTime.value = t
      starMat.uniforms.uPx.value = renderer.getPixelRatio()
      // stars take on the colour of the theme passing the payline (same eased colour as the globe),
      // brightened to full value so dark theme colours still glow
      const sc = starMat.uniforms.uColor.value.copy(curWire)
      const m = Math.max(sc.r, sc.g, sc.b)
      if (m > 0.001) sc.multiplyScalar(1 / m)
      sc.lerp(tmp.setRGB(1, 1, 1), 0.08)
      stars.rotation.y = t * 0.006
    }
    const forced = import.meta.env.DEV ? window.__emblemId : null // tests: show one emblem
    if (forced) curWire.setHex(findLook(forced).scene.wire.dark)
    const ef = emblem.update(dt, forced || (night ? intro.preview : null), curWire, mobile)
    props[0].cube.visible = props[0].sphere.visible = globeOn && ef < 0.05
    planes.forEach((p) => { p.position.z += speed })
    planes.forEach((p, i) => {
      if (p.position.z > PLANE) p.position.z = planes[1 - i].position.z - PLANE
    })
    props.forEach(({ sphere, cube }) => {
      sphere.rotation.y -= 0.3 * dt
      sphere.rotation.z -= 0.3 * dt
      cube.rotation.x += 0.3 * dt
      cube.rotation.y += 0.3 * dt
    })
    if (decor && look.scene.bare && waited >= 0) reveal(dt || 0.016)
    if (waiting.value && decor && !look.scene.bare && !loading) doneWaiting()
    keepUp(dt)
    decor?.update(dt, t)
    const world = look.scene.bare && decor && waited < 0 // shown
    try { touch.update(dt, world ? scene : null, !world || intro.running || ui.settingsOpen || document.documentElement.classList.contains('touring')) } catch (e) { console.warn('touch', e) } // never in the way of the picture
    if (building && look.scene.bare) return // hidden until it's all there (see reveal)
    if (decor?.render) decor.render() // a scene may add its own passes (Cyberpunk's neon bloom)
    else renderer.render(scene, camera)
  }
  // The film: with the scroll, eased like the live camera; in the screensaver it plays on its own, slowly, and jumps
  // to the part of the journey each shot is about (core/showcase.js cuts between shots)
  let shown = null, shotU = null
  function film(dt) {
    if (!player) return
    const root = document.documentElement
    if (root.classList.contains('touring')) {
      const shots = look.scene.tour, u = tour.u
      if (shots && u !== null && (shotU === null || Math.abs(u - shotU) > 0.4)) { // a new shot
        const top = Math.max(1, ...shots.flatMap((s) => [s[0], s[1]]))
        shown = Math.min(FILM_STEPS - FILM_FPS * 3, FILM_LAG + (u / top) * (FILM_STEPS - 1))
      }
      shotU = u
      shown = Math.min(player.steps - 1, (shown ?? FILM_LAG) + dt * FILM_FPS * 0.5)
      player.want(shown)
      return
    }
    if (shotU !== null) shown = null // back from the screensaver: straight to where the page is
    shotU = null
    const max = root.scrollHeight - window.innerHeight
    const f = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
    const want = FILM_LAG + f * (FILM_STEPS - 1)
    shown = shown === null ? want : shown + (want - shown) * Math.min(1, dt * 9)
    player.want(shown)
  }

  const stopFrames = onFrame(animate)
  const stopProgress = watch(progress, (p) => worldProgress(p * 0.6))

  cleanup = () => {
    stopFrames()
    stopProgress()
    stopGfx()
    stopWorlds()
    stopIntro()
    window.removeEventListener('resize', onResize)
    boxObserver.disconnect()
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('storage', onStorage)
    canvas.removeEventListener('webglcontextlost', onLost)
    canvas.removeEventListener('webglcontextrestored', onRestored)
    themeObserver.disconnect()
    decor?.dispose()
    touch.dispose()
    starGeo.dispose()
    flushMesh.geometry.dispose()
    flushMesh.material.dispose()
    emblem.dispose()
    starMat.dispose()
    renderer.dispose()
  }
})

onUnmounted(() => cleanup())
</script>

<style>
#bg-root {
  position: fixed;
  inset: 0;
  height: 100vh;
  z-index: -1;
  overflow: hidden;
  background: var(--dark);
}


/* ---- loading state ---- */
.bg-wait {
  position: absolute;
  inset: -8%;
  background:
    radial-gradient(60% 55% at 28% 32%, color-mix(in srgb, var(--w-a) 34%, transparent), transparent 70%),
    radial-gradient(55% 50% at 74% 70%, color-mix(in srgb, var(--w-b) 22%, transparent), transparent 70%),
    var(--w-bg);
  background-size: cover;
  background-position: center;
  filter: blur(26px) saturate(1.15);
  opacity: 0;
  transition: opacity 1.4s ease 0.6s; /* fades after the scene has faded in over it */
  pointer-events: none;
}

.bg-wait.on {
  opacity: 1;
  transition: opacity 0.35s ease;
  animation: bg-breathe 3.2s ease-in-out infinite;
}

/* a slow sheen across it: it's on its way */
.bg-wait::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, transparent 35%, color-mix(in srgb, white 9%, transparent) 50%, transparent 65%);
  background-size: 250% 100%;
  animation: bg-sheen 2.6s ease-in-out infinite;
}

@keyframes bg-breathe {
  50% { scale: 1.03; filter: blur(30px) saturate(1.25) brightness(1.06); }
}

@keyframes bg-sheen {
  from { background-position: 120% 0; }
  to { background-position: -20% 0; }
}

.bg-bar {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 3000;
  width: 100%;
  height: 2px;
  background: var(--accent, var(--light));
  box-shadow: 0 0 10px var(--accent, var(--light));
  transform-origin: 0 50%;
  transform: scaleX(var(--p, 0));
  opacity: 0;
  transition: transform 0.5s ease, opacity 0.6s ease 0.35s;
  pointer-events: none;
}

.bg-bar.on {
  opacity: 0.9;
  transition: transform 0.5s ease, opacity 0.2s ease;
}

@media (prefers-reduced-motion: reduce) {
  .bg-wait.on, .bg-wait::after { animation: none; }
}

.bg-film {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: center / cover no-repeat;
  pointer-events: none;
}

#canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  animation: fade-background 0.2s ease forwards;
  opacity: 0;
}

@keyframes fade-background {
  from {
    background-color: #000000;
  }

  to {
    opacity: 1;
  }
}
</style>
