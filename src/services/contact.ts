const FORM_URL = 'https://formspree.io/f/xqaqpjpn'

/** Send the contact form; true when it was taken. */
export async function sendMessage(form: HTMLFormElement) {
  const response = await fetch(FORM_URL, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
  return response.ok
}
