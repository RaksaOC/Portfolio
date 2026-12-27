// The close-up Earth: CesiumJS with NASA's Blue Marble and city lights (GIBS), lit by the real Sun, with the same
// satellites. It is a second, transparent canvas over the three.js scene that fades in near the planet; both cameras
// share one position, so the hand-over doesn't show. Loaded only by this theme, when the visitor gets near it.
import {
  CesiumWidget,
  UrlTemplateImageryProvider,
  ImageryLayer,
  EllipsoidTerrainProvider,
  PointPrimitiveCollection,
  PolylineCollection,
  BillboardCollection,
  Material,
  buildModuleUrl,
  Credit,
  Primitive,
  EllipsoidSurfaceAppearance,
} from '@cesium/engine'
import {
  Cartesian3,
  Color,
  GeometryInstance,
  JulianDate,
  PerspectiveFrustum,
  PolygonGeometry,
  PolygonHierarchy,
  Rectangle,
} from '@cesium/core'
import type { PointPrimitive } from '@cesium/engine'
import type { PerspectiveCamera } from 'three'
import type { Satellites } from './satellites'
import cambodia from './cambodia.json'
import { GROUPS } from './satellites'
import sensedUrl from './textures/cambodia-sensed.webp'

const R = 6378137
const GIBS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best'
const tiles = (layer: string, ext: string) =>
  new UrlTemplateImageryProvider({
    url: `${GIBS}/${layer}/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.${ext}`,
    maximumLevel: 8,
    credit: new Credit('Imagery: NASA EOSDIS GIBS', true),
  })

// 10 m imagery for the zoom into Cambodia (Blue Marble stops at 500 m)
const sentinel = () =>
  new UrlTemplateImageryProvider({
    url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',
    minimumLevel: 5,
    maximumLevel: 13,
    rectangle: Rectangle.fromDegrees(95, 4, 115, 20),
    credit: new Credit('Sentinel-2 cloudless by EOX (modified Copernicus Sentinel data 2016, 2017)', true),
  })

export function createCesiumEarth({
  parent,
  light,
  sats,
  clock: time,
  sharp,
}: {
  parent: HTMLElement | null
  light: boolean
  sats: Satellites | null
  clock: { shift: number; now: () => number }
  sharp: number
}) {
  ;(buildModuleUrl as unknown as { setBaseUrl: (url: string) => void }).setBaseUrl('/cesium/')
  const root = document.createElement('div')
  root.className = 'sx-cesium'
  const credits = document.createElement('div')
  credits.className = 'sx-credits'
  parent!.append(root, credits)

  const widget = new CesiumWidget(root, {
    baseLayer: new ImageryLayer(tiles('BlueMarble_ShadedRelief_Bathymetry', 'jpeg'), { nightAlpha: 0.3, brightness: 1.12, contrast: 1.08 }),
    terrainProvider: new EllipsoidTerrainProvider(),
    // no sky of its own: the stars, the Sun and the air around the globe are the three.js scene showing through
    skyBox: false,
    skyAtmosphere: false,
    useDefaultRenderLoop: false,
    useBrowserRecommendedResolution: false,
    contextOptions: { webgl: { alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' } },
    creditContainer: credits,
    shouldAnimate: true,
    scene3DOnly: true,
    msaaSamples: 1,
  })
  const { scene, camera, clock } = widget
  const FAST = Math.min(sharp, 1.25) // while the view moves; a still view is drawn at the screen's full resolution
  widget.resolutionScale = FAST
  scene.backgroundColor = new Color(0, 0, 0, 0)
  if (scene.sun) scene.sun.show = false
  if (scene.moon) scene.moon.show = false
  scene.fog.enabled = false
  // day and night follow the clock; the night side keeps some moonlight (more in light mode, for the dark text over it)
  scene.globe.enableLighting = true
  scene.globe.vertexShadowDarkness = light ? 0.55 : 0.3
  scene.globe.lambertDiffuseMultiplier = 1.15
  scene.globe.dynamicAtmosphereLighting = true
  scene.globe.dynamicAtmosphereLightingFromSun = true
  scene.globe.baseColor = Color.fromCssColorString(light ? '#7fa8c9' : '#04101f')
  scene.globe.nightFadeInDistance = 1
  scene.globe.nightFadeOutDistance = 0
  scene.globe.maximumScreenSpaceError = 1.6
  scene.screenSpaceCameraController.enableInputs = false
  const land = new ImageryLayer(sentinel(), { alpha: 0, brightness: 1.25, contrast: 1.08, saturation: 1.15 })
  scene.imageryLayers.add(land)
  const lights = new ImageryLayer(tiles('VIIRS_CityLights_2012', 'jpg'), {
    dayAlpha: 0,
    nightAlpha: 0.92,
    brightness: 1.45,
    contrast: 1.06,
    saturation: 0.62,
    gamma: 0.95,
  })
  if (!light) scene.imageryLayers.add(lights)

  // Cambodia: a glowing border, its rivers and the Tonle Sap; everything around it dims a little
  const flat = (ring: number[][], h: number) => Cartesian3.fromDegreesArrayHeights(ring.flatMap(([x, y]) => [x, y, h]))
  const gold = Color.fromCssColorString(light ? '#b8641a' : '#ffb86b')
  const lines = scene.primitives.add(new PolylineCollection())
  const glow: [material: Material, share: number][] = []
  const line = (ring: number[][], width: number, color: Color, power: number, share: number) => {
    const material = Material.fromType('PolylineGlow', { color, glowPower: power, taperPower: 1 })
    lines.add({ positions: flat(ring, 1500), width, material })
    glow.push([material, share])
  }
  cambodia.glow.forEach((r) => line(r, 18, gold.clone(), 0.12, 0.75)) // a smoother copy: the glow spikes on sharp corners
  cambodia.outline.forEach((r) => line(r, 3, Color.fromCssColorString(light ? '#7a3c08' : '#fff0d8'), 1, 0.95))
  cambodia.rivers.forEach((r) => line(r, 2.6, Color.fromCssColorString('#6fd0ff'), 1, 0.45))
  cambodia.lakes.forEach((r) => line(r, 3, Color.fromCssColorString('#8fdcff'), 1, 0.7))
  const shade = Material.fromType('Color', { color: Color.fromCssColorString(light ? '#e9eef8' : '#01030a').withAlpha(0) })
  scene.primitives.add(
    new Primitive({
      geometryInstances: new GeometryInstance({
        geometry: new PolygonGeometry({
          polygonHierarchy: new PolygonHierarchy(
            flat(
              [
                [92, 2],
                [118, 2],
                [118, 24],
                [92, 24],
              ],
              0,
            ),
            [new PolygonHierarchy(flat(cambodia.outline[0].slice().reverse(), 0))],
          ),
          height: 900,
          vertexFormat: EllipsoidSurfaceAppearance.VERTEX_FORMAT,
        }),
      }),
      appearance: new EllipsoidSurfaceAppearance({ material: shade, translucent: true, flat: true, aboveGround: true }),
      asynchronous: true,
    }),
  )
  // ---- Remote sensing: Terra passes from north to south and the country turns into what its instruments measured:
  // how green the plants are (NDVI), how hot the ground is, and near infrared. NASA GIBS, January-February 2025, cloud-free mosaic
  const BOX = [102.2, 9.8, 107.8, 14.8] // of the three maps stacked in the picture
  const PASS = 6.5 // seconds for one pass
  const ring = cambodia.outline[0]
  const sense = new Material({
    translucent: true,
    fabric: {
      uniforms: { image: sensedUrl, t: 0, k: 0, day: light ? 1 : 0 },
      source: `
        float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        vec3 map(float layer, vec2 q){ return texture(image, vec2(q.x, (2. - layer + clamp(q.y, .004, .996)) / 3.)).rgb; }
        czm_material czm_getMaterial(czm_materialInput m){
          czm_material o = czm_getDefaultMaterial(m); vec2 q = m.st; float pass = floor(t), f = fract(t) * 1.5 - .12; // a pause after each pass
          float s = (1. - q.y) + (q.x - .5) * .16, d = f - s; // d > 0: already scanned
          float was = mod(pass, 3.), now = mod(pass + 1., 3.);
          // fresh lines arrive in coarse pixels and sharpen
          float cells = mix(46., 900., smoothstep(.0, .16, d)); vec2 c = d < .16 ? (floor(q * cells) + .5) / cells : q;
          vec3 a = map(was, q), b = map(now, c); float lost = step(.0, d) * step(d, .10) * step(.80 + d * 2., rnd(floor(q * cells) + floor(t * 900.) * .13)); b *= 1. - lost * .8;
          vec3 col = d > 0. ? b : a; float edge = exp(-abs(d) * 210.), glow = exp(-max(d, 0.) * 26.) * step(0., d);
          vec2 g = abs(fract(q * vec2(5.6, 5.) * 1.) - .5); float grid = smoothstep(.494, .499, max(g.x, g.y));
          col *= mix(.62, 1., day); col += (vec3(.45, .95, 1.) * edge * 1.4 + vec3(.20, .75, .95) * glow * .30) * mix(1., .6, day); col = mix(col, vec3(.75, .97, 1.), grid * (.10 + .55 * exp(-abs(d) * 7.)));
          o.diffuse = col; o.emission = vec3(0.); o.alpha = k * (pass < .5 && d < 0. ? 0. : mix(.80, .86, day)) + edge * k * .2; return o; }`,
    },
  })
  const sensed = scene.primitives.add(
    new Primitive({
      geometryInstances: new GeometryInstance({
        geometry: new PolygonGeometry({
          polygonHierarchy: new PolygonHierarchy(flat(ring, 0)),
          height: 1100,
          granularity: 0.006,
          vertexFormat: EllipsoidSurfaceAppearance.VERTEX_FORMAT,
        }),
      }),
      appearance: new EllipsoidSurfaceAppearance({
        material: sense,
        translucent: true,
        flat: true,
        aboveGround: true,
        fragmentShaderSource: `in vec3 v_positionMC; in vec3 v_positionEC; in vec2 v_st;
        void main(){ czm_materialInput m; vec3 p = normalize(v_positionMC * czm_ellipsoidInverseRadii * czm_ellipsoidInverseRadii); // geodetic, like the map
          m.s = 0.; m.st = vec2((degrees(atan(p.y, p.x)) - ${BOX[0].toFixed(1)}) / ${(BOX[2] - BOX[0]).toFixed(1)}, (degrees(asin(p.z)) - ${BOX[1].toFixed(1)}) / ${(BOX[3] - BOX[1]).toFixed(1)}); m.str = vec3(m.st, 0.); m.normalEC = vec3(0., 0., 1.); m.tangentToEyeMatrix = mat3(1.); m.positionToEyeEC = -v_positionEC; m.height = 0.; m.slope = 0.; m.aspect = 0.;
          czm_material o = czm_getMaterial(m); out_FragColor = vec4(o.diffuse, o.alpha); }`,
      }),
      asynchronous: true,
    }),
  )
  // the satellite (a little drawing), and its fan of sight down to the line being scanned
  const craft = document.createElement('canvas')
  craft.width = craft.height = 128
  {
    const x = craft.getContext('2d')!
    x.translate(64, 64)
    x.rotate(-0.5)
    x.shadowColor = 'rgba(120, 225, 255, .9)'
    x.shadowBlur = 10
    x.fillStyle = '#d9b25c'
    x.fillRect(-13, -19, 26, 38)
    x.shadowBlur = 0
    x.fillStyle = '#f4ead2'
    x.fillRect(-13, -19, 26, 8)
    x.fillStyle = '#58606e'
    x.fillRect(-9, 8, 18, 12)
    x.fillStyle = '#bfc8d6'
    x.fillRect(13, -2, 8, 4)
    for (let i = 0; i < 4; i++) {
      x.fillStyle = i % 2 ? '#2b4fa8' : '#3560c4'
      x.fillRect(21 + i * 9, -13, 8, 26)
    }
    x.strokeStyle = '#a9c4ff'
    x.lineWidth = 1
    x.strokeRect(21, -13, 35, 26)
    x.beginPath()
    x.moveTo(21, 0)
    x.lineTo(56, 0)
    x.stroke()
    x.fillStyle = '#e8edf5'
    x.beginPath()
    x.ellipse(-18, 10, 6, 9, 0.5, 0, 7)
    x.fill()
  }
  const birds = scene.primitives.add(new BillboardCollection()),
    terra = birds.add({ image: craft, scale: 0.42, show: false } as unknown as Parameters<BillboardCollection['add']>[0])
  // its light: a sheet of fine rays down to the scan line (bright at the edges), a glowing strip where it meets the
  // ground, and packets of data flying back up
  const rays = scene.primitives.add(new PolylineCollection()),
    RAYS = 41,
    FOOT = 28
  const edgeRay = (i: number) => i === 0 || i === RAYS - 1
  const fan = Array.from({ length: RAYS }, (_, i) =>
    rays.add({
      positions: [new Cartesian3(1, 0, 0), new Cartesian3(2, 0, 0)],
      width: edgeRay(i) ? 2.2 : 1.4,
      material: Material.fromType('PolylineGlow', {
        color: Color.fromCssColorString(edgeRay(i) ? '#9ff0ff' : '#7fe6ff').withAlpha(0.3),
        glowPower: edgeRay(i) ? 0.4 : 0.2,
        taperPower: 1,
      }),
    }),
  )
  const footPts = Array.from({ length: FOOT }, () => new Cartesian3())
  const foot = rays.add({
    positions: footPts,
    width: 11,
    material: Material.fromType('PolylineGlow', {
      color: Color.fromCssColorString('#a8f4ff').withAlpha(0.8),
      glowPower: 0.3,
      taperPower: 1,
    }),
  })
  const packets = scene.primitives.add(new PointPrimitiveCollection())
  const PK = Array.from(
    { length: 10 },
    (_, i) =>
      ({
        x: Math.random(),
        ph: i / 10,
        p: packets.add({
          pixelSize: 4,
          color: Color.fromCssColorString('#d6fbff'),
          outlineColor: Color.fromCssColorString('#5fdcff').withAlpha(0.6),
          outlineWidth: 2,
          show: false,
        }),
      }) as { x: number; ph: number; p: PointPrimitive; last?: number },
  )
  const lowP = new Cartesian3()
  const started = performance.now()
  const sky = { lon: 105, lat: 12, r: 1.04, show: 0, map: 0, sensing: 0 } // for the labels (three.js side)
  let senseK = 0
  const scan = (z: number) => {
    const want = Math.max(0, (z - 0.55) / 0.45)
    senseK += (want - senseK) * 0.25
    if (want === 0 && senseK < 0.01) senseK = 0
    sensed.show = senseK > 0
    const t = (performance.now() - started) / 1000 / PASS,
      f = (t % 1) * 1.5 - 0.12,
      on = senseK > 0.05 && f > -0.06 && f < 1.08
    sense.uniforms.t = t
    sense.uniforms.k = senseK
    birds.show = rays.show = packets.show = on
    sky.show = on ? senseK : 0
    sky.map = (Math.floor(t) + (f > 0.5 ? 1 : 0)) % 3
    sky.sensing = senseK
    if (!on) return
    const lat = (x: number) => BOX[3] - (f - (x - 0.5) * 0.16) * (BOX[3] - BOX[1]),
      lon = (x: number) => BOX[0] + x * (BOX[2] - BOX[0])
    Object.assign(sky, { lon: 105.5 - f * 1.1, lat: lat(0.5) + 0.35 })
    const top = Cartesian3.fromDegrees(sky.lon, sky.lat, 250000)
    sky.r = 1 + 250000 / R
    terra.show = true
    terra.position = top
    const shimmer = 0.85 + 0.15 * Math.sin(performance.now() / 90)
    fan.forEach((l, i) => {
      const x = 0.03 + (i / (RAYS - 1)) * 0.94
      l.positions = [top, Cartesian3.fromDegrees(lon(x), lat(x), 2000)]
      l.material.uniforms.color.alpha = (edgeRay(i) ? 0.6 : light ? 0.1 : 0.065) * senseK * shimmer
    })
    for (let i = 0; i < FOOT; i++) {
      const x = 0.03 + (i / (FOOT - 1)) * 0.94
      Cartesian3.fromDegrees(lon(x), lat(x), 2600, undefined, footPts[i])
    }
    foot.positions = footPts
    foot.material.uniforms.color.alpha = (light ? 0.95 : 0.8) * senseK * shimmer
    const now = performance.now() / 1000
    for (const k of PK) {
      // up from the strip to the satellite, a new spot along it each time
      const a = (now * 0.9 + k.ph) % 1
      if (a < k.last!) k.x = 0.05 + Math.random() * 0.9
      k.last = a
      Cartesian3.fromDegrees(lon(k.x), lat(k.x), 3000, undefined, lowP)
      k.p.position = Cartesian3.lerp(lowP, top, a * a, k.p.position || new Cartesian3())
      k.p.show = true
      k.p.color = k.p.color.withAlpha(Math.sin(a * Math.PI) * senseK)
    }
  }
  let zoom = -1
  const focus = (z: number) => {
    if (Math.abs(z - zoom) < 0.004) return
    zoom = z
    land.alpha = z
    lights.nightAlpha = 0.92 - z * 0.12
    lines.show = z > 0.01
    glow.forEach(([m, share]) => {
      m.uniforms.color.alpha = share * z
    })
    shade.uniforms.color.alpha = (light ? 0.42 : 0.5) * z
  }
  focus(0)

  const points = scene.primitives.add(new PointPrimitiveCollection())
  const dots = sats
    ? sats.sats.map((s) =>
        points.add({
          color: Color.fromBytes((GROUPS[s.code] >> 16) & 255, (GROUPS[s.code] >> 8) & 255, GROUPS[s.code] & 255, 235),
          pixelSize: s.code === 'S' ? 6 : 2.4,
        }),
      )
    : []
  const tmp = new Cartesian3()

  let failed = false
  scene.renderError.addEventListener(() => {
    failed = true
  })
  let turn = 0
  let k = 0
  let first = 0
  const resize = () => widget.resize()

  return {
    canvas: widget.canvas,
    sky, // where the scanning satellite is, and which map it is making
    get ready() {
      return !failed && first > 0 && (scene.globe.tilesLoaded || performance.now() - first > 6000)
    },
    get loaded() {
      return scene.globe.tilesLoaded
    },
    get failed() {
      return failed
    },
    opacity(v: number) {
      if (Math.abs(v - k) < 0.002) return
      k = v
      root.style.opacity = credits.style.opacity = String(v)
    },
    /** Same view as the three.js camera (its world: Earth radius 1, x = 0°E, y = north, z = 90°W). */
    render(cam: PerspectiveCamera, still: boolean, close: number) {
      if (failed) return
      still ||= !!window.__filming // a film (scripts/films) is sharp all the way
      const scale = still ? sharp : FAST
      if (widget.resolutionScale !== scale) {
        widget.resolutionScale = scale
        scene.globe.maximumScreenSpaceError = still ? 1.15 : 1.6
      }
      focus(close)
      scan(close)
      const e = cam.matrixWorld.elements
      const set = (c: Cartesian3, x: number, y: number, z: number, s = 1) => {
        c.x = x * s
        c.y = -z * s
        c.z = y * s
        return c
      }
      set(camera.position, cam.position.x, cam.position.y, cam.position.z, R)
      set(camera.right, e[0], e[1], e[2])
      set(camera.up, e[4], e[5], e[6])
      set(camera.direction, -e[8], -e[9], -e[10])
      const v = (cam.fov * Math.PI) / 180
      if (!(camera.frustum instanceof PerspectiveFrustum)) return
      camera.frustum.aspectRatio = cam.aspect
      camera.frustum.fov = cam.aspect > 1 ? 2 * Math.atan(Math.tan(v / 2) * cam.aspect) : v // Cesium's fov is the longer side
      clock.currentTime = JulianDate.fromDate(new Date(time.now()))
      if (sats) {
        const now = Date.now()
        // a tenth of them each time: in real time they barely move between two frames
        for (let i = turn++ % 10; i < dots.length; i += 10) {
          if (!sats.ok[i]) {
            dots[i].show = false
            continue
          }
          const s = (now - sats.at[i]) / 1000,
            o = i * 3
          set(tmp, sats.pos[o] + sats.vel[o] * s, sats.pos[o + 1] + sats.vel[o + 1] * s, sats.pos[o + 2] + sats.vel[o + 2] * s, R)
          dots[i].position = tmp
        }
      }
      scene.render(clock.currentTime)
      first ||= performance.now()
    },
    resize,
    dispose() {
      widget.destroy()
      root.remove()
      credits.remove()
    },
  }
}
