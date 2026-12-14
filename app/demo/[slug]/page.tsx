'use client'
import React, { useState, useEffect } from 'react'
import { notFound } from 'next/navigation'
import { ButikTemplate } from '@/components/templates/ButikTemplate'
import { DapurTemplate } from '@/components/templates/DapurTemplate'
import { GlowTemplate } from '@/components/templates/GlowTemplate'
import { LuxeTemplate } from '@/components/templates/LuxeTemplate'
import { HerbaTemplate } from '@/components/templates/HerbaTemplate'
import { CommerceLayer } from '@/components/commerce/CommerceLayer'
import { DemoBanner } from '@/components/storefront/DemoBanner'
import { getDemoData } from '@/lib/demo-stores'

export default function DemoPage({ params }: { params: { slug: string } }) {
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
  }, [])
  const cleanPreview = isMounted && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview') === '1'

  const demo = getDemoData(params.slug)
  if (!demo) {
    notFound()
  }
  const { templateId, store, products, customizations, categories: categoriesList, commerceStore } = demo

  let templateComponent
  switch (templateId) {
    case 'dapur':
      templateComponent = <DapurTemplate store={store} products={products} customizations={customizations} categories={categoriesList} previewMode={false} />
      break
    case 'glow':
      templateComponent = <GlowTemplate store={store} products={products} customizations={customizations} categories={categoriesList} previewMode={false} />
      break
    case 'luxe':
      templateComponent = <LuxeTemplate store={store} products={products} customizations={customizations} categories={categoriesList} previewMode={false} />
      break
    case 'herba':
      templateComponent = <HerbaTemplate store={store} products={products} customizations={customizations} categories={categoriesList} previewMode={false} />
      break
    case 'butik':
    default:
      templateComponent = <ButikTemplate store={store} products={products} customizations={customizations} categories={categoriesList} previewMode={false} />
  }

  if (!isMounted) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8FAFC', fontFamily: 'sans-serif' }}>
        <div style={{ textAlign: 'center', color: '#64748B' }}>
          <p>Memuat tampilan demo...</p>
        </div>
      </div>
    )
  }

  return (
    <>
      {!cleanPreview && <DemoBanner />}
      <CommerceLayer store={commerceStore} featureFlags={{}}>
        {templateComponent}
      </CommerceLayer>
    </>
  )
}
