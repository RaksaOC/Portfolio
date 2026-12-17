// The showcase camera. While `u` is a number the scene of a Living World flies to that place of its journey instead of
// following the scroll; `yaw` and `pitch` turn the head for a pan. Read by themes/shared/scene/journey.js and the scenes,
// driven by core/showcase.js.
export const tour = { u: null, yaw: 0, pitch: 0 }
/** Turn a camera by the current pan. Call after it has been pointed. */
export const pan = (camera) => { if (tour.u !== null) { camera.rotateY(tour.yaw); camera.rotateX(tour.pitch) } }
