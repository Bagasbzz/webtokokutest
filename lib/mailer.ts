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
 *   EMAIL_FROM     opsional, default "WebTokoku <SMTP_USER>". Boleh nama saja.
 */

declare global {
  // eslint-disable-next-line no-var
  var __webtokokuMailer: Transporter | undefined
}

export function isMailerConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD)
}

type Candidate = { address: string; port: number }

/**
 * Di hosting cPanel (CageFS + firewall) koneksi SMTP keluar dari aplikasi bisa gagal:
 * resolver c-ares nodemailer kena EDNS, atau koneksi ke IP publik sendiri diblokir.
 * Server email ada di mesin yang sama, jadi beberapa jalur dicoba berurutan.
 * Nama host tetap dipakai untuk verifikasi sertifikat TLS (servername).
 */
async function candidates(host: string, port: number): Promise<Candidate[]> {
  const list: Candidate[] = []
  if (isIP(host)) {
    list.push({ address: host, port })
  } else {
    try {
      const { address } = await lookup(host, { family: 4 })
      list.push({ address, port })
    } catch {
      // lanjut ke jalur lokal
    }
  }
  for (const p of [port, 465, 587, 25]) list.push({ address: '127.0.0.1', port: p })
  const seen = new Set<string>()
  return list.filter((c) => {
    const key = `${c.address}:${c.port}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function createTransport(host: string, c: Candidate) {
  return nodemailer.createTransport({
    host: c.address,
    port: c.port,
    secure: c.port === 465,
    requireTLS: c.port === 587,
    // Ke 127.0.0.1 lalu lintasnya tidak keluar mesin, sedangkan Exim lokal memakai
    // sertifikat hostname server (bukan mail.<domain>), jadi verifikasi sertifikat
    // hanya dilewati untuk loopback.
    tls: c.address === '127.0.0.1'
      ? { rejectUnauthorized: false }
      : { servername: isIP(host) ? undefined : host },
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  })
}

function isConnectionError(err: any) {
  return ['ESOCKET', 'ECONNECTION', 'ETIMEDOUT', 'EDNS', 'ECONNREFUSED'].includes(err?.code)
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
  const message = {
    from: getEmailFrom(),
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
  }

  if (globalThis.__webtokokuMailer) {
    try {
      await globalThis.__webtokokuMailer.sendMail(message)
      return
    } catch (err) {
      globalThis.__webtokokuMailer = undefined
      if (!isConnectionError(err)) throw err
    }
  }

  const host = String(process.env.SMTP_HOST)
  const port = Number(process.env.SMTP_PORT || 465)
  const errors: string[] = []
  let lastError: any = null
  for (const c of await candidates(host, port)) {
    const transporter = createTransport(host, c)
    try {
      await transporter.sendMail(message)
      globalThis.__webtokokuMailer = transporter
      return
    } catch (err: any) {
      lastError = err
      errors.push(`${c.address}:${c.port} ${err?.code || ''} ${String(err?.message || '').slice(0, 80)}`)
      if (!isConnectionError(err)) break // mis. EAUTH: password salah, jalur lain tidak membantu
    }
  }
  const error: any = new Error(errors.join(' | '))
  error.code = lastError?.code
  throw error
}
