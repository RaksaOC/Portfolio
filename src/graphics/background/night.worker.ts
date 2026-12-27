// Draws the loading screen's sky off the main thread (night.ts)
import { createNight, type Night, type NightCall } from './night'

let night: Night
onmessage = ({ data }: MessageEvent<NightCall>) => {
  if (data[0] === 'start') night = createNight(data[1], data[2])
  else if (data[0] === 'size') night.size(data[1], data[2], data[3])
  else night.show(data[1], data[2])
}
