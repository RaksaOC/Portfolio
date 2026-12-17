// The animals of the Deep Ocean theme: simple low-poly bodies, animated in code.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rand, dotTexture } from '../shared/scene/kit.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

/** Let a material's vertices move: `body` is GLSL that changes `transformed` (time = uTime). */
export function moving(mat, time, body, key) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = time
    s.vertexShader = `uniform float uTime;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n${body}`)
  }
  mat.customProgramCacheKey = () => key
  return mat
}

// a fish pointing to +Z, 1 long
function fishGeometry() {
  const body = new THREE.SphereGeometry(0.5, 12, 8).scale(0.24, 0.46, 1)
  const tail = new THREE.ConeGeometry(0.26, 0.36, 4).rotateX(Math.PI / 2).scale(0.12, 1, 1).translate(0, 0, -0.6)
  const fin = new THREE.ConeGeometry(0.14, 0.34, 4).scale(0.15, 1, 1.5).translate(0, 0.26, 0.02)
  return mergeGeometries([body, tail, fin])
}

/** Schools of fish following their own loops. Each: { n, size, colors, at: [x, y, z], loop: [rx, ry, rz], speed, spread } */
export function fishSchools(list, time) {
  const geo = fishGeometry()
  const group = new THREE.Group()
  const o = new THREE.Object3D(), c = new THREE.Color(), p = V(), q = V()
  const schools = list.map((s) => {
    const mat = moving(new THREE.MeshLambertMaterial({ emissive: s.glow ?? 0x000000, emissiveIntensity: s.glow ? 0.9 : 0 }), time,
      'transformed.x += sin(uTime * 9. + instanceMatrix[3][0] * .6 + position.z * 4.) * .13 * smoothstep(.35, -.7, position.z);', 'fish')
    const mesh = new THREE.InstancedMesh(geo, mat, s.n)
    mesh.frustumCulled = false
    const fish = Array.from({ length: s.n }, (_, i) => {
      mesh.setColorAt(i, c.set(s.colors[i % s.colors.length]).multiplyScalar(rand(0.8, 1.15)))
      const d = V().randomDirection().multiplyScalar(Math.cbrt(Math.random()) * s.spread)
      return { d: [d.x, d.y * 0.5, d.z], lag: rand(-0.12, 0.12), k: rand(0.75, 1.25), w: rand(0.5, 1.4), ph: rand(0, 6) }
    })
    group.add(mesh)
    return { ...s, mesh, fish, ph: rand(0, 6) }
  })
  const path = (s, a, out) => out.set(s.at[0] + Math.cos(a) * s.loop[0], s.at[1] + Math.sin(a * 2 + s.ph) * s.loop[1], s.at[2] + Math.sin(a) * s.loop[2])
  return {
    group,
    update(t, seen) {
      for (const s of schools) {
        if (!(s.mesh.visible = seen(s.at[1], 130))) continue
        s.fish.forEach((f, i) => {
          const a = t * s.speed + s.ph + f.lag
          path(s, a, p)
          path(s, a + 0.06 * Math.sign(s.speed), q)
          const x = Math.sin(t * f.w + f.ph) * 1.6, y = Math.cos(t * f.w * 0.8 + f.ph) * 1.1
          o.position.set(p.x + f.d[0] + x, p.y + f.d[1] + y, p.z + f.d[2])
          o.lookAt(q.x + f.d[0] + x, q.y + f.d[1] + y, q.z + f.d[2])
          o.scale.setScalar(s.size * f.k)
          o.updateMatrix()
          s.mesh.setMatrixAt(i, o.matrix)
        })
        s.mesh.instanceMatrix.needsUpdate = true
      }
    },
  }
}

const lam = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra })
const mesh = (g, m, p = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); return o }

export function turtle() {
  const g = new THREE.Group()
  const shell = lam(0x6b6a35, { flatShading: true }), skin = lam(0x8fae6b), belly = lam(0xd9cf9a)
  g.add(mesh(new THREE.SphereGeometry(1, 10, 6, 0, 6.3, 0, 1.6).scale(0.85, 0.5, 1.1), shell), mesh(new THREE.SphereGeometry(1, 10, 4, 0, 6.3, 1.5, 1.6).scale(0.8, 0.22, 1.05), belly), mesh(new THREE.SphereGeometry(0.3, 10, 8).scale(0.85, 0.8, 1.2), skin, [0, 0.08, 1.35]))
  const flip = (x, z, w, l) => {
    const p = new THREE.Group()
    p.position.set(x, 0, z)
    p.add(mesh(new THREE.SphereGeometry(0.5, 8, 5).scale(l, 0.07, w), skin, [Math.sign(x) * l * 0.45, 0, -w * 0.3]))
    g.add(p)
    return p
  }
  const f = [flip(0.7, 0.65, 0.55, 1.7), flip(-0.7, 0.65, 0.55, 1.7), flip(0.6, -0.85, 0.4, 0.8), flip(-0.6, -0.85, 0.4, 0.8)]
  g.userData.swim = (t) => { f.forEach((p, i) => { const s = i % 2 ? -1 : 1; p.rotation.z = s * Math.sin(t * 1.7 + (i > 1 ? 1 : 0)) * 0.5; p.rotation.y = s * (0.25 + Math.cos(t * 1.7) * 0.2) }) }
  return g
}

export function manta(time) {
  const geo = new THREE.SphereGeometry(1, 40, 16)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.abs(x)
    p.setXYZ(i, x * 3.1, p.getY(i) * 0.26 * (1 - a) ** 0.7, z * (1.15 - a * 0.75) - a * a * 0.75)
  }
  geo.computeVertexNormals()
  const g = new THREE.Group()
  const m = moving(lam(0x3f6486), time, 'float w = abs(position.x) / 3.1; transformed.y += sin(uTime * 1.3 - w * 1.5) * w * w * 1.35;', 'manta')
  g.add(mesh(geo, m), mesh(new THREE.CylinderGeometry(0.05, 0.015, 3, 5).rotateX(Math.PI / 2), lam(0x2c4a66), [0, 0, -2.4]))
  for (const s of [1, -1]) g.add(mesh(new THREE.ConeGeometry(0.12, 0.7, 5).rotateX(Math.PI / 2), lam(0x3f6486), [s * 0.42, 0, 1.25]))
  return g
}

export function whale(time) {
  const pts = [[0, 1], [0.28, 0.94], [0.52, 0.72], [0.62, 0.4], [0.6, 0], [0.46, -0.45], [0.25, -0.85], [0.1, -1.15], [0.05, -1.35]].map(([r, z]) => new THREE.Vector2(r, z))
  const body = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(36), 28).rotateX(Math.PI / 2)
  const p = body.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(0x35566e), b = new THREE.Color(0xb9cdd6), c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), z = p.getZ(i), under = THREE.MathUtils.smoothstep(-y, 0.12, 0.34) * (z > -0.2 ? 1 : 0)
    c.copy(a).lerp(b, under * (0.75 + 0.25 * Math.sign(Math.sin(p.getX(i) * 60)))) // throat grooves
    col.set([c.r, c.g, c.b], i * 3)
    if (z > 0.3) p.setY(i, y * (1 - (z - 0.3) * 0.25))
  }
  body.setAttribute('color', new THREE.BufferAttribute(col, 3))
  body.computeVertexNormals()
  const wave = 'float k = smoothstep(.2, -1.5, position.z); transformed.y += sin(uTime * .8 + position.z * 1.2) * k * .22;'
  const skin = moving(lam(0xffffff, { vertexColors: true }), time, wave, 'whale'), fin = moving(lam(0x2c4a60), time, wave, 'whale')
  const g = new THREE.Group()
  g.add(mesh(body, skin))
  const fluke = new THREE.SphereGeometry(1, 16, 6).scale(0.62, 0.035, 0.2)
  const fp = fluke.attributes.position
  for (let i = 0; i < fp.count; i++) fp.setZ(i, fp.getZ(i) - Math.abs(fp.getX(i)) * 0.45 - 1.4)
  g.add(mesh(fluke, fin))
  for (const s of [1, -1]) { const f = new THREE.SphereGeometry(1, 12, 6).scale(0.5, 0.04, 0.13).translate(s * 0.45, 0, 0).rotateY(s * 0.55).rotateZ(-s * 0.45).translate(s * 0.45, -0.2, 0.35); g.add(mesh(f, fin)) }
  g.add(mesh(new THREE.ConeGeometry(0.1, 0.16, 4).scale(0.3, 1, 1.6), lam(0x2c4a60), [0, 0.42, -0.55]))
  return g
}

export function dolphin(time) {
  const wave = 'float k = smoothstep(.3, -1.2, position.z); transformed.y += sin(uTime * 5. + position.z * 2.) * k * .16;'
  const skin = moving(lam(0x7ea6bd), time, wave, 'dolphin')
  const g = new THREE.Group()
  g.add(mesh(new THREE.SphereGeometry(0.5, 16, 10).scale(0.5, 0.55, 1.7), skin), mesh(new THREE.ConeGeometry(0.1, 0.45, 8).rotateX(Math.PI / 2).translate(0, -0.04, 1), skin), mesh(new THREE.ConeGeometry(0.16, 0.34, 4).scale(0.2, 1, 1).rotateX(-0.5).translate(0, 0.36, -0.05), skin), mesh(new THREE.ConeGeometry(0.22, 0.36, 4).rotateX(Math.PI / 2).scale(1.6, 0.14, 1).translate(0, 0, -0.98), skin))
  for (const s of [1, -1]) g.add(mesh(new THREE.ConeGeometry(0.1, 0.4, 4).scale(1, 1, 0.25).rotateZ(s * 2.2).translate(s * 0.32, -0.2, 0.3), skin))
  return g
}

/** Jellyfish: a glowing bell that pulses, with trailing arms. */
export function jelly(time, color, light) {
  const g = new THREE.Group()
  const uniforms = { uTime: time, color: { value: new THREE.Color(color) }, ph: { value: rand(0, 6) }, light: { value: light ? 1 : 0 } }
  const blending = light ? THREE.NormalBlending : THREE.AdditiveBlending
  const pulse = 'float s = sin(uTime * 1.5 + ph);'
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending,
    vertexShader: `uniform float uTime, ph; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ ${pulse} vec3 p = position; float e = 1. - smoothstep(-.1, 1., p.y); p.xz *= 1. + s * .14 * e; p.y *= 1. - s * .10; vP = position; vec4 w = modelViewMatrix * vec4(p, 1.); vV = normalize(-w.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * w; }`,
    fragmentShader: 'uniform vec3 color; uniform float light; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ float r = pow(1. - abs(dot(normalize(vN), vV)), 1.7); float a = atan(vP.z, vP.x); float rib = pow(.5 + .5 * cos(a * 12.), 10.) * smoothstep(1., .2, vP.y); float core = smoothstep(.75, .1, length(vP - vec3(0., .35, 0.))); float k = .13 + r * .75 + rib * .2 + core * .4; gl_FragColor = vec4(mix(color * (k + r * .3), color * .8, light), light > .5 ? k * .7 : k); }',
  })))
  const N = 9, K = 22
  const pos = new Float32Array(N * (K - 1) * 6), off = new Float32Array(N * (K - 1) * 2 * 2)
  let o = 0
  for (let i = 0; i < N; i++) for (let k = 0; k < K - 1; k++) for (const kk of [k, k + 1]) {
    const a = (i / N) * Math.PI * 2, r = i % 3 ? 0.62 : 0.22
    pos.set([Math.cos(a) * r, -0.12 - (kk / K) * (i % 3 ? 3.4 : 2.2), Math.sin(a) * r], o * 3)
    off.set([a, kk / K], o * 2)
    o++
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('off', new THREE.BufferAttribute(off, 2))
  g.add(new THREE.LineSegments(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending,
    vertexShader: 'attribute vec2 off; uniform float uTime, ph; varying float vA; void main(){ vec3 p = position; float k = off.y; p.x += sin(uTime * 1.5 + ph - k * 5. + off.x) * k * .42; p.z += cos(uTime * 1.2 + ph - k * 4. + off.x * 2.) * k * .34; vA = 1. - k; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: 'uniform vec3 color; varying float vA; void main(){ gl_FragColor = vec4(color, vA * .75); }',
  })))
  return g
}

export function angler() {
  const g = new THREE.Group()
  const skin = lam(0x2a2320, { flatShading: true, emissive: 0x0a0604 })
  const body = new THREE.SphereGeometry(1, 14, 10)
  const p = body.attributes.position
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setXYZ(i, p.getX(i) * (z > 0 ? 0.8 : 0.8 + z * 0.45), p.getY(i) * (z > 0 ? 0.95 : 0.95 + z * 0.5), z * 1.25) }
  body.computeVertexNormals()
  g.add(mesh(body, skin), mesh(new THREE.ConeGeometry(0.5, 0.7, 4).rotateX(Math.PI / 2).scale(0.15, 1, 1), skin, [0, 0, -1.5]), mesh(new THREE.SphereGeometry(0.62, 12, 6).scale(0.95, 0.42, 0.7), lam(0x120606), [0, -0.22, 0.82]))
  const teeth = lam(0xe8f4ea, { emissive: 0x33403a })
  for (let i = 0; i < 12; i++) { const a = (i / 11 - 0.5) * 2.3, up = i % 2; g.add(mesh(new THREE.ConeGeometry(0.035, 0.3, 4).rotateX(up ? Math.PI : 0), teeth, [Math.sin(a) * 0.56, -0.22 + (up ? 0.15 : -0.12), 0.72 + Math.cos(a) * 0.5])) }
  for (const s of [1, -1]) g.add(mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xbfe9d8 }), [s * 0.52, 0.34, 0.75]))
  const rod = new THREE.QuadraticBezierCurve3(V(0, 0.9, 0.2), V(0, 1.9, 0.9), V(0, 1.1, 1.9))
  g.add(new THREE.Mesh(new THREE.TubeGeometry(rod, 14, 0.03, 5), skin))
  const lure = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: 0x7dffe0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
  lure.position.set(0, 1.1, 1.9)
  const lamp = new THREE.PointLight(0x7dffe0, 90, 34)
  lamp.position.copy(lure.position)
  g.add(lure, lamp)
  g.userData.swim = (t) => { const k = 0.8 + 0.2 * Math.sin(t * 2.6) + 0.1 * Math.sin(t * 9); lure.scale.setScalar(1.7 * k); lamp.intensity = 90 * k }
  return g
}
