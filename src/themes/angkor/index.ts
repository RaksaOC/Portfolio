// Angkor: a walk through the old capital, from dawn at Angkor Wat to the city under the forest.
import './theme.css'
import music from './music.m4a?url'
import cursor from './cursor'

import type { Look } from '../../models'
export default {
  id: 'angkor',
  name: 'Angkor',
  km: 'អង្គរ',
  note: 'A walk through the old capital, from dawn at Angkor Wat to the city under the forest',
  fonts: 'family=Marcellus&family=Marcellus+SC', // Google Fonts query (Latin)
  kmFonts: { display: 'Angkor', body: 'Battambang' },
  sw: { dark: ['#0c1414', '#e9b44c', '#f4e9d4'], light: ['#f3ead8', '#a8731a', '#1f2a26'] }, // Settings swatches
  scene: {
    wire: { dark: 0xe9b44c, light: 0xa8731a },
    gridOpacity: 0,
    speed: 0,
    globe: false,
    // the showcase (services/showcase.ts): [from, to (stops of the journey), seconds, pan left-right, pan up-down]
    tour: [
      [0, 0.5, 13, 0.1],
      [0.95, 1.4, 12, -0.06],
      [1.86, 2.25, 13, 0.14],
      [3.35, 4.05, 14],
      [4.55, 5.25, 14, 0.05],
      [5.72, 6.1, 12, 0.1],
      [6.86, 7.04, 12, 0.16],
      [7.86, 8.1, 12, 0.14],
      [8.9, 9.06, 10, 0.1],
      [9.86, 10.4, 13, 0.12],
      [11.86, 12.1, 12, 0.14],
      [12.84, 13.05, 12, 0.1],
      [14.55, 15, 12],
    ],
    bare: true, // the scene brings everything and moves the camera with the scroll
  },
  loadScene: () => import('./scene'),
  music: {
    src: music,
    title: 'Khmer Traditional Music',
    // a Khmer traditional piece supplied by the site owner: exact title, performer and licence not recorded yet
    credit: { artist: '', href: '', note: '' },
  },
  cursor,
} satisfies Look
