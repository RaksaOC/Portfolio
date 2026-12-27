// Vercel serverless function: POST /api/request-cv  { email, lang, theme }
// Emails the visitor a "request received, I'll send my resume shortly" note, styled after the theme they were
// browsing (server/views/cv-email.ts), and notifies the owner, who replies with the resume by hand.
//
// Required environment variables (set them in Vercel → Project → Settings → Environment Variables,
// and in a local `.env.local` for `npm run dev`):
//   SMTP_USER      the sending mailbox, e.g. a Gmail address
//   SMTP_PASS      an app password for that mailbox (Gmail: Google Account → Security → App passwords)
// Optional:
//   SMTP_HOST      default smtp.gmail.com
//   SMTP_PORT      default 465
//   CV_FROM_NAME   default "Ory Chanraksa"
//   CV_NOTIFY_TO   address that gets a short "someone requested your CV" note (default SMTP_USER)
//   CV_PUBLIC_URL  site origin for the "View my portfolio" link, e.g. https://chanraksa.com (default: request host)

import { clientIp, readBody, sendJson, type ApiRequest, type ApiResponse } from '../lib/http.js'
import { createThrottle } from '../lib/throttle.js'
import { mailbox } from '../services/mailer.js'
import { normalizeTheme, visitorEmail } from '../views/cv-email.js'

/** What the form sends. `company` is the honeypot: real visitors never fill the hidden field. */
interface CvRequest {
  email?: unknown
  lang?: unknown
  theme?: unknown
  company?: unknown
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const throttle = createThrottle(60 * 1000) // one a minute per address and mailbox

/** The site's own address, for the link in the email. */
function siteOrigin(req: ApiRequest) {
  const proto = req.headers['x-forwarded-proto'] || (String(req.headers.host || '').startsWith('localhost') ? 'http' : 'https')
  return (process.env.CV_PUBLIC_URL || `${proto}://${req.headers.host}`).replace(/\/$/, '')
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' })
  }

  let body: CvRequest
  try {
    body = await readBody<CvRequest>(req)
  } catch {
    return sendJson(res, 400, { ok: false, error: 'Invalid request' })
  }
  if (body.company) return sendJson(res, 200, { ok: true })

  const email = String(body.email || '')
    .trim()
    .toLowerCase()
  if (!EMAIL_RE.test(email) || email.length > 254) return sendJson(res, 400, { ok: false, error: 'Please enter a valid email address.' })

  const key = `${clientIp(req)}|${email}`
  if (throttle.recent(key)) return sendJson(res, 429, { ok: false, error: 'Already sent. Please check your inbox (and spam folder).' })

  const box = mailbox()
  if (!box) {
    console.error('[request-cv] SMTP_USER / SMTP_PASS are not set')
    return sendJson(res, 500, { ok: false, error: 'Email service is not configured yet.' })
  }
  const { transporter, user, fromName, notifyTo } = box,
    siteUrl = siteOrigin(req)

  try {
    const lang = body.lang === 'km' ? 'km' : 'en'
    const theme = normalizeTheme(body.theme)
    await transporter.sendMail({
      from: `"${fromName}" <${user}>`,
      to: email,
      replyTo: user,
      ...visitorEmail({ fromName, siteUrl, lang, theme }),
    })
    throttle.count(key)

    // Let the owner know who asked, so they can send the resume: replying to this note goes to the visitor.
    // (Failure here should not fail the visitor's request. Awaited so the serverless instance isn't frozen
    // before it is sent.)
    await transporter
      .sendMail({
        from: `"Portfolio" <${user}>`,
        to: notifyTo,
        replyTo: email,
        subject: `CV requested by ${email}: send it to them`,
        text:
          `${email} requested your resume from ${siteUrl} on ${new Date().toISOString()}.\n` +
          `Language: ${lang === 'km' ? 'Khmer' : 'English'} · Theme: ${theme.name} (${theme.mode})\n\n` +
          `They were told you'll send it shortly. Reply to this email with the PDF attached and it goes to them.`,
      })
      .catch((e: Error) => console.error('[request-cv] notify failed', e.message))

    return sendJson(res, 200, { ok: true })
  } catch (err) {
    console.error('[request-cv] send failed', (err as Error).message)
    return sendJson(res, 502, { ok: false, error: 'Could not send the email right now. Please try again later.' })
  }
}
