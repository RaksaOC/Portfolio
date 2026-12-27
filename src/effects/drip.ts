// The outline of the glass drop that hangs off a navbar's edge with the settings gear (NavBar.vue, SideNav.vue).
// Pairs are [along the edge (0-84), how far out of it]. All three have the same four curves, so CSS can morph between them.
//   rest  flat on the edge      bead  a soft swell, like a bell curve      drop  shoulders and a round bowl, 42 out
import { computed, onBeforeUnmount, ref } from 'vue'
import type { Ref } from 'vue'
import type { Vec2 } from '../models'

/** At rest, a bead under the bar, or the whole drop. */
export type DripState = 'rest' | 'bead' | 'drop'

const bell = (h: number): Vec2[] => [
  [0, 0],
  [7, 0],
  [14, 0.238 * h],
  [21, 0.5 * h],
  [28, 0.762 * h],
  [35, h],
  [42, h],
]
const drop: Vec2[] = [
  [0, 0],
  [7.73, 0],
  [14, 6.27],
  [14, 14],
  [14, 29.46],
  [26.54, 42],
  [42, 42],
]
const SHAPES = { rest: bell(0), bead: bell(7), drop }
/** SVG path for a state; `point(along, out)` turns a pair into "x y" for the edge it hangs on. */
export function dripPath(state: DripState, point: (along: number, out: number) => string) {
  const a = SHAPES[state],
    all = [
      ...a,
      ...a
        .slice(0, -1)
        .reverse()
        .map(([u, v]): Vec2 => [84 - u, v]),
    ]
  const p = all.map(([u, v]) => point(u, v + 0.5).replace(/\d+\.\d+/g, (n) => (+n).toFixed(2))) // 0.5: the centre of a 1px border
  return `M${p[0]} ${[1, 4, 7, 10].map((i) => `C${p[i]} ${p[i + 1]} ${p[i + 2]}`).join(' ')}`
}

/** When the bead and the drop show. The area around the drop only wakes up once the pointer has been inside the bar itself
 *  (`over`), so passing by outside does nothing; then it opens after a short rest on it (`near`). */
export function useDrip(live: Ref<boolean>) {
  const over = ref(false),
    near = ref(false),
    armed = ref(false)
  let rest = 0,
    open = 0
  const still = () => {
    clearTimeout(rest)
    rest = setTimeout(() => {
      armed.value = over.value || near.value
    }, 260)
  }
  const on = {
    bar: (inside: boolean) => {
      over.value = inside
      if (inside) {
        clearTimeout(rest)
        armed.value = true
      } else still()
    },
    drop: (inside: boolean) => {
      clearTimeout(open)
      if (inside)
        open = setTimeout(() => {
          near.value = armed.value
        }, 130)
      else {
        near.value = false
        still()
      }
    },
    focus: (inside: boolean) => {
      near.value = inside
    },
  }
  onBeforeUnmount(() => {
    clearTimeout(rest)
    clearTimeout(open)
  })
  const state = computed<DripState>(() => (!live.value ? 'rest' : near.value ? 'drop' : over.value || armed.value ? 'bead' : 'rest'))
  return { armed: computed(() => live.value && armed.value), state, on }
}
