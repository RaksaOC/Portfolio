// Each theme's flavour for the section icons (SectionIcon.vue): the same 3D icon, made of the theme's own stuff
// (glass, neon, lacquer, stone, clay, ice, cut paper...), with its own weather drifting round it (petals, embers,
// bubbles, falling code...) and a piece of scenery behind or under it (a sun disc, a plinth, a vinyl, orbits...).
import * as THREE from 'three'

/** The theme's colours, as the icons use them. */
export interface FlavorColors {
  accent: THREE.Color
  light: THREE.Color
  second: THREE.Color
  dark?: THREE.Color
  night: boolean
}
type Tone = 'accent' | 'light' | 'second'
/** What an icon is made of: how its faces and its edges look. */
export interface IconStyle {
  fill: {
    opacity: number
    metalness: number
    roughness: number
    emissive: number
    solid?: boolean
    flat?: boolean
    tint?: [THREE.Color, number]
  }
  edge: number
  edgeColor?: THREE.Color
  glow?: boolean
  shadow?: boolean
}
type StyleName = 'glass' | 'neon' | 'metal' | 'lacquer' | 'stone' | 'clay' | 'ice' | 'paper' | 'wire' | 'lava' | 'sand'
type Motion = 'orbit' | 'fall' | 'rise' | 'twinkle' | 'rain' | 'drift'
type Point = number[]
/** Drifting sprites round a thing. */
export interface Weather {
  obj: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>
  update: (t: number) => void
  dispose: () => void
}
/** What a piece of scenery is built with. */
export interface SceneryKit {
  group: THREE.Group
  c: FlavorColors
  mats?: Record<string, THREE.Material>
  part: (geometry: THREE.BufferGeometry) => THREE.Object3D
  solid: (geometry: THREE.BufferGeometry, tone?: Tone, opacity?: number) => THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  line: (points: Point[], closed?: boolean) => THREE.Line
  segments: (points: Point[]) => THREE.LineSegments
}
type Scenery = (k: SceneryKit) => ((t: number) => void) | void

const { PI, sin, cos, random } = Math
const TAU = PI * 2

/* ---------- what the icon is made of: the fill and edge materials ---------- */
// c: { accent, light, dark, second, night }
const STYLES: Record<StyleName, (m: unknown, c: FlavorColors) => IconStyle> = {
  glass: (m, c) => ({ fill: { opacity: 0.22, metalness: 0.2, roughness: 0.35, emissive: 0.25 }, edge: 0.95 }),
  neon: (m, c) => ({ fill: { opacity: 0.3, metalness: 0, roughness: 0.5, emissive: 1.4 }, edge: 1, glow: true }),
  metal: (m, c) => ({ fill: { opacity: 1, metalness: 0.85, roughness: 0.3, emissive: 0.08, solid: true }, edge: 0.55, edgeColor: c.light }),
  lacquer: (m, c) => ({
    fill: { opacity: 1, metalness: 0.1, roughness: 0.25, emissive: 0.12, solid: true },
    edge: 0.9,
    edgeColor: new THREE.Color('#e9c46a'),
  }),
  stone: (m, c) => ({
    fill: { opacity: 1, metalness: 0, roughness: 1, emissive: 0.04, solid: true, flat: true, tint: [new THREE.Color('#8f8268'), 0.65] },
    edge: 0.35,
  }),
  clay: (m, c) => ({ fill: { opacity: 1, metalness: 0, roughness: 0.95, emissive: 0.05, solid: true }, edge: 0 }),
  ice: (m, c) =>
    c.night
      ? {
          fill: { opacity: 0.4, metalness: 0.1, roughness: 0.05, emissive: 0.3, tint: [new THREE.Color('#ffffff'), 0.35] },
          edge: 1,
          edgeColor: new THREE.Color('#ffffff'),
        }
      : { fill: { opacity: 0.6, metalness: 0.1, roughness: 0.05, emissive: 0.15 }, edge: 1 },
  paper: (m, c) => ({
    fill: { opacity: 1, metalness: 0, roughness: 1, emissive: 0.5, solid: true, flat: true },
    edge: 1,
    edgeColor: new THREE.Color(c.night ? '#0b0b0b' : '#111111'),
    shadow: true,
  }),
  wire: (m, c) => ({ fill: { opacity: 0.03, metalness: 0, roughness: 1, emissive: 1 }, edge: 1, glow: true }),
  lava: (m, c) => ({
    fill: { opacity: 1, metalness: 0.1, roughness: 0.9, emissive: 0.06, solid: true, flat: true, tint: [new THREE.Color('#2a2220'), 0.75] },
    edge: 1,
    glow: true,
  }),
  sand: (m, c) => ({
    fill: { opacity: 1, metalness: 0, roughness: 1, emissive: 0.1, solid: true, flat: true, tint: [new THREE.Color('#d9b98a'), 0.5] },
    edge: 0.5,
  }),
}

/* ---------- the weather around it ---------- */
// how each kind looks (a small picture) and moves
const SPRITES: Record<string, THREE.Texture> = {}
function sprite(kind: string): THREE.Texture {
  if (SPRITES[kind]) return SPRITES[kind]
  const S = 64,
    cv = document.createElement('canvas')
  cv.width = cv.height = S
  const g = cv.getContext('2d')!
  g.fillStyle = g.strokeStyle = '#fff'
  g.translate(S / 2, S / 2)
  if (kind === 'petal') {
    g.beginPath()
    g.ellipse(0, 0, 13, 24, 0.5, 0, TAU)
    g.fill()
  } else if (kind === 'leaf') {
    g.beginPath()
    g.moveTo(0, -26)
    g.quadraticCurveTo(20, 0, 0, 26)
    g.quadraticCurveTo(-20, 0, 0, -26)
    g.fill()
  } else if (kind === 'ring') {
    g.lineWidth = 5
    g.beginPath()
    g.arc(0, 0, 22, 0, TAU)
    g.stroke()
    g.beginPath()
    g.arc(-8, -8, 5, 0, TAU)
    g.fill()
  } else if (kind === 'square') g.fillRect(-20, -20, 40, 40)
  else if (kind === 'flake') {
    g.lineWidth = 5
    for (let i = 0; i < 3; i++) {
      g.rotate(PI / 3)
      g.beginPath()
      g.moveTo(-26, 0)
      g.lineTo(26, 0)
      g.stroke()
    }
  } else if (kind === 'streak') g.fillRect(-3, -30, 6, 60)
  else if (kind === 'glyph') {
    g.font = 'bold 46px monospace'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('1', 0, 2)
  } else if (kind === 'note') {
    g.beginPath()
    g.ellipse(-6, 14, 12, 9, -0.4, 0, TAU)
    g.fill()
    g.fillRect(4, -24, 5, 40)
    g.fillRect(4, -24, 16, 6)
  } else if (kind === 'star') {
    g.beginPath()
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 7 : 28,
        a = (i / 8) * TAU
      g.lineTo(cos(a) * r, sin(a) * r)
    }
    g.fill()
  } else {
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 30)
    r.addColorStop(0, 'rgba(255,255,255,1)')
    r.addColorStop(0.35, 'rgba(255,255,255,.8)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(-32, -32, 64, 64)
  }
  const t = new THREE.CanvasTexture(cv)
  return (SPRITES[kind] = t)
}

// kind: [sprite, size, motion, colour ('accent' | 'light' | 'second' | css | 'mix')]
const WEATHER: Record<string, [string, number, Motion, string]> = {
  sparks: ['dot', 0.12, 'orbit', 'light'],
  petals: ['petal', 0.22, 'fall', '#ffb7c9'],
  leaves: ['leaf', 0.22, 'fall', 'accent'],
  embers: ['dot', 0.14, 'rise', '#ff7a2a'],
  bubbles: ['ring', 0.2, 'rise', 'light'],
  stars: ['star', 0.16, 'twinkle', 'light'],
  snow: ['flake', 0.18, 'fall', '#ffffff'],
  code: ['glyph', 0.2, 'rain', 'accent'],
  rain: ['streak', 0.2, 'rain', 'second'],
  dust: ['dot', 0.08, 'drift', 'light'],
  confetti: ['square', 0.16, 'fall', 'mix'],
  notes: ['note', 0.22, 'rise', 'accent'],
}

export function makeWeather(kind: string, c: Pick<FlavorColors, 'accent' | 'second' | 'light' | 'night'>): Weather {
  const [spr, size, motion, col] = WEATHER[kind] || WEATHER.sparks!
  const N = motion === 'twinkle' || motion === 'drift' ? 90 : 60
  const pos = new Float32Array(N * 3),
    vel = new Float32Array(N * 3),
    seed = new Float32Array(N),
    colors = new Float32Array(N * 3)
  const place = (i: number, top: number) => {
    const r = 2.4 + random() * 2.2,
      a = random() * TAU
    pos[i * 3] = cos(a) * r
    pos[i * 3 + 2] = sin(a) * r * 0.6 - 0.5
    pos[i * 3 + 1] = top === 1 ? 2.4 + random() * 0.6 : top === -1 ? -2.4 - random() * 0.6 : (random() - 0.5) * 4.8
    seed[i] = random() * 100
  }
  const palette = [c.accent, c.second, new THREE.Color('#ffd166'), new THREE.Color('#06d6a0'), new THREE.Color('#ef476f')]
  for (let i = 0; i < N; i++) {
    place(i, 0)
    const k =
      col === 'mix'
        ? palette[i % palette.length]
        : col === 'accent'
          ? c.accent
          : col === 'second'
            ? c.second
            : col === 'light'
              ? c.light.clone().lerp(c.accent, 0.6)
              : new THREE.Color(col)
    colors.set([k.r, k.g, k.b], i * 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const m = new THREE.PointsMaterial({
    size,
    map: sprite(spr),
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: c.night && motion !== 'fall' ? THREE.AdditiveBlending : THREE.NormalBlending,
  })
  const pts = new THREE.Points(g, m)
  pts.frustumCulled = false
  let last = 0
  return {
    obj: pts,
    update(t: number) {
      const dt = Math.min(0.05, t - last)
      last = t
      if (motion === 'orbit') {
        pts.rotation.y = t * 0.08
        return
      }
      if (motion === 'twinkle') {
        m.opacity = 0.65 + 0.25 * sin(t * 2.3)
        pts.rotation.y = t * 0.03
        return
      }
      for (let i = 0; i < N; i++) {
        const o = i * 3,
          s = seed[i]
        if (motion === 'fall') {
          pos[o + 1] -= dt * (0.35 + (s % 1) * 0.3)
          pos[o] += sin(t * 1.3 + s) * dt * 0.35
          pos[o + 2] += cos(t + s) * dt * 0.15
          if (pos[o + 1] < -2.6) place(i, 1)
        } else if (motion === 'rain') {
          pos[o + 1] -= dt * (2.2 + (s % 1) * 1.4)
          if (pos[o + 1] < -2.6) place(i, 1)
        } else if (motion === 'rise') {
          pos[o + 1] += dt * (0.4 + (s % 1) * 0.4)
          pos[o] += sin(t * 2 + s) * dt * 0.2
          if (pos[o + 1] > 2.6) place(i, -1)
        } else if (motion === 'drift') {
          pos[o] += dt * 0.25
          pos[o + 1] += sin(t + s) * dt * 0.05
          if (pos[o] > 4.6) pos[o] = -4.6
        }
      }
      g.attributes.position.needsUpdate = true
    },
    dispose() {
      g.dispose()
      m.dispose()
    },
  }
}

/* ---------- scenery behind / under it ---------- */
// k: { part(geom), solid(geom, which), line(points, closed), mats, c } → returns update(t) or nothing; adds to k.group
const ring = (r: number, n = 96) => Array.from({ length: n }, (_, i) => [cos((i / n) * TAU) * r, sin((i / n) * TAU) * r, 0])
const SCENERY: Record<string, Scenery> = {
  // a sun disc behind and an ensō, the brush circle
  japan(k) {
    const sun = k.solid(new THREE.CircleGeometry(1.7, 64), k.c.night ? 'light' : 'accent', k.c.night ? 0.22 : 0.16)
    sun.position.set(1.2, 0.6, -2.4)
    const enso = k.solid(new THREE.TorusGeometry(2.55, 0.06, 6, 120, TAU * 0.92), 'light', 0.5)
    enso.position.z = -1.6
    enso.rotation.z = 0.9
    return (t) => {
      enso.rotation.z = 0.9 + t * 0.05
    }
  },
  // a carved stone plinth with steps
  angkor(k) {
    for (const [w, y] of [
      [4.6, -2.1],
      [3.8, -1.8],
    ]) {
      const b = k.part(new THREE.BoxGeometry(w, 0.3, 1.6))
      b.position.y = y
    }
  },
  // a hex frame and glitch bars
  cyberpunk(k) {
    const hex = k.line(ring(2.9, 6), true)
    hex.position.z = -1.2
    hex.rotation.z = PI / 6
    const bars = [0, 1, 2].map((i) => {
      const b = k.solid(new THREE.PlaneGeometry(2.4 + i, 0.06), i % 2 ? 'second' : 'accent', 0.8)
      b.position.z = -0.8
      return b
    })
    return (t) =>
      bars.forEach((b, i) => {
        const on = sin(t * 7 + i * 13) > 0.6
        b.visible = on
        b.position.set(sin(t * 3 + i) * 0.8, ((t * 1.3 + i * 0.37) % 1) * 4 - 2, -0.8)
      })
  },
  // a small planet behind, two orbits with craft on them, a moon
  interstellar(k) {
    const planet = k.part(new THREE.SphereGeometry(1, 24, 16))
    planet.position.set(-2.4, 1.4, -2.6)
    const band = k.line(ring(1.5), true)
    band.position.copy(planet.position)
    band.rotation.set(1.3, 0.3, 0)
    const orbits = [
      [3.1, 1.25, 0.25, 0.6],
      [3.6, 1.45, -0.4, -0.45],
    ].map(([r, rx, ry, sp]) => {
      const o = k.line(ring(r), true)
      o.rotation.set(rx, ry, 0)
      const c = k.part(new THREE.BoxGeometry(0.22, 0.14, 0.14))
      k.group.remove(c)
      const wing = k.solid(new THREE.PlaneGeometry(0.5, 0.12), 'second', 0.9)
      k.group.remove(wing)
      c.add(wing)
      o.add(c)
      return [c, r!, sp!] as const
    })
    const moon = k.solid(new THREE.SphereGeometry(0.18, 16, 12), 'light', 1)
    return (t) => {
      orbits.forEach(([c, r, sp], i) => {
        const a = t * sp + i * 2
        c.position.set(cos(a) * r, sin(a) * r, 0)
        c.rotation.z = a
      })
      moon.position.set(cos(t * 0.3) * 4, 1.8 + sin(t * 0.3) * 0.4, sin(t * 0.3) * 1.5 - 1)
      planet.rotation.y = t * 0.2
    }
  },
  orbit(k) {
    return SCENERY.interstellar(k)
  },
  // the sea floor: a sand mound, kelp swaying, coral, a few fish circling, light falling from above
  'deep-ocean'(k) {
    const sand = k.part(new THREE.SphereGeometry(3, 28, 10, 0, TAU, 0, PI / 2))
    sand.scale.set(1.3, 0.16, 0.7)
    sand.position.y = -2.2
    // kelp: ribbons that taper and sway, bending more towards the tip
    const kelp = [
      [-2.9, -0.6, 3.2, 0],
      [-2.3, 0.4, 2.2, 1.3],
      [-3.5, 0.2, 1.7, 2.8],
      [2.6, -0.5, 3.4, 2.1],
      [3.2, 0.3, 2.1, 0.7],
      [2.1, 0.5, 1.5, 1.9],
    ].map(([x, z, h, ph], i) => {
      const g = new THREE.PlaneGeometry(0.34, h, 1, 16).translate(0, h / 2, 0),
        m = k.solid(g, 'accent', i % 2 ? 0.55 : 0.85)
      m.position.set(x, -2.1, z)
      m.rotation.y = i * 0.7
      const p = g.attributes.position,
        base = Float32Array.from(p.array)
      for (let v = 0; v < p.count; v++) {
        const f = base[v * 3 + 1] / h
        base[v * 3] *= 1 - f * 0.75
      }
      return { g, p, base, h, ph }
    })
    for (const [x, z, sc] of [
      [1.6, 0.6, 1],
      [-1.5, 0.7, 0.8],
    ]) {
      const c = new THREE.Group()
      c.position.set(x, -2.05, z)
      c.scale.setScalar(sc)
      k.group.add(c)
      for (let i = 0; i < 5; i++) {
        const b = k.part(new THREE.CylinderGeometry(0.04, 0.08, 0.6 + (i % 3) * 0.2, 6))
        k.group.remove(b)
        b.position.set((i - 2) * 0.12, 0.3, 0)
        b.rotation.z = (i - 2) * 0.35
        c.add(b)
      }
    }
    const fish = [0, 1, 2, 3].map((i) => {
      const f = new THREE.Group(),
        w = i % 2 ? 'second' : 'light',
        body = k.solid(new THREE.SphereGeometry(0.22, 14, 10), w, 0.95),
        tail = k.solid(new THREE.ConeGeometry(0.16, 0.26, 3), w, 0.95),
        fin = k.solid(new THREE.ConeGeometry(0.07, 0.16, 3), w, 0.95)
      for (const o of [body, tail, fin]) k.group.remove(o)
      body.scale.set(1.7, 0.85, 0.55)
      tail.rotation.z = PI / 2
      tail.position.x = -0.46
      fin.position.set(0, 0.2, 0)
      f.add(body, tail, fin)
      k.group.add(f)
      return f
    })
    const rays = [0, 1, 2].map((i) => {
      const r = k.solid(new THREE.PlaneGeometry(0.7, 6), 'light', 0.08)
      r.position.set(-1.6 + i * 1.6, 1.2, -2)
      r.rotation.z = 0.25
      return r
    })
    return (t) => {
      for (const { p, base, h, ph } of kelp) {
        for (let v = 0; v < p.count; v++) {
          const y = Math.max(0, base[v * 3 + 1]),
            f = y / h
          p.setX(v, base[v * 3] + sin(t * 1.2 + ph + y * 1.4) * 0.32 * f ** 1.3)
          p.setZ(v, cos(t * 0.9 + ph + y) * 0.15 * f * f)
        }
        p.needsUpdate = true
      }
      fish.forEach((f, i) => {
        const a = t * (0.5 + i * 0.1) + i * 1.6,
          r = 2.9 + (i % 2) * 0.6
        f.position.set(cos(a) * r, -0.9 + i * 0.6 + sin(t + i) * 0.15, sin(a) * r * 0.5 - 0.4)
        f.rotation.y = -a - PI / 2
      })
      rays.forEach((r, i) => {
        r.material.opacity = 0.05 + 0.04 * sin(t * 0.7 + i * 2)
      })
    }
  },
  volcano(k) {
    const r = k.part(new THREE.DodecahedronGeometry(1.6, 0))
    r.scale.set(1.8, 0.35, 0.9)
    r.position.y = -2
    const glow = k.solid(new THREE.CircleGeometry(2.2, 48), 'accent', 0.35)
    glow.position.set(0, -1.75, 0)
    glow.rotation.x = -PI / 2
    return (t) => {
      glow.material.opacity = 0.25 + 0.15 * sin(t * 3)
    }
  },
  // dunes in two shades, a sun low behind, cactus, the tip of a pyramid on the horizon
  desert(k) {
    const sun = k.solid(new THREE.CircleGeometry(1.4, 64), 'second', 0.6)
    sun.position.set(-1.6, 1, -2.8)
    for (const [x, z, sx, sy] of [
      [-1.2, -0.4, 2.6, 0.45],
      [1.8, 0.3, 2.2, 0.35],
    ]) {
      const dn = k.part(new THREE.SphereGeometry(1, 24, 10, 0, TAU, 0, PI / 2))
      dn.scale.set(sx, sy, 1)
      dn.position.set(x, -2.2, z)
    }
    const pyr = k.part(new THREE.ConeGeometry(0.9, 1.1, 4))
    pyr.position.set(2.4, -1.65, -2.4)
    pyr.rotation.y = PI / 4
    for (const [x, z, h] of [
      [-3, 0.6, 1.1],
      [3.2, 0.9, 0.8],
    ]) {
      const c = k.part(new THREE.CapsuleGeometry(0.12, h, 4, 8))
      c.position.set(x, -2 + h / 2, z)
      const arm = k.part(new THREE.CapsuleGeometry(0.08, 0.32, 4, 8))
      arm.position.set(x + 0.2, -1.8 + h * 0.5, z)
    }
    const dust = k.line(Array.from({ length: 60 }, (_, i) => [-3.5 + i * 0.12, -2 + 0.18 * sin(i * 0.3) + 0.1 * sin(i * 0.8), 0.8]))
    return (t) => {
      dust.position.x = sin(t * 0.3) * 0.2
    }
  },
  'neon-terminal'(k) {
    const L: Point[] = []
    for (let i = -3; i <= 3; i++) L.push([i, -2.1, -2], [i * 1.6, -2.1, 1.4])
    for (let z = -2; z <= 1.4; z += 0.68) L.push([-3 - (z + 2) * 0.55, -2.1, z], [3 + (z + 2) * 0.55, -2.1, z])
    k.segments(L)
    const corners = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ].map(([sx, sy]) =>
      k.line([
        [sx * 2.9, sy * 1.8 - sy * 0.5, 0],
        [sx * 2.9, sy * 1.8, 0],
        [sx * 2.9 - sx * 0.5, sy * 1.8, 0],
      ]),
    )
    return (t) =>
      corners.forEach((c) => {
        c.visible = (t * 1.6) % 2 < 1.6
      })
  },
  retro(k) {
    const sun = k.solid(new THREE.CircleGeometry(1.8, 64), 'accent', 0.5)
    sun.position.set(0, 0.6, -2.6)
    const L: Point[] = []
    for (let i = -4; i <= 4; i++) L.push([i * 0.6, -2.1, -2], [i * 1.4, -2.1, 1.6])
    k.segments(L)
    const rows = [0, 1, 2, 3].map(() =>
      k.line([
        [-5, 0, 0],
        [5, 0, 0],
      ]),
    )
    return (t) =>
      rows.forEach((r, i) => {
        const f = (t * 0.3 + i / 4) % 1
        r.position.set(0, -2.1, -2 + f * 3.6)
        r.scale.x = 0.5 + f * 0.6
      })
  },
  machined(k) {
    const s = new THREE.Shape(),
      n = 14
    for (let i = 0; i < n * 4; i++) {
      const a = (i / (n * 4)) * TAU,
        r = i % 4 < 2 ? 2.9 : 2.6
      i ? s.lineTo(cos(a) * r, sin(a) * r) : s.moveTo(cos(a) * r, sin(a) * r)
    }
    const h = new THREE.Path()
    h.absarc(0, 0, 2.2, 0, TAU, true)
    s.holes.push(h)
    const g = k.part(new THREE.ExtrudeGeometry(s, { depth: 0.15, bevelEnabled: false }))
    g.position.z = -1.6
    return (t) => {
      g.rotation.z = t * 0.15
    }
  },
  'brass-works'(k) {
    return SCENERY.machined(k)
  },
  atomic(k) {
    const os = [0, 1, 2].map((i) => {
      const o = k.line(
        Array.from({ length: 80 }, (_, j) => [cos((j / 80) * TAU) * 3, sin((j / 80) * TAU) * 1.1, 0]),
        true,
      )
      o.rotation.z = (i / 3) * PI
      const e = k.solid(new THREE.SphereGeometry(0.1, 12, 8), 'light', 1)
      o.add(e)
      return [o, e]
    })
    return (t) =>
      os.forEach(([, e], i) => {
        const a = t * (1.4 + i * 0.3) + i * 2
        e.position.set(cos(a) * 3, sin(a) * 1.1, 0)
      })
  },
  // ice: crystals standing round a frozen disc, hex rings turning behind
  frosted(k) {
    const h = k.line(ring(2.8, 6), true)
    h.position.z = -1.4
    const h2 = k.line(ring(2.4, 6), true)
    h2.position.z = -1.5
    h2.rotation.z = PI / 6
    const disc = k.part(new THREE.CylinderGeometry(2.4, 2.4, 0.12, 6))
    disc.position.y = -2.15
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.3,
        c = k.part(new THREE.OctahedronGeometry(0.3, 0))
      c.scale.set(0.6, 1.6 + (i % 3) * 0.6, 0.6)
      c.position.set(cos(a) * 2.1, -1.7, sin(a) * 1.1)
      c.rotation.z = (i % 2 ? 1 : -1) * 0.25
    }
    return (t) => {
      h.rotation.z = t * 0.08
      h2.rotation.z = PI / 6 - t * 0.06
    }
  },
  nature(k) {
    const L: Point[] = []
    for (let i = 0; i < 40; i++) {
      const x = -3 + (i / 39) * 6 + (random() - 0.5) * 0.1,
        z = (random() - 0.5) * 1.2,
        h = 0.2 + random() * 0.4
      L.push([x, -2.1, z], [x + (random() - 0.5) * 0.2, -2.1 + h, z])
    }
    k.segments(L)
  },
  'reading-room'(k) {
    for (const [w, y, r] of [
      [3.6, -2.15, 0.05],
      [3.2, -1.85, -0.08],
    ]) {
      const b = k.part(new THREE.BoxGeometry(w, 0.28, 1.5))
      b.position.y = y
      b.rotation.y = r
    }
  },
  gallery(k) {
    const p = k.part(new THREE.CylinderGeometry(1.5, 1.6, 0.4, 32))
    p.position.y = -2.1
  },
  'open-house'(k) {
    const p = k.part(new THREE.BoxGeometry(4.8, 0.12, 2))
    p.position.y = -2.1
  },
  clay(k) {
    const d = k.part(new THREE.CylinderGeometry(2.1, 2.1, 0.22, 40))
    d.position.y = -2.05
    return (t) => {
      d.rotation.y = t * 1.2
    }
  },
  'night-session'(k) {
    const disc = new THREE.Group()
    for (let r = 0.8; r <= 2.8; r += 0.32) disc.add(k.line(ring(r, 72), true))
    disc.position.z = -1.6
    k.group.add(disc)
    return (t) => {
      disc.rotation.z = -t * 0.9
    }
  },
  'neon-poster'(k) {
    const L: Point[] = []
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU
      L.push([cos(a) * 2.6, sin(a) * 2.6, -1.4], [cos(a) * (3.1 + (i % 2) * 0.5), sin(a) * (3.1 + (i % 2) * 0.5), -1.4])
    }
    const r = k.segments(L)
    return (t) => {
      r.rotation.z = t * 0.12
      r.scale.setScalar(1 + 0.04 * sin(t * 5))
    }
  },
  // a hex platform, holo panels turning round, a scan ring rising
  futuristic(k) {
    const base = k.part(new THREE.CylinderGeometry(2.6, 2.8, 0.2, 6))
    base.position.y = -2.15
    const scan = k.solid(new THREE.RingGeometry(2.4, 2.5, 64), 'accent', 0.6)
    scan.rotation.x = -PI / 2
    const panels = new THREE.Group()
    k.group.add(panels)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU,
        pn = k.part(new THREE.BoxGeometry(0.9, 0.6, 0.03))
      k.group.remove(pn)
      pn.position.set(cos(a) * 3.2, 0.3 + (i % 2) * 0.6, sin(a) * 3.2)
      pn.lookAt(0, pn.position.y, 0)
      panels.add(pn)
    }
    return (t) => {
      const f = (t * 0.35) % 1
      scan.position.y = -2 + f * 4
      scan.material.opacity = 0.6 * sin(f * PI)
      panels.rotation.y = t * 0.25
    }
  },
  // a bell jar on a base, a molecule turning round inside
  'deep-lab'(k) {
    const base = k.part(new THREE.CylinderGeometry(2.4, 2.5, 0.25, 40))
    base.position.y = -2.2
    const top = k.line(ring(2.2, 64), true)
    top.rotation.x = -PI / 2
    top.position.y = 2.1
    k.segments([
      [-2.2, -2.1, 0],
      [-2.2, 2.1, 0],
      [2.2, -2.1, 0],
      [2.2, 2.1, 0],
    ])
    const mol = new THREE.Group()
    mol.position.set(0, 1.4, -1.2)
    k.group.add(mol)
    const at = [
      [0, 0, 0],
      [0.7, 0.3, 0],
      [-0.6, 0.4, 0.3],
      [0.1, -0.7, 0.2],
      [1.2, -0.2, 0.3],
    ]
    at.forEach(([x, y, z], i) => {
      const b = k.solid(new THREE.SphereGeometry(i ? 0.14 : 0.22, 14, 10), i % 2 ? 'second' : 'accent', 0.95)
      k.group.remove(b)
      b.position.set(x, y, z)
      mol.add(b)
      if (i) {
        const l = k.line([
          [0, 0, 0],
          [x, y, z],
        ])
        k.group.remove(l)
        mol.add(l)
      }
    })
    return (t) => {
      mol.rotation.y = t * 0.7
      mol.rotation.x = sin(t * 0.4) * 0.3
    }
  },
}

/** Weather and material per theme; scenery from SCENERY by id. */
const THEMES: Record<string, [StyleName, string]> = {
  monochrome: ['glass', 'sparks'],
  nature: ['glass', 'leaves'],
  cyberpunk: ['neon', 'rain'],
  futuristic: ['glass', 'sparks'],
  retro: ['neon', 'stars'],
  'reading-room': ['metal', 'dust'],
  gallery: ['stone', 'dust'],
  'open-house': ['clay', 'dust'],
  machined: ['metal', 'sparks'],
  'deep-lab': ['glass', 'bubbles'],
  'neon-poster': ['paper', 'confetti'],
  orbit: ['metal', 'stars'],
  'night-session': ['neon', 'notes'],
  frosted: ['ice', 'snow'],
  clay: ['clay', 'dust'],
  'pop-block': ['paper', 'confetti'],
  'neon-terminal': ['wire', 'code'],
  'brass-works': ['metal', 'embers'],
  interstellar: ['glass', 'stars'],
  angkor: ['stone', 'dust'],
  'deep-ocean': ['glass', 'bubbles'],
  volcano: ['lava', 'embers'],
  atomic: ['neon', 'sparks'],
  japan: ['lacquer', 'petals'],
  desert: ['sand', 'dust'],
}

/** the name of what a theme's things are made of ('glass', 'lacquer', 'stone'...) */
export const styleOf = (id: string) => (THEMES[id] || THEMES.monochrome!)[0]

export function flavorOf(id: string) {
  const [style, weather] = THEMES[id] || THEMES.monochrome!
  return { style: STYLES[style], weather, scenery: SCENERY[id] }
}
