/** The light under the pointer on a card: its place goes into --mouse-x / --mouse-y, which the card's styles draw it at. */
export function pointerLight(card: HTMLElement) {
  card.addEventListener('mousemove', (e) => {
    const rect = card.getBoundingClientRect()
    card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`)
    card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`)
  })
}
