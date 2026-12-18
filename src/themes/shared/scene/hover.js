// The Living Worlds answer the mouse: whatever is under the cursor swells a little, leans with the cursor as it moves
// and lights up. Scrolling wins: the moment the page moves everything goes back to how it was, and it only wakes again
// once the mouse moves after the page has come to rest.
//
// Done in the shaders, not by moving objects: the scenes are built from instanced and merged pieces (a temple is
// thousands of stones), and a raycast through them costs tens of milliseconds. Every mesh material of the scene gets
// a few lines at the end of its shaders (patch()): a soft circle around the cursor on screen, in which the picture is
// magnified, pushed along with the cursor and brightened. The sky, the ground, water and glows are left alone.
// Used by components/background/Background.vue for `scene.bare` looks, on computers with a mouse.
import * as THREE from 'three'

const VERT_HEAD = /* glsl */`
uniform vec2 uHvPos; uniform vec2 uHvPush; uniform float uHvAmt; uniform float uHvR; uniform float uHvAspect; uniform float uHvScale;
varying float vHv;
`
const VERT_TAIL = /* glsl */`
  {
    vec2 hvNdc = gl_Position.xy / gl_Position.w;
    vec2 hvD = hvNdc - uHvPos;
    float hvR = length(hvD * vec2(uHvAspect, 1.0));
    vHv = uHvAmt * exp(-hvR * hvR / (uHvR * uHvR)) * (1.0 - smoothstep(300.0, 700.0, gl_Position.w));
    gl_Position.xy += (hvD * uHvScale + uHvPush) * vHv * gl_Position.w; // magnified about the cursor, and along with it
  }
`
const FRAG_HEAD = /* glsl */`
uniform float uHvGlow; uniform vec3 uHvTint;
varying float vHv;
`
const FRAG_TAIL = /* glsl */`
  gl_FragColor.rgb += vHv * uHvGlow * (gl_FragColor.rgb * 0.9 + uHvTint * 0.06);
`

// end of main(): the last closing brace of the source (main comes last in three's shaders and in ours)
const atEnd = (src, code) => {
  const i = src.lastIndexOf('}')
  return i > src.lastIndexOf('void main') ? src.slice(0, i) + code + src.slice(i) : null
}

export function useHover({ canvas, isDark }) {
  const fine = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches
  const u = {
    uHvPos: { value: new THREE.Vector2(9, 9) }, uHvPush: { value: new THREE.Vector2() }, uHvAmt: { value: 0 },
    uHvR: { value: 0.3 }, uHvAspect: { value: 1 }, uHvScale: { value: 0.09 },
    uHvGlow: { value: 0.4 }, uHvTint: { value: new THREE.Color(1, 1, 1) },
  }
  const patched = new WeakSet()

  // which meshes take part: not the backdrop (sky domes, ground, water, anything huge or seen from inside) nor glows
  const skip = (o, m) => o.isReflector || o.isWater || m.side === THREE.BackSide || m.depthWrite === false || m.isRawShaderMaterial
    || m.glslVersion === THREE.GLSL3 || m.isSpriteMaterial || m.isPointsMaterial || m.isLineBasicMaterial
    || (m.isShaderMaterial && !/gl_FragColor/.test(m.fragmentShader))
    || (o.geometry && (o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere))?.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 400 && !o.isInstancedMesh)
  function patchMaterial(m) {
    patched.add(m)
    const before = m.onBeforeCompile, key = m.customProgramCacheKey
    m.onBeforeCompile = function (sh, r) {
      before?.call(this, sh, r)
      const v = atEnd(sh.vertexShader, VERT_TAIL), f = atEnd(sh.fragmentShader, FRAG_TAIL)
      if (!v || !f) return
      sh.vertexShader = VERT_HEAD + v
      sh.fragmentShader = FRAG_HEAD + f
      Object.assign(sh.uniforms, u)
    }
    m.customProgramCacheKey = function () { return key.call(this) + '|hover' }
    m.needsUpdate = true
  }
  /** Give every new mesh material of `root` the hover (cheap to call again: each material once). */
  function patch(root) {
    if (!fine) return
    root.traverse((o) => {
      if (!o.isMesh || o.isSprite) return
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && !patched.has(m) && !skip(o, m)) patchMaterial(m)
    })
  }

  // the pointer: only over the background itself, not over the page's own things
  const CONTENT = 'a,button,input,textarea,select,label,img,video,svg,p,h1,h2,h3,h4,h5,h6,li,dl,table,nav,dialog,[role],[class*=card],[class*=glass],[class*=panel],[class*=tile],[class*=chip],[class*=tag]'
  let over = false, x = 0, y = 0, scrolledAt = -1e9, awake = false
  const vel = new THREE.Vector2(), last = new THREE.Vector2(9, 9)
  const onMove = (e) => {
    const box = canvas.getBoundingClientRect()
    x = ((e.clientX - box.left) / box.width) * 2 - 1
    y = -((e.clientY - box.top) / box.height) * 2 + 1
    over = !e.target?.closest?.(CONTENT)
    if (performance.now() - scrolledAt > 250) awake = true // the page is at rest: hover again
  }
  const onLeave = () => { over = false }
  const onScroll = () => { scrolledAt = performance.now(); awake = false }
  if (fine) {
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('wheel', onScroll, { passive: true })
  }

  let lastPatch = 0
  return {
    patch,
    /** Each frame; `off` = something else has the scene (the intro, the showcase). Patches late arrivals now and then. */
    update(dt, root, off = false) {
      if (!fine) return
      const now = performance.now()
      if (root && now - lastPatch > 1500) { lastPatch = now; patch(root) }
      const on = over && awake && !off && !document.hidden
      const amt = u.uHvAmt
      amt.value += ((on ? 1 : 0) - amt.value) * Math.min(1, dt * (on ? 4 : 16)) // in gently, out at once (scrolling wins)
      if (amt.value < 0.002 && !on) { amt.value = 0; last.set(9, 9); vel.set(0, 0); u.uHvPush.value.set(0, 0); return }
      const p = u.uHvPos.value
      if (last.x > 8) { p.set(x, y); last.set(x, y) }
      p.x += (x - p.x) * Math.min(1, dt * 12)
      p.y += (y - p.y) * Math.min(1, dt * 12)
      vel.x += ((p.x - last.x) / Math.max(dt, 1e-3) - vel.x) * Math.min(1, dt * 8)
      vel.y += ((p.y - last.y) / Math.max(dt, 1e-3) - vel.y) * Math.min(1, dt * 8)
      last.copy(p)
      u.uHvPush.value.set(vel.x, vel.y).multiplyScalar(0.006).clampLength(0, 0.025) // leans with the cursor, a little
      u.uHvAspect.value = canvas.clientWidth / Math.max(1, canvas.clientHeight)
      u.uHvGlow.value = isDark() ? 0.42 : 0.22
    },
    /** The accent of the theme tints the light. */
    tint(css) { try { u.uHvTint.value.set(css) } catch { /* not a colour */ } },
    get active() { return u.uHvAmt.value > 0 },
    dispose() {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', onScroll)
    },
  }
}
