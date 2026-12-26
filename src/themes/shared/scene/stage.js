// What the travelling scenes on land share (Angkor, Cyberpunk): a sky that changes with the journey, mirror-like water
// or wet asphalt, model helpers and instanced scatter.
import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { loadModel } from './kit.js'
import { clamp } from './journey.js'

export const SIMPLE_NOISE = /* glsl */`
  float nh(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(nh(i), nh(i + vec3(1,0,0)), f.x), mix(nh(i + vec3(0,1,0)), nh(i + vec3(1,1,0)), f.x), f.y), mix(mix(nh(i + vec3(0,0,1)), nh(i + vec3(1,0,1)), f.x), mix(nh(i + vec3(0,1,1)), nh(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fb(vec3 p){ return vn(p) * .5 + vn(p * 2.1 + 3.) * .27 + vn(p * 4.3 + 7.) * .15 + vn(p * 8.9 + 1.) * .08; }`

/** Blend keyframes along the journey: keys = [[u, { name: number | '#colour' | [x, y, z] }], ...] */
export function timeline(keys) {
  const parse = (v) => (typeof v === 'string' ? new THREE.Color(v) : Array.isArray(v) ? new THREE.Vector3(...v) : v)
  const K = keys.map(([u, o]) => [u, Object.fromEntries(Object.entries(o).map(([k, v]) => [k, parse(v)]))])
  const out = {}
  for (const [k, v] of Object.entries(K[0][1])) out[k] = v.clone ? v.clone() : v
  return (u) => {
    let i = 0
    while (i < K.length - 2 && u >= K[i + 1][0]) i++
    const [ua, a] = K[i], [ub, b] = K[i + 1]
    let t = clamp((u - ua) / (ub - ua))
    t = t * t * (3 - 2 * t)
    for (const k in out) {
      if (out[k].lerpVectors) out[k].lerpVectors(a[k], b[k], t)
      else if (out[k].lerpColors) out[k].lerpColors(a[k], b[k], t)
      else out[k] = a[k] + (b[k] - a[k]) * t
    }
    return out
  }
}

/** Sky dome: gradient, sun or moon, stars, slow clouds. Values come from the timeline every frame. */
export function makeSky({ radius = 1900, clouds = 1 } = {}) {
  const u = {
    top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 0.1, -1) },
    size: { value: 0.03 }, stars: { value: 0 }, cloud: { value: clouds }, disc: { value: 1 }, time: { value: 0 },
  }
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 top, low, glow, sun; uniform float size, stars, cloud, disc, time; varying vec3 vD; ${SIMPLE_NOISE}
      void main(){ vec3 d = normalize(vD), s = normalize(sun); float h = clamp(d.y, 0., 1.); vec3 c = mix(low, top, pow(h, .55));
        float a = max(dot(d, s), 0.); c += glow * (pow(a, 7.) * .20 + pow(a, 48.) * .5) * (1. - smoothstep(0., .6, h) * .4);
        if (cloud > .01 && d.y > .01) { vec2 p = d.xz / (d.y + .12); float n = fb(vec3(p * 1.5 + time * .006, time * .01)); float k = smoothstep(.46, .78, n) * cloud * smoothstep(.01, .16, d.y); c = mix(c, mix(low, glow, .12 + .6 * pow(a, 4.)), k * .5); }
        if (stars > .01) { vec3 q = d * 210.; vec3 i = floor(q); float r = nh(i); float st = r > .9965 ? smoothstep(.5, .0, length(fract(q) - .5)) * (r - .9965) * 285. : 0.; c += st * stars * smoothstep(.02, .25, d.y) * (.7 + .3 * sin(time * 2. + r * 900.)); }
        float e = acos(clamp(dot(d, s), -1., 1.)), on = smoothstep(size, size * .94, e) * disc;
        if (on > 0.) { vec3 face = mix(glow, vec3(1.), .55); float rim = sqrt(max(0., 1. - e * e / (size * size)));
          vec3 m = (d - s) / size; float seas = smoothstep(.42, .66, fb(m * 1.7 + 4.)) * .30 + (fb(m * 6.) - .5) * .12; // by night it is the moon, with its seas
          face *= mix(.90 + .12 * rim, (.80 + .22 * rim) * (1. - seas), smoothstep(-.06, -.01, glow.b - glow.r)); c = mix(c, face, on); }
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (nh(vec3(gl_FragCoord.xy, 1.)) - .5) / 160.; // no bands in the dark gradients
      }`,
  }))
  m.renderOrder = -50
  m.frustumCulled = false
  m.userData.apply = (k, t, camera) => {
    for (const n of ['top', 'low', 'glow']) u[n].value.copy(k[n])
    u.sun.value.copy(k.sun)
    u.size.value = k.size
    u.stars.value = k.stars
    u.disc.value = k.disc ?? 1
    u.time.value = t
    m.position.copy(camera.position)
  }
  return m
}

/** A flat mirror with ripples: ponds, the lake, wet streets. `rough` 0 = glass, 1 = broken up. */
export function makeWater(geometry, { color = 0x0c1a1a, ripple = 0.02, strength = 0.8, scale = 0.12, speed = 0.5, rough = 0, size = 768, puddles = false, dim = 0.72 } = {}) {
  const uniforms = {
    color: { value: new THREE.Color(color) }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, dim: { value: dim }, ripple: { value: ripple }, strength: { value: strength },
    scale: { value: scale }, speed: { value: speed }, rough: { value: rough }, fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 }, fade: { value: 1 },
  }
  const m = new Reflector(geometry, {
    color, // Reflector overwrites the uniform with its own grey unless it is told
    textureWidth: size, textureHeight: Math.round(size * 0.62), clipBias: 0.003, multisample: 0,
    shader: {
      name: 'water', uniforms,
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vM; varying vec3 vW; varying float vZ; void main(){ vM = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 v = viewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader: `uniform vec3 color, fogColor; uniform sampler2D tDiffuse; uniform float time, dim, ripple, strength, scale, speed, rough, fogNear, fogFar, fade; varying vec4 vM; varying vec3 vW; varying float vZ; ${SIMPLE_NOISE}
        void main(){ vec3 q = vec3(vW.xz * scale, time * speed); float n = vn(q) + .5 * vn(q * 2.7 + 4.), m = vn(q + 19.) + .5 * vn(q * 2.9 + 23.);
          vec2 off = (vec2(n, m) - .75) * ripple; vec4 uv = vM; uv.xy += off * uv.w; vec3 r = texture2DProj(tDiffuse, uv).rgb;
          ${rough ? 'for (int i = 1; i < 4; i++) { vec4 b = uv; float k = float(i); b.y -= k * .011 * rough * b.w; b.x += (nh(vec3(gl_FragCoord.xy, k)) - .5) * .014 * rough * b.w; r += texture2DProj(tDiffuse, b).rgb; } r *= .25;' : ''}
          vec3 v = normalize(cameraPosition - vW); float fres = .22 + .78 * pow(1. - clamp(v.y, 0., 1.), 2.6); float k = strength * fres;
          ${puddles ? 'float pud = smoothstep(.40, .56, fb(vec3(vW.xz * .085, 2.))); vec3 base = color * (.65 + .7 * fb(vec3(vW.xz * 1.9, 1.))); k *= mix(.34, 1., pud); vec3 c = base + r * k;' : 'vec3 c = mix(color, r * dim, k);'}
          c = mix(c, fogColor, smoothstep(fogNear, fogFar, vZ)); gl_FragColor = vec4(c, fade);
          #include <colorspace_fragment>
        }`,
    },
  })
  m.material.transparent = true
  m.userData.tick = (t, fog) => {
    const x = m.material.uniforms
    x.time.value = t
    if (fog) { x.fogColor.value.copy(fog.color); x.fogNear.value = fog.near; x.fogFar.value = fog.far }
  }
  return m
}

/** Load a .glb and return it with its feet on y = 0, centred, `height` (or `length` along z) units big. */
export async function prop(url, { height, length, width, tint, emissive, env = 0.6, metal } = {}) {
  const { scene } = await loadModel(url)
  const box = new THREE.Box3().setFromObject(scene), s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3())
  scene.position.set(-c.x, -box.min.y, -c.z)
  const g = new THREE.Group()
  g.add(scene)
  g.scale.setScalar(height ? height / s.y : length ? length / s.z : width / s.x)
  scene.traverse((o) => {
    if (!o.isMesh) return
    o.material.envMapIntensity = env
    if (tint) o.material.color.multiply(new THREE.Color(tint))
    if (metal !== undefined) o.material.metalness = metal
    if (emissive) { o.material.emissive = new THREE.Color(0xffffff); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = emissive }
  })
  const out = new THREE.Group() // move and turn this one
  out.add(g)
  return out
}

/** Many copies of a loaded model (its meshes as instances). places: [{ p, r, s }] with r = turn around y. */
export function copies(model, places) {
  const group = new THREE.Group()
  model.updateWorldMatrix(true, true)
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert()
  const o = new THREE.Object3D(), m = new THREE.Matrix4()
  model.traverse((mesh) => {
    if (!mesh.isMesh) return
    const local = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld)
    const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, places.length)
    places.forEach(({ p, r = 0, s = 1, rx = 0, rz = 0, sy }, i) => {
      o.position.set(...p)
      o.rotation.set(rx, r, rz, 'YXZ')
      o.scale.set(s, sy ?? s, s)
      o.updateMatrix()
      im.setMatrixAt(i, m.multiplyMatrices(o.matrix, local))
    })
    im.computeBoundingSphere()
    group.add(im)
  })
  return group
}

/** One geometry out of many simple ones. */
export const merge = (list) => mergeGeometries(list.map((g) => { const k = g.index ? g.toNonIndexed() : g; if (!k.attributes.uv) k.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(k.attributes.position.count * 2), 2)); return k }))

/** Give a material extra detail up close: stone grain, stains, moss on what faces up. World-space, so it never blurs. */
export function weathered(mat, { moss = 0.4, scale = 1, grey = 0, key = 'stone' } = {}) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = `varying vec3 vWorldP; varying float vUp;\n${s.vertexShader}`.replace('#include <fog_vertex>', `#include <fog_vertex>
      vec4 wp = vec4(transformed, 1.); vec3 wn = objectNormal;
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * wn;
      #endif
      vWorldP = (modelMatrix * wp).xyz; vUp = normalize(mat3(modelMatrix) * wn).y;`)
    s.fragmentShader = `varying vec3 vWorldP; varying float vUp; ${SIMPLE_NOISE}\n${s.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = vWorldP * ${scale.toFixed(3)}; float a = fb(q * .55), b = fb(q * 3.2), e = vn(q * 11.); float stain = smoothstep(.45, .75, vn(vec3(q.x * 1.1, q.y * .16, q.z * 1.1)));
        diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.35, .5, .15)) * vec3(1.16, 1.0, .80), ${grey.toFixed(2)});
        diffuseColor.rgb *= (.62 + .62 * a) * (.78 + .44 * b) * (.90 + .2 * e) * (1. - .30 * stain);
        float m = smoothstep(.50, .68, fb(q * .38 + 9.) + vUp * .13) * ${moss.toFixed(2)}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .22, .09) * (.6 + b), m); }`)
  }
  mat.customProgramCacheKey = () => `${key}${moss}${scale}${grey}`
  return mat
}
