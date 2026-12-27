import type { Locale } from './i18n'
import type { SceneBuilder } from './scene'

/** Light or dark: every theme has both. */
export type ThemeMode = 'light' | 'dark'
/** [background, accent, text] */
export type Swatch = [background: string, accent: string, text: string]
export type ByMode<T> = Record<ThemeMode, T>

/** The palette a cursor is drawn in: accent, light, dark. */
export interface CursorColors {
  a: string
  l: string
  d: string
}
/** A cursor as SVG in a 32 x 32 box, with its hotspot. */
export interface CursorShape {
  svg: string
  x: number
  y: number
  defs?: string
}
export type CursorDraw = (colors: CursorColors) => CursorShape
/** A theme's own cursors: an arrow, a pointer, and any other CSS cursor by name. */
export type CursorSet = { arrow?: CursorDraw; pointer?: CursorDraw } & Partial<Record<string, CursorDraw>>

/** One shot of the showcase: from and to are stops of the journey. */
export type TourShot = [from: number, to: number, seconds: number, yaw?: number, pitch?: number]
/** What the shared scene draws for themes without one of their own. */
export type AmbientKind = 'bokeh' | 'shapes' | 'blocks' | 'orbits' | 'bars' | 'code' | 'embers'

export interface LookScene {
  /** Colour of the wireframes and the grid. */
  wire: ByMode<number>
  gridOpacity: number
  speed: number
  globe?: boolean
  /** The scene brings everything itself and flies the camera. */
  bare?: boolean
  ambient?: AmbientKind
  tour?: TourShot[]
  /** Highest pixel ratio it is drawn at. */
  maxRatio?: number
}

export interface MusicTrack {
  src: string
  title: string
  /** Drawn to the music by the scene. */
  visual?: boolean
  credit?: { artist: string; href: string; note: string }
}

/** A theme: a full visual identity picked in Settings. */
export interface Look {
  /** The folder's name; empty for Monochrome, the original. */
  id: string
  name: string
  /** Its Khmer name. */
  km?: string
  note: string
  /** Google Fonts query for the Latin fonts. */
  fonts?: string
  kmFonts: { display: string; body: string }
  sw: ByMode<Swatch>
  scene: LookScene
  loadScene?: () => Promise<{ default: SceneBuilder }>
  music: MusicTrack
  cursor?: CursorSet
}

/** One family of a theme's Google Fonts query. */
export interface FontFamily {
  spec: string
  name: string
}

/** The page starting afresh in a theme that was just picked. */
export interface Arrival {
  look: string
  place?: PagePlace
  chat: boolean
}
/** Where the page is scrolled to: a section, and how far through it. */
export interface PagePlace {
  id: string
  k: number
}

export type { Locale }
