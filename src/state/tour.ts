// The showcase camera. While `u` is a number the scene of a Living World flies to that place of its journey instead of
// following the scroll; `yaw` and `pitch` turn the head for a pan. Read by themes/shared/scene/journey.ts and the scenes,
// driven by services/showcase.ts.
import type { Object3D } from 'three'

export const tour: { u: number | null; yaw: number; pitch: number } = { u: null, yaw: 0, pitch: 0 }
/** Turn a camera by the current pan. Call after it has been pointed. */
export const pan = (camera: Object3D) => {
  if (tour.u !== null) {
    camera.rotateY(tour.yaw)
    camera.rotateX(tour.pitch)
  }
}
