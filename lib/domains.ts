const DEFAULT_PRIMARY_DOMAIN = 'webtokoku.com'
const VERCEL_PREVIEW_SUFFIX = '.vercel.app'

const RESERVED_SUBDOMAINS = new Set([
  'www',
  'app',
  'admin',
  'api',
  'dashboard',
  'auth',
  'onboarding',
  'support',
  'help',
])

export const PRIMARY_DOMAIN =
  process.env.NEXT_PUBLIC_PRIMARY_DOMAIN ||
  process.env.NEXT_PUBLIC_STOREFRONT_DOMAIN ||
  DEFAULT_PRIMARY_DOMAIN

export const LEGACY_VERCEL_DOMAIN =
  process.env.NEXT_PUBLIC_LEGACY_VERCEL_DOMAIN || 'webtokoku.vercel.app'

export function normalizeHost(host: string | null): string {
  return (host || '')
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/:\d+$/, '')
    .replace(/\.$/, '')
}

export function isLocalHost(host: string): boolean {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1'
}

export function isPrimaryDomain(host: string): boolean {
  return host === PRIMARY_DOMAIN || host === `www.${PRIMARY_DOMAIN}`
}

export function isLegacyVercelHost(host: string): boolean {
  return host === LEGACY_VERCEL_DOMAIN || host.endsWith(VERCEL_PREVIEW_SUFFIX)
}

export function getTenantSlugFromHost(host: string): string | null {
  if (!host.endsWith(`.${PRIMARY_DOMAIN}`)) return null

  const slug = host.slice(0, -1 * (`.${PRIMARY_DOMAIN}`).length)
  if (!slug || slug.includes('.') || RESERVED_STORE_SLUGS.has(slug)) return null

  return slug
}

export function isPlatformHost(host: string): boolean {
  return isLocalHost(host) || isPrimaryDomain(host) || isLegacyVercelHost(host)
}

// Wildcard *.domain harus aktif di hosting dulu (DNS + SSL wildcard, di Vercel atau cPanel);
// sebelum itu subdomain toko 404, jadi URL toko pakai path di domain utama.
export const TENANT_SUBDOMAINS_ENABLED = process.env.NEXT_PUBLIC_TENANT_SUBDOMAINS === 'true'

const RESERVED_STORE_SLUGS = new Set([
  ...Array.from(RESERVED_SUBDOMAINS),
  'admin694',
  'blog',
  'demo',
  'inidemo',
  'maintenance',
  'custom-domain',
  'template-previews',
  'brand',
  'mail',
  'static',
  'assets',
  'cdn',
  'robots',
  'sitemap',
  'favicon',
  'uploads',
  'kebijakan-privasi',
  'syarat-ketentuan',
  'privacy',
  'terms',
])

export const STORE_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/

export function validateStoreSlug(slug: string): string | null {
  if (!STORE_SLUG_PATTERN.test(slug) || slug.includes('--')) {
    return 'URL toko hanya boleh huruf kecil, angka, dan tanda hubung (3-50 karakter).'
  }
  if (RESERVED_STORE_SLUGS.has(slug)) {
    return 'URL toko ini sudah dipakai sistem, pilih nama lain.'
  }
  return null
}

export function isReservedStoreSlug(slug: string): boolean {
  return RESERVED_STORE_SLUGS.has(slug)
}

function getPlatformHost(): string {
  return `www.${PRIMARY_DOMAIN}`
}

export function getStorefrontHost(slug: string): string {
  return TENANT_SUBDOMAINS_ENABLED ? `${slug}.${PRIMARY_DOMAIN}` : `${getPlatformHost()}/${slug}`
}

export function getStorefrontUrl(slug: string, path = '/'): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  if (TENANT_SUBDOMAINS_ENABLED) {
    return `https://${slug}.${PRIMARY_DOMAIN}${normalizedPath}`
  }
  return `https://${getPlatformHost()}/${slug}${normalizedPath === '/' ? '' : normalizedPath}`
}
