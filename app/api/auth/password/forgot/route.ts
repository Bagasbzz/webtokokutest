import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit'
import { validateEmail } from '@/lib/auth-validation'
import { isMailerConfigured } from '@/lib/mailer'
import { findUserByEmail, issueOtp } from '@/lib/email-otp'
import { absoluteUrl } from '@/lib/request-url'

/**
 * Lupa password: kirim kode OTP ke email. Jawabannya selalu sama, terdaftar atau tidak,
 * supaya orang tidak bisa mengecek email mana yang punya akun.
 */
export async function POST(request: Request) {
  const limited = checkRateLimit(request, { key: 'auth:forgot', limit: 5, windowMs: 15 * 60 * 1000 })
  if (!limited.ok) return rateLimitResponse(limited)

  const body = await request.json().catch(() => ({}))
  const email = String(body?.email || '').trim().toLowerCase()
  const emailValidation = validateEmail(email)
  if (!emailValidation.isValid) {
    return NextResponse.json({ error: emailValidation.message }, { status: 400 })
  }

  const perEmail = checkRateLimit(request, { key: 'auth:forgot-email', limit: 5, windowMs: 60 * 60 * 1000, identifier: email })
  if (!perEmail.ok) return rateLimitResponse(perEmail)

  // SMTP belum diisi: pakai link reset bawaan Supabase seperti sebelumnya.
  if (!isMailerConfigured()) {
    const origin = absoluteUrl(request, '/').origin
    await createClient()
      .auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/update-password` })
      .catch(() => null)
    return NextResponse.json({ ok: true, mode: 'link' })
  }

  try {
    const user = await findUserByEmail(email)
    if (user) {
      const result = await issueOtp(user, 'reset')
      if (!result.ok && result.reason === 'too_many') {
        return NextResponse.json({ error: 'Terlalu sering minta kode. Coba lagi nanti.' }, { status: 429 })
      }
      // Cooldown: kode sebelumnya masih berlaku, jawab sama seperti sukses.
    }
  } catch (err: any) {
    console.error('[password/forgot] gagal:', err?.message || err)
    return NextResponse.json({ error: 'Gagal mengirim kode. Coba lagi sebentar.', code: err?.code || null }, { status: 500 })
  }

  return NextResponse.json({ ok: true, mode: 'otp' })
}
