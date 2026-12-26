// Angkor: one walk through the old capital, driven by scrolling. Dawn at the lotus pond of Angkor Wat, over its towers,
// the South Gate of Angkor Thom, the faces of the Bayon, Ta Prohm in its trees, the king's procession of 1181, the boat
// battle, the West Baray by night, and last the whole city as lidar sees it.
// Facts on the labels: history.js. Models: see MODEL-CREDITS.md. Shared parts: shared/scene/journey.js and stage.js.
import * as THREE from 'three'
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js'
import { makeDecor, useEnvironment, dotTexture, rand } from '../shared/scene/kit.js'
import { pan } from '../../core/tour.js'
import { pageTrack, cameraPath, labelBoard, smooth } from '../shared/scene/journey.js'
import { timeline, makeSky, makeWater, prop, copies, merge, weathered, SIMPLE_NOISE } from '../shared/scene/stage.js'
import { makeCrowd } from '../shared/scene/crowd.js'
import { Masonry, sandstone, faceMaterial, faceTowers, angkorWat, southGate, gallery, pavilion, prang, doorway, pediment, stairs } from './khmer.js'
import { plantMaterial, tree, sugarPalm, giant, tuft, lotus, lotusPad, scatter } from './plants.js'
import { FACTS } from './history.js'
import nagaUrl from './models/naga.glb?url'
import devaUrl from './models/deva-lo.glb?url'
import buddhaUrl from './models/naga-buddha.glb?url'
import elephantUrl from './models/elephant.glb?url'
import manUrl from './models/man.glb?url'
import groundUrl from './textures/ground.webp'
import litterUrl from './textures/litter.webp'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const H = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }

const hill = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b }

// where everything is (1 unit ~ 1 m)
const GATE = [-300, -520], BAYON = [-300, -860], PROHM = [90, -900], ROAD = [400, -770], LAKE = [780, -520], BARAY = [1080, -120]

export default async function angkor(ctx) {
  const d = makeDecor(ctx)
  const { camera, scene, renderer, mobile } = ctx
  ctx.touch?.light({ color: ctx.isDark ? '#ffab5e' : '#ffd29a', power: 1 }) // a torch held up to the stone
  const light = !ctx.isDark
  const n = (desk, mob) => (mobile ? mob : desk)
  const root = d.group
  const parent = renderer.domElement.parentElement
  const loadOk = () => !ctx.cancelled()
  const breathe = () => new Promise((ok) => setTimeout(ok, 0)) // the building is done in slices, so the page never freezes

  const saved = { fov: camera.fov, near: camera.near, far: camera.far }
  Object.assign(camera, { fov: 50, near: 0.6, far: 4200 })
  camera.updateProjectionMatrix()
  camera.layers.enable(1)
  d.onDispose(() => { camera.layers.disable(1); Object.assign(camera, saved); camera.rotation.set(0, 0, 0); camera.updateProjectionMatrix() })
  d.onDispose(useEnvironment(ctx))
  const envWas = scene.environmentIntensity
  scene.environmentIntensity = light ? 0.5 : 0.22
  d.onDispose(() => { scene.environmentIntensity = envWas })

  // ---------------------------------------------------------------- the walk
  const STOPS = [
    { id: 'pond', at: ['.welcome', 0], p: [-46, 4.2, 352], look: [14, 42, 0], mp: [-46, 4.6, 356], mlook: [8, 64, 0] },
    { id: 'causeway', at: ['.hero', 0.5], p: [0, 10, 262], look: [0, 44, 0], mp: [0, 12, 330], mlook: [0, 62, 0] },
    { id: 'towers', at: ['.about-section', 0.5], p: [74, 84, 74], look: [-8, 66, -42], mp: [96, 96, 120], mlook: [0, 62, -40] },
    { id: 'forest', at: ['.skills', 0.04], p: [-40, 118, -170], look: [-240, 34, -500], via: [{ p: [-212, 66, -226], look: [-294, 18, -470] }, { p: [-290, 24, -322], look: [-299, 15, -510] }] },
    { id: 'gate', at: ['.skills', 0.46], p: [GATE[0] + 2.6, 7, GATE[1] + 150], look: [GATE[0], 17, GATE[1]], mp: [GATE[0] + 2, 8, GATE[1] + 170] },
    { id: 'devas', at: ['.skills', 0.92], p: [GATE[0] + 2.4, 5.6, GATE[1] + 62], look: [GATE[0] - 12, 9, GATE[1] + 20], mlook: [GATE[0] - 6, 12, GATE[1]], via: [{ p: [GATE[0], 6, GATE[1] + 22], look: [GATE[0], 7.5, GATE[1] - 40] }, { p: [GATE[0], 6.2, GATE[1] - 18], look: [GATE[0] + 2, 13, GATE[1] - 90] }, { p: [GATE[0] + 26, 34, GATE[1] - 96], look: [BAYON[0], 30, BAYON[1]] }] },
    { id: 'faces', at: ['.projects', 0.08], p: [BAYON[0] + 62, 20, BAYON[1] + 104], look: [BAYON[0] - 4, 27, BAYON[1] - 6] },
    { id: 'smile', at: ['.projects', 0.22], p: [BAYON[0] - 4, 22.5, BAYON[1] + 56], look: [BAYON[0] + 3, 24, BAYON[1] + 28], via: [{ p: [BAYON[0] + 12, 60, BAYON[1] + 92], look: [BAYON[0] + 110, 26, BAYON[1] + 10] }, { p: [-120, 60, -836], look: [40, 16, -890] }, { p: [18, 34, -836], look: [PROHM[0] + 2, 12, PROHM[1] - 8] }] },
    { id: 'roots', at: ['.projects', 0.38], p: [PROHM[0] - 25, 5, PROHM[1] + 42], look: [PROHM[0] + 6, 13, PROHM[1] - 8] },
    { id: 'shrine', at: ['.projects', 0.52], p: [PROHM[0] + 30, 5, PROHM[1] + 40], look: [PROHM[0] + 46, 7.2, PROHM[1] + 10], via: [{ p: [166, 48, -822], look: [290, 20, -790] }, { p: [318, 44, -742], look: [ROAD[0], 8, ROAD[1] - 10] }] },
    { id: 'king', at: ['.projects', 0.68], p: [ROAD[0] - 34, 6, ROAD[1] + 44], look: [ROAD[0] + 6, 7, ROAD[1] - 6] },
    { id: 'march', at: ['.projects', 0.80], p: [ROAD[0] + 40, 4.2, ROAD[1] + 30], look: [ROAD[0] + 4, 8, ROAD[1] - 14], via: [{ p: [520, 46, -676], look: [660, 18, -560] }, { p: [668, 40, -510], look: [LAKE[0], 5, LAKE[1]] }] },
    { id: 'battle', at: ['.projects', 0.97], p: [LAKE[0] - 44, 7, LAKE[1] + 52], look: [LAKE[0] + 8, 4, LAKE[1] - 10] },
    { id: 'baray', at: ['.experience', 0.4], p: [BARAY[0] - 60, 11, BARAY[1] + 110], look: [BARAY[0] + 20, 12, BARAY[1] - 60] },
    { id: 'home', at: ['.experience', 0.98], p: [560, 320, 470], look: [60, 10, 20] },
    { id: 'lidar', at: ['.contact', 0.6], p: [70, 250, 372], look: [0, 18, -10], mp: [40, 560, 560] },
  ]
  const track = pageTrack(STOPS)
  const I = track.index
  const fly = cameraPath(STOPS)

  // light of the day along the way. Kept dim on purpose in dark mode: light text sits on top of all of it
  const K = light
    ? [
        [0, { top: '#9cc3d6', low: '#ffe9c4', glow: '#ffcf86', fog: '#f3e3c8', sun: [0.06, 0.10, -1], size: 0.045, stars: 0, near: 120, far: 900, key: '#ffe2b0', keyI: 1.92, hemi: 1.06, ground: '#8f8a66' }],
        [I.forest, { top: '#a9d0dd', low: '#eef3e2', glow: '#fff0c8', fog: '#e6ecd9', sun: [0.5, 0.6, 0.4], size: 0.03, stars: 0, near: 60, far: 620, key: '#fff4d8', keyI: 2.07, hemi: 1.18, ground: '#8f9468' }],
        [I.roots, { top: '#b7d6cf', low: '#e7efdc', glow: '#f6f3c8', fog: '#dfe9d3', sun: [-0.3, 0.8, 0.3], size: 0.02, stars: 0, near: 24, far: 260, key: '#f7f6d4', keyI: 1.78, hemi: 1.23, ground: '#7f8f5e' }],
        [I.king, { top: '#b8c4d8', low: '#ffe0bd', glow: '#ffb877', fog: '#f4dfc6', sun: [-0.6, 0.16, -1], size: 0.05, stars: 0, near: 60, far: 420, key: '#ffd9a6', keyI: 1.92, hemi: 1.12, ground: '#a38b62' }],
        [I.baray, { top: '#a8b6d8', low: '#f6dfe0', glow: '#ffc9a6', fog: '#ecdfe2', sun: [0.3, 0.12, -1], size: 0.05, stars: 0, near: 90, far: 900, key: '#ffe0cc', keyI: 1.48, hemi: 1.23, ground: '#8f8f86' }],
        [I.lidar, { top: '#e6dcc6', low: '#f3ead8', glow: '#fff3d6', fog: '#f3ead8', sun: [0.3, 0.7, 0.4], size: 0.01, stars: 0, near: 420, far: 1500, key: '#fff3d6', keyI: 1.63, hemi: 1.34, ground: '#b7ab8a' }],
      ]
    : [
        [0, { top: '#0a1424', low: '#6b3122', glow: '#ff9d48', fog: '#241819', sun: [0.105, 0.235, -1], size: 0.052, stars: 0.5, near: 150, far: 1100, key: '#ff9a55', keyI: 0.7, hemi: 0.22, ground: '#0d0c0b' }],
        [I.causeway, { top: '#0f1f30', low: '#62402a', glow: '#ffb767', fog: '#33271f', sun: [-0.44, 0.42, -1], size: 0.045, stars: 0, near: 130, far: 980, key: '#ffb573', keyI: 1.5, hemi: 0.34, ground: '#14120d' }],
        [I.forest, { top: '#1d3644', low: '#4a5a4c', glow: '#ffdb98', fog: '#26342e', sun: [0.55, 0.42, 0.5], size: 0.03, stars: 0, near: 70, far: 640, key: '#ffd79a', keyI: 1.9, hemi: 0.5, ground: '#141b10' }],
        [I.faces, { top: '#1a3138', low: '#31433a', glow: '#ffd08c', fog: '#1c2924', sun: [1.3, 0.42, 0.1], size: 0.03, stars: 0, near: 60, far: 420, key: '#ffcd90', keyI: 2.1, hemi: 0.4, ground: '#161d12' }],
        [I.roots, { top: '#0d1f1c', low: '#1c2c24', glow: '#c9d49a', fog: '#111d18', sun: [-0.35, 0.9, 0.25], size: 0.01, stars: 0, near: 22, far: 210, key: '#e6e6b0', keyI: 1.4, hemi: 0.4, ground: '#0d130d' }],
        [I.king, { top: '#131327', low: '#5c281f', glow: '#e8703a', fog: '#21151a', sun: [-0.55, 0.06, -1], size: 0.04, stars: 0.35, near: 46, far: 380, key: '#ff9a58', keyI: 1.5, hemi: 0.4, ground: '#17100c' }],
        [I.battle, { top: '#060c18', low: '#131e2e', glow: '#54708f', fog: '#0c1420', sun: [0.28, 0.3, -1], size: 0.024, stars: 0.9, near: 50, far: 420, key: '#a9c6ee', keyI: 1.2, hemi: 0.34, ground: '#070b10' }],
        [I.baray, { top: '#040913', low: '#111a2a', glow: '#8a8468', fog: '#0b111c', sun: [0.22, 0.24, -1], size: 0.03, stars: 1.3, near: 80, far: 800, key: '#c9d6ee', keyI: 1.0, hemi: 0.36, ground: '#070b10' }],
        [I.lidar, { top: '#05090c', low: '#0c1414', glow: '#1c2a26', fog: '#0c1414', sun: [0.3, 0.8, 0.4], size: 0.001, stars: 0.5, near: 420, far: 1500, key: '#3c5048', keyI: 0.5, hemi: 0.16, ground: '#060a09' }],
      ]
  const day = timeline(K)
  const sky = makeSky()
  root.add(sky)
  const fog = new THREE.Fog(0x000000, 100, 900)
  const key = new THREE.DirectionalLight(0xffffff, 2)
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.5)
  root.add(key, key.target, hemi)
  // one sun that casts real shadows, over the part of the scene we are looking at
  const shadowWas = [renderer.shadowMap.enabled, renderer.shadowMap.autoUpdate, renderer.shadowMap.type]
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  key.castShadow = true
  key.shadow.mapSize.setScalar(n(2048, 1024))
  key.shadow.normalBias = 0.5
  key.shadow.bias = -0.0006
  key.shadow.intensity = light ? 0.8 : 0.92
  d.onDispose(() => { [renderer.shadowMap.enabled, renderer.shadowMap.autoUpdate, renderer.shadowMap.type] = shadowWas; key.shadow.map?.dispose() })
  const reach = [[0, 150], [I.towers, 120], [I.forest, 230], [I.gate, 85], [I.devas, 50], [I.faces, 90], [I.smile, 48], [I.roots, 52], [I.shrine, 34], [I.king, 46], [I.march, 46], [I.battle, 80], [I.baray, 130], [I.home, 260], [I.lidar, 260]]
  const reachAt = (u) => { let i = 0; while (i < reach.length - 2 && u > reach[i + 1][0]) i++; const [a, b] = [reach[i], reach[i + 1]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0]))) }

  // ---------------------------------------------------------------- ground
  {
    const g = new THREE.PlaneGeometry(4200, 3800, 130, 120).rotateX(-Math.PI / 2).translate(300, 0, -300)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i)
      const far = smooth(900, 1700, Math.hypot(x - 300, z + 300))
      p.setY(i, far * (50 + 150 * hill(x / 330, z / 330) + 40 * hill(x / 120 + 9, z / 120)) - 0.4) // hills on the horizon (Phnom Kulen)
    }
    g.computeVertexNormals()
    const tl = new THREE.TextureLoader(), tex = (u) => { const t = tl.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
    const m = new THREE.MeshLambertMaterial({ color: light ? 0xd9d6c4 : 0xb9b09a })
    m.onBeforeCompile = (q) => {
      Object.assign(q.uniforms, { tA: { value: tex(groundUrl) }, tB: { value: tex(litterUrl) } })
      q.vertexShader = `varying vec3 vWp;\n${q.vertexShader}`.replace('#include <fog_vertex>', '#include <fog_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;')
      q.fragmentShader = `varying vec3 vWp; uniform sampler2D tA, tB; ${SIMPLE_NOISE}\n${q.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 g = vWp.xz; float a = fb(vec3(g * .021, 1.)), b = fb(vec3(g * .13, 4.)); vec3 A = mix(texture2D(tA, g / 7.).rgb, texture2D(tA, g.yx / 31.).rgb, .45), B = texture2D(tB, g / 5.).rgb; vec3 c = mix(A, B, smoothstep(.42, .62, b + a * .25 - .1)); c = mix(c, c * vec3(.80, 1.12, .55), .75); c = mix(c, c * vec3(1.30, 1.0, .66), smoothstep(.58, .74, a)); diffuseColor.rgb *= c * (.72 + .6 * a) * 1.5; }`)
    }
    const floor = new THREE.Mesh(g, m)
    floor.receiveShadow = true
    root.add(floor)
  }
  // water: [centre x, z, width, depth]
  const waters = []
  const water = (x, z, w, h, o) => { const m = makeWater(new THREE.PlaneGeometry(w, h), { size: n(820, 420), ...o }); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, z); root.add(m); waters.push(m); return m }
  const still = { color: light ? 0x8fb0ae : 0x0a1210, ripple: 0.035, strength: light ? 0.75 : 0.95, scale: 0.16, speed: 0.35 }
  const pond = water(0, 246, 228, 196, still) // both sides of the causeway in one mirror
  const moatN = water(GATE[0], GATE[1] + 92, 420, 130, still)
  const lake = water(LAKE[0], LAKE[1], 620, 520, { ...still, color: light ? 0x9db0b8 : 0x050b12, ripple: 0.07, scale: 0.1, speed: 0.7 })
  const baray = water(BARAY[0], BARAY[1] - 120, 760, 620, { ...still, color: light ? 0xa8b4be : 0x060b14, ripple: 0.03, scale: 0.09 })

  // ---------------------------------------------------------------- trees everywhere the walk doesn't need room
  const CLEAR = [[GATE[0], GATE[1] + 178, 46], [474, -718, 30], ...[600, 640, 680, 720, 760].map((z) => [GATE[0], -z, 19]), [34, -846, 36], [PROHM[0] + 34, PROHM[1] + 44, 30], [ROAD[0] - 40, ROAD[1] + 40, 30], [ROAD[0] + 48, ROAD[1] + 34, 30], [0, 40, 190], [0, 250, 130], [0, 420, 60], [GATE[0], GATE[1] + 80, 78], [GATE[0], GATE[1] + 20, 46], [GATE[0], GATE[1] - 30, 40], [BAYON[0], BAYON[1], 112], [BAYON[0] + 60, BAYON[1] + 90, 62], [PROHM[0], PROHM[1], 74], [ROAD[0], ROAD[1], 60], [LAKE[0], LAKE[1], 330], [BARAY[0], BARAY[1] - 110, 400], [-120, -250, 40], [ROAD[0], ROAD[1] + 60, 50], [BARAY[0] - 60, BARAY[1] + 120, 60]]
  const free = (x, z, pad = 0) => CLEAR.every(([cx, cz, r]) => Math.hypot(x - cx, z - cz) > r + pad)
  const plantTime = { value: 0 }
  const forest = new THREE.Group()
  root.add(forest)
  const leafMat = plantMaterial({ time: plantTime, light, glow: light ? 0.5 : 0.35 })
  {
    const spots = []
    for (let i = 0; i < n(9000, 2400) * 2 && spots.length < n(9000, 2400); i++) {
      const x = rand(-900, 1500), z = rand(-1400, 620)
      if (free(x, z)) spots.push([x, z])
    }
    // close to the walk the trees have limbs and dense crowns, far away they are light
    const way = STOPS.slice(0, -2).flatMap(({ p, look }) => [[p[0], p[2]], [(p[0] + look[0]) / 2, (p[2] + look[2]) / 2]])
    const tint = light ? ['#8fae68', '#a3ba72', '#84a563', '#b3b372'] : ['#6f8f52', '#83995a', '#5f8250', '#8f9256']
    const groups = [[], [], []]
    spots.forEach(([x, z], i) => {
      const d = Math.min(...way.map(([a, b]) => Math.hypot(a - x, b - z))), h = rand(13, 27)
      groups[d < 85 ? 2 : d < 210 ? 1 : 0].push({ x, y: -0.6, z, s: h, sy: h * rand(0.85, 1.2), r: rand(0, 6.3), c: tint[i % 4], k: rand(0.75, 1.15), v: i % 3 })
      if (i % 2) { const b = rand(4.5, 9); groups[d < 120 ? 2 : 0].push({ x: x + rand(-9, 9), y: -0.8, z: z + rand(-9, 9), s: b * 1.3, sy: b, r: rand(0, 6.3), c: tint[(i + 1) % 4], k: rand(0.6, 0.95), v: 3 }) }
    })
    const far = groups[0]
    for (let v = 0; v < 4; v++) {
      await breathe()
      const shape = [{ tall: 0.42, flat: 0.72 }, { tall: 0.54, spread: 0.31, flat: 0.95 }, { tall: 0.4, spread: 0.43, flat: 0.6 }, { tall: 0.16, spread: 0.42, flat: 0.8 }][v] // the last is undergrowth
      const back = scatter(tree(v + 1, 0, shape), leafMat, far.filter((q) => q.v === v), { cell: 420 })
      back.children.forEach((m) => m.layers.set(1)) // the water doesn't reflect the far forest
      forest.add(back)
      forest.add(scatter(tree(v + 1, 1, shape), leafMat, groups[1].filter((q) => q.v === v), { cell: 240, shadow: true }))
      forest.add(scatter(tree(v + 1, n(2, 1), shape), leafMat, groups[2].filter((q) => q.v === v), { cell: 160, shadow: true }))
    }
    // grass and ferns where we pass at eye level
    const green = [], patch = (cx, cz, rx, rz, count, hole = () => false) => { for (let i = 0; i < count; i++) { const x = cx + rand(-rx, rx), z = cz + rand(-rz, rz), s = rand(0.45, 1.35); if (!hole(x, z)) green.push({ x, y: -0.35, z, s, sy: s * rand(0.6, 1.1), r: rand(0, 3), c: tint[i % 4], k: rand(0.8, 1.2) }) } }
    patch(GATE[0], GATE[1] + 20, 70, 14, n(1100, 300), (x) => Math.abs(x - GATE[0]) < 10)
    patch(BAYON[0] + 10, BAYON[1] + 92, 90, 22, n(1300, 350))
    patch(PROHM[0] + 8, PROHM[1] + 26, 62, 26, n(2200, 600))
    patch(ROAD[0], ROAD[1], 42, 74, n(2200, 600), (x) => Math.abs(x - ROAD[0]) < 13)
    patch(0, 128, 150, 18, n(900, 250), (x) => Math.abs(x) < 11)
    const grass = scatter(tuft(), leafMat, green, { cell: 90 })
    grass.children.forEach((m) => m.layers.set(1))
    forest.add(grass)
  }

  // ---------------------------------------------------------------- stone: causeways, walls, figures
  const stoneTint = light ? 0xfff6e6 : 0xd9c9ac
  const rock = sandstone({ color: stoneTint, lichen: 0.8 }), carved = sandstone({ color: stoneTint, carve: 1.15, lichen: 0.75 }), mossy = sandstone({ color: light ? 0xf4f2dc : 0xb9b597, moss: 0.75, lichen: 0.7 })
  const stone = sandstone({ color: stoneTint, cut: false })
  const faceMat = faceMaterial({ color: light ? 0xfff6e8 : 0xdccdb2, moss: 0.3, lichen: 0.66 })
  const build = (geo, mat, x = 0, y = 0, z = 0, sc = 1, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.setScalar(sc); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; root.add(m); return m }
  const bx = (w, h, dp, x, y, z, ry = 0) => new THREE.BoxGeometry(w, h, dp).rotateY(ry).translate(x, y, z)
  const solid = (geos) => { const m = new THREE.Mesh(merge(geos), stone); m.castShadow = m.receiveShadow = true; root.add(m); return m }
  // the long paved way to Angkor Wat with its serpent rail
  {
    const g = [bx(17, 3, 330, 0, 1.5, 275), bx(26, 2, 26, 0, 1, 330), bx(26, 2, 26, 0, 1, 190)]
    for (const s of [1, -1]) {
      g.push(new THREE.CylinderGeometry(0.62, 0.62, 318, 10).rotateX(Math.PI / 2).translate(s * 8.3, 4.7, 275))
      for (let z = 120; z < 434; z += 5.2) g.push(bx(0.9, 1.4, 0.9, s * 8.3, 3.7, z))
    }
    for (let i = 0; i < 8; i++) g.push(bx(19, 0.4, 1.6, 0, 2.8 - i * 0.4, 441 + i * 1.5))
    // low pond edges
    for (const s of [1, -1]) g.push(bx(108, 1, 3, s * 62, 0.3, 147), bx(108, 1, 3, s * 62, 0.3, 345), bx(3, 1, 200, s * 115, 0.3, 246))
    solid(g)
  }
  await breathe()
  // the gate's causeway, its gods (left) and demons (right) holding the naga
  {
    const [gx, gz] = GATE
    const way = new Masonry(), edge = (len) => [[0, -2], [0, 0.5], [0.5, 0.6], [0.5, 1], [0.1, 1.15], [0.1, 1.9], [0.5, 2], [0.5, 2.4]].map(([a, b]) => [a, b, 1])
    // the bridge, the platform of the gate and the paved road behind it are one continuous piece
    for (const q of [1, -1]) way.at(gx + q * 10.6, 0, gz + 86, q * Math.PI / 2, () => way.run(edge(), 156))
    way.box(21.2, 0.02, 156, gx, 2.4, gz + 86); way.box(22.2, 4.4, 1, gx, -2, gz + 164)
    for (let i = 0; i < 6; i++) way.box(22, 2.4 - i * 0.4 + 2, 1.6, gx, -2, gz + 165 + i * 1.6)
    way.box(33, 4.4, 27, gx, -2, gz); way.box(35, 3.4, 29, gx, -2, gz)
    for (let i = 0; i < 6; i++) way.box(12, 2.4 - i * 0.38 + 2, 1.8, gx, -2, gz - 14 - i * 1.8)
    const end = BAYON[1] + 76, from = gz - 24, len = from - end
    way.box(11, 2.15, len, gx, -2, (from + end) / 2)
    for (const q of [1, -1]) for (let k = 0; k < len; k += 3.1) way.box(0.7, 2.5 + (k % 2) * 0.05, 2.9, gx + q * 5.8, -2, end + k + 1.5)
    build(way.geometry(), rock)
    solid([ bx(260, 8, 4, gx - 142, 4, gz), bx(260, 8, 4, gx + 142, 4, gz), bx(262, 1, 5, gx - 142, 8.2, gz), bx(262, 1, 5, gx + 142, 8.2, gz)])
    const torso = merge([
      new THREE.SphereGeometry(1, 24, 18).scale(0.92, 1.25, 0.62).translate(0, 2.1, 0), new THREE.CylinderGeometry(0.34, 0.42, 0.5, 8).translate(0, 3.4, 0.05), new THREE.SphereGeometry(1, 24, 14).scale(1.05, 0.62, 0.95).translate(0, 0.85, 0.1),
      ...[1, -1].flatMap((s) => [new THREE.CapsuleGeometry(0.34, 1.3, 6, 14).rotateX(Math.PI / 2 - 0.2).translate(s * 0.62, 0.72, 0.85), new THREE.CapsuleGeometry(0.27, 1.0, 6, 14).rotateX(1.0).translate(s * 0.98, 2.2, 0.55), new THREE.CapsuleGeometry(0.24, 0.8, 6, 14).rotateX(1.7).translate(s * 0.86, 1.82, 1.35)]),
    ])
    const rows = []
    const N = n(27, 14), step = 128 / N
    for (let i = 0; i < N; i++) for (const s of [1, -1]) rows.push({ p: [gx + s * 8.6, 2.2, gz + 30 + i * step], r: -s * Math.PI / 2 + rand(-0.06, 0.06), s: 1.18, demon: s > 0 })
    const bodies = new THREE.InstancedMesh(torso, stone, rows.length)
    const o = new THREE.Object3D()
    rows.forEach((r, i) => { o.position.set(...r.p); o.rotation.set(0, r.r, 0); o.scale.setScalar(r.s); o.updateMatrix(); bodies.setMatrixAt(i, o.matrix) })
    bodies.computeBoundingSphere()
    bodies.castShadow = bodies.receiveShadow = true
    root.add(bodies)
    // the body of the naga, held along both sides
    solid([1, -1].map((s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => V(gx + s * 7.0, 4.1 + Math.sin(i * 1.9) * 0.16, gz + 24 + i * 6))), 160, 0.5, 12)))
    prop(devaUrl, { height: 2.7, tint: light ? '#f2e8d8' : '#c4b79f' }).then((m) => {
      if (!loadOk()) return
      m.traverse((o) => { if (o.isMesh) weathered(o.material, { moss: 0.22, scale: 1.6, grey: 0.78, key: 'deva' }) })
      root.add(copies(m, rows.map((r) => ({ p: [r.p[0] - Math.sign(r.p[0] - gx) * 0.15, 5.9, r.p[2]], r: r.r, s: r.demon ? 1.08 : 1 }))))
    })
  }
  await breathe()
  // Ta Prohm: walls that gave way
  {
    const [x0, z0] = PROHM, g = []
    const ruin = new Masonry(), gone = (seed, share) => (t) => H(Math.round(t * 22), seed) > share
    ruin.at(x0 + 6, 0, z0 - 8, 0, () => gallery(ruin, 70, { plinth: 1.1, h: 3.5, both: true, aisle: 1.9, windows: false, ruin: gone(3, 0.16) }))
    ruin.at(x0 - 30, 0, z0 + 8, Math.PI / 2, () => gallery(ruin, 34, { plinth: 1.1, h: 3.3, both: true, aisle: 1.6, windows: true, ruin: gone(8, 0.34) }))
    ruin.at(x0 + 62, 0, z0 + 2, Math.PI / 2, () => gallery(ruin, 44, { plinth: 1.1, h: 3.3, both: true, aisle: 1.6, windows: true, ruin: gone(12, 0.22) }))
    ruin.at(x0 + 24, 0, z0 - 6, 0, () => pavilion(ruin, 6.4, { plinth: 1.1, h: 4.4, tower: 15 }))
    ruin.at(x0 - 31, 0, z0 - 9, 0, () => pavilion(ruin, 6, { plinth: 1.1, h: 4.2, tower: 13 }))
    // the niche of the Buddha
    ruin.at(x0 + 47, 0, z0 + 6, 0, () => {
      ruin.loft([[-5, 4.6], [5, 4.6], [5, -4.6], [-5, -4.6]].map(([a, b]) => [a / 5, b / 5]), [[5, 0], [5, 0.3], [4.7, 0.4], [4.7, 0.9], [4.9, 1], [4.9, 1.3], [4.1, 1.35], [4.1, 2.4]])
      ruin.tone = 0.4; ruin.box(8, 9, 1, 0, 1.4, -2.8); ruin.tone = 1
      for (const sx of [1, -1]) { ruin.box(1.5, 8.6, 1.8, sx * 4.4, 1.2, -0.6); ruin.box(1.1, 7.2, 1.2, sx * 4.2, 1.2, 1.4); ruin.box(1.5, 0.5, 1.6, sx * 4.2, 8.2, 1.4) }
      ruin.box(11, 1.3, 3, 0, 9.6, -0.2); ruin.box(12, 0.5, 3.4, 0, 10.9, -0.2)
      ruin.at(0, 11.4, 1.1, 0, () => pediment(ruin, 11.6, 5.4, 1))
    })
    build(ruin.geometry(), mossy, 0, -0.35, 0)
    await breathe()
    for (let i = 0; i < n(260, 100); i++) { const a = rand(0, 6.3), q = rand(8, 46), px = x0 + 10 + Math.cos(a) * q * 1.1, pz = z0 + 8 + Math.sin(a) * q * 0.62; if (Math.hypot(px - x0 - 47, pz - z0 - 12) < 11 || Math.hypot(px - x0 + 25, pz - z0 - 42) < 9) continue; g.push(new THREE.BoxGeometry(rand(0.9, 2.3), rand(0.6, 1.1), rand(0.8, 1.5)).rotateX(rand(-0.5, 0.5)).rotateY(rand(0, 3)).rotateZ(rand(-0.4, 0.4)).translate(px, rand(0.1, 0.6), pz)) }
    const rubble = solid(g); rubble.material = sandstone({ color: light ? 0xf4f2dc : 0xb0ab8e, moss: 0.9, cut: false, tile: 3.4 })
    // the giants that hold it up, and hold it down
    for (const [x, z, ry, seed, o] of [[x0 + 1, z0 - 8, 0, 2, { wall: 10.4, half: 5, roots: 19 }], [x0 - 30, z0 + 13, Math.PI / 2, 5, { wall: 9.6, half: 4.6, height: 40, roots: 13 }], [x0 + 62, z0 + 4, Math.PI / 2, 9, { wall: 9.6, half: 4.6, height: 44, roots: 15 }], [x0 - 4, z0 - 58, 0, 12, { wall: 0.6, half: 3, roots: 12 }], [x0 + 100, z0 + 26, 0, 15, { wall: 0.6, half: 3, roots: 12 }], [x0 - 72, z0 - 14, 0, 19, { wall: 0.6, half: 3, roots: 12 }]]) { build(giant(seed, o), leafMat, x, 0, z, 1, ry); await breathe() }
  }
  // the island shrine in the Baray
  {
    const m = new Masonry(), sq = [[-1, 1], [1, 1], [1, -1], [-1, -1]]
    m.loft(sq, [[22, -1], [22, 0.6], [19, 0.6], [19, 1.6], [15, 1.6], [15, 2.8], [11, 2.8], [11, 4.4]])
    for (let k = 0; k < 4; k++) m.at(0, 0, 0, k * Math.PI / 2, () => { m.at(0, 0.4, 11, 0, () => stairs(m, 5, 4, 9)); m.at(0, 2.6, 13.4, 0, () => gallery(m, 22, { plinth: 0.4, h: 2.4, deep: 2.4, aisle: 1 })) })
    m.at(0, 4.4, 0, 0, () => prang(m, 5.6, 25))
    for (const a of [1, -1]) for (const b of [1, -1]) m.at(a * 13.4, 2.8, b * 13.4, 0, () => prang(m, 2.5, 11, { tiers: 6, detail: 0, doors: false }))
    const shrine = build(m.geometry(), rock, BARAY[0] + 24, 0, BARAY[1] - 110)
    ctx.touch?.add(shrine, { lift: 1.6, moved: () => { renderer.shadowMap.needsUpdate = true } }) // small enough to lift off the water
  }

  // ---------------------------------------------------------------- fire: torches, lamps, lanterns
  const flames = []
  const flameMat = new THREE.SpriteMaterial({ map: dotTexture(), color: 0xff9a3c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  const flame = (x, y, z, s = 1.6) => { const f = new THREE.Sprite(flameMat); f.position.set(x, y, z); f.scale.setScalar(s); f.userData = { s, ph: rand(0, 9) }; root.add(f); flames.push(f); return f }
  const lamp = (x, y, z, power, reach) => { const l = new THREE.PointLight(0xff9a4a, light ? power * 0.25 : power, reach, 1.5); l.position.set(x, y, z); l.userData = { power: l.intensity, ph: rand(0, 9) }; root.add(l); flames.push(l); return l }
  for (let i = 0; i < 9; i++) flame(PROHM[0] + 47 + (i - 4) * 1.0, 3.2, PROHM[1] + 11.4 + Math.abs(i - 4) * 0.16, 0.75)
  lamp(PROHM[0] + 47, 5, PROHM[1] + 13, 150, 40)

  // people of 1181: bare chests, short sampot, topknot, as the Bayon reliefs show them
  const SKIN = '{ float cloth = smoothstep(.395, .405, vU.y) * smoothstep(.575, .565, vU.y); vec3 sk = vec3(.150, .074, .040); float hair = smoothstep(.935, .95, vU.y + vU.z * -.22); vec3 ck = mix(vec3(.30, .035, .025), vec3(.52, .30, .07), step(.80, fract(vU.y * 46.))); diffuseColor.rgb = mix(mix(sk, ck, cloth), vec3(.02), hair) * (.75 + .5 * dot(diffuseColor.rgb, vec3(.33))); }'
  const wood = new THREE.MeshStandardMaterial({ color: light ? 0x7a5230 : 0x5a3a22, roughness: 0.8 }), iron = new THREE.MeshStandardMaterial({ color: 0x9a8f80, metalness: 0.7, roughness: 0.4 }), gold = new THREE.MeshStandardMaterial({ color: light ? 0xd9a441 : 0xb98530, metalness: 0.75, roughness: 0.36, envMapIntensity: 1.2 }), silk = new THREE.MeshStandardMaterial({ color: light ? 0xb23a2a : 0x8a2418, roughness: 0.7, side: THREE.DoubleSide })
  const knot = new THREE.SphereGeometry(0.030, 10, 8).scale(1, 1.25, 1).translate(0, 1.012, -0.008), hairMat = new THREE.MeshStandardMaterial({ color: 0x0c0907, roughness: 0.6 })
  const spear = merge([new THREE.CylinderGeometry(0.0075, 0.0075, 1.5, 6).translate(0, 0.78, 0)]).translate(0.175, 0, 0.05), tip = new THREE.ConeGeometry(0.018, 0.13, 6).scale(1, 1, 0.4).translate(0.175, 1.58, 0.05)
  const shield = new THREE.SphereGeometry(0.15, 18, 8, 0, 6.3, 0, 0.85).rotateX(Math.PI / 2).scale(1, 1.35, 0.6).translate(-0.17, 0.56, 0.0)
  const SOLDIER = { url: manUrl, arms: 0.35, paint: SKIN, carry: [[knot, hairMat], [spear, wood], [tip, iron], [shield, wood]] }
  lamp(ROAD[0] - 12, 6, ROAD[1] + 8, 420, 70); lamp(ROAD[0] + 14, 6, ROAD[1] - 26, 420, 70)
  const crowds = []
  const crowd = (kinds, people, o, from, to, then) => makeCrowd(kinds, people, { shadow: true, env: 0.6, emissive: 0, ...o }).then((c) => { if (!loadOk()) return; root.add(c.group); crowds.push({ c, from, to }); then?.(c) }).catch(() => { /* the city stands without them */ })
  const torches = []
  {
    const rows = []
    for (let q = 0; q < n(17, 9); q++) for (const k of [-2, -1, 1, 2]) {
      const x = ROAD[0] + k * 2.7 + (k > 0 ? 3.6 : -3.6) + rand(-0.3, 0.3), z0 = q * 7.4 + rand(-0.7, 0.7), ph = rand(0, 6), fire = q % 3 === 0 && Math.abs(k) === 2 ? flame(x, 4, 0, 2) : null
      if (fire) torches.push(fire)
      rows.push({ kind: 0, size: rand(0.95, 1.06), go: (t, o) => { const L = n(17, 9) * 7.4, d = t * 1.5 + z0; o.x = x; o.z = ROAD[1] - 84 + (d % L); o.r = 0; o.d = d + ph; fire?.position.set(x + 0.42, 4.1, o.z + 0.1) } })
    }
    crowd([SOLDIER], rows, { height: 2.55 }, I.shrine, I.battle)
  }
  const king = { ready: false }
  // ---------------------------------------------------------------- the models
  const boats = [], lidarFrom = []
  // Angkor Wat itself, the gate and the Bayon: built in khmer.js
  await breathe()
  const watGeo = await angkorWat(breathe)
  if (!loadOk()) return d.api
  { const wat = build(watGeo, carved, 0, 0, 0, 1.3); wat.scale.y = 1.46; lidarFrom.push(wat); wat.position.y = -0.45 }
  await breathe()
  build(southGate(), carved, GATE[0], 2.38, GATE[1])
  const bayonAt = [], [bX, bZ] = BAYON
  {
    const m = new Masonry(), sq = [[-1, 1], [1, 1], [1, -1], [-1, -1]]
    m.loft(sq, [[68, -2], [68, 0.15], [64, 0.15], [64, 0.8], [62.6, 1], [62.6, 2.6], [63.6, 2.9], [63.6, 3.4]]); m.loft(sq, [[41, 3.4], [41, 4.4], [39.8, 4.6], [39.8, 8.6], [41, 9], [41, 10]]); m.loft(sq, [[22, 10], [22, 11], [20.6, 11.4], [20.6, 15], [22, 15.4], [22, 16.4]])
    for (let k = 0; k < 4; k++) m.at(0, 0, 0, k * Math.PI / 2, () => {
      for (const q of [1, -1]) m.at(q * 33, 3.4, 56, 0, () => gallery(m, 42, { plinth: 0.8, h: 3.2, crest: k === 0, ruin: (t) => H(Math.round(t * 17) + q, k) > 0.28 }))
      m.at(0, 3.4, 56, 0, () => pavilion(m, 7, { plinth: 0.8, h: 4.4 }))
      m.at(0, 0, 71, 0, () => stairs(m, 8, 3.4, 5)); m.at(0, 3.4, 41, 0, () => stairs(m, 6, 6.6, 6)); m.at(0, 10, 22, 0, () => stairs(m, 5, 6.4, 5))
      for (const q of [1, -1]) m.at(q * 27, 10, 35.6, 0, () => gallery(m, 17, { plinth: 0.6, h: 2.8, deep: 3.6, aisle: 1.4, windows: true, crest: false }))
    })
    m.at(0, 16.4, 0, 0, () => { m.loft(Array.from({ length: 24 }, (_, i) => [Math.sin(i / 24 * Math.PI * 2), Math.cos(i / 24 * Math.PI * 2)]), [[15, 0], [15, 1], [13.6, 1.4], [13.6, 8], [14.6, 8.6], [14.6, 9.6], [12, 9.8], [12, 15]]) ; for (let i = 0; i < 12; i++) m.at(0, 1, 0, i / 12 * Math.PI * 2, () => m.at(0, 0, 14.3, 0, () => doorway(m, 1.9, 4.4, { d: 1 }))) })
    build(m.geometry(), carved, bX, 0, bZ)
    bayonAt.push({ p: [bX, 30, bZ], s: 7.2 }, { p: [bX + 7, 10, bZ + 29], s: 6.2 }) // the crown, and the one that smiles at us
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.39; bayonAt.push({ p: [bX + Math.cos(a) * 15.5, 24.5, bZ + Math.sin(a) * 15.5], s: 4 + H(i, 2) * 0.6 }) }
    for (const [x, z] of [[-24, 30], [30, 12], [30, -12], [-30, 12], [-30, -12], [12, -30], [-12, -30], [-9, 33]]) bayonAt.push({ p: [bX + x, 10, bZ + z - 2], s: 4.6 + H(x, z) * 0.9 })
    for (const [x, z] of [[-50, 50], [50, 50], [-50, -50], [50, -50], [-50, 0], [50, 0], [0, -50], [-26, 50], [26, 50], [50, 25], [-50, 25]]) bayonAt.push({ p: [bX + x, 3.4, bZ + z], s: 4.4 + H(x, z) * 0.8, r: 0 })
  }
  const close = (q) => Math.hypot(q.p[0] - BAYON[0], q.p[2] - BAYON[1] - 30) < 26 // the ones we stand in front of get every wrinkle
  for (const [places, fine] of [[bayonAt.filter(close), true], [bayonAt.filter((q) => !close(q)), false], [[{ p: [GATE[0], 14, GATE[1]], s: 5.1 }, { p: [GATE[0] - 8.2, 13, GATE[1]], s: 3.7, sy: 0.96 }, { p: [GATE[0] + 8.2, 13, GATE[1]], s: 3.7, sy: 0.96 }], true]]) {
    faceTowers(places, rock, faceMat, fine && !mobile).then((g) => { if (loadOk()) { g.children.forEach((m) => { m.castShadow = m.receiveShadow = true }); root.add(g) } }).catch(() => {})
  }
  await breathe()
  // sugar palms, the thnot of the plain
  {
    const at = [], put = (x, z, s) => at.push({ x, y: -0.4, z, s: s * 24, sy: s * rand(22, 29), r: rand(0, 6), c: light ? 0xffffff : 0xc9c4a8 })
    for (const q of [1, -1]) for (let i = 0; i < n(15, 8); i++) put(q * rand(126, 176), 120 + i * n(20, 38) + rand(-6, 6), rand(0.8, 1.3))
    for (let i = 0; i < n(26, 10); i++) { const a = rand(-0.4, 3.6); put(LAKE[0] + Math.cos(a) * rand(352, 400), LAKE[1] - Math.sin(a) * rand(300, 350), rand(0.9, 1.3)) }
    for (let i = 0; i < n(24, 10); i++) put(BARAY[0] + rand(-420, 420), BARAY[1] - 440 - rand(0, 40), rand(0.9, 1.4))
    for (const [x, z, q] of [[-118, 372, 1.25], [-96, 398, 1], [ROAD[0] - 46, ROAD[1] - 20, 1], [ROAD[0] + 48, ROAD[1] - 30, 1.15], [ROAD[0] - 40, ROAD[1] - 64, 1.2], [LAKE[0] - 12, LAKE[1] - 64, 1.1], [LAKE[0] - 26, LAKE[1] - 72, 0.95], [LAKE[0] + 30, LAKE[1] - 84, 1.2], [BAYON[0] + 92, BAYON[1] + 66, 1.1], [BAYON[0] - 84, BAYON[1] + 78, 1.2]]) put(x, z, q)
    root.add(scatter(sugarPalm(1, 1), leafMat, at.filter((_, i) => i % 2), { cell: 300, shadow: true }), scatter(sugarPalm(4, 1), leafMat, at.filter((_, i) => !(i % 2)), { cell: 300, shadow: true }))
    solid([bx(30, 2.4, 22, LAKE[0] - 18, -0.4, LAKE[1] - 68, 0.3), bx(20, 2, 16, LAKE[0] + 30, -0.4, LAKE[1] - 84, 0.8)]).material = leafMat && new THREE.MeshLambertMaterial({ color: light ? 0x8f9468 : 0x20261a })
  }
  await breathe()
  // lotus in bloom
  {
    const at = [], pads = []
    for (let i = 0; i < n(64, 26); i++) { const near = i < n(26, 14), x = near ? -46 + rand(-17, 22) : -62 + rand(-46, 46), z = near ? 338 - Math.abs(rand(-4, 22)) : rand(160, 330), s = rand(1.5, 2.7); at.push({ x, y: rand(0.35, 1.1), z, s, r: rand(0, 6), c: light ? 0xffffff : [0xf2c6cf, 0xe9b4c2, 0xf6dfe0][i % 3] }); for (let k = 0; k < 4; k++) pads.push({ x: x + rand(-4, 4), y: 0.1 + k * 0.012, z: z + rand(-3.6, 3.6), s: rand(0.8, 2.1), r: rand(0, 6), c: light ? ['#7fae55', '#93b860', '#6f9c50'][k % 3] : ['#3c6a38', '#4b7a40', '#2f5a33'][k % 3] }) }
    const petal = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, envMapIntensity: 0.8, emissive: light ? 0x000000 : 0x2a1016 }), pad = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.45, envMapIntensity: 0.8 })
    root.add(scatter(lotus(), petal, at, { cell: 400, shadow: true }), scatter(lotusPad(), pad, pads, { cell: 400, shadow: true }))
    const stem = new THREE.CylinderGeometry(0.035, 0.035, 1.2, 5).translate(0, -0.5, 0)
    root.add(scatter(stem, new THREE.MeshLambertMaterial({ color: light ? 0x7f9a58 : 0x35502c }), at.map((q) => ({ ...q, s: 1, c: undefined })), { cell: 400 }))
  }
  await breathe()
  // the king's elephants: gilded howdah, red parasols, a blanket with a gold hem
  {
    const E1 = 1, seat = merge([new THREE.BoxGeometry(0.30, 0.035, 0.34).translate(0, 1.0, -0.06), ...[1, -1].flatMap((a) => [1, -1].map((b) => new THREE.CylinderGeometry(0.010, 0.014, 0.24, 8).translate(a * 0.13, 1.12, -0.06 + b * 0.15))), new THREE.BoxGeometry(0.31, 0.06, 0.012).translate(0, 1.05, 0.11), new THREE.BoxGeometry(0.012, 0.07, 0.34).translate(0.15, 1.05, -0.06), new THREE.BoxGeometry(0.012, 0.07, 0.34).translate(-0.15, 1.05, -0.06), ...[0, 1, 2, 3].map((k) => new THREE.ConeGeometry(0.26 - k * 0.055, 0.075, 4).rotateY(Math.PI / 4).translate(0, 1.26 + k * 0.055, -0.06)), new THREE.ConeGeometry(0.014, 0.12, 8).translate(0, 1.5, -0.06)])
    const cloth = new THREE.CylinderGeometry(0.262, 0.30, 0.42, 22, 4, true, -1.75, 3.5).rotateX(-Math.PI / 2).scale(1, 1, 1).translate(0, 0.74, -0.06)
    const shade = merge([1, -1].flatMap((a) => [0, 1, 2].map((k) => new THREE.ConeGeometry(0.15 - k * 0.03, 0.05, 20, 1, true).translate(a * 0.27, 1.52 + k * 0.09, -0.24)))), pole = merge([1, -1].map((a) => new THREE.CylinderGeometry(0.006, 0.006, 0.9, 6).translate(a * 0.27, 1.3, -0.24)))
    const hem = merge([new THREE.CylinderGeometry(0.266, 0.304, 0.03, 22, 1, true, -1.75, 3.5).rotateX(-Math.PI / 2).translate(0, 0.74, 0.14), new THREE.TorusGeometry(0.05, 0.008, 6, 16).translate(0, 0.86, 0.5)])
    const place = (i) => (t, o) => { o.x = ROAD[0]; o.z = ROAD[1] + 6 - i * 25 + Math.sin(t * 0.09 + i) * 3; o.r = Math.sin(t * 0.21 + i * 2) * 0.04; o.d = t * 2.1 + i * 3; o.lean = Math.sin(t * 0.75 + i) * 0.012 }
    const herd = Array.from({ length: n(4, 3) }, (_, i) => ({ kind: 0, size: i ? rand(0.9, 1) : 1.05, go: place(i) }))
    crowd([{ url: elephantUrl, beast: 1, color: light ? 0xffffff : 0xc9b8a8, carry: [[seat, gold], [cloth, silk], [shade, silk], [pole, gold], [hem, gold]] }], herd, { height: 7.6 * E1 }, I.shrine, I.battle, () => { king.ready = true })
    crowd([{ url: manUrl, arms: 0, paint: SKIN, carry: [[knot, gold]] }], herd.flatMap((_, i) => [{ kind: 0, size: 1, go: (t, o) => { place(i)(t, o); o.y = 6.9; o.z -= 0.5; o.walk = 0 } }, { kind: 0, size: 0.9, go: (t, o) => { place(i)(t, o); o.y = 5.7; o.z += 2.6; o.walk = 0 } }]), { height: 2.4 }, I.shrine, I.battle)
  }
  await breathe()
  // war canoes: long hulls with a naga at the prow, two rows of paddlers
  {
    const hull = (() => {
      const g = new THREE.PlaneGeometry(1, 1, 48, 12), p = g.attributes.position, L = 27
      for (let i = 0; i < p.count; i++) { const k = p.getX(i) * 2, q = p.getY(i) * Math.PI, w = 1.5 * (1 - Math.abs(k) ** 3.2) + 0.12, up = 3.6 * Math.abs(k) ** 5.5 + (k > 0.9 ? (k - 0.9) * 10 : 0), dp = 1.05 * (1 - Math.abs(k) ** 4 * 0.6); p.setXYZ(i, Math.sin(q) * w, up + 1.05 - Math.cos(q) * dp, k * L / 2) }
      g.computeVertexNormals(); return g
    })()
    const trim = merge([1, -1].map((a) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => { const k = i / 12 - 1; return V(a * (1.5 * (1 - Math.abs(k) ** 3.2) + 0.12), 3.6 * Math.abs(k) ** 5.5 + (k > 0.9 ? (k - 0.9) * 10 : 0) + 1.06, k * 13.5) })), 60, 0.09, 6)))
    const heads = merge([0, 1, -1, 2, -2].map((k) => new THREE.SphereGeometry(0.42, 12, 10).scale(0.7, 1.5, 0.5).rotateZ(-k * 0.32).translate(k * 0.42, 6.2 - Math.abs(k) * 0.28, 13.5)))
    const hullMat = weathered(new THREE.MeshStandardMaterial({ color: light ? 0x8a5a34 : 0x6a4226, roughness: 0.7, side: THREE.DoubleSide }), { moss: 0, scale: 1.4, key: 'hull' })
    for (let i = 0; i < n(11, 6); i++) {
      const b = new THREE.Group(), side = i % 2 ? 1 : -1
      const h = new THREE.Mesh(hull, hullMat), q = new THREE.Mesh(trim, gold), w = new THREE.Mesh(heads, gold)
      h.castShadow = true; b.add(h, q, w)
      b.position.set(LAKE[0] + side * (9 + (i % 3) * 15) + rand(-4, 4), 0, LAKE[1] + 24 - Math.floor(i / 2) * 22)
      b.rotation.y = side > 0 ? Math.PI + 0.5 + rand(-0.15, 0.15) : -0.5 + rand(-0.15, 0.15)
      b.userData = { ph: rand(0, 6), y: -0.35 }
      const f = new THREE.Sprite(flameMat); f.position.set(0, 4.6, 8.4); f.scale.setScalar(2.4); f.userData = { s: 2.4, ph: rand(0, 9) }; flames.push(f); b.add(f)
      root.add(b)
      boats.push(b)
      ctx.touch?.add(b, { radius: 9, centre: [0, 1.5, 0], react: (h) => { b.userData.lift = h * h * (3 - 2 * h) } }) // rises, and its rowers with it
    }
    const oar = merge([new THREE.CylinderGeometry(0.010, 0.010, 0.75, 6).translate(0, 0.28, 0), new THREE.SphereGeometry(0.05, 10, 8).scale(1, 2, 0.25).translate(0, -0.12, 0)]).rotateX(0.5).translate(0.20, 0.36, 0.2)
    const rowers = boats.flatMap((b, bi) => Array.from({ length: 18 }, (_, k) => { const a = k % 2 ? 1 : -1, zz = -8.2 + Math.floor(k / 2) * 1.95, lx = a * 0.72; return { kind: k % 2, size: 1, go: (t, o) => { const c = Math.cos(b.rotation.y), q = Math.sin(b.rotation.y); o.x = b.position.x + lx * c + zz * q; o.z = b.position.z - lx * q + zz * c; o.y = b.position.y - 0.55; o.r = b.rotation.y; o.lean = b.rotation.z; o.d = t * 0.9 + bi; o.walk = -1 } } }))
    const left = oar.clone().scale(-1, 1, 1)
    crowd([{ url: manUrl, arms: 1, paint: SKIN, carry: [[left, wood], [knot, hairMat]] }, { url: manUrl, arms: 1, paint: SKIN, carry: [[oar, wood], [knot, hairMat]] }], rowers, { height: 2.4 }, I.march, I.baray)
    lamp(LAKE[0], 7, LAKE[1] + 14, 520, 90); lamp(LAKE[0] + 22, 7, LAKE[1] - 30, 420, 90)
  }
  const jobs = [
    prop(nagaUrl, { height: 6.4, tint: light ? '#ffffff' : '#d8c7a6' }).then((m) => {
      const at = []
      for (const s of [1, -1]) at.push({ p: [s * 8.3, 3, 435], r: 0 }, { p: [s * 8.3, 3, 344], s: 0.8 }, { p: [GATE[0] + s * 7.2, 2.4, GATE[1] + 166], s: 1.35 })
      root.add(copies(m, at))
    }),
    prop(buddhaUrl, { height: 6.6, tint: light ? '#ffffff' : '#e8d8b8', env: 0.5 }).then((m) => { m.position.set(PROHM[0] + 47, 2.4, PROHM[1] + 7.4); m.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true }); root.add(m); ctx.touch?.add(m, { lift: 0.5, moved: () => { renderer.shadowMap.needsUpdate = true } }) }),
  ]
  Promise.allSettled(jobs).then(() => { if (loadOk()) scanCity() })

  // floating lanterns on the Baray (and a few in the sky)
  {
    const N = n(260, 100), pos = new Float32Array(N * 3), ph = new Float32Array(N)
    for (let i = 0; i < N; i++) { const up = i % 4 === 0; pos.set([BARAY[0] + rand(-190, 230), up ? rand(16, 120) : 0.8, BARAY[1] + (up ? rand(-340, 0) : 80 - Math.random() ** 0.7 * 330)], i * 3); ph[i] = up ? -rand(1, 6) : rand(1, 6) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('ph', new THREE.BufferAttribute(ph, 1))
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, px: ctx.px, map: { value: dotTexture() } }, transparent: true, depthWrite: false, blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
      vertexShader: 'attribute float ph; uniform float time, px; varying float vA; void main(){ vec3 p = position; float u = abs(ph); p.x += sin(time * .1 + u * 3.) * 3.; if (ph < 0.) p.y = 12. + mod(p.y + time * (1. + fract(u)) , 120.); else p.y += sin(time + u) * .12; vA = .75 + .25 * sin(time * 3. + u * 9.); vec4 v = modelViewMatrix * vec4(p, 1.); gl_PointSize = clamp(1000. / -v.z, 3., 26.) * px; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform sampler2D map; varying float vA; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(mix(vec3(1., .48, .14), vec3(1., .9, .62), a * a), a * vA); }',
    }))
    m.frustumCulled = false
    root.add(m)
    d.onUpdate((dt, t) => { m.material.uniforms.time.value = t; m.visible = Math.abs(track.u - I.baray) < 1.2 })
  }

  // birds over the towers, fireflies under the trees
  const birdTime = { value: 0 }
  const flock = (count, size, color, box, fn, range) => {
    const base = Float32Array.from({ length: count * 3 }, (_, i) => rand(...box[i % 3])), pos = base.slice(), g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size, color, map: dotTexture(), transparent: true, depthWrite: false, blending: light ? THREE.NormalBlending : THREE.AdditiveBlending, fog: false }))
    m.frustumCulled = false
    root.add(m)
    d.onUpdate((dt, t) => { if (!(m.visible = track.u > range[0] && track.u < range[1])) return; for (let i = 0; i < count; i++) fn(pos, base, i * 3, i, t); g.attributes.position.needsUpdate = true; m.material.opacity = 0.65 + 0.35 * Math.sin(t * 1.7) })
  }
  flock(n(150, 60), 0.55, light ? 0x8fae2a : 0xd9ff8a, [[PROHM[0] - 50, PROHM[0] + 80], [1, 22], [PROHM[1] - 20, PROHM[1] + 60]], (p, b, o, i, t) => { p[o] = b[o] + Math.sin(t * 0.4 + i) * 3; p[o + 1] = b[o + 1] + Math.sin(t * 0.7 + i * 2) * 1.6; p[o + 2] = b[o + 2] + Math.cos(t * 0.33 + i) * 3 }, [I.roots - 1, I.king - 0.3])
  flock(n(120, 50), 0.9, light ? 0xd9a441 : 0xffd78a, [[-130, 130], [2, 46], [100, 400]], (p, b, o, i, t) => { p[o] = b[o] + Math.sin(t * 0.2 + i) * 5; p[o + 1] = b[o + 1] + Math.sin(t * 0.4 + i * 2) * 2 }, [-1, I.towers + 0.4])
  {
    const wing = new THREE.BufferGeometry()
    // body, tail and two wings bent back at the wrist: x is how far along the wing a point is, and the beat follows it
    const half = [[0, 0.34], [0, -0.3], [0.62, 0.3], [0, -0.3], [0.62, -0.12], [0.62, 0.3], [0.62, 0.3], [0.62, -0.12], [1.62, -0.42]]
    const body = [[0, 0.72], [-0.09, 0.3], [0.09, 0.3], [-0.09, 0.3], [-0.07, -0.4], [0.09, 0.3], [0.09, 0.3], [-0.07, -0.4], [0.07, -0.4], [0, -0.35], [-0.18, -0.85], [0.18, -0.85]]
    wing.setAttribute('position', new THREE.Float32BufferAttribute([...half.flatMap(([x, z]) => [x, 0, z]), ...half.flatMap(([x, z]) => [-x, 0, z]), ...body.flatMap(([x, z]) => [x, -0.02, z])], 3))
    const N = n(26, 12), birds = new THREE.InstancedMesh(wing, moved(), N), o = new THREE.Object3D()
    const b = Array.from({ length: N }, (_, i) => ({ r: rand(34, 110), h: rand(84, 128), ph: rand(0, 6), s: rand(0.7, 1.3), k: i }))
    function moved() {
      const m = new THREE.MeshBasicMaterial({ color: light ? 0x4a4238 : 0x0b0d0c, side: THREE.DoubleSide })
      m.onBeforeCompile = (s) => { s.uniforms.t = birdTime; s.vertexShader = `uniform float t;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat bx = abs(position.x), bp = t * 9. + instanceMatrix[3][0] * .3; transformed.y += bx * sin(bp) * .5 + max(0., bx - .62) * sin(bp - .9) * .5; transformed.x *= 1. - .12 * abs(sin(bp));') }
      return m
    }
    birds.frustumCulled = false
    root.add(birds)
    d.onUpdate((dt, t) => {
      birdTime.value = t
      if (!(birds.visible = track.u < I.forest + 0.5)) return
      b.forEach((q, i) => { const a = t * 0.11 + q.ph; o.position.set(Math.cos(a) * q.r * 1.5, q.h + Math.sin(t * 0.5 + q.k) * 3, Math.sin(a) * q.r - 20); o.rotation.set(0, -a, 0.2); o.scale.setScalar(o.position.distanceTo(camera.position) < 45 ? 0.0001 : q.s * 1.5); o.updateMatrix(); birds.setMatrixAt(i, o.matrix) })
      birds.instanceMatrix.needsUpdate = true
    })
  }

  // light falling through the trees at Ta Prohm
  const shafts = new THREE.Group()
  for (let i = 0; i < n(9, 5); i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rand(4, 10), 74), new THREE.ShaderMaterial({
      uniforms: { k: { value: 0 }, time: { value: 0 }, ph: { value: rand(0, 9) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float k, time, ph; varying vec2 vUv; void main(){ float e = sin(vUv.x * 3.1416); gl_FragColor = vec4(.92, 1., .70, 1.) * e * e * pow(vUv.y, 1.2) * (.7 + .3 * sin(time * .4 + ph)) * k; }',
    }))
    m.position.set(PROHM[0] + rand(-44, 70), 33, PROHM[1] + rand(-12, 30))
    m.rotation.set(0, rand(-0.5, 0.5), 0.3)
    shafts.add(m)
  }
  root.add(shafts)

  // low mist
  const mist = new THREE.Group()
  const mistMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, color: { value: new THREE.Color() }, k: { value: 0.4 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float time, k; uniform vec3 color; varying vec2 vUv; varying vec3 vW; ${SIMPLE_NOISE} void main(){ float m = fb(vec3(vW.x * .014 + time * .02, vW.y * .05, vW.z * .02 + time * .01)); float e = smoothstep(0., .25, vUv.x) * smoothstep(1., .75, vUv.x) * smoothstep(1., .25, vUv.y) * smoothstep(0., .12, vUv.y); gl_FragColor = vec4(color, e * smoothstep(.34, .72, m) * k);
      #include <colorspace_fragment>
    }`,
  })
  for (const [x, y, z, w, h] of [[0, 14, 96, 620, 34], [0, 10, 150, 560, 24], [-120, 16, -330, 700, 46], [GATE[0], 10, GATE[1] + 40, 420, 26], [BAYON[0], 16, BAYON[1] + 64, 380, 38], [PROHM[0] + 10, 10, PROHM[1] + 22, 220, 24], [LAKE[0], 9, LAKE[1] - 120, 560, 26], [BARAY[0], 10, BARAY[1] - 230, 700, 30]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mistMat)
    m.position.set(x, y, z)
    mist.add(m)
  }
  root.add(mist)

  // ---------------------------------------------------------------- the last view: the city as points of laser light
  let scan = null
  async function scanCity() {
    await breathe()
    const P = [], C = []
    const a = new THREE.Color(light ? 0x9a5f12 : 0xffc864), b = new THREE.Color(light ? 0x2f6f68 : 0x4fd0b8), c = new THREE.Color(), v = V()
    const put = (x, y, z, k) => { P.push(x, y, z); c.copy(b).lerp(a, k).multiplyScalar(rand(0.7, 1.25)); C.push(c.r, c.g, c.b) }
    const wat = lidarFrom[0]
    if (wat) {
      wat.updateWorldMatrix(true, true)
      wat.traverse((o) => {
        if (!o.isMesh) return
        const s = new MeshSurfaceSampler(new THREE.Mesh(o.geometry.index ? o.geometry : o.geometry, o.material)).build()
        for (let i = 0; i < n(60000, 18000); i++) { s.sample(v); v.applyMatrix4(o.matrixWorld); put(v.x, v.y, v.z, smooth(0, 60, v.y)) }
      })
    }
    await breathe()
    if (!loadOk()) return
    // the moat, streets, canals and house mounds of the grid that lidar found
    const N = n(120000, 34000)
    for (let i = 0; i < N; i++) {
      const x = rand(-620, 620), z = rand(-560, 520), r = Math.random()
      const ax = Math.abs(x), az = Math.abs(z - 30)
      const moat = Math.max(ax / 1.1, az) // the great rectangle
      if (moat < 150 && az > 10 && ax < 125 && r < 0.85) continue
      if (moat > 205 && moat < 250) { if (r < 0.12) put(x, -3, z, 0.02); continue }
      const road = Math.min(Math.abs(((x + 1000) % 78) - 39), Math.abs(((z + 1000) % 78) - 39))
      const way = ax < 9 && z > 60
      const mound = H(Math.round(x / 13), Math.round(z / 13)) > 0.62 && road > 9
      if (way) put(x, 3, z, 0.9)
      else if (road < 4.2) put(x, 0.4, z, 0.75)
      else if (mound && r < 0.7) put(x, 2.4 + r, z, 0.35)
      else if (r < 0.14) put(x, rand(0, 1), z, 0.05)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3))
    scan = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { k: { value: 0 }, sweep: { value: 0 }, px: ctx.px, light: { value: light ? 1 : 0 } }, transparent: true, depthWrite: false, blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
      vertexShader: 'attribute vec3 color; uniform float px, sweep; varying vec3 vC; varying float vA; void main(){ vC = color; vec4 v = modelViewMatrix * vec4(position, 1.); float s = exp(-abs(position.x - sweep) * .05); vC += vec3(.5, .45, .3) * s; vA = .95 + s * .5; gl_PointSize = clamp(1750. / -v.z, 1.5, 4.6) * px * (1. + s * .6); gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform float k, light; varying vec3 vC; varying float vA; void main(){ float a = smoothstep(.5, .1, length(gl_PointCoord - .5)) * vA * k; gl_FragColor = vec4(vC * mix(1., .8, light), a); }',
    }))
    scan.frustumCulled = false
    scan.renderOrder = 5
    root.add(scan)
  }
  // a dark sheet under the points, fading the living city away
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: light ? 0xf3ead8 : 0x0a1110, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }))
  veil.position.y = 1
  veil.renderOrder = 4
  root.add(veil)

  // ---------------------------------------------------------------- labels
  const board = labelBoard({ parent, track, camera, reach: 2.2 })
  d.onDispose(board.dispose)
  const at = (x, y, z) => (o) => o.set(x, y, z)
  board.add(FACTS.equinox, ['pond'], at(142, 62, 10)) // beside the name, not behind it
  board.add(FACTS.wat, ['causeway'], at(90, 72, 10))
  board.add(FACTS.tower, ['towers'], at(0, 103, -39))
  board.add(FACTS.gate, ['gate'], at(GATE[0] + 12, 27, GATE[1]))
  board.add(FACTS.deva, ['devas'], at(GATE[0] - 8.6, 9, GATE[1] + 42))
  board.add(FACTS.bayon, ['faces', 'smile'], at(BAYON[0] + 8, 39, BAYON[1] + 28))
  board.add(FACTS.taprohm, ['roots'], at(PROHM[0] + 12, 26, PROHM[1] - 10))
  board.add(FACTS.buddha, ['shrine'], at(PROHM[0] + 49, 8.6, PROHM[1] + 8))
  board.add(FACTS.king, ['king', 'march'], (o) => (king.ready ? o.set(ROAD[0] + 2.4, 11.6, ROAD[1] + 5) : null))
  board.add(FACTS.battle, ['battle'], (o) => (boats[0] ? o.copy(boats[0].position).add(V(0, 5, 0)) : null))
  board.add(FACTS.baray, ['baray'], at(BARAY[0] + 25, 31, BARAY[1] - 110))
  board.add(FACTS.lidar, ['lidar'], at(-190, 2, 120))
  if (!loadOk()) return d.api
  window.__scene = { track }
  d.onDispose(() => { delete window.__scene })

  // ---------------------------------------------------------------- every frame
  const look = V(), ahead = V(), centre = V(), lit = V(1e6, 0, 0), q = new THREE.Quaternion(), e = new THREE.Euler()
  let frame = 0
  d.onUpdate((dt, t) => {
    const u = track.update(dt), marching = u > I.shrine && u < I.battle
    fly(u, camera, look)
    camera.position.y = Math.max(1.6, camera.position.y + Math.sin(t * 0.5) * 0.12)
    camera.lookAt(look)
    pan(camera)
    camera.quaternion.multiply(q.setFromEuler(e.set(Math.sin(t * 0.23) * 0.004, Math.sin(t * 0.17) * 0.007, 0)))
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
    // low suns light the scene a little from the side, or everything would be a silhouette
    hemi.color.copy(k.top).lerp(k.low, 0.5).multiplyScalar(1.6)
    hemi.groundColor.copy(k.ground)
    hemi.intensity = k.hemi * 2.2
    mistMat.uniforms.color.value.copy(k.fog).lerp(k.glow, 0.28)
    mistMat.uniforms.time.value = t
    mistMat.uniforms.k.value = (light ? 0.5 : 0.42) * (1 - smooth(I.baray + 0.2, I.home, u))

    const near = (m, r) => m.position.distanceTo(camera.position) < r
    pond.visible = u < I.towers + 0.2
    moatN.visible = near(moatN, 330) && u > I.forest
    lake.visible = u > I.march + 0.2 && u < I.baray - 0.3
    baray.visible = u > I.battle + 0.4 && u < I.home
    waters.forEach((m) => { if (m.visible) m.userData.tick(t, fog) })
    plantTime.value = t

    // the shadow box travels with the view; it is redrawn when it has moved, or when somebody walks in it
    const R = reachAt(u), cam = key.shadow.camera
    ahead.subVectors(look, camera.position); ahead.y = 0
    centre.copy(camera.position).addScaledVector(ahead.normalize(), R * 0.82); centre.y = 0
    key.target.position.copy(centre)
    key.position.copy(k.sun).normalize().multiplyScalar(300).add(V(60, 90, 120)).normalize().multiplyScalar(460).add(centre)
    if (centre.distanceTo(lit) > R * 0.02 || Math.abs(R - cam.right) > R * 0.02 || (++frame % 2 === 0 && (marching || (u > I.march && u < I.baray)))) {
      lit.copy(centre)
      if (Math.abs(R - cam.right) > 0.5) { cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 20; cam.far = 1000; cam.updateProjectionMatrix(); key.shadow.normalBias = R / 260 }
      renderer.shadowMap.needsUpdate = true
    }

    flames.forEach((f) => { const w = 0.82 + 0.12 * Math.sin(t * 9 + f.userData.ph) + 0.08 * Math.sin(t * 23 + f.userData.ph * 3); if (f.isLight) f.intensity = f.userData.power * w; else f.scale.setScalar(f.userData.s * w) })
    crowds.forEach(({ c, from, to }) => { if ((c.group.visible = u > from && u < to)) c.update(t) })
    torches.forEach((f) => { f.visible = marching })
    boats.forEach((b) => { const up = b.userData.lift || 0; b.position.y = b.userData.y + Math.sin(t * 0.9 + b.userData.ph) * 0.22 + up * 0.9; b.rotation.z = Math.sin(t * 0.8 + b.userData.ph) * (0.045 + up * 0.04); b.rotation.x = Math.sin(t * 1.3 + b.userData.ph) * up * 0.03 })
    const beams = smooth(I.smile + 0.4, I.roots, u) * (1 - smooth(I.shrine + 0.3, I.king, u))
    shafts.visible = beams > 0.01
    shafts.children.forEach((m) => { m.material.uniforms.k.value = beams * (light ? 0.3 : 0.16); m.material.uniforms.time.value = t })

    // from stone to light
    const s = smooth(I.home - 0.25, I.lidar - 0.35, u)
    veil.visible = s > 0.01
    forest.visible = s < 0.97 // nothing of it shows under the points
    veil.material.opacity = s * 0.96
    if (scan) { scan.visible = s > 0.01; scan.material.uniforms.k.value = s; scan.material.uniforms.sweep.value = ((t * 120) % 1700) - 850 }
    board.update(dt)
  })
  d.onDispose(() => { if (scene.fog === fog) scene.fog = new THREE.Fog(fog.color.clone(), 100, 300) })
  return d.api
}
