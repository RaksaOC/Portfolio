import type {
  BufferGeometry,
  Color,
  Group,
  Line,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Points,
  Scene,
  Sprite,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { LocalText } from './i18n'
import type { Look } from './theme'
import type { Range, Vec3 } from './geometry'

/** Work done on every frame: seconds since the last one, and since the start. */
export type FrameUpdate = (dt: number, t: number) => void

/** What a theme's scene is given to build itself with. */
export interface SceneContext {
  scene: Scene
  camera: PerspectiveCamera
  renderer: WebGLRenderer
  /** The pixel ratio in use, as a shared uniform. */
  px: { value: number }
  isDark: boolean
  /** Phones, small windows and the Performance setting. */
  mobile: boolean
  /** Whether 3D models may be loaded. */
  models: boolean
  speed: () => number
  look: Look
  /** The mouse's light and the things it can touch; null for themes without. */
  touch: Touch | null
  /** True once another theme was picked: stop building. */
  cancelled: () => boolean
}

/** A built scene, as the background runs it. */
export interface ThemeScene {
  update: FrameUpdate
  dispose: () => void
  /** Draws the frame itself, for passes of its own. */
  render?: () => void
  /** Gets something of its own ready while the loading screen is up. */
  warm?: (go: (u: number) => void) => Promise<void> | void
}
export type SceneBuilder = (ctx: SceneContext) => Promise<ThemeScene | undefined> | ThemeScene | undefined

/** The container a scene is put together in. */
export interface Decor {
  group: Group
  onUpdate: (fn: FrameUpdate) => void
  onDispose: (fn: () => void) => void
  api: ThemeScene
}

export interface ScatterBox {
  x: Range
  y: Range
  z: Range
}

/** A stop of a journey: where on the page it is reached, and where the camera stands and looks. */
export interface TrackStop {
  id: string
  at: [selector: string, through: number]
}
export interface CameraPoint {
  p: Vec3
  look: Vec3
  mp?: Vec3
  mlook?: Vec3
}
export interface CameraStop extends CameraPoint {
  via?: CameraPoint[]
}
export type JourneyStop = TrackStop & CameraStop

/** The eased place between the stops of a journey. */
export interface PageTrack {
  stops: TrackStop[]
  marks: number[]
  index: Record<string, number>
  /** 2.5 = half way from stop 2 to stop 3. */
  u: number
  /** A place to go to instead of the scroll's. */
  jump: number | null
  update: (dt: number) => number
}

export interface LabelText {
  name: LocalText
  text?: LocalText
}
/** Puts a label's 3D point in `out` and returns it, or null to hide it. */
export type LabelPlace = (out: Vector3, u: number) => Vector3 | null | undefined | false
export interface LabelBoard {
  add: (label: LabelText, stops: string[], where: LabelPlace) => void
  update: (dt: number) => void
  dispose: () => void
}

/** How a thing answers the mouse: it rises a little, or comes closer and can be turned. */
export type TouchKind = 'lift' | 'near'
export interface TouchOptions {
  radius?: number
  centre?: Vec3
  kind?: TouchKind
  react?: (h: number, thing: TouchThing) => void
  moved?: (centre: Vector3) => void
  lift?: number
  pull?: number
  keep?: number
}
export interface TouchThing extends Pick<TouchOptions, 'react' | 'moved' | 'lift' | 'keep'> {
  object: Object3D
  pivot: Group
  kind: TouchKind
  radius: number
  centre: Vector3
  pull: number
  base: number
  h: number
  vx: number
  vy: number
  ph: number
}
export interface TouchLight {
  color?: string | number | null
  power?: number
}
export interface Touch {
  add: (object: Object3D | null | undefined, options?: TouchOptions) => void
  light: (style: TouchLight) => void
}

/** A place on the way of someone walking, filled in on every frame. */
export interface WalkerPose {
  x: number
  y: number
  z: number
  r: number
  d: number
  walk: number
  lean?: number
}
export interface Walker {
  kind: number
  size?: number
  go: (t: number, out: WalkerPose) => void
}

/** Where one copy of a model stands. */
export interface CopyPlace {
  p: Vec3
  r?: number
  s?: number
  rx?: number
  rz?: number
  sy?: number
}

/** Where a plant stands: its width (s), height (sy), turn, colour and brightness (k). */
export interface PlantSpot {
  x: number
  y?: number
  z: number
  s: number
  sy?: number
  r?: number
  c?: string | number
  k?: number
}

/** What an object in a scene can be; each one says so with its own flag. */
interface NodeFlags {
  isMesh?: undefined
  isPoints?: undefined
  isLine?: undefined
  isSprite?: undefined
  isReflector?: boolean
  isWater?: boolean
}
type Kind<T, Flag extends keyof NodeFlags> = T & Omit<NodeFlags, Flag>
export type SceneMesh = Kind<Mesh<BufferGeometry, MeshStandardMaterial>, 'isMesh'>
/** Anything met while walking through a scene: check `isMesh` and the like before using what only that kind has. */
export type SceneNode =
  | SceneMesh
  | Kind<Points<BufferGeometry, Material>, 'isPoints'>
  | Kind<Line<BufferGeometry, Material>, 'isLine'>
  | Kind<Sprite, 'isSprite'>
  | (Object3D & NodeFlags & { material?: undefined; geometry?: undefined })

/** A material read by name, to find the pictures it holds. */
export type MaterialMaps = Material & Record<string, Texture | null | undefined>

/** A shader's numbers, colours and pictures. */
export interface Uniform<T> {
  value: T
}
/** The sky of a journey at one moment. */
export interface SkyState {
  top: Color
  low: Color
  glow: Color
  sun: Vector3
  size: number
  stars: number
  disc?: number
}
/** A picture or a drawing as a texture. */
export type { Texture }
