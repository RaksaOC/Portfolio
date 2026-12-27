// 3D background for Terminal, layered over the base wireframe grid (components/background/Background.vue).
// Loaded lazily from the theme's index.ts (loadScene), so only the active theme's scene is downloaded.
//
// A hacker's den in green phosphor: walls of falling code either side, terminal windows floating in the dark and
// typing out their sessions, a network sphere with packets racing between its nodes (it beats with the music),
// server racks with blinking lights along the road, circuit traces on the ground with pulses running down them,
// and loose bits drifting up.

import * as THREE from 'three'
import { audio, sampleAudio } from '../../services/music'
import { GROUND, rand, dotTexture, makeDecor } from '../shared/scene/kit'

import type { SceneContext } from '../../models'
const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ABCDEF<>/{}$#=+*'

// one picture of 8 x 8 glyphs, white on transparent
function glyphAtlas() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.font = '700 46px "JetBrains Mono", "Hiragino Sans", "Noto Sans JP", monospace'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (let i = 0; i < 64; i++) g.fillText(GLYPHS[i % GLYPHS.length], (i % 8) * 64 + 32, Math.floor(i / 8) * 64 + 34)
  const t = new THREE.CanvasTexture(c)
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.anisotropy = 4
  return t
}

// what the terminals type: sessions that look busy (nothing here is real)
const hex = () =>
  Math.floor(Math.random() * 256)
    .toString(16)
    .padStart(2, '0')
const ip = () => `10.0.${Math.floor(rand(0, 9))}.${Math.floor(rand(2, 254))}`
const SESSIONS = [
  () => [
    '$ ssh raksa@portfolio',
    'Welcome to RaksaOS 4.2 LTS',
    'Last login: from ' + ip(),
    '$ whoami',
    'raksa',
    '$ uptime',
    ' up 412 days, load avg: 0.42 0.38 0.31',
  ],
  () => [
    '$ nmap -sV ' + ip() + '/24',
    'Starting scan ...',
    '22/tcp   open  ssh      OpenSSH 9.6',
    '80/tcp   open  http     nginx 1.25',
    '443/tcp  open  https    nginx 1.25',
    '5432/tcp open  postgres 16.2',
    'Nmap done: 256 IPs, 4 hosts up',
  ],
  () => [
    '$ git push origin main',
    'Enumerating objects: 42, done.',
    'Compressing objects: 100% (31/31)',
    'Writing objects: 100% (42/42), 9.7 KiB',
    'To github.com:raksa/portfolio.git',
    '   0c2bf6b..ff85adf  main -> main',
    '$ _',
  ],
  () => [
    '$ python3 train.py --epochs 50',
    ...Array.from(
      { length: 6 },
      (_, i) => `epoch ${String(i * 8 + 2).padStart(2)}/50  loss ${(0.9 / (i + 1.4)).toFixed(3)}  acc ${(0.6 + i * 0.065).toFixed(3)}`,
    ),
  ],
  () => [
    '$ xxd firmware.bin | head',
    ...Array.from(
      { length: 7 },
      (_, i) => `${(0x7ffe3a10 + i * 16).toString(16)}: ${Array.from({ length: 8 }, () => hex() + hex()).join(' ')}`,
    ),
  ],
  () => [
    '$ ./decrypt --key ~/.ssh/id_ed25519',
    'handshake ............ ok',
    'cipher: chacha20-poly1305',
    '[##########----------] 50%',
    '[################----] 80%',
    '[####################] 100%',
    '>> ACCESS GRANTED',
  ],
  () => [
    '$ docker ps',
    'CONTAINER  IMAGE          STATUS',
    'a91f3c2e   api:latest     Up 3 days',
    '4b77d01a   postgres:16    Up 3 days',
    'c2e8aa90   redis:7        Up 3 days',
    'f01b55d3   nginx:1.25     Up 3 days',
    '$ _',
  ],
  () => [
    '$ tail -f /var/log/auth.log',
    ...Array.from(
      { length: 6 },
      () =>
        `${['sshd', 'sudo', 'cron'][Math.floor(rand(0, 3))]}[${Math.floor(rand(900, 9999))}]: ${['accepted key', 'session opened', 'blocked ' + ip(), 'tick'][Math.floor(rand(0, 4))]}`,
    ),
  ],
]

export default async function terminal(ctx: SceneContext) {
  const d = makeDecor(ctx)
  const dark = ctx.isDark
  const accent = new THREE.Color(ctx.look.scene.wire[dark ? 'dark' : 'light'])
  const css = `#${accent.getHexString()}`
  const blend = dark ? THREE.AdditiveBlending : THREE.NormalBlending
  const n = (desk: number, mob: number) => (ctx.mobile ? mob : desk)
  const time = { value: 0 }
  const atlas = glyphAtlas()
  d.onDispose(() => atlas.dispose())

  // ---------------------------------------------------------------- walls of falling code
  const rainMat = (cols: number, rows: number, k: number) =>
    new THREE.ShaderMaterial({
      uniforms: {
        time,
        glyphs: { value: atlas },
        color: { value: accent },
        grid: { value: new THREE.Vector2(cols, rows) },
        k: { value: k },
        light: { value: dark ? 0 : 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: blend,
      side: THREE.DoubleSide,
      vertexShader:
        'varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform sampler2D glyphs; uniform float time, k, light; uniform vec3 color; uniform vec2 grid; varying vec2 vUv; varying float vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec2 g = vUv * grid, cell = floor(g), f = fract(g);
        float sp = .05 + h(vec2(cell.x, 1.)) * .12, len = .18 + h(vec2(cell.x, 3.)) * .35;
        float y = 1. - (cell.y + .5) / grid.y, head = fract(time * sp + h(vec2(cell.x, 2.)));
        float dd = head - y; dd += step(dd, 0.);
        float trail = smoothstep(len, 0., dd) * step(.25, h(vec2(cell.x, 4.) + floor(time * sp + h(vec2(cell.x, 2.)))));
        float lead = step(dd, 1.2 / grid.y);
        float gi = floor(h(cell + floor(time * (1. + h(cell) * 5.))) * 64.);
        float a = texture2D(glyphs, (vec2(mod(gi, 8.), 7. - floor(gi / 8.)) + f * .9 + .05) / 8.).r;
        float fade = smoothstep(380., 60., vD);
        vec3 c = mix(color, vec3(1.), lead * (1. - light) * .75);
        gl_FragColor = vec4(c, a * (trail * .8 + lead) * k * fade);
      }`,
    })
  const wall = (w: number, h: number, cols: number, rows: number, k: number) =>
    new THREE.Mesh(new THREE.PlaneGeometry(w, h), rainMat(cols, rows, k))
  for (const s of [-1, 1]) {
    const m = wall(260, 110, 120, 52, dark ? 0.75 : 0.6)
    m.position.set(s * 92, GROUND + 55, -140)
    m.rotation.y = ((-s * Math.PI) / 2) * 0.86
    d.group.add(m)
  }
  const back = wall(380, 130, 180, 60, dark ? 0.8 : 0.6)
  back.position.set(0, GROUND + 65, -250)
  d.group.add(back)

  // ---------------------------------------------------------------- terminal windows typing out their sessions
  const W = 512,
    H = 300,
    LINE = 26
  /** A window: its canvas in the scene, the session it types and how far it is. */
  interface Terminal {
    c: HTMLCanvasElement
    g: CanvasRenderingContext2D
    tex: THREE.CanvasTexture
    mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
    y: number
    ph: number
    title: string
    session: string[]
    next: number
    line: number
    chars: number
    done: string[]
    wait: number
  }
  const terms: Terminal[] = []
  const spots = [
    [-58, 12, -95, 0.45],
    [62, 26, -125, -0.4],
    [-30, 46, -175, 0.2],
    [42, -8, -70, -0.5],
    [-82, -10, -150, 0.6],
    [18, 58, -230, 0],
  ]
  spots.slice(0, n(6, 3)).forEach(([x, y, z, ry], i) => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const tex = new THREE.CanvasTexture(c)
    tex.anisotropy = 4
    d.onDispose(() => tex.dispose())
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(40, (40 * H) / W),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        blending: dark ? THREE.AdditiveBlending : THREE.NormalBlending,
        side: THREE.DoubleSide,
        fog: true,
      }),
    )
    mesh.position.set(x, GROUND + 40 + y, z)
    mesh.rotation.y = ry
    d.group.add(mesh)
    terms.push({
      c,
      g: c.getContext('2d')!,
      tex,
      mesh,
      y: mesh.position.y,
      ph: rand(0, 6),
      session: SESSIONS[(i * 3) % SESSIONS.length](),
      next: i * 3,
      line: 0,
      chars: 0,
      done: [],
      wait: rand(0, 1.5),
      title: `root@node-${String(i + 1).padStart(2, '0')}: ~`,
    })
  })
  const draw = (t: Terminal) => {
    const { g } = t
    g.clearRect(0, 0, W, H)
    g.fillStyle = dark ? 'rgba(0, 18, 6, 0.72)' : 'rgba(240, 248, 240, 0.86)'
    g.fillRect(0, 0, W, H)
    g.strokeStyle = css
    g.lineWidth = 3
    g.strokeRect(1.5, 1.5, W - 3, H - 3)
    g.fillStyle = css
    g.globalAlpha = 0.22
    g.fillRect(0, 0, W, 30)
    g.globalAlpha = 1
    for (let k = 0; k < 3; k++) {
      g.beginPath()
      g.arc(18 + k * 20, 15, 5, 0, Math.PI * 2)
      g.fill()
    }
    g.font = '600 15px "JetBrains Mono", monospace'
    g.fillText(t.title, 84, 20)
    g.font = '500 17px "JetBrains Mono", monospace'
    const lines = [...t.done, t.line < t.session.length ? t.session[t.line].slice(0, t.chars) : ''].slice(-10)
    lines.forEach((s, k) => {
      g.globalAlpha = s.startsWith('$') ? 1 : 0.78
      g.fillText(s, 14, 56 + k * LINE)
    })
    g.globalAlpha = 1
    if (Math.floor(performance.now() / 500) % 2) {
      const last = lines[lines.length - 1] || ''
      g.fillRect(14 + g.measureText(last).width + 2, 42 + (lines.length - 1) * LINE, 10, 18)
    } // the caret
    t.tex.needsUpdate = true
  }
  terms.forEach(draw)
  let typeClock = 0
  const typeStep = (dt: number) => {
    typeClock += dt
    if (typeClock < 1 / 14) return // about 14 frames a second is plenty for typing
    const step = typeClock
    typeClock = 0
    for (const t of terms) {
      if ((t.wait -= step) > 0) {
        draw(t)
        continue
      }
      const s = t.session[t.line]
      if (s === undefined) {
        t.session = SESSIONS[++t.next % SESSIONS.length]()
        t.line = t.chars = 0
        t.done.push('')
        continue
      }
      t.chars += s.startsWith('$') ? 1 : 6 // commands are typed, output pours out
      if (t.chars >= s.length) {
        t.done.push(s)
        t.line++
        t.chars = 0
        t.wait = s.startsWith('$') ? 0.5 : 0.08
      }
      if (t.done.length > 30) t.done.splice(0, 10)
      draw(t)
    }
  }

  // ---------------------------------------------------------------- the network: nodes on a sphere, packets racing between them
  const net = new THREE.Group()
  net.position.set(0, GROUND + 62, -205)
  d.group.add(net)
  const NN = n(140, 70),
    R = 30,
    nodes: THREE.Vector3[] = []
  for (let i = 0; i < NN; i++) {
    const yy = 1 - (2 * (i + 0.5)) / NN,
      r = Math.sqrt(1 - yy * yy),
      a = i * 2.39996
    nodes.push(new THREE.Vector3(Math.cos(a) * r * R, yy * R, Math.sin(a) * r * R))
  }
  const edges: number[][] = []
  nodes.forEach((p, i) =>
    nodes
      .map((q, j) => [j, p.distanceToSquared(q)])
      .filter(([j]) => j > i)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 3)
      .forEach(([j]) => edges.push([i, j])),
  )
  const ePos = new Float32Array(edges.length * 6)
  edges.forEach(([a, b], k) => {
    ePos.set([nodes[a].x, nodes[a].y, nodes[a].z, nodes[b].x, nodes[b].y, nodes[b].z], k * 6)
  })
  const eGeo = new THREE.BufferGeometry()
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3))
  const eMat = new THREE.LineBasicMaterial({
    color: accent,
    transparent: true,
    opacity: dark ? 0.32 : 0.45,
    blending: blend,
    depthWrite: false,
  })
  net.add(new THREE.LineSegments(eGeo, eMat))
  const nodeMat = new THREE.PointsMaterial({
    color: accent,
    size: 2.4,
    map: dotTexture(),
    transparent: true,
    depthWrite: false,
    blending: blend,
  })
  net.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(nodes), nodeMat))
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(9, 1),
    new THREE.MeshBasicMaterial({
      color: accent,
      wireframe: true,
      transparent: true,
      opacity: dark ? 0.5 : 0.6,
      blending: blend,
      depthWrite: false,
    }),
  )
  net.add(core)
  const PK = n(90, 40),
    pkPos = new Float32Array(PK * 3),
    pk = Array.from({ length: PK }, () => ({
      e: Math.floor(rand(0, edges.length)),
      u: Math.random(),
      v: rand(0.5, 1.4),
      back: Math.random() < 0.5,
    }))
  const pkGeo = new THREE.BufferGeometry()
  pkGeo.setAttribute('position', new THREE.BufferAttribute(pkPos, 3))
  const pkMat = new THREE.PointsMaterial({
    color: dark ? 0xe6ffe6 : 0x0d4a1d,
    size: 2.2,
    map: dotTexture(),
    transparent: true,
    depthWrite: false,
    blending: blend,
  })
  net.add(new THREE.Points(pkGeo, pkMat))
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(R * 1.35, 0.2, 4, 128),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.5, blending: blend, depthWrite: false }),
  )
  ring.rotation.x = Math.PI / 2.3
  net.add(ring)

  // ---------------------------------------------------------------- server racks along the road, lights blinking
  const racks = new THREE.Group()
  const rackGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(6, 18, 5))
  const rackMat = new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: dark ? 0.55 : 0.6 })
  const fillMat = new THREE.MeshBasicMaterial({ color: dark ? 0x030d06 : 0xe6eee4 })
  const fillGeo = new THREE.BoxGeometry(5.9, 17.9, 4.9)
  const leds = [],
    ledPh = [],
    ledCol = []
  const ledColours = [accent, accent, accent, new THREE.Color(dark ? 0xffc040 : 0xb07000), new THREE.Color(dark ? 0xff4040 : 0xb01010)]
  const RACK_SPAN = 340
  for (const side of [-1, 1])
    for (let z = -10; z > -RACK_SPAN; z -= 8.5) {
      if (Math.random() < 0.12) continue
      const x = side * (34 + (Math.random() < 0.3 ? 9 : 0))
      const fill = new THREE.Mesh(fillGeo, fillMat)
      fill.position.set(x, GROUND + 9, z)
      racks.add(fill)
      const r = new THREE.LineSegments(rackGeo, rackMat)
      r.position.copy(fill.position)
      racks.add(r)
      for (let u = 0; u < 14; u++) {
        // a light per unit on the face toward the road
        leds.push(x - side * 3.2, GROUND + 1.6 + u * 1.15, z + rand(-1.8, 1.8))
        ledPh.push(Math.random(), rand(0.6, 5), rand(0.3, 0.9))
        const c = ledColours[Math.floor(rand(0, ledColours.length))]
        ledCol.push(c.r, c.g, c.b)
      }
    }
  const ledGeo = new THREE.BufferGeometry()
  ledGeo.setAttribute('position', new THREE.Float32BufferAttribute(leds, 3))
  ledGeo.setAttribute('ph', new THREE.Float32BufferAttribute(ledPh, 3))
  ledGeo.setAttribute('color', new THREE.Float32BufferAttribute(ledCol, 3))
  const ledMat = new THREE.ShaderMaterial({
    uniforms: { time, px: ctx.px, dot: { value: dotTexture() } },
    transparent: true,
    depthWrite: false,
    blending: blend,
    vertexColors: true,
    vertexShader:
      'attribute vec3 ph; uniform float time, px; varying vec3 vC; varying float vA; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.); vA = step(ph.z, fract(time * ph.y + ph.x)) * smoothstep(300., 40., -mv.z); gl_PointSize = clamp(300. / -mv.z, 2., 11.) * px; gl_Position = projectionMatrix * mv; }',
    fragmentShader:
      'uniform sampler2D dot; varying vec3 vC; varying float vA; void main(){ gl_FragColor = vec4(vC, texture2D(dot, gl_PointCoord).a * vA); }',
  })
  racks.add(new THREE.Points(ledGeo, ledMat))
  const racks2 = racks.clone()
  racks2.position.z = -RACK_SPAN
  d.group.add(racks, racks2)

  // ---------------------------------------------------------------- circuit traces on the ground, pulses running toward you
  const traces = new THREE.Group()
  const paths: THREE.CurvePath<THREE.Vector3 | THREE.Vector2>[] = []
  const tPos = []
  for (let i = 0; i < n(46, 22); i++) {
    let x = rand(-28, 28),
      z = 0
    const pts = [new THREE.Vector3(x, 0, z)]
    while (z > -RACK_SPAN) {
      z -= rand(12, 40)
      pts.push(new THREE.Vector3(x, 0, z))
      if (Math.random() < 0.6) {
        const dx = rand(-10, 10)
        x = Math.max(-30, Math.min(30, x + dx))
        z -= Math.abs(dx)
        pts.push(new THREE.Vector3(x, 0, z))
      } // a 45 degree jog
    }
    for (let k = 1; k < pts.length; k++) tPos.push(pts[k - 1].x, 0, pts[k - 1].z, pts[k].x, 0, pts[k].z)
    paths.push(new THREE.CurvePath())
    for (let k = 1; k < pts.length; k++) paths[i].add(new THREE.LineCurve3(pts[k - 1], pts[k]))
  }
  const tGeo = new THREE.BufferGeometry()
  tGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3))
  traces.add(
    new THREE.LineSegments(
      tGeo,
      new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: dark ? 0.22 : 0.3, blending: blend, depthWrite: false }),
    ),
  )
  traces.position.y = GROUND + 0.15
  const traces2 = traces.clone()
  traces2.position.z = -RACK_SPAN
  d.group.add(traces, traces2)
  const PU = n(70, 30),
    puPos = new Float32Array(PU * 3),
    pulses = Array.from({ length: PU }, () => ({ p: Math.floor(rand(0, paths.length)), u: Math.random(), v: rand(0.06, 0.16) }))
  const puGeo = new THREE.BufferGeometry()
  puGeo.setAttribute('position', new THREE.BufferAttribute(puPos, 3))
  const pulseMat = new THREE.PointsMaterial({
    color: dark ? 0xc8ffd8 : 0x118a3a,
    size: 2.6,
    map: dotTexture(),
    transparent: true,
    depthWrite: false,
    blending: blend,
  })
  const puPts = new THREE.Points(puGeo, pulseMat)
  puPts.position.y = GROUND + 0.4
  d.group.add(puPts)

  // ---------------------------------------------------------------- loose bits drifting up: little 0s and 1s
  const BITS = n(420, 160),
    bPos = new Float32Array(BITS * 3),
    bInfo = new Float32Array(BITS * 2)
  for (let i = 0; i < BITS; i++) {
    bPos.set([rand(-150, 150), rand(GROUND, GROUND + 130), rand(-260, -15)], i * 3)
    bInfo.set([Math.random() < 0.5 ? 48 : 49, rand(3, 9)], i * 2)
  }
  const bGeo = new THREE.BufferGeometry()
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3))
  bGeo.setAttribute('info', new THREE.BufferAttribute(bInfo, 2))
  const zeroOne = GLYPHS.indexOf('0')
  const bMat = new THREE.ShaderMaterial({
    uniforms: { time, px: ctx.px, glyphs: { value: atlas }, color: { value: accent }, base: { value: zeroOne } },
    transparent: true,
    depthWrite: false,
    blending: blend,
    vertexShader:
      'attribute vec2 info; uniform float time, px; varying float vG, vA; void main(){ vG = info.x - 48.; vec4 mv = modelViewMatrix * vec4(position, 1.); vA = smoothstep(280., 30., -mv.z); gl_PointSize = clamp(260. / -mv.z, 2., 18.) * px; gl_Position = projectionMatrix * mv; }',
    fragmentShader:
      'uniform sampler2D glyphs; uniform vec3 color; uniform float base; varying float vG, vA; void main(){ float gi = base + vG; vec2 uv = (vec2(mod(gi, 8.), 7. - floor(gi / 8.)) + vec2(gl_PointCoord.x, 1. - gl_PointCoord.y)) / 8.; gl_FragColor = vec4(color, texture2D(glyphs, uv).r * vA * .8); }',
  })
  d.group.add(new THREE.Points(bGeo, bMat))

  // ---------------------------------------------------------------- every frame
  const v = new THREE.Vector3()
  d.onUpdate((dt, t) => {
    time.value = t
    const a = sampleAudio(),
      beat = audio.live ? a.bass : 0.25 + 0.25 * Math.max(0, Math.sin(t * 2.2)) ** 8
    typeStep(dt)
    terms.forEach((m) => {
      m.mesh.position.y = m.y + Math.sin(t * 0.5 + m.ph) * 1.2
      m.mesh.material.opacity = 0.92 + 0.08 * Math.sin(t * 13 + m.ph)
    }) // a faint flicker
    net.rotation.y += dt * 0.12
    net.rotation.x = Math.sin(t * 0.2) * 0.15
    core.rotation.x -= dt * 0.4
    core.scale.setScalar(1 + beat * 0.35)
    ring.rotation.z += dt * 0.3
    nodeMat.size = 2.4 * (1 + beat * 0.8)
    eMat.opacity = (dark ? 0.28 : 0.4) + beat * 0.25
    pk.forEach((p, i) => {
      p.u += dt * p.v
      if (p.u > 1) {
        p.u = 0
        p.e = Math.floor(rand(0, edges.length))
        p.back = Math.random() < 0.5
      }
      const [ia, ib] = edges[p.e]
      v.lerpVectors(nodes[p.back ? ib : ia], nodes[p.back ? ia : ib], p.u)
      pkPos.set([v.x, v.y, v.z], i * 3)
    })
    pkGeo.attributes.position.needsUpdate = true
    // the racks and traces ride the grid toward you, leapfrogging
    const move = ctx.speed() * 60 * dt
    for (const g of [racks, racks2, traces, traces2]) {
      g.position.z += move
      if (g.position.z > RACK_SPAN) g.position.z -= RACK_SPAN * 2
    }
    pulses.forEach((p, i) => {
      p.u += dt * p.v
      if (p.u > 1) {
        p.u = 0
        p.p = Math.floor(rand(0, paths.length))
      }
      paths[p.p].getPointAt(1 - p.u, v) // from the far end toward the camera
      let w = v.z + traces.position.z
      while (w > 10) w -= RACK_SPAN // on whichever copy is ahead
      while (w < -RACK_SPAN) w += RACK_SPAN
      puPos.set([v.x, 0, w], i * 3)
    })
    puGeo.attributes.position.needsUpdate = true
    for (let i = 0; i < BITS; i++) {
      bPos[i * 3 + 1] += bInfo[i * 2 + 1] * dt
      if (bPos[i * 3 + 1] > GROUND + 130) bPos[i * 3 + 1] = GROUND
    }
    bGeo.attributes.position.needsUpdate = true
  })
  return d.api
}
