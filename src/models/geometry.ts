/** [x, y] on a page or a canvas. */
export type Vec2 = [x: number, y: number]
/** [x, y, z] in a 3D scene. */
export type Vec3 = [x: number, y: number, z: number]
export interface Size {
  width: number
  height: number
}
export interface Point {
  x: number
  y: number
}
/** From, to. */
export type Range = [from: number, to: number]
