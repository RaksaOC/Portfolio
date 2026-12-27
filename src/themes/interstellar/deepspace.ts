// What lies beyond the planets: the star field, the Milky Way seen from outside, and the black hole.
import * as THREE from 'three'
import { NOISE } from './planets'

import type { SceneNode } from '../../models'
/** Sky: ~7,000 stars in real star colours + the band of the Milky Way. Stays centred on the camera. */
export function makeSky({ mobile, light, px }: { mobile: boolean; light: boolean; px: { value: number } }) {
  const g = new THREE.Group()
  const n = mobile ? 2600 : 7000
  const pos = new Float32Array(n * 3),
    col = new Float32Array(n * 3),
    size = new Float32Array(n)
  const band = new THREE.Vector3(0.42, 0.82, 0.38).normalize()
  const v = new THREE.Vector3()
  const tints = [
    [0.62, 0.74, 1],
    [0.8, 0.88, 1],
    [1, 1, 1],
    [1, 0.95, 0.84],
    [1, 0.82, 0.6],
    [1, 0.66, 0.46],
  ]
  for (let i = 0; i < n; i++) {
    do v.randomDirection()
    while (i % 3 && Math.abs(v.dot(band)) > 0.12 + Math.random() * 0.5) // denser along the band
    pos.set([v.x * 3000, v.y * 3000, v.z * 3000], i * 3)
    const t = tints[Math.floor(Math.random() ** 1.3 * tints.length)]
    const b = 0.5 + Math.random() ** 2 * 0.5
    col.set(
      t.map((c) => c * b),
      i * 3,
    )
    size[i] = Math.random() < 0.035 ? 3.2 + Math.random() * 2.4 : 1.3 + Math.random() * 1.3
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1))
  const u = { fade: { value: 1 }, light: { value: light ? 1 : 0 }, px }
  const blending = light ? THREE.NormalBlending : THREE.AdditiveBlending
  const stars = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending,
      vertexShader:
        'attribute float size; attribute vec3 color; uniform float px; varying vec3 vC; void main(){ vC = color; gl_PointSize = size * px; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader:
        'uniform float fade, light; varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .05, d); gl_FragColor = mix(vec4(vC * a * fade, a * fade), vec4(.13, .19, .36, a * fade * .8 * vC.g), light); }',
    }),
  )
  const milky = new THREE.Mesh(
    new THREE.SphereGeometry(3200, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: { ...u, band: { value: band } },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending,
      vertexShader:
        'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float fade, light; uniform vec3 band; varying vec3 vP; ${NOISE}
      void main(){ vec3 p = normalize(vP); float d = dot(p, band); float w = fbm(p * 3.2); float core = exp(-pow((d + (w - .5) * .16) * 5.2, 2.));
        float dust = smoothstep(.42, .66, fbm(p * 7. + w * 2.)) * exp(-pow(d * 11., 2.)); float g = core * (.35 + .9 * fbm(p * 11.)) * (1. - dust * .85);
        float warm = smoothstep(-.2, 1., dot(p, normalize(vec3(.6, -.5, .6)))); vec3 c = mix(vec3(.30, .42, .80), vec3(1., .74, .52), warm * .8) * g * (.16 + .22 * warm);
        c += vec3(.32, .10, .34) * smoothstep(.55, .85, fbm(p * 2.1 + 5.)) * .08;
        if (light > .5) { // by day: washes of violet, rose and gold, like a tinted photographic plate
          float n1 = fbm(p * 1.7 + 3.), n2 = fbm(p * 2.6 + w * 1.4 + 11.), veil = smoothstep(.46, .78, n1), rose = smoothstep(.50, .80, n2); float fil = smoothstep(.42, .62, fbm(p * 6. + n1 * 2.)) * veil;
          vec3 k = mix(vec3(.40, .48, .84), vec3(.84, .46, .62), rose); k = mix(k, vec3(.92, .66, .36), warm * core * .8); gl_FragColor = vec4(k, clamp(g * .42 + veil * .17 + rose * .13 + fil * .16, 0., .62) * fade);
        } else gl_FragColor = vec4(c * fade, 1.); }`,
    }),
  )
  stars.frustumCulled = milky.frustumCulled = false
  milky.renderOrder = -20
  stars.renderOrder = -19
  g.add(milky, stars)
  g.userData.fade = (k: number) => {
    u.fade.value = k
    g.visible = k > 0.01
  }
  return g
}

/** Dust that streaks past when the camera travels fast. */
export function makeStreaks(count: number, light: boolean) {
  const L = 60
  const seed = new Float32Array(count * 6),
    end = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const p = [Math.random() * L, Math.random() * L, Math.random() * L]
    seed.set([...p, ...p], i * 6)
    end[i * 2 + 1] = 1
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(seed, 3))
  geo.setAttribute('end', new THREE.BufferAttribute(end, 1))
  const u = {
    cam: { value: new THREE.Vector3() },
    vel: { value: new THREE.Vector3() },
    k: { value: 0 },
    color: { value: new THREE.Color(light ? 0x35507c : 0xbfd4ff) },
  }
  const m = new THREE.LineSegments(
    geo,
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
      vertexShader: `attribute float end; uniform vec3 cam, vel; varying float vA; void main(){ vec3 p = mod(position - cam, ${L}.) - ${L / 2}.; vA = (1. - end) * smoothstep(${L / 2}., 8., length(p)) * smoothstep(1., 5., length(p));
      gl_Position = projectionMatrix * viewMatrix * vec4(p + cameraPosition - vel * end, 1.); }`,
      fragmentShader: 'uniform float k; uniform vec3 color; varying float vA; void main(){ gl_FragColor = vec4(color, vA * k); }',
    }),
  )
  m.frustumCulled = false
  m.userData.tick = (camera: THREE.Camera, vel: THREE.Vector3) => {
    const s = vel.length()
    u.cam.value.set(((camera.position.x % L) + L) % L, ((camera.position.y % L) + L) % L, ((camera.position.z % L) + L) % L)
    u.vel.value.copy(vel).multiplyScalar(Math.min(1, 7 / Math.max(s * 0.05, 0.001)) * 0.05)
    u.k.value = Math.min(0.75, Math.max(0, (s - 12) / 160))
    m.visible = u.k.value > 0.01
  }
  return m
}

/** A spiral galaxy, 1 unit in radius, lying in its XZ plane. */
export function makeGalaxy({ mobile, light, px }: { mobile: boolean; light: boolean; px: { value: number } }) {
  const n = mobile ? 16000 : 52000
  const pos = new Float32Array(n * 3),
    col = new Float32Array(n * 3),
    size = new Float32Array(n)
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5
  const c = new THREE.Color()
  for (let i = 0; i < n; i++) {
    const bulge = Math.random() < 0.2
    const r = bulge ? Math.abs(gauss()) * 0.17 : 0.07 + Math.random() ** 0.72 * 0.93
    const arm = Math.floor(Math.random() * 4)
    const spread = (Math.random() < 0.35 ? 0.95 : 0.42) * (0.25 + r * 0.6)
    const a = bulge
      ? Math.random() * 6.283
      : (arm * Math.PI) / 2 + Math.log(r + 0.04) * 3.5 + (gauss() * spread * (arm % 2 ? 1.5 : 1)) / (r + 0.25)
    pos.set([Math.cos(a) * r, gauss() * (bulge ? 0.07 * (1 - r * 3) : 0.012 + 0.012 * (1 - r)), Math.sin(a) * r], i * 3)
    const pink = !bulge && Math.random() < 0.05
    if (pink) c.setRGB(1, 0.32, 0.5)
    else c.setRGB(1, 0.8, 0.55).lerp(new THREE.Color(0.5, 0.68, 1), Math.min(1, r * 1.7 + Math.random() * 0.25))
    const b = 0.25 + Math.random() ** 2 * 0.75
    col.set([c.r * b, c.g * b, c.b * b], i * 3)
    size[i] = pink ? 2.4 : 0.7 + Math.random() ** 4 * 2.6
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1))
  const u = { fade: { value: 0 }, px, light: { value: light ? 1 : 0 } }
  const blending = light ? THREE.NormalBlending : THREE.AdditiveBlending
  const g = new THREE.Group()
  g.add(
    new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        blending,
        vertexShader:
          'attribute float size; attribute vec3 color; uniform float px; varying vec3 vC; void main(){ vC = color; gl_PointSize = size * px; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader:
          'uniform float fade, light; varying vec3 vC; void main(){ float a = smoothstep(.5, 0., length(gl_PointCoord - .5)) * fade; gl_FragColor = mix(vec4(vC * a, a), vec4(vC * .55, a * .8), light); }',
      }),
    ),
  )
  // the glow and dust lanes between the stars
  const disc = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 2.3),
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending,
      vertexShader:
        'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float fade, light; varying vec2 vP; ${NOISE}
      void main(){ float r = length(vP), a = atan(-vP.y, vP.x); float s = .5 + .5 * cos(4. * (a - log(r + .04) * 3.5)); float n = fbm(vec3(vP * 5., 2.)) ;
        float arm = pow(s, 1.6) * (.4 + n) * smoothstep(1.08, .25, r) * smoothstep(.02, .2, r); float core = exp(-r * 7.5) * 1.5 + exp(-r * 22.) * 1.6;
        vec3 c = mix(vec3(1., .72, .45), vec3(.28, .42, .95), smoothstep(.05, .5, r)) * arm * .5 + vec3(1., .80, .56) * core; c *= 1. - .6 * smoothstep(.5, .75, fbm(vec3(vP * 9. + 3., 1.))) * smoothstep(.05, .2, r);
        gl_FragColor = light > .5 ? vec4(c * .7, (arm * .5 + core) * fade * .7) : vec4(c * fade, 1.); }`,
    }),
  )
  disc.rotation.x = -Math.PI / 2
  g.add(disc)
  g.userData.fade = (k: number) => {
    u.fade.value = k
    g.visible = k > 0.01
  }
  g.userData.fade(0)
  // neighbours: the same stars seen small, from other angles
  g.userData.far = (count: number) => {
    const all = new THREE.Group()
    for (let i = 0; i < count; i++) {
      const s = new THREE.Group()
      for (const o of g.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) {
        const m = o.clone()
        m.material = o.material.clone()
        if ((m as THREE.Object3D & { isPoints?: boolean }).isPoints) {
          m.geometry = o.geometry.clone()
          m.geometry.setDrawRange(0, Math.round(n / 14))
        }
        s.add(m)
      }
      s.position.randomDirection().multiplyScalar(2600)
      s.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
      s.scale.setScalar(50 + Math.random() ** 2 * 190)
      all.add(s)
    }
    all.userData.fade = (k: number) => {
      all.visible = k > 0.01
      all.traverse((o: SceneNode) => {
        if (o.material) (o.material as unknown as THREE.ShaderMaterial).uniforms.fade.value = k * 0.75
      })
    }
    all.userData.fade(0)
    return all
  }
  return g
}

/**
 * The black hole: light rays are bent step by step around the mass, so the disc behind it shows over and under the
 * shadow, as in the film. Drawn only inside a sphere of `B` shadow-radii around it.
 */
export function makeBlackHole({ steps, light }: { steps: number; light: boolean }) {
  const B = 15
  const u = { eye: { value: new THREE.Vector3() }, time: { value: 0 }, fade: { value: 0 }, light: { value: light ? 1 : 0 } }
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(B, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 eye; uniform float time, fade, light; varying vec3 vP; ${NOISE}
      float star(vec3 d){ vec3 p = d * 90., i = floor(p); float h = hash(i); vec3 o = i + .5 + .5 * (vec3(hash(i + 3.), hash(i + 7.), hash(i + 13.)) - .5); return h > .93 ? smoothstep(.22, .0, length(p - o)) * (h - .93) * 13. : 0.; }
      void main(){
        vec3 v = normalize(vP - eye), p = eye; float b0 = dot(p, v), q = b0 * b0 - dot(p, p) + ${B * B}.; if (q < 0.) discard;
        p += v * max(0., -b0 - sqrt(q)); float impact = length(cross(p, v)); vec3 hv = cross(p, v); float h2 = dot(hv, hv);
        vec3 col = vec3(0.); float T = 1.; bool hole = false; p += v * .12 * hash(vP * 31.);
        for (int i = 0; i < ${steps}; i++) {
          float r = length(p); if (r < 1.02) { hole = true; break; } if (r > ${B}.05 && dot(p, v) > 0.) break;
          float dt = clamp(.13 * (r - .75), .05, 1.15); vec3 pn = p + v * dt; v += -1.5 * h2 * p / (r * r * r * r * r) * dt;
          if (p.y * pn.y < 0.) {
            vec3 c = mix(p, pn, p.y / (p.y - pn.y)); float rc = length(c.xz);
            if (rc > 2.55 && rc < 9.6) {
              float x = (rc - 2.55) / 7.05, a = atan(c.z, c.x) + time * 1.5 / pow(rc, 1.5) * 2.2;
              float s = fbm(vec3(cos(a) * rc * .55, sin(a) * rc * .55, rc * 2.1)), fine = vnoise(vec3(rc * 13., a * 1.2, 3.));
              float den = smoothstep(0., .05, x) * pow(1. - x, 1.35) * (.35 + 1.25 * s) * (.72 + .5 * fine);
              vec3 hot = mix(vec3(1., .93, .80), vec3(1., .56, .20), smoothstep(0., .34, x)); hot = mix(hot, vec3(.62, .16, .04), smoothstep(.3, 1., x));
              vec3 dir = normalize(cross(vec3(0., 1., 0.), c)); float beam = 1. + .62 * dot(dir, -normalize(v)) / sqrt(max(rc * .42, 1.)) * 1.5; beam = pow(max(beam, .15), 2.6);
              float al = clamp(den * 1.35, 0., .96); col += T * hot * den * beam * 2.1; T *= 1. - al;
            }
          }
          p = pn;
        }
        float edge = smoothstep(${B}., ${B * 0.45}, impact), bg = light > .5 ? 0. : edge; float glow = exp(-abs(impact - 2.62) * 5.) * .22 * (hole ? 0. : 1.);
        if (!hole && light < .5) col += T * star(normalize(v)) * edge * vec3(.85, .92, 1.) * 1.2;
        col += vec3(1., .72, .42) * glow * T; float A = 1. - T * (hole ? 0. : 1. - bg);
        col = 1. - exp(-col * 1.15); gl_FragColor = vec4(col * fade, A * fade);
        #include <colorspace_fragment>
      }`,
    }),
  )
  m.userData.tick = (t: number, camera: { position: THREE.Vector3Like }) => {
    u.time.value = t
    m.updateWorldMatrix(true, false)
    u.eye.value.copy(camera.position)
    m.worldToLocal(u.eye.value)
  }
  m.userData.fade = (k: number) => {
    u.fade.value = k
    m.visible = k > 0.01
  }
  m.userData.fade(0)
  return m
}
