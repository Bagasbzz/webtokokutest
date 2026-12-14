import { TEMPLATE_EDITABLES } from './template-editables'

/**
 * Ulasan bawaan template hanyalah contoh. Di toko aktif, ulasan contoh tidak boleh
 * tampil seolah-olah ulasan pelanggan asli. Di demo/editor tetap tampil, tapi
 * diberi label "Contoh ulasan".
 */
const SAMPLE_REVIEW_TEXTS = new Set<string>(
  Object.values(TEMPLATE_EDITABLES)
    .flat()
    .filter((field) => field.section === 'reviews' && /^item\d+_text$/.test(field.element) && field.default_value)
    .map((field) => normalize(field.default_value as string)),
)

;[
  'Adminnya responsif, pilihan produknya jelas, dan proses order gampang.',
  'Tampilan tokonya enak dilihat. Saya langsung tahu harus klik ke mana.',
  'Produk sampai sesuai ekspektasi dan komunikasinya rapi dari awal.',
  'Teksturnya ringan, gampang dipakai pagi, dan kulitku keliatan lebih tenang.',
].forEach((text) => SAMPLE_REVIEW_TEXTS.add(normalize(text)))

function normalize(text: string) {
  return text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
}

export function isSampleReview(text: string | null | undefined) {
  if (!text) return false
  return SAMPLE_REVIEW_TEXTS.has(normalize(text))
}

/** Demo toko (`demo/...`) dan mode editor boleh menampilkan contoh, dengan label. */
export function canShowSampleReviews(storeSlug: string | null | undefined, previewMode?: boolean) {
  return Boolean(previewMode) || Boolean(storeSlug?.startsWith('demo/'))
}

export const SAMPLE_REVIEW_LABEL = 'Contoh ulasan'
