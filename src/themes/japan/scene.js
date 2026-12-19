// Japan: one journey through the country, driven by scrolling. Dawn over Lake Kawaguchi with Fuji in the water, up to
// the Chureito Pagoda in the cherry blossom, through the torii of Fushimi Inari, to Himeji Castle, the Golden Pavilion
// and a Zen garden in autumn red, along Gion's lantern-lit street at dusk, beside the bullet train at sunset, into
// Shibuya's neon at night, up Tokyo Tower, and last the summer fireworks over the bay.
// Labels: history.js. Built in code: build.js. Shared parts: shared/scene/journey.js and stage.js.
import * as THREE from 'three'
import { makeDecor, useEnvironment, dotTexture, rand } from '../shared/scene/kit.js'
import { pan } from '../../core/tour.js'
import { pageTrack, cameraPath, labelBoard, smooth } from '../shared/scene/journey.js'
import { timeline, makeSky, makeWater, SIMPLE_NOISE } from '../shared/scene/stage.js'
import { makeCrowd } from '../shared/scene/crowd.js'
import { scatter } from '../angkor/plants.js'
import { Kit, roof, pagoda, torii, castle, machiya, pavilion, bridge, stoneLantern, boat, fuji, tree, treeMaterial, towerMaterial, tokyoTower, shinkansen, fireworks, neonSheet, seeded } from './build.js'
import { FACTS } from './history.js'
import manUrl from '../angkor/models/man.glb?url'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const H = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const hill = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b }

// where everything is (1 unit ~ 1 m); Fuji stands far to the north (-z), seen from nearly everywhere
const FUJI = [700, -4200], PAGODA = [-118, -700], INARI = [300, -500], CASTLE = [700, -660], KINKAKU = [1100, -650], ZEN = [1250, -525], GION = [1500, -420], RAIL_Z = -150, SHIBUYA = [2600, -350], TOWER = [2900, -820], BAY = [2700, -1300]

export default async function japan(ctx) {
  const d = makeDecor(ctx)
  const { camera, scene, renderer, mobile } = ctx
  const light = !ctx.isDark
  const n = (desk, mob) => (mobile ? mob : desk)
  const root = d.group
  const parent = renderer.domElement.parentElement
  const loadOk = () => !ctx.cancelled()
  const breathe = () => new Promise((ok) => setTimeout(ok, 0))
  ctx.touch?.light({ color: light ? '#ffd6c2' : '#ffb07a', power: 1 }) // a paper lantern held up

  const saved = { fov: camera.fov, near: camera.near, far: camera.far }
  Object.assign(camera, { fov: 50, near: 0.5, far: 9000 })
  camera.updateProjectionMatrix()
  d.onDispose(() => { Object.assign(camera, saved); camera.rotation.set(0, 0, 0); camera.updateProjectionMatrix() })
  d.onDispose(useEnvironment(ctx))
  const envWas = scene.environmentIntensity
  scene.environmentIntensity = light ? 0.5 : 0.25
  d.onDispose(() => { scene.environmentIntensity = envWas })

  // ---------------------------------------------------------------- the journey
  const STOPS = [
    { id: 'lake', at: ['.welcome', 0], p: [60, 2.6, 60], look: [160, 120, -900], mp: [60, 3, 70], mlook: [160, 170, -900] },
    { id: 'pagoda', at: ['.hero', 0.5], p: [-150, 70, -556], look: [-112, 84, -716], mp: [-158, 74, -520] },
    { id: 'inari', at: ['.about-section', 0.5], p: [INARI[0], 2.2, INARI[1] - 8], look: [INARI[0], 3.6, INARI[1] - 90], via: [{ p: [60, 70, -470], look: [INARI[0], 10, INARI[1] - 40] }, { p: [INARI[0], 12, INARI[1] + 40], look: [INARI[0], 4, INARI[1] - 60] }] },
    { id: 'castle', at: ['.skills', 0.25], p: [CASTLE[0] - 42, 7, CASTLE[1] + 104], look: [CASTLE[0], 32, CASTLE[1]], mp: [CASTLE[0] - 70, 24, CASTLE[1] + 190], via: [{ p: [INARI[0], 10, INARI[1] - 150], look: [INARI[0] + 40, 20, INARI[1] - 240] }, { p: [470, 60, -460], look: [CASTLE[0], 30, CASTLE[1]] }] },
    { id: 'kinkaku', at: ['.skills', 0.75], p: [KINKAKU[0] - 10, 2.6, KINKAKU[1] + 58], look: [KINKAKU[0], 10, KINKAKU[1]], via: [{ p: [880, 50, -460], look: [KINKAKU[0], 10, KINKAKU[1]] }] },
    { id: 'zen', at: ['.projects', 0.12], p: [ZEN[0] - 4, 3.4, ZEN[1] + 13.5], look: [ZEN[0] + 2, -0.5, ZEN[1] - 6] }, // sitting on the veranda
    { id: 'gion', at: ['.projects', 0.42], p: [GION[0], 2.2, GION[1] - 12], look: [GION[0], 12, GION[1] - 340], via: [{ p: [1390, 30, -410], look: [GION[0], 10, GION[1] - 100] }, { p: [GION[0], 14, GION[1] + 40], look: [GION[0], 6, GION[1] - 200] }] },
    { id: 'train', at: ['.projects', 0.8], p: [1950, 3.2, RAIL_Z + 64], look: [1800, 40, -700], via: [{ p: [GION[0], 40, GION[1] + 60], look: [1700, 20, -100] }, { p: [1760, 34, -40], look: [1900, 10, RAIL_Z] }] },
    { id: 'shibuya', at: ['.experience', 0.22], p: [SHIBUYA[0] - 6, 26, SHIBUYA[1] + 72], look: [SHIBUYA[0], 0, SHIBUYA[1]], via: [{ p: [2240, 60, -120], look: [SHIBUYA[0], 20, SHIBUYA[1]] }, { p: [SHIBUYA[0] - 6, 60, SHIBUYA[1] + 200], look: [SHIBUYA[0], 10, SHIBUYA[1]] }] },
    { id: 'tower', at: ['.experience', 0.85], p: [TOWER[0] - 130, 130, TOWER[1] + 250], look: [TOWER[0], 175, TOWER[1]], mp: [TOWER[0] - 160, 140, TOWER[1] + 330] },
    { id: 'hanabi', at: ['.contact', 0.6], p: [BAY[0] - 40, 160, -420], look: [BAY[0], 250, BAY[1]], mp: [BAY[0] - 60, 170, -200] },
  ]
  const track = pageTrack(STOPS)
  const I = track.index
  const fly = cameraPath(STOPS)

  // light of the day along the way (dark mode stays dim on purpose: light text sits on top)
  const K = light
    ? [
        [0, { top: '#9fb8dc', low: '#ffd9dc', glow: '#ffcfb0', fog: '#efdade', sun: [0.55, 0.09, -1], size: 0.05, stars: 0, near: 200, far: 2400, key: '#ffd2b8', keyI: 1.7, hemi: 1.1, ground: '#93a07a', night: 0 }],
        [I.inari, { top: '#8fc0e6', low: '#e9f1ea', glow: '#fff3d6', fog: '#dbe7dc', sun: [0.4, 0.75, 0.3], size: 0.03, stars: 0, near: 60, far: 1400, key: '#fff4dc', keyI: 2.1, hemi: 1.2, ground: '#8f9e70', night: 0 }],
        [I.castle, { top: '#78b2e8', low: '#e6eef6', glow: '#fff6dc', fog: '#d9e4ee', sun: [-0.3, 0.7, 0.4], size: 0.03, stars: 0, near: 200, far: 2600, key: '#fff6e2', keyI: 2.2, hemi: 1.2, ground: '#98a37a', night: 0 }],
        [I.zen, { top: '#a9b9d8', low: '#ffe2c4', glow: '#ffc98a', fog: '#f1e0cc', sun: [-0.8, 0.22, -0.6], size: 0.045, stars: 0, near: 120, far: 2000, key: '#ffd8a8', keyI: 1.9, hemi: 1.1, ground: '#a39a74', night: 0 }],
        [I.gion, { top: '#8c93c8', low: '#ffc6b4', glow: '#ff9c7a', fog: '#dcc6d0', sun: [0.2, 0.06, -1], size: 0.05, stars: 0, near: 80, far: 1600, key: '#ffb894', keyI: 1.4, hemi: 1.0, ground: '#8f8a78', night: 0.35 }],
        [I.train, { top: '#7f86c0', low: '#ffb48c', glow: '#ff8a52', fog: '#e0bcb0', sun: [-0.55, 0.05, -1], size: 0.06, stars: 0, near: 200, far: 2600, key: '#ffa878', keyI: 1.4, hemi: 0.95, ground: '#8a8270', night: 0.45 }],
        [I.shibuya, { top: '#4a5590', low: '#b6a6d6', glow: '#d98ab8', fog: '#9e96c0', sun: [0.3, -0.2, -1], size: 0.02, stars: 0.1, near: 120, far: 1800, key: '#c6c8f0', keyI: 0.9, hemi: 0.9, ground: '#6d6a86', night: 0.8 }],
        [I.hanabi, { top: '#3a4580', low: '#8e88c0', glow: '#b07ab0', fog: '#7e78aa', sun: [0.3, -0.2, -1], size: 0.02, stars: 0.3, near: 200, far: 3200, key: '#b0b8e8', keyI: 0.8, hemi: 0.8, ground: '#5d5a76', night: 0.9 }],
      ]
    : [
        [0, { top: '#141a33', low: '#8a4a58', glow: '#ff9a80', fog: '#3a2836', sun: [0.55, 0.08, -1], size: 0.05, stars: 0.4, near: 240, far: 2600, key: '#ff9e86', keyI: 1.1, hemi: 0.3, ground: '#14140f', night: 0.15 }],
        [I.pagoda, { top: '#1e2f4c', low: '#7a5a64', glow: '#ffc39a', fog: '#3a3440', sun: [0.4, 0.25, -1], size: 0.045, stars: 0, near: 200, far: 2400, key: '#ffc8a2', keyI: 1.5, hemi: 0.4, ground: '#16180f', night: 0.05 }],
        [I.inari, { top: '#1a2c2a', low: '#36483c', glow: '#d9e0a0', fog: '#1c2822', sun: [0.4, 0.8, 0.3], size: 0.02, stars: 0, near: 40, far: 900, key: '#e6e8c0', keyI: 1.6, hemi: 0.45, ground: '#10150d', night: 0 }],
        [I.castle, { top: '#1d3550', low: '#4a5a6a', glow: '#ffe2b0', fog: '#2a3440', sun: [-0.3, 0.7, 0.4], size: 0.03, stars: 0, near: 200, far: 2600, key: '#ffeacc', keyI: 1.9, hemi: 0.45, ground: '#151a10', night: 0 }],
        [I.zen, { top: '#26283e', low: '#7a4a32', glow: '#ff9a4a', fog: '#3a2a24', sun: [-0.8, 0.18, -0.6], size: 0.045, stars: 0, near: 120, far: 1900, key: '#ffb070', keyI: 1.7, hemi: 0.4, ground: '#17130c', night: 0.1 }],
        [I.gion, { top: '#151634', low: '#5a2c48', glow: '#e06a6a', fog: '#24182c', sun: [0.2, 0.03, -1], size: 0.05, stars: 0.3, near: 60, far: 1300, key: '#e8907a', keyI: 0.9, hemi: 0.32, ground: '#100c10', night: 0.75 }],
        [I.train, { top: '#1a1636', low: '#7a3426', glow: '#ff7a3a', fog: '#2e1c22', sun: [-0.55, 0.04, -1], size: 0.06, stars: 0.2, near: 200, far: 2600, key: '#ff8a52', keyI: 1.1, hemi: 0.32, ground: '#120d0c', night: 0.7 }],
        [I.shibuya, { top: '#05060f', low: '#1a1430', glow: '#6a3a8a', fog: '#120e22', sun: [0.3, -0.3, -1], size: 0.02, stars: 0.5, near: 140, far: 1800, key: '#6a70b0', keyI: 0.5, hemi: 0.3, ground: '#08070c', night: 1 }],
        [I.hanabi, { top: '#04050c', low: '#120e22', glow: '#3a2a5a', fog: '#0c0a18', sun: [0.3, -0.3, -1], size: 0.02, stars: 1, near: 300, far: 3200, key: '#5a6090', keyI: 0.45, hemi: 0.28, ground: '#060508', night: 1 }],
      ]
  const day = timeline(K)
  const sky = makeSky({ clouds: 0.8 })
  root.add(sky)
  const fog = new THREE.Fog(0x000000, 100, 900)
  const key = new THREE.DirectionalLight(0xffffff, 2)
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.5)
  root.add(key, key.target, hemi)
  const shadowWas = [renderer.shadowMap.enabled, renderer.shadowMap.autoUpdate, renderer.shadowMap.type]
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  key.castShadow = true
  key.shadow.mapSize.setScalar(n(2048, 1024))
  key.shadow.bias = -0.0006
  key.shadow.intensity = light ? 0.75 : 0.9
  d.onDispose(() => { [renderer.shadowMap.enabled, renderer.shadowMap.autoUpdate, renderer.shadowMap.type] = shadowWas; key.shadow.map?.dispose() })
  const reach = [[0, 200], [I.pagoda, 90], [I.inari, 50], [I.castle, 120], [I.kinkaku, 90], [I.zen, 50], [I.gion, 70], [I.train, 140], [I.shibuya, 140], [I.tower, 260], [I.hanabi, 300]]
  const reachAt = (u) => { let i = 0; while (i < reach.length - 2 && u > reach[i + 1][0]) i++; const [a, b] = [reach[i], reach[i + 1]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0]))) }

  // materials
  const time = { value: 0 }, night = { value: 0 }
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.6 })
  const gold = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 1, envMapIntensity: light ? 1.4 : 1.1 })
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.2 })
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const mats = { solid, gold, glass, glow }
  const leaves = treeMaterial(time)
  // the tower glows in its own colours at night
  const lit = solid.clone()
  lit.onBeforeCompile = (s) => { s.uniforms.night = night; s.fragmentShader = `uniform float night;\n${s.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor * night * .75;') }
  lit.customProgramCacheKey = () => 'jp-lit'
  const place = (kit, x, y, z, ry = 0, m = mats) => { const g = kit.build(m); g.position.set(x, y, z); g.rotation.y = ry; root.add(g); return g }

  // ---------------------------------------------------------------- the land
  const hills = [[PAGODA[0], PAGODA[1] - 20, 150, 64], [-520, -900, 420, 220], [-380, -1400, 420, 200], [-700, -200, 360, 120], [900, -1100, 520, 260], [1800, -900, 500, 140], [INARI[0] + 30, INARI[1] - 240, 160, 46]]
  const heightAt = (x, z) => {
    let h = 0
    for (const [cx, cz, r, top] of hills) { const q = Math.hypot(x - cx, z - cz) / r; if (q < 1) h = Math.max(h, top * (1 - q * q) ** 1.6) }
    const far = smooth(2600, 4200, Math.hypot(x - 1300, z + 600))
    return h + far * (80 + 300 * hill(x / 600, z / 600)) - 1.2 * hill(x / 30, z / 30) // the little bumps only go down: water and paving lie at 0
  }
  {
    const g = new THREE.PlaneGeometry(10000, 8000, 200, 160).rotateX(-Math.PI / 2).translate(1300, 0, -1200)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)) - 0.4)
    g.computeVertexNormals()
    const m = new THREE.MeshLambertMaterial({ color: light ? 0xd9dcc6 : 0xb4b09a })
    m.onBeforeCompile = (q) => {
      q.vertexShader = `varying vec3 vWp;\n${q.vertexShader}`.replace('#include <fog_vertex>', '#include <fog_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;')
      q.fragmentShader = `varying vec3 vWp; ${SIMPLE_NOISE}\n${q.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 g = vWp.xz; float a = fb(vec3(g * .018, 1.)), b = fb(vec3(g * .2, 4.)), up = smoothstep(30., 140., vWp.y);
          vec3 grass = mix(vec3(.36, .45, .22), vec3(.48, .52, .28), a), moss = mix(vec3(.22, .32, .18), vec3(.30, .38, .2), b), rock = vec3(.42, .4, .36);
          vec3 c = mix(grass, moss, smoothstep(.45, .7, b)); c = mix(c, mix(moss, rock, .4), up); c *= .8 + .4 * b; diffuseColor.rgb *= c * 1.6; }`)
    }
    m.customProgramCacheKey = () => 'jp-ground'
    const floor = new THREE.Mesh(g, m)
    floor.receiveShadow = true
    root.add(floor)
  }
  // Fuji: no fog, tinted by the sky instead (it is 25 km away)
  const fujiG = fuji(1150, 3100)
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x5a5560, fog: false }), snowMat = new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false })
  const fujiM = new THREE.Group()
  fujiM.add(new THREE.Mesh(fujiG.rock, rockMat), new THREE.Mesh(fujiG.snow, snowMat))
  fujiM.position.set(FUJI[0], -20, FUJI[1])
  root.add(fujiM)

  // water: the lake, the castle moat, the pond of the pavilion
  const waters = []
  const water = (x, z, w, h, o) => { const m = makeWater(new THREE.PlaneGeometry(w, h), { size: n(820, 420), ...o }); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, z); root.add(m); waters.push(m); return m }
  const still = { ripple: 0.012, strength: 0.9, scale: 0.08, speed: 0.25 }
  const lake = water(60, -330, 320, 800, { ...still, color: light ? 0x9fb4c2 : 0x0a1220, dim: light ? 0.9 : 0.75 })
  const moat = water(CASTLE[0], CASTLE[1], 190, 160, { ...still, color: light ? 0x8aa098 : 0x0b1410 })
  const pond = water(KINKAKU[0] + 20, KINKAKU[1] + 70, 230, 150, { ...still, color: light ? 0x8ca39a : 0x08120e, ripple: 0.008 })
  await breathe()

  // ---------------------------------------------------------------- trees
  const trees = (kind, spots, seeds = [1, 2, 3]) => seeds.forEach((s, i) => root.add(scatter(tree(kind, s), leaves, spots.filter((_, k) => k % seeds.length === i), { cell: 300, shadow: true })))
  const tint = { sakura: light ? ['#fff', '#ffe8f0', '#ffd6e4'] : ['#ffd0dc', '#f6b6c8', '#ffe2ea'], maple: light ? ['#fff', '#ffd0b0', '#ffe0c0'] : ['#e8a090', '#ffb090', '#d88070'], pine: ['#fff', '#d8e8d0', '#c8d8b8'] }
  const spot = (kind, x, z, s) => ({ x, y: heightAt(x, z) - 0.3, z, s, r: rand(0, 6), c: tint[kind][Math.floor(rand(0, 3))] })
  {
    const sak = [], map = [], pin = []
    // the lake shore in bloom, near and far
    for (let i = 0; i < n(90, 36); i++) { const left = i % 2, z = rand(-640, 20); sak.push(spot('sakura', left ? -110 - rand(0, 26) - Math.random() ** 2 * 90 : 230 + rand(0, 26) + Math.random() ** 2 * 90, z, rand(9, 15))) } // both shores in bloom, framing Fuji
    // the pagoda's hill
    for (let i = 0; i < n(70, 30); i++) { const a = rand(0, Math.PI * 2), r = rand(18, 130); sak.push(spot('sakura', PAGODA[0] + Math.cos(a) * r, PAGODA[1] - 20 + Math.sin(a) * r, rand(9, 14))) }
    // around Inari: forest
    for (let i = 0; i < n(140, 60); i++) { const x = INARI[0] + rand(-120, 120), z = INARI[1] + rand(-320, 60); if (Math.abs(x - INARI[0]) > 9) (i % 4 ? map : pin).push(spot(i % 4 ? 'maple' : 'pine', x, z, rand(12, 20))) }
    // castle grounds: pines and blossom
    for (let i = 0; i < n(50, 20); i++) { const a = rand(0, Math.PI * 2), r = rand(110, 190); (i % 2 ? pin : sak).push(spot(i % 2 ? 'pine' : 'sakura', CASTLE[0] + Math.cos(a) * r, CASTLE[1] + Math.sin(a) * r * 0.8, rand(10, 16))) }
    // the pavilion's pond and the garden: pines, maples in red
    for (let i = 0; i < n(70, 30); i++) { const a = rand(0, Math.PI * 2), r = rand(95, 170); (i % 3 ? map : pin).push(spot(i % 3 ? 'maple' : 'pine', KINKAKU[0] + 20 + Math.cos(a) * r, KINKAKU[1] + 40 + Math.sin(a) * r * 0.7, rand(8, 14))) }
    for (const [x, z] of [[ZEN[0] - 32, ZEN[1] - 22], [ZEN[0] + 34, ZEN[1] - 24], [ZEN[0] - 36, ZEN[1] + 8]]) map.push(spot('maple', x, z, 9))
    // along the railway and the hills
    for (let i = 0; i < n(80, 30); i++) pin.push(spot('pine', rand(-600, 2200), rand(-1100, -820), rand(14, 22)))
    trees('sakura', sak); trees('maple', map); trees('pine', pin, [4, 5])
  }
  await breathe()

  // ---------------------------------------------------------------- Lake Kawaguchi and the pagoda
  const touchable = []
  {
    for (let i = 0; i < 3; i++) {
      const b = place(boat(), 40 + i * 70, 0.1, -40 - i * 60, rand(0, 6))
      b.userData = { y: 0.1, ph: rand(0, 6) }
      touchable.push(b)
      ctx.touch?.add(b, { lift: 0.7 })
    }
    place(pagoda(), PAGODA[0], heightAt(...PAGODA) - 0.6, PAGODA[1], 0.3)
    // stone steps up the hill, and lanterns along them
    const k = new Kit()
    for (let i = 0; i < 40; i++) { const z = PAGODA[1] + 30 + i * 3, x = PAGODA[0] + 6 + i * 0.8; k.box(6, 0.4, 3, 0x8a8478, x, heightAt(x, z) - 0.2, z) }
    for (let i = 0; i < 6; i++) { const z = PAGODA[1] + 36 + i * 18, x = PAGODA[0] + 11 + i * 3.6; stoneLantern(k, x, heightAt(x, z) - 0.2, z, 1, light) }
    place(k, 0, 0, 0)
  }
  await breathe()

  // ---------------------------------------------------------------- Fushimi Inari: a tunnel of torii up the hill
  {
    const gate = torii(4.6).geometries()
    const along = []
    for (let i = 0; i < n(110, 60); i++) { const z = INARI[1] + 10 - i * 2.1, x = INARI[0]; along.push([x, heightAt(x, z) - 0.1, z, 0]) }
    const o = new THREE.Object3D()
    for (const [k, geo] of Object.entries(gate)) {
      const im = new THREE.InstancedMesh(geo, mats[k] ?? solid, along.length)
      along.forEach(([x, y, z, r], i) => { o.position.set(x, y, z); o.rotation.set(0, r, 0); o.scale.setScalar(1 + (i % 7 === 0 ? 0.08 : 0)); o.updateMatrix(); im.setMatrixAt(i, o.matrix) })
      im.castShadow = im.receiveShadow = true
      im.computeBoundingSphere()
      root.add(im)
    }
    // the big gate at the foot, and fox guardians
    place(torii(11), INARI[0], heightAt(INARI[0], INARI[1] + 30), INARI[1] + 30)
    const k = new Kit()
    for (const s of [-1, 1]) k.at(INARI[0] + s * 7, heightAt(INARI[0], INARI[1] + 22), INARI[1] + 22, 0, () => { k.box(1.6, 1.4, 1.6, 0x8a8478); k.add(new THREE.SphereGeometry(0.5, 10, 8).scale(0.7, 1.2, 0.9), 0xe8e2d4, 0, 2.1, 0); k.add(new THREE.ConeGeometry(0.15, 0.4, 6), 0xe8e2d4, -0.18, 2.85, 0.1); k.add(new THREE.ConeGeometry(0.15, 0.4, 6), 0xe8e2d4, 0.18, 2.85, 0.1); k.add(new THREE.BoxGeometry(0.6, 0.3, 0.1), 0xc8321e, 0, 1.75, 0.38) })
    place(k, 0, 0, 0)
  }
  await breathe()

  // ---------------------------------------------------------------- Himeji Castle on its moat
  {
    place(castle(), CASTLE[0], 0, CASTLE[1], 0)
    const k = new Kit()
    k.box(70, 3, 64, 0x8a8478, CASTLE[0], -1, CASTLE[1]) // the island
    k.box(10, 1.2, 70, 0x8a8478, CASTLE[0], 0, CASTLE[1] + 66) // the way in
    place(k, 0, 0, 0)
  }
  await breathe()

  // ---------------------------------------------------------------- the Golden Pavilion and the Zen garden
  {
    place(pavilion(), KINKAKU[0], 0.4, KINKAKU[1], 0)
    place(bridge(22, 3.4, 3), KINKAKU[0] + 96, 0, KINKAKU[1] + 70, Math.PI / 2)
    const k = new Kit()
    // rocks in the pond
    for (let i = 0; i < 14; i++) k.add(new THREE.DodecahedronGeometry(rand(1.2, 3.2), 0).scale(1, 0.55, 1), 0x6e6a62, KINKAKU[0] + rand(-90, 120), 0, KINKAKU[1] + rand(30, 130))
    // the garden: raked gravel, stones in moss, a wooden veranda (Ryoan-ji)
    const gw = 46, gd = 22
    k.box(gw, 0.3, gd, 0xd8d2c4, ZEN[0], -0.2, ZEN[1])
    for (let i = 0; i < 40; i++) k.box(gw - 1, 0.05, 0.08, 0xbdb6a6, ZEN[0], 0.1, ZEN[1] - gd / 2 + 0.4 + i * 0.54) // the raked lines
    for (const [x, z, s] of [[-14, -4, 2.2], [-12, -2, 1.2], [-4, 3, 2.6], [-2, 5, 1], [6, -5, 1.8], [8, -3, 1.1], [15, 2, 2.4], [17, 4, 1.3], [-17, 6, 1.4]]) {
      k.add(new THREE.CylinderGeometry(s * 1.9, s * 2.1, 0.25, 14), 0x4a5a32, ZEN[0] + x, 0.05, ZEN[1] + z) // moss
      k.add(new THREE.DodecahedronGeometry(s, 0).scale(1.2, 0.8, 1), 0x6a665e, ZEN[0] + x, s * 0.4, ZEN[1] + z)
    }
    k.box(gw + 6, 0.9, 5, 0x5a3c26, ZEN[0], 0, ZEN[1] + gd / 2 + 2.6) // veranda
    k.box(gw + 6, 4, 0.4, 0xcdbfa4, ZEN[0], 0, ZEN[1] - gd / 2 - 0.4) // the earthen wall
    k.add(new THREE.BoxGeometry(gw + 7, 0.5, 1.4), 0x3a3d42, ZEN[0], 4.1, ZEN[1] - gd / 2 - 0.4)
    k.box(gw + 4, 4.6, 14, 0x3e2a1c, ZEN[0], 0.9, ZEN[1] + gd / 2 + 13) // the hall behind the veranda
    k.add(roof(gw / 2 + 5, 10, 6, { lift: 1.4 }), 0x34373d, ZEN[0], 5.5, ZEN[1] + gd / 2 + 13)
    place(k, 0, 0, 0)
    // stone lanterns you can touch
    for (const [x, z] of [[KINKAKU[0] - 40, KINKAKU[1] + 140], [KINKAKU[0] + 50, KINKAKU[1] + 142], [ZEN[0] - 26, ZEN[1] + 16], [ZEN[0] + 26, ZEN[1] + 16]]) {
      const lk = new Kit()
      stoneLantern(lk, 0, 0, 0, 1.2, light)
      const g = place(lk, x, heightAt(x, z) - 0.2, z)
      ctx.touch?.add(g, { lift: 0.5 })
    }
  }
  const lamps = []
  const lamp = (x, y, z, power, dist) => { const l = new THREE.PointLight(light ? 0xffd8b0 : 0xffa860, 0, dist, 1.6); l.position.set(x, y, z); l.userData.power = power; root.add(l); lamps.push(l); return l }
  lamp(ZEN[0], 3, ZEN[1] + 16, 60, 40)
  await breathe()

  // ---------------------------------------------------------------- Gion: townhouses, lanterns, the Yasaka pagoda at the end
  const lanterns = []
  {
    const k = new Kit(), R = seeded(4)
    for (const s of [-1, 1]) {
      let z = GION[1] + 6
      while (z > GION[1] - 300) { const w = 6 + R() * 3; machiya(k, GION[0] + s * 12.5, z - w / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2, w, R, light); z -= w + 0.2 }
    }
    k.box(14, 0.12, 320, 0x7a756c, GION[0], 0, GION[1] - 150) // the stone-paved lane
    place(k, 0, 0, 0)
    place(pagoda(), GION[0], 0, GION[1] - 330, 0.6)
    // red paper lanterns on both sides, swaying
    for (let i = 0; i < n(18, 8); i++) {
      const lk = new Kit(), s = i % 2 ? 1 : -1, z = GION[1] - 14 - Math.floor(i / 2) * 30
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

  // ---------------------------------------------------------------- the railway, rice fields and the bullet train
  let train = null
  {
    const k = new Kit()
    k.box(1500, 1.4, 9, 0xb9b4aa, 1950, 6, RAIL_Z) // viaduct
    for (let x = 1220; x <= 2680; x += 30) k.box(3, 6, 5, 0xa9a49a, x, 0, RAIL_Z)
    for (const s of [-1, 1]) k.box(1500, 1.2, 0.3, 0xd8d4cc, 1950, 7.4, RAIL_Z + s * 4.4)
    // rice paddies: shallow water between low banks
    for (let i = 0; i < 14; i++) for (let j = 0; j < 6; j++) { const x = 1640 + i * 44, z = RAIL_Z + 30 + j * 36; k.box(44, 0.6, 1.4, 0x5a6a3a, x, -0.2, z - 18); k.box(1.4, 0.6, 36, 0x5a6a3a, x - 22, -0.2, z) }
    place(k, 0, 0, 0)
    const paddies = new THREE.Mesh(new THREE.PlaneGeometry(620, 216).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: light ? 0x8fb0a0 : 0x1a2a28, roughness: 0.08, metalness: 0.2, envMapIntensity: 1.2 }))
    paddies.position.set(1640 + 7 * 44 - 22, 0.08, RAIL_Z + 30 + 2.5 * 36)
    paddies.receiveShadow = true
    root.add(paddies)
    train = place(shinkansen(8, 25), 1950, 7.9, RAIL_Z - 1.6)
  }
  await breathe()

  // ---------------------------------------------------------------- Tokyo: Shibuya, its screens and neon, Tokyo Tower
  const towerMat = towerMaterial(night, light)
  let screens = null, neon = null
  {
    const [cx, cz] = SHIBUYA, R = seeded(12), boxes = []
    for (let gx = -10; gx <= 13; gx++) for (let gz = -19; gz <= 7; gz++) {
      if (gx === 0 || gz === 0) continue // the two avenues through the crossing
      const x = cx + gx * 30 + (gx > 0 ? 6 : -6), z = cz + gz * 30 + (gz > 0 ? 6 : -6), far = Math.hypot(gx, gz)
      if (Math.hypot(x - TOWER[0], z - TOWER[1]) < 70) continue
      const h = 12 + R() * 26 + Math.min(far, 6) * R() * 6 + (R() < 0.06 && far > 3 ? 50 : 0) // below the camera's way to the tower
      boxes.push([x, z, 20 + R() * 6, h, 20 + R() * 6])
    }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), towerMat, boxes.length)
    const o = new THREE.Object3D(), c = new THREE.Color()
    boxes.forEach(([x, z, w, h, dp], i) => { o.position.set(x, 0, z); o.scale.set(w, h, dp); o.rotation.set(0, 0, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHSL(0.6 + R() * 0.1, 0.06, light ? 0.62 + R() * 0.2 : 0.36 + R() * 0.2)) })
    im.castShadow = im.receiveShadow = true
    im.computeBoundingSphere()
    root.add(im)
    // the streets, the scramble crossing, pavements
    const k = new Kit()
    k.box(900, 0.1, 900, 0x2a2b30, cx, 0, cz - 150)
    k.box(900, 0.12, 22, 0x1c1d22, cx, 0.02, cz)
    k.box(22, 0.12, 900, 0x1c1d22, cx, 0.02, cz - 150)
    for (let i = -5; i <= 5; i++) for (const s of [-1, 1]) { k.box(1.4, 0.04, 8, 0xe8e8e8, cx + i * 2.2, 0.14, cz + s * 15); k.box(8, 0.04, 1.4, 0xe8e8e8, cx + s * 15, 0.14, cz + i * 2.2) }
    for (let i = -8; i <= 8; i++) { k.box(1.2, 0.04, 6, 0xe8e8e8, cx + i * 1.9, 0.15, cz + i * 1.9, Math.PI / 4); k.box(1.2, 0.04, 6, 0xe8e8e8, cx + i * 1.9, 0.15, cz - i * 1.9, -Math.PI / 4) }
    // the round tower on the corner and the station roof
    k.add(new THREE.CylinderGeometry(9, 9, 50, 24).translate(0, 25, 0), light ? 0xd8dce4 : 0x6a6e78, cx + 34, 0, cz - 36)
    k.box(70, 9, 26, 0x5a5f68, cx - 50, 0, cz + 40)
    place(k, 0, 0, 0)
    // three big screens over the crossing
    const sm = new THREE.ShaderMaterial({
      uniforms: { time, k: { value: 1 } }, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float time, k; varying vec2 vUv;
        vec3 hue(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
        void main(){ float t = time * .25; vec2 p = vUv; float s = floor(mod(time / 5., 4.));
          vec3 c = s < 1. ? hue(fract(p.x * .6 + t)) * (.6 + .4 * sin(p.y * 20. + time * 3.)) : s < 2. ? mix(vec3(.95, .3, .5), vec3(.2, .7, 1.), smoothstep(.3, .7, p.y + .2 * sin(p.x * 6. + time))) : s < 3. ? vec3(step(.5, fract(p.x * 8. - time)) * .9 + .1, .2, .5) : hue(fract(length(p - .5) * 2. - t));
          float edge = step(.02, p.x) * step(p.x, .98) * step(.03, p.y) * step(p.y, .97); gl_FragColor = vec4(c * edge * k * 1.3, 1.);
          #include <colorspace_fragment>
        }`,
    })
    screens = new THREE.Group()
    for (const [x, y, z, w, h, ry] of [[cx - 32, 34, cz - 34, 30, 17, Math.PI / 4], [cx + 30, 40, cz + 34, 26, 15, -Math.PI * 0.75], [cx - 36, 28, cz + 30, 22, 12, Math.PI * 0.75]]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sm); s.position.set(x, y, z); s.rotation.y = ry; screens.add(s) }
    root.add(screens)
    // neon signs down the side streets
    const { texture, cells } = neonSheet()
    const nm = new THREE.MeshBasicMaterial({ map: texture, transparent: true, blending: light ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })
    neon = new THREE.Group()
    for (let i = 0; i < n(40, 18); i++) {
      const [u0, v0, du, dv] = cells[i % cells.length], g = new THREE.PlaneGeometry(4, 8)
      const uv = g.attributes.uv
      for (let j = 0; j < uv.count; j++) uv.setXY(j, u0 + uv.getX(j) * du, v0 + uv.getY(j) * dv)
      const m = new THREE.Mesh(g, nm), along = i % 2 ? 1 : -1, row = Math.floor(i / 4) + 1, side = i % 4 < 2 ? 1 : -1
      m.position.set(cx + side * 12.4, 10 + (i % 3) * 7, cz + along * (16 + row * 14))
      m.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2
      neon.add(m)
    }
    root.add(neon)
    place(tokyoTower(), TOWER[0], 0, TOWER[1], 0.3, { ...mats, solid: lit })
  }
  // the fireworks over the bay
  const hanabi = fireworks({ count: n(14, 8), per: n(260, 140), px: ctx.px, light })
  hanabi.position.set(BAY[0], 0, BAY[1])
  root.add(hanabi)
  await breathe()

  // ---------------------------------------------------------------- people: kimono in Gion, the crowd at Shibuya
  const crowds = []
  const PAINT = (a, b) => `{ float sk = smoothstep(.855, .87, vU.y); float hair = smoothstep(.935, .95, vU.y + vU.z * -.2); vec3 cl = mix(vec3(${a}), vec3(${b}), step(.5, fract(vU.y * 9.))); diffuseColor.rgb = mix(mix(cl, vec3(.62, .46, .36), sk), vec3(.03), hair) * (.8 + .4 * dot(diffuseColor.rgb, vec3(.33))); }`
  const kinds = [PAINT('.55, .08, .12', '.6, .12, .16'), PAINT('.12, .18, .42', '.14, .22, .48'), PAINT('.85, .78, .7', '.8, .7, .62'), PAINT('.12, .12, .14', '.18, .18, .2')].map((paint) => ({ url: manUrl, arms: 0.6, paint }))
  const crowd = (people, from, to) => makeCrowd(kinds, people, { height: 1.7, shadow: true, emissive: 0, env: 0.5 }).then((c) => { if (!loadOk()) return; root.add(c.group); crowds.push({ c, from, to }) }).catch(() => { /* the streets stand without them */ })
  {
    const walkers = Array.from({ length: n(22, 10) }, (_, i) => { const x = GION[0] + rand(-4.5, 4.5), z0 = rand(0, 300), v = rand(0.9, 1.3) * (i % 2 ? 1 : -1), ph = rand(0, 6); return { kind: i % 4, size: rand(0.92, 1.05), go: (t, o) => { const dd = ((z0 + t * Math.abs(v)) % 300); o.x = x; o.z = v > 0 ? GION[1] - 300 + dd : GION[1] - dd; o.r = v > 0 ? 0 : Math.PI; o.d = t * Math.abs(v) * 1.2 + ph } } })
    crowd(walkers, I.zen + 0.3, I.train - 0.3)
    // the scramble: everyone crosses at once, every way, then waits at the kerb
    const [cx, cz] = SHIBUYA
    const people = Array.from({ length: n(110, 40) }, (_, i) => {
      const a = rand(0, Math.PI * 2), from = V(cx + Math.cos(a) * 17, 0, cz + Math.sin(a) * 17), toA = a + Math.PI + rand(-0.9, 0.9), to = V(cx + Math.cos(toA) * 17, 0, cz + Math.sin(toA) * 17)
      const len = from.distanceTo(to), v = rand(1.1, 1.5), ph = rand(0, 4), r = Math.atan2(to.x - from.x, to.z - from.z), p = V()
      return { kind: i % 4, size: rand(0.9, 1.06), go: (t, o) => { const cyc = 34, qq = (t + ph) % cyc, kk = Math.min(1, Math.max(0, ((qq - 4) * v) / len)); const back = Math.floor((t + ph) / cyc) % 2; if (back) p.lerpVectors(to, from, kk); else p.lerpVectors(from, to, kk); o.x = p.x; o.z = p.z; o.r = back ? r + Math.PI : r; o.d = kk * len; o.walk = kk > 0 && kk < 1 ? 1 : 0 } }
    })
    crowd(people, I.train + 0.4, I.tower)
  }

  // petals in the air, near the camera, in the spring part
  const petals = (() => {
    const N = n(500, 200), pos = new Float32Array(N * 3), ph = new Float32Array(N)
    for (let i = 0; i < N; i++) { pos.set([rand(-60, 60), rand(0, 40), rand(-60, 60)], i * 3); ph[i] = rand(0, 6) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('ph', new THREE.BufferAttribute(ph, 1))
    const m = new THREE.ShaderMaterial({
      uniforms: { time, centre: { value: V() }, px: ctx.px, k: { value: 1 }, col: { value: new THREE.Color(light ? 0xf2a0bc : 0xffc6d8) } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute float ph; uniform float time, px; uniform vec3 centre; varying float vA; void main(){ vec3 p = position; p.y = mod(p.y - time * (1.2 + fract(ph) * .8), 40.); p.x += sin(time * .7 + ph * 3.) * 2. + time * 1.4; p.z += cos(time * .5 + ph * 2.) * 2.; p.xz = mod(p.xz - centre.xz + 60., 120.) - 60. + centre.xz; p.y += centre.y - 12.; vec4 mv = modelViewMatrix * vec4(p, 1.); vA = smoothstep(80., 10., -mv.z); gl_PointSize = clamp(260. / -mv.z, 1.5, 9.) * px; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float k; uniform vec3 col; varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float a = smoothstep(.5, .25, length(q * vec2(1., 1.7))); gl_FragColor = vec4(col, a * vA * k); }',
    })
    const pts = new THREE.Points(g, m)
    pts.frustumCulled = false
    root.add(pts)
    return pts
  })()
  void dotTexture

  // ---------------------------------------------------------------- labels
  const board = labelBoard({ parent, track, camera, reach: 2.2 })
  d.onDispose(board.dispose)
  const at = (x, y, z) => (o) => o.set(x, y, z)
  board.add(FACTS.fuji, ['lake'], at(FUJI[0] + 500, 900, FUJI[1] + 400))
  board.add(FACTS.lake, ['lake'], at(-120, 6, -140))
  board.add(FACTS.pagoda, ['pagoda'], at(PAGODA[0] + 12, heightAt(...PAGODA) + 30, PAGODA[1]))
  board.add(FACTS.inari, ['inari'], at(INARI[0] + 3, heightAt(INARI[0], INARI[1] - 40) + 6, INARI[1] - 40))
  board.add(FACTS.castle, ['castle'], at(CASTLE[0] + 22, 52, CASTLE[1]))
  board.add(FACTS.kinkaku, ['kinkaku'], at(KINKAKU[0] + 10, 16, KINKAKU[1]))
  board.add(FACTS.garden, ['zen'], at(ZEN[0] + 18, 3, ZEN[1] - 4))
  board.add(FACTS.gion, ['gion'], at(GION[0] - 6, 9, GION[1] - 60))
  board.add(FACTS.train, ['train'], (o) => (train?.visible ? o.set(train.position.x - 60, 14, RAIL_Z) : null))
  board.add(FACTS.shibuya, ['shibuya'], at(SHIBUYA[0] + 12, 3, SHIBUYA[1] + 10))
  board.add(FACTS.tower, ['tower'], at(TOWER[0] + 30, 250, TOWER[1]))
  board.add(FACTS.hanabi, ['hanabi'], at(BAY[0] + 260, 320, BAY[1]))
  if (!loadOk()) return d.api
  window.__scene = { track }
  d.onDispose(() => { delete window.__scene })

  // ---------------------------------------------------------------- every frame
  const look = V(), ahead = V(), centre = V(), litAt = V(1e6, 0, 0), q = new THREE.Quaternion(), e = new THREE.Euler(), haze = new THREE.Color(), rockBase = new THREE.Color(light ? 0x6a6878 : 0x4a4652)
  let frame = 0
  d.onUpdate((dt, t) => {
    const u = track.update(dt)
    fly(u, camera, look)
    camera.position.y = Math.max(1.6, camera.position.y + Math.sin(t * 0.5) * 0.1)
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
    rockMat.color.copy(rockBase).lerp(haze, 0.55)
    snowMat.color.setRGB(1, 1, 1).lerp(haze, 0.3)
    // lanterns brighten as the day goes
    glow.color.setScalar(0.55 + Math.max(k.night, 0.25) * 1.4)
    lamps.forEach((l) => { l.intensity = l.userData.power * k.night * (0.9 + 0.1 * Math.sin(t * 7 + l.position.x)) })

    const near = (m, r) => Math.hypot(m.position.x - camera.position.x, m.position.z - camera.position.z) < r
    lake.visible = u < I.inari - 0.2
    moat.visible = u > I.inari && u < I.kinkaku + 0.2 && near(moat, 700)
    pond.visible = u > I.castle + 0.3 && u < I.gion - 0.3
    waters.forEach((m) => { if (m.visible) m.userData.tick(t, fog) })

    touchable.forEach((b) => { b.position.y = b.userData.y + Math.sin(t * 0.8 + b.userData.ph) * 0.12; b.rotation.z = Math.sin(t * 0.7 + b.userData.ph) * 0.03 })
    lanterns.forEach((g) => { g.rotation.z = Math.sin(t * 1.1 + g.userData.ph) * 0.05; g.rotation.x = Math.sin(t * 0.9 + g.userData.ph * 2) * 0.04 })
    crowds.forEach(({ c, from, to }) => { if ((c.group.visible = u > from && u < to)) c.update(t) })
    if (train) { const on = u > I.gion + 0.4 && u < I.shibuya - 0.3; train.visible = on; if (on) train.position.x = 1950 + (((t * 70) % 760) - 380) } // passes about every 11 s, 250 km/h
    screens.visible = neon.visible = u > I.train + 0.3
    neon.children[0].material.opacity = 0.35 + 0.65 * k.night
    hanabi.visible = u > I.tower - 0.4
    hanabi.material.uniforms.time.value = t
    hanabi.material.uniforms.k.value = smooth(I.tower - 0.4, I.hanabi - 0.3, u) * (light ? 0.85 : 1)
    petals.visible = u < I.castle + 0.4
    petals.material.uniforms.centre.value.copy(camera.position)
    petals.material.uniforms.k.value = 1 - smooth(I.inari, I.castle + 0.4, u) * 0.85

    // the shadow box travels with the view
    const Rr = reachAt(u), cam = key.shadow.camera
    ahead.subVectors(look, camera.position); ahead.y = 0
    centre.copy(camera.position).addScaledVector(ahead.normalize(), Rr * 0.8); centre.y = 0
    key.target.position.copy(centre)
    key.position.copy(k.sun).normalize().multiplyScalar(300).add(V(60, 120, 90)).normalize().multiplyScalar(600).add(centre)
    const moving = (u > I.zen && u < I.gion + 0.5) || (u > I.train - 0.3 && u < I.tower)
    if (centre.distanceTo(litAt) > Rr * 0.02 || Math.abs(Rr - cam.right) > Rr * 0.02 || (moving && ++frame % 3 === 0)) {
      litAt.copy(centre)
      if (Math.abs(Rr - cam.right) > 0.5) { cam.left = cam.bottom = -Rr; cam.right = cam.top = Rr; cam.near = 20; cam.far = 1400; cam.updateProjectionMatrix(); key.shadow.normalBias = Rr / 240 }
      renderer.shadowMap.needsUpdate = true
    }
    board.update(dt)
  })
  d.onDispose(() => { if (scene.fog === fog) scene.fog = new THREE.Fog(fog.color.clone(), 100, 300) })
  return d.api
}
