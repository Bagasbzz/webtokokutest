import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { absoluteUrl } from '@/lib/request-url'

/**
 * Keluar dan bersihkan SEMUA cookie sesi Supabase (termasuk potongan .0/.1 yang tertinggal),
 * supaya tidak ada sesi akun lama yang nyangkut di browser.
 */
export async function GET(request: Request) {
  try {
    await createClient().auth.signOut()
  } catch {
    // tetap lanjut bersihkan cookie
  }

  const response = NextResponse.redirect(absoluteUrl(request, '/auth/login'))
  for (const cookie of cookies().getAll()) {
    if (cookie.name.startsWith('sb-')) {
      response.cookies.set({ name: cookie.name, value: '', path: '/', maxAge: 0 })
    }
  }
  return response
}
