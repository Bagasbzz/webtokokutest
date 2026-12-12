// Server-only: reads a store's shipping settings for the public storefront and
// the AI assistant. shipping_settings is owner-only under RLS, so the anon
// client always got nothing back and every store looked like "manual ongkir,
// pickup on" no matter what the seller saved. Only non-sensitive columns are
// selected here.
import { createAdminClient } from '@/lib/supabase/admin'

export interface PublicShippingSettings {
  auto_shipping_enabled: boolean
  pickup_enabled: boolean
  cod_enabled: boolean
  allowed_couriers: string[]
  free_shipping_minimum: number
}

const DEFAULT_SHIPPING: PublicShippingSettings = {
  auto_shipping_enabled: false,
  pickup_enabled: true,
  cod_enabled: false,
  allowed_couriers: ['jne', 'jnt', 'sicepat'],
  free_shipping_minimum: 0,
}

export async function getStoreShippingSettings(storeId: string): Promise<PublicShippingSettings> {
  try {
    const admin = createAdminClient()
    const [{ data }, { data: flag }] = await Promise.all([
      admin
        .from('shipping_settings')
        .select('auto_shipping_enabled, pickup_enabled, cod_enabled, allowed_couriers, free_shipping_minimum')
        .eq('store_id', storeId)
        .maybeSingle(),
      admin.from('feature_flags').select('enabled_globally').eq('key', 'auto_shipping').maybeSingle(),
    ])

    if (!data) return DEFAULT_SHIPPING

    return {
      // Auto ongkir only counts when the platform switch is on as well.
      auto_shipping_enabled: Boolean(data.auto_shipping_enabled) && Boolean(flag?.enabled_globally),
      pickup_enabled: data.pickup_enabled !== false,
      cod_enabled: Boolean(data.cod_enabled),
      allowed_couriers: Array.isArray(data.allowed_couriers) && data.allowed_couriers.length
        ? data.allowed_couriers
        : DEFAULT_SHIPPING.allowed_couriers,
      free_shipping_minimum: Number(data.free_shipping_minimum) || 0,
    }
  } catch (err) {
    console.error('Error fetching shipping settings:', err)
    return DEFAULT_SHIPPING
  }
}
