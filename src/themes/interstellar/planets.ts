// Planets and the Sun for the Interstellar theme. Only Earth uses photographs; every other surface is drawn once
// by the graphics card from noise (a 1024x512 map per planet), so the theme downloads nothing for them.
import * as THREE from 'three'

export const NOISE = /* glsl */ `
  float hash(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * vnoise(p); p = p * 2.03 + 11.7; a *= .5; } return s; }
`

// rgb: colour (sRGB), a: height for the relief
const SURFACES: Record<string, string> = {
  moon: `
    float maria = smoothstep(.47, .62, fbm(p * 1.5 + 3.));
    float h = .5 + .3 * (fbm(p * 5.) - .5); float ray = 0.;
    for (int k = 0; k < 5; k++) { float s = 2.5 * pow(1.9, float(k)); vec2 c = crater(p * s + float(k) * 7.); h += c.x * .32 / (1. + float(k) * .35); ray += c.y * .22; }
    col = mix(vec3(.66, .65, .63), vec3(.33, .33, .35), maria * .85) * (.72 + .5 * h) + ray * .12;`,
  mercury: `
    float h = .5 + .35 * (fbm(p * 4.) - .5); float ray = 0.;
    for (int k = 0; k < 6; k++) { float s = 2.2 * pow(1.85, float(k)); vec2 c = crater(p * s + float(k) * 5.3); h += c.x * .34 / (1. + float(k) * .3); ray += c.y * .25; }
    col = mix(vec3(.50, .44, .38), vec3(.70, .62, .54), fbm(p * 2.2)) * (.66 + .6 * h) + ray * .14;`,
  venus: `
    vec3 q = p; q.y *= 2.6; float w = fbm(q * 1.6 + fbm(q * 2.4) * 1.8);
    col = mix(vec3(.78, .55, .28), vec3(.98, .90, .70), smoothstep(.25, .75, w)); float h = w * .25;`,
  mars: `
    float n = fbm(p * 2.1 + fbm(p * 3.) * .7), dark = smoothstep(.48, .64, n);
    float h = fbm(p * 5.); for (int k = 0; k < 4; k++) h += crater(p * (3. * pow(1.9, float(k))) + float(k) * 3.1).x * .16;
    col = mix(vec3(.80, .42, .22), vec3(.40, .20, .13), dark * .8); col = mix(col, vec3(.93, .66, .43), smoothstep(.55, .8, fbm(p * 3.3 + 9.)) * .5);
    col *= .74 + .5 * h; float cap = smoothstep(.86, .91, abs(p.y) + (fbm(p * 8.) - .5) * .09); col = mix(col, vec3(.95, .95, .97), cap);`,
  jupiter: `
    float lat = p.y; float turb = fbm(vec3(p.x * 3.5, lat * 16., p.z * 3.5) + fbm(p * 6.) * 1.2) - .5;
    float y = lat + turb * .055; float b = .5 + .5 * sin(y * 27. + sin(y * 9.) * 1.6);
    col = mix(vec3(.90, .82, .70), vec3(.70, .49, .34), smoothstep(.25, .95, b) * .85);
    col = mix(col, vec3(.97, .94, .88), smoothstep(.1, .0, abs(y - .02)) * .75);
    col = mix(col, vec3(.55, .33, .22), smoothstep(.055, .02, abs(y - .14)) * .7 + smoothstep(.05, .02, abs(y + .15)) * .65);
    col = mix(col, vec3(.56, .55, .60), smoothstep(.6, .95, abs(lat)) * .75); col *= .86 + .4 * (fbm(vec3(p.x * 9., y * 46., p.z * 9.)) - .15);
    vec2 g = vec2(atan(p.z, p.x) - 1.0, lat + .37); g.x *= .52; float s = length(g * vec2(1., 1.75)) / .155;
    float sw = fbm(vec3(g * 24., s * 2.)); col = mix(col, mix(vec3(.74, .30, .17), vec3(.90, .55, .38), sw), smoothstep(1.05, .75, s));
    col = mix(col, vec3(.96, .91, .83), smoothstep(.25, .0, abs(s - 1.14)) * .6); float h = .5;`,
  saturn: `
    float y = p.y + (fbm(vec3(p.x * 2.5, p.y * 12., p.z * 2.5)) - .5) * .022; float b = .5 + .5 * sin(y * 24. + sin(y * 7.));
    col = mix(vec3(.94, .85, .64), vec3(.80, .66, .44), b * .65); col = mix(col, vec3(.66, .62, .52), smoothstep(.75, 1., abs(p.y))); float h = .5;`,
  uranus: `float b = fbm(vec3(p.x, p.y * 5., p.z)); col = mix(vec3(.60, .86, .89), vec3(.74, .93, .94), b) * (.95 + .08 * p.y); float h = .5;`,
  neptune: `
    vec3 q = vec3(p.x * 2., p.y * 8., p.z * 2.); float w = fbm(q + fbm(q * 1.3) * 1.4);
    col = mix(vec3(.12, .25, .72), vec3(.30, .52, .95), w); col = mix(col, vec3(.93, .96, 1.), smoothstep(.64, .80, fbm(vec3(p.x * 3., p.y * 22., p.z * 3.) + 4.)) * .65);
    vec2 g = vec2(atan(p.z, p.x) - 1.2, p.y + .30); col *= 1. - .55 * smoothstep(1.1, .5, length(g * vec2(.6, 1.6)) / .15); float h = .5;`,
  pluto: `
    float n = fbm(p * 2.4); col = mix(vec3(.62, .48, .36), vec3(.86, .78, .68), n); col = mix(col, vec3(.26, .15, .11), smoothstep(.52, .62, fbm(p * 1.8 + 6.)) * smoothstep(.35, -.1, p.y));
    vec2 g = vec2(atan(p.z, p.x) - 1.1, p.y - .02) / .36 + (vec2(fbm(p * 5.), fbm(p * 5. + 4.)) - .5) * .5; float q = dot(g, g) - 1.; // Tombaugh Regio, the heart
    float heart = smoothstep(.10, -.14, q * q * q - g.x * g.x * g.y * g.y * g.y);
    col = mix(col, vec3(.95, .89, .80) * (.9 + .16 * fbm(p * 14.)), heart * .92); float h = fbm(p * 9.) * (1. - heart * .8);`,
  rock: `
    float h = fbm(p * 4.); for (int k = 0; k < 4; k++) h += crater(p * (2.4 * pow(1.8, float(k))) + float(k) * 4.).x * .3;
    col = mix(vec3(.42, .40, .39), vec3(.66, .58, .50), fbm(p * 3.)) * (.62 + .6 * h);`,
}

/** Draw a planet's map once. Returns a texture. */
export function bakeSurface(renderer: THREE.WebGLRenderer, kind: string, width = 1024) {
  const target = new THREE.WebGLRenderTarget(width, width / 2, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  })
  target.texture.wrapS = THREE.RepeatWrapping
  target.texture.anisotropy = 8
  const mat = new THREE.ShaderMaterial({
    depthTest: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; ${NOISE}
      vec2 crater(vec3 p){ vec3 i = floor(p); float h = 0., ray = 0.;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
          vec3 c = i + vec3(x, y, z); float r = .16 + .3 * hash(c + 5.); if (hash(c + 17.) < .45) continue;
          vec3 o = c + .5 + .6 * (vec3(hash(c), hash(c + 1.7), hash(c + 3.1)) - .5); float d = length(p - o) / r;
          h += d < 1. ? -.55 * (1. - d * d) : .45 * exp(-(d - 1.) * 5.); ray += hash(c + 9.) > .86 ? exp(-d * 1.6) : 0.; }
        return vec2(h, ray); }
      void main(){
        float lon = (vUv.x - .5) * 6.2831853, la = (vUv.y - .5) * 3.14159265;
        vec3 p = vec3(cos(la) * cos(lon), sin(la), -cos(la) * sin(lon)), col;
        ${SURFACES[kind]}
        gl_FragColor = vec4(clamp(col, 0., 1.), clamp(h, 0., 1.));
      }`,
  })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
  quad.frustumCulled = false
  const cam = new THREE.Camera()
  const before = renderer.getRenderTarget()
  renderer.setRenderTarget(target)
  renderer.render(quad, cam)
  renderer.setRenderTarget(before)
  quad.geometry.dispose()
  mat.dispose()
  return { texture: target.texture, dispose: () => target.dispose() }
}

const VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w; }`

/** A lit planet. `air`: colour of the atmosphere's rim (null = none). `ring`: { inner, outer } darkens the ring's shadow. */
export function planetMaterial({
  map,
  sun,
  air = null,
  airPower = 3,
  bump = 0,
  ambient = 0.03,
  ring = null,
}: {
  map: THREE.Texture
  sun: THREE.Vector3
  air?: number | null
  airPower?: number
  bump?: number
  ambient?: number
  ring?: { inner: number; outer: number } | null
}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: map },
      sun: { value: sun },
      air: { value: new THREE.Color(air ?? 0x000000) },
      airPower: { value: airPower },
      bump: { value: bump },
      ambient: { value: ambient },
      centre: { value: new THREE.Vector3() },
      ringN: { value: new THREE.Vector3(0, 1, 0) },
      ringR: { value: new THREE.Vector2(ring?.inner ?? 0, ring?.outer ?? 0) },
    },
    vertexShader: VERT,
    fragmentShader: `uniform sampler2D map; uniform vec3 sun, air, centre, ringN; uniform vec2 ringR; uniform float airPower, bump, ambient;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){
        vec4 m = texture2D(map, vUv); vec3 c = pow(m.rgb, vec3(2.2)); vec3 n = normalize(vN), l = normalize(sun - vW), v = normalize(cameraPosition - vW);
        if (bump > 0.) { vec2 e = vec2(1. / 1024., 1. / 512.); float dx = texture2D(map, vUv + vec2(e.x, 0.)).a - m.a, dy = texture2D(map, vUv + vec2(0., e.y)).a - m.a;
          vec3 t = normalize(cross(vec3(0., 1., 0.), n)), b = cross(n, t); n = normalize(n - bump * (t * dx + b * dy)); }
        float d = dot(n, l), day = max(d, 0.);
        if (ringR.y > 0.) { float k = dot(centre - vW, ringN) / dot(l, ringN); float r = length(vW + l * k - centre);
          if (k > 0. && r > ringR.x && r < ringR.y) day *= .38; }
        vec3 col = c * (ambient + 1.25 * day);
        float rim = pow(1. - max(dot(normalize(vN), v), 0.), airPower); col += air * rim * (.06 + 1.1 * smoothstep(-.25, .6, dot(normalize(vN), l)));
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }`,
  })
}

/** Soft halo of air around a planet (a slightly bigger shell seen from inside). */
export function airShell(radius: number, color: number, sun: THREE.Vector3, scale = 1.06, strength = 1) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius * scale, 96, 48),
    new THREE.ShaderMaterial({
      uniforms: {
        sun: { value: sun },
        color: { value: new THREE.Color(color) },
        k: { value: strength },
        edge: { value: Math.sqrt(1 - 1 / (scale * scale)) },
      },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: VERT,
      fragmentShader: `uniform vec3 sun, color; uniform float k, edge; varying vec3 vN; varying vec3 vW;
      void main(){ vec3 v = normalize(cameraPosition - vW); float f = clamp(dot(-vN, v) / edge, 0., 1.); f = pow(f, 3.2);
        float lit = smoothstep(-.35, .45, dot(vN, normalize(sun - vW)));
        gl_FragColor = vec4(color * f * lit * k, f * lit); #include <colorspace_fragment>
      }`.replace('; #include', ';\n        #include'),
    }),
  )
}

/** Earth: day / night photographs, sun glint on water, drifting clouds and an atmosphere. */
export function makeEarth({
  day,
  night,
  water,
  clouds,
  sun,
  light,
}: {
  day: THREE.Texture
  night: THREE.Texture
  water: THREE.Texture
  clouds: THREE.Texture
  sun: THREE.Vector3
  light: boolean
}) {
  const g = new THREE.Group()
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      day: { value: day },
      night: { value: night },
      water: { value: water },
      clouds: { value: clouds },
      sun: { value: sun },
      drift: { value: 0 },
      light: { value: light ? 1 : 0 },
    },
    vertexShader: VERT,
    fragmentShader: `uniform sampler2D day, night, water, clouds; uniform vec3 sun; uniform float drift, light; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 n = normalize(vN), l = normalize(sun - vW), v = normalize(cameraPosition - vW), h = normalize(l + v);
        float d = mix(dot(n, l), max(dot(n, l), .30), light), k = smoothstep(-.12, .22, d);
        vec3 c = pow(texture2D(day, vUv).rgb, vec3(2.2)), lights = pow(texture2D(night, vUv).rgb, vec3(1.9));
        float cl = texture2D(clouds, vUv + vec2(drift, 0.)).r, shade = texture2D(clouds, vUv + vec2(drift + .002, .001)).r;
        float w = texture2D(water, vUv).r;
        vec3 col = c * (1. - .45 * shade) * 1.5 * max(d, 0.) + vec3(1., .86, .66) * pow(max(dot(n, h), 0.), 90.) * w * .9 * k;
        col = mix(lights * vec3(1., .72, .40) * 2.6 * (1. - cl * .7) + c * .006, col, k);
        vec3 dusk = mix(vec3(1., .46, .20), vec3(1.), smoothstep(.0, .35, d)); col = mix(col, dusk * (.02 + 1.25 * max(d + .04, 0.)), cl * .88 * smoothstep(-.1, .1, d));
        float rim = pow(1. - max(dot(n, v), 0.), 3.4); col += mix(vec3(.9, .35, .12), vec3(.22, .52, 1.), smoothstep(-.1, .3, d)) * rim * smoothstep(-.25, .35, d) * .9;
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }`,
  })
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 192, 96), mat), airShell(1, 0x4d9bff, sun, 1.045, 1.5))
  g.userData.tick = (t: number) => {
    mat.uniforms.drift.value = t * 0.00012
  }
  return g
}

export function makeRings({ inner, outer, sun, planetRadius }: { sun: THREE.Vector3; planetRadius: number; inner: number; outer: number }) {
  const geo = new THREE.RingGeometry(inner, outer, 256, 1)
  const mesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        sun: { value: sun },
        centre: { value: new THREE.Vector3() },
        R: { value: new THREE.Vector3(inner, outer, planetRadius) },
      },
      vertexShader:
        'varying vec3 vP; varying vec3 vW; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 sun, centre, R; varying vec3 vP; varying vec3 vW; ${NOISE}
      void main(){ float r = length(vP.xy), x = (r - R.x) / (R.y - R.x);
        float a = .55 + .45 * vnoise(vec3(x * 46., 1., 1.)); a *= .7 + .3 * vnoise(vec3(x * 190., 5., 2.));
        a *= mix(.25, 1., smoothstep(.08, .26, x)) * smoothstep(0., .03, x) * smoothstep(1., .985, x);
        a *= 1. - .93 * smoothstep(.016, .008, abs(x - .64)); a *= 1. - .8 * smoothstep(.006, .003, abs(x - .9)); a *= x > .68 ? .72 : 1.;
        vec3 l = normalize(sun - vW), o = vW - centre; float b = dot(o, l), sh = dot(o, o) - b * b;
        float lit = b < 0. ? smoothstep(R.z * R.z * .94, R.z * R.z * 1.04, sh) : 1.;
        vec3 c = mix(vec3(.72, .60, .44), vec3(.98, .91, .78), vnoise(vec3(x * 30., 9., 4.)));
        gl_FragColor = vec4(pow(c, vec3(2.2)) * (.05 + 1.15 * lit), a * .94);
        #include <colorspace_fragment>
      }`,
    }),
  )
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

/** The Sun: boiling surface, corona and a wide glow. */
export function makeSun(radius: number) {
  const g = new THREE.Group()
  const time = { value: 0 }
  g.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(radius, 96, 64),
      new THREE.ShaderMaterial({
        uniforms: { time },
        vertexShader:
          'varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform float time; varying vec3 vP; varying vec3 vN; varying vec3 vW; ${NOISE}
      void main(){ float a = fbm(vP * 5. + time * .04), b = fbm(vP * 16. + a * 2.2 - time * .07), c = fbm(vP * 44. + time * .1);
        float h = a * .5 + b * .38 + c * .2; float mu = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.);
        vec3 col = mix(vec3(.93, .24, .04), vec3(1., .60, .18), smoothstep(.36, .60, h)); col = mix(col, vec3(1., .92, .72), smoothstep(.56, .74, h));
        col *= mix(.70, 1.25, pow(mu, .45)); col = mix(col, vec3(.45, .10, .02), smoothstep(.67, .75, fbm(vP * 4.2 + 2.)) * .7);
        // from far away the eye only sees blinding white
        col = mix(col, vec3(1., .97, .90), smoothstep(110., 260., distance(cameraPosition, vW)));
        gl_FragColor = vec4(col, 1.); }`,
      }),
    ),
  )
  const flat = (size: number, frag: string, order: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.ShaderMaterial({
        uniforms: { time },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `varying vec2 vP; void main(){ vP = uv * 2. - 1.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }`,
        fragmentShader: `uniform float time; varying vec2 vP; ${NOISE} void main(){ float r = length(vP); ${frag} }`,
      }),
    )
    m.frustumCulled = false
    m.renderOrder = order
    g.add(m)
  }
  flat(
    radius * 7,
    `float k = r * 3.5; float a = atan(vP.y, vP.x); vec3 q = vec3(cos(a) * 2.4, sin(a) * 2.4, r * 2.6 - time * .05);
    float ray = fbm(q * 1.7) * .9 + fbm(q * 4.6) * .5; float f = exp(-(k - 1.) * 2.1) * smoothstep(.96, 1.04, k) * (.35 + ray) * smoothstep(1., .55, r);
    gl_FragColor = vec4(mix(vec3(1., .42, .10), vec3(1., .86, .6), f) * f * 1.3, f);`,
    1,
  )
  flat(
    radius * 20,
    'float f = pow(max(0., 1. - r), 3.2) * .6 + exp(-r * 14.) * .5; gl_FragColor = vec4(mix(vec3(1., .55, .24), vec3(1., .9, .74), exp(-r * 5.)) * f, f);',
    2,
  )
  g.userData.tick = (t: number) => {
    time.value = t
  }
  return g
}

/** A lumpy asteroid. */
export function rockGeometry(radius: number, seed = 0, detail = 24, stretch = [1, 0.8, 0.7]) {
  const geo = new THREE.SphereGeometry(radius, detail, Math.round(detail * 0.7))
  const p = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    const k =
      1 +
      0.09 * Math.sin(v.x * 4.1 + seed) * Math.cos(v.y * 3.7 + seed * 2) +
      0.05 * Math.sin(v.z * 8.3 + seed * 3) * Math.cos(v.x * 7.1) +
      0.02 * Math.sin(v.y * 15 + seed)
    p.setXYZ(i, v.x * radius * k * stretch[0], v.y * radius * k * stretch[1], v.z * radius * k * stretch[2])
  }
  geo.computeVertexNormals()
  return geo
}
