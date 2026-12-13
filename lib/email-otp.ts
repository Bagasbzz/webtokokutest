import { createHmac, randomInt, timingSafeEqual } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendMail } from '@/lib/mailer'

/**
 * Kode OTP 6 digit lewat email, dikelola aplikasi sendiri (tidak pakai email Supabase).
 * Kode disimpan sebagai hash HMAC di app_metadata user (hanya bisa ditulis service role),
 * jadi tidak butuh tabel/migrasi baru.
 */

export type OtpPurpose = 'signup' | 'reset'

type OtpEntry = {
  h: string // hash kode
  exp: number // kedaluwarsa (ms)
  att: number // percobaan salah
  sent: number // waktu kirim terakhir (ms)
  n: number // jumlah kirim di jendela saat ini
  win: number // awal jendela kirim (ms)
}

const CODE_TTL_MS = 10 * 60 * 1000
const RESEND_COOLDOWN_MS = 60 * 1000
const SEND_WINDOW_MS = 60 * 60 * 1000
const MAX_SENDS_PER_WINDOW = 5
const MAX_ATTEMPTS = 5

/** Penanda di app_metadata: false = email belum diverifikasi lewat OTP. */
export const EMAIL_VERIFIED_FLAG = 'wt_email_verified'

function otpSecret() {
  const secret =
    process.env.OTP_SECRET || process.env.UPLOAD_SIGNING_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) throw new Error('OTP secret belum dikonfigurasi')
  return secret
}

function hashCode(userId: string, purpose: OtpPurpose, code: string) {
  return createHmac('sha256', otpSecret()).update(`${purpose}:${userId}:${code}`).digest('hex')
}

function readEntries(appMetadata: Record<string, any> | undefined): Partial<Record<OtpPurpose, OtpEntry>> {
  const raw = appMetadata?.wt_otp
  return raw && typeof raw === 'object' ? { ...raw } : {}
}

async function writeEntries(
  userId: string,
  entries: Partial<Record<OtpPurpose, OtpEntry>>,
  extra: Record<string, unknown> = {},
) {
  const { error } = await createAdminClient().auth.admin.updateUserById(userId, {
    app_metadata: { wt_otp: entries, ...extra },
  })
  if (error) throw error
}

export type IssueResult =
  | { ok: true }
  | { ok: false; reason: 'cooldown' | 'too_many'; retryAfter: number }

function emailContent(purpose: OtpPurpose, code: string) {
  const title = purpose === 'signup' ? 'Kode verifikasi email' : 'Kode reset password'
  const intro =
    purpose === 'signup'
      ? 'Masukkan kode berikut untuk memverifikasi email akun WebTokoku kamu.'
      : 'Masukkan kode berikut untuk membuat password baru akun WebTokoku kamu.'
  const subject = `${code} adalah ${title.toLowerCase()} WebTokoku`
  const text = `${intro}\n\nKode: ${code}\n\nKode berlaku 10 menit. Jangan berikan kode ini ke siapa pun, termasuk yang mengaku dari WebTokoku.\nKalau kamu tidak meminta kode ini, abaikan email ini.`
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">
<p style="margin:0 0 4px;font-weight:700;font-size:18px">WebTokoku</p>
<h1 style="margin:0 0 16px;font-size:20px">${title}</h1>
<p style="margin:0 0 20px;line-height:1.5">${intro}</p>
<p style="margin:0 0 20px;font-size:32px;font-weight:700;letter-spacing:8px;text-align:center;background:#f5f5f4;border-radius:8px;padding:16px">${code}</p>
<p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:#57534e">Kode berlaku 10 menit. Jangan berikan kode ini ke siapa pun, termasuk yang mengaku dari WebTokoku.</p>
<p style="margin:0;font-size:14px;line-height:1.5;color:#57534e">Kalau kamu tidak meminta kode ini, abaikan email ini.</p>
</div></body></html>`
  return { subject, text, html }
}

/** Buat kode baru, simpan hash-nya, lalu kirim ke email user. */
export async function issueOtp(
  user: { id: string; email?: string | null; app_metadata?: Record<string, any> },
  purpose: OtpPurpose,
): Promise<IssueResult> {
  if (!user.email) throw new Error('User tidak punya email')
  const now = Date.now()
  const entries = readEntries(user.app_metadata)
  const prev = entries[purpose]

  if (prev && now - prev.sent < RESEND_COOLDOWN_MS) {
    return { ok: false, reason: 'cooldown', retryAfter: Math.ceil((RESEND_COOLDOWN_MS - (now - prev.sent)) / 1000) }
  }

  let win = prev?.win ?? now
  let n = prev?.n ?? 0
  if (now - win >= SEND_WINDOW_MS) {
    win = now
    n = 0
  }
  if (n >= MAX_SENDS_PER_WINDOW) {
    return { ok: false, reason: 'too_many', retryAfter: Math.ceil((SEND_WINDOW_MS - (now - win)) / 1000) }
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  entries[purpose] = { h: hashCode(user.id, purpose, code), exp: now + CODE_TTL_MS, att: 0, sent: now, n: n + 1, win }
  await writeEntries(user.id, entries)

  const content = emailContent(purpose, code)
  await sendMail({ to: user.email, ...content })
  return { ok: true }
}

export type VerifyResult = { ok: true } | { ok: false; reason: 'invalid' | 'expired' | 'too_many_attempts' | 'missing' }

/**
 * Cek kode. Kalau benar, kode dihapus (sekali pakai) dan `extraOnSuccess` ikut disimpan
 * ke app_metadata dalam satu update.
 */
export async function verifyOtp(
  user: { id: string; app_metadata?: Record<string, any> },
  purpose: OtpPurpose,
  code: string,
  extraOnSuccess: Record<string, unknown> = {},
): Promise<VerifyResult> {
  const entries = readEntries(user.app_metadata)
  const entry = entries[purpose]
  if (!entry) return { ok: false, reason: 'missing' }
  if (Date.now() > entry.exp) return { ok: false, reason: 'expired' }
  if (entry.att >= MAX_ATTEMPTS) return { ok: false, reason: 'too_many_attempts' }

  const clean = String(code || '').replace(/\D/g, '')
  const expected = Buffer.from(entry.h, 'hex')
  const actual = Buffer.from(hashCode(user.id, purpose, clean), 'hex')
  const match = clean.length === 6 && expected.length === actual.length && timingSafeEqual(expected, actual)

  if (!match) {
    entries[purpose] = { ...entry, att: entry.att + 1 }
    await writeEntries(user.id, entries)
    return { ok: false, reason: entry.att + 1 >= MAX_ATTEMPTS ? 'too_many_attempts' : 'invalid' }
  }

  // Sekali pakai: hapus kodenya, tapi simpan info jendela kirim supaya limit kirim tetap berlaku.
  entries[purpose] = { ...entry, h: '', exp: 0, att: MAX_ATTEMPTS }
  await writeEntries(user.id, entries, extraOnSuccess)
  return { ok: true }
}

export function otpErrorMessage(reason: string) {
  switch (reason) {
    case 'expired':
      return 'Kode sudah kedaluwarsa. Minta kode baru.'
    case 'too_many_attempts':
      return 'Terlalu banyak percobaan salah. Minta kode baru.'
    case 'missing':
      return 'Belum ada kode yang dikirim. Minta kode baru.'
    default:
      return 'Kode salah. Cek lagi email kamu.'
  }
}

export function issueErrorMessage(result: Extract<IssueResult, { ok: false }>) {
  if (result.reason === 'cooldown') return `Tunggu ${result.retryAfter} detik sebelum minta kode lagi.`
  const minutes = Math.max(1, Math.ceil(result.retryAfter / 60))
  return `Terlalu sering minta kode. Coba lagi ${minutes} menit lagi.`
}

/** Cari user berdasarkan email lewat tabel sellers (email disimpan saat daftar). */
export async function findUserByEmail(email: string) {
  const admin = createAdminClient()
  const normalized = email.trim().toLowerCase()
  const escaped = normalized.replace(/[\\%_]/g, (c) => `\\${c}`)
  const { data: seller } = await admin
    .from('sellers')
    .select('user_id')
    .ilike('email', escaped)
    .limit(1)
    .maybeSingle()
  if (!seller?.user_id) return null

  const { data, error } = await admin.auth.admin.getUserById(seller.user_id)
  if (error || !data?.user) return null
  if ((data.user.email || '').toLowerCase() !== normalized) return null
  return data.user
}
