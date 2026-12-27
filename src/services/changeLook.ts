// Picking a theme (Settings, the arrow keys, the AI chat). The page starts afresh in it: the screen goes black, the page
// reloads as the theme's loading screen (boot.ts), and once it has opened scrolls back to where the theme was picked.
// Nothing of the old theme's world stays behind in memory that way.
import { nextTick, reactive } from 'vue'
import { findLook } from '../themes'
import { intro, prefs } from '../state/prefs'
import { placeNow } from '../state/place'
import { chat } from './chat/chat'

import type { PagePlace } from '../models'
/** look: the theme being changed to, or null (shown by components/layout/Leaving.vue) */
export const leaving = reactive<{ look: string | null }>({ look: null })
let timer = 0,
  place: PagePlace | undefined

export function changeLook(id: string) {
  id = findLook(id).id
  if (intro.running || id === (leaving.look ?? prefs.look)) return
  place ??= placeNow()
  leaving.look = id
  clearTimeout(timer)
  timer = setTimeout(async () => {
    // a moment to step on to the next one
    try {
      sessionStorage.setItem('arrival', JSON.stringify({ look: id, place, chat: chat.open }))
      history.scrollRestoration = 'manual'
      const url = new URL(location.href)
      if (url.searchParams.has('look')) {
        url.searchParams.delete('look')
        history.replaceState(history.state, '', url)
      }
    } catch {
      // storage blocked: change it on the spot
      leaving.look = null
      place = undefined
      prefs.look = id
      return
    }
    await nextTick()
    location.reload()
  }, 520)
}
