// Japan: a journey from Fuji at dawn through temples, castles and gardens to Tokyo's neon and fireworks.
import './theme.css'
import music from '../gallery/music.m4a?url' // no track of its own yet
import cursor from './cursor'

import type { Look } from '../../models'
export default {
  id: 'japan',
  name: 'Japan',
  km: 'ជប៉ុន',
  note: 'From Mount Fuji at dawn through temples, castles and gardens to Tokyo at night',
  fonts: 'family=Shippori+Mincho:wght@500;700&family=Zen+Kaku+Gothic+New:wght@400;500;700', // Google Fonts query (Latin)
  kmFonts: { display: 'Noto Serif Khmer', body: 'Hanuman' },
  sw: { dark: ['#140f26', '#ff5d73', '#f7eaf3'], light: ['#f8eef3', '#c62f45', '#2a1733'] }, // Settings swatches
  scene: {
    wire: { dark: 0xb79cff, light: 0x6a4fb8 },
    gridOpacity: 0,
    speed: 0,
    globe: false, // hide the welcome-screen wire globe
    // the showcase (services/showcase.ts): [from, to (stops of the journey), seconds, pan left-right, pan up-down]
    tour: [
      [0, 0.4, 13, 0.08],
      [0.9, 1.3, 12, -0.06],
      [1.9, 2.3, 12, 0.1],
      [2.85, 3.25, 13],
      [3.85, 4.3, 12, 0.08],
      [4.9, 5.2, 11, 0.1],
      [5.85, 6.3, 13, 0.05],
      [6.85, 7.25, 12, 0.12],
      [7.85, 8.3, 13, 0.08],
      [8.85, 9.3, 13],
      [9.8, 10, 14, 0.06],
    ],
    bare: true, // the scene brings everything and moves the camera with the scroll
  },
  loadScene: () => import('./scene'),
  music: { src: music, title: 'Dreamer' },
  cursor,
} satisfies Look
