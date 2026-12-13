import nodemailer, { type Transporter } from 'nodemailer'
import { lookup } from 'dns/promises'
import { isIP } from 'net'

/**
 * Pengirim email lewat SMTP sendiri (mis. akun noreply@webtokoku.com di cPanel),
 * bukan lewat email bawaan Supabase yang limitnya kecil.
 *
 * Env:
 *   SMTP_HOST      mis. mail.webtokoku.com
 *   SMTP_PORT      465 (SSL) atau 587 (STARTTLS). Default 465.
 *   SMTP_USER      mis. noreply@webtokoku.com
 *   SMTP_PASSWORD  password akun email tersebut
 *   EMAIL_FROM     opsional, default "WebTokoku <SMTP_USER>"
 */

declare global {
  // eslint-disable-next-line no-var
  var __webtokokuMailer: Transporter | undefined
}

export function isMailerConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD)
}

/**
 * Di hosting cPanel (CageFS) resolver c-ares yang dipakai nodemailer bisa gagal (EDNS),
 * padahal getaddrinfo jalan. Jadi alamat IP dicari sendiri lewat dns.lookup; kalau tetap
 * gagal, pakai 127.0.0.1 karena server email ada di mesin yang sama. Nama host tetap
 * dipakai untuk verifikasi sertifikat TLS (servername).
 */
async function resolveSmtpAddress(host: string) {
  if (isIP(host)) return host
  try {
    const { address } = await lookup(host, { family: 4 })
    return address
  } catch {
    return '127.0.0.1'
  }
}

async function getTransporter(): Promise<Transporter> {
  if (globalThis.__webtokokuMailer) return globalThis.__webtokokuMailer

  const host = String(process.env.SMTP_HOST)
  const port = Number(process.env.SMTP_PORT || 465)
  const transporter = nodemailer.createTransport({
    host: await resolveSmtpAddress(host),
    port,
    secure: port === 465,
    tls: { servername: isIP(host) ? undefined : host },
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
  })
  globalThis.__webtokokuMailer = transporter
  return transporter
}

export function getEmailFrom() {
  const from = (process.env.EMAIL_FROM || '').trim()
  const user = process.env.SMTP_USER
  if (!from) return `WebTokoku <${user}>`
  // EMAIL_FROM boleh cuma nama ("WebTokoku"); alamatnya diambil dari SMTP_USER.
  if (!from.includes('@')) return `${from.replace(/[<>"]/g, '')} <${user}>`
  return from
}

export async function sendMail(input: { to: string; subject: string; html: string; text: string }) {
  if (!isMailerConfigured()) {
    throw new Error('SMTP belum dikonfigurasi')
  }
  const transporter = await getTransporter()
  try {
    await transporter.sendMail({
      from: getEmailFrom(),
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    })
  } catch (err) {
    // Buat ulang koneksi di percobaan berikutnya (mis. setelah password/env diganti).
    globalThis.__webtokokuMailer = undefined
    throw err
  }
}
