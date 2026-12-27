// Cyberpunk: a night in an invented neon city, driven by scrolling. In over the bay, down between the towers to a wet
// street market, along the avenue behind a car, up past the billboards, a train, a police chase, a rooftop, a dive into
// the net, and out on a ledge as the sun comes up.
// Signs are our own (textures/signs.webp, Khmer + English). Models: see MODEL-CREDITS.md. Shared parts:
// shared/scene/journey.ts and stage.ts.
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { makeDecor, useEnvironment, dotTexture, rand } from '../shared/scene/kit'
import { pan } from '../../state/tour'
import { pageTrack, cameraPath, labelBoard, smooth } from '../shared/scene/journey'
import { makeCrowd } from '../shared/scene/crowd'
import { timeline, makeSky, makeWater, prop, copies, merge, SIMPLE_NOISE } from '../shared/scene/stage'
import signsUrl from './textures/signs.webp'
import towerUrl from './models/tower.glb?url'
import shipUrl from './models/ship.glb?url'
import ferryUrl from './models/ferry.glb?url'
import noodlesUrl from './models/noodles.glb?url'
import vendingUrl from './models/vending.glb?url'
import bikeUrl from './models/bike.glb?url'
import carUrl from './models/car.glb?url'
import aircarUrl from './models/aircar.glb?url'
import policeUrl from './models/police.glb?url'
import droneUrl from './models/drone.glb?url'
import womanUrl from './models/woman.glb?url'
import tuktukUrl from './models/tuktuk.glb?url'
import samuraiUrl from './models/samurai.glb?url'
import trainUrl from './models/train.glb?url'
import lotusUrl from './models/lotus.glb?url'

import type { CameraStop, CopyPlace, SceneContext, SceneMesh, SceneNode, Walker, WalkerPose } from '../../models';
import { journey, skyKeys, BLOCK, RAIL_Z, RIDE_Z, ROOF, LEDGE, NET } from './journey'

/** A tower's box: its centre, its size and which of the shapes it is. */
type TowerBox = [x: number, y: number, z: number, w: number, h: number, dp: number, shape: string]
interface WallPlace {
  face: number
  z: number
  [size: string]: number
}
/** A car on the avenue: its lane, speed and direction, and where it is now (p, X on the cross street, s on the avenue). */
interface Car {
  c: THREE.Object3D
  x: number
  v: number
  dir: number
  ph: number
  cur: number
  X?: number
  p?: number
  s?: number
}

const PEOPLE = import.meta.glob<string>('./models/people/*.glb', { query: '?url', import: 'default', eager: true })
const WHO = ['man', 'woman', 'punk-m', 'punk-w', 'rain-w', 'street-m', 'street-w', 'android', 'neon-m', 'neon-w']
const KINDS = WHO.map((n) => ({
  url: PEOPLE[`./models/people/${n}.glb`],
  arms: ({ 'street-m': 0, 'street-w': 0.3, 'rain-w': 0.45 } as Record<string, number>)[n] ?? 0.9,
}))
const person = (n: string) => WHO.indexOf(n)

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const H = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}

// the sign sheet: [u, v, w, h, aspect]
const SIGNS: Record<string, number[]> = {
  noodles: [0, 0.5, 0.125, 0.5, 0.25],
  cafe: [0.125, 0.5, 0.125, 0.5, 0.25],
  hotel: [0.25, 0.5, 0.125, 0.5, 0.25],
  parts: [0.375, 0.5, 0.125, 0.5, 0.25],
  night: [0.5, 0.875, 0.5, 0.125, 4],
  arcade: [0.5, 0.75, 0.5, 0.125, 4],
  market: [0.5, 0.625, 0.5, 0.125, 4],
  open: [0.5, 0.5, 0.25, 0.125, 2],
  khopen: [0.75, 0.5, 0.25, 0.125, 2],
  corp: [0, 0.25, 0.5, 0.25, 2],
  hire: [0, 0, 0.5, 0.25, 2],
  drink: [0.5, 0, 0.25, 0.5, 0.5],
  lotus: [0.75, 0, 0.25, 0.5, 0.5],
}

export default async function cyberpunk(ctx: SceneContext) {
  const d = makeDecor(ctx)
  const { camera, scene, renderer, mobile } = ctx
  const light = !ctx.isDark
  ctx.touch?.light({ color: light ? '#3fd8ff' : '#ff4fd8', power: 1.3 }) // neon on wet metal
  const n = (desk: number, mob: number) => (mobile ? mob : desk)
  const root = d.group
  const add = light ? THREE.NormalBlending : THREE.AdditiveBlending
  const time = { value: 0 }

  const saved = { fov: camera.fov, near: camera.near, far: camera.far }
  Object.assign(camera, { fov: 58, near: 0.25, far: 3600 })
  camera.updateProjectionMatrix()
  camera.layers.enable(1)
  d.onDispose(() => {
    camera.layers.disable(1)
    Object.assign(camera, saved)
    camera.rotation.set(0, 0, 0)
    camera.updateProjectionMatrix()
  })
  d.onDispose(useEnvironment(ctx))
  const envWas = scene.environmentIntensity
  scene.environmentIntensity = light ? 0.8 : 0.28
  d.onDispose(() => {
    scene.environmentIntensity = envWas
  })

  // ---------------------------------------------------------------- the ride
  const STOPS = journey()
  const track = pageTrack(STOPS)
  const I = track.index
  // two flights: the city (the net's stops just continue to the next city stop) and the net
  const city = STOPS.map((s) => s as CameraStop)
  for (const id of ['net', 'deep', 'wall'])
    city[I[id]] = { p: id === 'net' ? STOPS[I.plug].p! : STOPS[I.ride].p!, look: id === 'net' ? STOPS[I.plug].look! : STOPS[I.ride].look! }
  const flyCity = cameraPath(city)
  const flyNet = cameraPath([
    { p: [0, -NET, 120], look: [0, -NET, 0] },
    { p: [6, -NET + 3, -60], look: [-4, -NET, -220] },
    { p: [-6, -NET - 2, -300], look: [4, -NET, -460] },
    { p: [0, -NET + 1, -560], look: [0, -NET, -760] },
  ])
  const CUT = [I.plug + 0.55, I.wall + 0.5]

  const day = timeline(skyKeys(I, light))
  const sky = makeSky({ radius: 2600 })
  root.add(sky)
  const fog = new THREE.Fog(0x000000, 60, 900)
  const hemi = new THREE.HemisphereLight(0xb48cff, 0x2a1038, 0.5)
  const key = new THREE.DirectionalLight(0x8fb8ff, 0.6)
  root.add(hemi, key, key.target)
  const dusk = new THREE.Color()

  // ---------------------------------------------------------------- the towers: one box, windows drawn in the shader
  const townMat = new THREE.ShaderMaterial({
    uniforms: {
      time,
      fogColor: { value: fog.color },
      fogNear: { value: 1 },
      fogFar: { value: 900 },
      light: { value: light ? 1 : 0 },
      haze: { value: new THREE.Color() },
    },
    vertexShader: `attribute vec4 seed; varying vec3 vP, vN, vW; varying vec4 vS; varying vec3 vSize; varying float vZ; void main(){ vec4 w = instanceMatrix * vec4(position, 1.); vW = w.xyz; vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vP = position * vSize; vN = normal; vS = seed; vec4 v = modelViewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float time, fogNear, fogFar, light; uniform vec3 fogColor, haze; varying vec3 vP, vN, vW; varying vec4 vS; varying vec3 vSize; varying float vZ; ${SIMPLE_NOISE}
      vec3 neon(float k){ return k < .25 ? vec3(1., .17, .84) : k < .5 ? vec3(0., .90, 1.) : k < .68 ? vec3(1., .78, .25) : k < .84 ? vec3(.55, .36, 1.) : vec3(1., .25, .30); }
      void main(){
        bool top = abs(vN.y) > .5; bool side = abs(vN.x) > .5; float u = side ? vP.z : vP.x, W = side ? vSize.z : vSize.x; float y = vP.y + vSize.y * .5;
        vec3 wall = mix(vec3(.0045, .0045, .0095), vec3(.011, .009, .018), vS.x) * (.7 + .6 * vn(vec3(vW.x, vW.y * .3, vW.z) * .22)); if (light > .5) wall = mix(vec3(.30, .25, .44), vec3(.58, .48, .66), vS.x) * (.85 + .25 * vn(vW * .2));
        vec3 col = wall; vec3 glow = vec3(0.);
        if (!top) {
          // panels and ribs
          float rib = step(.93, fract(u / (6. + 6. * vS.y) + .5)); float floorH = 3.2 + vS.z * .9; float fl = floor(y / floorH); float band = step(.90, fract(y / (floorH * (5. + floor(vS.w * 6.))))); col *= 1. - .35 * rib + .5 * band;
          // windows
          float ww = 1.3 + vS.y * 1.9; vec2 c = vec2(floor(u / ww + 50.), fl + floor(vS.x * 90.)); vec2 f = vec2(fract(u / ww + 50.), fract(y / floorH)); float r = nh(vec3(c, vS.w * 40.));
          float strip = step(.62, vS.z); float open = step(.13, f.x) * step(f.x, .87) * step(.26, f.y) * step(f.y, .80); open = mix(open, step(.34, f.y) * step(f.y, .70), strip * step(.5, nh(vec3(c.y, vS.w, 3.))));
          float busy = .10 + .26 * vS.y * (.4 + 1.2 * vn(vec3(c * .13, vS.w * 9.))); float lit = step(1. - busy, r); lit *= step(.04, nh(vec3(c, floor(time * .25 + r * 40.)))); vec3 wc = r > .94 ? neon(fract(r * 51.)) : mix(vec3(1., .72, .42), vec3(.62, .82, 1.), step(.5, fract(vS.x * 7. + c.y * .013)));
          float far = smoothstep(150., 620., vZ); glow += wc * open * lit * mix(.62, .34, far) * (.12 + .88 * pow(fract(r * 13.), 1.6)) * (.75 + .25 * f.y); // close by: frames, a mullion, blinds half down, somebody at home
          float nearK = 1. - smoothstep(70., 190., vZ);
          if (nearK > 0.) { float r2 = fract(r * 29.), r3 = fract(r * 57.); vec2 q = (f - vec2(.13, .26)) / vec2(.74, .54); // 0..1 inside the pane
            float bars = max(smoothstep(.030, .018, abs(q.x - (r3 < .5 ? .5 : .32))), step(.6, r3) * smoothstep(.045, .025, abs(q.y - .72)));
            float drop = step(.55, r2) * step(1. - fract(r * 91.) * .8, q.y), slats = .30 + .30 * smoothstep(.2, .5, abs(fract(q.y * 13.) - .5));
            float who = step(.86, fract(r * 143.)) * max(step(length(vec2((q.x - .68) * ww * .74, (q.y - .46) * floorH * .54)), .17), step(abs(q.x - .68) * ww, .30) * step(q.y, .38));
            float room = (.62 + .5 * smoothstep(1., .1, length((q - vec2(.5, .95)) * vec2(.8, 1.)))) * mix(1., slats, drop) * (1. - .9 * bars) * (1. - .75 * who);
            glow *= mix(1., mix(1., room, open), nearK);
            float sill = step(.10, f.x) * step(f.x, .90) * (step(.21, f.y) * step(f.y, .26) + .5 * step(.80, f.y) * step(f.y, .83)) * (1. - strip); col += (wall * 1.6 + wc * lit * .010) * sill * nearK;
            col *= 1. - .30 * nearK * step(.985, fract(u / (ww * 2.) + 50.)); // joints of the cladding
          }
          col += light > .5 ? (vec3(.16, .20, .42) - wall * .55) * open * (.55 + .45 * fract(r * 17.)) : (wall * .5 + haze * .02) * open * (1. - lit);
          // neon edges
          float edge = smoothstep(.26, .0, abs(abs(u) - W * .5 + .35)); glow += neon(vS.w) * edge * step(.55, vS.x) * 1.0; float ring = smoothstep(.5, 0., abs(mod(y, vSize.y * .5) - vSize.y * .5 + 2.)); glow += neon(fract(vS.w + .3)) * ring * step(.7, vS.y) * 1.0;
          // street level: shop fronts
          if (vW.y < 7.) {
            float s = floor(u / 7. + 20.), fu = fract(u / 7. + 20.), q = nh(vec3(s, vS.x * 30., 5.)), k = nh(vec3(s, vS.y * 17., 9.)); vec3 sc = neon(q), warm = mix(sc, vec3(1., .66, .38), .55);
            float front = step(.05, fu) * step(fu, .95) * step(.35, y) * step(y, 4.6), frame = step(.985, max(abs(fract(fu * 3.) - .5) * 2., 0.)) + step(4.45, y); vec3 in0 = vec3(0.);
            if (k < .22) in0 = vec3(.05, .05, .07) * (.6 + .4 * step(.5, fract(y * 3.2))); // shutters down
            else if (k < .62) { // shelves of goods behind glass
              vec2 g = vec2(fu * 16., y * 1.7), c = floor(g), f = fract(g); float h = nh(vec3(c, s)); float item = step(.12, f.x) * step(f.x, .86) * step(.08, f.y) * step(f.y, .25 + .55 * h); in0 = warm * .16 + item * mix(neon(fract(h * 7.)), vec3(1., .85, .7), .35) * (.25 + .5 * h) + warm * .5 * step(.93, f.y);
            } else if (k < .85) { // a bar: lamps hanging in the warm dark, people inside
              float lamp = smoothstep(.16, .0, length(vec2((fract(fu * 5.) - .5) * 1.4, y - 3.5))); float head = smoothstep(.02, .0, length(vec2((fract(fu * 6. + s) - .5) * 1.15, (y - 1.75) * .9)) - .16) + step(abs(fract(fu * 6. + s) - .5), .2) * step(y, 1.6) * step(.3, nh(vec3(floor(fu * 6. + s), s, 1.))); in0 = warm * (.34 - .05 * y) + lamp * vec3(1., .8, .5) * 1.4; in0 *= 1. - .85 * clamp(head, 0., 1.) * step(y, 2.1);
            } else in0 = mix(vec3(.75, .9, 1.), sc, .25) * (.34 + .1 * step(.5, fract(fu * 2.))) * (1. - .55 * step(abs(fu - .5), .012)); // a bright clinic
            in0 = mix(in0, vec3(.015), clamp(frame, 0., 1.)); glow += front * in0 * .95; col *= mix(1., .35, front);
            glow += sc * step(4.9, y) * step(y, 5.7) * step(.05, fu) * step(fu, .95) * (k < .22 ? .12 : .85);
          }
        } else { col *= 1.4; vec2 g = abs(fract(vP.xz / 9.) - .5); col += wall * step(.46, max(g.x, g.y)); }
        // the glow of the streets climbs the walls
        float low = exp(-max(vW.y, 0.) * .022); col += haze * low * (light > .5 ? .12 : .055) * (top ? .3 : 1.);
        col += glow * (light > .5 ? .34 : 1.3);
        float fk = smoothstep(fogNear, fogFar, vZ); fk = max(fk, .30 * low * smoothstep(60., 400., vZ)); col = mix(col, fogColor + haze * low * .06, fk); col += glow * fk * .10 * (1. - smoothstep(fogFar, fogFar * 1.6, vZ));
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }`,
  })
  const MODELS: CopyPlace[] = [
    { p: [-169, 0, 256], r: 0.4 },
    { p: [169, 0, 270], s: 0.9, r: 2 },
    { p: [-105, 0, -448], s: 0.95, r: 1.57 },
    { p: [105, 0, -320], s: 0.8 },
    { p: [-233, 0, 128], s: 1.1, r: 1 },
    { p: [169, 0, -832], s: 0.9 },
    { p: [-169, 0, LEDGE - 120], s: 0.7 },
    { p: [105, 0, LEDGE - 240], s: 0.8, r: 2 },
  ]
  const boxes: TowerBox[] = [],
    walls = new Map<string, WallPlace>() // walls: the buildings along the avenue, to hang signs on
  let town
  const tower = (x: number, z: number, w: number, dp: number, h: number, y = 0, shape = 'box') =>
    boxes.push([x, y + h / 2, z, w, h, dp, shape])
  const rings = [],
    decks = [] // balconies: rings round the round towers, stacked decks up the square ones
  {
    const taken = [[-109, 208, 60], [109, 160, 56], ...MODELS.map(({ p, s = 1 }) => [p[0], p[2], 40 * s])] // the giants and the modelled towers
    for (let i = -11; i <= 11; i++)
      for (let k = -30; k <= 5; k++) {
        if (i === 0) continue // the avenue
        const x = i * BLOCK - Math.sign(i) * 23,
          z = k * BLOCK,
          r = H(i, k)
        if (z < LEDGE - 40 && Math.abs(i) < 2) continue // the view from the ledge
        if (taken.some(([tx, tz, d]) => Math.abs(x - tx) < d && Math.abs(z - tz) < d)) continue
        const centre = Math.exp(-((i / 6) ** 2) - ((k + 5) / 11) ** 2),
          side = Math.abs(i) === 1
        let h = 26 + r * 60 + centre * (60 + 150 * H(k, i + 3)) * (r > 0.25 ? 1 : 0.4)
        if (z < LEDGE) h = 40 + r * 110 + (H(k, i + 7) > 0.78 && Math.abs(i) > 2 ? 90 : 0)
        if (side && k >= 3) h = 62 + r * 24 // low at the mouth of the avenue, so the giants' screens show
        const roof = i === 1 && k === -9 // the samurai's
        if (roof) h = ROOF[1]
        const w = roof ? 46 : 38 + r * 8,
          dp = roof ? 46 : k === -11 || k === -12 ? 36 : 40 + H(k, i) * 8
        // away from the avenue, not all boxes: round towers, eight-sided ones, some narrowing as they rise
        const q = H(i * 3 + 1, k * 7 + 2),
          shape = side || roof || z < LEDGE ? 'box' : q < 0.3 ? 'round' : q < 0.45 ? 'oct' : q < 0.56 ? 'taper' : 'box'
        const ww = shape === 'box' ? w : Math.min(w, dp),
          dd = shape === 'box' ? dp : ww
        tower(x, z, ww, dd, h, 0, shape)
        if (side) walls.set(`${i},${k}`, { x, z, w, dp, h, face: Math.abs(x) - w / 2 })
        if (roof) {
          tower(x + 8, z - 5, 22, 28, 34, h)
          continue
        }
        if (shape === 'round' || shape === 'oct') {
          for (let y = 10 + H(k, i) * 6; y < h - 4; y += 7 + Math.floor(H(i, k + 5) * 3) * 3)
            rings.push([x, y, z, ww * 1.1, shape === 'oct' ? 8 : 40, H(i, k + y) > 0.5 ? 1 : 0])
          if (h > 70) tower(x, z, ww * 0.6, ww * 0.6, h * 0.16, h, shape)
          continue
        }
        if (shape === 'box' && !side && H(i + 9, k) > 0.45) {
          const toward = -Math.sign(x),
            fx = x + toward * (w / 2),
            span = dp * (0.35 + H(k, i + 2) * 0.3),
            zc = z + (H(i, k + 4) - 0.5) * (dp - span) * 0.8
          for (let y = 6; y < Math.min(h - 4, 90); y += 3.6) decks.push([fx, y, zc, toward, span, H(i, k) > 0.5 ? 1 : 0])
        }
        if (h > 80) {
          // set-backs, crowns and bridges make them less like boxes
          tower(x + (r - 0.5) * 10, z, w * 0.66, dp * 0.66, h * 0.22, h, shape === 'taper' ? 'taper' : 'box')
          if (r > 0.5) tower(x, z, w * 0.2, dp * 0.2, h * 0.22, h * 1.2, r > 0.75 ? 'round' : 'box')
          if (r > 0.3 && !side) tower(x - Math.sign(i) * (w * 0.5 + 2), z + (H(k, 9) - 0.5) * 20, 6, 12, h * 0.7)
        }
      }
    // two giants at the mouth of the avenue
    tower(-109, 208, 74, 74, 250)
    tower(-109, 208, 50, 50, 44, 250)
    tower(109, 160, 66, 66, 292)
    tower(109, 160, 40, 40, 50, 292)
    // the ledge of the last scene
    tower(0, LEDGE + 30, 44, 60, 205)
    tower(13, LEDGE + 44, 10, 10, 12, 205)
  }
  {
    town = new THREE.Group() // hidden in the net
    root.add(town)
    // one instanced mesh per shape; the round ones measure their windows round the wall (see roundMat)
    const roundMat = new THREE.ShaderMaterial({
      uniforms: townMat.uniforms,
      vertexShader: townMat.vertexShader,
      fragmentShader: townMat.fragmentShader.replace(
        'bool top = abs(vN.y) > .5; bool side = abs(vN.x) > .5; float u = side ? vP.z : vP.x, W = side ? vSize.z : vSize.x;',
        'bool top = abs(vN.y) > .5; bool side = false; vec2 pq = vP.xz / vSize.xz; float u = atan(pq.y, pq.x) * .5 * vSize.x + 50., W = 1e5;',
      ),
    })
    const GEO = {
      box: [new THREE.BoxGeometry(1, 1, 1), townMat],
      round: [new THREE.CylinderGeometry(0.5, 0.5, 1, 40), roundMat],
      oct: [new THREE.CylinderGeometry(0.5, 0.5, 1, 8).rotateY(Math.PI / 8), roundMat],
      taper: [new THREE.CylinderGeometry(0.36, 0.5, 1, 4).rotateY(Math.PI / 4).scale(1.41, 1, 1.41), roundMat],
    }
    const o = new THREE.Object3D()
    for (const [shape, [geo, mat]] of Object.entries(GEO) as unknown as [string, [THREE.BufferGeometry, THREE.Material]][]) {
      const list = boxes.filter((b) => (b[6] || 'box') === shape)
      if (!list.length) continue
      const im = new THREE.InstancedMesh(geo, mat, list.length),
        seed = new Float32Array(list.length * 4)
      list.forEach(([x, y, z, w, h, dp], i) => {
        o.position.set(x, y, z)
        o.scale.set(w, h, dp)
        o.updateMatrix()
        im.setMatrixAt(i, o.matrix)
        const j = boxes.indexOf(list[i])
        seed.set([H(j, 1), H(j, 2), H(j, 3), H(j, 4)], i * 4)
      })
      geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4))
      im.frustumCulled = false
      town.add(im)
    }
    // the balconies: flat rings with a line of neon round the edge; decks stacked up a face, each lit along its rail
    const slab = new THREE.MeshStandardMaterial({ color: light ? 0x7c6e96 : 0x15111d, roughness: 0.6, metalness: 0.5 })
    const neonA = new THREE.MeshBasicMaterial({ color: light ? 0x00a8d8 : 0x3fe8ff, toneMapped: false }),
      neonB = new THREE.MeshBasicMaterial({ color: light ? 0xc0209a : 0xff4fd8, toneMapped: false })
    for (const seg of [8, 40])
      for (const c of [0, 1]) {
        const list = rings.filter((r) => r[4] === seg && r[5] === c)
        if (!list.length) continue
        const disc = new THREE.InstancedMesh(
            new THREE.CylinderGeometry(0.5, 0.5, 0.5, seg).rotateY(seg === 8 ? Math.PI / 8 : 0),
            slab,
            list.length,
          ),
          rim = new THREE.InstancedMesh(
            new THREE.CylinderGeometry(0.5, 0.5, 0.34, seg, 1, true).rotateY(seg === 8 ? Math.PI / 8 : 0),
            c ? neonB : neonA,
            list.length,
          )
        list.forEach(([x, y, z, d], i) => {
          o.position.set(x, y, z)
          o.scale.set(d, 1, d)
          o.updateMatrix()
          disc.setMatrixAt(i, o.matrix)
          o.position.y = y + 0.32
          o.scale.set(d * 1.005, 1, d * 1.005)
          o.updateMatrix()
          rim.setMatrixAt(i, o.matrix)
        })
        for (const m of [disc, rim]) {
          m.frustumCulled = false
          town.add(m)
        }
      }
    for (const c of [0, 1]) {
      const list = decks.filter((r) => r[5] === c)
      if (!list.length) continue
      const deck = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.3, 1).translate(0, 0, 0.5).scale(1, 1, 2.2), slab, list.length),
        rail = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.12, 0.12).translate(0, 1, 2.2), c ? neonB : neonA, list.length),
        glass = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.05).translate(0, 0.5, 2.18), slab, list.length)
      list.forEach(([x, y, z, toward, span], i) => {
        o.position.set(x, y, z)
        o.rotation.set(0, toward > 0 ? Math.PI / 2 : -Math.PI / 2, 0)
        o.scale.set(span, 1, 1)
        o.updateMatrix()
        deck.setMatrixAt(i, o.matrix)
        rail.setMatrixAt(i, o.matrix)
        glass.setMatrixAt(i, o.matrix)
      })
      o.rotation.set(0, 0, 0)
      for (const m of [deck, rail, glass]) {
        m.frustumCulled = false
        town.add(m)
      }
    }
  }
  // ---------------------------------------------------------------- ground and water
  {
    const g = new THREE.Mesh(
      new THREE.PlaneGeometry(3400, 3000).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: light ? 0xb9aed2 : 0x0b0812 }),
    )
    g.position.set(0, -0.06, -1120)
    root.add(g)
  }
  const street = makeWater(new THREE.PlaneGeometry(46, 620), {
    color: light ? 0xa99cc6 : 0x08070d,
    ripple: 0.01,
    strength: light ? 0.8 : 1.5,
    scale: 0.9,
    speed: 0.8,
    rough: 1,
    puddles: true,
    size: n(900, 420),
  })
  street.rotation.x = -Math.PI / 2
  street.position.set(0, 0.02, 30)
  const crossStreet = makeWater(new THREE.PlaneGeometry(620, 34), {
    color: light ? 0xa99cc6 : 0x08070d,
    ripple: 0.01,
    strength: light ? 0.8 : 1.5,
    scale: 0.9,
    speed: 0.8,
    rough: 1,
    puddles: true,
    size: n(900, 420),
  })
  crossStreet.rotation.x = -Math.PI / 2
  crossStreet.position.set(-90, 0.02, RIDE_Z)
  root.add(crossStreet)
  {
    // paint on the asphalt: lane dashes and two crossings
    const marks = []
    for (let z = -260; z < 320; z += 9) if (Math.abs(z - 96) > 8) marks.push([0, z, 0.22, 3.6])
    for (let x = -380; x < 200; x += 9) if (Math.abs(x + 201) > 8 && Math.abs(x) > 20) marks.push([x, RIDE_Z, 3.6, 0.22])
    for (let i = -8; i <= 8; i++) {
      marks.push([i * 1.5, 96, 0.8, 6])
      if (Math.abs(i) < 7) marks.push([-201, RIDE_Z + i * 1.5, 6, 0.8])
    }
    const im = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: light ? 0xf4ecff : 0x4a4560, transparent: true, opacity: 0.55, depthWrite: false }),
        marks.length,
      ),
      o = new THREE.Object3D()
    marks.forEach(([x, z, w, l], i) => {
      o.position.set(x, 0.04, z)
      o.scale.set(w, 1, l)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    })
    im.frustumCulled = false
    root.add(im)
  }
  // raised pavements along the avenue and the cross street, wet and edged with a low line of light, so people keep off
  // the road; and at both zebras a set of lights: people cross on their turn while the cars wait at the line
  const SIG = 26,
    sigQ = (t: number) => ((t % SIG) + SIG) % SIG,
    carsGo = (t: number) => sigQ(t) >= 14 // people walk 0-13; amber 24-26
  const sigMats: Record<string, THREE.MeshBasicMaterial> = {
    r: new THREE.MeshBasicMaterial({ toneMapped: false }),
    y: new THREE.MeshBasicMaterial({ toneMapped: false }),
    g: new THREE.MeshBasicMaterial({ toneMapped: false }),
    wr: new THREE.MeshBasicMaterial({ toneMapped: false }),
    wg: new THREE.MeshBasicMaterial({ toneMapped: false }),
  }
  {
    const pave = new THREE.MeshStandardMaterial({
      color: light ? 0x9c90b8 : 0x16121e,
      roughness: 0.32,
      metalness: 0.45,
      envMapIntensity: 1.4,
    })
    pave.onBeforeCompile = (s) => {
      // paving slabs, worn unevenly, with the rain standing in the low ones
      s.vertexShader = `varying vec3 vPave;\n${s.vertexShader}`.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPave = (modelMatrix * vec4(position, 1.)).xyz;',
      )
      s.fragmentShader = `varying vec3 vPave; ${SIMPLE_NOISE}\n${s.fragmentShader}`
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 pq = vPave.xz / 1.5; pq.x += .5 * mod(floor(pq.y), 2.); vec2 pf = abs(fract(pq) - .5), pw = fwidth(pq); float pj = smoothstep(.5 - .02 - max(pw.x, pw.y), .5 - .008, max(pf.x, pf.y)) * smoothstep(.6, .15, max(pw.x, pw.y));
          float slabTone = nh(vec3(floor(pq), 3.)), pool = smoothstep(.45, .75, vn(vec3(vPave.xz * .32, 2.)) * .75 + vn(vec3(vPave.xz * 1.1, 5.)) * .25);
          diffuseColor.rgb *= (.78 + .5 * slabTone) * (1. - .6 * pj) * mix(1.25, .8, pool);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n roughnessFactor = mix(.52 + .16 * slabTone + .2 * pj, .10, pool);',
        )
    }
    const kerbM = new THREE.MeshBasicMaterial({ color: light ? 0x7a5ad0 : 0x5a3a9a, toneMapped: false })
    const geos: THREE.BoxGeometry[] = [],
      kerbs = []
    const slab = (x0: number, x1: number, z0: number, z1: number) => {
      geos.push(new THREE.BoxGeometry(x1 - x0, 0.18, z1 - z0).translate((x0 + x1) / 2, 0.09, (z0 + z1) / 2))
    }
    for (let k = -4; k <= 5; k++) {
      const z0 = Math.max(-280, k * BLOCK - 22),
        z1 = Math.min(330, k * BLOCK + 22)
      if (z1 <= z0) continue
      for (const sd of [-1, 1]) {
        slab(sd > 0 ? 8 : -24, sd > 0 ? 24 : -8, z0, z1)
        kerbs.push(new THREE.BoxGeometry(0.14, 0.06, z1 - z0).translate(sd * 8.02, 0.19, (z0 + z1) / 2))
      }
    }
    for (const [x0, x1] of [
      [-390, -209],
      [-193, -23],
      [23, 210],
    ])
      for (const sd of [-1, 1]) {
        slab(x0, x1, sd > 0 ? RIDE_Z + 7 : RIDE_Z - 15, sd > 0 ? RIDE_Z + 15 : RIDE_Z - 7)
        kerbs.push(new THREE.BoxGeometry(x1 - x0, 0.06, 0.14).translate((x0 + x1) / 2, 0.19, RIDE_Z + sd * 7.02))
      }
    root.add(new THREE.Mesh(merge(geos), pave), new THREE.Mesh(merge(kerbs), kerbM))
    // the lights: [x, z, facing (radians), across: which way the people's lamps look]
    const metal = new THREE.MeshStandardMaterial({ color: light ? 0x8d82a8 : 0x1c1826, metalness: 0.8, roughness: 0.4 })
    const Q = Math.PI / 2 // (L is defined further down)
    for (const [x, z, ry, wy] of [
      [8.8, 102, 0, -Q],
      [-8.8, 90, Math.PI, Q],
      [-207, RIDE_Z + 7.6, -Q, Math.PI],
      [-195, RIDE_Z - 7.6, Q, 0],
    ]) {
      const g = new THREE.Group()
      g.position.set(x, 0.18, z)
      root.add(g)
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 6.2, 8).translate(0, 3.1, 0), metal)
      g.add(pole)
      const head = new THREE.Group()
      head.rotation.y = ry
      head.position.y = 5.4
      g.add(head)
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.9, 0.45), metal)
      head.add(box)
      ;['r', 'y', 'g'].forEach((c, i) => {
        const l = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), sigMats[c])
        l.position.set(0, 0.6 - i * 0.6, 0.24)
        head.add(l)
      })
      const ped = new THREE.Group()
      ped.rotation.y = wy
      ped.position.y = 2.8
      g.add(ped)
      ped.add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 0.3), metal))
      for (const [c, y] of [
        ['wr', 0.22],
        ['wg', -0.22],
      ] as [string, number][]) {
        const l = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), sigMats[c])
        l.position.set(0, y, 0.16)
        ped.add(l)
      }
    }
  }
  const bay = makeWater(new THREE.PlaneGeometry(2600, 1100), {
    color: light ? 0xc3b4e0 : 0x020106,
    ripple: 0.05,
    strength: light ? 0.8 : 1.3,
    scale: 0.05,
    speed: 0.9,
    rough: 1.6,
    size: n(900, 420),
    dim: 0.95,
  })
  bay.rotation.x = -Math.PI / 2
  bay.position.set(0, -7, 900) // the city stands above the bay on its sea wall
  {
    // the waterfront, end to end: a promenade with a lit railing, neon lamps and benches, the sea wall under it, and a strip of beach at its foot
    const W = 3400
    const concrete = new THREE.MeshStandardMaterial({ color: light ? 0xa49cba : 0x1c1826, roughness: 0.85, metalness: 0.1 })
    const deck = new THREE.MeshStandardMaterial({
      color: light ? 0xb8aecc : 0x2a2434,
      roughness: 0.5,
      metalness: 0.3,
      envMapIntensity: 1.2,
    })
    const sand = new THREE.MeshStandardMaterial({ color: light ? 0xcdbcc0 : 0x3a3040, roughness: 0.95 })
    const neonA = new THREE.MeshBasicMaterial({ color: light ? 0x00a8d8 : 0x3fe8ff, toneMapped: false }),
      neonB = new THREE.MeshBasicMaterial({ color: light ? 0xc0209a : 0xff4fd8, toneMapped: false })
    const box = (
      w: number,
      h: number,
      dp: number,
      x: number,
      y: number,
      z: number,
      m: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial,
    ) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dp), m)
      b.position.set(x, y, z)
      b.receiveShadow = true
      root.add(b)
      return b
    }
    const row = (step: number, fn: (x: number) => void) => {
      for (let x = -W / 2 + step / 2; x < W / 2; x += step) fn(x)
    }
    box(W, 0.3, 20, 0, -0.1, 389, deck) // the promenade
    box(W, 7, 3, 0, -3.4, 400, concrete) // the sea wall
    row(14, (x) => box(0.5, 6.8, 0.5, x, -3.4, 401.7, concrete)) // its buttresses
    const sl = new THREE.Mesh(new THREE.PlaneGeometry(W, 26).rotateX(-Math.PI / 2 + Math.atan2(1.6, 26)), sand)
    sl.position.set(0, -7, 414.5)
    sl.receiveShadow = true
    root.add(sl) // sand into the water
    box(W, 0.08, 0.08, 0, 1.1, 398.4, concrete)
    box(W, 0.14, 0.14, 0, 1.18, 398.4, neonA) // the railing and its line of light
    row(3, (x) => box(0.05, 1.1, 0.05, x, 0.55, 398.4, concrete))
    let i = 0
    row(30, (x) => {
      box(0.3, 9, 0.3, x, 4.5, 396.5, concrete)
      box(0.5, 2.6, 0.5, x, 8.4, 396.5, i++ % 2 ? neonB : neonA)
    }) // lamps
    row(60, (x) => {
      box(2.2, 0.12, 0.6, x, 0.5, 392, deck)
      box(2.2, 0.5, 0.1, x, 0.8, 391.7, deck)
    }) // benches
    box(W, 0.3, 0.2, 0, 0.05, 401.6, neonB) // a line of light along the top of the wall, and one just above the sand
    box(W, 0.2, 0.2, 0, -5.6, 401.6, neonA)
  }

  root.add(street, bay)

  // ---------------------------------------------------------------- signs and screens
  const tl = new THREE.TextureLoader()
  const sheet = await tl.loadAsync(signsUrl)
  if (ctx.cancelled()) return d.api
  sheet.colorSpace = THREE.SRGBColorSpace
  sheet.anisotropy = 8
  d.onDispose(() => sheet.dispose())
  const signMat = (id: string, power = 1.5, kind = 0) =>
    new THREE.ShaderMaterial({
      uniforms: {
        map: { value: sheet },
        time,
        rect: { value: new THREE.Vector4(...SIGNS[id].slice(0, 4)) },
        power: { value: power },
        ph: { value: rand(0, 40) },
        kind: { value: kind },
        fogColor: { value: fog.color },
        far: { value: 900 },
      },
      side: THREE.DoubleSide,
      transparent: kind === 2,
      depthWrite: kind !== 2,
      blending: kind === 2 ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader:
        'varying vec2 vUv; varying float vZ; void main(){ vUv = uv; vec4 v = modelViewMatrix * vec4(position, 1.); vZ = -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader: `uniform sampler2D map; uniform vec4 rect; uniform vec3 fogColor; uniform float time, power, ph, kind, far; varying vec2 vUv; varying float vZ; float h1(float n){ return fract(sin(n * 91.7) * 4375.5); }
      void main(){ vec2 q = vUv; float g = step(.985, h1(floor(time * 9. + ph))); q.x += g * (h1(floor(q.y * 14.) + floor(time * 20.)) - .5) * .06; if (!gl_FrontFacing) q.x = 1. - q.x; vec2 p = rect.xy + clamp(q, .002, .998) * rect.zw; vec3 c = vec3(texture2D(map, p + vec2(g * .006, 0.)).r, texture2D(map, p).g, texture2D(map, p - vec2(g * .006, 0.)).b);
        float fl = h1(floor(time * 13. + ph)) > .97 && kind < .5 ? .45 : 1.; c *= power * .72 * fl * (.92 + .08 * sin(vUv.y * 900.)); c = mix(c, fogColor, smoothstep(far * .4, far * 1.5, vZ) * .85); gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
    })
  const frameMat = new THREE.MeshStandardMaterial({ color: light ? 0x8d82a8 : 0x15121c, metalness: 0.8, roughness: 0.45 })
  const signs = []
  const sign = (id: string, x: number, y: number, z: number, h: number, ry = 0, power?: number, kind?: number) => {
    const w = h * SIGNS[id][4]
    const g = new THREE.Group()
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), signMat(id, power, kind))
    face.position.z = 0.22
    g.add(face)
    if (kind !== 2) g.add(new THREE.Mesh(new THREE.BoxGeometry(w + h * 0.04, h * 1.03, 0.4), frameMat))
    g.position.set(x, y, z)
    g.rotation.y = ry
    root.add(g)
    signs.push([id, x, y, z, w, h, ry])
    return g
  }
  const L = Math.PI / 2 // facing +x (left side of the avenue), -L faces -x
  // every sign is fitted to the wall it hangs on, so none is cut by a corner
  const hang = (id: string, side: number, k: number, dz: number, y: number, h: number) => {
    // a tall sign standing out over the pavement, facing whoever comes down
    const b = walls.get(`${side},${k}`),
      w = h * SIGNS[id][4]
    if (b) sign(id, side * (b.face - w / 2 - 0.5), y, b.z + dz, h, 0, 1.5)
  }
  const mount = (id: string, side: number, k: number, y: number, h: number, power = 1.1, kind = 1, dz = 0) => {
    // a screen flat on the wall, facing the avenue
    const b = walls.get(`${side},${k}`)
    if (!b) return
    h = Math.min(h, (b.dp * 0.9) / SIGNS[id][4], b.h * 0.8)
    y = Math.max(h / 2 + 8, Math.min(y, b.h - h / 2 - 2))
    sign(id, side * (b.face - 0.45), y, b.z + dz, h, -side * L, power, kind)
  }
  for (const a of [
    ['noodles', -1, 2, 13, 8.6, 13],
    ['hotel', -1, 2, -15, 17, 18],
    ['cafe', 1, 2, 12, 8, 11],
    ['parts', 1, 2, -13, 9, 13],
    ['parts', -1, 1, 12, 9, 13],
    ['cafe', -1, 1, -13, 10, 14],
    ['hotel', 1, 1, 13, 15, 19],
    ['hotel', -1, 0, 12, 16, 20],
    ['noodles', 1, 0, 14, 9, 13],
    ['noodles', -1, -1, 10, 12, 15],
    ['cafe', 1, -1, 13, 11, 14],
    ['parts', 1, -1, -12, 13, 16],
    ['hotel', -1, -2, 8, 18, 22],
  ] as [string, number, number, number, number, number][])
    hang(...a)
  mount('arcade', 1, 1, 11, 4.4, 1.5, 0, -6)
  mount('khopen', 1, 2, 10, 2.6, 1.4, 0)
  mount('open', -1, 1, 10, 2.6, 1.4, 0)
  mount('night', 1, 0, 15, 4.6, 1.5, 0, -5)
  mount('arcade', -1, 0, 13, 5, 1.5, 0, -6)
  sign('market', 0, 13.6, 96, 5.4, 0, 1.6)
  sign('night', 0, 24, 32, 6.4, 0, 1.6)
  for (const [z, y] of [
    [96, 16.9],
    [32, 28],
  ]) {
    for (const x of [-15.6, 15.6]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, y + 0.3, 8), frameMat)
      p.position.set(x, y / 2, z)
      root.add(p)
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(32, 0.5, 0.5), frameMat)
    bar.position.set(0, y, z)
    root.add(bar)
  }
  // the big screens: on the giants, on the fronts by the water, then down the avenue
  sign('corp', -109 + 37.5, 150, 208, 34, L, 0.8, 1)
  sign('drink', 109 - 33.5, 128, 160, 62, -L, 0.7, 1)
  for (const [id, side, y, h] of [
    ['hire', 1, 48, 18],
    ['lotus', -1, 36, 42],
  ] as [string, number, number, number][]) {
    const b = walls.get(`${side},5`)
    if (b) sign(id, b.x, y, b.z + b.dp / 2 + 0.45, h, 0, 1.1, 1)
  }
  mount('hire', -1, -3, 88, 20)
  mount('lotus', 1, -3, 84, 38)
  mount('corp', -1, -4, 122, 20)
  mount('drink', 1, -4, 70, 36)
  sign('corp', 0, 150, -668, 15, 0, 1.1, 1)
  const ids = Object.keys(SIGNS)
  for (let k = 1, i = 0; k >= -10; k--)
    for (const side of [1, -1]) {
      // and more, higher up
      if (k === -9 && side === 1) continue
      for (const y of k > -2 ? [46] : [40, 104])
        if (H(k, side + y) > (mobile ? 0.6 : 0.3) && !([-3, -4].includes(k) && y > 60))
          mount(ids[(i += 5) % ids.length], side, k, y + H(side, k) * 16, 9 + H(k, side) * 12, 1.2)
    }
  // the cross street: signs standing out from both walls, boards over the shops, two spans overhead
  const across = (id: string, x: number, side: number, y: number, h: number) =>
    sign(id, x, y, RIDE_Z + side * (13.4 - (h * SIGNS[id][4]) / 2), h, -L, 1.4)
  for (const a of [
    ['hotel', -246, 1, 12, 17],
    ['noodles', -222, -1, 8.4, 12],
    ['cafe', -182, 1, 8.4, 12],
    ['parts', -158, -1, 9, 13],
    ['noodles', -118, 1, 8.4, 12],
    ['hotel', -92, -1, 13, 18],
    ['cafe', -52, -1, 8.4, 12],
    ['parts', -30, 1, 9, 13],
    ['hotel', 30, -1, 13, 18],
    ['noodles', 54, 1, 9, 13],
    ['cafe', 94, -1, 9, 13],
    ['hotel', 118, 1, 13, 18],
    ['lotus', -168, 1, 30, 14],
    ['drink', -105, -1, 32, 14],
    ['lotus', -40, 1, 32, 14],
    ['drink', 41, 1, 32, 14],
    ['hotel', -233, -1, 34, 20],
    ['parts', 105, -1, 34, 18],
  ] as [string, number, number, number, number][])
    across(...a)
  for (const [id, x, side, y, h] of [
    ['arcade', -235, -1, 10, 4.4],
    ['night', -170, -1, 17, 4.6],
    ['market', -106, 1, 20, 4.6],
    ['arcade', -42, -1, 18, 4.6],
    ['hire', -233, 1, 30, 11],
    ['corp', -105, 1, 34, 11],
    ['corp', -169, -1, 34, 11],
    ['night', 41, 1, 18, 4.6],
    ['khopen', -105, -1, 9, 2.6],
    ['open', -169, 1, 9, 2.6],
  ] as [string, number, number, number, number][])
    sign(id, x, y, RIDE_Z + side * 13.5, h, side > 0 ? Math.PI : 0, 1.3, 1)
  for (const [id, x, y] of [
    ['market', -201, 13.6],
    ['night', -73, 15.5],
  ] as [string, number, number][]) {
    sign(id, x, y, RIDE_Z, 5.2, -L, 1.6)
    for (const q of [-12.4, 12.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, y + 3.2, 8), frameMat)
      p.position.set(x, (y + 3.2) / 2, RIDE_Z + q)
      root.add(p)
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 25.4), frameMat)
    bar.position.set(x, y + 3.1, RIDE_Z)
    root.add(bar)
  }

  // neon lights on the street
  const bulbs: THREE.PointLight[] = []
  const bulb = (c: number, x: number, y: number, z: number, p: number, r: number) => {
    const l = new THREE.PointLight(c, light ? p * 0.25 : p, r, 1.6)
    l.position.set(x, y, z)
    l.userData = { p: l.intensity, ph: rand(0, 9), home: z > -100 ? l.position.clone() : null }
    root.add(l)
    bulbs.push(l)
  }
  bulb(0xff2bd6, -8, 7, 136, 300, 46)
  bulb(0x00e5ff, 10, 7, 142, 340, 46)
  bulb(0xff8a3c, -7.5, 4, 121, 220, 24)
  bulb(0xff3b4e, 8, 9, 70, 320, 44)
  bulb(0x00e5ff, -8, 9, 20, 360, 60)
  bulb(0xff2bd6, 6, 9, -70, 360, 70)

  // ---------------------------------------------------------------- holograms
  const holoMat = (color: number, k = 1) =>
    new THREE.ShaderMaterial({
      uniforms: { time, color: { value: new THREE.Color(color) }, k: { value: k }, map: { value: null }, light: { value: light ? 1 : 0 } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: add,
      vertexShader:
        'uniform float time; varying vec3 vN, vV, vW; varying vec2 vUv; float h1(float n){ return fract(sin(n * 91.7) * 4375.5); } void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); float g = step(.97, h1(floor(time * 7.))) * (h1(floor(w.y * .25) + floor(time * 15.)) - .5); w.x += g * 5.; vW = w.xyz; vec4 v = viewMatrix * w; vV = normalize(-v.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * v; }',
      fragmentShader:
        'uniform float time, k, light; uniform vec3 color; uniform sampler2D map; varying vec3 vN, vV, vW; varying vec2 vUv; void main(){ float rim = pow(clamp(1. - abs(dot(normalize(vN), vV)), 0., 1.), 1.6); float line = .55 + .45 * sin(vW.y * 5. - time * 9.); float roll = smoothstep(.0, .06, abs(fract(vW.y * .012 - time * .09) - .5)); float t = dot(texture2D(map, vUv).rgb, vec3(.333)); float a = (.14 + rim * .95 + t * .55) * line * (.55 + .45 * roll) * k; gl_FragColor = vec4(mix(color * (1. + rim), color * .8, light), a * (light > .5 ? .8 : 1.)); }',
    })
  const asHolo = (m: THREE.Object3D, color: number, k: number) => {
    m.traverse((o: SceneNode) => {
      if (o.isMesh) {
        const map = o.material.map
        o.material = holoMat(color, k) as unknown as THREE.MeshStandardMaterial
        ;(o.material as unknown as THREE.ShaderMaterial).uniforms.map.value = map
      }
    })
    return m
  }

  // ---------------------------------------------------------------- models
  const movers: ((t: number, dt: number) => void)[] = []
  const around = (x: number, from: number, span: number) => from + ((((x - from) % span) + span) % span) // keep it in the stretch around the viewer
  const away = V()
  const clear = (o: THREE.Object3D, d: number) => {
    away.subVectors(o.position, camera.position)
    const l = away.length()
    if (l < d) o.position.addScaledVector(away, (d - l) / (l || 1))
  } // nothing flies through the viewer
  const safe = <T>(p: Promise<T>, fn: (m: T) => void) =>
    p
      .then((m) => {
        if (!ctx.cancelled()) fn(m)
      })
      .catch(() => {
        /* the city lives without it */
      })
  const G = 1.35 // the cells of these models are lit from inside
  safe(prop(towerUrl, { height: 190, emissive: G }), (m) => root.add(copies(m, MODELS)))
  // on the bay: a container ship and a ferry, both holograms like the woman over the avenue, drifting slowly across
  const sail = (url: string, size: { length: number }, at: number[], r: number, v: number, y: number, color: number, k: number) =>
    safe(prop(url, size), (m) => {
      const g = new THREE.Group()
      g.add(asHolo(m, color, k))
      g.rotation.y = r
      root.add(g)
      // light, not a hull: no mirror image in the water (layer 1), just the glow of its projector spread on the surface
      // the hull's texture is dark, so a plain hologram of it all but vanishes and the boat looks sunk: give it a glow of
      // its own whatever the texture, and draw its edges, so the whole hull reads down to the water
      const edgeMat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: light ? 0.55 : 0.7,
        blending: add,
        depthWrite: false,
        toneMapped: false,
      })
      const meshes: SceneMesh[] = []
      m.traverse((o: SceneNode) => {
        if (o.isMesh) meshes.push(o)
      })
      for (const o of meshes) {
        const holo = o.material as unknown as THREE.ShaderMaterial
        holo.fragmentShader = holo.fragmentShader.replace('float a = (.14 + rim', 'float a = (.34 + rim')
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 32), edgeMat)
        o.add(e)
      }
      // the water is transparent too, and sorted by distance: from the bay its middle is nearer than the boats, so it was
      // drawn after them and hid everything below the far shore. The boats always draw after the water.
      m.traverse((o: SceneNode) => {
        o.layers.set(1)
        o.renderOrder = 3
      })
      const size = new THREE.Box3().setFromObject(m).getSize(V())
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          map: dotTexture(),
          color,
          transparent: true,
          opacity: light ? 0.35 : 0.55,
          blending: add,
          depthWrite: false,
          toneMapped: false,
        }),
      )
      pool.scale.set(size.x * 1.5, 1, size.z * 1.5)
      pool.rotation.y = r
      pool.layers.set(1)
      pool.renderOrder = 2
      root.add(pool)
      if (import.meta.env.DEV) (window.__boats ??= []).push(g)
      const dir = V(Math.sin(r), 0, Math.cos(r))
      movers.push((t) => {
        const k = Math.sin(t * v * 0.006) * 70
        /* so slow it never seems to turn back */ g.position.set(at[0] + dir.x * k, y + Math.sin(t * 0.6 + at[0]) * 0.1, at[1] + dir.z * k)
        g.rotation.z = Math.sin(t * 0.45 + at[1]) * 0.012
        pool.position.set(g.position.x, -6.94, g.position.z)
      })
    })
  sail(shipUrl, { length: 120 }, [70, 590], -0.6 + Math.PI / 2, 1.2, -7.05, light ? 0x0090c0 : 0x3fd8ff, light ? 0.7 : 0.55)
  sail(ferryUrl, { length: 42 }, [-185, 535], 0.5 - Math.PI / 2, 2, -7, light ? 0xb3008f : 0xff49cf, light ? 0.7 : 0.55)
  safe(prop(noodlesUrl, { height: 7, emissive: 0.5 }), (m) => {
    root.add(
      copies(m, [
        { p: [-13.4, 0, 118], r: L - 0.55 },
        { p: [-248, 0, RIDE_Z - 10.6], r: -0.55 },
        { p: [-120, 0, RIDE_Z + 10.8], r: Math.PI + 0.5 },
      ]),
    )
  })
  safe(prop(vendingUrl, { height: 3.1, emissive: 0.75 }), (m) =>
    root.add(
      copies(m, [
        { p: [-15.4, 0, 127], r: L },
        { p: [-15.4, 0, 129.2], r: L },
        { p: [15.6, 0, 120], r: -L },
        { p: [15.6, 0, 64], r: -L },
        { p: [-238, 0, RIDE_Z - 12.6], r: 0 },
        { p: [-235.8, 0, RIDE_Z - 12.6], r: 0 },
        { p: [-176, 0, RIDE_Z + 12.6], r: Math.PI },
        { p: [-100, 0, RIDE_Z - 12.6], r: 0 },
        { p: [-50, 0, RIDE_Z + 12.6], r: Math.PI },
      ]),
    ),
  )
  safe(prop(bikeUrl, { length: 3.8, emissive: 0.8 }), (m) =>
    root.add(
      copies(m, [
        { p: [-9.6, 0, 126], r: 0.6 },
        { p: [-9, 0, 129.5], r: 0.8 },
        { p: [11, 0, 137], r: -2.5 },
        { p: [-262, 0, RIDE_Z + 8.4], r: 1.2 },
        { p: [-259, 0, RIDE_Z + 8.6], r: 1.4 },
        { p: [-150, 0, RIDE_Z - 8.4], r: 1.9 },
        { p: [-88, 0, RIDE_Z + 8.6], r: 1.3 },
      ]),
    ),
  )
  safe(prop(womanUrl, { height: 2.75, emissive: 0.22 }), (m) => {
    const big = asHolo(m, light ? 0xb3008f : 0xff49cf, light ? 0.8 : 0.6) // she walks out over the avenue
    big.scale.multiplyScalar(36)
    big.position.set(-3, 8, 40)
    big.rotation.y = 0.25
    root.add(big)
    movers.push((t) => {
      big.rotation.y = 0.25 + Math.sin(t * 0.12) * 0.35
      big.visible = track.u < I.street - 0.25
    })
  })
  safe(prop(lotusUrl, { width: 25 }), (m) => {
    const h = asHolo(m, light ? 0x007c8a : 0x3fe9ff, 0.75)
    h.position.set(0, 66, -262)
    root.add(h)
    const h2 = h.clone()
    h2.position.set(0, 196, -640)
    h2.scale.setScalar(1.15)
    root.add(h2)
    movers.push((t) => {
      h.rotation.y = t * 0.2
      h2.rotation.y = -t * 0.16
    })
  })
  bulb(0xff3b4e, 22, 170, -552, 260, 40)
  safe(prop(carUrl, { length: 5.4, emissive: 0.9 }), (m) => {
    const cars = [
      [6.4, 23, 1, 0],
      [-6.4, 21, -1, 60],
      [-6.4, 21, -1, 190],
      [6.4, 23, 1, 240],
      [-6.4, 21, -1, 330],
    ].map(([x, v, dir, ph]) => {
      const c = m.clone()
      c.rotation.y = dir > 0 ? Math.PI : 0
      root.add(c)
      return { c, x, v, dir, ph, cur: v } as Car
    })
    const tail = new THREE.SpriteMaterial({
        map: dotTexture(),
        color: 0xff2036,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
      head = tail.clone()
    head.color.set(0xcfe6ff)
    cars.forEach(({ c }) => {
      for (const s of [1, -1]) {
        const a = new THREE.Sprite(tail)
        a.position.set(s * 0.95, 0.85, -2.7)
        a.scale.setScalar(0.8)
        const b = new THREE.Sprite(head)
        b.position.set(s * 0.9, 0.7, 2.7)
        b.scale.setScalar(1.1)
        c.add(a, b)
      }
    })
    const lead = m.clone() // the one we follow down the avenue
    lead.rotation.y = Math.PI
    for (const s of [1, -1]) {
      const a = new THREE.Sprite(tail)
      a.position.set(s * 0.95, 0.85, -2.7)
      a.scale.setScalar(0.8)
      lead.add(a)
    }
    {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.05), new THREE.MeshBasicMaterial({ color: 0xff2036 }))
      bar.position.set(0, 0.92, -2.72)
      lead.add(bar)
    }
    root.add(lead)
    movers.push((t, dt) => {
      const there = track.u > I.deep,
        cx = camera.position.x
      // each car drives on: it slows behind the one ahead and waits at the zebra while people cross
      const go = carsGo(t),
        amber = sigQ(t) >= 24,
        step = Math.min(dt, 0.1)
      const drive = (list: Car[], line: number, fwd: number) => {
        list
          .sort((a, b) => b.p! - a.p!)
          .forEach((c, k) => {
            let max = k ? list[k - 1].p! - 8.4 : Infinity
            const toLine = line - (c.p! + 2.7)
            if (toLine > -0.3 && toLine < 50 && (!go || (amber && toLine > 6))) max = Math.min(max, line - 2.7)
            const want = Math.min(c.v * fwd, Math.max(0, (max - c.p!) * 0.9))
            c.cur += (want - c.cur) * Math.min(1, step * (want < c.cur ? 4 : 1.2))
            c.p = Math.min(c.p! + c.cur * step, Math.max(c.p!, max))
          })
      }
      if (there) {
        for (const car of cars)
          if (car.X === undefined) {
            car.X = around(car.dir * t * car.v * 0.7 + car.ph * 0.8, cx - 34, 240)
            car.cur = car.v * 0.7
          }
        for (const dir of [1, -1]) {
          const list = cars.filter((c) => c.dir === dir)
          list.forEach((c) => {
            c.p = dir * c.X!
          })
          drive(list, dir > 0 ? -207 : 195, 0.7)
          list.forEach((c) => {
            c.X = dir * c.p!
            if (c.X < cx - 34) c.X += 240
            if (c.X > cx + 206) c.X -= 240
          })
        }
        cars.forEach(({ c, X, dir }) => {
          c.position.set(X!, 0.05, RIDE_Z + dir * 4.1)
          c.rotation.y = dir * L
        })
      } else {
        for (const car of cars) {
          car.X = undefined
          if (car.s === undefined) {
            car.s = car.ph % 560
            car.cur = car.v
          }
        }
        for (const dir of [1, -1]) {
          const list = cars.filter((c) => c.dir === dir)
          list.forEach((c) => {
            c.p = c.s
          })
          drive(list, dir > 0 ? 68 : 480, 1)
          list.forEach((c) => {
            c.s = c.p! % 560
          })
        }
        cars.forEach(({ c, x, s, dir }) => {
          c.rotation.y = dir > 0 ? Math.PI : 0
          c.position.set(x, 0.05, dir > 0 ? 170 - s! : -390 + s!)
        })
      }
      for (const [k, on] of [
        ['r', !go && !amber],
        ['y', amber],
        ['g', go && !amber],
      ] as [string, boolean][])
        sigMats[k].color.set((on ? { r: 0xff2a3a, y: 0xffb020, g: 0x2bffb0 }[k] : 0x161220)!)
      const q = sigQ(t),
        walk = q < 11 || (q < 13 && Math.floor(q * 3) % 2)
      sigMats.wg.color.set(walk ? 0x3ad8ff : 0x161220)
      sigMats.wr.color.set(q >= 13 ? 0xff2a3a : 0x161220)
      const k = smooth(I.stall + 0.3, I.drive - 0.1, track.u)
      lead.visible = k > 0.02 && track.u < I.climb
      lead.position.set(1.6 + Math.sin(t * 0.7) * 0.5, 0.05 + Math.sin(t * 13) * 0.01, camera.position.z - 11 - 26 * (1 - k))
      if (track.u > I.avenue - 0.3) lead.position.z = -140 - smooth(I.avenue - 0.3, I.climb, track.u) * 200
    })
  })
  safe(prop(trainUrl, { height: 9, emissive: 0.7 }), (m) => {
    const body = new THREE.Group()
    m.rotation.y = L
    m.position.set(31, 0, 0)
    const tail = m.clone()
    tail.rotation.y = -L
    tail.position.x = -31
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(56, 5.6, 4.4),
      new THREE.MeshStandardMaterial({ color: light ? 0xdfe6f4 : 0xb9c6da, metalness: 0.7, roughness: 0.3 }),
    )
    hull.position.y = 5.2
    const win = new THREE.Mesh(new THREE.BoxGeometry(55, 1.9, 4.5), new THREE.MeshBasicMaterial({ color: light ? 0x6fd6e6 : 0x9ff3ff }))
    win.position.y = 5.9
    const line = new THREE.Mesh(new THREE.BoxGeometry(56.2, 0.24, 4.6), new THREE.MeshBasicMaterial({ color: 0xff2bd6 }))
    line.position.y = 3.7
    body.add(m, tail, hull, win, line)
    root.add(body)
    movers.push((t) => {
      body.position.set(((t * 46) % 460) - 230, 29.6, RAIL_Z)
    })
  })
  for (const [y, z, w] of [[29, RAIL_Z, 1100]]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w, 1.8, 1.8), frameMat)
    beam.position.set(0, y, z)
    const glow = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 2), new THREE.MeshBasicMaterial({ color: light ? 0x007c8a : 0x00e5ff }))
    glow.position.set(0, y - 0.95, z)
    root.add(beam, glow)
    for (let x = -480; x <= 480; x += 60) {
      if (Math.abs(x) < 20) continue
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, y, 8), frameMat)
      p.position.set(x, y / 2, z)
      root.add(p)
    }
  }
  // flying traffic: real cars near the camera, streams of lights everywhere else
  safe(prop(aircarUrl, { width: 9, emissive: 0.5 }), (m) => {
    const set = Array.from({ length: n(9, 5) }, (_, i) => {
      const c = m.clone()
      root.add(c)
      ctx.touch?.add(c, { lift: 1.6 })
      return {
        c,
        lane: [
          [-9, 96],
          [10, 108],
          [-6, 132],
          [8, 84],
        ][i % 4],
        v: rand(20, 34) * (i % 2 ? 1 : -1),
        ph: rand(0, 900),
      }
    })
    const ours = m.clone()
    root.add(ours) // the one that runs
    ctx.touch?.add(ours, { lift: 1.4 })
    movers.push((t) => {
      set.forEach(({ c, lane, v, ph }) => {
        const z = (ph + t * Math.abs(v)) % 1000
        c.position.set(lane[0] + Math.sin(t * 0.5 + ph) * 1.5, lane[1] + Math.sin(t * 0.7 + ph) * 1.2, v > 0 ? -760 + z : 240 - z)
        c.rotation.set(0, v > 0 ? 0 : Math.PI, Math.sin(t * 0.5 + ph) * 0.12)
        clear(c, 15)
      })
      ours.position.set(Math.sin(t * 0.9) * 8, 113 + Math.sin(t * 1.3) * 3.5, -356 + Math.sin(t * 0.35) * 8)
      clear(ours, 14)
      ours.rotation.set(Math.cos(t * 1.3) * 0.1, Math.PI, -Math.cos(t * 0.9) * 0.5)
    })
  })
  safe(prop(policeUrl, { length: 7.5, emissive: 0.6 }), (m) => {
    const red = new THREE.PointLight(0xff2030, 0, 40, 1.4),
      blue = new THREE.PointLight(0x2a5cff, 0, 40, 1.4)
    red.position.set(1.4, 3.4, 0)
    blue.position.set(-1.4, 3.4, 0)
    m.add(red, blue)
    const b = m.clone(false)
    b.add(m.children[0].clone())
    root.add(m, b)
    ctx.touch?.add(m, { lift: 1.2 })
    ctx.touch?.add(b, { lift: 1.2 })
    const flash = [0xff2030, 0x2a5cff].map((c) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: dotTexture(), color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }),
      )
      s.scale.setScalar(2.6)
      m.add(s)
      s.position.set(c === 0xff2030 ? 1.1 : -1.1, 2.9, 0)
      return s
    })
    movers.push((t) => {
      const on = Math.floor(t * 5) % 2,
        p = light ? 40 : 110
      red.intensity = on ? p : 0
      blue.intensity = on ? 0 : p
      flash[0].visible = !!on
      flash[1].visible = !on
      m.position.set(Math.sin(t * 0.9 - 0.5) * 7, 109 + Math.sin(t * 1.3 - 0.5) * 3, -338 + Math.sin(t * 0.35) * 8)
      m.rotation.set(Math.cos(t * 1.3 - 0.5) * 0.08, Math.PI, -Math.cos(t * 0.9 - 0.5) * 0.42)
      b.position.set(Math.sin(t * 0.8 - 1.3) * 9, 118 + Math.cos(t) * 3, -346 + Math.sin(t * 0.3) * 8)
      b.rotation.set(0, Math.PI, -Math.cos(t * 0.8 - 1.3) * 0.4)
    })
  })
  safe(prop(droneUrl, { width: 2.6, emissive: 1 }), (m) => {
    const all = [
      [-8, 30, 120],
      [10, 26, 60],
      [6, 176, -575],
      [-10, 60, -180],
    ].map((p) => {
      const c = m.clone()
      root.add(c)
      ctx.touch?.add(c, { kind: 'near', pull: 0.3 })
      return [c, p] as const
    })
    movers.push((t) =>
      all.forEach(([c, p], i) => {
        c.position.set(p[0] + Math.sin(t * 0.4 + i) * 4, p[1] + Math.sin(t * 0.9 + i * 2) * 1.4, p[2] + Math.cos(t * 0.33 + i) * 4)
        c.rotation.y = t * 0.5 + i
        clear(c, 6)
      }),
    )
  })

  {
    // streams of headlights: position along a lane is worked out in the shader
    const N = n(1500, 500),
      a = new Float32Array(N * 3),
      b = new Float32Array(N * 4),
      c = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) {
      const along = i % 3 ? 1 : 0,
        lane = Math.floor(rand(0, 9)),
        dir = Math.random() < 0.5 ? 1 : -1
      const x = along ? [0, 73, -73, 137, -137, 201, -201, 265, -265][lane] + dir * rand(2, lane ? 6 : 8) : 0
      const z = along ? 0 : -32 - BLOCK * Math.floor(rand(-4, 18)) + dir * rand(2, 6)
      a.set([x, 46 + Math.floor(rand(0, 6)) * 22 + rand(-1.5, 1.5), z], i * 3)
      b.set([along, dir * rand(16, 42), rand(0, 1700), rand(1.6, 3.2)], i * 4)
      c.set(dir > 0 ? [1, 0.25, 0.22] : i % 5 ? [0.85, 0.94, 1] : [1, 0.8, 0.4], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(a, 3))
    g.setAttribute('go', new THREE.BufferAttribute(b, 4))
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    const m = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: { time, px: ctx.px, map: { value: dotTexture() }, far: { value: 900 } },
        transparent: true,
        depthWrite: false,
        blending: add,
        vertexShader:
          'attribute vec4 go; attribute vec3 color; uniform float time, px, far; varying vec3 vC; varying float vA; void main(){ vec3 p = position; float s = mod(go.z + time * go.y, 1700.); if (go.x > .5) p.z = 340. - s; else p.x = s - 850.; vec4 v = modelViewMatrix * vec4(p, 1.); vC = color; vA = smoothstep(far * 1.7, far * .3, -v.z); gl_PointSize = clamp(go.w * 260. / -v.z, 1.6, 15.) * px; gl_Position = projectionMatrix * v; }',
        fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(${light ? 'vC * .7' : 'mix(vC, vec3(1.), a * a * .6)'}, a * vA); }`,
      }),
    )
    m.frustumCulled = false
    root.add(m)
    movers.push(() => {
      m.material.uniforms.far.value = fog.far
    })
  }

  // ---------------------------------------------------------------- weather: rain around the camera, steam, searchlights
  let rain
  {
    const N = n(2600, 900),
      p = new Float32Array(N * 6),
      e = new Float32Array(N * 2)
    for (let i = 0; i < N; i++) {
      const a = [rand(0, 60), rand(0, 44), rand(0, 60)]
      p.set([...a, ...a], i * 6)
      e[i * 2 + 1] = 1
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('end', new THREE.BufferAttribute(e, 1))
    rain = new THREE.LineSegments(
      g,
      new THREE.ShaderMaterial({
        uniforms: { time, k: { value: 1 }, color: { value: new THREE.Color(light ? 0x6a5a92 : 0xa9c8ff) } },
        transparent: true,
        depthWrite: false,
        blending: add,
        vertexShader:
          'attribute float end; uniform float time; varying float vA; void main(){ vec3 b = vec3(60., 44., 60.); vec3 p = position; p.y -= time * 46.; p.x += time * 3.; p = mod(p - cameraPosition, b) - b * .5; vA = (1. - end) * smoothstep(30., 6., length(p.xz)); p += cameraPosition; p.y += end * 1.15; p.x -= end * .08; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
        fragmentShader: 'uniform float k; uniform vec3 color; varying float vA; void main(){ gl_FragColor = vec4(color, vA * k * .42); }',
      }),
    )
    rain.frustumCulled = false
    rain.layers.set(1) // the mirror cameras only see layer 0
    root.add(rain)
  }
  const steam: { m: THREE.Sprite; x: number; y: number; z: number; s: number; ph: number }[] = []
  for (const [x, y, z, s] of [
    [-14, 4, 120, 9],
    [11, 0, 104, 8],
    [-6, 0, 78, 10],
    [18, 0, 40, 9],
    [9, 0, 8, 11],
    [-14, 0, -20, 11],
    [-250, 4, RIDE_Z - 9, 9],
    [-196, 0, RIDE_Z + 6, 9],
    [-122, 4, RIDE_Z + 9, 9],
    [-70, 0, RIDE_Z - 5, 10],
    [34, 165, -558, 12],
    [24, 164, -590, 14],
  ]) {
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: dotTexture(),
          color: light ? 0xffffff : [0xc78bff, 0x7fd8ff, 0xff9ad8][i],
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      )
      root.add(m)
      steam.push({ m, x, y, z, s, ph: i / 3 + rand(0, 0.2) })
    }
  }
  const beams: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>[] = []
  for (const [x, z, c] of [
    [-210, -60, 0x00e5ff],
    [160, -190, 0xff2bd6],
    [20, -420, 0x8b5cff],
  ]) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(30, 1.5, 620, 24, 1, true).translate(0, 310, 0),
      new THREE.ShaderMaterial({
        uniforms: { color: { value: new THREE.Color(c) }, k: { value: light ? 0.16 : 0.13 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: add,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader:
          'uniform vec3 color; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = vec4(color, pow(max(1. - vUv.y, 0.), 1.6) * k); }',
      }),
    )
    m.position.set(x, 120, z)
    root.add(m)
    beams.push(m)
  }

  // the ledge: a railing and neon under our feet
  root.add(
    new THREE.Mesh(
      merge([
        new THREE.BoxGeometry(44, 0.7, 0.8).translate(0, 205.4, LEDGE + 0.6),
        new THREE.BoxGeometry(2.4, 5, 2.4).translate(-15, 207.5, LEDGE + 8),
        new THREE.BoxGeometry(5, 2.2, 3).translate(-12, 206.1, LEDGE + 12),
        new THREE.CylinderGeometry(0.14, 0.2, 22, 6).translate(-15, 216, LEDGE + 8),
      ]),
      frameMat,
    ),
  )
  sign('khopen', -15, 211.6, LEDGE + 9.4, 1.9, 0.2, 1.3)
  // the samurai's roof: ducts, tanks, an antenna
  root.add(
    new THREE.Mesh(
      merge([
        new THREE.BoxGeometry(8, 3, 5).translate(52, 165.5, -557.5),
        new THREE.CylinderGeometry(1.9, 1.9, 5, 16).translate(58, 166.5, -592),
        new THREE.CylinderGeometry(0.25, 0.25, 24, 6).translate(31, 176, -594),
        new THREE.BoxGeometry(0.5, 1.2, 46).translate(18.5, 164.5, -576),
        new THREE.BoxGeometry(45, 1.2, 0.5).translate(41, 164.5, -553.4),
      ]),
      frameMat,
    ),
  )
  sign('noodles', 34.6, 178, -566.4, 13, 0, 1.5)

  // ---------------------------------------------------------------- people
  {
    const all: Walker[] = [],
      S = (a: number, b: number) => a + Math.random() * (b - a)
    // along both pavements, all the time; on the left they step around the noodle stall
    for (let i = 0; i < n(58, 22); i++) {
      const side = i % 2 ? 1 : -1,
        dir = Math.random() < 0.5 ? 1 : -1,
        lane = S(11.8, 15),
        v = S(1.5, 2.3),
        ph = S(0, 300)
      all.push({
        kind: i % WHO.length,
        size: S(0.94, 1.05),
        go: (t: number, o: WalkerPose) => {
          const d = ph + t * v,
            z = d % 300
          o.z = dir > 0 ? -120 + z : 180 - z
          const round = side < 0 ? smooth(108, 113, o.z) * smooth(135, 131, o.z) : 0
          o.x = side * (lane + (8.6 - lane) * round)
          o.r = dir > 0 ? 0 : Math.PI
          o.d = d
        },
      })
    }
    // the same people fill the cross street later on: x and z swap over, and they stay in the stretch we can see
    const strolling = all.length
    all.forEach((p) => {
      const here = p.go,
        side = Math.random() < 0.5 ? 1 : -1,
        dir = Math.random() < 0.5 ? 1 : -1,
        lane = S(8.7, 12.2),
        v = S(1.5, 2.2),
        ph = S(0, 400)
      p.go = (t, o: WalkerPose) => {
        if (track.u < I.deep) return here(t, o)
        o.d = ph + t * v
        o.x = around(dir * o.d, camera.position.x - 12, 150)
        o.z = RIDE_Z + side * lane
        o.r = dir * L
      }
    })
    // over the crossing under the market sign
    for (let i = 0; i < n(12, 5); i++) {
      const v = S(1.5, 2.1),
        ph = S(0, 60),
        z = 92 + S(0, 8)
      // they wait at the kerb for their light, cross together, and wait on the far side for the next turn
      const side0 = i % 2 ? 1 : -1,
        wait = S(9, 12),
        late = S(0, 2.2),
        sp = Math.max(v, (2 * wait) / (10.5 - late))
      all.push({
        kind: (i * 3 + 1) % WHO.length,
        size: S(0.95, 1.04),
        go: (t: number, o: WalkerPose) => {
          const k = Math.floor(t / SIG),
            from = side0 * (k % 2 ? -1 : 1) * wait,
            kk = Math.min(1, Math.max(0, ((sigQ(t) - late) * sp) / (2 * wait)))
          o.x = from - 2 * from * kk
          o.z = z + ph * 0.02
          o.r = from < 0 ? L : -L
          o.d = kk * 2 * wait
          o.walk = kk > 0 && kk < 1 ? 1 : 0
        },
      })
    }
    for (let i = strolling; i < all.length; i++) {
      const here = all[i].go
      all[i].go = (t, o: WalkerPose) => {
        here(t, o)
        if (track.u < I.deep) return
        const x = o.x
        o.x = -201 + (o.z - 96) * 0.8
        o.z = RIDE_Z + x * 0.82
        o.r -= L
      }
    }
    // these walk when you scroll, ahead of you down the street
    const ahead = (who: string, x: number, lead: number, size: number) =>
      all.push({
        kind: person(who),
        size,
        go: (t: number, o: WalkerPose) => {
          if (track.u > I.deep) {
            o.x = Math.min(camera.position.x, -58) + lead
            o.z = RIDE_Z + x * 1.75
            o.r = L
            o.d = o.x
            o.walk = walking
            return
          }
          const z = Math.max(-118, Math.min(150, camera.position.z) - lead)
          o.x = Math.sign(x) * (8.8 + (Math.abs(x) - 4.6) * 1.2)
          o.z = z
          o.r = Math.PI
          o.d = -z
          o.walk = walking
        },
      })
    ahead('neon-w', 4.9, 10, 1)
    ahead('neon-m', 6.3, 10.8, 1.06)
    ahead('punk-w', -4.6, 19, 1)
    ahead('rain-w', 5.4, 27, 1) // on the pavements, not in the road
    // and the ones who stay: the stall's customers, a pair talking, a lookout on the roof
    for (const [who, x, z, r] of [
      ['man', -8.9, 121.6, -2.0],
      ['punk-m', -8.6, 119.4, -1.4],
      ['street-m', 10.6, 150, -0.8],
      ['woman', 12, 148.4, -1.9],
      ['android', 14.8, 123, -1.4],
      ['street-w', -9, 72, 0.6],
      ['punk-m', -10.2, 73.4, 2.2],
    ] as [string, number, number, number][])
      all.push({
        kind: person(who),
        go: (t: number, o: WalkerPose) => {
          const there = track.u > I.deep
          o.x = there ? -130 - z : x
          o.z = there ? RIDE_Z + x * 0.8 : z
          o.r = there ? r - L : r
          o.d = t * 0.9 + x
          o.walk = 0
        },
      })
    // up on the pavement wherever they are on it
    for (const p of all) {
      const g = p.go
      p.go = (t, o: WalkerPose) => {
        g(t, o)
        const off = track.u > I.deep ? Math.abs(o.z - RIDE_Z) : Math.abs(o.x)
        o.y = off > (track.u > I.deep ? 7 : 8) ? 0.18 : 0
      }
    }
    let walking = 0
    const was = camera.position.clone()
    safe(makeCrowd(KINDS, all, { height: 2.75, emissive: light ? 0.05 : 0.2 }), (c) => {
      root.add(c.group)
      movers.push((t, dt) => {
        const moved = Math.hypot(camera.position.x - was.x, camera.position.z - was.z) / Math.max(dt, 0.004)
        was.copy(camera.position)
        walking += (Math.min(1, moved / 1.2) - walking) * Math.min(1, dt * 6) // settle into a stand when the page rests
        c.group.visible = net.visible === false
        c.update(t, camera)
      })
    })
    safe(
      makeCrowd(
        [{ url: samuraiUrl, arms: 0 }],
        [
          {
            kind: 0,
            go: (t, o) => {
              const k = smooth(I.chase + 0.35, I.roof - 0.05, track.u)
              o.x = 34 - 10.5 * k
              o.y = ROOF[1]
              o.z = -569 + 10.5 * k
              o.r = -0.75 + 1.1 * k
              o.d = 14.8 * k
              o.walk = k > 0.01 && k < 0.99 ? 0.55 : 0
            },
          },
        ],
        { height: 3.3, emissive: 0.4 },
      ),
      (c) => {
        root.add(c.group)
        movers.push((t) => c.update(t))
      },
    )
    // a tuk-tuk keeps to the kerb
    safe(prop(tuktukUrl, { height: 3.5, emissive: 0.5 }), (m) => {
      const b = m.clone()
      root.add(m, b)
      movers.push((t) => {
        ;[m, b].forEach((c, i) => {
          if (track.u > I.deep) {
            c.position.set(around(t * 8 + i * 70, camera.position.x - 20, 190), 0, RIDE_Z + 7.1)
            c.rotation.y = L
            return
          }
          const z = (t * 10 + i * 210) % 420
          c.position.set(9.9, 0, 190 - z)
          c.rotation.y = Math.PI
        })
      })
    })
  }

  // ---------------------------------------------------------------- the net
  const net = new THREE.Group()
  net.position.y = -NET
  root.add(net)
  {
    const cy = new THREE.Color(light ? 0x00788a : 0x00e5ff),
      rd = new THREE.Color(light ? 0xb3002a : 0xff2040),
      c = new THREE.Color()
    // a tunnel of data: blocks of light on the walls of a long hall
    const N = n(2600, 900),
      im = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.ShaderMaterial({
          uniforms: { time, light: { value: light ? 1 : 0 }, fogC: { value: new THREE.Color(light ? 0xefe6ff : 0x05030c) } },
          vertexShader:
            'uniform float time; varying vec3 vP, vC; varying float vZ, vR; float h1(float n){ return fract(sin(n * 91.7) * 4375.5); } void main(){ vP = position; vC = instanceColor; vR = h1(instanceMatrix[3][0] + instanceMatrix[3][2] * .37); vec4 w = instanceMatrix * vec4(position, 1.); w.xy *= 1. + .05 * sin(time * 1.3 + instanceMatrix[3][2] * .05); vec4 v = modelViewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; }',
          fragmentShader:
            'uniform float time, light; uniform vec3 fogC; varying vec3 vP, vC; varying float vZ, vR; void main(){ vec3 a = abs(vP) * 2.; float e = a.x + a.y + a.z - max(a.x, max(a.y, a.z)) - min(a.x, min(a.y, a.z)); float edge = smoothstep(.90, .985, e); float blink = .25 + .75 * step(.5, fract(time * (.2 + vR) + vR * 7.)); float code = step(.6, fract(sin(dot(floor(vP.xy * 9. + time * vR), vec2(12.9, 78.2))) * 43758.5)); vec3 c = vC * (edge * .62 + blink * .012 + code * .035); c = mix(light > .5 ? fogC - (1. - vC) * (edge * .7 + code * .16 + .04) : c + fogC, fogC, smoothstep(40., 420., vZ)); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}',
        }),
        N,
      ),
      o = new THREE.Object3D()
    for (let i = 0; i < N; i++) {
      const z = 90 - Math.random() * 760,
        a = (Math.round(rand(0, 24)) / 24) * Math.PI * 2,
        r = 24 + Math.random() ** 2 * 60,
        red = smooth(-260, -560, z)
      o.position.set(Math.round((Math.cos(a) * r) / 4) * 4, Math.round((Math.sin(a) * r * 0.72) / 4) * 4, Math.round(z / 5) * 5)
      o.scale.set(rand(1.5, 5), rand(1.5, 5), rand(3, 22))
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
      im.setColorAt(i, c.copy(cy).lerp(rd, Math.random() < red ? 1 : Math.random() < 0.08 ? 1 : 0))
    }
    im.frustumCulled = false
    net.add(im)
    // streams of bits flying past
    const M = n(5000, 1600),
      p = new Float32Array(M * 3)
    for (let i = 0; i < M; i++) {
      const a = rand(0, 6.3),
        r = rand(3, 40)
      p.set([Math.cos(a) * r, Math.sin(a) * r * 0.7, rand(0, 760)], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    const bits = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: { time, px: ctx.px, a: { value: cy }, b: { value: rd } },
        transparent: true,
        depthWrite: false,
        blending: add,
        vertexShader:
          'uniform float time, px; uniform vec3 a, b; varying vec3 vC; varying float vA; void main(){ vec3 p = position; p.z = 100. - mod(p.z - time * 60., 760.); vC = mix(a, b, smoothstep(-240., -520., p.z)); vec4 v = modelViewMatrix * vec4(p, 1.); vA = smoothstep(300., 40., -v.z) * smoothstep(1., 8., -v.z); gl_PointSize = clamp(90. / -v.z, 1.2, 7.) * px; gl_Position = projectionMatrix * v; }',
        fragmentShader:
          'varying vec3 vC; varying float vA; void main(){ vec2 q = abs(gl_PointCoord - .5); if (q.x > .22) discard; gl_FragColor = vec4(vC, vA * .7);\n#include <colorspace_fragment>\n}',
      }),
    )
    bits.frustumCulled = false
    net.add(bits)
    // and the wall at the end of it
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 260),
      new THREE.ShaderMaterial({
        uniforms: { time, light: { value: light ? 1 : 0 } },
        transparent: true,
        depthWrite: false,
        blending: add,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float time, light; varying vec2 vUv; ${SIMPLE_NOISE} void main(){ vec2 p = (vUv - .5) * vec2(42., 26.); float r = length(p * vec2(.62, 1.)); float col = nh(vec3(floor(p.x * 3.), 1., 1.)); float fall = fract(p.y * .06 + time * (.1 + col * .35) + col * 9.); float ch = step(.45, nh(vec3(floor(p * 3.), floor(time * 4. + col * 9.)))); float n = fb(vec3(p * .22, time * .16)); float eye = exp(-abs(r - 5. - n * 2.6) * 1.1) * 1.5 + exp(-abs(r - 2.1 - n) * 2.5); float a = (pow(fall, 4.) * ch * .9 + eye + smoothstep(.55, .8, n) * .35) * smoothstep(.5, .25, abs(vUv.x - .5)) * smoothstep(.5, .2, abs(vUv.y - .5)); vec3 c = mix(vec3(1., .05, .16), vec3(1., .55, .45), eye * .5); gl_FragColor = vec4(mix(c, vec3(.7, 0., .12), light), a); }`,
      }),
    )
    wall.position.set(0, 0, -800)
    net.add(wall)
  }
  // the cut between the two worlds: a burst of glitch over the whole view
  const glitch = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { time, k: { value: 0 }, light: { value: light ? 1 : 0 } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader:
        'uniform float time, k, light; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } void main(){ float t = floor(time * 18.); float row = h(vec2(floor(vUv.y * 26.), t)); float blk = h(vec2(floor(vUv.x * 14. + row * 6.), floor(vUv.y * 26.) + t)); float on = step(1. - k * 1.25, mix(row, blk, .5)); vec3 c = blk > .66 ? vec3(0., .9, 1.) : blk > .33 ? vec3(1., .1, .75) : vec3(light); gl_FragColor = vec4(c * (.35 + .65 * h(vec2(vUv.y * 400., t))), on * smoothstep(0., .2, k)); }',
    }),
  )
  glitch.frustumCulled = false
  glitch.renderOrder = 99
  root.add(glitch)

  window.__scene = { track }
  d.onDispose(() => {
    delete window.__scene
  })

  // ---------------------------------------------------------------- labels (glitched in: shared/base.css)
  const board = labelBoard({ parent: renderer.domElement.parentElement!, track, camera, reach: 2.2 })
  d.onDispose(board.dispose)
  const at = (x: number, y: number, z: number) => (o: { set: (a0: number, a1: number, a2: number) => any }) => o.set(x, y, z)
  board.add(
    { name: { en: 'Neon Bay', km: 'ឆ្នេរនីអុង' }, text: { en: 'Holo-ferries all night', km: 'សាឡាងហូឡូ ពេញមួយយប់' } },
    ['bay'],
    at(-40, 40, 520),
  )
  board.add({ name: { en: 'Night market', km: 'ផ្សាររាត្រី' } }, ['street'], at(-6, 8.5, 104))
  board.add({ name: { en: 'Ramen stall', km: 'តូបមី' }, text: { en: 'Open till 4 am', km: 'បើកដល់ម៉ោង ៤ ព្រឹក' } }, ['stall'], at(-11, 5.6, 118))
  board.add(
    { name: { en: 'Route 9', km: 'ផ្លូវលេខ ៩' }, text: { en: 'Lights keep the traffic', km: 'ភ្លើងសញ្ញាគ្រប់គ្រងចរាចរ' } },
    ['drive'],
    at(7, 8, -40),
  )
  board.add({ name: { en: 'Rooftop', km: 'លើដំបូល' }, text: { en: 'Above the rain', km: 'ពីលើភ្លៀង' } }, ['roof'], at(14, 168.5, -588))
  board.add({ name: { en: 'Cross street', km: 'ផ្លូវកាត់' } }, ['ride'], at(-200, 9, RIDE_Z - 8))

  // ---------------------------------------------------------------- every frame
  const look = V(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler()
  d.onUpdate((dt, t) => {
    const u = track.update(dt)
    time.value = t
    const inNet = u > CUT[0] && u < CUT[1]
    const cut = Math.max(smooth(0.2, 0, Math.abs(u - CUT[0])), smooth(0.2, 0, Math.abs(u - CUT[1])))
    if (inNet) flyNet(((u - CUT[0]) / (CUT[1] - CUT[0])) * 3, camera, look)
    else flyCity(u, camera, look)
    const speed = smooth(I.stall, I.drive, u) * (1 - smooth(I.avenue, I.climb, u))
    camera.position.y += Math.sin(t * 0.7) * 0.1 + Math.sin(t * 17) * 0.012 * speed
    camera.lookAt(look)
    if (import.meta.env.DEV && window.__camAt) {
      camera.position.set(...window.__camAt.p)
      camera.lookAt(...window.__camAt.l)
    } // for looking at things up close while testing
    pan(camera)
    const bank = smooth(I.rail, I.chase, u) * (1 - smooth(I.chase, I.roof, u))
    camera.quaternion.multiply(
      q.setFromEuler(
        e.set(
          Math.sin(t * 0.21) * 0.005,
          Math.sin(t * 0.17) * 0.008,
          Math.sin(t * 0.8) * 0.05 * bank + (inNet ? Math.sin(t * 0.3) * 0.12 : 0),
        ),
      ),
    )
    camera.updateMatrixWorld()

    const k = day(u)
    sky.userData.apply(k, t, camera)
    sky.visible = !inNet
    net.visible = inNet
    town.visible = !inNet
    fog.color.copy(k.fog)
    fog.near = k.near
    fog.far = k.far
    if (inNet) {
      fog.color.set(light ? 0xefe6ff : 0x05030c)
      fog.near = 60
      fog.far = 420
    }
    scene.fog = fog
    renderer.setClearColor(fog.color, 1)
    townMat.uniforms.fogNear.value = fog.near
    townMat.uniforms.fogFar.value = fog.far
    townMat.uniforms.haze.value.copy(k.low).lerp(dusk.copy(k.glow), 0.35)
    hemi.intensity = k.hemi * (light ? 1 : 1.6)
    hemi.color.copy(k.glow).lerp(dusk.set(0xb9c8ff), 0.6)
    key.intensity = k.key
    key.position
      .copy(k.sun)
      .normalize()
      .multiplyScalar(200)
      .add(V(40, 90, 60))
      .add(camera.position)
    key.target.position.copy(camera.position)

    bay.visible = u < I.dive + 0.6
    street.visible = u > I.dive + 0.35 && u < I.climb
    crossStreet.visible = u > CUT[1] - 0.05 && u < I.ledge - 0.4
    if (crossStreet.visible) crossStreet.userData.tick(t, fog)
    if (bay.visible) bay.userData.tick(t, fog)
    if (street.visible) street.userData.tick(t, fog)
    movers.forEach((fn) => fn(t, dt))
    board.update(dt)
    const second = u > I.deep
    bulbs.forEach((l) => {
      if (l.userData.home && l.userData.second !== second) {
        l.userData.second = second
        const h = l.userData.home
        second ? l.position.set(-130 - h.z, h.y, RIDE_Z + h.x * 0.8) : l.position.copy(h)
      }
      const f = Math.sin(t * 11 + l.userData.ph) * Math.sin(t * 5.3 + l.userData.ph * 2)
      l.intensity = l.userData.p * (0.93 + 0.07 * f)
    })
    rain.visible = !inNet && u < I.ledge - 0.2
    rain.material.uniforms.k.value = smooth(I.ledge - 0.2, I.ledge - 0.8, u)
    steam.forEach((s) => {
      const a = (t * 0.13 + s.ph) % 1
      s.m.position.set(s.x + Math.sin(t * 0.4 + s.ph * 9) * 1.2 * a, s.y + a * s.s, s.z)
      s.m.scale.setScalar(s.s * (0.35 + a * 0.9))
      s.m.material.opacity = Math.sin(a * Math.PI) * (light ? 0.3 : 0.13)
    })
    beams.forEach((b, i) => {
      b.rotation.set(Math.sin(t * 0.17 + i * 2) * 0.4, 0, Math.cos(t * 0.13 + i) * 0.5)
      b.visible = u < I.street || u > I.rail
    })
    glitch.visible = cut > 0.01
    glitch.material.uniforms.k.value = cut
  })
  // neon bleeds into the wet air: bloom, where the graphics settings allow it
  if (!mobile && !light) {
    const target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 })
    const composer = new EffectComposer(renderer, target)
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.6, 0.5)
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(
      new ShaderPass({
        // one invalid pixel would spread into a black box, and nothing may burn out to white
        uniforms: { tDiffuse: { value: null } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader:
          'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; if (!(c.r >= 0. && c.g >= 0. && c.b >= 0.)) c = vec3(0.); gl_FragColor = vec4(min(c, vec3(1.15)), 1.); }',
      }),
    )
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    const size = new THREE.Vector2()
    let w = 0,
      h = 0,
      ratio = 0
    d.api.render = () => {
      renderer.getSize(size)
      if (size.x !== w || size.y !== h || ratio !== renderer.getPixelRatio()) {
        w = size.x
        h = size.y
        ratio = renderer.getPixelRatio()
        composer.setPixelRatio(ratio)
        composer.setSize(w, h)
      }
      composer.render()
    }
    d.onDispose(() => {
      bloom.dispose()
      composer.dispose()
    })
  }
  d.onDispose(() => {
    if (scene.fog === fog) scene.fog = new THREE.Fog(fog.color.clone(), 100, 300)
  })
  return d.api
}
