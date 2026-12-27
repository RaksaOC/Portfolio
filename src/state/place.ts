// Where the visitor is on the page, in a form that survives a change of theme (every theme sets its own type, so the
// sections change height): the section, and how far down it.
import type { PagePlace } from '../models'

const IDS = ['welcome', 'home', 'about', 'skills', 'projects', 'experience', 'contact']

export function placeNow(): PagePlace {
  const parts = IDS.map((id) => [id, document.getElementById(id)?.getBoundingClientRect()] as [string, DOMRect | undefined]).filter(
    (p): p is [string, DOMRect] => !!p[1],
  )
  const [id, r] = parts.findLast(([, b]) => b.top <= innerHeight * 0.4) || parts[0]
  return { id, k: -r.top / r.height }
}

export function placeY(place: PagePlace | null | undefined) {
  const r = document.getElementById(place?.id!)?.getBoundingClientRect()
  if (!r) return 0
  return Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, r.top + scrollY + place!.k * r.height))
}
