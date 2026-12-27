// Interstellar: a flight from the edge of the Earth to a black hole, with the missions that are out there now.
import './theme.css'
import music from './music.m4a?url'
import cursor from './cursor'

import type { Look } from '../../models'
export default {
  id: 'interstellar',
  name: 'Interstellar',
  km: 'អន្តរតារា',
  note: 'From the edge of the Earth to a black hole, past the missions flying now',
  fonts: 'family=Michroma&family=Space+Grotesk:wght@400;500;600;700', // Google Fonts query (Latin)
  kmFonts: { display: 'Kantumruy Pro', body: 'Kantumruy Pro' },
  sw: { dark: ['#03050c', '#ffb86b', '#eaf1ff'], light: ['#e9eef8', '#b8641a', '#101a33'] }, // Settings swatches
  scene: {
    wire: { dark: 0x7fa6ff, light: 0x3a5f95 },
    gridOpacity: 0,
    speed: 0,
    globe: false,
    // the showcase (services/showcase.ts): [from, to (stops of the journey), seconds, pan left-right, pan up-down]
    tour: [
      [0, 0.16, 13],
      [0.86, 1.06, 12],
      [1.84, 2.06, 12],
      [2.55, 3.02, 24],
      [4.84, 5.07, 13, 0.16],
      [5.84, 6.06, 12, -0.14],
      [7.84, 8.06, 11, -0.16],
      [8.84, 9.07, 12, 0.16],
      [9.86, 10.06, 11, -0.16],
      [10.84, 11.07, 13, 0.16],
      [11.82, 12.07, 13, -0.16],
      [13.85, 14.06, 12, -0.16],
      [15.86, 16.06, 11, -0.12],
      [16.8, 17.07, 14, 0.06],
      [17.76, 18, 15, 0.08],
    ],
    bare: true, // no wireframe props: the scene brings everything, and flies the camera itself
  },
  loadScene: () => import('./scene'),
  // six minutes of the piece, joined into a loop
  music: {
    src: music,
    title: 'Tranquility Base',
    credit: { artist: 'Kevin MacLeod', href: 'https://incompetech.com', note: 'Kevin MacLeod (incompetech.com) · CC BY 4.0 · shortened' },
  },
  cursor,
} satisfies Look
