// People who really walk: one instanced mesh per character, with the legs and arms swung in the shader (the models
// have no skeleton). The stride follows the distance walked, so feet don't slide and scroll can drive a walk too.
//   const c = await makeCrowd([{ url, arms }], people, { height })
//   kinds may also have: beast (four legs), paint (GLSL that recolours `diffuseColor` from `vU`, the place on the body
//   from 0 to 1) and carry ([[geometry, material]] in body heights, e.g. a spear)
//   people: [{ kind, size, go(t, out) }]   go() fills out = { x, y, z, r (heading), d (metres walked), walk (0-1; below 0: paddling) }
import * as THREE from 'three'
import { loadModel } from './kit'

import type { Walker, WalkerPose } from '../../../models'

import type { SceneNode } from '../../../models'
export interface CrowdKind {
  url: string
  /** How far the arms swing. */
  arms?: number
  /** 1 = four legs. */
  beast?: number
  /** GLSL that recolours `diffuseColor`. */
  paint?: string
  carry?: [geometry: THREE.BufferGeometry, material: THREE.Material][]
  color?: THREE.ColorRepresentation
}
export interface CrowdOptions {
  height?: number
  emissive?: number
  env?: number
  shadow?: boolean
}
export interface Crowd {
  group: THREE.Group
  update: (t: number, camera?: THREE.Camera) => void
}
const GAIT = `attribute vec2 gait; uniform float arms, beast; varying vec3 vU;
  vec2 turnG(vec2 p, vec2 c, float a){ float s = sin(a), k = cos(a); p -= c; return c + vec2(p.x * k - p.y * s, p.x * s + p.y * k); }
  void stride(inout vec3 p, inout vec3 n){ vU = p;
    if (beast > .5) { // an elephant's walk: one foot after another
      float w = gait.y, fz = p.z > 0. ? 1. : -1., sx = p.x > 0. ? 1. : -1.; float ph = gait.x * .42 + (sx > 0. ? 0. : 3.14159) + (fz > 0. ? 1.5708 : 0.);
      float leg = smoothstep(.44, .30, p.y) * smoothstep(.02, .07, abs(p.x)) * step(abs(p.z), .62); float a = sin(ph) * .26 * w, lift = max(0., cos(ph)) * .35 * w * smoothstep(.20, .12, p.y) * leg;
      vec2 q = turnG(vec2(p.y, p.z), vec2(.17, p.z), -lift); q = turnG(q, vec2(.42, fz * .26), -a * leg); p.y = q.x; p.z = q.y; p.y += sin(gait.x * .84) * .006 * w; p.x += sin(gait.x * .42) * .010 * w * p.y; float head = smoothstep(.42, .75, vU.z); p.x += sin(gait.x * .42 + 1.) * .03 * head * (1. - p.y); return;
    }
    float side = smoothstep(-.018, .018, p.x) * 2. - 1.; float w = max(0., gait.y), row = max(0., -gait.y);
    float ph = gait.x + (side > 0. ? 0. : 3.14159); float a = sin(ph) * .46 * w;
    float knee = max(0., cos(ph)) * 1.0 * w + .06 * w;
    float lower = smoothstep(.30, .235, p.y), leg = smoothstep(.53, .43, p.y);
    float arm = smoothstep(.112, .140, abs(p.x)) * smoothstep(.40, .45, p.y) * smoothstep(.84, .77, p.y) * arms;
    vec2 q = vec2(p.y, p.z), m = vec2(n.y, n.z);
    q = turnG(q, vec2(.265, 0.), knee * lower); m = turnG(m, vec2(0.), knee * lower); // the shin folds back, behind the knee
    q = turnG(q, vec2(.50, 0.), -a * leg * mix(1., abs(side), step(abs(p.x), .02))); m = turnG(m, vec2(0.), -a * leg);
    q = turnG(q, vec2(.79, 0.), a * .8 * arm); m = turnG(m, vec2(0.), a * .8 * arm);
    { float ra = (.95 + sin(gait.x * 2. + (side > 0. ? 0. : .5)) * .55) * row * arm; q = turnG(q, vec2(.79, 0.), ra); m = turnG(m, vec2(0.), ra); float ben = (.16 + .14 * sin(gait.x * 2.)) * row * smoothstep(.48, .60, p.y); q = turnG(q, vec2(.52, 0.), ben); }
    p.yz = q; n.yz = m;
    p.y += (abs(cos(gait.x)) - .6) * .014 * w; p.x += sin(gait.x) * .006 * w * p.y;
    p.x += (1. - w) * sin(gait.x * .3) * .004 * p.y; // standing still, people still sway
  }`

export async function makeCrowd(
  kinds: CrowdKind[],
  people: Walker[],
  { height = 1.7, emissive = 0.2, env = 0.5, shadow = false }: CrowdOptions = {},
): Promise<Crowd> {
  const group = new THREE.Group()
  const sets = await Promise.all(
    kinds.map(async ({ url, arms = 1, beast = 0, paint = '', carry = [], color }, k) => {
      const mine = people.filter((p) => p.kind === k)
      if (!mine.length) return null
      const { scene } = await loadModel(url)
      scene.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(scene),
        H = box.max.y - box.min.y
      const toUnit = new THREE.Matrix4()
        .makeScale(1 / H, 1 / H, 1 / H)
        .multiply(new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2))
      const gait = new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 2), 2).setUsage(THREE.DynamicDrawUsage)
      const meshes: THREE.InstancedMesh[] = []
      scene.traverse((o: SceneNode) => {
        if (!o.isMesh) return
        const g = new THREE.BufferGeometry()
        for (const [name, a] of Object.entries(o.geometry.attributes)) {
          // plain floats: the files store packed integers
          const f = new Float32Array(a.count * a.itemSize)
          for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j)
          g.setAttribute(name, new THREE.BufferAttribute(f, a.itemSize))
        }
        g.setIndex(o.geometry.index)
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toUnit, o.matrixWorld))
        g.setAttribute('gait', gait)
        const m = o.material.clone()
        m.envMapIntensity = env
        if (emissive) {
          m.emissive = new THREE.Color(0xffffff)
          m.emissiveMap = m.map
          m.emissiveIntensity = emissive
        }
        m.onBeforeCompile = (s) => {
          s.uniforms.arms = { value: arms }
          s.uniforms.beast = { value: beast }
          if (paint)
            s.fragmentShader = `varying vec3 vU;\n${s.fragmentShader}`.replace(
              '#include <color_fragment>',
              `#include <color_fragment>\n${paint}`,
            )
          s.vertexShader = s.vertexShader
            .replace('#include <common>', `#include <common>\n${GAIT}`)
            .replace('#include <beginnormal_vertex>', 'vec3 walked = position; vec3 objectNormal = normal; stride(walked, objectNormal);')
            .replace('#include <begin_vertex>', 'vec3 transformed = walked;')
        }
        if (color) m.color.set(color)
        m.customProgramCacheKey = () => `crowd${paint}`
        const im = new THREE.InstancedMesh(g, m, mine.length)
        im.frustumCulled = false
        im.castShadow = im.receiveShadow = shadow
        group.add(im)
        meshes.push(im)
      })
      for (const [g, m] of carry) {
        const im = new THREE.InstancedMesh(g, m, mine.length)
        im.frustumCulled = false
        im.castShadow = shadow
        group.add(im)
        meshes.push(im)
      }
      return { mine, gait, meshes }
    }),
  )
  const o = new THREE.Object3D(),
    out: WalkerPose = { x: 0, y: 0, z: 0, r: 0, d: 0, walk: 1 }
  return {
    group,
    update(t: number, camera?: THREE.Camera) {
      for (const s of sets) {
        if (!s) continue
        s.mine.forEach((p, i) => {
          out.walk = 1
          out.y = 0
          out.lean = 0
          p.go(t, out)
          const size = (p.size || 1) * height
          o.position.set(out.x, out.y, out.z)
          o.rotation.set(0, out.r, out.lean)
          // nobody walks through the viewer
          const near =
            camera && Math.hypot(out.x - camera.position.x, out.y + size * 0.6 - camera.position.y, out.z - camera.position.z) < 4.2
          o.scale.setScalar(near ? 0.0001 : size)
          o.updateMatrix()
          s.meshes.forEach((m) => m.setMatrixAt(i, o.matrix))
          s.gait.setXY(i, ((out.d * 3.55) / size) * 1.0 + i * 1.7, out.walk)
        })
        s.gait.needsUpdate = true
        s.meshes.forEach((m) => {
          m.instanceMatrix.needsUpdate = true
        })
      }
    },
  }
}
