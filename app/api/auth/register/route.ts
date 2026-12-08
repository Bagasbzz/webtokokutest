import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sanitizePlainText } from '@/lib/customization-security';
import { validatePassword, validateEmail, validatePhoneNumber } from '@/lib/auth-validation';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { isFeatureEnabled } from '@/lib/feature-flags';
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit';

export async function POST(request: Request) {
  try {
    const limited = checkRateLimit(request, {
      key: 'auth:register',
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) return rateLimitResponse(limited);

    const { email, password, nama_lengkap, no_wa, turnstileToken } = await request.json();

    // 1. Verify Turnstile (Gate with feature flag)
    if (await isFeatureEnabled('turnstile_captcha')) {
      const turnstile = await verifyTurnstileToken(turnstileToken);
      if (!turnstile.success) {
        return NextResponse.json({ error: turnstile.error || 'CAPTCHA failed' }, { status: 400 });
      }
    }

    // 2. Validate Password (Server-side)
    const pwdValidation = validatePassword(password);
    if (!pwdValidation.isValid) {
      return NextResponse.json({ error: pwdValidation.message }, { status: 400 });
    }

    const emailValidation = validateEmail(email);
    if (!emailValidation.isValid) {
      return NextResponse.json({ error: emailValidation.message }, { status: 400 });
    }

    const phoneValidation = validatePhoneNumber(no_wa);
    if (!phoneValidation.isValid) {
      return NextResponse.json({ error: phoneValidation.message }, { status: 400 });
    }

    if (!nama_lengkap || !String(nama_lengkap).trim()) {
      return NextResponse.json({ error: 'Nama lengkap wajib diisi' }, { status: 400 });
    }

    const supabase = createClient();
    const cleanName = sanitizePlainText(nama_lengkap).slice(0, 100);

    // 3. Register with Supabase Auth
    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { nama_lengkap: cleanName, no_wa } },
    });

    if (signUpError) {
      const msg = signUpError.message || '';
      if (/already registered|already exists/i.test(msg)) {
        return NextResponse.json({ error: 'Email sudah terdaftar. Silakan masuk atau reset password.' }, { status: 409 });
      }
      if (/rate limit|too many/i.test(msg)) {
        return NextResponse.json({ error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' }, { status: 429 });
      }
      if (/password/i.test(msg)) {
        return NextResponse.json({ error: 'Password belum memenuhi syarat keamanan.' }, { status: 400 });
      }
      console.error('Register signUp error:', msg);
      return NextResponse.json({ error: 'Pendaftaran gagal. Coba lagi beberapa saat.' }, { status: signUpError.status || 400 });
    }

    // Supabase mengembalikan user tanpa identity kalau email sudah terdaftar (saat konfirmasi email aktif).
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return NextResponse.json({ error: 'Email sudah terdaftar. Silakan masuk atau reset password.' }, { status: 409 });
    }

    // 4. Insert into sellers table. Pakai service role: saat konfirmasi email aktif belum ada sesi,
    //    sehingga insert lewat sesi user ditolak RLS.
    if (data.user) {
      const { error: insertError } = await createAdminClient()
        .from('sellers')
        .insert({
          user_id: data.user.id,
          email: email,
          nama_lengkap: cleanName,
          no_wa: no_wa,
        });

      if (insertError) {
        console.error('Error inserting seller profile:', insertError);
        // User is created but profile failed. 
        // In a real app, you might want to handle this more gracefully.
        return NextResponse.json({ 
          data, 
          error: 'Akun berhasil dibuat tapi gagal menyimpan profil. Silakan hubungi admin.' 
        }, { status: 500 });
      }
    }

    return NextResponse.json({ data, error: null });
  } catch (err: any) {
    console.error('Registration API error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan server saat registrasi' }, { status: 500 });
  }
}
