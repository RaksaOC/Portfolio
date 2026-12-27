// Where the visitor is on the page, in a form that survives a change of theme (every theme sets its own type, so the
// sections change height): the section, and how far down it.
const IDS = ['welcome', 'home', 'about', 'skills', 'projects', 'experience', 'contact']

export function placeNow() {
  const parts = IDS.map((id) => [id, document.getElementById(id)?.getBoundingClientRect()]).filter(([, r]) => r)
  const [id, r] = parts.findLast(([, b]) => b.top <= innerHeight * 0.4) || parts[0]
  return { id, k: -r.top / r.height }
}

export function placeY(place) {
  const r = document.getElementById(place?.id)?.getBoundingClientRect()
  if (!r) return 0
  return Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, r.top + scrollY + place.k * r.height))
}
