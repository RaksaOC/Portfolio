// Japan: one journey through the country, driven by scrolling. Dawn over Lake Kawaguchi with Fuji in the water, up to
// the Chureito Pagoda in the cherry blossom, through the torii of Fushimi Inari, to Himeji Castle, the Golden Pavilion
// and a Zen garden in autumn red, on foot down Gion's lantern-lit street at dusk to the station behind its pagoda, behind
// the bullet train through a mountain into Tokyo, down the avenue to Shibuya's crossing at night, up Tokyo Tower, and
// last the summer fireworks over the bay.
// Labels: history.ts. Built in code: build.ts. Shared parts: shared/scene/journey.ts and stage.ts.
import * as THREE from 'three'
import { makeDecor, useEnvironment, dotTexture, rand } from '../shared/scene/kit'
import { pan } from '../../state/tour'
import { pageTrack, cameraPath, labelBoard, smooth } from '../shared/scene/journey'
import { timeline, makeSky, makeWater, prop, copies, SIMPLE_NOISE } from '../shared/scene/stage'
import { makeCrowd } from '../shared/scene/crowd'
import { scatter } from '../angkor/plants'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  Kit,
  dress,
  roof,
  pagoda,
  torii,
  castle,
  machiya,
  pavilion,
  bridge,
  stoneLantern,
  boat,
  fuji,
  mountainLight,
  tree,
  treeMaterial,
  towerMaterial,
  tokyoTower,
  shinkansen,
  fireworks,
  neonSheet,
  seeded,
} from './build'
import { FACTS } from './history'
import surfAUrl from './textures/surf-a.webp?url'
import surfBUrl from './textures/surf-b.webp?url'
import grassUrl from './textures/grass.webp?url'
import earthUrl from './textures/earth.webp?url'
import type { Crowd } from '../shared/scene/crowd'
import type { CopyPlace, SceneContext, SceneNode, WalkerPose } from '../../models';
import type { PlantSpot } from '../../models/scene'
import {
  journey,
  skyKeys,
  RAIL_Y,
  TUN,
  PARK,
  TERM,
  CARS,
  CAR,
  PONDISLES,
  FUJI,
  PAGODA,
  INARI,
  CASTLE,
  KINKAKU,
  ZEN,
  GION,
  RAIL_Z,
  TORII,
  SHIBUYA,
  TOWER,
  BAY,
} from './journey'

/** A plot in Tokyo: where it is, the building's size and its place in the grid, counted from the crossing. */
type Lot = [x: number, z: number, w: number, h: number, dp: number, gx: number, gz: number] & { flats?: boolean }
/** What stands on it: the model, its turn, its scale and how much taller it is made. */
type PlacedLot = [
  x: number,
  z: number,
  w: number,
  h: number,
  dp: number,
  gx: number,
  gz: number,
  kind: string,
  r: number,
  sc: number,
  tallK: number,
]
/** Something on a wall: where, which way it faces, how wide and what colour. */
interface Facing {
  x: number
  y: number
  z: number
  ry: number
  w?: number
  col?: number
}
type Water = ReturnType<typeof makeWater>
interface House {
  x: number
  z: number
  r: number
  w: number
}
/** Where a plant may stand. keep: whatever is there; ok: only the ground was checked already. */
interface Spot {
  x: number
  z: number
  keep?: boolean
  ok?: boolean
}
type Plant = Spot & PlantSpot
type Shape = 'box' | 'round' | 'cyl'
interface Block {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  col: number
}
// models (CC0, see MODEL-CREDITS.md): sizes in metres
const MODELS = import.meta.glob<string>('./models/*.glb', { query: '?url', import: 'default', eager: true })
const SIZES: Record<string, { width?: number; length?: number; height?: number; tint?: number }> = {
  house: { width: 13 },
  ryokan: { width: 19 },
  farmhouse: { width: 15 },
  teahouse: { width: 8 },
  temple: { width: 24 },
  shrine: { length: 12 },
  machiya: { width: 6.6 },
  konbini: { width: 15 },
  apartment: { width: 17 },
  office: { width: 19 },
  lantern: { height: 2.6 },
  bamboo: { height: 13, tint: 0x8fa070 },
  kei: { length: 3.4 },
  'kei-truck': { length: 3.4 },
  taxi: { length: 4.7 },
  police: { length: 4.8 },
  salaryman: { height: 1.75 },
  woman: { height: 1.65 },
  'kimono-m': { height: 1.72 },
  'kimono-w': { height: 1.62 },
  maiko: { height: 1.62 },
}
const model = (name: string) => MODELS[`./models/${name}.glb`]

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const V2 = (x: number, y: number) => new THREE.Vector2(x, y)
const mergeG = (list: THREE.BoxGeometry[]) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))
const H = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
const hill = (x: number, y: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    a = f * f * (3 - 2 * f),
    b = g * g * (3 - 2 * g)
  return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b
}

export default async function japan(ctx: SceneContext) {
  const d = makeDecor(ctx)
  const { camera, scene, renderer, mobile } = ctx
  const light = !ctx.isDark
  const n = (desk: number, mob: number) => (mobile ? mob : desk)
  const root = d.group
  const parent = renderer.domElement.parentElement
  const loadOk = () => !ctx.cancelled()
  const breathe = () => new Promise((ok) => setTimeout(ok, 0))
  let sliced = performance.now() // and in between, a pause whenever ~10 ms have gone by without one
  const slice = () =>
    performance.now() - sliced > 10
      ? breathe().then(() => {
          sliced = performance.now()
        })
      : null
  ctx.touch?.light({ color: light ? '#ffd6c2' : '#ffb07a', power: 1 }) // a paper lantern held up

  const saved = { fov: camera.fov, near: camera.near, far: camera.far }
  Object.assign(camera, { fov: 50, near: 0.5, far: 9000 })
  camera.updateProjectionMatrix()
  d.onDispose(() => {
    Object.assign(camera, saved)
    camera.rotation.set(0, 0, 0)
    camera.updateProjectionMatrix()
  })
  d.onDispose(useEnvironment(ctx))
  const envWas = scene.environmentIntensity
  scene.environmentIntensity = light ? 0.5 : 0.25
  d.onDispose(() => {
    scene.environmentIntensity = envWas
  })

  // ---------------------------------------------------------------- the journey
  const STOPS = journey()
  const track = pageTrack(STOPS) // no resting places: every bit of scroll moves on
  const I = track.index
  const fly = cameraPath(STOPS, { even: true, marks: track.marks })

  // light of the day along the way (dark mode stays dim on purpose: light text sits on top)
  const day = timeline(skyKeys(I, light))
  const sky = makeSky({ clouds: 0.8 })
  root.add(sky)
  const fog = new THREE.Fog(0x000000, 100, 900)
  const key = new THREE.DirectionalLight(0xffffff, 2)
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.5)
  root.add(key, key.target, hemi)
  const shadowWas = [renderer.shadowMap.enabled, renderer.shadowMap.autoUpdate, renderer.shadowMap.type] as const
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  key.castShadow = true
  key.shadow.mapSize.setScalar(n(2048, 1024))
  key.shadow.bias = -0.0006
  key.shadow.intensity = light ? 0.75 : 0.9
  d.onDispose(() => {
    ;[renderer.shadowMap.enabled, renderer.shadowMap.autoUpdate, renderer.shadowMap.type] = shadowWas
    key.shadow.map?.dispose()
  })
  const reach = [
    [0, 200],
    [I.pagoda, 90],
    [I.inari, 50],
    [I.castle, 120],
    [I.kinkaku, 90],
    [I.zen, 50],
    [I.gion, 70],
    [I.train, 80],
    [I.shibuya, 140],
    [I.tower, 260],
    [I.hanabi, 300],
  ]
  const reachAt = (u: number) => {
    let i = 0
    while (i < reach.length - 2 && u > reach[i + 1][0]) i++
    const [a, b] = [reach[i], reach[i + 1]]
    return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0])))
  }

  // materials
  const time = { value: 0 },
    night = { value: 0 }
  const loadTex = (url: string, srgb?: boolean) => {
    const t = new THREE.TextureLoader().load(url)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    d.onDispose(() => t.dispose())
    return t
  }
  const surfTex = { a: loadTex(surfAUrl), b: loadTex(surfBUrl) },
    grassTex = loadTex(grassUrl, true),
    earthTex = loadTex(earthUrl, true)
  const solid = dress(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.6 }),
    surfTex,
  )
  // the downloaded models, loaded together while the land is built
  const M: Record<string, THREE.Group> = {}
  const modelsReady = Promise.all(
    Object.keys(SIZES).map((k) =>
      model(k)
        ? prop(model(k), { ...SIZES[k], env: 0.5 })
            .then((m) => {
              M[k] = m
            })
            .catch(() => {})
        : null,
    ),
  )
  const many = (k: string, places: CopyPlace[], shadow = true) => {
    if (!M[k] || !places.length) return null
    const g = copies(M[k], places)
    g.traverse((o: SceneNode) => {
      if (o.isMesh) {
        o.castShadow = shadow
        o.receiveShadow = true
      }
    })
    root.add(g)
    return g
  }
  const gold = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 1, envMapIntensity: light ? 1.4 : 1.1 })
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.2 })
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const mats: Record<string, THREE.MeshStandardMaterial | THREE.MeshBasicMaterial> = { solid, gold, glass, glow }
  const leaves = treeMaterial(time)
  // the tower glows in its own colours at night
  const lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2, envMapIntensity: 0.6 })
  lit.onBeforeCompile = (s) => {
    s.uniforms.night = night
    s.fragmentShader = `uniform float night;\n${s.fragmentShader}`.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor * night * .75;',
    )
  }
  lit.customProgramCacheKey = () => 'jp-lit'
  const place = (kit: Kit, x: number, y: number, z: number, ry = 0, m = mats) => {
    const g = kit.build(m)
    g.position.set(x, y, z)
    g.rotation.y = ry
    root.add(g)
    return g
  }

  await slice()
  // ---------------------------------------------------------------- the land
  // Hills, flattened where things are built; basins carved where water lies, so the shores are the ground's own
  // (the water planes reach under the banks). Built places sit a little low, so paving and floors at 0 stand on top.
  const hills = [
    [PAGODA[0], PAGODA[1] - 20, 150, 64],
    [-520, -900, 420, 220],
    [-380, -1400, 420, 200],
    [-700, -200, 360, 120],
    [900, -1100, 520, 260],
    [1800, -900, 500, 140],
    [INARI[0] + 30, INARI[1] - 240, 160, 46],
  ]
  const LAND = 0.4,
    LOW = -0.15
  const flats: ([number, number, number, number, number, true] | [number, number, number, number, number, false])[] = [
    // [x, z, half width, half depth, soft edge, low (built on)]
    [CASTLE[0], CASTLE[1], 115, 100, 90, true],
    [KINKAKU[0] + 20, KINKAKU[1] + 50, 150, 110, 80, false],
    [ZEN[0], ZEN[1] + 8, 40, 32, 40, true],
    [GION[0], GION[1] - 170, 24, 200, 60, true],
    [1950, -80, 780, 120, 60, true], // the rice fields
    [1530, RAIL_Z + 10, 95, 26, 40, true], // Gion's station, and the square between it and the pagoda
    [1600, RAIL_Z, 78, 5, 16, true], // the cutting up to the tunnel
    [2240, RAIL_Z, 56, 8, 26, true], // the cutting out of the tunnel into the city
    [SHIBUYA[0] + 60, SHIBUYA[1] - 200, 380, 420, 80, true],
  ]
  const basins = [
    // [x, z, radius x, radius z, depth, how ragged the shore is]
    [60, -330, 150, 370, 3, 0.14],
    [KINKAKU[0] + 20, KINKAKU[1] + 62, 105, 66, 1.6, 0.12],
    [BAY[0], BAY[1] - 160, 1150, 380, 4, 0.05],
  ]
  const MOAT = [CASTLE[0], CASTLE[1], 92, 78],
    ISLE = [CASTLE[0], CASTLE[1], 36, 33]
  const outside = (x: number, z: number, [cx, cz, hw, hd]: number[]) => Math.max(Math.abs(x - cx) - hw, Math.abs(z - cz) - hd) // < 0 inside
  const heightAt = (x: number, z: number) => {
    let h = 0,
      flat = 0,
      low = 0
    for (const [cx, cz, r, top] of hills) {
      const q = Math.hypot(x - cx, z - cz) / r
      if (q < 1) h = Math.max(h, top * (1 - q * q) ** 1.6)
    }
    for (const [cx, cz, hw, hd, pad, lo] of flats) {
      const w = 1 - smooth(0, pad, outside(x, z, [cx, cz, hw, hd]))
      flat = Math.max(flat, w)
      if (lo) low = Math.max(low, 1 - smooth(0, 12, outside(x, z, [cx, cz, hw, hd])))
    }
    h = h * (1 - flat) + LAND - 0.3 * hill(x / 30, z / 30)
    h += (LOW - h) * low
    for (const [cx, cz, rx, rz, depth, rag] of basins) {
      const dx = (x - cx) / rx,
        dz = (z - cz) / rz,
        a = Math.atan2(dz, dx)
      const q = Math.hypot(dx, dz) * (1 + rag * (Math.sin(a * 3 + cx) * 0.6 + Math.sin(a * 7 + cz) * 0.4))
      if (q < 1.1) h -= depth * (1 - smooth(0.84, 1.06, q))
    }
    if (outside(x, z, MOAT) < 0 && outside(x, z, ISLE) > 0) h = Math.min(h, -2.4)
    const far = smooth(2600, 4200, Math.hypot(x - 1300, z + 600))
    return h + far * (80 + 300 * hill(x / 600, z / 600))
  }
  const dry = (x: number, z: number) => heightAt(x, z) > 0.25 // not water, not a built place
  const inTunnel = (x: number, z: number) => x > TUN[0] - 3 && x < TUN[1] + 3 && Math.abs(z - RAIL_Z) < 7
  const groundAt = (x: number, z: number) => (inTunnel(x, z) ? RAIL_Y : heightAt(x, z)) // what the camera stands on
  await slice()
  {
    // up the torii tunnel just under the beams, following the slope, and out of the top
    const x = INARI[0],
      g = (z: number) => heightAt(x, z),
      end = INARI[1] + 10 - (TORII - 1) * 2.1,
      via = STOPS[2].via
    for (let z = INARI[1] - 30; z > end + 12; z -= 22) via!.push({ p: [x, g(z) + 2.05, z], look: [x, g(z - 30) + 2.5, z - 30] })
    via!.push({ p: [x, g(end - 4) + 2.2, end - 4], look: [x, g(end - 40) + 3, end - 40] }) // out under the last gate, straight on
    via!.push({ p: [x, g(end - 26) + 5, end - 26], look: [x + 20, g(end - 60) + 8, end - 70] })
    via!.push({ p: [x + 50, g(end) + 34, end - 30], look: [CASTLE[0], 30, CASTLE[1]] })
    via!.push({ p: [560, 55, -600], look: [CASTLE[0], 30, CASTLE[1]] })
  }
  let HM = null
  const groundMat = new THREE.MeshLambertMaterial({ color: light ? 0xd9dcc6 : 0xb4b09a })
  groundMat.onBeforeCompile = (q) => {
    q.uniforms.grassT = { value: grassTex }
    q.uniforms.earthT = { value: earthTex }
    q.uniforms.gravelT = { value: surfTex.b }
    q.vertexShader = `varying vec3 vWp;\n${q.vertexShader}`.replace(
      '#include <fog_vertex>',
      '#include <fog_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;',
    )
    q.fragmentShader = `uniform sampler2D grassT, earthT, gravelT; varying vec3 vWp; ${SIMPLE_NOISE}\n${q.fragmentShader}`.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      if (vWp.x > ${(TUN[0] - 1).toFixed(1)} && vWp.x < ${(TUN[1] + 1).toFixed(1)} && abs(vWp.z - ${RAIL_Z.toFixed(1)}) < 6.8 && vWp.y < ${(RAIL_Y + 10).toFixed(1)}) discard; // the mountain is hollow where the tunnel runs
      { vec2 g = vWp.xz; float a = fb(vec3(g * .018, 1.)), b = fb(vec3(g * .2, 4.)), up = smoothstep(30., 140., vWp.y);
        // photographs of grass and earth at two scales, so they never visibly repeat
        vec3 grass = texture2D(grassT, g * .085).rgb * (.55 + .9 * texture2D(grassT, g * .0123 + .37).g);
        vec3 earth = texture2D(earthT, g * .11).rgb * (.7 + .6 * texture2D(earthT, g * .017 + .5).r);
        vec3 c = grass * mix(vec3(1.), vec3(.78, .9, .7), smoothstep(.45, .7, b)) * (.85 + .3 * a);
        c = mix(c, mix(c, earth, .55) * vec3(.9, .92, .88), up); // the hilltops: thinner grass over rock
        float shore = smoothstep(-.22, -.5, vWp.y); c = mix(c, earth * .75, shore); // wet earth under the water's edge
        float built = smoothstep(.2, -.1, vWp.y) * smoothstep(.55, .75, fb(vec3(g * .05, 7.))); c = mix(c, mix(earth, vec3(texture2D(gravelT, g * .3).b), .4) * .9, built * .8); // worn patches of earth where people live
        diffuseColor.rgb *= c * 2.1; }`,
    )
  }
  groundMat.customProgramCacheKey = () => 'jp-ground'
  await slice()
  {
    // near the journey: tiles of 500 m with a vertex every 6.25 m (12.5 on phones); normals come from the whole grid,
    // so the tiles meet without a seam. Further off: one coarse plane with a hole where the tiles are.
    const X0 = -700,
      Z0 = -2200,
      X1 = 3800,
      Z1 = 300,
      T = 500,
      step = n(6.25, 12.5),
      per = T / step
    const nx = Math.round((X1 - X0) / step) + 1,
      nz = Math.round((Z1 - Z0) / step) + 1,
      Hs = new Float32Array(nx * nz)
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) Hs[j * nx + i] = heightAt(X0 + i * step, Z0 + j * step)
      if (j % 8 === 7) await slice()
    }
    HM = { Hs, nx, nz, X0, Z0, step } // the grass stands on this
    const idx = []
    for (let b = 0; b < per; b++)
      for (let a = 0; a < per; a++) {
        const q = b * (per + 1) + a
        idx.push(q, q + per + 1, q + 1, q + 1, q + per + 1, q + per + 2)
      }
    const nv = V()
    for (let tz = 0; tz < (Z1 - Z0) / T; tz++) {
      for (let tx = 0; tx < (X1 - X0) / T; tx++) {
        const pos = new Float32Array((per + 1) ** 2 * 3),
          nor = new Float32Array(pos.length)
        for (let b = 0; b <= per; b++)
          for (let a = 0; a <= per; a++) {
            const i = tx * per + a,
              j = tz * per + b,
              k = (b * (per + 1) + a) * 3,
              at = (ii: number, jj: number) => Hs[Math.min(nz - 1, Math.max(0, jj)) * nx + Math.min(nx - 1, Math.max(0, ii))]
            pos[k] = X0 + i * step
            pos[k + 1] = at(i, j)
            pos[k + 2] = Z0 + j * step
            nv.set(at(i - 1, j) - at(i + 1, j), 2 * step, at(i, j - 1) - at(i, j + 1)).normalize()
            nor[k] = nv.x
            nor[k + 1] = nv.y
            nor[k + 2] = nv.z
          }
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
        g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
        g.setIndex(idx)
        g.computeBoundingSphere()
        const tile = new THREE.Mesh(g, groundMat)
        tile.receiveShadow = true
        root.add(tile)
      }
      await slice()
    }
    await breathe()
    const g = new THREE.PlaneGeometry(10000, 8000, 200, 160).rotateX(-Math.PI / 2).translate(1300, 0, -1200)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      p.setY(i, heightAt(p.getX(i), p.getZ(i)) - 0.3)
      if ((i & 2047) === 2047) await slice()
    }
    g.computeVertexNormals()
    await slice()
    const inNear = (i: number) => {
      const x = p.getX(i),
        z = p.getZ(i)
      return x >= X0 && x <= X1 && z >= Z0 && z <= Z1
    }
    const src = g.index!.array,
      keep = []
    for (let i = 0; i < src.length; i += 3)
      if (!(inNear(src[i]) && inNear(src[i + 1]) && inNear(src[i + 2]))) keep.push(src[i], src[i + 1], src[i + 2])
    g.setIndex(keep)
    const floor = new THREE.Mesh(g, groundMat)
    floor.receiveShadow = true
    root.add(floor)
  }
  await slice()
  // Fuji: no fog, tinted by the sky instead (it is 25 km away)
  const fujiG = fuji(1150, 3100)
  const sunDir = { value: V(0.3, 0.6, 0.7).normalize() }
  const rockMat = mountainLight(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, fog: false }), sunDir),
    snowMat = mountainLight(new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false }), sunDir)
  const fujiM = new THREE.Group()
  fujiM.add(new THREE.Mesh(fujiG.rock, rockMat), new THREE.Mesh(fujiG.snow, snowMat))
  fujiM.position.set(FUJI[0], -20, FUJI[1])
  root.add(fujiM)

  await slice()
  // water: the lake, the castle moat, the pond of the pavilion
  const waters: Water[] = []
  const water = (
    x: number,
    z: number,
    w: number,
    h: number,
    o: { color: number; dim?: number; ripple: number; strength: number; scale: number; speed: number },
  ) => {
    const m = makeWater(new THREE.PlaneGeometry(w, h), { size: n(820, 420), ...o })
    m.rotation.x = -Math.PI / 2
    m.position.set(x, 0.05, z)
    root.add(m)
    waters.push(m)
    return m
  }
  const basin = (
    [x, z, rx, rz]: number[],
    o: { color: number; dim?: number; ripple: number; strength: number; scale: number; speed: number },
  ) => water(x, z, rx * 2.5, rz * 2.5, o)
  const still = { ripple: 0.012, strength: 0.9, scale: 0.08, speed: 0.25 }
  const lake = basin(basins[0], { ...still, color: light ? 0x9fb4c2 : 0x0a1220, dim: light ? 0.9 : 0.75 })
  const moat = water(CASTLE[0], CASTLE[1], MOAT[2] * 2, MOAT[3] * 2, { ...still, color: light ? 0x8aa098 : 0x0b1410 })
  const pond = basin(basins[1], { ...still, color: light ? 0x8ca39a : 0x08120e, ripple: 0.008 })
  const bay = basin(basins[2], { ...still, ripple: 0.02, scale: 0.03, color: light ? 0x7f8fa8 : 0x050812, dim: light ? 0.85 : 0.9 })
  await breathe()

  await slice()
  // ---------------------------------------------------------------- trees
  // nowhere in water, on paving, in the torii tunnel or on the pagoda's steps
  const keepOut = [
    [INARI[0], INARI[1] - 100, 10, 128],
    [PAGODA[0], PAGODA[1], 15, 15],
    [PAGODA[0] + 22, PAGODA[1] + 90, 16, 66],
    [INARI[0], INARI[1] + 50, 22, 26],
  ]
  // the camera's way through the land: nothing tall grows or is built right under it
  const airway = new Map()
  await slice()
  {
    const cam = { position: V(), aspect: camera.aspect },
      lk = V()
    for (let u = 0; u <= STOPS.length - 1; u += 0.004) {
      fly(u, cam, lk)
      const { x, y, z } = cam.position,
        key = `${Math.floor(x / 16)},${Math.floor(z / 16)}`
      if (inTunnel(x, z)) continue // under the mountain: the woods above grow on
      if (!airway.has(key)) airway.set(key, [])
      airway.get(key).push([x, Math.max(y, heightAt(x, z) + 1.8), z])
    }
  }
  const inAir = (x: number, z: number, tall = 18) => {
    const g = heightAt(x, z),
      i = Math.floor(x / 16),
      j = Math.floor(z / 16)
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const [px, py, pz] of airway.get(`${a},${b}`) || []) if (Math.hypot(px - x, pz - z) < 11 && py < g + tall) return true
    return false
  }
  const farFrom = (x: number, z: number, r: number) => {
    const i = Math.floor(x / 16),
      j = Math.floor(z / 16),
      k = Math.ceil(r / 16)
    for (let a = i - k; a <= i + k; a++)
      for (let b = j - k; b <= j + k; b++)
        for (const [px, , pz] of airway.get(`${a},${b}`) || []) if (Math.hypot(px - x, pz - z) < r) return false
    return true
  }
  const roomy = (p: Spot) =>
    !inAir(p.x, p.z) &&
    (p.keep ||
      (p.ok && dry(p.x, p.z)) ||
      (dry(p.x, p.z) &&
        dry(p.x + 3, p.z) &&
        dry(p.x - 3, p.z) &&
        dry(p.x, p.z + 3) &&
        dry(p.x, p.z - 3) &&
        !keepOut.some((r) => outside(p.x, p.z, r) < 0)))
  // towns and villages between the places, so the way from one to the next is never empty land
  const homes: { x: number; z: number; kind: string; r: number }[] = []
  const flatHere = (x: number, z: number, r: number) => {
    const h = heightAt(x, z)
    return [
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ].every(([a, b]) => Math.abs(heightAt(x + a, z + b) - h) < r * 0.22)
  }
  const village = (cx: number, cz: number, r: number, count: number, kinds: string[], seed: number, gap = 22) => {
    const R = seeded(seed),
      ang = R() * Math.PI
    for (let tries = 0, made = 0; made < count && tries < count * 40; tries++) {
      const a = R() * Math.PI * 2,
        q = r * Math.sqrt(R()),
        x = cx + Math.cos(a) * q,
        z = cz + Math.sin(a) * q
      if (!roomy({ x, z }) || !flatHere(x, z, 9) || homes.some((h) => Math.hypot(h.x - x, h.z - z) < gap)) continue
      const kind = kinds[Math.floor(R() * kinds.length)],
        face = Math.atan2(cx - x, cz - z) // they face the middle of the village
      homes.push({ x, z, kind, r: Math.round((face - ang) / (Math.PI / 2)) * (Math.PI / 2) + ang + (R() - 0.5) * 0.15 })
      keepOut.push([x, z, 11, 11])
      made++
    }
  }
  keepOut.push(
    [1530, RAIL_Z + 10, 100, 30],
    [1640, RAIL_Z, 40, 10],
    [2250, RAIL_Z, 70, 14],
    [GION[0], GION[1] - 150, 30, 160],
    [ZEN[0], ZEN[1], 40, 30],
    [KINKAKU[0], KINKAKU[1], 60, 50],
    [CASTLE[0], CASTLE[1], 80, 80],
  )
  // the street from the Zen garden to Gion: townhouses either side of the way we glide, facing it, on a paved lane
  const street: { houses: House[]; lane: [x: number, z: number, length: number, turn: number][] } = { houses: [], lane: [] }
  await slice()
  {
    const cam = { position: V(), aspect: camera.aspect },
      lk = V(),
      pts: number[][] = []
    for (let u = I.zen + 0.02; u <= I.gion; u += 0.002) {
      fly(u, cam, lk)
      const { x, z } = cam.position
      if ((x < 1281 && z < -488) || (x > 1490 && z < -404)) continue
      if (!pts.length || Math.hypot(x - pts[pts.length - 1][0], z - pts[pts.length - 1][1]) > 2) pts.push([x, z])
    }
    const R = seeded(91)
    let run = 0
    for (let i = 1; i < pts.length; i++) {
      const [x0, z0] = pts[i - 1],
        [x1, z1] = pts[i],
        len = Math.hypot(x1 - x0, z1 - z0),
        tx = (x1 - x0) / len,
        tz = (z1 - z0) / len
      street.lane.push([(x0 + x1) / 2, (z0 + z1) / 2, len, Math.atan2(tx, tz)])
      run += len
      if (run < 7.6) continue
      run = 0
      for (const sd of [-1, 1]) {
        const hx = x1 - tz * sd * 12.6,
          hz = z1 + tx * sd * 12.6
        if (pts.some(([px, pz]) => Math.hypot(px - hx, pz - hz) < 12)) continue // the inside of a bend
        const fx = tz * sd,
          fz = -tx * sd,
          cs = [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ].map(([a, b]) => [hx + tx * a * 4 + fx * b * 5.5, hz + tz * a * 4 + fz * b * 5.5])
        if (cs.some(([cx, cz]) => pts.some(([px, pz]) => Math.hypot(px - cx, pz - cz) < 6.4))) continue // no corner of it near the way
        if (street.houses.some((h) => Math.hypot(h.x - hx, h.z - hz) < 7.4)) continue
        if ((hx < 1290 && hz < -480) || (hx > 1480 && hz < -400)) continue
        street.houses.push({ x: hx, z: hz, r: Math.atan2(tz * sd, -tx * sd), w: 6.4 + R() * 1.2 })
        keepOut.push([hx, hz, 7, 7])
      }
    }
    for (const [x, z] of street.lane) keepOut.push([x, z, 6, 6])
  }
  await slice()
  village(250, -40, 120, n(12, 6), ['ryokan', 'house', 'teahouse', 'house'], 3) // the lake's onsen town
  await slice()
  village(-230, -60, 110, n(8, 4), ['house', 'ryokan', 'house'], 5)
  await slice()
  village(160, -380, 100, n(9, 5), ['house', 'house', 'teahouse'], 7) // below Inari
  await slice()
  village(560, -440, 120, n(14, 6), ['house', 'ryokan', 'house', 'machiya'], 11, 18) // the castle town
  await slice()
  village(900, -470, 110, n(10, 5), ['house', 'teahouse', 'house'], 13)
  await slice()
  village(1360, -330, 110, n(12, 6), ['house', 'machiya', 'ryokan'], 17, 18)
  await slice()
  village(1950, 140, 260, n(12, 6), ['farmhouse', 'farmhouse', 'house'], 19, 34) // farms beyond the rice fields
  await slice()
  village(1420, -620, 90, n(5, 3), ['house', 'teahouse'], 23)
  await slice()
  village(1430, -540, 40, n(8, 4), ['house', 'machiya', 'house'], 29, 16) // the lanes behind Gion
  await slice()
  village(1572, -560, 42, n(8, 4), ['house', 'teahouse', 'house'], 31, 16)
  await slice()
  village(1300, -420, 70, n(8, 4), ['house', 'ryokan'], 37)
  await slice()
  village(-60, -330, 90, n(8, 4), ['house', 'teahouse', 'house'], 41) // between the lake and the pagoda
  await slice()
  village(70, -620, 80, n(6, 3), ['house', 'ryokan'], 43)
  await slice()
  village(470, -700, 80, n(7, 3), ['house', 'farmhouse'], 47)
  await slice()
  village(870, -600, 70, n(7, 3), ['house', 'teahouse'], 53)
  await slice()
  village(1080, -470, 70, n(7, 3), ['machiya', 'house'], 59, 18)
  // from Gion to Tokyo: Kyoto's townhouses thin into farms by the railway, then the suburbs, flats and shops grow towards the city
  await slice()
  village(1660, -300, 80, n(10, 5), ['machiya', 'house', 'house', 'teahouse'], 61, 18)
  await slice()
  village(1700, -470, 70, n(7, 3), ['house', 'machiya'], 67, 18)
  await slice()
  village(1840, -260, 90, n(8, 4), ['house', 'farmhouse', 'house'], 71)
  await slice()
  village(1980, -300, 90, n(9, 4), ['house', 'house', 'apartment', 'konbini'], 73)
  await slice()
  village(2120, -260, 90, n(11, 5), ['apartment', 'house', 'konbini', 'apartment', 'office'], 79, 24)
  await slice()
  village(2200, -420, 80, n(9, 4), ['apartment', 'office', 'konbini', 'apartment'], 83, 24)
  await slice()
  village(2120, 120, 120, n(8, 4), ['house', 'apartment', 'farmhouse'], 89, 26)
  homes.push(
    { x: 980, z: -380, kind: 'temple', r: Math.PI },
    { x: 420, z: -300, kind: 'shrine', r: Math.PI * 0.8 },
    { x: 1620, z: -300, kind: 'temple', r: -Math.PI / 2 },
  )
  keepOut.push([980, -380, 16, 14], [420, -300, 10, 10], [1620, -300, 16, 14])
  const trees = (kind: string, spots: Plant[], seeds = [1, 2, 3]) => {
    const ok = spots.filter(roomy)
    seeds.forEach((s, i) =>
      root.add(
        scatter(
          tree(kind, s),
          leaves,
          ok.filter((_, k) => k % seeds.length === i),
          { cell: 300, shadow: true },
        ),
      ),
    )
  }
  const tint: Record<string, string[]> = {
    sakura: light ? ['#fff', '#ffe8f0', '#ffd6e4'] : ['#ffd0dc', '#f6b6c8', '#ffe2ea'],
    maple: light ? ['#fff', '#ffd0b0', '#ffe0c0'] : ['#e8a090', '#ffb090', '#d88070'],
    pine: ['#fff', '#d8e8d0', '#c8d8b8'],
  }
  const cc2 = new THREE.Color()
  const fb3 = (x: number, z: number) => {
    let v = 0,
      a = 0.5
    for (let o = 0; o < 4; o++) {
      v += a * (0.5 + 0.5 * Math.sin(x * 1.7 + Math.sin(z * 1.3 + o) * 2.1) * Math.cos(z * 1.9 - Math.sin(x * 0.9 + o * 2) * 1.7))
      x *= 2.03
      z *= 2.03
      a *= 0.5
    }
    return v / 0.9375
  }
  const spot = (kind: string, x: number, z: number, s: number) => ({
    x,
    y: heightAt(x, z) - 0.3,
    z,
    s,
    r: rand(0, 6),
    c: tint[kind][Math.floor(rand(0, 3))],
  })
  await slice()
  {
    const sak: Plant[] = [],
      map: Plant[] = [],
      pin: Plant[] = []
    // the lake shore in bloom, near and far
    for (let i = 0; i < n(90, 36); i++) {
      const left = i % 2,
        z = rand(-640, 20)
      sak.push(
        spot('sakura', left ? -110 - rand(0, 26) - Math.random() ** 2 * 90 : 230 + rand(0, 26) + Math.random() ** 2 * 90, z, rand(9, 15)),
      )
    } // both shores in bloom, framing Fuji
    // the pagoda's hill
    for (let i = 0; i < n(70, 30); i++) {
      const a = rand(0, Math.PI * 2),
        r = rand(18, 130)
      sak.push(spot('sakura', PAGODA[0] + Math.cos(a) * r, PAGODA[1] - 20 + Math.sin(a) * r, rand(9, 14)))
    }
    // around Inari: forest
    for (let i = 0; i < n(140, 60); i++) {
      const x = INARI[0] + rand(-120, 120),
        z = INARI[1] + rand(-320, 60)
      if (Math.abs(x - INARI[0]) > 9) (i % 4 ? map : pin).push(spot(i % 4 ? 'maple' : 'pine', x, z, rand(12, 20)))
    }
    // castle grounds: pines and blossom
    for (let i = 0; i < n(50, 20); i++) {
      const a = rand(0, Math.PI * 2),
        r = rand(110, 190)
      ;(i % 2 ? pin : sak).push(
        spot(i % 2 ? 'pine' : 'sakura', CASTLE[0] + Math.cos(a) * r, CASTLE[1] + Math.sin(a) * r * 0.8, rand(10, 16)),
      )
    }
    // the pavilion's pond and the garden: pines, maples in red
    for (let i = 0; i < n(110, 45); i++) {
      const a = rand(0, Math.PI * 2),
        r = rand(1.02, 1.6)
      ;(i % 3 ? map : pin).push(
        spot(
          i % 3 ? 'maple' : 'pine',
          basins[1][0] + Math.cos(a) * basins[1][2] * r,
          basins[1][1] + Math.sin(a) * basins[1][3] * r,
          rand(8, 14),
        ),
      )
    }
    // woods on the hillsides: blossom near the lake, autumn round Kyoto, pines further on
    for (const [hx, hz, hr] of hills)
      for (let i = 0; i < (hr * hr) / n(520, 2600); i++) {
        const a = rand(0, Math.PI * 2),
          r = hr * Math.sqrt(rand(0, 0.8)),
          x = hx + Math.cos(a) * r,
          z = hz + Math.sin(a) * r,
          h = heightAt(x, z)
        if (h < 4) continue
        const kind = x < 500 ? (i % 3 ? 'sakura' : 'pine') : x < 1700 ? (i % 3 ? 'maple' : 'pine') : 'pine'
        ;(kind === 'sakura' ? sak : kind === 'maple' ? map : pin).push(spot(kind, x, z, rand(11, 19)))
      }
    for (const [x, z] of [
      [ZEN[0] - 32, ZEN[1] - 22],
      [ZEN[0] + 34, ZEN[1] - 24],
      [ZEN[0] - 36, ZEN[1] + 8],
    ])
      map.push({ ...spot('maple', x, z, 9), keep: true })
    // pines on the little islands of the pavilion's pond
    for (const [x, z, sz] of PONDISLES) pin.push({ ...spot('pine', x, z, sz * 2.4), y: 0.6, keep: true })
    // along the railway and the hills
    for (let i = 0; i < n(80, 30); i++) pin.push(spot('pine', rand(-600, 2200), rand(-1100, -820), rand(14, 22)))
    // the mountain over the tunnel, thick with maples and pines round both its mouths
    for (let i = 0; i < n(150, 60); i++) {
      const x = rand(1560, 1820),
        z = RAIL_Z + rand(-110, 90)
      if (Math.abs(z - RAIL_Z) < 13 || heightAt(x, z) < 1.5) continue
      ;(i % 3 ? map : pin).push(spot(i % 3 ? 'maple' : 'pine', x, z, rand(10, 17)))
    }
    for (let i = 0; i < n(60, 24); i++) {
      const x = rand(TUN[1] - 120, TUN[1] + 10),
        z = RAIL_Z + rand(-90, 90)
      if (Math.abs(z - RAIL_Z) < 13 || heightAt(x, z) < 1.5) continue
      pin.push(spot('pine', x, z, rand(10, 16)))
    }
    for (const h of homes)
      for (let j = 0; j < 3; j++) {
        const a = h.r + j * 2.1 + rand(-0.4, 0.4),
          x = h.x + Math.sin(a) * 15,
          z = h.z + Math.cos(a) * 15
        const kind = h.x < 500 ? 'sakura' : h.x < 1700 ? 'maple' : 'pine'
        ;(kind === 'sakura' ? sak : kind === 'maple' ? map : pin).push({ ...spot(kind, x, z, rand(7, 11)), ok: true })
      }
    trees('sakura', sak)
    trees('maple', map)
    trees('pine', pin, [4, 5])
  }
  // far woods: the same trees, drawn once into a picture and stood up facing the camera (light to draw, so there can be many)
  await slice()
  {
    const kinds: [string, number][] = [
        ['sakura', 1],
        ['maple', 2],
        ['pine', 4],
        ['pine', 5],
      ],
      S = 256
    const rt = new THREE.WebGLRenderTarget(S * 2, S * 2)
    d.onDispose(() => rt.dispose())
    const bake = new THREE.Scene(),
      cam = new THREE.OrthographicCamera(-0.68, 0.68, 1.3, -0.06, -5, 5)
    bake.add(new THREE.AmbientLight(0xffffff, 1.5))
    const sunB = new THREE.DirectionalLight(0xffffff, 1.6)
    sunB.position.set(0.4, 1, 1)
    bake.add(sunB)
    const was = renderer.getRenderTarget(),
      clear = renderer.getClearColor(new THREE.Color()),
      alpha = renderer.getClearAlpha()
    renderer.setRenderTarget(rt)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    rt.scissorTest = true
    kinds.forEach(([kind, seed], i) => {
      const m = new THREE.Mesh(tree(kind, seed), leaves)
      m.rotation.y = 0.6
      bake.add(m)
      rt.viewport.set((i % 2) * S, Math.floor(i / 2) * S, S, S)
      rt.scissor.copy(rt.viewport)
      renderer.setRenderTarget(rt)
      renderer.render(bake, cam)
      bake.remove(m)
      m.geometry.dispose()
    })
    await slice()
    rt.scissorTest = false
    rt.viewport.set(0, 0, S * 2, S * 2)
    rt.scissor.set(0, 0, S * 2, S * 2)
    renderer.setRenderTarget(was)
    renderer.setClearColor(clear, alpha)
    const bm = new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: 0.5, side: THREE.DoubleSide })
    bm.onBeforeCompile = (q) => {
      q.vertexShader = q.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * objectNormal;')
        .replace(
          '#include <project_vertex>',
          `vec3 bc = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float bs = length(instanceMatrix[0].xyz);
          vec3 right = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * vec3(1., 0., 1.) + vec3(1e-5, 0., 0.));
          vec3 bw = bc + right * position.x * bs + vec3(0., position.y * bs, 0.); vec4 mvPosition = viewMatrix * vec4(bw, 1.);
          gl_Position = projectionMatrix * mvPosition;`,
        )
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(bw, 1.);')
    }
    bm.customProgramCacheKey = () => 'jp-board'
    const geos = kinds.map((_, i) => {
      const g = new THREE.PlaneGeometry(1.36, 1.36).translate(0, 0.62, 0),
        uv = g.attributes.uv
      for (let j = 0; j < uv.count; j++) uv.setXY(j, ((i % 2) + uv.getX(j)) / 2, (Math.floor(i / 2) + uv.getY(j)) / 2)
      return g
    })
    d.onDispose(() => geos.forEach((g) => g.dispose()))
    // far from the camera's way only: up close they would look flat
    const lists: Plant[][] = kinds.map(() => []),
      R = seeded(91),
      cc = new THREE.Color()
    const put = (x: number, z: number, s: number) => {
      const h = heightAt(x, z)
      if (
        h < -0.3 ||
        keepOut.some((r) => outside(x, z, r) < 0) ||
        !farFrom(x, z, 34) ||
        (x > 2240 && z < 200 && z > -900) ||
        (Math.abs(z - RAIL_Z) < 14 && x > 1200) ||
        (x > 1600 && x < 2250 && z > -145 && z < 85)
      )
        return
      const i =
        x < 500
          ? R() < 0.6
            ? 0
            : 2 + (R() < 0.5 ? 0 : 1)
          : x < 1700
            ? R() < 0.65
              ? 1
              : 2 + (R() < 0.5 ? 0 : 1)
            : 2 + (R() < 0.5 ? 0 : 1)
      const t = tint[['sakura', 'maple', 'pine', 'pine'][i]][Math.floor(R() * 3)]
      lists[i].push({
        x,
        y: h - 0.4,
        z,
        s,
        c: cc
          .set(t)
          .multiplyScalar(0.85 + R() * 0.25)
          .getHex(),
      })
    }
    // thick woods on every hill
    for (const [hx, hz, hr] of hills)
      for (let i = 0; i < (hr * hr) / n(32, 100); i++) {
        if ((i & 511) === 511) await slice()
        const a = R() * Math.PI * 2,
          r = hr * Math.sqrt(R() * 0.95)
        const x = hx + Math.cos(a) * r,
          z = hz + Math.sin(a) * r
        if (heightAt(x, z) > 3) put(x, z, 12 + R() * 9)
      }
    // copses and tree lines across the open land
    for (let i = 0; i < n(16000, 6000); i++) {
      if ((i & 1023) === 1023) await slice()
      const x = -800 + R() * 3100,
        z = -1200 + R() * 1600
      if (fb3(x * 0.006, z * 0.006) > 0.52) put(x, z, 9 + R() * 8)
    }
    await slice()
    for (let i = 0; i < lists.length; i++) {
      if (lists[i].length) root.add(scatter(geos[i], bm, lists[i], { cell: 400 }))
      await slice()
    }
    if (import.meta.env.DEV) window.__jpCount = { boards: lists.reduce((a, l) => a + l.length, 0) }
  }
  // grass everywhere around us: a field of tufts that travels with the camera (each tuft keeps its place on the ground and
  // jumps to the far side as we pass), standing on the land's heights, bending in the wind, thinning out with distance.
  // None on water, paving, roads, in the towns' houses or on the paths (the mask below).
  await slice()
  {
    // the land's heights (red) and where grass may grow (green), one texel per vertex of the ground
    const { Hs, nx, nz, X0, Z0, step } = HM,
      data = new Float32Array(nx * nz * 2)
    for (let k = 0; k < nx * nz; k++) {
      data[k * 2] = Hs[k]
      data[k * 2 + 1] = Hs[k] > -0.08 ? 1 : 0
    }
    const bare = (x0: number, z0: number, x1: number, z1: number) => {
      for (let j = Math.max(0, Math.floor((z0 - Z0) / step)); j <= Math.min(nz - 1, Math.ceil((z1 - Z0) / step)); j++)
        for (let i = Math.max(0, Math.floor((x0 - X0) / step)); i <= Math.min(nx - 1, Math.ceil((x1 - X0) / step)); i++)
          data[(j * nx + i) * 2 + 1] = 0
    }
    for (const [cx, cz, hw, hd] of keepOut) bare(cx - hw + 1, cz - hd + 1, cx + hw - 1, cz + hd - 1)
    bare(INARI[0] - 3, INARI[1] - 240, INARI[0] + 3, INARI[1] + 60) // the path up through the torii
    const tex = new THREE.DataTexture(data, nx, nz, THREE.RGFormat, THREE.FloatType)
    tex.needsUpdate = true
    d.onDispose(() => tex.dispose())
    // two fields: fine tufts near us, and bigger, sparser ones out to the distance, so the grass never ends in a ring.
    // Across the land it comes in drifts: thick here, thin there, short in places and long in others (noise)
    const field = (RAD: number, GAP: number, blades: number, wide: number, big: number, from: number, seed: number, key: string) => {
      const pos = [],
        col = [],
        R = seeded(seed)
      for (let b = 0; b < blades; b++) {
        // dark at the root, a little lighter at the tip, the colour of the ground's grass
        const a = R() * Math.PI,
          ox = (R() - 0.5) * 0.9,
          oz = (R() - 0.5) * 0.9,
          h = 0.22 + R() * 0.38,
          w = (0.018 + R() * 0.02) * wide,
          lean = (R() - 0.5) * 0.28
        const dx = Math.cos(a) * w,
          dz = Math.sin(a) * w
        pos.push(ox - dx, 0, oz - dz, ox + dx, 0, oz + dz, ox + lean, h, oz + lean * 0.5)
        col.push(0.16, 0.22, 0.09, 0.16, 0.22, 0.09, 0.46, 0.54, 0.24)
      }
      const g = new THREE.InstancedBufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
      g.setAttribute(
        'normal',
        new THREE.Float32BufferAttribute(
          pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
          3,
        ),
      )
      const side = Math.floor((RAD! * 2) / GAP),
        count = side * side,
        ofs = new Float32Array(count * 2)
      for (let j = 0; j < side; j++)
        for (let i = 0; i < side; i++) {
          const k = (j * side + i) * 2
          ofs[k] = (i + R()) * GAP
          ofs[k + 1] = (j + R()) * GAP
        }
      g.setAttribute('ofs', new THREE.InstancedBufferAttribute(ofs, 2))
      g.instanceCount = count
      d.onDispose(() => g.dispose())
      const gm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
      gm.onBeforeCompile = (q) => {
        Object.assign(q.uniforms, {
          wTime: time,
          hmap: { value: tex },
          hm: { value: new THREE.Vector4(X0, Z0, step, RAD) },
          hsz: { value: new THREE.Vector2(nx, nz) },
        })
        q.vertexShader = `uniform float wTime; uniform sampler2D hmap; uniform vec4 hm; uniform vec2 hsz; attribute vec2 ofs;
          float hgt(ivec2 c){ return texelFetch(hmap, clamp(c, ivec2(0), ivec2(hsz) - 1), 0).r; }
          float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }\n${q.vertexShader}`
          .replace(
            '#include <begin_vertex>',
            `
          vec3 transformed = position;
          { float S = hm.w * 2.; vec2 w = ofs + S * floor((cameraPosition.xz - ofs + hm.w) / S);
            vec2 gc = (w - hm.xy) / hm.z; ivec2 c = ivec2(floor(gc)); vec2 f = fract(gc);
            float h = mix(mix(hgt(c), hgt(c + ivec2(1, 0)), f.x), mix(hgt(c + ivec2(0, 1)), hgt(c + ivec2(1, 1)), f.x), f.y);
            vec2 inside = step(vec2(0.), gc) * step(gc, hsz - 1.);
            float grow = texelFetch(hmap, clamp(ivec2(floor(gc + .5)), ivec2(0), ivec2(hsz) - 1), 0).g * inside.x * inside.y;
            float r = fract(sin(dot(ofs, vec2(12.9898, 78.233))) * 43758.5453), r2 = fract(r * 17.31);
            float dist = distance(vec3(w.x, h, w.y), cameraPosition);
            float fade = smoothstep(hm.w * .98, hm.w * .5, dist) * ${from > 0 ? `smoothstep(${(from * 0.75).toFixed(1)}, ${from.toFixed(1)}, dist)` : '1.'} * grow;
            float thick = smoothstep(.18, .62, vn(w * .045) * .7 + vn(w * .013 + 9.) * .5), tall = mix(.5, 1.7, smoothstep(.25, .8, vn(w * .02 + 3.)));
            float sc = (.75 + .6 * r) * fade * step(r2, thick + .12) * ${big.toFixed(2)}, a = r2 * 6.2832; transformed.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * transformed.xz; transformed *= sc; transformed.y *= tall;
            float up = position.y / .8;
            transformed.x += sin(wTime * 1.6 + w.x * .3 + w.y * .2) * .14 * up * up * sc; transformed.z += cos(wTime * 1.3 + w.y * .3) * .09 * up * up * sc;
            transformed += vec3(w.x, h - .06, w.y);
            vColor.rgb *= mix(vec3(.85, .95, .7), vec3(1.1, 1.02, .8), r2) * (.85 + .3 * fract(r * 5.7)) * mix(.9, 1.1, tall - .5) * ${light ? '1.15' : '1.'}; }`,
          )
          .replace(
            '#include <project_vertex>',
            'vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;',
          )
          .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(transformed, 1.);')
      }
      gm.customProgramCacheKey = () => key
      const m = new THREE.Mesh(g, gm)
      m.frustumCulled = false
      root.add(m)
      return count
    }
    const near = field(n(75, 52), n(1.05, 1.8), 14, 1, 1, 0, 17, 'jp-grass3n')
    const far = field(n(220, 140), n(3.8, 5.5), 5, 3, 2.4, n(60, 42), 18, 'jp-grass3f')
    if (import.meta.env.DEV) window.__jpCount!.grass = near + far
  }
  await breathe()

  // ---------------------------------------------------------------- Lake Kawaguchi and the pagoda
  const touchable: THREE.Group[] = []
  {
    for (let i = 0; i < 3; i++) {
      const b = place(boat(), [20, 90, 40][i], 0.1, [-60, -140, -250][i], rand(0, 6))
      b.userData = { y: 0.1, ph: rand(0, 6) }
      touchable.push(b)
      ctx.touch?.add(b, { lift: 0.7 })
    }
    place(pagoda(), PAGODA[0], heightAt(...PAGODA) - 0.6, PAGODA[1], 0.3)
    // stone steps up the hill, and lanterns along them
    const k = new Kit()
    for (let i = 0; i < 40; i++) {
      const z = PAGODA[1] + 30 + i * 3,
        x = PAGODA[0] + 6 + i * 0.8
      k.box(6, 0.6, 3, 0x8a8478, x, heightAt(x, z) - 0.3, z, 0, 'stone')
    }
    for (let i = 0; i < 6; i++) {
      const z = PAGODA[1] + 36 + i * 18,
        x = PAGODA[0] + 11 + i * 3.6
      stoneLantern(k, x, heightAt(x, z) - 0.2, z, 1, light)
    }
    place(k, 0, 0, 0)
  }
  await breathe()

  // ---------------------------------------------------------------- Fushimi Inari: a tunnel of torii up the hill
  {
    const gate = torii(4.6).geometries()
    const along = []
    for (let i = 0; i < TORII; i++) {
      const z = INARI[1] + 10 - i * 2.1,
        x = INARI[0]
      along.push([x, heightAt(x, z) - 0.1, z, 0])
    }
    const o = new THREE.Object3D()
    for (const [k, geo] of Object.entries(gate)) {
      const im = new THREE.InstancedMesh(geo, mats[k] ?? solid, along.length)
      along.forEach(([x, y, z, r], i) => {
        o.position.set(x, y, z)
        o.rotation.set(0, r, 0)
        o.scale.setScalar(1 + (i % 7 === 0 ? 0.08 : 0))
        o.updateMatrix()
        im.setMatrixAt(i, o.matrix)
      })
      im.castShadow = im.receiveShadow = true
      im.computeBoundingSphere()
      root.add(im)
    }
    // the big gate at the foot, and fox guardians
    place(torii(11), INARI[0], heightAt(INARI[0], INARI[1] + 30), INARI[1] + 30)
    const k = new Kit()
    for (const s of [-1, 1])
      k.at(INARI[0] + s * 7, heightAt(INARI[0], INARI[1] + 22), INARI[1] + 22, 0, () => {
        k.box(1.6, 1.4, 1.6, 0x8a8478, 0, 0, 0, 0, 'stone')
        k.add(new THREE.SphereGeometry(0.5, 10, 8).scale(0.7, 1.2, 0.9), 0xe8e2d4, 0, 2.1, 0)
        k.add(new THREE.ConeGeometry(0.15, 0.4, 6), 0xe8e2d4, -0.18, 2.85, 0.1)
        k.add(new THREE.ConeGeometry(0.15, 0.4, 6), 0xe8e2d4, 0.18, 2.85, 0.1)
        k.add(new THREE.BoxGeometry(0.6, 0.3, 0.1), 0xc8321e, 0, 1.75, 0.38)
      })
    // the worship hall at the foot of the mountain: vermilion posts, white walls, a green copper roof
    k.at(INARI[0], heightAt(INARI[0], INARI[1] + 58), INARI[1] + 58, Math.PI, () => {
      k.box(24, 1.2, 14, 0x8a8478, 0, -0.4, 0, 0, 'stone')
      k.box(20, 5.6, 10, 0xf0ece2, 0, 0.8, 0, 0, 'plaster')
      for (let i = 0; i < 7; i++) for (const zz of [-5.6, 5.6]) k.post(0.32, 5.8, 0xd2381f, -9.6 + i * 3.2, 0.8, zz, 'wood', 10)
      k.box(21, 0.6, 12, 0xd2381f, 0, 6.2, 0, 0, 'wood')
      for (let i = 0; i < 5; i++) k.box(2.4, 3.6, 0.1, 0x3a2516, -6 + i * 3, 0.8, 5.08, 0, 'wood') // doors
      k.add(roof(14, 9, 5.4, { lift: 1.6, sag: 1.5 }), 0x4f7a6a, 0, 6.8, 0)
      k.add(new THREE.CylinderGeometry(0.4, 0.4, 10, 8).rotateZ(Math.PI / 2), 0x3e6457, 0, 12.2, 0)
      for (let i = 0; i < 3; i++) k.box(6 - i * 1.2, 0.4, 2.4, 0x8a8478, 0, -0.4 + i * 0.4, 7.4 + (2 - i) * 1, 0, 'stone') // steps
      k.add(new THREE.CylinderGeometry(0.06, 0.06, 6, 6).rotateZ(Math.PI / 2), 0xf2e6c8, 0, 5.4, 5.3) // the straw rope (shimenawa)
      for (const sx of [-1, 1]) stoneLantern(k, sx * 9, 0, 10, 1.3, light)
    })
    place(k, 0, 0, 0)
  }
  await breathe()

  // ---------------------------------------------------------------- Himeji Castle on its moat
  {
    place(castle(), CASTLE[0], 1.6, CASTLE[1], 0)
    const k = new Kit(),
      [cx, cz] = CASTLE,
      [, , mw, md] = MOAT,
      [, , iw, id] = ISLE
    // the island: sloping walls of fitted stone (ishigaki), grass on top
    const slab = (w: number, d: number, h: number, spread: number) => {
      const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0)
      const q = g.attributes.position
      for (let i = 0; i < q.count; i++)
        if (q.getY(i) < 0.01) {
          q.setX(i, q.getX(i) * (1 + spread / w))
          q.setZ(i, q.getZ(i) * (1 + spread / d))
        }
      g.computeVertexNormals()
      return g
    }
    k.add(slab(iw * 2, id * 2, 4.2, 5), 0x8f897d, cx, -2.6, cz, 0, 'stone')
    k.box(iw * 2 - 0.4, 0.1, id * 2 - 0.4, 0x5f6a3e, cx, 1.55, cz) // the lawn
    // the moat's outer walls
    for (const [x, z, w, dd] of [
      [cx, cz - md - 1.5, mw * 2 + 6, 3],
      [cx, cz + md + 1.5, mw * 2 + 6, 3],
      [cx - mw - 1.5, cz, 3, md * 2],
      [cx + mw + 1.5, cz, 3, md * 2],
    ])
      k.box(w, 3.2, dd, 0x8f897d, x, -2.6, z, 0, 'stone')
    // white walls with tiled caps (dobei) round the island, a gap for the gate
    const wall = (x0: number, z0: number, x1: number, z1: number) => {
      const L = Math.hypot(x1 - x0, z1 - z0),
        a = Math.atan2(-(z1 - z0), x1 - x0)
      k.box(L, 2.2, 0.7, 0xeee8dc, (x0 + x1) / 2, 1.6, (z0 + z1) / 2, a, 'plaster')
      k.add(roof(L / 2 + 0.3, 0.8, 0.5, { gable: true, lift: 0.05, sag: 1 }), 0x3e434a, (x0 + x1) / 2, 3.8, (z0 + z1) / 2, a, 'tile')
      for (let t = 2; t < L - 1; t += 3.2) k.box(0.5, 0.3, 0.1, 0x2a2c30, x0 + ((x1 - x0) * t) / L, 2.7, z0 + ((z1 - z0) * t) / L, a)
    }
    const e = 1.2
    wall(cx - iw + e, cz - id + e, cx + iw - e, cz - id + e)
    wall(cx - iw + e, cz - id + e, cx - iw + e, cz + id - e)
    wall(cx + iw - e, cz - id + e, cx + iw - e, cz + id - e)
    wall(cx - iw + e, cz + id - e, cx - 6, cz + id - e)
    wall(cx + 6, cz + id - e, cx + iw - e, cz + id - e)
    // the gate over the way in, and a wooden bridge across the moat
    k.at(cx, 1.6, cz + id - e, 0, () => {
      for (const sx of [-1, 1]) k.box(2.4, 5, 3, 0xeee8dc, sx * 5, 0, 0, 0, 'plaster')
      k.box(12.4, 3, 3.4, 0xeee8dc, 0, 5, 0, 0, 'plaster')
      for (const sx of [-1, 1]) k.box(1.4, 1, 0.1, 0x1d1f22, sx * 3, 6, 1.72)
      k.add(roof(7.6, 3, 2.4, { lift: 0.8 }), 0x434b55, 0, 8, 0, 0, 'tile')
      for (const sx of [-1, 1]) k.box(1.8, 4.6, 0.25, 0x3a2516, sx * 1.9, 0, -0.4, sx * 0.5, 'wood') // the doors, standing open
    })
    k.box(9, 0.4, md - id + 4, 0x6a4a32, cx, 1.2, cz + (md + id) / 2, 0, 'wood')
    for (const sx of [-1, 1]) {
      k.box(0.2, 0.2, md - id + 4, 0x4a3220, cx + sx * 4.4, 2.4, cz + (md + id) / 2, 0, 'wood')
      for (let t = 0; t <= 8; t++) k.post(0.14, 3.6, 0x4a3220, cx + sx * 4.4, -2, cz + id + (t * (md - id)) / 8, 'wood')
    }
    place(k, 0, 0, 0)
  }
  await breathe()

  // ---------------------------------------------------------------- the Golden Pavilion and the Zen garden
  {
    place(pavilion(), KINKAKU[0], 0.4, KINKAKU[1], 0)
    place(bridge(22, 3.4, 3), KINKAKU[0] + 96, 0, KINKAKU[1] + 70, Math.PI / 2)
    const k = new Kit()
    // rocks standing in the pond and set along its shore, and the islands with their pines
    const [px, pz, prx, prz] = basins[1]
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2),
        r = rand(0.25, 0.8)
      if (Math.abs(px + Math.cos(a) * prx * r - KINKAKU[0]) < 40) continue
      k.add(
        new THREE.DodecahedronGeometry(rand(0.8, 2.2), 1).scale(1, rand(0.5, 0.9), 1),
        0x6e6a62,
        px + Math.cos(a) * prx * r,
        0,
        pz + Math.sin(a) * prz * r,
        0,
        'rock',
      )
    }
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * Math.PI * 2 + rand(0, 0.05)
      let r = 1.1
      while (r > 0.6 && heightAt(px + Math.cos(a) * prx * r, pz + Math.sin(a) * prz * r) < 0.1) r -= 0.02
      if (Math.abs(px + Math.cos(a) * prx * r - KINKAKU[0]) < 14 && pz + Math.sin(a) * prz * r < KINKAKU[1] + 12) continue
      k.add(
        new THREE.DodecahedronGeometry(rand(0.6, 1.5), 1).scale(1, 0.6, 1),
        0x77716a,
        px + Math.cos(a) * prx * r,
        0.1,
        pz + Math.sin(a) * prz * r,
        0,
        'rock',
      )
    }
    for (const [x, z, sz] of PONDISLES) {
      k.add(new THREE.SphereGeometry(sz, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.25, 0.8), 0x4a5a32, x, -0.2, z)
      for (let j = 0; j < 5; j++) {
        const a = j * 1.3
        k.add(
          new THREE.DodecahedronGeometry(sz * 0.25, 1).scale(1, 0.6, 1),
          0x6e6a62,
          x + Math.cos(a) * sz * 0.9,
          0,
          z + Math.sin(a) * sz * 0.7,
          0,
          'rock',
        )
      }
    }
    // the garden: raked gravel, stones in moss, a wooden veranda (Ryoan-ji)
    const gw = 46,
      gd = 22
    k.box(gw, 0.3, gd, 0xd8d2c4, ZEN[0], -0.2, ZEN[1])
    k.box(gw + 0.6, 0.35, 0.3, 0x5a5650, ZEN[0], -0.2, ZEN[1] - gd / 2, 0, 'rock')
    k.box(0.3, 0.35, gd, 0x5a5650, ZEN[0] - gw / 2, -0.2, ZEN[1], 0, 'rock')
    k.box(0.3, 0.35, gd, 0x5a5650, ZEN[0] + gw / 2, -0.2, ZEN[1], 0, 'rock') // the kerb of tiles round the gravel
    for (let i = 0; i < 40; i++) k.box(gw - 1, 0.05, 0.08, 0xbdb6a6, ZEN[0], 0.1, ZEN[1] - gd / 2 + 0.4 + i * 0.54) // the raked lines
    for (const [x, z, s] of [
      [-14, -4, 2.2],
      [-12, -2, 1.2],
      [-4, 3, 2.6],
      [-2, 5, 1],
      [6, -5, 1.8],
      [8, -3, 1.1],
      [15, 2, 2.4],
      [17, 4, 1.3],
      [-17, 6, 1.4],
    ]) {
      k.add(new THREE.CylinderGeometry(s * 1.9, s * 2.1, 0.25, 14), 0x4a5a32, ZEN[0] + x, 0.05, ZEN[1] + z) // moss
      k.add(new THREE.DodecahedronGeometry(s, 1).scale(1.2, 0.8, 1), 0x6a665e, ZEN[0] + x, s * 0.4, ZEN[1] + z, rand(0, 6), 'rock')
      for (let r = 1; r <= 3; r++)
        k.add(new THREE.TorusGeometry(s * (1.9 + r * 0.55), 0.04, 3, 40).rotateX(Math.PI / 2), 0xbdb6a6, ZEN[0] + x, 0.12, ZEN[1] + z) // raked rings round each group
    }
    k.box(gw + 6, 0.9, 5, 0x5a3c26, ZEN[0], 0, ZEN[1] + gd / 2 + 2.6, 0, 'wood') // veranda
    for (let i = 0; i < 14; i++) k.post(0.14, 0.9, 0x3a2516, ZEN[0] - gw / 2 - 2 + (i * (gw + 4)) / 13, -0.1, ZEN[1] + gd / 2 + 0.4, 'wood')
    k.box(gw + 6, 4, 0.4, 0xcdbfa4, ZEN[0], 0, ZEN[1] - gd / 2 - 0.4, 0, 'plaster') // the earthen wall, stained with age
    k.add(roof(gw / 2 + 3.5, 0.9, 0.6, { gable: true, lift: 0.05, sag: 1 }), 0x3a3d42, ZEN[0], 4, ZEN[1] - gd / 2 - 0.4, 0, 'tile')
    for (const sx of [-1, 1]) {
      k.box(0.4, 4, gd + 2, 0xcdbfa4, ZEN[0] + sx * (gw / 2 + 2.8), 0, ZEN[1] - 1, 0, 'plaster')
      k.add(
        roof(gd / 2 + 1.2, 0.9, 0.6, { gable: true, lift: 0.05, sag: 1 }).rotateY(Math.PI / 2),
        0x3a3d42,
        ZEN[0] + sx * (gw / 2 + 2.8),
        4,
        ZEN[1] - 1,
        0,
        'tile',
      )
    }
    k.box(gw + 4, 4.6, 14, 0x3e2a1c, ZEN[0], 0.9, ZEN[1] + gd / 2 + 13, 0, 'wood') // the hall behind the veranda
    for (let i = 0; i < 12; i++) k.box(3.4, 3.2, 0.08, 0xe9e0c8, ZEN[0] - gw / 2 + 2 + i * 3.8, 1.3, ZEN[1] + gd / 2 + 5.95) // shoji
    k.add(roof(gw / 2 + 5, 10, 6, { lift: 1.4 }), 0x34373d, ZEN[0], 5.5, ZEN[1] + gd / 2 + 13, 0, 'tile')
    place(k, 0, 0, 0)
    // stone lanterns you can touch
    for (const [x, z] of [
      [KINKAKU[0] - 40, KINKAKU[1] + 140],
      [KINKAKU[0] + 50, KINKAKU[1] + 142],
      [ZEN[0] - 26, ZEN[1] + 16],
      [ZEN[0] + 26, ZEN[1] + 16],
    ]) {
      const lk = new Kit()
      stoneLantern(lk, 0, 0, 0, 1.2, light)
      const g = place(lk, x, heightAt(x, z) - 0.2, z)
      ctx.touch?.add(g, { lift: 0.5 })
    }
  }
  const lamps: THREE.PointLight[] = []
  const lamp = (x: number, y: number, z: number, power: number, dist: number) => {
    const l = new THREE.PointLight(light ? 0xffd8b0 : 0xffa860, 0, dist, 1.6)
    l.position.set(x, y, z)
    l.userData.power = power
    root.add(l)
    lamps.push(l)
    return l
  }
  lamp(ZEN[0], 3, ZEN[1] + 16, 60, 40)
  await breathe()

  // ---------------------------------------------------------------- Gion: townhouses, lanterns, the Yasaka pagoda at the end
  const lanterns: THREE.Group[] = [],
    gionModels: CopyPlace[] = []
  {
    const k = new Kit(),
      R = seeded(4)
    for (const s of [-1, 1]) {
      let z = GION[1] + 6
      while (z > GION[1] - 300) {
        if (z > GION[1] - 120) {
          gionModels.push({ p: [GION[0] + s * 10.6, -0.05, z - 3.4], r: s > 0 ? -Math.PI / 2 : Math.PI / 2 })
          z -= 6.9
          continue
        } // the near ones: the downloaded machiya
        const w = 6 + R() * 3
        machiya(k, GION[0] + s * 12.5, z - w / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2, w, R, light)
        z -= w + 0.2
      }
    }
    k.box(14, 0.12, 330, 0x7a756c, GION[0], 0, GION[1] - 155, 0, 'stone') // the stone-paved lane
    for (const sx of [-1, 1]) k.box(0.5, 0.16, 330, 0x55524c, GION[0] + sx * 7.2, 0, GION[1] - 155, 0, 'rock') // gutters
    // a few things along the street: benches with red cloth, potted pines, a rickshaw
    for (let i = 0; i < 6; i++) {
      const sx = i % 2 ? 1 : -1,
        z = GION[1] - 30 - i * 46
      k.box(2.4, 0.5, 0.8, 0xb3362b, GION[0] + sx * 5.8, 0.12, z)
      k.post(0.5, 0.9, 0x6a5a48, GION[0] + sx * 6.2, 0.12, z + 6, 'rock')
    }
    k.at(GION[0] - 3.5, 0.12, GION[1] - 70, 0.3, () => {
      for (const sx of [-1, 1]) k.add(new THREE.TorusGeometry(0.75, 0.06, 6, 20).rotateY(Math.PI / 2), 0x1c1c1c, sx * 0.7, 0.75, 0)
      k.box(1.2, 0.9, 1, 0x2a1a14, 0, 1, -0.1)
      k.box(1.3, 0.1, 1.2, 0xb3362b, 0, 1.4, -0.1)
      for (const sx of [-1, 1]) k.box(0.06, 0.06, 2.4, 0x2a1a14, sx * 0.5, 0.8, 1.5, 0, 'wood')
    })
    await slice()
    place(k, 0, 0, 0)
    await slice()
    place(pagoda(), GION[0], 0, GION[1] - 330, 0.6)
    await slice()
    // the street in from the Zen garden
    const sk = new Kit(),
      SR = seeded(93)
    for (const h of street.houses) machiya(sk, h.x, h.z, h.r, h.w, SR, light)
    for (const [x, z, len, ry] of street.lane) sk.box(10, 0.12, len + 0.6, 0x7a756c, x, 0, z, ry, 'stone')
    await slice()
    place(sk, 0, heightAt(1380, -420) - 0.06, 0)
    await slice()
    for (let i = 0; i < street.houses.length; i += 3) {
      // lanterns hung at the doors
      const h = street.houses[i],
        lk = new Kit(),
        fx = Math.sin(h.r),
        fz = Math.cos(h.r)
      lk.add(new THREE.CapsuleGeometry(0.4, 0.6, 4, 12), light ? 0xff9a7a : 0xff5a3a, 0, -0.8, 0, 0, 'glow')
      const g = place(lk, h.x + fx * 7.3, 3.7, h.z + fz * 7.3)
      g.userData.ph = rand(0, 6)
      lanterns.push(g)
    }
    // red paper lanterns on both sides, swaying
    for (let i = 0; i < n(18, 8); i++) {
      const lk = new Kit(),
        s = i % 2 ? 1 : -1,
        z = GION[1] - 14 - Math.floor(i / 2) * 30
      lk.add(new THREE.CapsuleGeometry(0.45, 0.7, 4, 12), light ? 0xff9a7a : 0xff5a3a, 0, -0.9, 0, 0, 'glow')
      lk.box(0.5, 0.12, 0.5, 0x161616, 0, -0.2, 0)
      lk.box(0.5, 0.12, 0.5, 0x161616, 0, -1.92, 0)
      const g = place(lk, GION[0] + s * 6.2, 4.4, z)
      g.userData.ph = rand(0, 6)
      lanterns.push(g)
      ctx.touch?.add(g, { lift: 0.4 })
      if (i % 4 === 0) lamp(GION[0] + s * 5.6, 3.2, z, 50, 26)
    }
  }
  await breathe()

  await slice()
  // ---------------------------------------------------------------- the railway, the tunnel, the rice fields, the bullet train
  let train = null,
    tunnelLamp = null,
    wire = null
  await slice()
  {
    const k = new Kit(),
      X0 = 1436,
      X1 = TERM + 6,
      L = X1 - X0,
      mid = (X0 + X1) / 2,
      bed = RAIL_Y - 0.18
    // the line: a bed of ballast, sleepers, two rails; at grade from the platform at Gion to the end of the line in Shibuya
    k.box(L, bed + 0.1, 4.6, 0x77726a, mid, -0.1, RAIL_Z, 0, 'stone')
    for (let x = X0 + 0.6; x < X1; x += 1.2) k.box(0.3, 0.12, 2.7, 0x5a5048, x, bed - 0.06, RAIL_Z)
    for (const s of [-0.75, 0.75]) k.box(L, 0.18, 0.12, 0x6a6e74, mid, bed, RAIL_Z + s)
    // the overhead wire, on masts every 50 m out in the open
    for (let x = X0 + 10; x < X1; x += 50) {
      if (x > TUN[0] - 6 && x < TUN[1] + 6) continue
      k.box(0.35, RAIL_Y + 8, 0.35, 0x8a8c90, x, 0, RAIL_Z - 4.4)
      k.box(0.22, 0.22, 5.4, 0x8a8c90, x, RAIL_Y + 7.6, RAIL_Z - 1.8)
      k.box(0.08, 2.2, 0.08, 0x8a8c90, x, RAIL_Y + 5.5, RAIL_Z)
    }
    const wk = new Kit() // the wire itself: hidden while we ride, when it would run right past our eyes
    for (const [x0, x1] of [
      [X0, TUN[0] - 3],
      [TUN[1] + 3, X1],
    ])
      wk.box(x1 - x0, 0.05, 0.05, 0x2a2c30, (x0 + x1) / 2, RAIL_Y + 5.5, RAIL_Z)
    wire = place(wk, 0, 0, 0)
    // Gion's platform, behind the pagoda: a raised edge with the yellow tactile line, a canopy at the far end, benches
    const P0 = 1446,
      P1 = 1662,
      pz = RAIL_Z + 5.1
    k.box(P1 - P0, 1.3, 6, 0xb8b4aa, (P0 + P1) / 2, -0.1, pz, 0, 'stone')
    k.box(P1 - P0, 0.03, 0.4, 0xe8c23a, (P0 + P1) / 2, 1.2, pz - 2.2)
    for (const [a, b] of [
      [P0, 1504],
      [1528, P1],
    ])
      k.box(b - a, 0.9, 0.12, 0x6a6a6e, (a + b) / 2, 1.2, pz + 2.95) // the fence behind, open where the steps come up
    for (let i = 0; i < 4; i++) k.box(24, 0.3 * (i + 1), 1, 0xa8a49a, 1516, -0.1, pz + 6.5 - i, 0, 'stone')
    k.box(110, 0.12, 50, 0x7a756c, 1510, -0.06, RAIL_Z + 36, 0, 'stone') // the square round the pagoda, paved like the lane
    for (let x = P0 + 6; x < 1516; x += 8) k.post(0.14, 4.2, 0x3a3d44, x, 1.2, pz + 1.8)
    k.box(1516 - P0, 0.3, 5.2, 0x4a5058, (P0 + 1516) / 2, 5.4, pz + 0.4, 0, 'tile')
    for (let x = P0 + 10; x < 1516; x += 16) k.box(3, 0.08, 0.3, 0xfff2d8, x, 5.36, pz - 0.6, 0, 'glow')
    for (const x of [1480, 1540, 1600]) {
      k.box(2.2, 0.45, 0.6, 0x9a5a3a, x, 1.2, pz + 1.9, 0, 'wood')
      k.box(2.2, 0.6, 0.1, 0x9a5a3a, x, 1.65, pz + 2.2, 0, 'wood')
    }
    for (const x of [1500, 1590]) {
      k.box(0.16, 2.6, 0.16, 0x3a3d44, x, 1.2, pz - 1.2)
      k.box(2.6, 0.8, 0.12, 0x1d2a5a, x, 3.4, pz - 1.2)
    } // the station's name boards
    // the two mouths of the tunnel: a concrete face with an arched opening, set into the mountain
    const F = RAIL_Y - 0.3,
      A = RAIL_Y + 2.6,
      RT = 5.6,
      prof = [[-RT, F]]
    for (let i = 0; i <= 18; i++) {
      const t = Math.PI - (i / 18) * Math.PI
      prof.push([Math.cos(t) * RT, A + Math.sin(t) * RT])
    }
    prof.push([RT, F])
    const face = new THREE.Shape([V2(-13, F - 0.4), V2(13, F - 0.4), V2(13, RAIL_Y + 15), V2(-13, RAIL_Y + 15)])
    face.holes.push(new THREE.Path(prof.map(([z, y]) => V2(z, y)).reverse()))
    const faceG = new THREE.ExtrudeGeometry(face, { depth: 3.2, bevelEnabled: false, curveSegments: 4 }).rotateY(Math.PI / 2)
    k.add(faceG.clone(), 0x9a968c, TUN[0] - 3.2, 0, RAIL_Z, 0, 'stone')
    k.add(faceG, 0x9a968c, TUN[1], 0, RAIL_Z, 0, 'stone')
    for (const x of [TUN[0] - 3.6, TUN[1] + 3.6]) k.box(0.8, 1.2, 27, 0x8a867c, x, RAIL_Y + 14.4, RAIL_Z, 0, 'stone') // the cornice
    // inside: a long vault, dark but for a lamp every 12 m; the train and we are lit by them as they pass
    {
      const pos = [],
        idx = [],
        n = Math.ceil((TUN[1] - TUN[0]) / 4),
        m = prof.length
      for (let i = 0; i <= n; i++) {
        const x = TUN[0] + ((TUN[1] - TUN[0]) * i) / n
        for (const [z, y] of prof) pos.push(x, y, RAIL_Z + z)
      }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m - 1; j++) {
          const a0 = i * m + j,
            b0 = a0 + m
          idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1)
        }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setIndex(idx)
      const vm = new THREE.MeshBasicMaterial({ color: light ? 0x6a6660 : 0x4a4640, side: THREE.DoubleSide })
      vm.onBeforeCompile = (q) => {
        q.vertexShader = `varying vec3 vTp;\n${q.vertexShader}`.replace('#include <fog_vertex>', '#include <fog_vertex>\nvTp = position;')
        q.fragmentShader = `varying vec3 vTp;\n${q.fragmentShader}`.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          { float d = abs(fract(vTp.x / 12.) - .5) * 12.; float up = smoothstep(${(RAIL_Y + 1).toFixed(1)}, ${(RAIL_Y + 6).toFixed(1)}, vTp.y);
            float ring = step(.92, fract(vTp.x / 4.)) * .25; // the joints between the rings of the lining
            diffuseColor.rgb *= (.1 + .9 * exp(-d * d / 14.) * (.35 + .65 * up)) * (1. - ring);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, .9, .6), .6); }`,
        )
      }
      vm.customProgramCacheKey = () => 'jp-vault'
      root.add(new THREE.Mesh(g, vm))
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(TUN[1] - TUN[0], RT * 2).rotateX(-Math.PI / 2), vm)
      floor.position.set((TUN[0] + TUN[1]) / 2, F + 0.02, RAIL_Z)
      root.add(floor)
      for (let x = TUN[0] + 6; x < TUN[1]; x += 12)
        for (const s of [-1, 1]) k.box(0.25, 0.25, 1.6, 0xffc070, x, RAIL_Y + 5.6, RAIL_Z + s * 4.2, s * 0.5, 'glow')
      tunnelLamp = new THREE.PointLight(0xffb060, 0, 30, 1.4)
      root.add(tunnelLamp)
    }
    // out in Tokyo: walls either side of the line, then the end of the line under a long roof
    const T0 = 2420,
      R0 = T0 + 50 // the roof starts past where we climb off the train
    for (const s of [-1, 1]) k.box(T0 - TUN[1] - 3, 1.6, 0.4, 0x8a8c90, (TUN[1] + 3 + T0) / 2, -0.1, RAIL_Z + s * 6.5, 0, 'stone')
    for (const s of [-1, 1]) {
      k.box(TERM - T0, 1.3, 5, 0xb8b4aa, (T0 + TERM) / 2, -0.1, RAIL_Z + s * 4.6, 0, 'stone')
      k.box(TERM - T0, 0.03, 0.4, 0xe8c23a, (T0 + TERM) / 2, 1.2, RAIL_Z + s * 2.3)
    }
    for (let x = R0 + 6; x < TERM; x += 14) for (const s of [-1, 1]) k.post(0.2, 7.4, 0xc8ccd2, x, 1.2, RAIL_Z + s * 5.6)
    k.box(TERM - R0 + 8, 0.5, 15, 0xd8dce4, (R0 + TERM) / 2 + 2, 8.6, RAIL_Z, 0, 'tile')
    for (let x = R0 + 4; x < TERM; x += 9) k.box(4, 0.08, 0.5, 0xf4f8ff, x, 8.56, RAIL_Z, 0, 'glow')
    k.box(10, 12, 28, 0x7a808a, TERM + 5.5, -0.1, RAIL_Z) // the station building at the head of the avenue
    k.box(1.2, 1.4, 3.4, 0xd8321e, TERM + 1, RAIL_Y, RAIL_Z) // the buffer stop
    // rice paddies, south of Gion's station: shallow water between low banks
    for (let i = 0; i < 14; i++)
      for (let j = 0; j < 6; j++) {
        const x = 1640 + i * 44,
          z = -120 + j * 36
        k.box(44, 0.6, 1.4, 0x5a6a3a, x, -0.2, z - 18)
        k.box(1.4, 0.6, 36, 0x5a6a3a, x - 22, -0.2, z)
      }
    place(k, 0, 0, 0)
    // flooded fields: the sky in the water, young rice in rows
    const pm = new THREE.MeshStandardMaterial({
      color: light ? 0x9fc0b0 : 0x3a5650,
      roughness: 0.12,
      metalness: 0.5,
      envMapIntensity: light ? 1.4 : 2.2,
    })
    pm.onBeforeCompile = (q) => {
      q.vertexShader = `varying vec3 vPw;\n${q.vertexShader}`.replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\nvPw = (modelMatrix * vec4(transformed, 1.)).xyz;',
      )
      q.fragmentShader = `varying vec3 vPw; float rk;\n${q.fragmentShader}`
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        { vec2 g = vPw.xz / vec2(.3, .3); vec2 f = fract(g) - .5; float fw = length(fwidth(g)); float tuft = smoothstep(.2, .1, length(f * vec2(1., .6))); tuft = mix(tuft, .12, smoothstep(.1, .45, fw));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.26, .4, .14), tuft); rk = tuft; }`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .9, rk);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor *= 1. - rk;')
    }
    pm.customProgramCacheKey = () => 'jp-paddy'
    const paddies = new THREE.Mesh(new THREE.PlaneGeometry(620, 216).rotateX(-Math.PI / 2), pm)
    paddies.position.set(1640 + 7 * 44 - 22, 0.08, -120 + 2.5 * 36)
    paddies.receiveShadow = true
    root.add(paddies)
    for (const x of [1470, 1530, 1590, 1650]) lamp(x, 4.6, pz, 36, 22)
    train = place(shinkansen(CARS, CAR), PARK - (CARS * CAR) / 2, RAIL_Y - 0.05, RAIL_Z)
  }
  await breathe()

  // ---------------------------------------------------------------- Tokyo: Shibuya, its screens and neon, Tokyo Tower
  const towerMat = towerMaterial(night, light)
  let screens: THREE.Group | null = null,
    neon: THREE.Group | null = null,
    tokyoLots: Lot[] = []
  {
    const [cx, cz] = SHIBUYA,
      R = seeded(12),
      boxes: Lot[] = []
    // Tokyo's facades: cream and beige tile, pale grey, terracotta, sea green, brick, a little sky blue and mustard
    const FACADES = [0xe8dcc4, 0xd9cfc0, 0xc9ccd2, 0xb8bcc6, 0xc87a5a, 0x8fb8a8, 0xa85a48, 0x9ab8d4, 0xd8b45a, 0xe6e2da, 0x7d8a9c, 0xcf9a7a]
    if (import.meta.env.DEV) window.__jpBoxes = boxes
    for (let gx = -10; gx <= 13; gx++)
      for (let gz = -19; gz <= 7; gz++) {
        if (gx === 0 || gz === 0) continue // the two avenues through the crossing
        if ((gx === 1 && gz === -1) || (gz === 1 && (gx === -1 || gx === -2))) continue // the round tower's corner, the station
        const x = cx + gx * 30 + (gx > 0 ? 6 : -6),
          z = cz + gz * 30 + (gz > 0 ? 6 : -6),
          far = Math.hypot(gx, gz)
        if (
          Math.hypot(x - TOWER[0], z - TOWER[1]) < 70 ||
          (Math.abs(z - RAIL_Z) < 22 && x < TERM + 20) ||
          (x > 2530 && x < TERM && z > -800 && z < -750)
        )
          continue // room for the tower and the railway
        const h = 12 + R() * 26 + Math.min(far, 6) * R() * 6 + (R() < 0.06 && far > 3 ? 50 : 0) // below the camera's way to the tower
        boxes.push([x, z, 20 + R() * 6, h, 20 + R() * 6, gx, gz])
      }
    // round the crossing, real buildings (downloaded models) instead of boxes: offices, flats, a konbini on the corner
    const near = (b: number[]) => Math.abs(b[5]) <= 3 && Math.abs(b[6]) <= 4 && !(Math.abs(b[5]) === 1 && Math.abs(b[6]) === 1)
    const lots = []
    for (let i = boxes.length - 1; i >= 0; i--) if (near(boxes[i])) lots.push(...boxes.splice(i, 1))
    // not all boxes: rounded corners, round towers, set-backs on the tall ones, and blocks of flats with a balcony on every
    // floor and a steel stair up the side, as in Tokyo's back streets
    const o = new THREE.Object3D(),
      c = new THREE.Color()
    const roundedG = (() => {
      const r = 0.2,
        sh = new THREE.Shape()
      sh.moveTo(-0.5 + r, -0.5)
      sh.lineTo(0.5 - r, -0.5)
      sh.quadraticCurveTo(0.5, -0.5, 0.5, -0.5 + r)
      sh.lineTo(0.5, 0.5 - r)
      sh.quadraticCurveTo(0.5, 0.5, 0.5 - r, 0.5)
      sh.lineTo(-0.5 + r, 0.5)
      sh.quadraticCurveTo(-0.5, 0.5, -0.5, 0.5 - r)
      sh.lineTo(-0.5, -0.5 + r)
      sh.quadraticCurveTo(-0.5, -0.5, -0.5 + r, -0.5)
      return new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2)
    })()
    const SHAPES: Record<Shape, THREE.BufferGeometry> = {
      box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      round: roundedG,
      cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 28).translate(0, 0.5, 0),
    }
    const FLATS = [0xeae4d6, 0xdcd6ca, 0xf0ece4, 0xd8cfc0, 0xc9c2b4, 0xe2d2bc]
    const parts: Record<Shape, Block[]> = { box: [], round: [], cyl: [] },
      balconies: Facing[] = [],
      stairs: Facing[] = [],
      tanks: { x: number; y: number; z: number }[] = []
    for (const b of boxes) {
      const [x, z, w, h, dp, gx, gz] = b,
        r = R(),
        far = Math.hypot(gx, gz)
      const shape: Shape = h > 40 && far > 2 && r < 0.16 ? 'cyl' : r < 0.36 ? 'round' : 'box',
        flats = shape === 'box' && h < 38 && R() < 0.5
      const col = c
        .set(flats ? FLATS[Math.floor(R() * FLATS.length)] : FACADES[Math.floor(R() * FACADES.length)])
        .multiplyScalar((light ? 0.95 : 0.62) + R() * 0.25)
        .getHex()
      const dw = shape === 'cyl' ? Math.min(w, dp) : w,
        dd = shape === 'cyl' ? Math.min(w, dp) : dp
      parts[shape].push({ x, y: 0, z, w: dw, h, d: dd, col })
      if (h > 46 && shape !== 'cyl') {
        parts[shape].push({ x: x + (R() - 0.5) * w * 0.2, y: h, z, w: w * 0.68, h: h * 0.22, d: dp * 0.68, col })
        if (R() < 0.5) parts.box.push({ x, y: h * 1.22, z, w: w * 0.3, h: 6 + R() * 8, d: dp * 0.3, col })
      }
      if (shape === 'cyl' && R() < 0.6) parts.cyl.push({ x, y: h, z, w: dw * 0.75, h: 5 + R() * 6, d: dd * 0.75, col })
      b.flats = flats
      if (!flats) continue
      // which way the flats look: towards the nearer avenue
      const toX = Math.abs(gx) < Math.abs(gz),
        nx = toX ? -Math.sign(gx) : 0,
        nz = toX ? 0 : -Math.sign(gz),
        face = toX ? dp : w
      const fx = x + nx * (w / 2),
        fz = z + nz * (dp / 2),
        ry = Math.atan2(nx, nz)
      for (let y = 3.6; y < h - 2.2; y += 3.1) balconies.push({ x: fx, y, z: fz, ry, w: face * 0.9, col: light ? 0xf2f0ea : 0x9a9890 })
      if (R() < 0.7) {
        const s = R() < 0.5 ? 1 : -1,
          sx = x + (toX ? 0 : (s * w) / 2),
          sz = z + (toX ? (s * dp) / 2 : 0),
          sry = Math.atan2(toX ? 0 : s, toX ? s : 0)
        for (let y = 0; y < h - 3; y += 3.1) stairs.push({ x: sx, y, z: sz, ry: sry })
      }
      tanks.push({ x: x + (R() - 0.5) * w * 0.4, y: h, z: z + (R() - 0.5) * dp * 0.4 })
    }
    for (const [k, list] of Object.entries(parts)) {
      if (!list.length) continue
      const im = new THREE.InstancedMesh(SHAPES[k as Shape], towerMat, list.length)
      list.forEach((p, i) => {
        o.position.set(p.x, p.y, p.z)
        o.scale.set(p.w, p.h, p.d)
        o.rotation.set(0, 0, 0)
        o.updateMatrix()
        im.setMatrixAt(i, o.matrix)
        im.setColorAt(i, c.set(p.col))
      })
      im.castShadow = im.receiveShadow = true
      im.computeBoundingSphere()
      root.add(im)
    }
    {
      // the balconies: a slab and a railing; the stairs: two flights and landings a floor, a rail on the outside
      const bal = mergeG([
        new THREE.BoxGeometry(1, 0.18, 1.2).translate(0, 0.09, 0.6),
        new THREE.BoxGeometry(1, 1, 0.06).translate(0, 0.68, 1.17),
        new THREE.BoxGeometry(0.04, 1, 1.2).translate(-0.5, 0.68, 0.6),
        new THREE.BoxGeometry(0.04, 1, 1.2).translate(0.5, 0.68, 0.6),
        new THREE.BoxGeometry(0.04, 2.6, 0.04).translate(0, 1.4, 0.05),
      ])
      const fl = (y0: number, x0: number) =>
        new THREE.BoxGeometry(1.05, 0.14, 3).rotateX(-Math.atan2(1.55, 2.6) * (x0 > 1 ? -1 : 1)).translate(x0, y0 + 0.78, 0)
      const st = mergeG([
        fl(0, 0.65),
        fl(1.55, 1.75),
        new THREE.BoxGeometry(2.4, 0.14, 1).translate(1.2, 1.55, 1.9),
        new THREE.BoxGeometry(2.4, 0.14, 1).translate(1.2, 0, -1.9),
        new THREE.BoxGeometry(0.05, 1.1, 4.8).translate(2.38, 1.1, 0),
        new THREE.BoxGeometry(2.4, 1.1, 0.05).translate(1.2, 2.1, 2.4),
        new THREE.BoxGeometry(0.1, 3.1, 0.1).translate(2.35, 1.55, 2.35),
        new THREE.BoxGeometry(0.1, 3.1, 0.1).translate(2.35, 1.55, -2.35),
      ])
      const metal = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.3 })
      const put = <T extends { col?: number }>(g: THREE.BufferGeometry, list: T[], f: (p: T) => void) => {
        if (!list.length) return
        const im = new THREE.InstancedMesh(g, metal, list.length)
        list.forEach((p, i) => {
          f(p)
          o.updateMatrix()
          im.setMatrixAt(i, o.matrix)
          im.setColorAt(i, c.set(p.col ?? (light ? 0x8a6a5a : 0x5a4a44)))
        })
        im.castShadow = true
        im.receiveShadow = true
        im.computeBoundingSphere()
        root.add(im)
      }
      put(bal, balconies, (p) => {
        o.position.set(p.x, p.y, p.z)
        o.rotation.set(0, p.ry, 0)
        o.scale.set(p.w!, 1, 1)
      })
      put(st, stairs, (p) => {
        o.position.set(p.x, p.y, p.z)
        o.rotation.set(0, p.ry - Math.PI / 2, 0)
        o.scale.set(1, 1, 1)
      })
      put(
        new THREE.CylinderGeometry(1.4, 1.4, 2.6, 14).translate(0, 2.3, 0).toNonIndexed(),
        tanks.map((p) => ({ ...p, col: light ? 0xd8dcdf : 0x8a9096 })),
        (p) => {
          o.position.set(p.x, p.y, p.z)
          o.rotation.set(0, 0, 0)
          o.scale.set(1, 1, 1)
        },
      )
      if (import.meta.env.DEV)
        window.__jpCount!.city = {
          balconies: balconies.length,
          stairs: stairs.length,
          ...Object.fromEntries(Object.entries(parts).map(([k, l]) => [k, l.length])),
        }
    }
    // the streets, the scramble crossing, pavements
    const k = new Kit()
    k.box(900, 0.1, 900, 0x2a2b30, cx, 0, cz - 150)
    k.box(900, 0.12, 22, 0x1c1d22, cx, 0.02, cz)
    k.box(22, 0.12, 900, 0x1c1d22, cx, 0.02, cz - 150)
    for (let i = -5; i <= 5; i++)
      for (const s of [-1, 1]) {
        k.box(1.4, 0.04, 8, 0xe8e8e8, cx + i * 2.2, 0.14, cz + s * 15)
        k.box(8, 0.04, 1.4, 0xe8e8e8, cx + s * 15, 0.14, cz + i * 2.2)
      }
    for (let i = -8; i <= 8; i++) {
      k.box(1.2, 0.04, 6, 0xe8e8e8, cx + i * 1.9, 0.15, cz + i * 1.9, Math.PI / 4)
      k.box(1.2, 0.04, 6, 0xe8e8e8, cx + i * 1.9, 0.15, cz - i * 1.9, -Math.PI / 4)
    }
    // wide pavements up to the shop fronts, with a kerb, stopping at the roads; the four corners where people wait
    const along = (t0: number, t1: number, off: number, w: number, h: number, col: number, y: number, key?: string) => {
      for (const ax of [0, 1])
        for (const s of [-1, 1]) {
          const m = ((t0 + t1) / 2) * s,
            L = t1 - t0
          if (ax) k.box(L, h, w, col, cx + m, y, cz + off, 0, key)
          else k.box(w, h, L, col, cx + off, y, cz + m, 0, key)
        }
    }
    for (const side of [-1, 1]) {
      along(11, 450, side * 16, 10, 0.25, 0x8a8a8c, 0, 'stone') // the pavements
      along(11, 450, side * 11.2, 0.4, 0.28, 0x5a5a5e, 0, 'stone') // the kerbs
      // paint: a solid line at the edge, dashes between the two lanes, the double line down the middle
      along(22, 450, side * 10.3, 0.15, 0.03, 0xe8e8e8, 0.14)
      along(22, 450, side * 0.22, 0.14, 0.03, 0xe8c23a, 0.14)
      for (let t = 24; t < 450; t += 9) along(t, t + 4, side * 5.5, 0.14, 0.03, 0xe8e8e8, 0.14)
    }
    // the stop lines, across the lanes coming in, just before the zebra
    for (const [ax, s] of [
      [1, -1],
      [1, 1],
      [0, -1],
      [0, 1],
    ]) {
      const off = (ax ? s : -s) * 5.2
      /* Japan drives on the left */ if (ax) k.box(0.5, 0.03, 10.2, 0xffffff, cx + s * 21, 0.15, cz + off)
      else k.box(10.2, 0.03, 0.5, 0xffffff, cx + off, 0.15, cz + s * 21)
    }
    // the round tower on the corner and the station roof
    k.add(new THREE.CylinderGeometry(9, 9, 50, 24).translate(0, 25, 0), light ? 0xd8dce4 : 0x6a6e78, cx + 34, 0, cz - 36)
    k.box(70, 9, 26, 0x5a5f68, cx - 50, 0, cz + 40)
    place(k, 0, 0, 0)
    // screens and signs: everything is fixed to a wall. A facade: { x, z (its middle), nx, nz (out), W (wide), h (tall) }
    const facades = []
    for (const b of boxes) {
      if (b.flats) continue // their balconies are in the way
      const [x, z, w, h, dp, gx, gz] = b
      if (Math.abs(gx) === 1) facades.push({ x: x - (Math.sign(gx) * w) / 2, z, nx: -Math.sign(gx), nz: 0, W: dp, h, gx, gz })
      if (Math.abs(gz) === 1) facades.push({ x, z: z - (Math.sign(gz) * dp) / 2, nx: 0, nz: -Math.sign(gz), W: w, h, gx, gz })
    }
    lots.forEach((b) => {
      const [x, z, w, h, dp, gx, gz] = b,
        toX = Math.abs(x - cx) < Math.abs(z - cz)
      const kind = (Math.abs(gx) === 1 || Math.abs(gz) === 1) && R() < 0.4 ? 'konbini' : R() < 0.55 ? 'office' : 'apartment'
      const r = toX ? (x < cx ? Math.PI / 2 : -Math.PI / 2) : z < cz ? 0 : Math.PI
      const wide = SIZES[kind].width,
        sc = Math.min(w, dp) / wide!,
        deep = (kind === 'office' ? 0.7 : kind === 'apartment' ? 0.96 : 1) * wide! * sc
      const tallK = kind === 'office' ? 0.8 + R() * 0.9 : 1,
        top = (kind === 'office' ? 2.05 : kind === 'apartment' ? 1.08 : 0.99) * wide! * sc * tallK
      ;(b as unknown[]).push(kind, r, sc, tallK)
      const nx = toX ? Math.sign(cx - x) : 0,
        nz = toX ? 0 : Math.sign(cz - z)
      if (Math.abs(gx) === 1 || Math.abs(gz) === 1)
        facades.push({ x: x + (nx * deep) / 2, z: z + (nz * deep) / 2, nx, nz, W: wide! * sc, h: top, gx, gz })
    })
    const sm = new THREE.ShaderMaterial({
      uniforms: { time, k: { value: 1 } },
      toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float time, k; varying vec2 vUv;
        vec3 hue(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
        void main(){ float t = time * .25; vec2 p = vUv; float s = floor(mod(time / 5., 4.));
          vec3 c = s < 1. ? hue(fract(p.x * .6 + t)) * (.6 + .4 * sin(p.y * 20. + time * 3.)) : s < 2. ? mix(vec3(.95, .3, .5), vec3(.2, .7, 1.), smoothstep(.3, .7, p.y + .2 * sin(p.x * 6. + time))) : s < 3. ? vec3(step(.5, fract(p.x * 8. - time)) * .9 + .1, .2, .5) : hue(fract(length(p - .5) * 2. - t));
          float edge = step(.02, p.x) * step(p.x, .98) * step(.03, p.y) * step(p.y, .97); gl_FragColor = vec4(c * edge * k * 1.3, 1.);
          #include <colorspace_fragment>
        }`,
    })
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x22252b, roughness: 0.5, metalness: 0.6 })
    screens = new THREE.Group()
    // the big screens hang on the corner buildings that look onto the crossing
    const big = (q: { x: number; z: number; nx: number; nz: number; W: number; h: number; gx: number; gz: number }) =>
      Math.abs(q.gx) === 1 && Math.abs(q.gz) === 1 && (q.nz < 0 || (q.gz < 0 && q.nx !== 0)) // facing us as we come down the avenue from the station
    for (const f of facades.filter(big)) {
      const W = Math.min(f.W * 0.72, 24),
        Hs = W * 0.56,
        y = Math.min(f.h - Hs / 2 - 2, f.h * 0.62)
      const g = new THREE.Group(),
        scr = new THREE.Mesh(new THREE.PlaneGeometry(W, Hs), sm),
        back = new THREE.Mesh(new THREE.BoxGeometry(W + 0.8, Hs + 0.8, 0.6), frameMat)
      back.position.z = -0.3
      scr.position.z = 0.02
      g.add(back, scr)
      g.position.set(f.x + f.nx * 0.6, y, f.z + f.nz * 0.6)
      g.rotation.y = Math.atan2(f.nx, f.nz)
      screens.add(g)
    }
    root.add(screens)
    // neon signs, as in Tokyo's side streets: flat on the wall, or sticking out from it on a bracket
    const { texture, cells } = neonSheet()
    const nm = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    })
    neon = new THREE.Group()
    const signGeo = (i: number, w: number, h: number) => {
      const [u0, v0, du, dv] = cells[i % cells.length],
        g = new THREE.PlaneGeometry(w, h),
        uv = g.attributes.uv
      for (let j = 0; j < uv.count; j++) uv.setXY(j, u0 + uv.getX(j) * du, v0 + uv.getY(j) * dv)
      return g
    }
    let si = 0
    for (const f of facades) {
      if (big(f)) continue // those have screens
      const tx = -f.nz,
        tz = f.nx // along the wall
      for (let j = 0; j < (f.h > 22 ? 2 : 1); j++) {
        const along = (R() - 0.5) * f.W * 0.7,
          hh = 6 + R() * 4,
          y = Math.min(f.h - hh / 2 - 1, 5 + hh / 2 + R() * 14)
        if (y - hh / 2 < 3) continue
        const m = new THREE.Mesh(signGeo(si++, hh * 0.45, hh), nm),
          bx = f.x + tx * along,
          bz = f.z + tz * along
        if (R() < 0.5) {
          m.position.set(bx + f.nx * 0.15, y, bz + f.nz * 0.15)
          m.rotation.y = Math.atan2(f.nx, f.nz)
        } else {
          // sticking out, edge on to the wall, read from along the street
          const out = hh * 0.225 + 0.4
          m.position.set(bx + f.nx * out, y, bz + f.nz * out)
          m.rotation.y = Math.atan2(tx, tz)
          for (const dy of [-hh * 0.38, hh * 0.38]) {
            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.5), frameMat)
            arm.position.set(bx + f.nx * 0.25, y + dy, bz + f.nz * 0.25)
            arm.rotation.y = Math.atan2(f.nx, f.nz)
            neon.add(arm)
          }
        }
        neon.add(m)
      }
    }
    root.add(neon)
    place(tokyoTower(), TOWER[0], 0, TOWER[1], 0.3, { ...mats, solid: lit })
    // on the roofs: machinery, water tanks, billboards on legs
    const unit = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
      new THREE.MeshStandardMaterial({ color: light ? 0xb8bcc4 : 0x5a5e66, roughness: 0.7 }),
      boxes.length * 2,
    )
    boxes.forEach(([x, z, w, h, dp], i) => {
      for (let j = 0; j < 2; j++) {
        o.position.set(x + (R() - 0.5) * w * 0.5, h, z + (R() - 0.5) * dp * 0.5)
        o.scale.set(2 + R() * 5, 1.5 + R() * 3, 2 + R() * 4)
        o.updateMatrix()
        unit.setMatrixAt(i * 2 + j, o.matrix)
      }
    })
    unit.castShadow = true
    unit.computeBoundingSphere()
    root.add(unit)
    const tall = boxes.filter((b) => b[3] > 40 && Math.hypot(b[0] - cx, b[1] - cz) < 300)
    tall.slice(0, n(14, 6)).forEach(([x, z, w, h], i) => {
      const [u0, v0, du, dv] = cells[(i + 3) % cells.length],
        g = new THREE.PlaneGeometry(14, 7)
      const uv = g.attributes.uv
      for (let j = 0; j < uv.count; j++) uv.setXY(j, u0 + uv.getY(j) * du, v0 + (1 - uv.getX(j)) * dv) // the vertical signs, laid on their side
      const m = new THREE.Mesh(g, nm),
        a = Math.atan2(cx - x, cz - z)
      m.position.set(x, h + 5.2, z)
      m.rotation.y = a
      const frame = new THREE.Mesh(new THREE.BoxGeometry(14.6, 7.6, 0.4), frameMat)
      frame.position.set(x - Math.sin(a) * 0.25, h + 5.2, z - Math.cos(a) * 0.25)
      frame.rotation.y = a
      for (const sx of [-5, 5]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.6, 0.3), frameMat)
        leg.position.set(x - Math.sin(a) * 0.25 + Math.cos(a) * sx, h + 0.8, z - Math.cos(a) * 0.25 - Math.sin(a) * sx)
        neon.add(leg)
      }
      neon.add(m, frame)
    })
    tokyoLots = lots
    // street lights along the avenues
    const lk = new Kit()
    for (let t = -420; t <= 420; t += 28)
      for (const sd of [-1, 1]) {
        if (Math.abs(t) < 20) continue
        lk.post(0.12, 7, 0x3a3d44, cx + t, 0, cz + sd * 12.2)
        lk.box(1.6, 0.18, 0.4, 0x3a3d44, cx + t, 7, cz + sd * 11.6)
        lk.box(1, 0.1, 0.3, 0xfff2d8, cx + t, 6.92, cz + sd * 11.2, 0, 'glow')
        lk.post(0.12, 7, 0x3a3d44, cx + sd * 12.2, 0, cz + t)
        lk.box(0.4, 0.18, 1.6, 0x3a3d44, cx + sd * 11.6, 7, cz + t)
        lk.box(0.3, 0.1, 1, 0xfff2d8, cx + sd * 11.2, 6.92, cz + t, 0, 'glow')
      }
    place(lk, 0, 0, 0)
  }
  // ---------------------------------------------------------------- the downloaded models: towns, Tokyo, Gion, lanterns, bamboo
  await modelsReady
  if (!loadOk()) return d.api
  {
    const byKind = <T extends { kind: string }>(list: T[], f: (h: T) => CopyPlace) => {
      const out: Record<string, CopyPlace[]> = {}
      for (const h of list) (out[h.kind] ??= []).push(f(h))
      return out
    }
    const ground = (x: number, z: number, r: number) =>
      Math.min(
        ...[
          [0, 0],
          [r, r],
          [-r, r],
          [r, -r],
          [-r, -r],
        ].map(([a, b]) => heightAt(x + a, z + b)),
      ) - 0.25
    for (const [kind, list] of Object.entries(byKind(homes, (h) => ({ p: [h.x, ground(h.x, h.z, 6), h.z], r: h.r })))) many(kind, list)
    for (const [kind, list] of Object.entries(
      byKind(
        (tokyoLots as unknown as PlacedLot[]).map(([x, z, , , , , , kind, r, sc, tallK]) => ({ x, z, kind, r, sc, tallK })),
        (b) => ({ p: [b.x, 0.1, b.z], r: b.r, s: b.sc, sy: b.sc * b.tallK }),
      ),
    ))
      many(kind, list)
    many('machiya', gionModels)
    // stone lanterns: by the shrine hall, along the pond, at the castle bridge
    const lamps2 = [
      [INARI[0] - 13, INARI[1] + 52],
      [INARI[0] + 13, INARI[1] + 52],
      [CASTLE[0] - 7, CASTLE[1] + MOAT[3] + 6],
      [CASTLE[0] + 7, CASTLE[1] + MOAT[3] + 6],
    ]
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * (0.15 + i * 0.1),
        [px, pz, prx, prz] = basins[1]
      lamps2.push([px + Math.cos(a) * prx * 1.12, pz + Math.sin(a) * prz * 1.12])
    }
    many(
      'lantern',
      lamps2.filter(([x, z]) => dry(x, z) || heightAt(x, z) > -0.3).map(([x, z]) => ({ p: [x, heightAt(x, z) - 0.15, z], r: rand(0, 6) })),
    )
    // bamboo groves: behind the Zen garden's wall, and either side of the way up to Inari
    const groves: CopyPlace[] = [],
      R = seeded(41)
    const grove = (x0: number, x1: number, z0: number, z1: number, count: number, skip: (x: number, z: number) => boolean) => {
      for (let i = 0, t = 0; i < count && t < count * 20; t++) {
        const x = x0 + R() * (x1 - x0),
          z = z0 + R() * (z1 - z0)
        if (skip?.(x, z) || groves.some((g) => Math.hypot(g.p[0] - x, g.p[2] - z) < 3.4)) continue
        groves.push({ p: [x, heightAt(x, z) - 0.2, z], r: R() * 6, s: 0.8 + R() * 0.5 })
        i++
      }
    }
    grove(
      ZEN[0] - 42,
      ZEN[0] + 42,
      ZEN[1] - 62,
      ZEN[1] - 16,
      n(46, 18),
      (x, z) => !dry(x, z) || !dry(x + 3, z) || !dry(x - 3, z) || !dry(x, z + 3) || !dry(x, z - 3),
    )
    grove(INARI[0] - 40, INARI[0] + 40, INARI[1] - 130, INARI[1] + 8, n(40, 16), (x, z) => Math.abs(x - INARI[0]) < 8 || !dry(x, z))
    many('bamboo', groves)
  }
  // the lights at the crossing, one cycle of 48 s: the avenue across goes, then the one along, then everyone walks
  // (the scramble) while every car waits at its line
  const CYC = 48,
    phase = (t: number) => ((t % CYC) + CYC) % CYC
  const carLight = (ax: number, q: number) => {
    const g0 = ax ? 0 : 12
    return q >= g0 && q < g0 + 9 ? 'g' : q >= g0 + 9 && q < g0 + 11 ? 'y' : 'r'
  } // ax 1: along x
  const walkLight = (q: number) => (q >= 24 && q < 43 ? 'g' : q >= 43 && q < 46 ? (Math.floor(q * 3) % 2 ? 'g' : 'off') : 'r')
  const sig: Record<string, THREE.MeshBasicMaterial> = {}
  {
    const [cx, cz] = SHIBUYA,
      k = new Kit()
    for (const key of ['xg', 'xy', 'xr', 'zg', 'zy', 'zr', 'wg', 'wr'])
      sig[key] = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    // a signal for each way in, on a pole at the corner after the line, its arm out over the lanes, facing the cars
    for (const [ax, s] of [
      [1, -1],
      [1, 1],
      [0, -1],
      [0, 1],
    ]) {
      const off = (ax ? s : -s) * 12.4,
        a = ax ? (s < 0 ? -Math.PI / 2 : Math.PI / 2) : s < 0 ? Math.PI : 0
      const px = ax ? cx + s * 20 : cx + off,
        pz = ax ? cz + off : cz + s * 20,
        ins = ax ? 'x' : 'z'
      k.post(0.16, 6.4, 0x6a6e74, px, 0.25, pz)
      // the arm and the head, worked out in the world: out from the pole towards the middle of the road
      const ox = ax ? 0 : -Math.sign(off),
        oz = ax ? -Math.sign(off) : 0,
        hx = px + ox * 5.2,
        hz = pz + oz * 5.2
      k.box(Math.abs(ox) * 6 + 0.14, 0.14, Math.abs(oz) * 6 + 0.14, 0x6a6e74, px + ox * 3, 6.2, pz + oz * 3)
      k.at(hx, 5.7, hz, a, () => {
        k.box(2.4, 0.8, 0.5, 0x2a2c30, 0, 0, 0)
        k.box(2.6, 0.08, 0.7, 0x2a2c30, 0, 0.8, 0.1)
        ;['g', 'y', 'r'].forEach((c, i) =>
          k.add(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16).rotateX(Math.PI / 2), 0xffffff, -0.75 + i * 0.75, 0.4, 0.28, 0, ins + c),
        )
      })
      // and the little signals for people, on the same pole, facing across the zebra
      for (const [dx, dz, ry] of ax
        ? [[0, -Math.sign(off) * 0.3, Math.sign(off) > 0 ? Math.PI : 0]]
        : [[-Math.sign(off) * 0.3, 0, Math.sign(off) > 0 ? -Math.PI / 2 : Math.PI / 2]])
        k.at(px + dx, 3, pz + dz, ry, () => {
          k.box(0.5, 1.1, 0.3, 0x2a2c30, 0, 0, 0)
          k.box(0.36, 0.36, 0.02, 0xffffff, 0, 0.7, 0.16, 0, 'wr')
          k.box(0.36, 0.36, 0.02, 0xffffff, 0, 0.25, 0.16, 0, 'wg')
        })
    }
    place(k, 0, 0, 0, 0, { ...mats, ...sig })
  }
  const lightsUpdate = (t: number) => {
    const q = phase(t),
      on = (m: THREE.MeshBasicMaterial, c: number, yes: boolean) => m.color.set(yes ? c : 0x161616)
    for (const ax of [1, 0]) {
      const st = carLight(ax, q),
        p = ax ? 'x' : 'z'
      on(sig[p + 'g'], 0x2bf0b0, st === 'g')
      on(sig[p + 'y'], 0xffb020, st === 'y')
      on(sig[p + 'r'], 0xff2a1a, st === 'r')
    }
    const w = walkLight(q)
    on(sig.wg, 0x3aa8ff, w === 'g')
    on(sig.wr, 0xff2a1a, w === 'r')
  }
  // traffic: taxis, kei cars and a police car, two lanes each way, keeping to the left; they slow behind each other and
  // stop at their line when the light is red
  const traffic = (() => {
    const kinds = ['taxi', 'kei', 'taxi', 'police', 'kei-truck', 'taxi', 'kei'].filter((k) => M[k]),
      meshes: (
        | THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
        | THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
      )[] = []
    if (!kinds.length) return { meshes, update() {} }
    const N = n(56, 20),
      count: Record<string, number> = {},
      parts: Record<string, { im: THREE.InstancedMesh; local: THREE.Matrix4 }[]> = {},
      slots: Record<string, number> = {},
      cars: { kind: string; slot: number; len: number | undefined; lane: number; s: number; v: number; cur: number }[] = [],
      o = new THREE.Object3D(),
      m4 = new THREE.Matrix4()
    for (let i = 0; i < N; i++) {
      const k = kinds[i % kinds.length]
      count[k] = (count[k] || 0) + 1
    }
    for (const k of Object.keys(count)) {
      const mdl = M[k]
      mdl.updateWorldMatrix(true, true)
      const inv = mdl.matrixWorld.clone().invert()
      parts[k] = []
      slots[k] = 0
      mdl.traverse((me: SceneNode) => {
        if (!me.isMesh) return
        const im = new THREE.InstancedMesh(me.geometry, me.material, count[k])
        im.frustumCulled = false
        im.castShadow = true
        root.add(im)
        meshes.push(im)
        parts[k].push({ im, local: new THREE.Matrix4().multiplyMatrices(inv, me.matrixWorld) })
      })
    }
    const lk = new Kit()
    for (const sx of [-0.55, 0.55]) {
      lk.box(0.3, 0.16, 0.02, 0xfff4dc, sx, 0.6, 0.5)
      lk.box(0.34, 0.14, 0.02, 0xff2a1a, sx, 0.72, -0.5)
    } // head and tail lights, stretched to each car
    const lim = new THREE.InstancedMesh(lk.geometries().solid, glow, N)
    lim.frustumCulled = false
    root.add(lim)
    meshes.push(lim)
    // [along x?, direction, offset across]: on the left of the road, as in Japan
    const LANES = [
      [1, 1, -2.9],
      [1, 1, -8.1],
      [1, -1, 2.9],
      [1, -1, 8.1],
      [0, 1, 2.9],
      [0, 1, 8.1],
      [0, -1, -2.9],
      [0, -1, -8.1],
    ]
    for (let i = 0; i < N; i++) {
      const kind = kinds[i % kinds.length]
      cars.push({
        kind,
        slot: slots[kind]++,
        len: SIZES[kind].length,
        lane: i % 8,
        s: (Math.floor(i / 8) / (N / 8)) * 900 - 450 + rand(-8, 8),
        v: rand(10, 14),
        cur: 10,
      })
    }
    return {
      meshes,
      update(t: number, dt: number) {
        const [cx, cz] = SHIBUYA,
          q = phase(t)
        for (let L = 0; L < 8; L++) {
          const mine = cars.filter((c) => c.lane === L).sort((a, b) => b.s - a.s),
            st = carLight(LANES[L][0], q)
          mine.forEach((c, k) => {
            let max = k ? mine[k - 1].s - (mine[k - 1].len! + c.len!) / 2 - 2.5 : Infinity
            const front = c.s + c.len! / 2,
              toLine = -21.4 - front
            // stop at the line on red, and on amber unless too close to stop
            if (toLine > -0.2 && toLine < 60 && (st === 'r' || (st === 'y' && toLine > 6))) max = Math.min(max, -21.4 - c.len! / 2)
            const want = Math.min(c.v, Math.max(0, max - c.s) * 0.9)
            c.cur += (want - c.cur) * Math.min(1, dt * (want < c.cur ? 4 : 1.2))
            c.s = Math.min(c.s + c.cur * dt, Math.max(c.s, max))
            if (c.s > 450) c.s -= 900
          })
        }
        cars.forEach((c, i) => {
          const [ax, dir, off] = LANES[c.lane],
            p = c.s * dir
          if (ax) o.position.set(cx + p, 0.12, cz + off)
          else o.position.set(cx + off, 0.12, cz + p)
          o.rotation.set(0, ax ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? 0 : Math.PI, 0)
          o.scale.set(1, 1, 1)
          o.updateMatrix()
          for (const { im, local } of parts[c.kind]) im.setMatrixAt(c.slot, m4.multiplyMatrices(o.matrix, local))
          o.scale.set(1, 1, c.len!)
          o.updateMatrix()
          lim.setMatrixAt(i, o.matrix)
        })
        meshes.forEach((m) => {
          m.instanceMatrix.needsUpdate = true
        })
      },
    }
  })()
  // the bay's suspension bridge, its cables strung with lights
  {
    const k = new Kit(),
      z = BAY[1] + 40,
      y = 52,
      A = BAY[0] - 220,
      B = BAY[0] + 220,
      E0 = BAY[0] - 640,
      E1 = BAY[0] + 640
    const deckAt = (x: number) => (x < A - 200 ? y * smooth(E0 - 280, A - 200, x) : x > B + 200 ? y * smooth(E1 + 280, B + 200, x) : y)
    for (let x = E0 - 280; x < E1 + 280; x += 20) {
      const y0 = deckAt(x),
        y1 = deckAt(x + 20)
      k.add(
        new THREE.BoxGeometry(Math.hypot(20, y1 - y0) + 0.2, 3, 30).rotateZ(Math.atan2(y1 - y0, 20)),
        0xd8dade,
        x + 10,
        (y0 + y1) / 2 - 1.5,
        z,
      )
    }
    for (const tx of [A, B]) {
      for (const sz of [-13, 13]) k.box(5, 128, 5, 0xeef0f2, tx, -4, z + sz)
      for (const hy of [y + 14, y + 60, y + 112]) k.box(5, 6, 26, 0xeef0f2, tx, hy, z)
      k.box(9, 1.2, 9, 0xff3a2a, tx, 124, z, 0, 'glow')
    }
    for (let x = E0 - 260; x < E1 + 280; x += 60) if (deckAt(x) > 8) k.post(2.2, deckAt(x) - 3, 0xc8cacf, x, 0, z)
    const cable = (x0: number, y0: number, x1: number, y1: number, sag: number) => {
      const pts = []
      for (let i = 0; i <= 32; i++) {
        const t = i / 32
        pts.push(V(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), 0))
      }
      return pts
    }
    const spans = [
      [E0, y + 2, A, 124, 40],
      [A, 124, B, 124, 66],
      [B, 124, E1, y + 2, 40],
    ]
    const bulbs: number[][] = []
    for (const sz of [-13, 13])
      for (const [x0, y0, x1, y1, sag] of spans) {
        const pts = cable(x0, y0, x1, y1, sag)
        k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.9, 6), 0xe8eaee, 0, 0, z + sz)
        pts.forEach((p, i) => {
          if (i % 2 === 0) bulbs.push([p.x, p.y, z + sz])
          if (i % 2 === 0 && p.y - deckAt(p.x) > 3) k.box(0.3, p.y - deckAt(p.x), 0.3, 0xd8dade, p.x, deckAt(p.x), z + sz)
        })
      }
    for (const [x, yy, zz] of bulbs) k.add(new THREE.SphereGeometry(1.3, 6, 4), light ? 0xfff6e8 : 0xffffff, x, yy, zz, 0, 'glow')
    for (let x = E0 - 260; x < E1 + 260; x += 14)
      for (const sz of [-15.5, 15.5]) k.add(new THREE.SphereGeometry(0.8, 6, 4), 0xffe2b0, x, deckAt(x) + 1, z + sz, 0, 'glow')
    place(k, 0, 0, 0)
  }
  // the fireworks over the bay
  const hanabi = fireworks({ count: n(14, 8), per: n(260, 140), px: ctx.px, light })
  hanabi.position.set(BAY[0], 0, BAY[1])
  root.add(hanabi)
  await breathe()

  // ---------------------------------------------------------------- people: kimono in Gion, the crowd at Shibuya
  const crowds: { c: Crowd; from: number; to: number }[] = []
  const ARMS: Record<string, number> = { salaryman: 0.5, woman: 0.55, 'kimono-m': 0.35, 'kimono-w': 0.25, maiko: 0.15 }
  const crowd = (
    who: string[],
    people: { kind: number; size: number; go: (t: number, o: WalkerPose) => void }[],
    from: number,
    to: number,
  ) =>
    makeCrowd(
      who.map((k) => ({ url: model(k), arms: ARMS[k] })),
      people,
      { height: 1.7, shadow: true, emissive: 0, env: 0.5 },
    )
      .then((c) => {
        if (!loadOk()) return
        root.add(c.group)
        crowds.push({ c, from, to })
      })
      .catch(() => {
        /* the streets stand without them */
      })
  {
    const walkers = Array.from({ length: n(30, 12) }, (_, i) => {
      const x = GION[0] + (i % 2 ? 1 : -1) * rand(1.7, 5) /* the middle is ours as we walk down */,
        z0 = rand(0, 300),
        v = rand(0.9, 1.3) * (i % 2 ? 1 : -1),
        ph = rand(0, 6)
      return {
        kind: i % 4,
        size: rand(0.92, 1.05),
        go: (t: number, o: WalkerPose) => {
          const dd = (z0 + t * Math.abs(v)) % 300
          o.x = x
          o.z = v > 0 ? GION[1] - 300 + dd : GION[1] - dd
          o.r = v > 0 ? 0 : Math.PI
          o.d = t * Math.abs(v) * 1.2 + ph
        },
      }
    })
    crowd(['kimono-w', 'kimono-m', 'maiko', 'woman'], walkers, I.zen + 0.3, I.train + 0.3)
    // the scramble: people wait on the four corners; when the lights for people turn, everyone crosses at once, straight
    // over or corner to corner, and waits on the far side for the next turn. The cars are all stopped then.
    const [cx, cz] = SHIBUYA,
      CORNERS = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]
    const people = Array.from({ length: n(90, 34) }, (_, i) => {
      const a = i % 4,
        b = (a + 1 + Math.floor(rand(0, 3))) % 4,
        spot = (c: number) => V(cx + CORNERS[c][0] * rand(13, 19.5), 0.25, cz + CORNERS[c][1] * rand(13, 19.5))
      const from = spot(a),
        to = spot(b),
        len = from.distanceTo(to),
        late = rand(0.3, 3),
        v = Math.max(rand(1.2, 1.6), len / (18 - late)),
        r = Math.atan2(to.x - from.x, to.z - from.z),
        p = V()
      return {
        kind: i % 4,
        size: rand(0.9, 1.06),
        go: (t: number, o: WalkerPose) => {
          const k = Math.floor(t / CYC),
            q = phase(t),
            kk = Math.min(1, Math.max(0, ((q - 24 - late) * v) / len)),
            back = k % 2
          if (back) p.lerpVectors(to, from, kk)
          else p.lerpVectors(from, to, kk)
          o.x = p.x
          o.y = kk > 0.08 && kk < 0.92 ? 0.14 : 0.25
          o.z = p.z
          o.r = back ? r + Math.PI : r
          o.d = kk * len
          o.walk = kk > 0 && kk < 1 ? 1 : 0
        },
      }
    })
    // and along the pavements, both ways, all the time, never on the road
    const arms = [
      [1, 1],
      [1, -1],
      [0, 1],
      [0, -1],
    ]
    for (let i = 0; i < n(80, 26); i++) {
      const [ax, s] = arms[i % 4],
        side = i % 8 < 4 ? 1 : -1,
        off = side * rand(13, 20),
        v = rand(1.1, 1.5),
        ph = rand(0, 800),
        LEN = 380
      people.push({
        kind: (i + 1) % 4,
        size: rand(0.9, 1.06),
        go: (t, o) => {
          const d = ph + t * v,
            q = d % (LEN * 2),
            out = q < LEN,
            along = 24 + (out ? q : LEN * 2 - q)
          if (ax) {
            o.x = cx + s * along
            o.z = cz + off
            o.r = (out ? s : -s) > 0 ? Math.PI / 2 : -Math.PI / 2
          } else {
            o.x = cx + off
            o.z = cz + s * along
            o.r = (out ? s : -s) > 0 ? 0 : Math.PI
          }
          o.y = 0.25
          o.d = d
          o.walk = 1
        },
      })
    }
    crowd(['salaryman', 'woman', 'kimono-w', 'kimono-m'], people, I.train + 0.4, I.tower)
  }

  // petals in the air, near the camera, in the spring part
  const petals = (() => {
    const N = n(500, 200),
      pos = new Float32Array(N * 3),
      ph = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      pos.set([rand(-60, 60), rand(0, 40), rand(-60, 60)], i * 3)
      ph[i] = rand(0, 6)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('ph', new THREE.BufferAttribute(ph, 1))
    const m = new THREE.ShaderMaterial({
      uniforms: { time, centre: { value: V() }, px: ctx.px, k: { value: 1 }, col: { value: new THREE.Color(light ? 0xf2a0bc : 0xffc6d8) } },
      transparent: true,
      depthWrite: false,
      vertexShader:
        'attribute float ph; uniform float time, px; uniform vec3 centre; varying float vA; void main(){ vec3 p = position; p.y = mod(p.y - time * (1.2 + fract(ph) * .8), 40.); p.x += sin(time * .7 + ph * 3.) * 2. + time * 1.4; p.z += cos(time * .5 + ph * 2.) * 2.; p.xz = mod(p.xz - centre.xz + 60., 120.) - 60. + centre.xz; p.y += centre.y - 12.; vec4 mv = modelViewMatrix * vec4(p, 1.); vA = smoothstep(80., 10., -mv.z); gl_PointSize = clamp(260. / -mv.z, 1.5, 9.) * px; gl_Position = projectionMatrix * mv; }',
      fragmentShader:
        'uniform float k; uniform vec3 col; varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float a = smoothstep(.5, .25, length(q * vec2(1., 1.7))); gl_FragColor = vec4(col, a * vA * k); }',
    })
    const pts = new THREE.Points(g, m)
    pts.frustumCulled = false
    root.add(pts)
    return pts
  })()
  void dotTexture

  // ---------------------------------------------------------------- labels
  const board = labelBoard({ parent: parent!, track, camera, reach: 2.2 })
  d.onDispose(board.dispose)
  const at = (x: number, y: number, z: number) => (o: { set: (a0: number, a1: number, a2: number) => any }) => o.set(x, y, z)
  board.add(FACTS.fuji, ['lake'], at(FUJI[0] + 500, 900, FUJI[1] + 400))
  board.add(FACTS.lake, ['lake'], at(-120, 6, -140))
  board.add(FACTS.pagoda, ['pagoda'], at(PAGODA[0] + 12, heightAt(...PAGODA) + 30, PAGODA[1]))
  board.add(FACTS.inari, ['inari'], at(INARI[0] + 3, heightAt(INARI[0], INARI[1] - 40) + 6, INARI[1] - 40))
  board.add(FACTS.castle, ['castle'], at(CASTLE[0] + 22, 52, CASTLE[1]))
  board.add(FACTS.kinkaku, ['kinkaku'], at(KINKAKU[0] + 10, 16, KINKAKU[1]))
  board.add(FACTS.garden, ['zen'], at(ZEN[0] + 18, 3, ZEN[1] - 4))
  board.add(FACTS.gion, ['gion'], at(GION[0] - 6, 9, GION[1] - 60))
  board.add(FACTS.train, ['train'], (o) => (train?.visible ? o.set(train.position.x + 6, 7.5, RAIL_Z - 2) : null))
  board.add(FACTS.shibuya, ['shibuya'], at(SHIBUYA[0] + 12, 3, SHIBUYA[1] + 10))
  board.add(FACTS.tower, ['tower'], at(TOWER[0] + 30, 250, TOWER[1]))
  board.add(FACTS.hanabi, ['hanabi'], at(BAY[0] + 260, 320, BAY[1]))
  if (!loadOk()) return d.api
  window.__scene = { track }
  if (import.meta.env.DEV) Object.assign(window.__scene, { fly, heightAt, look: V(), root })
  d.onDispose(() => {
    delete window.__scene
  })

  // ---------------------------------------------------------------- every frame
  const look = V(),
    ahead = V(),
    centre = V(),
    litAt = V(1e6, 0, 0),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    haze = new THREE.Color(),
    rockBase = new THREE.Color(light ? 0xd8d4dc : 0xb0a8b0)
  let frame = 0
  d.onUpdate((dt, t) => {
    const u = track.update(dt)
    fly(u, camera, look)
    camera.position.y = Math.max(
      groundAt(camera.position.x, camera.position.z) + 1.8,
      camera.position.y + Math.sin(t * 0.5) * (inTunnel(camera.position.x, camera.position.z) ? 0.02 : 0.1),
    ) // never under the ground
    camera.lookAt(look)
    pan(camera)
    camera.quaternion.multiply(q.setFromEuler(e.set(Math.sin(t * 0.23) * 0.004, Math.sin(t * 0.17) * 0.006, 0)))
    camera.updateMatrixWorld()

    const k = day(u)
    sky.userData.apply(k, t, camera)
    fog.color.copy(k.fog)
    fog.near = k.near
    fog.far = k.far
    scene.fog = fog
    renderer.setClearColor(k.fog, 1)
    key.color.copy(k.key)
    key.intensity = k.keyI
    hemi.color.copy(k.top).lerp(k.low, 0.5).multiplyScalar(1.6)
    hemi.groundColor.copy(k.ground)
    hemi.intensity = k.hemi * 2.2
    night.value = k.night
    time.value = t
    // Fuji takes the colour of the air between
    haze.copy(k.low).lerp(k.fog, 0.4)
    rockMat.color.copy(rockBase).lerp(haze, 0.32)
    snowMat.color.setRGB(1, 1, 1).lerp(haze, 0.22)
    sunDir.value.subVectors(key.position, key.target.position).normalize()
    // lanterns brighten as the day goes
    glow.color.setScalar(0.55 + Math.max(k.night, 0.25) * 1.4)
    lamps.forEach((l) => {
      l.intensity = l.userData.power * k.night * (0.9 + 0.1 * Math.sin(t * 7 + l.position.x))
    })

    const near = (m: Water, r: number) => Math.hypot(m.position.x - camera.position.x, m.position.z - camera.position.z) < r
    lake.visible = u < I.inari - 0.2
    moat.visible = u > I.inari && u < I.kinkaku + 0.2 && near(moat, 700)
    pond.visible = u > I.castle + 0.3 && u < I.gion - 0.3
    bay.visible = u > I.tower - 0.6
    waters.forEach((m) => {
      if (m.visible) m.userData.tick(t, fog)
    })

    touchable.forEach((b) => {
      b.position.y = b.userData.y + Math.sin(t * 0.8 + b.userData.ph) * 0.12
      b.rotation.z = Math.sin(t * 0.7 + b.userData.ph) * 0.03
    })
    lanterns.forEach((g) => {
      g.rotation.z = Math.sin(t * 1.1 + g.userData.ph) * 0.05
      g.rotation.x = Math.sin(t * 0.9 + g.userData.ph * 2) * 0.04
    })
    crowds.forEach(({ c, from, to }) => {
      if ((c.group.visible = u > from && u < to)) c.update(t)
    })
    // the train waits at Gion with its nose at the tunnel; we ride just behind its last car, and it stops at the end of the line
    if (wire) wire.visible = !(u > I.train + 0.04 && u < I.shibuya - 0.2)
    if (train) {
      train.visible = u > I.gion - 0.6 && u < I.tower
      train.position.x = Math.min(TERM - 1, Math.max(PARK, camera.position.x + 11 + CARS * CAR)) - (CARS * CAR) / 2
    }
    // in the tunnel the day outside fades; the lamps we pass light us instead
    const cx = camera.position.x,
      tin = Math.abs(camera.position.z - RAIL_Z) < 8 ? smooth(TUN[0] - 12, TUN[0] + 30, cx) * (1 - smooth(TUN[1] - 30, TUN[1] + 12, cx)) : 0
    key.intensity *= 1 - 0.9 * tin
    hemi.intensity *= 1 - 0.8 * tin
    if (tunnelLamp) {
      const lx = Math.round((cx + 10 - TUN[0] - 6) / 12) * 12 + TUN[0] + 6
      tunnelLamp.position.set(lx, RAIL_Y + 5.2, RAIL_Z)
      tunnelLamp.intensity = tin * (light ? 60 : 90)
    }
    screens.visible = neon.visible = u > I.train + 0.3
    traffic.meshes.forEach((m) => {
      m.visible = screens.visible
    })
    if (screens.visible) {
      traffic.update(t, Math.min(dt, 0.1))
      lightsUpdate(t)
    }
    ;(neon.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity = 0.35 + 0.65 * k.night
    hanabi.visible = u > I.tower - 0.4
    hanabi.material.uniforms.time.value = t
    hanabi.material.uniforms.k.value = smooth(I.tower - 0.4, I.hanabi - 0.3, u) * (light ? 0.85 : 1)
    petals.visible = u < I.castle + 0.4
    petals.material.uniforms.centre.value.copy(camera.position)
    petals.material.uniforms.k.value = 1 - smooth(I.inari, I.castle + 0.4, u) * 0.85

    // the shadow box travels with the view
    const Rr = reachAt(u),
      cam = key.shadow.camera
    ahead.subVectors(look, camera.position)
    ahead.y = 0
    centre.copy(camera.position).addScaledVector(ahead.normalize(), Rr * 0.8)
    centre.y = 0
    key.target.position.copy(centre)
    key.position
      .copy(k.sun)
      .normalize()
      .multiplyScalar(300)
      .add(V(60, 120, 90))
      .normalize()
      .multiplyScalar(600)
      .add(centre)
    const moving = u > I.zen && u < I.tower
    if (centre.distanceTo(litAt) > Rr * 0.02 || Math.abs(Rr - cam.right) > Rr * 0.02 || (moving && ++frame % 3 === 0)) {
      litAt.copy(centre)
      if (Math.abs(Rr - cam.right) > 0.5) {
        cam.left = cam.bottom = -Rr
        cam.right = cam.top = Rr
        cam.near = 20
        cam.far = 1400
        cam.updateProjectionMatrix()
        key.shadow.normalBias = Rr / 240
      }
      renderer.shadowMap.needsUpdate = true
    }
    board.update(dt)
  })
  d.onDispose(() => {
    if (scene.fog === fog) scene.fog = new THREE.Fog(fog.color.clone(), 100, 300)
  })
  return d.api
}
