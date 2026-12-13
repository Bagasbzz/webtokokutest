import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit'
import { validateEmail, validatePassword } from '@/lib/auth-validation'
import { EMAIL_VERIFIED_FLAG, findUserByEmail, otpErrorMessage, verifyOtp } from '@/lib/email-otp'

/** Lupa password langkah 2: cek kode OTP lalu simpan password baru. */
export async function POST(request: Request) {
  const limited = checkRateLimit(request, { key: 'auth:reset', limit: 15, windowMs: 15 * 60 * 1000 })
  if (!limited.ok) return rateLimitResponse(limited)

  const body = await request.json().catch(() => ({}))
  const email = String(body?.email || '').trim().toLowerCase()
  const code = String(body?.code || '')
  const password = String(body?.password || '')

  if (!validateEmail(email).isValid) {
    return NextResponse.json({ error: 'Email tidak valid.' }, { status: 400 })
  }
  const pwd = validatePassword(password)
  if (!pwd.isValid) {
    return NextResponse.json({ error: pwd.message }, { status: 400 })
  }

  try {
    const user = await findUserByEmail(email)
    if (!user) {
      return NextResponse.json({ error: otpErrorMessage('invalid') }, { status: 400 })
    }

    // Kode benar = pemilik email terbukti, sekalian tandai email terverifikasi.
    const extra = user.app_metadata?.[EMAIL_VERIFIED_FLAG] === false ? { [EMAIL_VERIFIED_FLAG]: true } : {}
    const result = await verifyOtp(user, 'reset', code, extra)
    if (!result.ok) {
      return NextResponse.json({ error: otpErrorMessage(result.reason), reason: result.reason }, { status: 400 })
    }

    const { error } = await createAdminClient().auth.admin.updateUserById(user.id, { password })
    if (error) {
      console.error('[password/reset] update password gagal:', error.message)
      return NextResponse.json({ error: 'Password belum memenuhi syarat keamanan. Minta kode baru lalu coba password lain.' }, { status: 400 })
    }
    return NextResponse.json({ ok: true })
  } catch (err: any) {
    console.error('[password/reset] gagal:', err?.message || err)
    return NextResponse.json({ error: 'Gagal menyimpan password. Coba lagi.' }, { status: 500 })
  }
}
