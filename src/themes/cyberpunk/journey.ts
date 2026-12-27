// The ride through the city: its grid, the stops and the sky at each.
import type { CameraStop, TrackStop } from '../../models'

export const BLOCK = 64 // the grid: streets run between multiples of it, the avenue along x = 0
export const RAIL_Z = -224,
  RIDE_Z = -736,
  ROOF = [41, 164, -576],
  LEDGE = -1010
export const NET = 3000 // the net lies far below the city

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
    hemi: number
    key: number
  },
]
/** net: 2 for the stops inside the net, which the camera reaches on another path. */
export type Stop = TrackStop & Partial<CameraStop> & { net?: number }

/** The stops, made fresh for each scene. */
export const journey = (): Stop[] => [
  { id: 'bay', at: ['.welcome', 0], p: [-70, 46, 760], look: [10, 118, 0], mp: [-40, 60, 900], mlook: [0, 150, 0] },
  { id: 'dive', at: ['.hero', 0.5], p: [12, 128, 372], look: [-6, 92, 0], mlook: [0, 110, 0] },
  { id: 'street', at: ['.about-section', 0.5], p: [2.2, 2.9, 168], look: [-2.6, 7.4, 98] },
  { id: 'stall', at: ['.skills', 0.04], p: [0.4, 2.3, 139], look: [-11, 4.1, 118] },
  { id: 'drive', at: ['.skills', 0.45], p: [-1.6, 2.2, 34], look: [1, 5, -90] },
  { id: 'avenue', at: ['.skills', 0.92], p: [1.5, 7, -96], look: [0, 26, -200] },
  { id: 'climb', at: ['.projects', 0.08], p: [4, 74, -128], look: [-34, 92, -240] },
  { id: 'rail', at: ['.projects', 0.22], p: [-9, 50, -172], look: [10, 33, -236] },
  {
    id: 'chase',
    at: ['.projects', 0.36],
    p: [0, 120, -300],
    look: [4, 112, -440],
    via: [
      { p: [0, 148, -455], look: [8, 150, -590] },
      { p: [5, 164, -530], look: [14, 163, -610] },
    ],
  },
  { id: 'roof', at: ['.projects', 0.5], p: [28.5, 166.8, -546], look: [9, 166.5, -592] },
  { id: 'plug', at: ['.projects', 0.6], p: [8, 180, -548], look: [0, 118, -700] },
  { id: 'net', at: ['.projects', 0.72], net: 0 },
  { id: 'deep', at: ['.projects', 0.86], net: 1 },
  { id: 'wall', at: ['.projects', 0.97], net: 2 },
  { id: 'ride', at: ['.experience', 0.2], p: [-290, 3.1, RIDE_Z], look: [-170, 8.4, RIDE_Z] },
  {
    id: 'glide',
    at: ['.experience', 0.85],
    p: [-58, 3.4, RIDE_Z],
    look: [60, 10, RIDE_Z],
    via: [
      { p: [-14, 15, RIDE_Z - 1], look: [22, 44, -800] },
      { p: [-1, 56, -762], look: [2, 100, -860] },
      { p: [0, 130, -822], look: [0, 190, -930] },
      { p: [0, 224, -925], look: [0, 215, -1040] },
    ],
  },
  { id: 'ledge', at: ['.contact', 0.35], p: [-1.5, 208.2, LEDGE + 12.5], look: [2, 201, LEDGE - 60], mp: [2, 209, LEDGE + 16] },
]

/** The sky and the light, by the stops' numbers. */
export const skyKeys = (I: Record<string, number>, light: boolean): SkyKey[] =>
  light
    ? [
        [
          0,
          {
            top: '#b7a8ee',
            low: '#ffd9ee',
            glow: '#ffb3df',
            fog: '#eadcff',
            sun: [0.4, 0.12, -1],
            size: 0.05,
            stars: 0,
            near: 120,
            far: 1200,
            hemi: 2.4,
            key: 1.6,
          },
        ],
        [
          I.street,
          {
            top: '#c2b4f2',
            low: '#ffe2f1',
            glow: '#ffc1e4',
            fog: '#ecdfff',
            sun: [0.4, 0.2, -1],
            size: 0.02,
            stars: 0,
            near: 14,
            far: 210,
            hemi: 2.6,
            key: 1.4,
          },
        ],
        [
          I.climb,
          {
            top: '#b9b4f5',
            low: '#e4e3ff',
            glow: '#cfd6ff',
            fog: '#e7e1ff',
            sun: [-0.4, 0.3, -1],
            size: 0.02,
            stars: 0,
            near: 40,
            far: 460,
            hemi: 2.5,
            key: 1.5,
          },
        ],
        [
          I.ride,
          {
            top: '#c7b6f4',
            low: '#ffdcea',
            glow: '#ffc7dc',
            fog: '#f0e0fb',
            sun: [0.1, 0.1, -1],
            size: 0.05,
            stars: 0,
            near: 50,
            far: 560,
            hemi: 2.5,
            key: 1.6,
          },
        ],
        [
          I.ledge,
          {
            top: '#a9b4f2',
            low: '#ffd9c2',
            glow: '#ffc38f',
            fog: '#ffe3d6',
            sun: [0.06, 0.04, -1],
            size: 0.16,
            stars: 0,
            near: 160,
            far: 1700,
            hemi: 2.2,
            key: 2.2,
          },
        ],
      ]
    : [
        [
          0,
          {
            top: '#070314',
            low: '#2a0c40',
            glow: '#8a2a86',
            fog: '#13071f',
            sun: [0.4, 0.06, -1],
            size: 0.001,
            stars: 0.25,
            near: 160,
            far: 1500,
            hemi: 0.5,
            key: 0.6,
          },
        ],
        [
          I.dive,
          {
            top: '#090418',
            low: '#270c3c',
            glow: '#8a2a86',
            fog: '#10061b',
            sun: [0.4, 0.06, -1],
            size: 0.001,
            stars: 0.1,
            near: 60,
            far: 760,
            hemi: 0.5,
            key: 0.6,
          },
        ],
        [
          I.street,
          {
            top: '#0a0518',
            low: '#1c0a2c',
            glow: '#5c2a80',
            fog: '#0d0517',
            sun: [0.3, 0.2, -1],
            size: 0.001,
            stars: 0,
            near: 12,
            far: 230,
            hemi: 0.5,
            key: 0.35,
          },
        ],
        [
          I.climb,
          {
            top: '#070a1e',
            low: '#0c1a34',
            glow: '#1a5a80',
            fog: '#070c1f',
            sun: [-0.4, 0.2, -1],
            size: 0.001,
            stars: 0,
            near: 30,
            far: 430,
            hemi: 0.55,
            key: 0.5,
          },
        ],
        [
          I.roof,
          {
            top: '#0b0418',
            low: '#2c0b20',
            glow: '#8a2338',
            fog: '#130714',
            sun: [0.4, 0.1, -1],
            size: 0.001,
            stars: 0.2,
            near: 50,
            far: 700,
            hemi: 0.5,
            key: 0.7,
          },
        ],
        [
          I.ride,
          {
            top: '#0b0520',
            low: '#260e3a',
            glow: '#6a2f96',
            fog: '#0f061c',
            sun: [0.1, 0.1, -1],
            size: 0.001,
            stars: 0.1,
            near: 40,
            far: 520,
            hemi: 0.5,
            key: 0.6,
          },
        ],
        [
          I.ledge,
          {
            top: '#140a30',
            low: '#b1365e',
            glow: '#ff9a4a',
            fog: '#4a1a42',
            sun: [0.06, 0.045, -1],
            size: 0.15,
            stars: 0.3,
            near: 170,
            far: 1700,
            hemi: 0.6,
            key: 1.5,
          },
        ],
      ]
