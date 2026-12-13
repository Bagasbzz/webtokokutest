import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit'
import { EMAIL_VERIFIED_FLAG, otpErrorMessage, verifyOtp } from '@/lib/email-otp'

/** Cek kode verifikasi email untuk user yang sedang login. */
export async function POST(request: Request) {
  const limited = checkRateLimit(request, { key: 'auth:otp-verify', limit: 20, windowMs: 15 * 60 * 1000 })
  if (!limited.ok) return rateLimitResponse(limited)

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk dulu.' }, { status: 401 })

  if (user.app_metadata?.[EMAIL_VERIFIED_FLAG] !== false) {
    return NextResponse.json({ ok: true, already_verified: true })
  }

  const body = await request.json().catch(() => ({}))
  try {
    const result = await verifyOtp(user, 'signup', String(body?.code || ''), { [EMAIL_VERIFIED_FLAG]: true })
    if (!result.ok) {
      return NextResponse.json({ error: otpErrorMessage(result.reason), reason: result.reason }, { status: 400 })
    }
    // Segarkan sesi supaya token berikutnya membawa app_metadata terbaru.
    await supabase.auth.refreshSession().catch(() => null)
    return NextResponse.json({ ok: true })
  } catch (err: any) {
    console.error('[otp/verify] gagal:', err?.message || err)
    return NextResponse.json({ error: 'Gagal memeriksa kode. Coba lagi.' }, { status: 500 })
  }
}
