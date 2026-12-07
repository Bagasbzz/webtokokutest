import { getStoreById, getStoreProducts } from '@/lib/public-store'
import { PreviewClient } from './PreviewClient'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { fetchEditorCustomizations, mergeWithDefaults } from '@/lib/customizations'

export const dynamic = 'force-dynamic'

interface PreviewPageProps {
  searchParams: { storeId?: string }
}

export default async function PreviewPage({ searchParams }: PreviewPageProps) {
  const storeId = searchParams.storeId
  if (!storeId) return notFound()

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: seller } = await supabase.from('sellers').select('id').eq('user_id', user.id).maybeSingle()
  if (!seller) return notFound()

  const { data: owned } = await supabase
    .from('stores')
    .select('id')
    .eq('id', storeId)
    .eq('seller_id', seller.id)
    .maybeSingle()
  if (!owned) return notFound()

  // Pakai sesi seller: toko yang belum publish tidak terbaca lewat client publik.
  const store = await getStoreById(storeId, supabase)
  if (!store) return notFound()

  const products = await getStoreProducts(store.id)
  const dbCustomizations = await fetchEditorCustomizations(store.id, supabase)
  const savedCustomizations = mergeWithDefaults(dbCustomizations, store.template || 'butik', store)

  return (
    <PreviewClient
      store={store}
      products={products}
      initialCustomizations={savedCustomizations}
      templateId={store.template}
    />
  )
}
