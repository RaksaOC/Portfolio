// Deep Ocean: a dive from a sunlit reef to the hot springs on the sea floor.
import './theme.css'
import music from './music.m4a?url'
import cursor from './cursor'

import type { Look } from '../../models'
export default {
  id: 'deep-ocean',
  name: 'Deep Ocean',
  km: 'មហាសមុទ្រជ្រៅ',
  note: 'A dive from a sunlit reef to the hot springs on the sea floor',
  fonts: 'family=Lexend:wght@300;400;500;600;700', // Google Fonts query (Latin)
  kmFonts: { display: 'Kantumruy Pro', body: 'Kantumruy Pro' },
  sw: { dark: ['#020c18', '#2fd3e0', '#d9f3ff'], light: ['#e4f4fa', '#0b7f9a', '#062436'] }, // Settings swatches
  scene: {
    wire: { dark: 0x2fd3e0, light: 0x0b7f9a },
    gridOpacity: 0,
    speed: 0,
    globe: false,
    // the showcase (services/showcase.ts): [from, to (stops of the journey), seconds, pan left-right, pan up-down]
    tour: [
      [0, 0.09, 14, 0.22, 0.03],
      [0.1, 0.22, 14, -0.18],
      [0.24, 0.36, 14, 0.2],
      [0.38, 0.52, 14, -0.2],
      [0.54, 0.68, 14, 0.18],
      [0.7, 0.84, 14, -0.18],
      [0.88, 1, 15, 0.16],
    ],
    bare: true, // no wireframe props: the scene brings everything, and moves with the scroll itself
  },
  loadScene: () => import('./scene'),
  music: { src: music, title: 'Jellyfish in Space' },
  cursor,
} satisfies Look
