import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sanitizePlainText } from '@/lib/customization-security'

/**
 * Dipanggil setelah login Google: pastikan profil seller ada, lalu beri tahu
 * apakah user sudah punya toko (untuk arah redirect).
 */
export async function POST(request: Request) {
  const admin = createAdminClient()

  // Cookie sesi kadang belum terbaca tepat setelah login di browser, jadi token akses
  // dari hasil signInWithIdToken juga diterima lewat header Authorization.
  let user = (await createClient().auth.getUser()).data.user
  if (!user) {
    const bearer = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
    if (bearer) user = (await admin.auth.getUser(bearer)).data.user
  }
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: seller } = await admin
    .from('sellers')
    .select('id')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle()

  let sellerId = seller?.id as string | undefined
  if (!sellerId) {
    const meta = (user.user_metadata || {}) as { full_name?: string; name?: string; nama_lengkap?: string }
    const name = sanitizePlainText(meta.nama_lengkap || meta.full_name || meta.name || user.email || 'Seller').slice(0, 100)
    const { data: created, error } = await admin
      .from('sellers')
      .insert({ user_id: user.id, email: user.email, nama_lengkap: name, no_wa: '' })
      .select('id')
      .single()
    if (error) console.error('[google/complete] gagal membuat seller:', error.message)
    sellerId = created?.id
  }

  let hasStore = false
  if (sellerId) {
    const { count } = await admin
      .from('stores')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', sellerId)
    hasStore = (count || 0) > 0
  }

  return NextResponse.json({ ok: true, has_store: hasStore })
}
