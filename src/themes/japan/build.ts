// Japan, built in code (1 unit ~ 1 m): roofs that sag and curl up at the corners, a five-storey pagoda, a castle
// keep, torii, Kyoto townhouses, the Golden Pavilion, an arched bridge, lanterns, trees in blossom and autumn red,
// pines, Mount Fuji, Tokyo's towers and its red tower, the bullet train and fireworks.
// Most things are one geometry with a colour per vertex (Kit), so a whole building is one draw call per material.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SIMPLE_NOISE } from '../shared/scene/stage'

const { PI, sin, cos, max, min, abs, sqrt } = Math
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export const seeded = (s: number) => () => {
  s = (s * 16807 + 11) % 2147483647
  return (s & 0xfffffff) / 0x10000000
}

// ------------------------------------------------------------------ one geometry per material, a colour per vertex
const C = new THREE.Color()
function clean(g: THREE.BufferGeometry, color: number, k = 1, surf = 0) {
  const src = g.index ? g.toNonIndexed() : g
  const n = src.attributes.position.count
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', src.attributes.position.clone())
  if (!src.attributes.normal) src.computeVertexNormals()
  out.setAttribute('normal', src.attributes.normal.clone())
  out.setAttribute('uv', src.attributes.uv ? src.attributes.uv.clone() : new THREE.BufferAttribute(new Float32Array(n * 2), 2))
  const a = new Float32Array(n * 3)
  C.set(color).multiplyScalar(k)
  for (let i = 0; i < n; i++) {
    a[i * 3] = C.r
    a[i * 3 + 1] = C.g
    a[i * 3 + 2] = C.b
  }
  out.setAttribute('color', new THREE.BufferAttribute(a, 3))
  out.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(n).fill(surf), 1))
  return out
}
// what a part is made of: drawn by the `solid` material (see dress), so they all share one draw call
const SURF: Record<string, number> = { solid: 0, wood: 1, plaster: 2, tile: 3, stone: 4, rock: 5 }
export class Kit {
  declare parts: Record<string, THREE.BufferGeometry[]>
  declare m: THREE.Matrix4

  constructor() {
    this.parts = {}
    this.m = new THREE.Matrix4()
  }
  /** Inside fn, everything is placed relative to (x, y, z), turned by ry. */
  at(x: number, y: number, z: number, ry: number, fn: () => void) {
    const was = this.m.clone()
    this.m.multiply(new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z))
    fn()
    this.m.copy(was)
    return this
  }
  add(g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, ry = 0, key = 'solid', k = 1) {
    const surf = SURF[key]
    if (surf !== undefined) key = 'solid'
    const p = clean(g, color, k, surf || 0)
    p.applyMatrix4(new THREE.Matrix4().copy(this.m).multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)))
    ;(this.parts[key] ??= []).push(p)
    return this
  }
  /** A box standing on y. */
  box(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, ry = 0, key?: string | undefined) {
    return this.add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, x, y, z, ry, key)
  }
  post(r: number, h: number, color: number, x: number, y: number, z: number, key?: string, sides = 8) {
    return this.add(new THREE.CylinderGeometry(r, r, h, sides).translate(0, h / 2, 0), color, x, y, z, 0, key)
  }
  /** { key: geometry } */
  geometries() {
    return Object.fromEntries(Object.entries(this.parts).map(([k, l]) => [k, mergeGeometries(l)]))
  }
  /** One mesh per material: mats = { solid, glow, gold, ... } */
  build(mats: Record<string, THREE.MeshStandardMaterial | THREE.MeshBasicMaterial>, { shadow = true } = {}) {
    const g = new THREE.Group()
    for (const [k, geo] of Object.entries(this.geometries())) {
      const m = new THREE.Mesh(geo, mats[k] ?? mats.solid)
      m.castShadow = m.receiveShadow = shadow && k !== 'glow'
      g.add(m)
    }
    return g
  }
}

/**
 * Surfaces drawn in the shader from where a pixel is in the world: wooden boards with grain, plaster with stains,
 * rows of round roof tiles (with real bumps), dressed stone blocks, rough rock; everything else weathers a little.
 * Patterns fade out where they get smaller than a pixel, so nothing shimmers in the distance.
 */
export function dress(m: THREE.MeshStandardMaterial, tex: { a: THREE.Texture; b: THREE.Texture }) {
  // tex.a: cedar boards | plaster | roof tiles, tex.b: fitted stone | rock | gravel (one photo per channel, mean 0.5)
  m.onBeforeCompile = (s) => {
    s.uniforms.surfA = { value: tex.a }
    s.uniforms.surfB = { value: tex.b }
    s.vertexShader = `attribute float surf; varying float vSurf; varying vec3 vSp, vSn;\n${s.vertexShader}`.replace(
      '#include <fog_vertex>',
      `#include <fog_vertex>
      vSurf = surf; vec4 sq = vec4(transformed, 1.); vec3 sn = objectNormal;
      #ifdef USE_INSTANCING
        sq = instanceMatrix * sq; sn = mat3(instanceMatrix) * sn;
      #endif
      vSp = (modelMatrix * sq).xyz; vSn = normalize(mat3(modelMatrix) * sn);`,
    )
    s.fragmentShader = `uniform sampler2D surfA, surfB; varying float vSurf; varying vec3 vSp, vSn; ${SIMPLE_NOISE}
      vec3 tri(sampler2D t, vec3 p, vec3 n, float k){ vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; return texture2D(t, p.zy * k).rgb * w.x + texture2D(t, p.xz * k).rgb * w.y + texture2D(t, p.xy * k).rgb * w.z; }\n${s.fragmentShader}`
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float S = floor(vSurf + .5); vec3 bumpW = vec3(0.); float roughK = 1.;
        vec3 sn = normalize(vSn), an = abs(sn); float fw = length(fwidth(vSp)) + 1e-4;
        float tone = .94 + .12 * fb(vSp * .5), photo = 1.;
        if (S < .5) photo = mix(1., tri(surfA, vSp, sn, .3).g * 2., .45); // everything else: a little plaster grime
        else if (S < 1.5) { photo = tri(surfA, vSp, sn, .42).r * 2.; roughK = 1.05; } // cedar boards
        else if (S < 2.5) { photo = mix(1., tri(surfA, vSp, sn, .3).g * 2., .8); tone *= mix(.84, 1., smoothstep(.3, 2.2, vSp.y)); } // plaster, splashed at the foot
        else if (S < 3.5) { // roof tiles: the photo, and rows of round tiles running down the roof that catch the light
          vec3 t = normalize(vec3(-sn.z, 0., sn.x) + vec3(1e-4, 0., 0.));
          float u = dot(vSp, t) / .34, ru = fract(u), d = 1. - smoothstep(.12, .45, fw / .34);
          photo = mix(1., tri(surfA, vSp, sn, .45).b * 2., .7) * mix(1., .72 + .5 * sin(ru * 3.14159), d * .8);
          bumpW = t * cos(ru * 3.14159) * .7 * d * step(.2, an.y); roughK = .65;
        }
        else if (S < 4.5) { photo = tri(surfB, vSp, sn, .2).r * 2.; roughK = 1.1; } // fitted stone
        else { photo = tri(surfB, vSp, sn, .5).g * 2.; roughK = 1.1; } // rock
        diffuseColor.rgb *= tone * clamp(photo, .2, 1.8);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(bumpW, 0.)).xyz);',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * roughK, .05, 1.);',
      )
  }
  m.customProgramCacheKey = () => 'jp-dress'
  return m
}

// ------------------------------------------------------------------ the roof: sagging slopes, corners curling up
/** w, d: half the size at the eaves; h: up to the ridge; gable: the ridge runs the whole width. Open underneath. */
export function roof(w: number, d: number, h: number, { lift = h * 0.35, sag = 1.6, gable = false, seg = 12 } = {}) {
  const rx = gable ? w : max(0, w - d)
  const E = [V(-w, 0, d), V(w, 0, d), V(w, 0, -d), V(-w, 0, -d)]
  const R = [V(-rx, h, 0), V(rx, h, 0), V(rx, h, 0), V(-rx, h, 0)]
  const pos = []
  const P = (i: number, u: number, s: number) => {
    const a = E[i],
      b = E[(i + 1) % 4],
      ra = R[i],
      rb = R[(i + 1) % 4]
    const e = V().lerpVectors(a, b, u),
      r = V().lerpVectors(ra, rb, u)
    const p = V().lerpVectors(e, r, s)
    const corner = abs(2 * u - 1) ** 5
    p.y = h * s ** sag + lift * (1 - s) ** 2.2 * corner
    return p
  }
  for (let i = 0; i < 4; i++) {
    if (gable && i % 2) {
      // the gable ends: a wall triangle under the ridge
      const a = E[i],
        b = E[(i + 1) % 4],
        top = R[i].clone()
      pos.push(a.x, 0, a.z, b.x, 0, b.z, top.x, h, top.z)
      continue
    }
    const nu = seg,
      ns = max(3, seg >> 1)
    for (let j = 0; j < nu; j++)
      for (let k = 0; k < ns; k++) {
        const p00 = P(i, j / nu, k / ns),
          p10 = P(i, (j + 1) / nu, k / ns),
          p01 = P(i, j / nu, (k + 1) / ns),
          p11 = P(i, (j + 1) / nu, (k + 1) / ns)
        pos.push(...p00, ...p10, ...p11, ...p00, ...p11, ...p01)
      }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}
// tiles: a ridge beam along the top
const ridgeBeam = (len: number, r = 0.35) => new THREE.CylinderGeometry(r, r, len, 6).rotateZ(PI / 2)

// ------------------------------------------------------------------ buildings
const RED = 0xb3362b,
  DARK = 0x2b2d31,
  WHITE = 0xece6d8,
  WOOD = 0x3b2618,
  STONE = 0x8d877a,
  GOLD = 0xd8a93c

/** Five-storey pagoda (Chureito), about 36 m with its spire. */
export function pagoda() {
  const k = new Kit()
  k.box(15, 1.4, 15, STONE, 0, 0, 0, 0, 'stone')
  for (let i = 0; i < 3; i++) k.box(4, 0.45, 1.2, STONE, 0, i * 0.45, 7.5 + (3 - i) * 1.1, 0, 'stone') // steps up to it
  let y = 1.4
  for (let i = 0; i < 5; i++) {
    const w = 9 - i * 1.15,
      h = i ? 3 : 4
    k.box(w, h, w, RED, 0, y, 0, 0, 'wood')
    for (let a = 0; a < 4; a++)
      k.at(0, y, 0, (a * PI) / 2, () => {
        k.box(w * 0.34, h * 0.66, 0.14, WOOD, 0, 0.1, w / 2, 0, 'wood')
        for (let j = 0; j < 7; j++) k.box(0.06, h * 0.6, 0.05, 0xc9a24a, (j - 3) * w * 0.045, 0.2, w / 2 + 0.09) // studs on the door
        k.box(w + 0.1, 0.3, 0.16, WHITE, 0, h - 0.55, w / 2 + 0.01)
        for (const s of [-1, 1]) {
          k.box(0.3, h, 0.3, WOOD, s * (w / 2 - 0.1), 0, w / 2 + 0.02, 0, 'wood')
          k.box(w * 0.22, h * 0.4, 0.08, 0xe8dcc0, s * w * 0.3, h * 0.25, w / 2 + 0.03)
        } // windows
        // brackets under the eaves (tokyo), and the railing of the balcony
        for (let j = 0; j < 5; j++) k.box(0.5, 0.35, 1.4, 0x7a2a22, (j - 2) * w * 0.22, h + 0.1, w / 2 + 0.6, 0, 'wood')
        if (i) {
          k.box(w + 1.4, 0.08, 0.08, 0x7a2a22, 0, 0.9, w / 2 + 0.68)
          for (let j = 0; j < 9; j++) k.box(0.07, 0.9, 0.07, 0x7a2a22, ((j - 4) * (w + 1.2)) / 8, 0, w / 2 + 0.68)
        }
      })
    k.box(w + 1, 0.7, w + 1, 0x7a2a22, 0, y + h, 0, 0, 'wood')
    if (i) k.box(w + 1.5, 0.12, w + 1.5, 0x5a2a20, 0, y - 0.05, 0, 0, 'wood') // the balcony floor
    const r = w / 2 + 2.7
    k.add(roof(r, r, 2.1, { lift: 1.1 }), DARK, 0, y + h + 0.55, 0, 0, 'tile')
    // little bells on the corners
    for (const [sx, sz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      k.add(new THREE.ConeGeometry(0.18, 0.4, 6), GOLD, sx * (r - 0.1), y + h + 0.55 + 0.6, sz * (r - 0.1), 0, 'gold')
    y += h + 1.7
  }
  k.post(0.22, 10, GOLD, 0, y - 0.6, 0)
  for (let i = 0; i < 9; i++) k.add(new THREE.TorusGeometry(0.62 - i * 0.03, 0.09, 6, 16).rotateX(PI / 2), GOLD, 0, y + 1.6 + i * 0.75, 0)
  k.add(new THREE.SphereGeometry(0.45, 10, 8), GOLD, 0, y + 9.6, 0)
  return k
}

/** Torii, `h` tall (vermilion with a black top beam). Facing z. */
export function torii(h = 6, { color = 0xd2381f, top = 0x161616, kit = new Kit(), x = 0, y = 0, z = 0, ry = 0 } = {}) {
  const w = h * 0.74,
    r = h * 0.05
  kit.at(x, y, z, ry, () => {
    for (const s of [-1, 1]) {
      kit.add(new THREE.CylinderGeometry(r, r * 1.15, h, 10).translate(0, h / 2, 0).rotateZ(-s * 0.03), color, (s * w) / 2, 0, 0)
      kit.add(new THREE.CylinderGeometry(r * 1.5, r * 1.6, h * 0.08, 10).translate(0, h * 0.04, 0), top, (s * w) / 2, 0, 0)
    }
    const beam = (len: number, t: number, d: number, up: number) => {
      const g = new THREE.BoxGeometry(len, t, d, 16, 1, 1)
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + up * (abs(p.getX(i)) / (len / 2)) ** 2.4)
      return g
    }
    kit.add(beam(w * 1.5, h * 0.07, r * 2.6, h * 0.06), top, 0, h * 1.02, 0)
    kit.add(beam(w * 1.38, h * 0.055, r * 2.2, h * 0.035), color, 0, h * 0.955, 0)
    kit.add(new THREE.BoxGeometry(w * 1.2, h * 0.05, r * 1.7), color, 0, h * 0.8, 0)
    kit.add(new THREE.BoxGeometry(r * 1.4, h * 0.13, r * 1.2), color, 0, h * 0.875, 0)
  })
  return kit
}

/** Castle keep in the style of Himeji: a curved stone base, five white storeys, layered grey roofs with gables. */
export function castle() {
  const k = new Kit()
  // stone base, its walls curving out at the foot (musha-gaeshi)
  const prof: THREE.Vector2[] = []
  for (let i = 0; i <= 8; i++) {
    const t = i / 8
    prof.push(new THREE.Vector2(1 - 0.22 * (1 - (1 - t) ** 2.2), t))
  }
  const base = new THREE.LatheGeometry(prof, 4).rotateY(PI / 4).scale(26, 13, 20)
  k.add(base, 0x9a9387, 0, 0, 0, 0, 'stone')
  const tiers = [
    [30, 21, 6.2],
    [26, 18, 5.4],
    [21.5, 15, 5],
    [17, 12, 4.6],
    [12, 9, 4.6],
  ]
  let y = 13
  tiers.forEach(([w, d, h], i) => {
    k.box(w, h, d, WHITE, 0, y, 0, 0, 'plaster')
    // windows and dark lower panels
    for (const [ry, len, off] of [
      [0, w, d / 2],
      [PI, w, d / 2],
      [PI / 2, d, w / 2],
      [-PI / 2, d, w / 2],
    ])
      k.at(0, y, 0, ry, () => {
        const n = Math.floor(len / 3.4)
        for (let j = 0; j < n; j++) {
          const wx = (j - (n - 1) / 2) * 3.4
          k.box(1.2, 1.1, 0.1, 0x1d1f22, wx, h * 0.45, off + 0.02)
          for (let b = 0; b < 4; b++) k.box(0.06, 1.1, 0.06, 0x2a2c30, wx - 0.45 + b * 0.3, h * 0.45, off + 0.08)
        } // windows with bars
        k.box(len + 0.05, 0.5, 0.1, 0x55565a, 0, 0, off + 0.03)
        k.box(len + 0.05, h * 0.18, 0.08, 0x3a3c40, 0, 0.5, off + 0.04, 0, 'wood') // dark boards at the foot of each storey
      })
    const top = i === tiers.length - 1
    const rw = w / 2 + 2.4,
      rd = d / 2 + 2.4
    k.add(roof(rw, rd, top ? 5 : 3.2, { lift: 1.6, gable: false }), 0x434b55, 0, y + h, 0, 0, 'tile')
    if (top) {
      k.add(ridgeBeam(rw * 2 - rd * 2 + 1), 0x2e333a, 0, y + h + 5, 0)
      for (const s of [-1, 1])
        k.add(new THREE.ConeGeometry(0.6, 2.2, 6).rotateZ(s * 0.6), GOLD, s * (rw - rd + 0.4), y + h + 6, 0, 0, 'gold')
    }
    // gables (chidori-hafu) on the long sides
    if (i < 4)
      for (const s of [-1, 1]) {
        k.add(roof(3.6, 2.8, 3.4, { gable: true, lift: 0.6 }).rotateY(PI / 2), 0x434b55, 0, y + h * 0.7, s * (d / 2 + 0.6), 0, 'tile')
      }
    if (i === 2)
      for (const s of [-1, 1]) k.add(roof(4, 3, 3.6, { gable: true, lift: 0.8 }), 0x434b55, s * (w / 2 + 0.4), y + h * 0.6, 0, 0, 'tile') // more gables, on the ends
    y += h + (top ? 0 : 1.4)
  })
  // a smaller tower beside it
  k.at(-24, 0, 6, 0, () => {
    k.add(new THREE.LatheGeometry(prof, 4).rotateY(PI / 4).scale(11, 9, 10), 0x9a9387, 0, 0, 0, 0, 'stone')
    k.box(13, 4.6, 11, WHITE, 0, 9, 0, 0, 'plaster')
    k.add(roof(8.6, 7.6, 3.4, { lift: 1.2 }), 0x434b55, 0, 13.6, 0, 0, 'tile')
    k.box(9, 4, 7.5, WHITE, 0, 15.4, 0, 0, 'plaster')
    k.add(roof(6.6, 5.6, 3, { lift: 1 }), 0x434b55, 0, 19.4, 0, 0, 'tile')
  })
  // a corridor tower (watari-yagura) joining them
  k.at(-14, 0, 6, 0, () => {
    k.add(new THREE.BoxGeometry(10, 9, 7).translate(0, 4.5, 0), 0x9a9387, 0, 0, 0, 0, 'stone')
    k.box(10, 3.6, 6, WHITE, 0, 9, 0, 0, 'plaster')
    k.add(roof(6.2, 4.2, 2.4, { lift: 0.8 }), 0x434b55, 0, 12.6, 0, 0, 'tile')
  })
  return k
}

/** A Kyoto townhouse (machiya): dark wooden lattice below, plaster and slit windows above, two roofs. Street = +z. */
export function machiya(k: Kit, x: number, z: number, ry: number, w: number, R: () => number, light: boolean) {
  k.at(x, 0, z, ry, () => {
    const d = 11,
      wood = R() < 0.5 ? 0x3a2516 : 0x2c1c12
    k.box(w, 3.4, d, wood, 0, 0, 0, 0, 'wood')
    k.box(w + 0.1, 0.35, d + 0.1, 0x6e6a62, 0, 0, 0, 0, 'stone') // the stone footing
    for (let i = 0; i < Math.floor(w / 0.32); i++) k.box(0.09, 2.4, 0.12, 0x5a3c26, -w / 2 + 0.25 + i * 0.32, 0.35, d / 2 + 0.06, 0, 'wood') // the lattice (koshi)
    k.box(w * 0.32, 2.2, 0.06, 0x1a120c, w * 0.28, 0.35, d / 2 + 0.07) // the doorway
    const cloth = R() < 0.5 ? 0x1f3b66 : 0x6b1f22
    for (let i = 0; i < 3; i++) k.box(w * 0.1, 1.1, 0.04, cloth, w * 0.28 + (i - 1) * w * 0.105, 1.45, d / 2 + 0.18) // noren curtain, split in three
    k.box(w * 0.34, 0.06, 0.06, 0x2a1a10, w * 0.28, 2.58, d / 2 + 0.2)
    // inuyarai: the curved bamboo fence that keeps dogs and rain off the wall
    for (let i = 0; i < Math.floor((w * 0.55) / 0.14); i++) {
      const g = new THREE.TorusGeometry(0.62, 0.025, 3, 8, PI / 2).rotateY(-PI / 2)
      k.add(g, 0x9a7a48, -w * 0.18 - w * 0.275 + i * 0.14, 0.1, d / 2 + 0.02)
    } // inuyarai: a curved fence of bamboo slats
    k.add(roof(w / 2 + 0.2, 1.3, 0.9, { gable: true, lift: 0.1, sag: 1.1 }).translate(0, 0, 0), 0x3b3e44, 0, 3.4, d / 2 - 0.4, 0, 'tile') // eave between floors
    k.box(w, 2.6, d - 1.5, R() < 0.3 ? 0xd8cdb5 : 0xe6dcc6, 0, 3.4, -0.6, 0, 'plaster')
    k.box(w * 0.6, 0.9, 0.1, 0x3a2516, 0, 4.5, d / 2 - 1.3) // mushiko-mado (slit window)
    for (let i = 0; i < 9; i++) k.box(0.08, 0.9, 0.06, 0xd8cdb5, -w * 0.27 + i * w * 0.0675, 4.5, d / 2 - 1.22, 0, 'plaster')
    for (const s of [-1, 1]) k.box(0.3, 2.6, 0.3, wood, s * (w / 2 - 0.15), 3.4, d / 2 - 1.3, 0, 'wood') // posts
    k.add(roof(w / 2 + 0.4, d / 2 + 0.6, 2.4, { gable: true, lift: 0.15, sag: 1.2 }), 0x34373d, 0, 6, -0.6, 0, 'tile') // ridge along the street
    k.add(ridgeBeam(w + 0.6, 0.22), 0x2a2c30, 0, 8.4, -0.6)
    if (R() < 0.5) k.box(1.1, 0.5, 0.08, 0x2a1a10, -w * 0.3, 2.9, d / 2 + 0.3, 0, 'wood') // a wooden shop sign
    // a lantern by the door
    k.add(new THREE.CapsuleGeometry(0.28, 0.4, 4, 10), light ? 0xffe2b0 : 0xffb45a, -w * 0.2, 2.6, d / 2 + 0.5, 0, 'glow')
  })
}

/** The Golden Pavilion (Kinkaku-ji) over its pond: two gold storeys over a wooden one, a phoenix on top. */
export function pavilion() {
  const k = new Kit()
  k.box(19, 0.8, 15, STONE, 0, -0.3, 0, 0, 'stone')
  k.box(17, 4, 13, 0xcfc5ae, 0, 0.5, 0, 0, 'plaster')
  for (let i = 0; i < 9; i++) {
    k.box(0.4, 4, 0.4, WOOD, -8 + i * 2, 0.5, 6.4, 0, 'wood')
    if (i < 8) k.box(1.4, 2.6, 0.06, 0xe8dcc0, -7 + i * 2, 1.2, 6.42)
  } // posts, shoji between
  k.box(19, 0.25, 3, WOOD, 0, 0.5, 7.6, 0, 'wood') // the veranda over the water
  k.add(roof(10, 8, 1.4, { lift: 0.7, sag: 1.2 }), 0x5a4a32, 0, 4.5, 0, 0, 'wood')
  k.box(15, 3.6, 11, GOLD, 0, 5.4, 0, 0, 'gold')
  k.box(16, 0.3, 12, GOLD, 0, 5.4, 0, 0, 'gold') // its balcony
  for (let i = 0; i < 4; i++) k.box(2, 2.2, 0.1, 0x6a4e1a, -4.5 + i * 3, 6, 5.52) // dark windows in the gold
  k.add(roof(9.4, 7.4, 1.4, { lift: 0.8, sag: 1.2 }), 0x4e3d27, 0, 9, 0, 0, 'wood')
  k.box(9, 3.4, 9, GOLD, 0, 9.9, 0, 0, 'gold')
  for (const s of [-1, 1]) k.box(1.6, 1.8, 0.1, 0x6a4e1a, s * 2, 10.6, 4.52) // bell-shaped windows (kato-mado)
  k.add(roof(7.4, 7.4, 3.4, { lift: 1.1 }), 0x4a3a26, 0, 13.3, 0, 0, 'wood')
  k.add(new THREE.ConeGeometry(0.5, 1.6, 6), GOLD, 0, 17.3, 0, 0, 'gold')
  k.add(new THREE.SphereGeometry(0.4, 8, 6).scale(1.6, 0.8, 0.6), GOLD, 0, 18.2, 0, 0, 'gold') // the phoenix
  return k
}

/** A drum bridge (taiko-bashi), `L` long, arching over water. Along x. */
export function bridge(L = 18, rise = 3.2, w = 3) {
  const k = new Kit(),
    n = 24,
    y = (t: number) => rise * (1 - (2 * t - 1) ** 2)
  for (let i = 0; i < n; i++) {
    const t0 = i / n,
      t1 = (i + 1) / n,
      x0 = (t0 - 0.5) * L,
      x1 = (t1 - 0.5) * L,
      y0 = y(t0),
      y1 = y(t1)
    const len = Math.hypot(x1 - x0, y1 - y0),
      a = Math.atan2(y1 - y0, x1 - x0)
    k.add(new THREE.BoxGeometry(len + 0.05, 0.35, w).rotateZ(a), 0x6a4a32, (x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 'wood')
    for (const s of [-1, 1])
      k.add(new THREE.BoxGeometry(len + 0.05, 0.14, 0.16).rotateZ(a), RED, (x0 + x1) / 2, (y0 + y1) / 2 + 1, s * (w / 2 - 0.1))
    if (i % 3 === 0) for (const s of [-1, 1]) k.post(0.09, 1.05, RED, x0, y0, s * (w / 2 - 0.1))
  }
  for (const s of [-1, 1]) for (const e of [-1, 1]) k.post(0.18, 2.6, RED, e * L * 0.3, -1.4, s * (w / 2 - 0.2))
  return k
}

/** A stone lantern (toro), ~2.4 m, with a light inside. */
export function stoneLantern(k: Kit, x: number, y: number, z: number, s = 1, light: boolean) {
  k.at(x, y, z, 0, () => {
    k.add(new THREE.CylinderGeometry(0.45 * s, 0.55 * s, 0.25 * s, 6).translate(0, 0.12 * s, 0), STONE, 0, 0, 0, 0, 'rock')
    k.add(new THREE.CylinderGeometry(0.14 * s, 0.18 * s, 1 * s, 6).translate(0, 0.75 * s, 0), STONE, 0, 0, 0, 0, 'rock')
    k.add(new THREE.CylinderGeometry(0.42 * s, 0.32 * s, 0.18 * s, 6).translate(0, 1.33 * s, 0), STONE, 0, 0, 0, 0, 'rock')
    k.add(new THREE.BoxGeometry(0.36 * s, 0.38 * s, 0.36 * s).translate(0, 1.6 * s, 0), light ? 0xffe8c0 : 0xffc070, 0, 0, 0, 0, 'glow')
    for (const [px, pz] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      k.add(new THREE.BoxGeometry(0.08 * s, 0.4 * s, 0.08 * s).translate(px * 0.2 * s, 1.6 * s, pz * 0.2 * s), STONE, 0, 0, 0, 0, 'rock')
    k.add(new THREE.ConeGeometry(0.62 * s, 0.42 * s, 6).translate(0, 2.0 * s, 0), STONE, 0, 0, 0, 0, 'rock')
    k.add(new THREE.SphereGeometry(0.1 * s, 6, 5).translate(0, 2.27 * s, 0), STONE, 0, 0, 0, 0, 'rock')
  })
}

/** A small wooden boat, ~6 m. */
export function boat() {
  const g = new THREE.CylinderGeometry(1, 1, 6, 14, 1, true, PI * 0.5, PI)
    .rotateZ(PI / 2)
    .rotateY(PI / 2)
    .scale(1.1, 0.55, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) / 3
    p.setX(i, p.getX(i) * (1 - z * z * 0.75))
    p.setY(i, p.getY(i) + z * z * 0.35)
  }
  g.computeVertexNormals()
  const k = new Kit()
  k.add(g, 0x6b4a2e, 0, 0, 0, 0, 'wood')
  k.box(1.6, 0.08, 0.3, 0x4a3220, 0, -0.1, 0.8, 0, 'wood')
  k.add(new THREE.CylinderGeometry(0.03, 0.03, 4.2, 5).rotateX(1.2), 0x4a3220, 0.5, 0.6, -1.6)
  return k
}

/** Mount Fuji: a cone that steepens toward the crater, snow running down the ravines. H tall, R at the foot. */
export function fuji(H = 1100, R = 3000) {
  const r = (y: number) => {
    const u = 1 - min(1, max(0, y / H))
    return R * 0.06 + (R - R * 0.06) * (0.55 * u + 0.45 * u * u * u)
  }
  // gullies running down from the crater: many of them, wandering a little, deepest on the upper slopes
  const G = seeded(77),
    cuts = Array.from({ length: 70 }, () => ({
      a: G() * PI * 2,
      w: 0.012 + G() * 0.03,
      d: 0.4 + G() * 0.6,
      wob: G() * 6,
      top: 0.75 + G() * 0.22,
    }))
  const gully = (a: number, y: number) => {
    const t = y / H
    let g = 0
    for (const c of cuts) {
      if (t > c.top) continue
      let da = a - c.a - sin(t * 5 + c.wob) * 0.04
      da = Math.atan2(sin(da), cos(da))
      g += c.d * Math.exp(-(da * da) / (c.w * c.w)) * smoothstep01((c.top - t) / 0.25)
    }
    return Math.min(g, 1.2)
  }
  const rings = 72,
    segs = 360,
    pts = []
  for (let i = 0; i <= rings; i++) pts.push(new THREE.Vector2(r((H * i) / rings), (H * i) / rings))
  pts.push(new THREE.Vector2(R * 0.035, H * 0.985))
  const rock = new THREE.LatheGeometry(pts, segs)
  const p = rock.attributes.position,
    col = new Float32Array(p.count * 3),
    c = new THREE.Color()
  const forest = new THREE.Color(0x2c3a2a),
    ash = new THREE.Color(0x6a5a52),
    lava = new THREE.Color(0x4a3c3a),
    scree = new THREE.Color(0x8a8078)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = p.getY(i),
      a = Math.atan2(z, x),
      t = y / H
    const g = gully(a, y),
      lumps = 0.006 * sin(a * 23) + 0.004 * sin(a * 57 + 1) + 0.003 * sin(a * 131 + t * 9)
    const k = 1 + lumps * (1 - t) - g * 0.012 * (0.3 + t)
    p.setXYZ(i, x * k, y, z * k)
    // forest low down, then bare ash, darker lava in the gullies, pale scree near the top
    c.copy(forest)
      .lerp(ash, smoothstep01((t - 0.18) / 0.2))
      .lerp(scree, smoothstep01((t - 0.7) / 0.2) * 0.6)
      .lerp(lava, Math.min(1, g * 0.9))
    c.multiplyScalar(0.85 + 0.3 * ((sin(a * 211 + t * 40) + 1) / 2) * (1 - g * 0.4))
    col.set([c.r, c.g, c.b], i * 3)
  }
  rock.setAttribute('color', new THREE.BufferAttribute(col, 3))
  rock.computeVertexNormals()
  const from = H * 0.58,
    sp = []
  for (let i = 0; i <= 30; i++) {
    const y = from + ((H - from) * i) / 30
    sp.push(new THREE.Vector2(r(y) * 1.004, y))
  }
  const snow = new THREE.LatheGeometry(sp, 360)
  const q = snow.attributes.position
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i),
      z = q.getZ(i),
      a = Math.atan2(z, x)
    let y = q.getY(i)
    const k = 1 - min(1, (y - from) / ((H - from) * 0.5))
    const g = gully(a, y)
    // the snow reaches further down in the gullies, in long fingers
    if (k > 0) y -= ((0.5 + 0.5 * sin(a * 17 + sin(a * 6) * 2)) ** 3 * H * 0.2 + sin(a * 41) * H * 0.012) * k - g * H * 0.09 * k
    const rr = r(y) * 1.004 * (1 - g * 0.012 * (0.3 + y / H))
    q.setXYZ(i, cos(a) * rr, y, sin(a) * rr)
  }
  snow.computeVertexNormals()
  return { rock, snow }
}
const smoothstep01 = (x: number) => {
  const t = min(1, max(0, x))
  return t * t * (3 - 2 * t)
}
/** Distant-mountain light: a strong sun side and shadow side, so the shape reads from far away. */
export function mountainLight(m: THREE.MeshLambertMaterial, sun: { value: THREE.Vector3 }) {
  m.onBeforeCompile = (s) => {
    s.uniforms.sunDir = sun
    s.vertexShader = `varying vec3 vMn;\n${s.vertexShader}`.replace(
      '#include <beginnormal_vertex>',
      '#include <beginnormal_vertex>\n vMn = normalize(mat3(modelMatrix) * objectNormal);',
    )
    s.fragmentShader = `uniform vec3 sunDir; varying vec3 vMn;\n${s.fragmentShader}`.replace(
      '#include <opaque_fragment>',
      `float sunK = smoothstep(-.25, .65, dot(normalize(vMn), sunDir));
      outgoingLight *= mix(.62, 1.3, sunK) * (.8 + .3 * max(vMn.y, 0.));
      #include <opaque_fragment>`,
    )
  }
  m.customProgramCacheKey = () => 'jp-mountain'
  return m
}

// ------------------------------------------------------------------ trees: bark + cards of blossom, maple or pine
// one picture: blossom | maple / bark | pine
const CELL: Record<string, number[]> = { blossom: [0, 0.5], maple: [0.5, 0.5], bark: [0, 0], pine: [0.5, 0] }
let sheet = null
function drawSheet() {
  const S = 1024,
    h = S / 2,
    c = document.createElement('canvas')
  c.width = c.height = S
  const x = c.getContext('2d')!,
    R = seeded(31)
  const inCell = (ox: number, oy: number, fn: () => void) => {
    x.save()
    x.beginPath()
    x.rect(ox + 4, oy + 4, h - 8, h - 8)
    x.clip()
    fn()
    x.restore()
  }
  const twigs = (ox: number, oy: number, col: string) => {
    x.strokeStyle = col
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2 + R()
      x.lineWidth = 5
      x.beginPath()
      x.moveTo(ox + h / 2, oy + h / 2)
      x.quadraticCurveTo(
        ox + h / 2 + cos(a) * h * 0.18,
        oy + h / 2 + sin(a) * h * 0.18,
        ox + h / 2 + cos(a + 0.3) * h * 0.42,
        oy + h / 2 + sin(a + 0.3) * h * 0.42,
      )
      x.stroke()
    }
  }
  // sakura: clusters of five-petalled flowers
  inCell(0, 0, () => {
    twigs(0, 0, '#3d2a26')
    for (let i = 0; i < 260; i++) {
      const a = R() * PI * 2,
        r = h * 0.42 * sqrt(R()),
        cx = h / 2 + cos(a) * r,
        cy = h / 2 + sin(a) * r,
        s = 9 + R() * 9,
        l = 82 + R() * 14,
        rot = R() * PI
      x.fillStyle = `hsl(${340 + R() * 16} ${55 + R() * 30}% ${l}%)`
      for (let p = 0; p < 5; p++) {
        const q = rot + (p / 5) * PI * 2
        x.beginPath()
        x.ellipse(cx + cos(q) * s * 0.55, cy + sin(q) * s * 0.55, s * 0.55, s * 0.36, q, 0, PI * 2)
        x.fill()
      }
      x.fillStyle = `hsl(338 70% ${50 + R() * 15}%)`
      x.beginPath()
      x.arc(cx, cy, s * 0.22, 0, PI * 2)
      x.fill()
    }
  })
  // momiji: star-shaped leaves, red to orange
  inCell(h, 0, () => {
    twigs(h, 0, '#3a2417')
    for (let i = 0; i < 170; i++) {
      const a = R() * PI * 2,
        r = h * 0.42 * sqrt(R()),
        cx = h + h / 2 + cos(a) * r,
        cy = h / 2 + sin(a) * r,
        s = 16 + R() * 12,
        rot = R() * PI * 2
      const deep = i / 170,
        gold = R() < 0.16 // the leaves underneath are darker, a few have turned gold
      x.fillStyle = gold
        ? `hsl(${32 + R() * 14} ${62 + R() * 16}% ${34 + deep * 18}%)`
        : `hsl(${2 + R() * 22} ${58 + R() * 20}% ${22 + deep * 24 + R() * 8}%)`
      x.beginPath()
      for (let p = 0; p <= 14; p++) {
        const q = rot + (p / 14) * PI * 2,
          rr = p % 2 ? s * 0.34 : s * (p % 4 ? 1 : 0.8)
        p ? x.lineTo(cx + cos(q) * rr, cy + sin(q) * rr) : x.moveTo(cx + cos(q) * rr, cy + sin(q) * rr)
      }
      x.fill()
    }
  })
  // bark
  const id = x.createImageData(h, h)
  const no = (a: number, b: number) => {
    const s = sin(a * 12.9898 + b * 78.233) * 43758.5453
    return s - Math.floor(s)
  }
  const sm = (a: number, b: number) => {
    const i = Math.floor(a),
      j = Math.floor(b),
      f = a - i,
      g = b - j,
      u = f * f * (3 - 2 * f),
      w = g * g * (3 - 2 * g)
    return (no(i, j) * (1 - u) + no(i + 1, j) * u) * (1 - w) + (no(i, j + 1) * (1 - u) + no(i + 1, j + 1) * u) * w
  }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < h; i++) {
      const n = sm(i / 9 + 3 * sm(i / 50, j / 60), j / 56) * 0.5 + sm(i / 3, j / 20) * 0.25 + sm(i / 40, j / 40) * 0.3,
        l = 38 + n * 92,
        k = (j * h + i) * 4
      id.data.set([l * 0.98, l * 0.87, l * 0.78, 255], k)
    } // furrowed bark
  x.putImageData(id, 0, h)
  // pine: tufts of needles
  inCell(h, h, () => {
    twigs(h, h, '#2e2418')
    for (let i = 0; i < 120; i++) {
      const a = R() * PI * 2,
        r = h * 0.4 * sqrt(R()),
        cx = h + h / 2 + cos(a) * r,
        cy = h + h / 2 + sin(a) * r
      x.strokeStyle = `hsl(${105 + R() * 30} ${30 + R() * 20}% ${16 + R() * 18}%)`
      x.lineWidth = 2.2
      for (let p = 0; p < 16; p++) {
        const q = (p / 16) * PI * 2 + R() * 0.2,
          L = 18 + R() * 16
        x.beginPath()
        x.moveTo(cx, cy)
        x.lineTo(cx + cos(q) * L, cy + sin(q) * L)
        x.stroke()
      }
    }
  })
  const all = x.getImageData(0, 0, S, S),
    d = all.data
  for (let k = 0; k < d.length; k += 4)
    if (d[k + 3] < 8) {
      d[k] = 140
      d[k + 1] = 90
      d[k + 2] = 100
    }
  x.putImageData(all, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
/** The material of every tree: leaves let light through, and sway. */
export function treeMaterial(time: { value: number }) {
  sheet ??= drawSheet()
  const m = new THREE.MeshLambertMaterial({ map: sheet, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true })
  m.onBeforeCompile = (s) => {
    s.uniforms.wTime = time
    s.vertexShader = `uniform float wTime;\n${s.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      { vec3 o = vec3(0.);
      #ifdef USE_INSTANCING
        o = instanceMatrix[3].xyz;
      #endif
      float w = smoothstep(.25, .9, position.y) * step(.001, uv.y - .5); transformed.x += sin(wTime * 1.2 + o.x * .2 + position.y * 3.) * .012 * w; transformed.z += cos(wTime + o.z * .2 + position.x * 3.) * .012 * w; }`,
    )
  }
  // light comes through the leaves, and both sides of one are lit alike
  const was = m.onBeforeCompile
  m.onBeforeCompile = (s, renderer) => {
    was(s, renderer)
    s.vertexShader = s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = step(.4999, max(uv.x, uv.y));')
      .replace('uniform float wTime;', 'uniform float wTime; varying float vLeaf;')
    s.fragmentShader = `varying float vLeaf;\n${s.fragmentShader}`
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vLeaf > .5) normal = normalize(vNormal);')
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight += diffuseColor.rgb * step(.5, vLeaf) * .1 * directLight.color * max(0., .3 + .7 * dot(-directLight.direction, normalize(vViewPosition)));\n#include <opaque_fragment>',
      )
  }
  m.customProgramCacheKey = () => 'jp-tree'
  return m
}
/** A tree about 1 unit tall: 'sakura' (wide and low), 'maple' (round) or 'pine' (leaning, flat pads). */
export function tree(kind: string, seed: number = 1) {
  const R = seeded(seed * 733 + 5),
    pos: number[] = [],
    nor: number[] = [],
    uv: number[] = [],
    col: number[] = []
  // a limb bends a little on its way, and widens where it leaves the trunk or the ground
  const limb = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, { flare = 0.25, bend = 0.06, sides = 7, steps = 4 } = {}) => {
    const L = a.distanceTo(b),
      mid = V()
        .lerpVectors(a, b, 0.5)
        .add(V((R() - 0.5) * L * bend * 2, R() * L * bend, (R() - 0.5) * L * bend * 2)),
      path = new THREE.QuadraticBezierCurve3(a, mid, b)
    const g = new THREE.TubeGeometry(path, steps, 1, sides),
      q = g.attributes.position,
      c = V()
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        w = (r0 + (r1 - r0) * t) * (1 + flare * (1 - t) ** 6)
      path.getPointAt(t, c)
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j
        q.setXYZ(k, c.x + (q.getX(k) - c.x) * w, c.y + (q.getY(k) - c.y) * w, c.z + (q.getZ(k) - c.z) * w)
      }
    }
    const n = g.toNonIndexed(),
      p = n.attributes.position,
      m = n.attributes.normal,
      t = n.attributes.uv
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      nor.push(m.getX(i), m.getY(i), m.getZ(i))
      uv.push(0.01 + t.getY(i) * 0.47, 0.01 + min(1, t.getX(i) * min(1, L * 1.6)) * 0.47)
      col.push(1, 1, 1)
    }
  }
  // a card of leaves at p, lit as if it faced n but turned a little its own way, so no crown shows its scales
  const card = (p: THREE.Vector3, n: THREE.Vector3, s: number, cell: string, k: number, loose = 0.9) => {
    const [u0, v0] = CELL[cell],
      f = V((R() - 0.5) * loose, (R() - 0.5) * loose, (R() - 0.5) * loose)
        .add(n)
        .normalize()
    const t = V(0, 1, 0).cross(f)
    if (t.lengthSq() < 1e-4) t.set(1, 0, 0)
    t.normalize()
    const b = V().crossVectors(f, t),
      rot = R() * PI
    const a1 = t
        .clone()
        .multiplyScalar(cos(rot))
        .addScaledVector(b, sin(rot))
        .multiplyScalar(s / 2),
      a2 = t
        .clone()
        .multiplyScalar(-sin(rot))
        .addScaledVector(b, cos(rot))
        .multiplyScalar(s / 2)
    const c = [p.clone().sub(a1).sub(a2), p.clone().add(a1).sub(a2), p.clone().add(a1).add(a2), p.clone().sub(a1).add(a2)]
    const U = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(c[i].x, c[i].y, c[i].z)
      nor.push(n.x, n.y, n.z)
      uv.push(u0 + U[i][0] * 0.5, v0 + U[i][1] * 0.5)
      col.push(k, k, k)
    }
  }
  if (kind === 'pine') {
    const lean = (R() - 0.5) * 0.5,
      top = V(lean, 0.85, (R() - 0.5) * 0.2),
      mid = V(lean * 0.35, 0.45, 0)
    limb(V(0, -0.02, 0), mid, 0.036, 0.026, { flare: 0.7, bend: 0.05 })
    limb(mid, top, 0.026, 0.008, { flare: 0, bend: 0.08 })
    for (let i = 0; i < 9; i++) {
      const t = 0.34 + i * 0.083,
        a = i * 2.4 + R() * 0.8,
        r = (0.3 - i * 0.022) * (0.75 + R() * 0.45),
        base = V().lerpVectors(V(), top, t),
        c = V(base.x + cos(a) * r, base.y + 0.03, base.z + sin(a) * r)
      limb(base, c, 0.014, 0.006)
      // a cloud of needles: domed on top, dark beneath
      for (let j = 0; j < 16; j++) {
        const q = R() * PI * 2,
          d = sqrt(R()) * 0.17,
          up = R()
        card(
          V(c.x + cos(q) * d, c.y + 0.07 * up * (1 - (d / 0.17) ** 2) - 0.01, c.z + sin(q) * d),
          V(cos(q) * d * 4 + (R() - 0.5) * 0.7, 1, sin(q) * d * 4 + (R() - 0.5) * 0.7).normalize(),
          0.13 + R() * 0.09,
          'pine',
          0.55 + up * 0.5 + R() * 0.15,
          0.3,
        )
      }
    }
  } else {
    const sak = kind === 'sakura',
      tall = sak ? 0.42 : 0.5,
      spread = sak ? 0.5 : 0.34
    const top = V((R() - 0.5) * 0.1, tall, (R() - 0.5) * 0.1)
    limb(V(0, -0.02, 0), top, sak ? 0.04 : 0.03, sak ? 0.026 : 0.02, { flare: 0.75, bend: 0.14 })
    // the crown: a ring of boughs and a smaller one above it, each carrying its own cloud of leaves
    const lobes: [THREE.Vector3, number][] = [],
      low = sak ? 6 : 5,
      high = sak ? 3 : 4
    for (let i = 0; i < low + high; i++) {
      const up = i >= low,
        a = (up ? (i - low + 0.5) / high : i / low) * PI * 2 + R() * 0.6,
        r = spread * (up ? 0.3 + R() * 0.25 : 0.55 + R() * 0.42)
      const c = V(top.x + cos(a) * r, tall + (up ? (sak ? 0.2 : 0.27) + R() * 0.1 : (sak ? 0.05 : 0.02) + R() * 0.13), top.z + sin(a) * r)
      limb(V(top.x, tall * (0.72 + R() * 0.24), top.z), c, sak ? 0.02 : 0.015, 0.005, { steps: 3, sides: 5, bend: 0.12 })
      lobes.push([c, spread * (up ? 0.36 + R() * 0.12 : 0.4 + R() * 0.18)])
    }
    lobes.push([V(top.x, tall + (sak ? 0.26 : 0.38), top.z), spread * 0.42])
    const centre = V(top.x, tall + 0.1, top.z),
      peak = sak ? 0.42 : 0.55
    for (const [c, r] of lobes) {
      const tone = 0.88 + R() * 0.22
      for (let j = 0; j < 24; j++) {
        const d = V(R() - 0.5, R() * 0.85 - 0.28, R() - 0.5).normalize(),
          out = 0.5 + R() * 0.5,
          p = c.clone().addScaledVector(d, r * out)
        p.y = c.y + (p.y - c.y) * (sak ? 0.6 : 0.78)
        const n = V()
          .subVectors(p, centre)
          .normalize()
          .lerp(d, 0.4)
          .lerp(V(0, 1, 0), 0.22)
          .normalize()
        // darker inside and underneath, bright on the sunny rim
        const high01 = max(0, min(1, (p.y - tall + 0.06) / peak)),
          under = max(0, -d.y)
        card(
          p,
          n,
          0.15 + R() * 0.09,
          sak ? 'blossom' : 'maple',
          tone * (0.5 + 0.45 * high01 + 0.24 * (out - 0.5) * 2 - 0.22 * under + R() * 0.1),
        )
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeBoundingSphere()
  return g
}

// ------------------------------------------------------------------ Tokyo
/** Towers: instanced boxes whose windows are drawn in the shader (lit at night: `night` 0..1). */
export function towerMaterial(night: { value: number }, light: boolean) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.35, envMapIntensity: 0.7 })
  m.onBeforeCompile = (s) => {
    s.uniforms.night = night
    s.vertexShader = `varying vec3 vWp; varying vec3 vWn; varying float vId; varying vec3 vCen;\n${s.vertexShader}`.replace(
      '#include <fog_vertex>',
      `#include <fog_vertex>
      vec4 wq = vec4(transformed, 1.); vec3 wn = objectNormal; vId = 0.; vec4 c0 = vec4(0., 0., 0., 1.);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn; vId = instanceMatrix[3].x * .13 + instanceMatrix[3].z * .71; c0 = instanceMatrix * c0;
      #endif
      vWp = (modelMatrix * wq).xyz; vWn = normalize(mat3(modelMatrix) * wn); vCen = (modelMatrix * c0).xyz;`,
    )
    // four kinds of front, one per building: punched windows, ribbons of glass, a glass curtain wall, small tiled windows;
    // round walls are measured round, so their windows wrap
    s.fragmentShader = `uniform float night; varying vec3 vWp; varying vec3 vWn; varying float vId; varying vec3 vCen;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n${s.fragmentShader}`
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float side = 1. - step(.6, abs(vWn.y)); vec2 dc = vWp.xz - vCen.xz;
        float curved = step(abs(vWn.x), .985) * step(abs(vWn.z), .985);
        vec2 f = vec2(mix(abs(vWn.x) > .5 ? vWp.z : vWp.x, atan(dc.y, dc.x) * length(dc), curved), vWp.y);
        float style = hh(vec2(vId, 3.)), kind = hh(vec2(vId, 7.));
        vec2 cell = vec2(2.6 + 1.4 * hh(vec2(vId, 5.)), 3.3 + .6 * hh(vec2(vId, 6.)));
        vec2 g = fract(f / cell), id = floor(f / cell);
        float win;
        if (kind < .4) win = step(.14, g.x) * step(g.x, .86) * step(.22, g.y) * step(g.y, .82); // punched
        else if (kind < .65) { win = step(.3, g.y) * step(g.y, .82) * step(.05, fract(f.x / 1.6)); id.x = floor(f.x / 6.); } // ribbons
        else if (kind < .82) { win = step(.06, g.y) * step(.04, fract(f.x / 1.5)); id.x = floor(f.x / 4.5); } // curtain wall
        else { vec2 t = fract(f / vec2(.45, .3)); diffuseColor.rgb *= .9 + .1 * step(.08, t.x) * step(.1, t.y); win = step(.32, g.x) * step(g.x, .68) * step(.3, g.y) * step(g.y, .78); } // tiled
        win *= side * step(4., vWp.y);
        float on = step(.72 - night * .26, hh(id + vId));
        vec3 pane = kind > .65 && kind < .82 ? vec3(.06, .09, .14) + diffuseColor.rgb * .12 : diffuseColor.rgb * .35 + vec3(.04, .06, .09);
        diffuseColor.rgb = mix(diffuseColor.rgb * (.92 + .08 * step(.96, g.y)), pane, win);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += win * on * night * mix(vec3(1., .82, .55), vec3(.62, .82, 1.), step(.55, style)) * (.65 + .7 * hh(id * 1.7 + vId));`,
      )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .12, win);',
    )
  }
  m.customProgramCacheKey = () => `jp-tower2${light ? 1 : 0}`
  return m
}

/** Tokyo Tower, 333 m: a lattice of four legs in international orange and white, two observation decks. */
export function tokyoTower() {
  const k = new Kit(),
    H = 333
  const half = (y: number) => 40 * (1 - y / H) ** 1.9 + 2.2 // half the width of the lattice at height y
  const band = (y: number) => (Math.floor(y / (H / 11)) % 2 ? 0xf2f0ea : 0xe8541e)
  const beam = (a: THREE.Vector3, b: THREE.Vector3, r: number, col: number) => {
    const L = a.distanceTo(b)
    const g = new THREE.BoxGeometry(r, L, r).translate(0, L / 2, 0)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V().subVectors(b, a).normalize())).translate(a.x, a.y, a.z)
    k.add(g, col)
  }
  const levels = []
  for (let y = 0; y <= 250; y += y < 60 ? 10 : 12.5) levels.push(y)
  const corner = (y: number, sx: number, sz: number) => V(sx * half(y), y, sz * half(y))
  const C4 = [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ]
  for (let i = 0; i < levels.length - 1; i++) {
    const y0 = levels[i],
      y1 = levels[i + 1],
      col = band(y0)
    for (let c = 0; c < 4; c++) {
      const [ax, az] = C4[c],
        [bx, bz] = C4[(c + 1) % 4]
      beam(corner(y0, ax, az), corner(y1, ax, az), 1.6 * (1 - y0 / H) + 0.5, col)
      beam(corner(y0, ax, az), corner(y1, bx, bz), 0.45, col) // cross braces
      beam(corner(y0, bx, bz), corner(y1, ax, az), 0.45, col)
      beam(corner(y1, ax, az), corner(y1, bx, bz), 0.5, col)
    }
  }
  for (const [y, s] of [
    [145, 1.25],
    [245, 1.15],
  ]) {
    const w = half(y) * 2 * s + 6
    k.box(w, 9, w, 0x2e3440, 0, y, 0)
    k.box(w + 1, 1.2, w + 1, 0xf2f0ea, 0, y + 9, 0)
    k.box(w - 1, 3, w - 1, 0x9fc4e8, 0, y + 3, 0, 0, 'glass')
  }
  beam(V(0, 250, 0), V(0, H, 0), 1.4, 0xe8541e)
  for (let y = 262; y < H; y += 14) k.box(2.6, 1.4, 2.6, y % 28 > 13 ? 0xf2f0ea : 0xe8541e, 0, y, 0)
  return k
}

/** The bullet train: a long duck-billed nose, white with a blue line. One car is `L` long, along x. */
export function shinkansen(cars = 8, L = 25) {
  const k = new Kit()
  const nose = (dir: number) => {
    const prof = []
    for (let i = 0; i <= 16; i++) {
      const t = i / 16
      prof.push(new THREE.Vector2(max(0.02, 1.7 * (1 - (1 - t) ** 2.4) ** 0.6), t * 15))
    }
    const g = new THREE.LatheGeometry(prof, 20).rotateZ((dir * PI) / 2) // the tip at 0, the body behind it
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      p.setY(i, y < 0 ? y * 0.55 : y * 1.05)
      p.setY(i, p.getY(i) + 1.95)
    }
    g.computeVertexNormals()
    return g
  }
  const total = cars * L
  for (let c = 0; c < cars; c++) {
    const x0 = -total / 2 + c * L
    const end = c === 0 ? -1 : c === cars - 1 ? 1 : 0
    const len = end ? L - 15 : L - 0.6,
      cx = end < 0 ? x0 + 15 + len / 2 : x0 + 0.3 + len / 2
    k.add(new THREE.CapsuleGeometry(1.7, len - 3.4, 4, 16).rotateZ(PI / 2).scale(1, 1.06, 1), 0xf4f5f7, cx, 1.95, 0)
    k.add(new THREE.BoxGeometry(len, 0.22, 3.46), 0x1b4fa8, cx, 1.25, 0)
    k.add(new THREE.BoxGeometry(len - 2, 0.5, 3.44), 0x1c2633, cx, 2.55, 0, 0, 'glass')
    if (end) k.add(nose(end), 0xf4f5f7, end < 0 ? x0 : x0 + L, 0, 0)
  }
  return k
}

/** Fireworks: bursts over the bay that bloom, droop and fade, one after another (Points, additive). */
export function fireworks({
  count = 14,
  per = 260,
  tail = 5,
  px,
  light,
}: {
  count?: number
  per?: number
  tail?: number
  px: { value: number }
  light: boolean
}) {
  const n = count * per * tail,
    a = new Float32Array(n * 3),
    b = new Float32Array(n * 4),
    lag = new Float32Array(n)
  const R = seeded(9)
  for (let i = 0; i < count; i++) {
    const cx = (R() - 0.5) * 900,
      cy = 180 + R() * 220,
      cz = (R() - 0.5) * 300,
      hue = R(),
      kind = R()
    for (let j = 0; j < per; j++) {
      const u = R() * 2 - 1,
        t = R() * PI * 2,
        s = sqrt(1 - u * u),
        sp = kind < 0.5 ? 1 : 0.8 + R() * 0.25
      for (let q = 0; q < tail; q++) {
        const at = (i * per + j) * tail + q
        a.set([cos(t) * s * sp, u * sp, sin(t) * s * sp], at * 3)
        b.set([cx, cy, cz, i + hue * 0.999], at * 4)
        lag[at] = q / tail
      } // each star drags a tail
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(a, 3))
  g.setAttribute('burst', new THREE.BufferAttribute(b, 4))
  g.setAttribute('lag', new THREE.BufferAttribute(lag, 1))
  const m = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, px, k: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
    vertexShader: `attribute vec4 burst; attribute float lag; uniform float time, px; varying vec3 vC; varying float vA;
      vec3 hue(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
      void main(){ float id = floor(burst.w), h = fract(burst.w); float period = 7.5, t = mod(time + id * 1.37, period); float age = t - 1.2; if (age > 0.) age = max(0., age - lag * .34 * smoothstep(0., .5, age)); else t = max(0., t - lag * .2);
        vec3 c = burst.xyz; vec3 p;
        if (age < 0.) { p = c - vec3(0., (1. - t / 1.2) * c.y * .9, 0.); vA = .9; vC = vec3(1., .85, .6); gl_PointSize = 3. * px; }
        else { float r = (1. - exp(-age * 2.2)) * (110. + 70. * fract(id * .37)); p = c + position * r - vec3(0., age * age * 4.5, 0.); vA = smoothstep(4.2, 1.2, age) * pow(1. - lag, 1.6); vC = mix(hue(h), vec3(1.), exp(-age * 3.) * .6); gl_PointSize = (5. + 4. * exp(-age)) * (1. - lag * .55) * px; }
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize *= 900. / max(200., -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float k; varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, d) * vA * k; gl_FragColor = vec4(vC * 1.6, a); }`,
  })
  const pts = new THREE.Points(g, m)
  pts.frustumCulled = false
  return pts
}

/** Neon: one canvas of glowing signs (Japanese words in tubes of light); returns the texture and where each sign is. */
export function neonSheet() {
  const W = 1024,
    H = 1024,
    c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')!
  x.fillStyle = '#000'
  x.fillRect(0, 0, W, H)
  const words = [
    ['ラーメン', '#ff3b6b'],
    ['カラオケ', '#36e0ff'],
    ['居酒屋', '#ffb02e'],
    ['渋谷', '#ff4fd8'],
    ['寿司', '#7dff8a'],
    ['ゲーム', '#ffe14d'],
    ['東京', '#ff5a3c'],
    ['本屋', '#8fb4ff'],
  ]
  const cells: number[][] = []
  words.forEach(([w, col], i) => {
    const cx = (i % 4) * 256,
      cy = Math.floor(i / 4) * 512
    x.save()
    x.strokeStyle = col
    x.lineWidth = 6
    x.shadowColor = col
    x.shadowBlur = 24
    x.strokeRect(cx + 26, cy + 20, 204, 472)
    x.fillStyle = col
    x.font = 'bold 118px "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    const chars = [...w],
      step = 440 / chars.length
    chars.forEach((ch, j) => {
      x.fillText(ch, cx + 128, cy + 40 + step * (j + 0.5))
    })
    x.restore()
    cells.push([cx / W, 1 - (cy + 512) / H, 256 / W, 512 / H])
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return { texture: t, cells }
}
