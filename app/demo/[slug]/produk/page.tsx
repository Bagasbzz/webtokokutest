'use client'

import { notFound } from 'next/navigation'
import { CommerceLayer } from '@/components/commerce/CommerceLayer'
import { ProductsIndexClient } from '@/components/storefront/ProductsIndexClient'
import { DemoBanner } from '@/components/storefront/DemoBanner'
import { getDemoData } from '@/lib/demo-stores'

/** Katalog lengkap untuk toko demo (tujuan tombol "Lihat semua produk" di /demo/<slug>). */
export default function DemoProductsPage({ params }: { params: { slug: string } }) {
  const demo = getDemoData(params.slug)
  if (!demo) notFound()

  return (
    <>
      <DemoBanner />
      <CommerceLayer store={demo.commerceStore} featureFlags={{}}>
        <ProductsIndexClient store={demo.store as any} products={demo.products as any} />
      </CommerceLayer>
    </>
  )
}
