import { isProductSoldOut } from '@/lib/commerce-product'
import type { PublicProduct } from '@/lib/public-store'

/** Label "Stok Habis" di kartu katalog. Parent-nya harus `position: relative`. */
export function SoldOutBadge({ product }: { product: Pick<PublicProduct, 'stok' | 'option_groups'> }) {
  if (!isProductSoldOut(product)) return null
  return (
    <span
      style={{
        position: 'absolute',
        bottom: 12,
        right: 12,
        zIndex: 2,
        padding: '4px 10px',
        borderRadius: 999,
        background: 'rgba(17,17,17,0.82)',
        color: '#fff',
        fontSize: 10,
        fontWeight: 800,
        letterSpacing: '.08em',
        textTransform: 'uppercase',
        lineHeight: 1.4,
        pointerEvents: 'none',
      }}
    >
      Stok Habis
    </span>
  )
}
