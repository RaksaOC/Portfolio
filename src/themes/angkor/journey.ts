// The walk through Angkor: where everything stands, its stops and the sky at each.
import type { JourneyStop } from '../../models'

// where everything is (1 unit ~ 1 m)
export const GATE = [-300, -520],
  BAYON = [-300, -860],
  PROHM = [90, -900],
  ROAD = [400, -770],
  LAKE = [780, -520],
  BARAY = [1080, -120]

/** The sky and the light at a stop; anything left out is as at the stop before. */
type SkyKey = [
  stop: number,
  look: {
    top: string
    low: string
    glow: string
    fog: string
    sun: number[]
    size: number
    stars: number
    near: number
    far: number
    disc?: number
    key: string
    keyI: number
    hemi: number
    ground: string
    night?: number
  },
]

/** The stops, made fresh for each scene. */
export const journey = (): JourneyStop[] => [
  { id: 'pond', at: ['.welcome', 0], p: [-46, 4.2, 352], look: [14, 42, 0], mp: [-46, 4.6, 356], mlook: [8, 64, 0] },
  { id: 'causeway', at: ['.hero', 0.5], p: [0, 10, 262], look: [0, 44, 0], mp: [0, 12, 330], mlook: [0, 62, 0] },
  { id: 'towers', at: ['.about-section', 0.5], p: [74, 84, 74], look: [-8, 66, -42], mp: [96, 96, 120], mlook: [0, 62, -40] },
  {
    id: 'forest',
    at: ['.skills', 0.04],
    p: [-40, 118, -170],
    look: [-240, 34, -500],
    via: [
      { p: [-212, 66, -226], look: [-294, 18, -470] },
      { p: [-290, 24, -322], look: [-299, 15, -510] },
    ],
  },
  {
    id: 'gate',
    at: ['.skills', 0.46],
    p: [GATE[0] + 2.6, 7, GATE[1] + 150],
    look: [GATE[0], 17, GATE[1]],
    mp: [GATE[0] + 2, 8, GATE[1] + 170],
  },
  {
    id: 'devas',
    at: ['.skills', 0.92],
    p: [GATE[0] + 2.4, 5.6, GATE[1] + 62],
    look: [GATE[0] - 12, 9, GATE[1] + 20],
    mlook: [GATE[0] - 6, 12, GATE[1]],
    via: [
      { p: [GATE[0], 6, GATE[1] + 22], look: [GATE[0], 7.5, GATE[1] - 40] },
      { p: [GATE[0], 6.2, GATE[1] - 18], look: [GATE[0] + 2, 13, GATE[1] - 90] },
      { p: [GATE[0] + 26, 34, GATE[1] - 96], look: [BAYON[0], 30, BAYON[1]] },
    ],
  },
  { id: 'faces', at: ['.projects', 0.08], p: [BAYON[0] + 62, 20, BAYON[1] + 104], look: [BAYON[0] - 4, 27, BAYON[1] - 6] },
  {
    id: 'smile',
    at: ['.projects', 0.22],
    p: [BAYON[0] - 4, 22.5, BAYON[1] + 56],
    look: [BAYON[0] + 3, 24, BAYON[1] + 28],
    via: [
      { p: [BAYON[0] + 12, 60, BAYON[1] + 92], look: [BAYON[0] + 110, 26, BAYON[1] + 10] },
      { p: [-120, 60, -836], look: [40, 16, -890] },
      { p: [18, 34, -836], look: [PROHM[0] + 2, 12, PROHM[1] - 8] },
    ],
  },
  { id: 'roots', at: ['.projects', 0.38], p: [PROHM[0] - 25, 5, PROHM[1] + 42], look: [PROHM[0] + 6, 13, PROHM[1] - 8] },
  {
    id: 'shrine',
    at: ['.projects', 0.52],
    p: [PROHM[0] + 30, 5, PROHM[1] + 40],
    look: [PROHM[0] + 46, 7.2, PROHM[1] + 10],
    via: [
      { p: [166, 48, -822], look: [290, 20, -790] },
      { p: [318, 44, -742], look: [ROAD[0], 8, ROAD[1] - 10] },
    ],
  },
  { id: 'king', at: ['.projects', 0.68], p: [ROAD[0] - 34, 6, ROAD[1] + 44], look: [ROAD[0] + 6, 7, ROAD[1] - 6] },
  {
    id: 'march',
    at: ['.projects', 0.8],
    p: [ROAD[0] + 40, 4.2, ROAD[1] + 30],
    look: [ROAD[0] + 4, 8, ROAD[1] - 14],
    via: [
      { p: [520, 46, -676], look: [660, 18, -560] },
      { p: [668, 40, -510], look: [LAKE[0], 5, LAKE[1]] },
    ],
  },
  { id: 'battle', at: ['.projects', 0.97], p: [LAKE[0] - 44, 7, LAKE[1] + 52], look: [LAKE[0] + 8, 4, LAKE[1] - 10] },
  { id: 'baray', at: ['.experience', 0.4], p: [BARAY[0] - 60, 11, BARAY[1] + 110], look: [BARAY[0] + 20, 12, BARAY[1] - 60] },
  { id: 'home', at: ['.experience', 0.98], p: [560, 320, 470], look: [60, 10, 20] },
  { id: 'lidar', at: ['.contact', 0.6], p: [70, 250, 372], look: [0, 18, -10], mp: [40, 560, 560] },
]

/** The sky and the light, by the stops' numbers. */
export const skyKeys = (I: Record<string, number>, light: boolean): SkyKey[] =>
  light
    ? [
        [
          0,
          {
            top: '#9cc3d6',
            low: '#ffe9c4',
            glow: '#ffcf86',
            fog: '#f3e3c8',
            sun: [0.06, 0.1, -1],
            size: 0.045,
            stars: 0,
            near: 120,
            far: 900,
            key: '#ffe2b0',
            keyI: 1.92,
            hemi: 1.06,
            ground: '#8f8a66',
          },
        ],
        [
          I.forest,
          {
            top: '#a9d0dd',
            low: '#eef3e2',
            glow: '#fff0c8',
            fog: '#e6ecd9',
            sun: [0.5, 0.6, 0.4],
            size: 0.03,
            stars: 0,
            near: 60,
            far: 620,
            key: '#fff4d8',
            keyI: 2.07,
            hemi: 1.18,
            ground: '#8f9468',
          },
        ],
        [
          I.roots,
          {
            top: '#b7d6cf',
            low: '#e7efdc',
            glow: '#f6f3c8',
            fog: '#dfe9d3',
            sun: [-0.3, 0.8, 0.3],
            size: 0.02,
            stars: 0,
            near: 24,
            far: 260,
            key: '#f7f6d4',
            keyI: 1.78,
            hemi: 1.23,
            ground: '#7f8f5e',
          },
        ],
        [
          I.king,
          {
            top: '#b8c4d8',
            low: '#ffe0bd',
            glow: '#ffb877',
            fog: '#f4dfc6',
            sun: [-0.6, 0.16, -1],
            size: 0.05,
            stars: 0,
            near: 60,
            far: 420,
            key: '#ffd9a6',
            keyI: 1.92,
            hemi: 1.12,
            ground: '#a38b62',
          },
        ],
        [
          I.baray,
          {
            top: '#a8b6d8',
            low: '#f6dfe0',
            glow: '#ffc9a6',
            fog: '#ecdfe2',
            sun: [0.3, 0.12, -1],
            size: 0.05,
            stars: 0,
            near: 90,
            far: 900,
            key: '#ffe0cc',
            keyI: 1.48,
            hemi: 1.23,
            ground: '#8f8f86',
          },
        ],
        [
          I.lidar,
          {
            top: '#e6dcc6',
            low: '#f3ead8',
            glow: '#fff3d6',
            fog: '#f3ead8',
            sun: [0.3, 0.7, 0.4],
            size: 0.01,
            stars: 0,
            near: 420,
            far: 1500,
            key: '#fff3d6',
            keyI: 1.63,
            hemi: 1.34,
            ground: '#b7ab8a',
          },
        ],
      ]
    : [
        [
          0,
          {
            top: '#0a1424',
            low: '#6b3122',
            glow: '#ff9d48',
            fog: '#241819',
            sun: [0.105, 0.235, -1],
            size: 0.052,
            stars: 0.5,
            near: 150,
            far: 1100,
            key: '#ff9a55',
            keyI: 0.7,
            hemi: 0.22,
            ground: '#0d0c0b',
          },
        ],
        [
          I.causeway,
          {
            top: '#0f1f30',
            low: '#62402a',
            glow: '#ffb767',
            fog: '#33271f',
            sun: [-0.44, 0.42, -1],
            size: 0.045,
            stars: 0,
            near: 130,
            far: 980,
            key: '#ffb573',
            keyI: 1.5,
            hemi: 0.34,
            ground: '#14120d',
          },
        ],
        [
          I.forest,
          {
            top: '#1d3644',
            low: '#4a5a4c',
            glow: '#ffdb98',
            fog: '#26342e',
            sun: [0.55, 0.42, 0.5],
            size: 0.03,
            stars: 0,
            near: 70,
            far: 640,
            key: '#ffd79a',
            keyI: 1.9,
            hemi: 0.5,
            ground: '#141b10',
          },
        ],
        [
          I.faces,
          {
            top: '#1a3138',
            low: '#31433a',
            glow: '#ffd08c',
            fog: '#1c2924',
            sun: [1.3, 0.42, 0.1],
            size: 0.03,
            stars: 0,
            near: 60,
            far: 420,
            key: '#ffcd90',
            keyI: 2.1,
            hemi: 0.4,
            ground: '#161d12',
          },
        ],
        [
          I.roots,
          {
            top: '#0d1f1c',
            low: '#1c2c24',
            glow: '#c9d49a',
            fog: '#111d18',
            sun: [-0.35, 0.9, 0.25],
            size: 0.01,
            stars: 0,
            near: 22,
            far: 210,
            key: '#e6e6b0',
            keyI: 1.4,
            hemi: 0.4,
            ground: '#0d130d',
          },
        ],
        [
          I.king,
          {
            top: '#131327',
            low: '#5c281f',
            glow: '#e8703a',
            fog: '#21151a',
            sun: [-0.55, 0.06, -1],
            size: 0.04,
            stars: 0.35,
            near: 46,
            far: 380,
            key: '#ff9a58',
            keyI: 1.5,
            hemi: 0.4,
            ground: '#17100c',
          },
        ],
        [
          I.battle,
          {
            top: '#060c18',
            low: '#131e2e',
            glow: '#54708f',
            fog: '#0c1420',
            sun: [0.28, 0.3, -1],
            size: 0.024,
            stars: 0.9,
            near: 50,
            far: 420,
            key: '#a9c6ee',
            keyI: 1.2,
            hemi: 0.34,
            ground: '#070b10',
          },
        ],
        [
          I.baray,
          {
            top: '#040913',
            low: '#111a2a',
            glow: '#8a8468',
            fog: '#0b111c',
            sun: [0.22, 0.24, -1],
            size: 0.03,
            stars: 1.3,
            near: 80,
            far: 800,
            key: '#c9d6ee',
            keyI: 1.0,
            hemi: 0.36,
            ground: '#070b10',
          },
        ],
        [
          I.lidar,
          {
            top: '#05090c',
            low: '#0c1414',
            glow: '#1c2a26',
            fog: '#0c1414',
            sun: [0.3, 0.8, 0.4],
            size: 0.001,
            stars: 0.5,
            near: 420,
            far: 1500,
            key: '#3c5048',
            keyI: 0.5,
            hemi: 0.16,
            ground: '#060a09',
          },
        ],
      ]
