import React from 'react'
import { redirect } from 'next/navigation'
import { getAllFeatureFlags } from '@/lib/feature-flags'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import OnboardingClient from './OnboardingClient'

export const dynamic = 'force-dynamic'

export default async function OnboardingPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: seller } = await admin.from('sellers').select('id').eq('user_id', user.id).maybeSingle()
  if (seller) {
    const { data: store } = await admin.from('stores').select('id').eq('seller_id', seller.id).limit(1).maybeSingle()
    if (store) redirect('/dashboard')
  }

  const featureFlags = await getAllFeatureFlags()

  return <OnboardingClient featureFlags={featureFlags} userEmail={user.email || null} />
}
