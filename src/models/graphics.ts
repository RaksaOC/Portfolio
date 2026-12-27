export type GraphicsLevel = 'performance' | 'optimal' | 'quality'
export interface GraphicsPreset {
  refraction: boolean
  strength: number
  aberration: number
  blur: number
  edge: number
  thickness: number
  resolution: number
  /** 0 = as fast as the screen. */
  fps: number
  models: boolean
  lite: boolean
}
export interface GraphicsSettings {
  level: GraphicsLevel
  advanced: boolean
  custom: GraphicsPreset
}
