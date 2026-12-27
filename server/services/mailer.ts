// The mailbox the site sends from.
import nodemailer from 'nodemailer'

/** The mailbox's settings, or null while it isn't set up. */
export function mailbox() {
  const { SMTP_USER: user, SMTP_PASS: pass } = process.env
  if (!user || !pass) return null
  const host = process.env.SMTP_HOST || 'smtp.gmail.com'
  const port = Number(process.env.SMTP_PORT || 465)
  return {
    user,
    fromName: process.env.CV_FROM_NAME || 'Ory Chanraksa',
    /** Who hears that someone asked. */
    notifyTo: process.env.CV_NOTIFY_TO || user,
    transporter: nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } }),
  }
}
