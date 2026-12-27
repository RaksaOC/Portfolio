// Deep Ocean: scrolling is a dive. The camera stays, the sea rises past it along a cliff with sandy ledges:
//   0 m      the reef: sunlight, sand ripples, coral, seagrass, kelp, reef fish, a turtle, dolphins
//   ~200 m   twilight: the wall, kelp and fans thinning out, jellyfish, mantas, a whale far off
//   ~1000 m  midnight: marine snow, glowing jellies and fish, an anglerfish
//   the floor: dunes, black smokers with tube worms, sponges, whatever still glows
// Loaded lazily from the theme's index.ts (loadScene). Animals are in life.ts.
import { tour, pan } from '../../state/tour'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rand, dotTexture, makeDecor } from '../shared/scene/kit'
import { fishSchools, turtle, manta, whale, dolphin, jelly, angler } from './life'

import type { SceneContext } from '../../models'
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

// smooth value noise, same on every visit (plants must sit on the ground it makes)
const H = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
const noise = (x: number, y: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g)
  return (H(i, j) * (1 - u) + H(i + 1, j) * u) * (1 - v) + (H(i, j + 1) * (1 - u) + H(i + 1, j + 1) * u) * v
}

// The cliff in profile, from the back of the reef to the floor under the camera: [z, y] points. Flat parts are ledges.
const PROFILE = [
  [-330, -14],
  [-230, -30],
  [-150, -36],
  [-104, -42],
  [-96, -62],
  [-118, -150],
  [-124, -215],
  [-96, -238],
  [-78, -246],
  [-74, -268],
  [-110, -370],
  [-120, -450],
  [-88, -478],
  [-66, -486],
  [-62, -510],
  [-104, -610],
  [-118, -690],
  [-100, -728],
  [-60, -742],
  [20, -748],
  [90, -750],
]
const LEDGES: Record<string, number[]> = {
  reef: [0, 3.0],
  shelf: [6.6, 8.0],
  deep: [11.6, 13.0],
  floor: [17.2, 19.4],
  wall1: [4.2, 6.3],
  wall2: [9.1, 11.2],
  wall3: [14.1, 16.2],
} // ranges along the profile
const DEPTH = 712 // how far the dive goes

function ground(x: number, s: number, out = V()) {
  const i = Math.min(PROFILE.length - 2, Math.max(0, Math.floor(s))),
    f = s - i
  const [z0, y0] = PROFILE[i],
    [z1, y1] = PROFILE[i + 1]
  const steep = Math.abs(y1 - y0) / (Math.hypot(z1 - z0, y1 - y0) + 0.01)
  const a = Math.abs(x) / 150
  const n = noise(x * 0.022 + 5, s * 1.3) - 0.5,
    m = noise(x * 0.09, s * 4.1 + 9) - 0.5
  out.set(x, y0 + (y1 - y0) * f, z0 + (z1 - z0) * f)
  out.z += a * a * 62 * (s < 17 ? 1 : 0.4) + (n * 46 + m * 12) * (0.35 + steep * 0.65) // the sides come forward: a bay
  out.y += (n * 13 + m * 4) * (1 - steep * 0.6) + a * a * 9 * (1 - steep)
  return out
}

export default async function deepOcean(ctx: SceneContext) {
  const d = makeDecor(ctx)
  const { camera, scene, renderer, mobile } = ctx
  const light = !ctx.isDark
  ctx.touch?.light({ color: light ? '#c8f4ff' : '#6fe6ff', power: 1.2 }) // a diver's lamp, the colour of the deep
  const n = (desk: number, mob: number) => (mobile ? mob : desk)
  const time = { value: 0 },
    sun = { value: 1 } // how much daylight reaches this depth

  const saved = { fov: camera.fov, far: camera.far }
  camera.fov = 72
  camera.far = 900
  camera.position.set(0, 0, 22)
  camera.updateProjectionMatrix()
  d.onDispose(() => {
    Object.assign(camera, saved)
    camera.rotation.set(0, 0, 0)
    camera.updateProjectionMatrix()
  })

  const sea = new THREE.Group() // everything that rises as you dive
  d.group.add(sea)

  // water colour by depth: [share of the dive, colour]
  const WATER = (
    (light
      ? [
          [0, '#cdeff7'],
          [0.3, '#c3e6f0'],
          [0.62, '#bddfeb'],
          [1, '#c4e0ea'],
        ]
      : [
          [0, '#0a4a63'],
          [0.16, '#07384f'],
          [0.38, '#041d33'],
          [0.66, '#020a17'],
          [1, '#02070f'],
        ]) as [number, string][]
  ).map(([k, c]): [number, THREE.Color] => [k, new THREE.Color(c)])
  const water = new THREE.Color()
  const waterAt = (p: number) => {
    let i = 0
    while (i < WATER.length - 2 && p > WATER[i + 1][0]) i++
    return water.copy(WATER[i][1]).lerp(WATER[i + 1][1], smooth(WATER[i][0], WATER[i + 1][0], p))
  }
  const fog = new THREE.Fog(waterAt(0).clone(), 46, 330)

  const sky = new THREE.HemisphereLight(0xbfefff, 0x2c4a50, 1)
  const rays = new THREE.DirectionalLight(0xe9fbff, 1)
  rays.position.set(40, 120, 50)
  d.group.add(sky, rays)

  // sunlight dancing on whatever faces up, near the surface
  const lift = { value: 0 } // how far the sea has risen
  // `rock`: weathered stone and sand, with relief. `grow`: a living thing about 1 tall, dark where it meets the ground, its tips paler by this much
  const caustics = (
    mat: THREE.MeshLambertMaterial,
    key: string,
    vertex = '',
    { rock = false, grow = null }: { rock?: boolean; grow?: number | null } = {},
  ) => {
    mat.onBeforeCompile = (s) => {
      s.uniforms.uTime = time
      s.uniforms.uSun = sun
      s.uniforms.uLift = lift
      s.vertexShader = `uniform float uTime; varying vec3 vSea; varying float vUp, vTall;\n${s.vertexShader}`
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvTall = position.y;\n${vertex}`)
        .replace(
          '#include <fog_vertex>',
          `#include <fog_vertex>
          vec4 seaPos = vec4(transformed, 1.); vec3 seaN = objectNormal;
          #ifdef USE_INSTANCING
            seaPos = instanceMatrix * seaPos; seaN = mat3(instanceMatrix) * seaN;
          #endif
          vSea = (modelMatrix * seaPos).xyz; vUp = normalize(mat3(modelMatrix) * seaN).y;`,
        )
      s.fragmentShader = `uniform float uTime, uSun; varying vec3 vSea; varying float vUp, vTall;
        float web(vec2 p){ float t = uTime * .55, a = 0.; vec2 q = p; for (int i = 0; i < 3; i++) { float k = float(i); q += vec2(sin(q.y * 1.3 + t + k), cos(q.x * 1.2 - t * .9 + k * 2.)) * .62; a += 1. / (.35 + 9. * abs(sin(q.x + t * .3) * cos(q.y - t * .2))); } return pow(a / 4.2, 1.8); }
        ${
          rock
            ? `uniform float uLift;
        float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`
            : ''
        }
        ${s.fragmentShader}`
        .replace(
          '#include <color_fragment>',
          rock
            ? `#include <color_fragment>
          float relief = 0.;
          { vec3 q = vec3(vSea.x, vSea.y - uLift, vSea.z); float steep = 1. - smoothstep(.35, .8, vUp);
            vec3 w = q + 5. * (vec3(n3(q * .06), n3(q * .06 + 31.), n3(q * .06 + 57.)) - .5); // bend everything a little
            float px = length(fwidth(q)); // detail finer than a pixel only shimmers: let it go
            float big = n3(q * .05), mid = n3(w * vec3(.20, .30, .20)), small = n3(w * vec3(.55, .8, .55)), fine = mix(.5, n3(q * 1.5), smoothstep(.9, .3, px)), grit = mix(.5, n3(q * 4.3), smoothstep(.35, .1, px));
            float beds = w.y * .11 + big * 2.8 + mid * .55, bed = fract(beds), id = floor(beds); // beds of rock, each worn back a little under the next
            float worn = smoothstep(.25, .65, n3(q * .045 + 90.)); // in places the beds are worn smooth
            float ledge = mix(.8, smoothstep(0., .16, bed) * smoothstep(1., .55, bed), worn), tone = fract(sin(id * 12.99) * 43758.5);
            float knob = 1. - abs(2. * mid - 1.), pits = smoothstep(.34, .16, small);
            float rock = ledge * .55 + knob * .75 + small * .55 + fine * .22 + grit * .08 - pits * .35;
            float shade = (.42 + .62 * smoothstep(.2, 1.5, rock)) * (.82 + .3 * tone) * mix(1., .72, smoothstep(.14, .0, bed) * worn);
            relief = mix((fine * .16 + grit * .07) , rock * 1.5, steep);
            diffuseColor.rgb *= mix(1. + .22 * (fine - .5) + .30 * (grit - .5) - .12 * smoothstep(.55, .75, mid), shade * 1.5, steep);
            float crust = steep * smoothstep(.56, .74, n3(w * .11 + 20.) + (small - .5) * .22);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40, .20, .27) * (.45 + rock * .5), crust * .45); // red algae
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .60, .48) * (.5 + rock * .45), steep * smoothstep(.62, .78, n3(w * .16 + 70.) + (fine - .5) * .3) * .35); // pale sponge crust
            diffuseColor.rgb *= mix(1., 1.12, smoothstep(.3, .8, vUp) * steep);
          }`
            : grow === null
              ? '#include <color_fragment>'
              : `#include <color_fragment>
          diffuseColor.rgb *= mix(.38, 1., smoothstep(-.12, .42, vTall));
          diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * 1.5 + .16, vec3(1.)), smoothstep(.5, 1.05, vTall) * ${grow.toFixed(2)});`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          rock
            ? `#include <normal_fragment_maps>
          { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
            vec3 g = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2); normal = normalize(abs(det) * normal - g * smoothstep(260., 60., vViewPosition.z)); }`
            : '#include <normal_fragment_maps>',
        )
        .replace(
          '#include <opaque_fragment>',
          `outgoingLight += outgoingLight * vec3(.85, 1., .95) * web(vSea.xz * .16 + vSea.y * .05) * smoothstep(.05, .8, vUp) * uSun * 1.5;\n#include <opaque_fragment>`,
        )
    }
    mat.customProgramCacheKey = () => key
    return mat
  }

  // ---------------------------------------------------------------- the cliff and its sand
  {
    const U = n(170, 90),
      S = n(300, 160),
      W = 340
    const pos = new Float32Array((U + 1) * (S + 1) * 3),
      col = new Float32Array(pos.length),
      idx = []
    const v = V(),
      c = new THREE.Color()
    const sand = new THREE.Color(light ? 0xf0dfb8 : 0xd9c08c),
      rock = new THREE.Color(light ? 0x8fa3a6 : 0x4f6468),
      moss = new THREE.Color(0x4f7a52),
      ash = new THREE.Color(light ? 0xb9c3c6 : 0x8c9296)
    for (let j = 0; j <= S; j++)
      for (let i = 0; i <= U; i++) {
        const s = (j / S) * (PROFILE.length - 1.001),
          x = (i / U - 0.5) * W * (0.8 + s * 0.02)
        ground(x, s, v)
        const o = (j * (U + 1) + i) * 3
        const k = Math.min(PROFILE.length - 2, Math.floor(s)),
          flat =
            1 -
            Math.abs(PROFILE[k + 1][1] - PROFILE[k][1]) / Math.hypot(PROFILE[k + 1][0] - PROFILE[k][0], PROFILE[k + 1][1] - PROFILE[k][1])
        const g = smooth(0.12, 0.55, flat + (noise(x * 0.05, s * 3) - 0.5) * 0.35),
          deep = s / PROFILE.length
        c.copy(rock)
          .lerp(moss, smooth(0.5, 0.8, noise(x * 0.04 + 3, s * 2)) * (1 - deep) * 0.7)
          .lerp(v.y < -500 ? ash : sand, g)
          .multiplyScalar(0.86 + noise(x * 0.4, s * 18) * 0.28)
        // wind-ripple pattern of the sand
        v.y += g * Math.sin(v.z * 0.95 + noise(x * 0.06, s * 2) * 9) * 0.32
        pos.set([v.x, v.y, v.z], o)
        col.set([c.r, c.g, c.b], o)
        if (j < S && i < U) {
          const a = j * (U + 1) + i,
            b = a + U + 1
          idx.push(a, b, a + 1, b, b + 1, a + 1)
        }
      }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    sea.add(
      new THREE.Mesh(
        geo,
        caustics(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'sea-ground', '', { rock: true }),
      ),
    )
  }

  // ---------------------------------------------------------------- planting
  const o = new THREE.Object3D(),
    spot = V(),
    tint = new THREE.Color()
  const SWAY = (k: string) =>
    `float h = max(position.y, 0.); float ph = instanceMatrix[3][0] * .13 + instanceMatrix[3][2] * .09; transformed.x += (sin(uTime * 1.1 + ph + h * 1.6) * .6 + sin(uTime * .43 + ph) * .7) * h * h * ${k}; transformed.z += cos(uTime * .8 + ph + h * 1.3) * h * h * ${k} * .6;`
  /** Scatter `count` copies over a ledge. `clump` gathers them in patches; `keep` leaves the middle of the view free. */
  function plant(
    geo: THREE.BufferGeometry,
    mat: THREE.MeshLambertMaterial,
    count: number,
    {
      ledge,
      size,
      colors,
      clump = 0,
      keep = 0,
      lean = 0.12,
      sink = 0,
      out = 0,
    }: { ledge: string; size: number[]; colors: string[]; clump?: number; keep?: number; lean?: number; sink?: number; out?: number },
  ) {
    const im = new THREE.InstancedMesh(geo, mat, count)
    im.frustumCulled = false
    const [a, b] = LEDGES[ledge]
    for (let i = 0; i < count; i++) {
      let x = 0,
        s = 0
      for (let tries = 0; tries < 12; tries++) {
        x = rand(-150, 150)
        s = rand(a, b)
        if (clump && noise(x * 0.045 + clump * 7, s * 2.4 + clump) < 0.56) continue
        if (keep && Math.abs(x) < keep && s > a + (b - a) * 0.6) continue
        break
      }
      ground(x, s, spot)
      o.position.copy(spot)
      o.position.y -= sink
      if (out)
        o.rotation.set(out + rand(-0.3, 0.3), 0, -Math.sign(x) * Math.abs(x / 150) * 0.5 + rand(-0.4, 0.4)) // growing out of a wall
      else o.rotation.set(rand(-lean, lean), rand(0, 6.3), rand(-lean, lean))
      const k = rand(size[0], size[1])
      o.scale.set(k * rand(0.85, 1.15), k * rand(0.8, 1.25), k * rand(0.85, 1.15))
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
      if (colors) im.setColorAt(i, tint.set(colors[Math.floor(Math.random() * colors.length)]).multiplyScalar(rand(0.8, 1.15)))
    }
    im.userData.y = PROFILE[Math.floor((a + b) / 2)][1]
    sea.add(im)
    plants.push(im)
    return im
  }
  const plants: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[] = []
  const reefMat = (key: string, sway = '', { grow = 0.35, ...extra }: { grow?: number } & THREE.MeshLambertMaterialParameters = {}) =>
    caustics(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...extra }), `${key}|${grow}`, sway, { grow })

  // geometry, all standing on y = 0 and about 1 high
  const blade = new THREE.PlaneGeometry(0.075, 1, 1, 5).translate(0, 0.5, 0)
  {
    const p = blade.attributes.position
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - p.getY(i) ** 2 * 0.85))
  }
  const tuft = mergeGeometries(
    Array.from({ length: 6 }, (_, i) =>
      blade
        .clone()
        .scale(1, rand(0.55, 1), 1)
        .rotateZ(rand(-0.22, 0.22))
        .rotateY(i * 1.1)
        .translate(rand(-0.16, 0.16), 0, rand(-0.16, 0.16)),
    ),
  )
  const kelp = (() => {
    const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.006, 0.01, 1, 4, 14).translate(0, 0.5, 0)]
    for (let i = 1; i < 24; i++) {
      const y = i / 24,
        leaf = new THREE.PlaneGeometry(0.15, 0.04, 4, 1)
      const p = leaf.attributes.position
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k) + 0.075
        p.setXYZ(k, x, p.getY(k) * Math.sin((x / 0.15) * 2.7 + 0.35) - x * x * 2.6, Math.sin(x * 40) * 0.006)
      }
      parts.push(leaf.rotateY(i * 2.4).translate(0, y, 0))
    }
    return mergeGeometries(
      parts.map((g) => {
        const k = g.index ? g.toNonIndexed() : g
        k.deleteAttribute('uv')
        return k
      }),
    )
  })()
  const tube = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => {
    const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 5, 1)
    g.translate(0, a.distanceTo(b) / 2, 0)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()))
    return g.translate(a.x, a.y, a.z)
  }
  const staghorn = (() => {
    const parts: (THREE.CylinderGeometry | THREE.SphereGeometry)[] = []
    const grow = (a: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number) => {
      const b = a.clone().addScaledVector(dir, len)
      parts.push(tube(a, b, r, r * 0.72))
      if (!depth) return parts.push(new THREE.SphereGeometry(r * 0.85, 5, 4).translate(b.x, b.y, b.z))
      for (let i = 0; i < (depth > 2 ? 3 : 2); i++)
        grow(
          b,
          dir
            .clone()
            .add(V(rand(-0.85, 0.85), rand(0.1, 0.5), rand(-0.85, 0.85)))
            .normalize(),
          len * rand(0.62, 0.82),
          r * 0.72,
          depth - 1,
        )
    }
    for (let i = 0; i < 3; i++) grow(V(), V(rand(-0.6, 0.6), 1, rand(-0.6, 0.6)).normalize(), 0.3, 0.055, 3)
    return mergeGeometries(parts.map((g) => g.toNonIndexed()))
  })()
  const weld = (g: THREE.IcosahedronGeometry) => {
    g.deleteAttribute('normal')
    g.deleteAttribute('uv')
    return mergeVertices(g, 1e-3)
  } // smooth, not faceted
  const brain = weld(new THREE.IcosahedronGeometry(0.62, 9))
  {
    const p = brain.attributes.position,
      v = V()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const k = 1 + 0.05 * Math.sin(v.x * 26 + Math.sin(v.z * 15) * 2.4) * Math.cos(v.y * 18 + Math.sin(v.x * 13) * 2)
      p.setXYZ(i, v.x * k, v.y * k * 0.72, v.z * k)
    }
    brain.computeVertexNormals()
  }
  const lathe = (pts: number[][], n: number) =>
    new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(pts.length * 3), n)
  // plate coral: broad shelves with a wavy, broken rim, rough on top
  const plate = (r: number, y: number, x: number, z: number, seed: number) => {
    const g = lathe(
        [
          [0.07, -0.42],
          [0.1, -0.2],
          [0.3, -0.06],
          [0.78, 0.03],
          [1, 0.07],
          [0.99, 0.11],
          [0.7, 0.09],
          [0.3, 0.05],
          [0.001, 0.06],
        ],
        40,
      ).scale(r, 0.9, r),
      p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i),
        pz = p.getZ(i),
        a = Math.atan2(pz, px),
        e = Math.min(1, Math.hypot(px, pz) / r) ** 2
      const k = 1 + e * (0.13 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 7 + seed * 2) + 0.05 * Math.sin(a * 13 + seed))
      p.setXYZ(i, px * k, p.getY(i) + e * 0.06 * Math.sin(a * 4 + seed * 3) + 0.018 * Math.sin(px * 31) * Math.sin(pz * 29), pz * k)
    }
    g.computeVertexNormals()
    return g.translate(x, y, z)
  }
  const table = mergeGeometries([plate(0.82, 0.5, 0, 0, 1), plate(0.5, 0.78, 0.26, 0.14, 4), plate(0.4, 0.66, -0.36, -0.2, 7)])
  const fan = (() => {
    const parts: THREE.CylinderGeometry[] = []
    const grow = (a: THREE.Vector3, ang: number, len: number, r: number, depth: number) => {
      const b = a.clone().add(V(Math.sin(ang) * len, Math.cos(ang) * len, 0))
      parts.push(tube(a, b, r, r * 0.7))
      if (depth) for (const s of [-1, 0.15, 1]) grow(b, ang + s * rand(0.28, 0.55), len * 0.72, r * 0.66, depth - 1)
    }
    grow(V(), 0, 0.3, 0.03, 4)
    return mergeGeometries(parts.map((g) => g.toNonIndexed()))
  })()
  // tube sponges: hollow, with a rolled lip and a dark throat
  const sponge = mergeGeometries(
    [0, 1, 2, 3, 4].map((i) => {
      const h = rand(0.55, 1.1),
        g = lathe(
          [
            [0.09, 0],
            [0.12, h * 0.3],
            [0.13, h * 0.65],
            [0.165, h * 0.94],
            [0.155, h],
            [0.12, h * 0.97],
            [0.09, h * 0.7],
            [0.001, h * 0.35],
          ],
          16,
        ),
        p = g.attributes.position
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k),
          y = p.getY(k),
          z = p.getZ(k),
          b = 1 + 0.07 * Math.sin(Math.atan2(z, x) * 5 + y * 9 + i) + 0.05 * Math.sin(y * 21 + i * 2)
        p.setX(k, x * b)
        p.setZ(k, z * b)
      }
      g.computeVertexNormals()
      return g
        .rotateZ(rand(-0.28, 0.28))
        .rotateY(i * 1.26)
        .translate(Math.cos(i * 1.26) * 0.2, 0, Math.sin(i * 1.26) * 0.2)
    }),
  )
  const anemone = mergeGeometries([
    new THREE.CylinderGeometry(0.34, 0.24, 0.34, 12).translate(0, 0.17, 0),
    ...Array.from({ length: 34 }, (_, i) => {
      const a = i * 2.4,
        r = 0.05 + Math.sqrt(i / 34) * 0.28
      return new THREE.CapsuleGeometry(0.02, 0.46, 2, 5)
        .translate(0, 0.25, 0)
        .rotateZ(-r * 1.9)
        .rotateY(-a)
        .translate(Math.cos(a) * r, 0.3, Math.sin(a) * r)
    }),
  ])
  const stone = weld(new THREE.IcosahedronGeometry(0.6, 9))
  {
    const p = stone.attributes.position,
      v = V()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const k =
        0.74 +
        0.42 * noise(v.x * 2.4 + 7, v.y * 2.4 + v.z * 1.7) +
        0.16 * noise(v.x * 6 + v.y * 3, v.z * 6 - v.y * 4) +
        0.07 * noise(v.x * 15 + v.y * 8, v.z * 15 - v.y * 9)
      p.setXYZ(i, v.x * k, v.y * k * 0.75, v.z * k)
    }
    stone.computeVertexNormals()
  }
  const star = (() => {
    const s = new THREE.Shape()
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2,
        r = i % 2 ? 0.2 : 0.6
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r)
    }
    return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 })
      .rotateX(-Math.PI / 2)
      .translate(0, 0.06, 0)
  })()
  // giant tube worms: leaning white tubes, each with a red feathery plume
  const worms = mergeGeometries(
    Array.from({ length: 9 }, (_, i) => {
      const x = rand(-0.3, 0.3),
        z = rand(-0.3, 0.3),
        h = rand(0.45, 1),
        dx = rand(-0.12, 0.12),
        dz = rand(-0.12, 0.12)
      const stem = new THREE.TubeGeometry(
        new THREE.QuadraticBezierCurve3(V(x, 0, z), V(x + dx * 0.2, h * 0.6, z + dz * 0.2), V(x + dx, h, z + dz)),
        8,
        0.034,
        8,
      )
      const plume = lathe(
          [
            [0.012, -0.02],
            [0.05, 0.03],
            [0.068, 0.12],
            [0.05, 0.22],
            [0.004, 0.29],
          ],
          18,
        ),
        p = plume.attributes.position
      for (let k = 0; k < p.count; k++) {
        const c = Math.floor(k / (p.count / 19)) % 2 ? 0.55 : 1.15
        p.setX(k, p.getX(k) * c)
        p.setZ(k, p.getZ(k) * c)
      } // pleated into feathers
      plume.computeVertexNormals()
      return mergeGeometries([
        stem,
        plume
          .rotateZ(-dx)
          .rotateX(dz)
          .rotateY(i)
          .translate(x + dx, h, z + dz),
      ])
    }),
  )

  const CORAL = light
    ? ['#e0527f', '#ea8a3c', '#a86be0', '#2fae98', '#e0b03a', '#d9556a']
    : ['#ff6f9f', '#ff9a52', '#b98aff', '#38d8b8', '#ffd166', '#ff7a7a', '#6fb6ff']
  // the reef
  plant(tuft, reefMat('sea-tuft', SWAY('.34')), n(2600, 700), {
    ledge: 'reef',
    size: [4, 10],
    colors: ['#3f9e57', '#5cbf63', '#2f7f57', '#8acb5d'],
    clump: 1,
  })
  plant(kelp, reefMat('sea-kelp', SWAY('.16')), n(120, 34), {
    ledge: 'reef',
    size: [34, 74],
    colors: ['#8a8f2e', '#6f8a2d', '#a89a38'],
    clump: 2,
    keep: 60,
    lean: 0.06,
  })
  plant(staghorn, reefMat('sea-coral'), n(170, 50), { ledge: 'reef', size: [5, 13], colors: CORAL, clump: 3 })
  plant(brain, reefMat('sea-coral'), n(110, 34), { ledge: 'reef', size: [3, 9], colors: CORAL, clump: 3, sink: 0.4 })
  plant(table, reefMat('sea-coral'), n(90, 26), { ledge: 'reef', size: [5, 12], colors: CORAL, clump: 4 })
  plant(anemone, reefMat('sea-anem', SWAY('.2')), n(80, 24), {
    ledge: 'reef',
    size: [3, 6.5],
    colors: ['#ff9ad0', '#ffd7a0', '#a6f0d0', '#c9a6ff'],
    clump: 3,
  })
  plant(star, reefMat('sea-coral'), n(34, 12), { ledge: 'reef', size: [1.6, 3.2], colors: ['#ff8a4c', '#e8506b', '#ffc24b'], lean: 0.05 })
  plant(stone, reefMat('sea-coral'), n(120, 40), { ledge: 'reef', size: [2, 9], colors: ['#7f8f8c', '#6a7f80', '#97998a'], sink: 0.8 })
  // the first ledge down
  plant(fan, reefMat('sea-fan', SWAY('.10')), n(150, 46), {
    ledge: 'shelf',
    size: [9, 22],
    colors: ['#c24a8a', '#e0663c', '#8f5bd6', '#e0a13c'],
    clump: 2,
    keep: 30,
  })
  plant(tuft, reefMat('sea-tuft', SWAY('.34')), n(620, 180), { ledge: 'shelf', size: [4, 9], colors: ['#2c6f5a', '#3a8a6a'], clump: 1 })
  plant(sponge, reefMat('sea-coral'), n(120, 36), {
    ledge: 'shelf',
    size: [4, 11],
    colors: ['#d98a3c', '#c8577f', '#7f8fd9', '#c9b45a'],
    clump: 4,
  })
  plant(stone, reefMat('sea-coral'), n(90, 30), { ledge: 'shelf', size: [3, 11], colors: ['#54686c', '#465a60'], sink: 1 })
  // the walls between the ledges
  for (const [wall, k] of [
    ['wall1', 0.5],
    ['wall2', 0.32],
  ] as [string, number][]) {
    plant(fan, reefMat('sea-fan', SWAY('.10')), Math.round(n(150, 46) * k), {
      ledge: wall,
      size: [7, 17],
      colors: ['#c8508c', '#e2703f', '#8f5bd6', '#e0a13c', '#d8475a'],
      clump: 3,
      out: 0.75,
    })
    plant(sponge, reefMat('sea-coral'), Math.round(n(150, 46) * k), {
      ledge: wall,
      size: [3, 8],
      colors: ['#d98a3c', '#c8577f', '#7f8fd9', '#c9b45a'],
      clump: 4,
      out: 0.9,
    })
    plant(tuft, reefMat('sea-tuft', SWAY('.34')), Math.round(n(520, 150) * k), {
      ledge: wall,
      size: [3, 7],
      colors: ['#2c6f5a', '#3a8a6a', '#4a7d4a'],
      clump: 2,
      out: 0.7,
    })
    plant(brain, reefMat('sea-coral'), Math.round(n(80, 26) * k), {
      ledge: wall,
      size: [2.5, 7],
      colors: ['#a8577f', '#8f7a4a', '#5f8f8a'],
      clump: 5,
      out: 1.1,
      sink: 0.5,
    })
  }
  // the dark ledge: things that make their own light
  const glowing = (key: string, color: number, sway?: string) =>
    reefMat(key, sway, { grow: 0.7, emissive: color, emissiveIntensity: light ? 0.25 : 0.75 })
  plant(fan, glowing('sea-fan', 0x1e7fa8, SWAY('.08')), n(70, 24), {
    ledge: 'deep',
    size: [8, 18],
    colors: ['#4fd0ff', '#8f7bff'],
    clump: 2,
  })
  plant(anemone, glowing('sea-anem', 0x7a2f9e, SWAY('.2')), n(80, 26), {
    ledge: 'deep',
    size: [4, 8],
    colors: ['#d88bff', '#ff8bd0'],
    clump: 3,
  })
  plant(fan, glowing('sea-fan', 0x1c6f94, SWAY('.08')), n(80, 26), {
    ledge: 'wall3',
    size: [6, 13],
    colors: ['#4fd0ff', '#7de3c9', '#8f7bff'],
    clump: 2,
    out: 0.8,
  })
  plant(stone, reefMat('sea-coral'), n(100, 34), { ledge: 'deep', size: [3, 12], colors: ['#33424a', '#2a363e'], sink: 1 })
  // the floor
  plant(stone, reefMat('sea-coral'), n(150, 46), {
    ledge: 'floor',
    size: [2, 12],
    colors: ['#3f474c', '#31383d', '#50555a'],
    sink: 1,
    keep: 18,
  })
  plant(worms, glowing('sea-worm', 0x8a1420, SWAY('.06')), n(90, 30), {
    ledge: 'floor',
    size: [7, 16],
    colors: ['#ff5a5a', '#ffd9d0', '#ff8270'],
    clump: 5,
    keep: 26,
  })
  plant(sponge, glowing('sea-coral-glow', 0x155c66), n(60, 20), {
    ledge: 'floor',
    size: [4, 10],
    colors: ['#9ff0ea', '#cfe9f5'],
    clump: 2,
    keep: 22,
  })

  // ---------------------------------------------------------------- surface and light shafts
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 900),
    new THREE.ShaderMaterial({
      uniforms: { uTime: time, light: { value: light ? 1 : 0 } },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uTime, light; varying vec3 vP; void main(){ vec2 p = vP.xz * .05; float t = uTime * .5, a = 0.; for (int i = 0; i < 4; i++) { float k = float(i); p += vec2(sin(p.y * 1.4 + t + k * 1.7), cos(p.x * 1.2 - t + k)) * .55; a += 1. / (.4 + 8. * abs(sin(p.x) * cos(p.y))); }
      a = pow(a / 5.5, 1.5); float d = smoothstep(420., 40., length(vP.xz - vec2(60., -90.))); gl_FragColor = vec4(mix(vec3(.45, .90, 1.), vec3(1.), a * d) , (a * .75 + .16) * d * mix(.85, .9, light)); }`,
    }),
  )
  surface.rotation.x = Math.PI / 2
  surface.position.set(0, 74, -150)
  sea.add(surface)
  const shafts = new THREE.Group()
  for (let i = 0; i < n(13, 7); i++) {
    const w = rand(8, 26)
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, 300),
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: time,
          k: { value: 0 },
          ph: { value: rand(0, 9) },
          color: { value: new THREE.Color(light ? 0xffffff : 0xa8f0ff) },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader:
          'uniform float uTime, k, ph; uniform vec3 color; varying vec2 vUv; void main(){ float e = sin(vUv.x * 3.1416); float s = .6 + .4 * sin(uTime * .5 + ph + vUv.x * 5.); gl_FragColor = vec4(color, e * e * s * pow(vUv.y, 1.4) * k); }',
      }),
    )
    m.position.set(rand(-170, 190), -70, rand(-190, -30))
    m.rotation.z = 0.28 + rand(-0.08, 0.08)
    shafts.add(m)
  }
  sea.add(shafts)

  // ---------------------------------------------------------------- particles: bubbles, marine snow, smoke
  const drift = (
    count: number,
    size: number,
    color: number,
    y0: number,
    y1: number,
    speed: number,
    opacity: number,
    box = [-150, 150, -170, 10],
  ) => {
    const pos = new Float32Array(count * 3),
      ph = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos.set([rand(box[0], box[1]), rand(y0, y1), rand(box[2], box[3])], i * 3)
      ph[i] = rand(0, 6.3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('ph', new THREE.BufferAttribute(ph, 1))
    const m = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: { uTime: time, color: { value: new THREE.Color(color) }, map: { value: dotTexture() }, px: ctx.px },
        transparent: true,
        depthWrite: false,
        blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
        vertexShader: `attribute float ph; uniform float uTime, px; varying float vA; void main(){ vec3 p = position; float H = ${(y1 - y0).toFixed(1)}; p.y = ${y0.toFixed(1)} + mod(p.y - ${y0.toFixed(1)} + uTime * ${speed.toFixed(2)} * (.6 + fract(ph) * .8), H); p.x += sin(uTime * .6 + ph * 3.) * 1.6; float e = (p.y - ${y0.toFixed(1)}) / H; vA = smoothstep(0., .06, e) * smoothstep(1., .9, e); vec4 w = modelViewMatrix * vec4(p, 1.); vA *= smoothstep(330., 60., -w.z); gl_PointSize = ${size.toFixed(1)} * px * (.5 + fract(ph * 5.)) * 60. / -w.z; gl_Position = projectionMatrix * w; }`,
        fragmentShader: `uniform sampler2D map; uniform vec3 color; varying float vA; void main(){ gl_FragColor = vec4(color, texture2D(map, gl_PointCoord).a * vA * ${opacity.toFixed(2)}); }`,
      }),
    )
    m.frustumCulled = false
    sea.add(m)
    return m
  }
  drift(n(280, 110), 7, light ? 0x2b93b3 : 0xc9f7ff, -60, 72, 9, 0.75)
  drift(n(900, 320), 4.5, light ? 0x3d7186 : 0xb7cfe0, -760, -90, -1.6, 0.55)

  // black smokers on the floor
  const fires: THREE.Sprite[] = []
  for (const [x, s] of [
    [-64, 18.1],
    [-82, 17.9],
    [58, 18.2],
    [86, 17.8],
    [34, 17.5],
  ]) {
    ground(x, s, spot)
    const h = rand(15, 27)
    // a chimney of mineral crust: stacked, fluted and lumpy, with smaller spires at its foot
    const spire = (r0: number, r1: number, tall: number, seed: number) => {
      const g = new THREE.CylinderGeometry(r1, r0, tall, 40, 44, true),
        p = g.attributes.position
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i),
          y = p.getY(i),
          pz = p.getZ(i),
          a = Math.atan2(pz, px),
          c = Math.cos(a),
          s2 = Math.sin(a)
        const k =
          0.72 +
          0.5 * noise(c * 1.6 + seed + 9, y * 0.34 + s2 * 1.6) +
          0.3 * noise(c * 4 + seed + 20, y * 0.9 + s2 * 4) +
          0.14 * noise(c * 9 + 40, y * 2.2 + s2 * 9)
        p.setX(i, px * k + Math.sin(y * 0.22 + seed) * 0.5)
        p.setZ(i, pz * k)
      }
      return g
    }
    const chimney = mergeGeometries([
      spire(5.2, 1.5, h, Math.abs(x)),
      ...[0, 1, 2].map((i) => {
        const tall = h * rand(0.25, 0.5),
          a = i * 2.1 + x
        return spire(2.6, 0.5, tall, i * 5 + 3).translate(Math.cos(a) * 4.4, (tall - h) / 2, Math.sin(a) * 4.4)
      }),
    ])
    chimney.computeVertexNormals()
    const m = new THREE.Mesh(
      chimney,
      caustics(new THREE.MeshLambertMaterial({ color: 0x5a4a44, side: THREE.DoubleSide }), 'sea-ground', '', { rock: true }),
    )
    m.position.set(spot.x, spot.y + h / 2 - 1.5, spot.z)
    const top = m.position.y + h / 2
    const ember = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: dotTexture(),
        color: 0xff7a2c,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    ember.position.set(spot.x, top, spot.z)
    ember.scale.setScalar(9)
    sea.add(m, ember)
    drift(n(70, 30), 46, light ? 0x5d6a70 : 0x2a2f36, top, top + 62, 8, light ? 0.3 : 0.5, [
      spot.x - 2.5,
      spot.x + 2.5,
      spot.z - 2,
      spot.z + 2,
    ]).material.blending = THREE.NormalBlending
    fires.push(ember)
  }
  const fire = new THREE.PointLight(0xff8a45, 0, 130, 1.3)
  fire.position.set(-58, -722, -34)
  const fire2 = fire.clone()
  fire2.position.set(60, -722, -34)
  const cold = new THREE.PointLight(0x4fc8ff, 0, 170, 1.2)
  cold.position.set(0, -440, -30)
  sea.add(fire, fire2, cold)

  // ---------------------------------------------------------------- animals
  const fish = fishSchools(
    [
      {
        n: n(90, 34),
        kind: 'reef',
        size: 3.4,
        colors: ['#ffb02e', '#ffd95a', '#ff8a3c'],
        at: [-44, -6, -80],
        loop: [58, 8, 34],
        speed: 0.16,
        spread: 17,
      },
      {
        n: n(80, 30),
        size: 2.8,
        colors: ['#4fb8ff', '#7fe0ff', '#3a7dff'],
        at: [60, 14, -96],
        loop: [50, 10, 40],
        speed: -0.2,
        spread: 15,
      },
      {
        n: n(26, 12),
        kind: 'reef',
        size: 5.2,
        colors: ['#ff6f91', '#ffd1dc', '#ffe08a'],
        at: [0, -20, -78],
        loop: [92, 5, 20],
        speed: 0.1,
        spread: 22,
      },
      {
        n: n(170, 60),
        size: 2.6,
        colors: ['#cfe3ee', '#a9c6d8', '#e6f3fa'],
        at: [10, -170, -86],
        loop: [96, 16, 46],
        speed: 0.13,
        spread: 23,
      },
      { n: n(60, 24), size: 4.2, colors: ['#8fb2c9', '#6f93ad'], at: [-30, -320, -84], loop: [104, 14, 34], speed: -0.1, spread: 18 },
      {
        n: n(70, 26),
        size: 2.2,
        colors: ['#8ff7ff', '#9fb6ff'],
        glow: 0x2f9fd0,
        at: [20, -520, -66],
        loop: [84, 14, 32],
        speed: 0.09,
        spread: 20,
      },
    ],
    time,
  )
  sea.add(fish.group)

  // swimmers on wide loops: [object, size, depth, loop radii, centre z, speed, start]
  const swimmers = (
    [
      [turtle(), 5, 2, [84, 34], -62, 0.07, 0.4],
      [turtle(), 3.6, -18, [70, 26], -84, -0.06, 2.4],
      [dolphin(time), 10, 40, [130, 30], -96, 0.17, 1.2],
      [dolphin(time), 8.5, 47, [126, 28], -104, 0.17, 1.34],
      [dolphin(time), 9, 36, [134, 30], -108, 0.17, 1.02],
      [manta(time), 8, -124, [104, 38], -74, 0.08, 0],
      [manta(time), 5.5, -196, [84, 30], -60, -0.1, 3],
      [whale(time), 52, -292, [190, 34], -150, 0.035, 1.5],
    ] as [THREE.Group, number, number, number[], number, number, number][]
  ).map(([g, size, y, r, z, speed, ph]) => {
    g.scale.setScalar(size)
    sea.add(g)
    ctx.touch?.add(g, { lift: size * 0.18 })
    return { g, y, r, z, speed, ph }
  })
  const fish2 = angler()
  fish2.scale.setScalar(8.5)
  sea.add(fish2)
  ctx.touch?.add(fish2, { kind: 'near', pull: 0.3 })

  const J = light ? ['#2f87c9', '#8d5bc9', '#c94f93'] : ['#6fd6ff', '#b48aff', '#ff8ad0', '#7dffd8']
  const jellies = Array.from({ length: n(22, 9) }, (_, i) => {
    const g = jelly(time, J[i % J.length], light)
    const deep = i / n(22, 9)
    const s = { g, x: rand(-110, 110), y: -110 - deep * 520 + rand(-20, 20), z: rand(-100, -26), ph: rand(0, 6), k: rand(3.4, 9) }
    if (Math.abs(s.x) < 34) s.z = -rand(70, 110)
    g.scale.setScalar(s.k)
    sea.add(g)
    ctx.touch?.add(g, { lift: s.k * 0.3 })
    return s
  })

  // ---------------------------------------------------------------- every frame
  let p = 0,
    started = false
  const ahead = V()
  const want = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight
    return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
  }
  d.onUpdate((dt, t) => {
    p = tour.u !== null ? tour.u : p + (want() - p) * (started ? 1 - Math.exp(-dt * 3.6) : 1)
    started = tour.u === null
    time.value = t
    const y = (lift.value = p * DEPTH)
    sea.position.y = y
    camera.position.set(Math.sin(t * 0.13) * 3, Math.sin(t * 0.21) * 1.6, 22)
    camera.rotation.set(
      -0.05 - smooth(0.9, 1, p) * 0.05 + Math.sin(t * 0.17) * 0.008,
      Math.sin(t * 0.11) * 0.03,
      Math.sin(t * 0.15) * 0.008,
    )
    pan(camera)

    // light fails with depth
    const day = Math.exp(-p * 4.6)
    sun.value = smooth(0.2, 0, p)
    waterAt(p)
    fog.color.copy(water)
    fog.near = light ? 46 - 40 * smooth(0.04, 0.2, p) : 46
    fog.far = light ? 330 - 175 * smooth(0.04, 0.2, p) : 330 - 90 * smooth(0.3, 0.8, p)
    scene.fog = fog
    renderer.setClearColor(water, 1)
    sky.intensity = light ? 2.8 + 0.8 * p : 0.3 + 2.2 * day
    rays.intensity = light ? 1.5 - 0.6 * p : 0.12 + 2.3 * day
    shafts.visible = p < 0.34
    ;(shafts.children as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[]).forEach((m) => {
      m.material.uniforms.k.value = (light ? 0.42 : 0.17) * smooth(0.32, 0, p)
    })
    surface.visible = p < 0.3
    cold.intensity = light ? 0 : 900 * smooth(0.42, 0.6, p) * smooth(0.86, 0.72, p)
    const f = smooth(0.78, 0.95, p)
    fire.intensity = fire2.intensity = f * (light ? 500 : 1500) * (0.9 + 0.1 * Math.sin(t * 7) * Math.sin(t * 3.3))
    fires.forEach((e, i) => e.scale.setScalar(8.5 + Math.sin(t * 5 + i * 2) * 0.9))

    const seen = (at: number, margin: number) => Math.abs(at + y) < 110 + margin
    plants.forEach((m) => {
      m.visible = seen(m.userData.y, 80)
    })
    fish.update(t, seen)
    for (const s of swimmers) {
      if (!(s.g.visible = seen(s.y, 90))) continue
      const a = t * s.speed + s.ph,
        e = a + 0.05 * Math.sign(s.speed)
      const at = (k: number, out: THREE.Vector3) =>
        out.set(Math.cos(k) * s.r[0], s.y + Math.sin(k * 2.3 + s.ph) * 5, s.z + Math.sin(k) * s.r[1])
      at(a, s.g.position)
      at(e, ahead)
      s.g.lookAt(ahead.applyMatrix4(sea.matrixWorld))
      s.g.rotateZ(Math.sin(t * 0.4 + s.ph) * 0.12)
      s.g.userData.swim?.(t)
    }
    fish2.visible = seen(-590, 60)
    if (fish2.visible) {
      fish2.position.set(48 + Math.sin(t * 0.13) * 16, -592 + Math.sin(t * 0.3) * 4, -44 + Math.cos(t * 0.13) * 10)
      fish2.rotation.set(Math.sin(t * 0.3) * 0.06, -0.9 + Math.sin(t * 0.13) * 0.5, 0)
      fish2.userData.swim(t)
    }
    for (const j of jellies) {
      if (!(j.g.visible = seen(j.y, 40))) continue
      j.g.position.set(j.x + Math.sin(t * 0.12 + j.ph) * 9, j.y + Math.sin(t * 0.3 + j.ph) * 7, j.z)
      j.g.rotation.set(Math.sin(t * 0.25 + j.ph) * 0.22, 0, Math.cos(t * 0.21 + j.ph) * 0.2)
    }
  })
  d.onDispose(() => {
    if (scene.fog === fog) scene.fog = new THREE.Fog(fog.color.clone(), 100, 300)
  })
  return d.api
}
