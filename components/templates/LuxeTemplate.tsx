'use client'

import React from 'react'
import type { PublicStore, PublicProduct } from '@/lib/public-store'
import { LuxeCatalog } from '@/components/catalog/LuxeCatalog'
import { getEditableAttr } from '@/lib/editor-mapping'
import { TemplateExtraSections } from '@/components/templates/shared/TemplateExtraSections'
import '@/src/styles/luxeTemplate.css';
import { getNavItems } from '@/lib/navigation'
import { sanitizeColorValue, sanitizeCssUrlForInlineBackground, sanitizeFontValue, sanitizeRichHtml, sanitizeUrl } from '@/lib/customization-security'

function hexToRgb(hex: string): string {
  const cleanHex = hex.replace('#', '')
  if (cleanHex.length === 3) {
    const r = parseInt(cleanHex[0] + cleanHex[0], 16)
    const g = parseInt(cleanHex[1] + cleanHex[1], 16)
    const b = parseInt(cleanHex[2] + cleanHex[2], 16)
    return `${r}, ${g}, ${b}`
  } else if (cleanHex.length === 6) {
    const r = parseInt(cleanHex.substring(0, 2), 16)
    const g = parseInt(cleanHex.substring(2, 4), 16)
    const b = parseInt(cleanHex.substring(4, 6), 16)
    return `${r}, ${g}, ${b}`
  }
  return '139, 92, 246'
}

// Relative luminance (0..1) so text on top of the chosen color stays readable.
function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).split(',').map((v) => {
    const c = Number(v) / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const BEAUTY_IMAGES = [
  'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?q=80&w=800&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1586495777744-4413f21062fa?q=80&w=1000&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=1000&auto=format&fit=crop',
]
// For stores outside beauty (bakery, fashion, ...) that picked this template.
const NEUTRAL_IMAGES = [
  'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?q=80&w=800&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1472851294608-062f824d29cc?q=80&w=1000&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1556740758-90de374c12ad?q=80&w=1000&auto=format&fit=crop',
]
const BEAUTY_CATEGORY = /kecantikan|kosmetik|beauty|make ?up|skin ?care|perawatan/i

function swapToFallback(fallback: string) {
  return (event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget
    if (img.dataset.fallbackApplied) return
    img.dataset.fallbackApplied = '1'
    img.src = fallback
  }
}


interface TemplateProps { 
  store: PublicStore; 
  products: PublicProduct[];
  customizations?: Record<string, string>;
  previewMode?: boolean;
  categories?: any[];
}

export function LuxeTemplate({ store, products, customizations, previewMode, categories }: TemplateProps) {
  const navItems = getNavItems(store.slug, customizations)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false)

  const rawColor = store.warna_tema || '#8B5CF6' // Default violet
  const [primaryColor, secondaryColorRaw] = rawColor.split(',')
  const accentColor = sanitizeColorValue(primaryColor) || '#8B5CF6'
  const secondaryColor = sanitizeColorValue(secondaryColorRaw) || accentColor || '#C4B5FD'

  // Text drawn on top of the primary color (buttons, marquee) and the primary
  // used as text on the dark surfaces both have to stay readable for any pick.
  const accentLum = luminance(accentColor)
  const onAccent = accentLum > 0.4 ? '#09090B' : '#FFFFFF'
  const accentText = accentLum < 0.18 ? `color-mix(in srgb, ${accentColor} 45%, #FFFFFF)` : accentColor
  const secondaryText = luminance(secondaryColor) < 0.18 ? `color-mix(in srgb, ${secondaryColor} 45%, #FFFFFF)` : secondaryColor

  // The editor used to save the template's makeup-store sample copy/images as
  // real values. Treat those leftovers as "not set" so other kinds of stores
  // (e.g. a bakery) get neutral text and their own product photos instead.
  const LEGACY_SAMPLES = new Set([
    // Editor defaults are merged into customizations; treat them as unset so
    // the store's own hero text / description from settings wins.
    'Produk pilihan, siap kamu pesan.',
    'Lihat katalog, cek harga dan stok, lalu pesan langsung lewat WhatsApp.',
    'Makeup harian, warna yang mudah dipakai.',
    'Cek pilihan kosmetik, shade, dan harga. Order atau tanya stok langsung lewat WhatsApp.',
    'Flawless Base', 'Statement Lips',
    'INFO PRODUK - CEK SHADE - ORDER VIA WHATSAPP -',
    'Pilihan shade',
    'Tanyakan shade yang tersedia sebelum order agar warna yang dipilih lebih sesuai.',
    '<p>Hubungi admin toko untuk mengecek stok, shade, dan cara pakai produk.</p><p>Kami bantu pilihkan produk sesuai kebutuhan sebelum kamu order.</p>',
    'https://images.unsplash.com/photo-1596462502277-27bfdc40334a?q=80&w=800&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1586495777744-4413f21062fa?q=80&w=800&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=1000&auto=format&fit=crop',
  ])
  const custom = (key: string) => {
    const value = customizations?.[key]
    return value && !LEGACY_SAMPLES.has(value.trim()) ? value : ''
  }

  const notSample = (value?: string | null) => (value && !LEGACY_SAMPLES.has(value.trim()) ? value : '')

  const heroTitle = custom('hero.title') || notSample(store.hero_title) || 'Produk pilihan, siap kamu pesan.'
  const heroSub = custom('hero.subtitle') || notSample(store.hero_subtitle) || store.deskripsi || 'Lihat katalog, cek harga dan stok, lalu pesan langsung lewat WhatsApp.'
  const headingFont = sanitizeFontValue(store.font_heading) || 'Syne'
  const bodyFont = sanitizeFontValue(store.font_body) || 'Inter'
  const waNumber = store.no_wa || '6281234567890'
  const instagramUrl = sanitizeUrl(customizations?.['social.instagram_url'] || '')
  const heroBg = sanitizeCssUrlForInlineBackground(customizations?.['hero.bg_image_url'] || '')
  
  // Customizations
  // Hero bento images: an explicit pick wins, then the store's own product
  // photos (so a bakery shows bread, not the template's makeup samples).
  // Empty category = the template's own beauty demo; anything else gets neutral placeholders.
  const isBeautyStore = !store.business_category || BEAUTY_CATEGORY.test(store.business_category)
  const sampleImages = isBeautyStore ? BEAUTY_IMAGES : NEUTRAL_IMAGES
  const FALLBACK_BENTO_IMAGE = sampleImages[0]
  const productPhotos = products.map((p) => sanitizeUrl(p.foto_url || '')).filter(Boolean) as string[]
  const productNames = products.filter((p) => sanitizeUrl(p.foto_url || '')).map((p) => p.nama)
  const customImg2 = sanitizeUrl(custom('hero.image2_url'))
  const customImg3 = sanitizeUrl(custom('hero.image3_url'))
  const bentoImg2 = customImg2 || productPhotos[0] || sanitizeUrl(store.hero_image_url || '') || FALLBACK_BENTO_IMAGE
  const bentoImg3 = customImg3 || productPhotos[1] || productPhotos[0] || sampleImages[1]
  const bentoText2 = custom('hero.image2_title') || (!customImg2 && productNames[0]) || 'Produk pilihan'
  const bentoText3 = custom('hero.image3_title') || (!customImg3 && (productNames[1] || productNames[0])) || 'Favorit pelanggan'
  const bentoFallback2 = productPhotos[0] && productPhotos[0] !== bentoImg2 ? productPhotos[0] : FALLBACK_BENTO_IMAGE
  const bentoFallback3 = productPhotos[1] && productPhotos[1] !== bentoImg3 ? productPhotos[1] : sampleImages[1]

  const marqueeVisible = customizations?.['marquee.visible'] !== 'false'
  const marqueeText = custom('marquee.text') || 'INFO PRODUK - CEK STOK - ORDER VIA WHATSAPP -'

  const valuesVisible = customizations?.['values.visible'] !== 'false'
  const val1Title = custom('values.val1_title') || 'Produk pilihan'
  const val1Desc = custom('values.val1_desc') || 'Tanyakan varian dan stok yang tersedia sebelum order agar pesanan sesuai.'
  const val2Title = customizations?.['values.val2_title'] || 'Info produk jelas'
  const val2Desc = customizations?.['values.val2_desc'] || 'Setiap produk bisa dilengkapi foto, harga, deskripsi, dan stok.'
  const val3Title = customizations?.['values.val3_title'] || 'Order lewat WhatsApp'
  const val3Desc = customizations?.['values.val3_desc'] || 'Pembeli bisa bertanya dulu, lalu mengirim ringkasan pesanan ke admin toko.'
  
  const ctaVisible = customizations?.['cta.visible'] !== 'false'
  const ctaImg = sanitizeUrl(custom('cta.image_url')) || productPhotos[2] || sampleImages[2]
  const ctaTitle = customizations?.['cta.title'] || 'Butuh rekomendasi produk?'
  const ctaDesc = custom('cta.description') ||`<p>Hubungi admin ${store.nama_toko} untuk mengecek stok, varian, dan detail produk.</p><p>Kami bantu pilihkan produk sesuai kebutuhan sebelum kamu order.</p>`
  
  const formatRp = (val: number) => 'Rp ' + val.toLocaleString('id-ID')
  
  // Format WA Message
  const getWaHref = (product?: PublicProduct) => {
    let msg = `Halo ${store.nama_toko}, saya ingin bertanya tentang produk Anda.`
    if (product) {
      msg = `Halo ${store.nama_toko}, saya tertarik dengan produk *${product.nama}* (${formatRp(product.harga)}). Apakah masih tersedia?`
    }
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`
  }

  return (
    <div className="template-root" data-template="luxe" style={{
    // Dark surfaces are tinted with the chosen colors so the whole page follows
    // the store's palette instead of the template's built-in black + violet.
    '--dark': `color-mix(in srgb, ${secondaryColor} 7%, #09090B)`,
    '--surface': `color-mix(in srgb, ${secondaryColor} 10%, #111114)`,
    '--surface-2': `color-mix(in srgb, ${secondaryColor} 14%, #17171B)`,
    '--hero-grad-a': `color-mix(in srgb, ${secondaryColor} 30%, #0B0B0E)`,
    '--hero-grad-b': `color-mix(in srgb, ${accentColor} 40%, #0B0B0E)`,
    '--violet': accentColor,
    '--violet-hover': `${accentColor}cc`,
    '--violet-light': secondaryColor,
    '--accent-text': accentText,
    '--secondary-text': secondaryText,
    '--on-accent': onAccent,
    '--light': '#FAFAFA',
    '--gray-muted': '#B4B4BE',
    '--border-color': 'rgba(255,255,255,0.08)',
    '--font-heading': `'${headingFont}', sans-serif`,
    '--font-body': `'${bodyFont}', sans-serif`,
    '--font-display': 'var(--font-heading)',
    '--color-primary': accentColor,
    '--color-secondary': secondaryColor,
    '--color-primary-rgb': hexToRgb(accentColor),
  } as React.CSSProperties}>

      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link href={`https://fonts.googleapis.com/css2?family=${headingFont.replace(/ /g, '+')}:wght@700;800&family=${bodyFont.replace(/ /g, '+')}:wght@400;500;600&family=Syne:wght@700;800&display=swap`} rel="stylesheet" />

      <nav>
          <div className="logo" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {store.logo_url ? (
                <img src={store.logo_url} alt={store.nama_toko} style={{ maxHeight: '35px', objectFit: 'contain' }} />
              ) : (
                <i className="fa-solid fa-wand-magic-sparkles" style={{ color: 'var(--accent-text)', fontSize: '22px' }}></i>
              )}
              <span className="font-serif tracking-tight">{store.nama_toko}<span>.</span></span>
          </div>
          <div className="nav-links">
              {navItems.map((item, idx) => (
                <a key={idx} href={item.href}>{item.label}</a>
              ))}
          </div>
          <a href={getWaHref()} target="_blank" rel="noopener noreferrer" className="btn-bold">Chat Admin</a>
          <button className="mobile-menu-btn" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} aria-label="Toggle Menu">
              <i className={`fa-solid ${isMobileMenuOpen ? 'fa-xmark' : 'fa-bars'}`}></i>
          </button>
      </nav>

      <div className={`mobile-nav ${isMobileMenuOpen ? 'open' : ''}`}>
          {navItems.map((item, idx) => (
            <a key={idx} href={item.href} onClick={() => setIsMobileMenuOpen(false)}>{item.label}</a>
          ))}
          <a href={getWaHref()} target="_blank" rel="noopener noreferrer" className="btn-mobile-wa" onClick={() => setIsMobileMenuOpen(false)}>
              <i className="fa-brands fa-whatsapp"></i> Chat Admin
          </a>
      </div>

      <section 
        className="hero"
        style={heroBg ? {
          backgroundImage: `linear-gradient(rgba(9,9,11,0.75), rgba(9,9,11,0.75)), url(${heroBg})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        } : undefined}
      >
          <div className="hero-bento">
              <div 
                className="bento-box box-1"
                style={heroBg ? {
                  background: 'rgba(24, 24, 27, 0.45)',
                  backdropFilter: 'blur(16px)',
                  border: '1px solid rgba(255,255,255,0.06)'
                } : undefined}
              >
                  <h1 {...getEditableAttr(previewMode, 'hero.title')} dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(heroTitle) }} />
                  <p {...getEditableAttr(previewMode, 'hero.subtitle')}>{heroSub}</p>
                  <a href="#collections" className="btn-bold" style={{ width: 'fit-content' }}>Lihat katalog</a>
              </div>
              <div className="bento-box" {...getEditableAttr(previewMode, 'hero.image2_url')}>
                  <img src={bentoImg2} alt={bentoText2} onError={swapToFallback(bentoFallback2)} />
                  <div className="box-title" {...getEditableAttr(previewMode, 'hero.image2_title')}>{bentoText2}</div>
              </div>
              <div className="bento-box" {...getEditableAttr(previewMode, 'hero.image3_url')}>
                  <img src={bentoImg3} alt={bentoText3} onError={swapToFallback(bentoFallback3)} />
                  <div className="box-title" {...getEditableAttr(previewMode, 'hero.image3_title')}>{bentoText3}</div>
              </div>
          </div>
      </section>

      {marqueeVisible && (
        <div className="marquee" {...getEditableAttr(previewMode, 'marquee.text')}>
            <div className="marquee-content">
                <span>{marqueeText}</span>
                <span>{marqueeText}</span>
                <span>{marqueeText}</span>
                <span>{marqueeText}</span>
            </div>
            <div className="marquee-content" aria-hidden="true">
                <span>{marqueeText}</span>
                <span>{marqueeText}</span>
                <span>{marqueeText}</span>
                <span>{marqueeText}</span>
            </div>
        </div>
      )}

      {valuesVisible && (
        <section className="values" id="manifesto">
            <div className="v-box">
                <h2 {...getEditableAttr(previewMode, 'values.val1_title')}>{val1Title}</h2>
                <p {...getEditableAttr(previewMode, 'values.val1_desc')}>{val1Desc}</p>
            </div>
            <div className="v-box">
                <h2 {...getEditableAttr(previewMode, 'values.val2_title')}>{val2Title}</h2>
                <p {...getEditableAttr(previewMode, 'values.val2_desc')}>{val2Desc}</p>
            </div>
            <div className="v-box">
                <h2 {...getEditableAttr(previewMode, 'values.val3_title')}>{val3Title}</h2>
                <p {...getEditableAttr(previewMode, 'values.val3_desc')}>{val3Desc}</p>
            </div>
        </section>
      )}

      <section className="catalog" id="collections">
          <div className="cat-header">
              <h2>Katalog<br/>produk</h2>
              <div style={{color: 'var(--gray-muted)', fontSize: '13px', fontWeight: 600, letterSpacing: '1px'}}>PILIH PRODUK</div>
          </div>
          <LuxeCatalog products={products} accentColor={accentColor} storeSlug={store.slug} />
      </section>

      {ctaVisible && (
        <section className="cta" id="contact">
            <div className="cta-img" {...getEditableAttr(previewMode, 'cta.image_url')}>
                <img src={ctaImg} alt="Consultation" loading="lazy" />
            </div>
            <div className="cta-text">
                <h2 {...getEditableAttr(previewMode, 'cta.title')}>{ctaTitle}</h2>
                <div {...getEditableAttr(previewMode, 'cta.description')} dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(ctaDesc) }} />
                <a href={getWaHref()} target="_blank" rel="noopener noreferrer" className="btn-bold" style={{ width: 'fit-content', marginTop: '30px' }}>Tanya admin</a>
            </div>
        </section>
      )}

      <TemplateExtraSections
        store={store}
        customizations={customizations}
        previewMode={previewMode}
        tone="luxe"
        accentColor={accentColor}
        neutralImagery={!isBeautyStore}
      />

      <footer>
          <div className="f-grid">
              <div className="f-col">
                  <div className="logo" style={{ marginBottom: '20px' }}>
                      {store.logo_url ? (
                        <img src={store.logo_url} alt={store.nama_toko} style={{ maxHeight: '35px', objectFit: 'contain' }} />
                      ) : (
                        <>{store.nama_toko}<span>.</span></>
                      )}
                  </div>
                  <p style={{ fontSize: '13px', lineHeight: 1.7 }}>{store.deskripsi || 'Katalog produk dengan pilihan, harga, dan stok yang bisa ditanyakan lewat WhatsApp.'}</p>
              </div>
              <div className="f-col">
                  <h4>Navigasi</h4>
                  <ul>
                      <li><a href={`/${store.slug}/produk`}>Katalog</a></li>
                      {valuesVisible && <li><a href="#manifesto">Info Produk</a></li>}
                      <li><a href="#contact">Kontak</a></li>
                  </ul>
              </div>
              <div className="f-col">
                  <h4>Hubungi Kami</h4>
                  <ul>
                      <li>
                        <a href={getWaHref()} target="_blank" rel="noopener noreferrer">
                          <i className="fa-brands fa-whatsapp" style={{ marginRight: '8px' }}></i> WhatsApp
                        </a>
                      </li>
                      {instagramUrl && (
                        <li>
                          <a href={instagramUrl} target="_blank" rel="noopener noreferrer">
                            <i className="fa-brands fa-instagram" style={{ marginRight: '8px' }}></i> Instagram
                          </a>
                        </li>
                      )}
                  </ul>
              </div>
          </div>
          <div className="f-bottom">
              &copy; {new Date().getFullYear()} {store.nama_toko}. Dibuat dengan <a href="/">webtokoku</a>.
          </div>
      </footer>
    </div>
  )
}
