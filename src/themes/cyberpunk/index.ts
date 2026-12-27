// Cyberpunk: one night in a neon city, from the bay to the rooftops at sunrise.
import './theme.css'
import music from './music.m4a?url'
import cursor from './cursor'

import type { Look } from '../../models'
export default {
  id: 'cyberpunk',
  name: 'Cyberpunk',
  km: 'សាយប៊ឺផាំង',
  note: 'One night in a neon city, from the bay to the rooftops at sunrise',
  fonts: 'family=Chakra+Petch:wght@400;500;600;700', // Google Fonts query (Latin)
  kmFonts: { display: 'Koulen', body: 'Kantumruy Pro' },
  sw: { dark: ['#0a0612', '#ff2bd6', '#00f0ff'], light: ['#f3ecff', '#b3008f', '#007c8a'] }, // Settings swatches
  scene: {
    wire: { dark: 0xff2bd6, light: 0xb3008f },
    gridOpacity: 0,
    speed: 0,
    globe: false,
    maxRatio: 1.25, // the neon glow works on every pixel, and a wet night hides the difference
    // the showcase (services/showcase.ts): [from, to (stops of the journey), seconds, pan left-right, pan up-down]
    tour: [
      [0, 0.6, 13, 0.08],
      [1.45, 2.05, 13],
      [2.05, 3.0, 14, 0.06],
      [3.3, 4.35, 14],
      [5.1, 6.0, 13, 0.08],
      [6.82, 7.08, 11, 0.12],
      [7.7, 8.25, 13, 0.05],
      [8.86, 9.06, 11, 0.14],
      [10.75, 12.4, 14],
      [13.7, 14.75, 16, 0.1],
      [15.5, 16, 14, 0.06],
    ],
    bare: true, // the scene brings everything and moves the camera with the scroll
  },
  loadScene: () => import('./scene'),
  music: { src: music, title: 'Ethernight Club' },
  cursor,
} satisfies Look
