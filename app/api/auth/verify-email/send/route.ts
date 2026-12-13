import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit'
import { isMailerConfigured } from '@/lib/mailer'
import { EMAIL_VERIFIED_FLAG, issueErrorMessage, issueOtp } from '@/lib/email-otp'

/** Kirim (ulang) kode verifikasi email ke user yang sedang login. */
export async function POST(request: Request) {
  const limited = checkRateLimit(request, { key: 'auth:otp-send', limit: 10, windowMs: 15 * 60 * 1000 })
  if (!limited.ok) return rateLimitResponse(limited)

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Silakan masuk dulu.' }, { status: 401 })

  if (user.app_metadata?.[EMAIL_VERIFIED_FLAG] !== false) {
    return NextResponse.json({ ok: true, already_verified: true })
  }
  if (!isMailerConfigured()) {
    return NextResponse.json({ error: 'Layanan email sedang tidak tersedia. Hubungi admin.' }, { status: 503 })
  }

  try {
    const result = await issueOtp(user, 'signup')
    if (!result.ok) {
      return NextResponse.json({ error: issueErrorMessage(result), retry_after: result.retryAfter }, { status: 429 })
    }
    return NextResponse.json({ ok: true })
  } catch (err: any) {
    console.error('[otp/send] gagal:', err?.message || err)
    return NextResponse.json({ error: 'Gagal mengirim kode. Coba lagi sebentar.' }, { status: 500 })
  }
}
