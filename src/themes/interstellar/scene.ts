// Interstellar: one long camera flight behind the page, driven by scrolling. From the edge of the Earth, down to
// Cambodia, past the Moon, the Sun and every planet with the missions flying there now, out to Voyager 1, then the
// whole galaxy and a black hole. Content sits on top untouched; this file only moves the camera and shows what's near.
//
//   planets.ts   surfaces, atmosphere, rings, Sun        crafts.ts      the spacecraft
//   deepspace.ts stars, galaxy, black hole               satellites.ts  ~1,780 real satellites (SGP4)
//   missions.ts  names and facts on the labels           cesium-earth.ts  the close-up Earth (CesiumJS)
//
// World: 1 unit = 1 Earth radius, Earth at the origin and Earth-fixed (x = 0°E, y = north). Distances between bodies
// are shortened, sizes evened out; the Sun's direction, the satellites and the numbers on the labels are real.
import * as THREE from 'three'
import { makeDecor, useEnvironment } from '../shared/scene/kit'
import { pan } from '../../state/tour'
import { pageTrack, labelBoard, clamp, smooth } from '../shared/scene/journey'
import { bakeSurface, planetMaterial, airShell, makeEarth, makeRings, makeSun, rockGeometry } from './planets'
import { makeSky, makeStreaks, makeGalaxy, makeBlackHole } from './deepspace'
import { CRAFTS, disposeCrafts } from './crafts'
import { TAGS } from './missions'
import { loadSatellites, GROUPS } from './satellites'
import dayUrl from './textures/earth-day.webp'
import nightUrl from './textures/earth-night.webp'
import waterUrl from './textures/earth-water.webp'
import cloudsUrl from './textures/earth-clouds.webp'

import type { Satellites } from './satellites'
import type { SceneContext, TrackStop, Vec2, Vec3 } from '../../models'

/** A place in the map: where it is, its size and what its surface and air are made of. */
interface Body {
  pos: THREE.Vector3
  r: number
  map?: string
  bump?: number
  ambient?: number
  spin?: number
  air?: number
  airPower?: number
  shell?: Vec3
  rock?: boolean
  tilt?: number
  ring?: { inner: number; outer: number }
  built?: boolean
  ball?: THREE.Object3D
}
/** A stop of the flight; p and q are worked out for the shape of the window. */
interface FlightStop extends TrackStop {
  body: string
  r: number
  dir?: Vec3
  ll?: Vec2
  horizon?: Vec2
  frame?: Vec2
  mf?: Vec2
  p?: THREE.Vector3
  q?: THREE.Quaternion
}
/** A spacecraft: the stop it belongs to, its size, its place on the screen, how far away it is and how it is turned. */
type Ship = [stop: string, size: number, at: Vec2, distance: number, turn: Vec3 | 'sun']
const D = Math.PI / 180
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const geo = (lat: number, lon: number, r = 1) =>
  V(r * Math.cos(lat * D) * Math.cos(lon * D), r * Math.sin(lat * D), -r * Math.cos(lat * D) * Math.sin(lon * D))

/** Where the Sun stands right now, Earth-fixed (good to a fraction of a degree). */
function sunDirection(date = new Date()) {
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545
  const g = (357.528 + 0.9856003 * n) * D
  const lon = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D
  const e = 23.439 * D
  const ra = Math.atan2(Math.cos(e) * Math.sin(lon), Math.cos(lon)) / D
  const dec = Math.asin(Math.sin(e) * Math.sin(lon)) / D
  return geo(dec, ra - (280.46061837 + 360.98564736629 * n)).normalize()
}

export default async function interstellar(ctx: SceneContext) {
  const d = makeDecor(ctx)
  const { camera, renderer, scene, mobile } = ctx
  const light = !ctx.isDark
  ctx.touch?.light({ color: '#dbe7ff', power: 1.3 }) // starlight on the spacecraft
  const parent = renderer.domElement.parentElement
  const { px } = ctx
  const root = d.group

  // the theme flies the page's camera itself; everything goes back as it was on dispose
  const saved = { fov: camera.fov, near: camera.near, far: camera.far, fog: scene.fog }
  camera.fov = 50
  camera.far = 9000
  d.onDispose(() => {
    Object.assign(camera, { fov: saved.fov, near: saved.near, far: saved.far })
    camera.rotation.set(0, 0, 0)
    camera.position.set(0, 0, 5)
    camera.updateProjectionMatrix()
    scene.fog = saved.fog
  })
  d.onDispose(useEnvironment(ctx))

  // ---------------------------------------------------------------- the map
  const clock = { shift: 0, now: () => Date.now() + clock.shift }
  const sunDir = sunDirection()
  const ex = sunDir.clone()
  const ey = V(0, 1, 0).addScaledVector(ex, -ex.y).normalize()
  const ez = ex.clone().cross(ey)
  const P = (a: number, b: number, c: number) => ex.clone().multiplyScalar(a).addScaledVector(ey, b).addScaledVector(ez, c) // a: towards the Sun
  const SUN = P(420, 0, 0)
  const daylight = SUN.clone() // the Sun as Earth sees it: follows the clock, so day and night are right, minute by minute

  const BODIES: Record<string, Body> = {
    earth: { pos: V(), r: 1 },
    moon: { pos: P(-5, 2.4, 15), r: 0.55, map: 'moon', bump: 2.2, ambient: 0.012, spin: 0.01 },
    sun: { pos: SUN, r: 26 },
    mercury: { pos: P(318, 6, -70), r: 3.4, map: 'mercury', bump: 2.2, ambient: 0.015, spin: 0.01 },
    venus: { pos: P(228, -8, -140), r: 5.6, map: 'venus', air: 0xffd08a, airPower: 2.4, shell: [0xffc27a, 1.05, 0.9], spin: 0.02 },
    mars: { pos: P(92, 8, -235), r: 4.8, map: 'mars', bump: 1.5, air: 0xff9a66, airPower: 3.4, shell: [0xff9d6b, 1.035, 0.55], spin: 0.02 },
    rock: { pos: P(-26, 0, -340), r: 1.6, map: 'rock', bump: 1.6, rock: true, spin: 0.05 },
    jupiter: { pos: P(-150, -6, -450), r: 26, map: 'jupiter', air: 0xffd9ad, airPower: 4, spin: 0.018, tilt: 0.05 },
    saturn: {
      pos: P(-345, 10, -520),
      r: 19,
      map: 'saturn',
      air: 0xffe3b0,
      airPower: 4,
      spin: 0.018,
      tilt: 0.42,
      ring: { inner: 24, outer: 44 },
    },
    uranus: {
      pos: P(-535, -8, -500),
      r: 10,
      map: 'uranus',
      air: 0xb8f3ff,
      airPower: 2.6,
      shell: [0x9fe9f5, 1.03, 0.6],
      spin: 0.02,
      tilt: 1.6,
    },
    neptune: {
      pos: P(-700, 12, -420),
      r: 10,
      map: 'neptune',
      air: 0x5c8dff,
      airPower: 2.6,
      shell: [0x4f83ff, 1.04, 0.9],
      spin: 0.02,
      tilt: 0.48,
    },
    pluto: { pos: P(-850, 4, -300), r: 2.6, map: 'pluto', bump: 0.8, air: 0x9cc4ff, airPower: 5, spin: 0.01 },
    void: { pos: P(-985, 30, -120), r: 1 },
    galaxy: { pos: P(-2100, -60, 500), r: 620 },
    hole: { pos: P(-4300, 0, 1300), r: 15 },
  }

  // ---------------------------------------------------------------- the flight
  // Each stop: which part of the page it belongs to (`at`: selector + how far through it), the body it looks at, the
  // camera's place around it (`dir` in the Sun's frame or `ll` = lat/lon over Earth; `r` in body radii) and where the
  // body sits on screen (`frame`, -1..1; on phones it's centred and shifted by `mf` instead).
  const STOPS: FlightStop[] = [
    { id: 'dawn', at: ['.welcome', 0], body: 'earth', dir: [-0.6, 0.34, 0.72], r: 1.28, horizon: [-25, 0.3] },
    {
      id: 'orbit',
      at: ['.hero', 0.5],
      body: 'earth',
      dir: [0.4, 0.34, 0.85],
      r: light ? 4.5 : 3.9,
      frame: light ? [0.8, -0.42] : [0.5, -0.24],
      mf: [0.1, -0.75],
    },
    { id: 'asia', at: ['.about-section', 0.42], body: 'earth', ll: [14, 101], r: 2.15, frame: [0.0, -0.1], mf: [0, 0] },
    { id: 'cambodia', at: ['.about-section', 0.86], body: 'earth', ll: [12.2, 104.6], r: mobile ? 1.9 : 1.135, frame: [0, 0], mf: [0, 0] },
    { id: 'l2', at: ['.skills', 0.02], body: 'earth', dir: [-0.55, 0.22, 0.81], r: 5.4, frame: [-0.6, 0.36], mf: [0, 0.6] },
    { id: 'moon', at: ['.skills', 0.42], body: 'moon', dir: [0.5, 0.12, 0.86], r: 3.1, frame: [0.6, -0.42], mf: [0.2, -0.6] },
    { id: 'sun', at: ['.skills', 0.92], body: 'sun', dir: [-0.82, 0.16, -0.55], r: 3.3, frame: [-1.06, 0.12], mf: [0, 0.75] },
    { id: 'mercury', at: ['.projects', 0.06], body: 'mercury', dir: [0.3, 0.12, 0.95], r: 3.4, frame: [0.8, -0.2], mf: [0.4, -0.6] },
    { id: 'venus', at: ['.projects', 0.19], body: 'venus', dir: [-0.1, 0.22, 0.97], r: 3.3, frame: [-0.82, 0.1], mf: [-0.4, 0.5] },
    { id: 'mars', at: ['.projects', 0.33], body: 'mars', dir: [0.24, 0.12, 0.96], r: 2.9, frame: [0.8, -0.06], mf: [0.4, -0.5] },
    { id: 'belt', at: ['.projects', 0.46], body: 'rock', dir: [0.45, 0.2, 0.87], r: 6.2, frame: [-0.76, 0.05], mf: [0, 0.5] },
    { id: 'jupiter', at: ['.projects', 0.6], body: 'jupiter', dir: [0.28, 0.12, 0.95], r: 2.75, frame: [0.74, 0.02], mf: [0.3, 0.1] },
    { id: 'saturn', at: ['.projects', 0.74], body: 'saturn', dir: [0.16, 0.3, 0.94], r: 4.7, frame: [-0.58, 0.02], mf: [0, 0.4] },
    { id: 'uranus', at: ['.projects', 0.87], body: 'uranus', dir: [0.02, 0.1, 0.99], r: 3.7, frame: [0.8, 0.12], mf: [0.3, 0.4] },
    { id: 'neptune', at: ['.projects', 0.98], body: 'neptune', dir: [0.14, 0.05, 0.99], r: 3.2, frame: [-0.72, 0.06], mf: [-0.2, 0.3] },
    { id: 'pluto', at: ['.experience', 0.22], body: 'pluto', dir: [0.14, 0.2, 0.97], r: 3.6, frame: [0.66, 0.42], mf: [0.2, 0.7] },
    { id: 'voyager', at: ['.experience', 0.55], body: 'void', dir: [-0.82, 0.2, -0.53], r: 1.9, frame: [-0.62, -0.46], mf: [0, -0.75] },
    { id: 'galaxy', at: ['.experience', 0.97], body: 'galaxy', dir: [0.36, 0.6, 0.71], r: 1.75, frame: [0.02, 0.02], mf: [0, 0] },
    { id: 'hole', at: ['.contact', 0.45], body: 'hole', dir: [0.5, 0.095, 0.86], r: 1.5, frame: [0, 0], mf: [0, 0.04] },
  ]

  const m4 = new THREE.Matrix4()
  let shape = ''
  function placeStops() {
    const tall = camera.aspect < 0.9
    const key = `${tall}|${camera.aspect.toFixed(2)}`
    if (key === shape) return
    shape = key
    const tv = Math.tan((camera.fov * D) / 2)
    for (const s of STOPS) {
      const b = BODIES[s.body]
      const dir = s.ll ? geo(...s.ll) : P(...s.dir!).normalize()
      s.p = b.pos.clone().addScaledVector(dir, b.r * s.r * (tall && s.body !== 'earth' ? 1.25 : 1))
      if (s.horizon) {
        // low over the night side, looking along the ground to where the Sun comes up
        const el = (s.horizon[0] - (tall ? 4 : 0)) * D
        const ahead = ex.clone().addScaledVector(dir, -ex.dot(dir)).normalize()
        m4.lookAt(V(), ahead.multiplyScalar(Math.cos(el)).addScaledVector(dir, Math.sin(el)), dir)
        s.q = new THREE.Quaternion()
          .setFromRotationMatrix(m4)
          .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, tall ? 0 : Math.atan(s.horizon[1] * tv * camera.aspect), 0)))
        continue
      }
      m4.lookAt(s.p, b.pos, Math.abs(ey.dot(dir)) > 0.97 || s.ll ? V(0, 1, 0) : ey)
      s.q = new THREE.Quaternion().setFromRotationMatrix(m4)
      const [fx, fy] = tall ? s.mf! : s.frame!
      // turn the camera so the body moves off-centre to that spot
      s.q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan(fy * tv), Math.atan(fx * tv * camera.aspect), 0, 'YXZ')))
    }
  }

  const track = pageTrack(STOPS)
  const IDX = track.index

  const flyP = V(),
    flyQ = new THREE.Quaternion(),
    dirA = V(),
    dirB = V()
  function fly(u: number) {
    const i = Math.min(Math.floor(u), STOPS.length - 2),
      f = u - i
    const a = STOPS[i],
      b = STOPS[i + 1]
    // rest a little at each stop, hurry in between
    const t = smooth(0.06, 0.94, f)
    if (a.body === 'earth' && b.body === 'earth') {
      // around the globe, never through it
      const ra = a.p!.length(),
        rb = b.p!.length()
      dirA.copy(a.p!).divideScalar(ra)
      dirB.copy(b.p!).divideScalar(rb)
      const w = Math.acos(clamp(dirA.dot(dirB), -0.9999, 1)),
        sw = Math.sin(w)
      if (sw < 1e-3) flyP.copy(dirA)
      else
        flyP
          .copy(dirA)
          .multiplyScalar(Math.sin((1 - t) * w) / sw)
          .addScaledVector(dirB, Math.sin(t * w) / sw)
      const lift = w > 0.6 ? Math.sin(Math.PI * t) * 0.35 * (w / Math.PI) : 0
      flyP.multiplyScalar(Math.exp(Math.log(ra - 0.99) * (1 - t) + Math.log(rb - 0.99) * t) + 0.99 + lift)
    } else {
      const tt = t * t * (3 - 2 * t)
      flyP.lerpVectors(a.p!, b.p!, tt)
    }
    flyQ.slerpQuaternions(a.q!, b.q!, t)
  }

  // ---------------------------------------------------------------- sky + bodies
  const sky = makeSky({ mobile, light, px })
  const streaks = makeStreaks(mobile ? 220 : 700, light)
  root.add(sky, streaks)

  const lamp = new THREE.DirectionalLight(0xfff3e0, 3.4) // lights the spacecraft
  root.add(lamp, lamp.target)

  const tl = new THREE.TextureLoader()
  const tex = async (url: string) => {
    const t = await tl.loadAsync(url)
    t.wrapS = THREE.RepeatWrapping
    t.anisotropy = 8
    d.onDispose(() => t.dispose())
    return t
  }
  const ambient = light ? 0.3 : 0
  const nodes: Record<string, { object: THREE.Group; near: number }> = {} // id -> { group, near: how close (in radii) it's worth drawing }
  const node = (id: string, object: THREE.Group, near = 60) => {
    object.position.copy(BODIES[id].pos)
    root.add(object)
    nodes[id] = { object, near: near * BODIES[id].r }
    return object
  }

  const [day, night, water, clouds] = await Promise.all([dayUrl, nightUrl, waterUrl, cloudsUrl].map(tex))
  if (ctx.cancelled()) return d.api
  const earth = node('earth', makeEarth({ day, night, water, clouds, sun: daylight, light }), 90)
  node('sun', makeSun(BODIES.sun.r), 40)

  // the other planets are drawn the first time the flight comes near them
  const spinning: [THREE.Object3D, number][] = []
  function build(id: string) {
    const b = BODIES[id]
    if (b.built || !b.map) return
    b.built = true
    const map = bakeSurface(renderer, b.map, mobile ? 512 : 1024)
    d.onDispose(map.dispose)
    const g = new THREE.Group()
    const mat = planetMaterial({
      map: map.texture,
      sun: SUN,
      air: b.air,
      airPower: b.airPower,
      bump: b.bump ?? 0,
      ambient: (b.ambient ?? 0.03) + ambient,
      ring: b.ring,
    })
    mat.uniforms.centre.value.copy(b.pos)
    const ball = new THREE.Mesh(b.rock ? rockGeometry(b.r, 3, 64) : new THREE.SphereGeometry(b.r, 128, 64), mat)
    const tilt = new THREE.Group()
    tilt.add(ball)
    tilt.rotation.z = b.tilt ?? 0
    let rings = null
    if (b.ring) {
      rings = makeRings({ ...b.ring, sun: SUN, planetRadius: b.r })
      rings.material.uniforms.centre.value.copy(b.pos)
      tilt.add(rings)
      mat.uniforms.ringN.value.set(0, 1, 0).applyEuler(tilt.rotation)
    }
    g.add(tilt)
    if (b.shell) g.add(airShell(b.r, b.shell[0], SUN, b.shell[1], b.shell[2]))
    spinning.push([ball, b.spin!])
    b.ball = ball
    node(id, g, b.ring ? 40 : 60)
    // under the mouse it comes closer; drag it to turn it round (its light and rings follow: they're worked out from its centre)
    const tq = new THREE.Quaternion()
    ctx.touch?.add(g, {
      kind: 'near',
      radius: b.r * (b.ring ? 2.1 : 1.04),
      keep: b.r * 1.9,
      centre: [0, 0, 0],
      pull: 0.1,
      moved: (c) => {
        mat.uniforms.centre.value.copy(c)
        if (rings) {
          rings.material.uniforms.centre.value.copy(c)
          mat.uniforms.ringN.value.set(0, 1, 0).applyQuaternion(tilt.getWorldQuaternion(tq))
        }
      },
    })
  }

  // asteroid belt
  const belt = new THREE.Group()
  {
    const mat = new THREE.MeshStandardMaterial({ color: 0x8d8378, roughness: 0.95 })
    const geos = [1, 2, 3].map((s) => rockGeometry(1, s * 2.3, 12))
    const n = mobile ? 60 : 170
    const o = new THREE.Object3D()
    geos.forEach((g) => {
      const im = new THREE.InstancedMesh(g, mat, n)
      for (let i = 0; i < n; i++) {
        const a = (Math.random() - 0.5) * 150,
          r = Math.random()
        o.position.copy(P(a * 0.35 + (r - 0.5) * 40, (Math.random() - 0.5) * 14, a))
        o.rotation.set(Math.random() * 6, Math.random() * 6, 0)
        o.scale.setScalar(0.05 + Math.random() ** 4 * 0.75)
        o.updateMatrix()
        im.setMatrixAt(i, o.matrix)
      }
      im.frustumCulled = false
      belt.add(im)
    })
    belt.position.copy(BODIES.rock.pos)
    root.add(belt)
  }

  const galaxy = makeGalaxy({ mobile, light, px })
  galaxy.position.copy(BODIES.galaxy.pos)
  galaxy.scale.setScalar(BODIES.galaxy.r)
  galaxy.quaternion.setFromUnitVectors(V(0, 1, 0), ey).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0, 0.1)))
  const hole = makeBlackHole({ steps: mobile ? 70 : 130, light })
  hole.position.copy(BODIES.hole.pos)
  hole.quaternion.setFromUnitVectors(V(0, 1, 0), ey).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.14)))
  const others = galaxy.userData.far(mobile ? 5 : 11)
  root.add(galaxy, hole, others)

  // ---------------------------------------------------------------- spacecraft
  // [stop, how big on screen (share of the view's height), where on screen, how far from the camera in units]
  const SHIPS: Record<string, Ship> = {
    webb: ['l2', 0.34, [0.6, -0.28], 2.2, [0.15, -0.6, 0.05]],
    roman: ['l2', 0.13, [0.22, 0.52], 3.4, [0.2, 0.9, 0.1]],
    lro: ['moon', 0.16, [-0.62, 0.36], 1.1, [0.2, 0.6, 0.1]],
    parker: ['sun', 0.24, [0.58, -0.22], 9, 'sun'],
    bepi: ['mercury', 0.2, [-0.72, 0.34], 5, [0.1, 0.5, 0.15]],
    mro: ['mars', 0.22, [-0.72, 0.3], 6, [0.25, 0.5, 0]],
    psyche: ['belt', 0.28, [0.72, -0.14], 4, [0.2, -0.5, 0.1]],
    juno: ['jupiter', 0.28, [-0.74, 0.34], 20, [0.35, 0.5, 0]],
    clipper: ['jupiter', 0.22, [-0.72, -0.48], 24, [0.2, 0.35, -0.1]],
    juice: ['saturn', 0.18, [0.76, -0.46], 24, [0.2, -0.4, 0.1]],
    horizons: ['pluto', 0.26, [-0.64, -0.36], 4, [0.2, -0.5, 0]],
    voyager1: ['voyager', 0.5, [0.56, 0.26], 1.5, [0.1, -0.62, 0.06]],
  }
  const ships: Record<string, { g: THREE.Group; body: THREE.Group; stop: number; still: boolean; phase: number }> = {}
  const tv = Math.tan((camera.fov * D) / 2)
  function buildShip(id: string) {
    if (ships[id]) return
    const [stopId, size, at, dist, turn] = SHIPS[id]
    const stop = STOPS[IDX[stopId]]
    const tall = camera.aspect < 0.9
    const g = new THREE.Group()
    const body = CRAFTS[id === 'voyager1' ? 'voyager' : id]()
    g.add(body)
    const x = tall ? clamp(at[0], -0.45, 0.45) : at[0],
      y = tall ? Math.sign(at[1] || 1) * 0.55 : at[1]
    g.position
      .set(x * tv * camera.aspect * dist, y * tv * dist, -dist)
      .applyQuaternion(stop.q!)
      .add(stop.p!)
    g.scale.setScalar(size * 2 * tv * dist * (tall ? 0.55 : 1))
    if (turn === 'sun')
      g.lookAt(SUN) // Parker keeps its shield to the Sun
    else g.quaternion.copy(stop.q!).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)))
    g.visible = false
    root.add(g)
    ctx.touch?.add(g, { kind: 'near', pull: 0.1 })
    ships[id] = { g, body, stop: IDX[stopId], still: turn === 'sun', phase: Math.random() * 6 }
  }

  // the first screen: the station, close by (its real place is marked among the satellites on the next one)
  const iss = new THREE.Group()
  iss.visible = false
  root.add(iss)
  iss.add(CRAFTS.iss())
  ctx.touch?.add(iss, { kind: 'near', pull: 0.08 })

  // ---------------------------------------------------------------- satellites
  let sats: Satellites | null = null,
    cloud: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null
  const orbits = new THREE.Group()
  earth.add(orbits)
  const orbitMat = { iss: 0xffffff, css: 0xffb36b, hubble: 0x8fd0ff }
  loadSatellites({ max: mobile ? 700 : Infinity })
    .then((s) => {
      if (ctx.cancelled()) return
      sats = s
      const g = new THREE.BufferGeometry()
      const col = new Float32Array(s.n * 3),
        size = new Float32Array(s.n),
        c = new THREE.Color()
      s.sats.forEach((o, i) => {
        c.setHex(GROUPS[o.code])
        col.set([c.r, c.g, c.b], i * 3)
        size[i] = o.code === 'S' ? 5 : o.code === 'L' ? 1.5 : 2.2
      })
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(s.n * 3), 3))
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      g.setAttribute('size', new THREE.BufferAttribute(size, 1))
      cloud = new THREE.Points(
        g,
        new THREE.ShaderMaterial({
          uniforms: { px: ctx.px, k: { value: 0 }, light: { value: light ? 1 : 0 } },
          transparent: true,
          depthWrite: false,
          blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
          vertexShader:
            'attribute float size; attribute vec3 color; uniform float px; varying vec3 vC; void main(){ vC = color; vec4 p = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * px * clamp(4.5 / -p.z, .7, 1.8); gl_Position = projectionMatrix * p; }',
          fragmentShader:
            'uniform float k, light; varying vec3 vC; void main(){ float a = smoothstep(.5, .15, length(gl_PointCoord - .5)) * k; gl_FragColor = vec4(mix(vC, vC * .45, light), a); }',
        }),
      )
      cloud.frustumCulled = false
      earth.add(cloud)
      for (const [id, color] of Object.entries(orbitMat)) {
        orbits.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(s.track(id).map((p) => V(...p))),
            new THREE.LineBasicMaterial({ color: light ? 0x3a5f95 : color, transparent: true, opacity: 0, depthWrite: false }),
          ),
        )
      }
    })
    .catch(() => {
      /* no satellites, the rest still flies */
    })
  const satPos = (id: string, out: THREE.Vector3) => {
    const i = sats?.named[id]
    if (i === undefined || !sats!.ok[i]) return null
    const s = (Date.now() - sats!.at[i]) / 1000,
      o = i * 3
    return out.set(sats!.pos[o] + sats!.vel[o] * s, sats!.pos[o + 1] + sats!.vel[o + 1] * s, sats!.pos[o + 2] + sats!.vel[o + 2] * s)
  }

  // ---------------------------------------------------------------- labels
  const toW = V()
  const board = labelBoard({
    parent: parent!,
    track,
    camera,
    // not through the planet
    blocked: (w, u) => {
      if (u > IDX.cambodia + 0.5) return false
      const len = toW.copy(w).sub(camera.position).length()
      const b = -camera.position.dot(toW.divideScalar(len)),
        miss = camera.position.lengthSq() - b * b
      return b > 0 && miss < 0.985 && b < len
    },
  })
  d.onDispose(board.dispose)
  const tag = (id: string, stops: string[], where: (o: THREE.Vector3, u: number) => THREE.Vector3 | null) =>
    board.add({ name: TAGS[id] }, stops, where)
  const rimX = V(),
    rimY = V()
  const ship = (id: string) => (o: THREE.Vector3) => {
    // a corner of the craft, so its name never covers it
    const s = ships[id]?.g
    if (!s?.visible) return null
    const e = camera.matrixWorld.elements,
      side = o.copy(s.position).project(camera).x > (camera.aspect < 0.9 ? 0.05 : 0.5) ? -1 : 1
    return o
      .copy(s.position)
      .addScaledVector(rimX.set(e[0], e[1], e[2]), side * s.scale.x * 0.26)
      .addScaledVector(rimY.set(e[4], e[5], e[6]), s.scale.x * 0.28)
  }
  const rim = (id: string) => (o: THREE.Vector3) => {
    // upper edge of the disc, on the side nearer the middle of the screen
    const b = BODIES[id],
      e = camera.matrixWorld.elements
    rimX.set(e[0], e[1], e[2])
    rimY.set(e[4], e[5], e[6])
    const side = o.copy(b.pos).project(camera).x > 0 ? -1 : 1
    return o
      .copy(b.pos)
      .addScaledVector(rimX, side * b.r * 0.72)
      .addScaledVector(rimY, b.r * 0.72)
  }
  const onMars = geo(18.4, 77.5, BODIES.mars.r)
  tag('iss', ['dawn', 'orbit', 'asia'], (o, u) => {
    if (u >= 0.5) return satPos('iss', o)
    const e = camera.matrixWorld.elements,
      k = iss.scale.x
    return o
      .copy(iss.position)
      .addScaledVector(rimX.set(e[0], e[1], e[2]), k * 0.3)
      .addScaledVector(rimY.set(e[4], e[5], e[6]), k * 0.3)
  })
  tag('css', ['orbit', 'asia'], (o) => satPos('css', o))
  tag('hubble', ['orbit', 'asia'], (o) => satPos('hubble', o))
  tag('phnompenh', ['cambodia'], (o) => o.copy(geo(11.5564, 104.9282, 1.0)))
  // the pass over Cambodia (drawn by cesium-earth.ts): the satellite, and the name of the map it is making
  tag('terra', ['cambodia'], (o) => (cesium?.sky.show! > 0.3 ? o.copy(geo(cesium!.sky.lat, cesium!.sky.lon, cesium!.sky.r)) : null))
  for (const i of [0, 1, 2])
    tag(`map${i}`, ['cambodia'], (o) => (cesium?.sky.sensing! > 0.5 && cesium!.sky.map === i ? o.copy(geo(14.35, 107.35, 1.0)) : null))
  tag('roman', ['l2'], ship('roman'))
  tag('lro', ['moon'], ship('lro'))
  tag('parker', ['sun'], ship('parker'))
  tag('bepi', ['mercury'], ship('bepi'))
  tag('venus', ['venus'], rim('venus'))
  tag('mro', ['mars'], ship('mro'))
  tag('perseverance', ['mars'], (o) => (BODIES.mars.ball ? o.copy(onMars).applyMatrix4(BODIES.mars.ball.matrixWorld) : null))
  tag('psyche', ['belt'], ship('psyche'))
  tag('juno', ['jupiter'], ship('juno'))
  tag('clipper', ['jupiter'], ship('clipper'))
  tag('juice', ['saturn'], ship('juice'))
  tag('saturn', ['saturn'], rim('saturn'))
  tag('uranus', ['uranus'], rim('uranus'))
  tag('neptune', ['neptune'], rim('neptune'))
  tag('horizons', ['pluto'], ship('horizons'))
  tag('voyager1', ['voyager'], ship('voyager1'))
  tag('galaxy', ['galaxy'], (o) => o.set(0.42, 0.01, 0.3).applyMatrix4(galaxy.matrixWorld))

  // ---------------------------------------------------------------- Cesium, for the close-up of Earth
  let cesium: {
      canvas: HTMLCanvasElement
      sky: { lon: number; lat: number; r: number; show: number; map: number; sensing: number }
      ready: boolean
      loaded: boolean
      failed: boolean
      opacity: (v: number) => void
      render: (cam: THREE.PerspectiveCamera, still: boolean, close: number) => void
      resize: () => void
      dispose: () => void
    } | null = null,
    cesiumState = mobile || !ctx.models || window.innerWidth < 1000 ? 'off' : 'idle',
    opened = 0
  async function startCesium() {
    cesiumState = 'loading'
    try {
      const { createCesiumEarth } = await import('./cesium-earth')
      if (ctx.cancelled()) return
      cesium = createCesiumEarth({ parent, light, sats, clock, sharp: Math.min(window.devicePixelRatio || 1, 2) })
      cesiumState = 'on'
    } catch (e) {
      console.warn('Cesium is not available, keeping the three.js Earth', e)
      cesiumState = 'off'
    }
  }
  d.onDispose(() => cesium?.dispose())

  // ---------------------------------------------------------------- every frame
  let cz = 0
  let idle = 0,
    sunAge = 9
  const seenP = V(),
    seenQ = new THREE.Quaternion()
  const prev = V(),
    vel = V(),
    w = V(),
    ndc = V(),
    q2 = new THREE.Quaternion(),
    e2 = new THREE.Euler()
  placeStops()
  window.__scene = {
    track,
    get cesium() {
      return cesiumState + (cesium?.ready ? ' ready' : '')
    },
    get loading() {
      return cz > 0 && !!cesium && !cesium.failed && !cesium.loaded
    },
    set hours(h: number) {
      clock.shift = h * 3600000
    },
  } // for trying things out
  d.onDispose(() => {
    delete window.__scene
  })

  d.onUpdate((dt, time) => {
    const t = time
    placeStops()
    const u = track.update(dt)
    fly(u)

    // a slow breath, so a still page is never a still picture
    // (not over the Cesium Earth: a view that stands still there needs no redrawing)
    const breath = 1 - cz
    e2.set(Math.sin(t * 0.21) * 0.006 * breath, Math.sin(t * 0.16) * 0.009 * breath, Math.sin(t * 0.12) * 0.006 * breath)
    camera.quaternion.copy(flyQ).multiply(q2.setFromEuler(e2))
    if (u > IDX.l2) pan(camera) // not over the Cesium Earth: it draws with the plain view
    camera.position.copy(flyP)
    if (dt > 0) vel.copy(flyP).sub(prev).divideScalar(dt)
    prev.copy(flyP)

    const near = Math.round(u)
    for (let i = Math.max(0, near - 1); i <= Math.min(STOPS.length - 1, near + 2); i++) {
      const b = BODIES[STOPS[i].body]
      if (b.map && !b.built) {
        build(STOPS[i].body)
        break
      } // at most one per frame
    }
    // the clipping plane follows the nearest surface
    let gap = 50
    for (const id in nodes) {
      const { object, near: reach } = nodes[id]
      const dist = object.position.distanceTo(camera.position)
      object.visible = dist < reach
      gap = Math.min(gap, dist - BODIES[id].r)
    }
    const clip = clamp(gap * 0.12, 0.004, 0.12)
    if (Math.abs(clip - camera.near) > camera.near * 0.1) {
      camera.near = clip
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    if (scene.fog) scene.fog = null

    sky.position.copy(camera.position)
    sky.userData.fade(1 - smooth(IDX.voyager + 0.35, IDX.galaxy - 0.05, u) * 0.82 + smooth(IDX.galaxy + 0.3, IDX.hole - 0.2, u) * 0.82)
    galaxy.userData.fade(smooth(IDX.voyager + 0.15, IDX.galaxy - 0.1, u) * (1 - smooth(IDX.galaxy + 0.15, IDX.galaxy + 0.6, u)))
    galaxy.rotateY(-dt * 0.012)
    others.position.copy(camera.position)
    others.userData.fade(smooth(IDX.pluto + 0.6, IDX.voyager + 0.5, u) * (1 - smooth(IDX.galaxy + 0.6, IDX.hole, u) * 0.6))
    hole.userData.fade(smooth(IDX.galaxy + 0.35, IDX.hole - 0.15, u))
    if (hole.visible) hole.userData.tick(t, camera)
    streaks.userData.tick(camera, vel)
    nodes.sun.object.userData.tick(t)
    // seen from Earth the Sun is small; it grows to full size on the way there
    nodes.sun.object.scale.setScalar(1 - 0.72 * smooth(140, 380, camera.position.distanceTo(SUN)))
    earth.userData.tick(t)
    if ((sunAge += dt) > 5) {
      sunAge = 0
      daylight.copy(sunDirection(new Date(clock.now()))).multiplyScalar(420)
    }
    spinning.forEach(([o, s]) => {
      o.rotation.y += s * dt
    })
    belt.visible = belt.position.distanceTo(camera.position) < 190
    if (belt.visible)
      belt.children.forEach((im, i) => {
        im.rotation.y += dt * 0.004 * (i + 1)
      })
    lamp.target.position.copy(camera.position)
    lamp.position.copy(SUN).sub(camera.position).normalize().multiplyScalar(40).add(camera.position)

    // spacecraft: only those of the stops around us
    for (const id in SHIPS) {
      const i = IDX[SHIPS[id][0]]
      const on = Math.abs(u - i) < 0.85
      if (on && !ships[id]) buildShip(id)
      const s = ships[id]
      if (!s) continue
      s.g.visible = on
      if (on && !s.still) {
        s.body.rotation.y = Math.sin(t * 0.11 + s.phase) * 0.35
        s.body.rotation.x = Math.sin(t * 0.07 + s.phase) * 0.12
        if (id === 'juno') s.body.rotation.set(0, 0, t * 0.2) // it really spins
      }
    }
    // first screen: the station crosses above the dawn
    const first = STOPS[0]
    iss.visible = u < 0.75
    if (iss.visible) {
      const tall = camera.aspect < 0.9,
        far = 0.34
      const x = (tall ? 0.1 : 0.64) + Math.sin(t * 0.05) * 0.04,
        y = (tall ? 0.56 : 0.44) + Math.sin(t * 0.07) * 0.02
      iss.position
        .set(x * tv * camera.aspect * far, y * tv * far, -far)
        .applyQuaternion(first.q!)
        .add(first.p!)
      iss.scale.setScalar(far * tv * (tall ? 0.55 : 0.8))
      iss.quaternion
        .copy(first.q!)
        .multiply(q2.setFromEuler(e2.set(0.55 + Math.sin(t * 0.05) * 0.12, -0.45 + Math.sin(t * 0.03) * 0.25, 0.22)))
    }

    // satellites
    const around = u < IDX.l2 + 0.9
    if (sats && around) {
      sats.step(mobile ? 6 : 14)
      const arr = cloud!.geometry.attributes.position.array,
        now = Date.now()
      for (let i = 0; i < sats.n; i++) {
        const s = (now - sats.at[i]) / 1000,
          o = i * 3
        for (let k = 0; k < 3; k++) arr[o + k] = sats.ok[i] ? sats.pos[o + k] + sats.vel[o + k] * s : 0
      }
      cloud!.geometry.attributes.position.needsUpdate = true
      const k = smooth(0.15, 0.8, u) * (1 - smooth(IDX.l2 - 0.2, IDX.l2 + 0.7, u))
      cloud!.material.uniforms.k.value = k * (1 - cz) * 0.95
      ;(orbits.children as THREE.Line<THREE.BufferGeometry, THREE.Material>[]).forEach((l) => {
        l.material.opacity = k * 0.42 * (1 - smooth(IDX.asia, IDX.cambodia - 0.3, u))
      })
    }
    if (cloud) cloud.visible = around

    // Cesium takes over near the planet
    const wantC = 1 - smooth(IDX.cambodia + 0.25, IDX.cambodia + 0.62, u)
    if (u < IDX.l2) opened += dt
    if (cesiumState === 'idle' && sats && opened > 1.5) startCesium() // after the first screen has settled
    if (cesium && !cesium.failed) {
      const live = u < IDX.l2
      cz += ((cesium.ready && live ? wantC : 0) - cz) * Math.min(1, dt * 6)
      if (cz < 0.003) cz = 0
      cesium.opacity(cz)
      if (live || cz > 0) {
        const moved = seenP.distanceToSquared(camera.position) > 1e-11 || seenQ.angleTo(camera.quaternion) > 2e-5 || cz < 0.995
        if (moved || window.__filming || ++idle > (cesium.sky.sensing > 0.02 ? 1 : 12)) {
          // still view: a few times a second, for the satellites and late map tiles
          idle = 0
          seenP.copy(camera.position)
          seenQ.copy(camera.quaternion)
          cesium.render(camera, !moved, smooth(IDX.asia + 0.1, IDX.cambodia - 0.15, u))
        }
      }
      earth.children[0].visible = cz < 0.995 // only its air is needed behind the real one
    } else cz = 0

    board.update(dt)
  })

  d.onDispose(disposeCrafts)
  d.onDispose(() => (cesium = null))
  // Behind the loading screen (Background.vue): start the close-up Earth and draw it from a few heights, so that it isn't
  // set up in the middle of a scroll. `at(u)` draws the scene from that place. A slow connection isn't waited for: it
  // carries on loading and takes over when it's ready, as before
  d.api.warm = async (at) => {
    const t0 = performance.now(),
      rest = (ms: number) => new Promise((ok) => setTimeout(ok, ms)),
      over = (ms: number) => ctx.cancelled() || performance.now() - t0 > ms
    if (cesiumState === 'off') return
    while (!sats && !over(1500)) await rest(50)
    if (cesiumState === 'idle' && sats) startCesium()
    while (cesiumState === 'loading' && !over(3500)) await rest(50)
    for (let round = 0; cesium && !cesium.failed && !over(4800) && (round < 3 || !cesium.ready); round++) {
      for (const u of [
        IDX.cambodia + 0.4,
        IDX.cambodia,
        IDX.cambodia - 0.25,
        IDX.cambodia - 0.5,
        IDX.cambodia - 0.75,
        IDX.asia,
        IDX.asia / 2,
        0,
      ]) {
        if (ctx.cancelled() || !cesium) return
        at(u)
        await rest(40)
      }
    }
  }
  return d.api
}
