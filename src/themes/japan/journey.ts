// The journey through Japan: where everything stands, the stops of the flight and the sky at each.
import type { CameraPoint, JourneyStop } from '../../models'

// where everything is (1 unit ~ 1 m); Fuji stands far to the north (-z), seen from nearly everywhere
// the railway: from a platform past the end of Gion, through the mountain, into Tokyo. RAIL_Y is the top of the rails;
// TUN the two tunnel mouths; the train stands with its nose at PARK and stops at TERM, the end of the line in Shibuya
export const RAIL_Y = 0.75,
  TUN = [1676, 2192],
  PARK = TUN[0] - 24,
  TERM = 2578,
  CARS = 4,
  CAR = 25
export const PONDISLES = [
  [1060, -600, 5],
  [1150, -560, 3.6],
  [1180, -610, 2.6],
] // [x, z, size]
export const FUJI = [700, -4200],
  PAGODA: [number, number] = [-118, -700],
  INARI = [300, -500],
  CASTLE = [700, -660],
  KINKAKU = [1100, -650],
  ZEN = [1250, -525],
  GION = [1500, -420],
  RAIL_Z = -800,
  TORII = 110,
  SHIBUYA = [2600, -350],
  TOWER = [2900, -820],
  BAY = [2700, -1300]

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
    key: string
    keyI: number
    hemi: number
    ground: string
    night: number
  },
]

/** The stops, made fresh for each scene. */
export const journey = (): JourneyStop[] => [
  // `via`: points on the way to the next stop
  { id: 'lake', at: ['.welcome', 0], p: [60, 2.4, -40], look: [160, 110, -900], mp: [60, 2.8, -30], mlook: [160, 160, -900] },
  {
    id: 'pagoda',
    at: ['.hero', 0.5],
    p: [-150, 70, -556],
    look: [-112, 84, -716],
    mp: [-158, 74, -520],
    via: [
      { p: [60, 70, -470], look: [INARI[0], 10, INARI[1] - 40] },
      { p: [INARI[0] - 70, 22, INARI[1] + 47], look: [INARI[0], 6, INARI[1] + 30] },
      { p: [INARI[0] - 14, 4.2, INARI[1] + 46], look: [INARI[0], 4, INARI[1] + 10] },
      { p: [INARI[0], 2.6, INARI[1] + 40], look: [INARI[0], 3.5, INARI[1] - 20] },
      { p: [INARI[0], 2.4, INARI[1] + 22], look: [INARI[0], 3.2, INARI[1] - 40] },
    ],
  }, // in front of the hall, then straight through the big gate
  { id: 'inari', at: ['.about-section', 0.5], p: [INARI[0], 2.2, INARI[1] - 8], look: [INARI[0], 3.6, INARI[1] - 90], via: [] }, // through the whole tunnel: filled in once the land is known
  {
    id: 'castle',
    at: ['.skills', 0.25],
    p: [CASTLE[0] - 42, 7, CASTLE[1] + 104],
    look: [CASTLE[0], 32, CASTLE[1]],
    mp: [CASTLE[0] - 70, 24, CASTLE[1] + 190],
    via: [{ p: [880, 50, -460], look: [KINKAKU[0], 10, KINKAKU[1]] }],
  },
  {
    id: 'kinkaku',
    at: ['.skills', 0.75],
    p: [KINKAKU[0] - 10, 2.6, KINKAKU[1] + 58],
    look: [KINKAKU[0], 10, KINKAKU[1]],
    via: [
      { p: [1165, 24, -585], look: [ZEN[0], 0, ZEN[1] - 10] },
      { p: [ZEN[0] - 46, 12, ZEN[1] + 2], look: [ZEN[0] + 4, -0.5, ZEN[1] - 4] },
      { p: [ZEN[0] - 18, 5.4, ZEN[1] + 9], look: [ZEN[0] + 6, -0.5, ZEN[1] - 6] },
    ],
  }, // in from the side, well over the low wall: the garden stays ahead
  {
    id: 'zen',
    at: ['.projects', 0.12],
    p: [ZEN[0] - 4, 3.4, ZEN[1] + 13.5],
    look: [ZEN[0] + 2, -0.5, ZEN[1] - 6],
    via: [
      { p: [1266, 3.5, -511.5], look: [1300, 3.4, -506] },
      { p: [1292, 4.2, -500], look: [1300, 4, -460] },
      { p: [1300, 4.4, -455], look: [1312, 4.2, -400] },
      { p: [1316, 4.4, -392], look: [1370, 4.2, -376] },
      { p: [1370, 4.3, -377], look: [1440, 4, -376] },
      { p: [1445, 4.1, -377], look: [1500, 3.6, -385] },
      { p: [1490, 3.8, -381], look: [1501, 3.4, -430] },
      { p: [GION[0], 3.2, GION[1] + 22], look: [GION[0], 4, GION[1] - 100] },
    ],
  }, // sitting on the veranda; then out along it, low down a street of townhouses and straight into Gion's lane
  // on foot down the whole lane, round the pagoda at its end and onto the station platform behind it
  {
    id: 'gion',
    at: ['.projects', 0.42],
    p: [GION[0], 2, GION[1] - 12],
    look: [GION[0], 5, GION[1] - 200],
    via: [
      { p: [GION[0] - 0.5, 2, GION[1] - 120], look: [GION[0], 5, GION[1] - 300] },
      { p: [GION[0], 2, GION[1] - 230], look: [GION[0], 9, GION[1] - 330] },
      { p: [GION[0] + 1.5, 2.1, GION[1] - 300], look: [GION[0] + 14, 7, GION[1] - 345] },
      { p: [GION[0] + 15, 2.5, GION[1] - 336], look: [GION[0] + 50, 3, RAIL_Z + 4] },
    ],
  },
  // then behind the train, through the mountain and out among Tokyo's towers, off the train and down the avenue
  {
    id: 'train',
    at: ['.projects', 0.8],
    p: [GION[0] + 24, 2.9, RAIL_Z + 5],
    look: [TUN[0], 5, RAIL_Z - 1],
    via: [
      { p: [GION[0] + 36, RAIL_Y + 5.6, RAIL_Z + 2.4], look: [1640, 4.2, RAIL_Z] },
      ...[1600, 1700, 1850, 2000, 2150, 2260, 2380].map((x): CameraPoint => ({
        p: [x, RAIL_Y + 5.9, RAIL_Z + 1.6],
        look: [x + 90, 4.2, RAIL_Z - 0.4],
      })),
      { p: [2462, 12, RAIL_Z + 1.6], look: [2570, 14, RAIL_Z + 6] },
      { p: [2535, 21, RAIL_Z + 2], look: [2610, 22, -770] },
      { p: [2580, 27, -788], look: [SHIBUYA[0] + 6, 22, -720] },
      { p: [2598, 29.5, -760], look: [SHIBUYA[0], 16, -620] },
      { p: [SHIBUYA[0], 30, -715], look: [SHIBUYA[0], 10, -500] },
      { p: [SHIBUYA[0], 30, -640], look: [SHIBUYA[0], 6, -400] },
    ],
  },
  { id: 'shibuya', at: ['.experience', 0.22], p: [SHIBUYA[0], 26, SHIBUYA[1] - 80], look: [SHIBUYA[0], 0, SHIBUYA[1]] },
  {
    id: 'tower',
    at: ['.experience', 0.85],
    p: [TOWER[0] - 130, 130, TOWER[1] + 250],
    look: [TOWER[0], 175, TOWER[1]],
    mp: [TOWER[0] - 160, 140, TOWER[1] + 330],
  },
  { id: 'hanabi', at: ['.contact', 0.6], p: [BAY[0] - 40, 160, -420], look: [BAY[0], 250, BAY[1]], mp: [BAY[0] - 60, 170, -200] },
]

/** The sky and the light, by the stops' numbers. */
export const skyKeys = (I: Record<string, number>, light: boolean): SkyKey[] =>
  light
    ? [
        [
          0,
          {
            top: '#9fb8dc',
            low: '#ffd9dc',
            glow: '#ffcfb0',
            fog: '#efdade',
            sun: [0.55, 0.09, -1],
            size: 0.05,
            stars: 0,
            near: 200,
            far: 2400,
            key: '#ffd2b8',
            keyI: 1.7,
            hemi: 1.1,
            ground: '#93a07a',
            night: 0,
          },
        ],
        [
          I.inari,
          {
            top: '#8fc0e6',
            low: '#e9f1ea',
            glow: '#fff3d6',
            fog: '#dbe7dc',
            sun: [0.4, 0.75, 0.3],
            size: 0.03,
            stars: 0,
            near: 60,
            far: 1400,
            key: '#fff4dc',
            keyI: 2.1,
            hemi: 1.2,
            ground: '#8f9e70',
            night: 0,
          },
        ],
        [
          I.castle,
          {
            top: '#78b2e8',
            low: '#e6eef6',
            glow: '#fff6dc',
            fog: '#d9e4ee',
            sun: [-0.3, 0.7, 0.4],
            size: 0.03,
            stars: 0,
            near: 200,
            far: 2600,
            key: '#fff6e2',
            keyI: 2.2,
            hemi: 1.2,
            ground: '#98a37a',
            night: 0,
          },
        ],
        [
          I.zen,
          {
            top: '#a9b9d8',
            low: '#ffe2c4',
            glow: '#ffc98a',
            fog: '#f1e0cc',
            sun: [-0.8, 0.22, -0.6],
            size: 0.045,
            stars: 0,
            near: 120,
            far: 2000,
            key: '#ffd8a8',
            keyI: 1.9,
            hemi: 1.1,
            ground: '#a39a74',
            night: 0,
          },
        ],
        [
          I.gion,
          {
            top: '#8c93c8',
            low: '#ffc6b4',
            glow: '#ff9c7a',
            fog: '#dcc6d0',
            sun: [0.2, 0.06, -1],
            size: 0.05,
            stars: 0,
            near: 80,
            far: 1600,
            key: '#ffb894',
            keyI: 1.4,
            hemi: 1.0,
            ground: '#8f8a78',
            night: 0.35,
          },
        ],
        [
          I.train,
          {
            top: '#7f86c0',
            low: '#ffb48c',
            glow: '#ff8a52',
            fog: '#e0bcb0',
            sun: [-0.55, 0.05, -1],
            size: 0.06,
            stars: 0,
            near: 200,
            far: 2600,
            key: '#ffa878',
            keyI: 1.4,
            hemi: 0.95,
            ground: '#8a8270',
            night: 0.45,
          },
        ],
        [
          I.shibuya,
          {
            top: '#4a5590',
            low: '#b6a6d6',
            glow: '#d98ab8',
            fog: '#9e96c0',
            sun: [0.3, -0.2, -1],
            size: 0.02,
            stars: 0.1,
            near: 120,
            far: 1800,
            key: '#c6c8f0',
            keyI: 0.9,
            hemi: 0.9,
            ground: '#6d6a86',
            night: 0.8,
          },
        ],
        [
          I.hanabi,
          {
            top: '#3a4580',
            low: '#8e88c0',
            glow: '#b07ab0',
            fog: '#7e78aa',
            sun: [0.3, -0.2, -1],
            size: 0.02,
            stars: 0.3,
            near: 200,
            far: 3200,
            key: '#b0b8e8',
            keyI: 0.8,
            hemi: 0.8,
            ground: '#5d5a76',
            night: 0.9,
          },
        ],
      ]
    : [
        [
          0,
          {
            top: '#141a33',
            low: '#8a4a58',
            glow: '#ff9a80',
            fog: '#3a2836',
            sun: [0.55, 0.08, -1],
            size: 0.05,
            stars: 0.4,
            near: 240,
            far: 2600,
            key: '#ff9e86',
            keyI: 1.1,
            hemi: 0.3,
            ground: '#14140f',
            night: 0.15,
          },
        ],
        [
          I.pagoda,
          {
            top: '#1e2f4c',
            low: '#7a5a64',
            glow: '#ffc39a',
            fog: '#3a3440',
            sun: [0.4, 0.25, -1],
            size: 0.045,
            stars: 0,
            near: 200,
            far: 2400,
            key: '#ffc8a2',
            keyI: 1.5,
            hemi: 0.4,
            ground: '#16180f',
            night: 0.05,
          },
        ],
        [
          I.inari,
          {
            top: '#1a2c2a',
            low: '#36483c',
            glow: '#d9e0a0',
            fog: '#1c2822',
            sun: [0.4, 0.8, 0.3],
            size: 0.02,
            stars: 0,
            near: 40,
            far: 900,
            key: '#e6e8c0',
            keyI: 1.6,
            hemi: 0.45,
            ground: '#10150d',
            night: 0,
          },
        ],
        [
          I.castle,
          {
            top: '#1d3550',
            low: '#4a5a6a',
            glow: '#ffe2b0',
            fog: '#2a3440',
            sun: [-0.3, 0.7, 0.4],
            size: 0.03,
            stars: 0,
            near: 200,
            far: 2600,
            key: '#ffeacc',
            keyI: 1.9,
            hemi: 0.45,
            ground: '#151a10',
            night: 0,
          },
        ],
        [
          I.zen,
          {
            top: '#26283e',
            low: '#7a4a32',
            glow: '#ff9a4a',
            fog: '#3a2a24',
            sun: [-0.8, 0.18, -0.6],
            size: 0.045,
            stars: 0,
            near: 120,
            far: 1900,
            key: '#ffb070',
            keyI: 1.7,
            hemi: 0.4,
            ground: '#17130c',
            night: 0.1,
          },
        ],
        [
          I.gion,
          {
            top: '#151634',
            low: '#5a2c48',
            glow: '#e06a6a',
            fog: '#24182c',
            sun: [0.2, 0.03, -1],
            size: 0.05,
            stars: 0.3,
            near: 60,
            far: 1300,
            key: '#e8907a',
            keyI: 0.9,
            hemi: 0.32,
            ground: '#100c10',
            night: 0.75,
          },
        ],
        [
          I.train,
          {
            top: '#1a1636',
            low: '#7a3426',
            glow: '#ff7a3a',
            fog: '#2e1c22',
            sun: [-0.55, 0.04, -1],
            size: 0.06,
            stars: 0.2,
            near: 200,
            far: 2600,
            key: '#ff8a52',
            keyI: 1.1,
            hemi: 0.32,
            ground: '#120d0c',
            night: 0.7,
          },
        ],
        [
          I.shibuya,
          {
            top: '#05060f',
            low: '#1a1430',
            glow: '#6a3a8a',
            fog: '#120e22',
            sun: [0.3, -0.3, -1],
            size: 0.02,
            stars: 0.5,
            near: 140,
            far: 1800,
            key: '#6a70b0',
            keyI: 0.5,
            hemi: 0.3,
            ground: '#08070c',
            night: 1,
          },
        ],
        [
          I.hanabi,
          {
            top: '#04050c',
            low: '#120e22',
            glow: '#3a2a5a',
            fog: '#0c0a18',
            sun: [0.3, -0.3, -1],
            size: 0.02,
            stars: 1,
            near: 300,
            far: 3200,
            key: '#5a6090',
            keyI: 0.45,
            hemi: 0.28,
            ground: '#060508',
            night: 1,
          },
        ],
      ]
