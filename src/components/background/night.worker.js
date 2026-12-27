// Draws the loading screen's sky off the main thread (night.js)
import { createNight } from './night'

let night
onmessage = ({ data: [what, ...args] }) => {
  if (what === 'start') night = createNight(...args)
  else night[what](...args)
}
