import Link from 'next/link'
import type { ReactNode } from 'react'
import styles from './legal.module.css'

export const LEGAL_UPDATED_AT = '13 Desember 2026'

export function adminWhatsappUrl() {
  const number = (process.env.NEXT_PUBLIC_WEBTOKOKU_ADMIN_WA || '6285830145032').replace(/\D/g, '')
  return `https://wa.me/${number}`
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Link href="/" className={styles.back}>&larr; Kembali ke WebTokoku</Link>
        <article className={styles.card}>
          <h1>{title}</h1>
          <p className={styles.updated}>Terakhir diperbarui: {LEGAL_UPDATED_AT}</p>
          {children}
        </article>
        <nav className={styles.footerLinks}>
          <Link href="/kebijakan-privasi">Kebijakan Privasi</Link>
          <Link href="/syarat-ketentuan">Syarat &amp; Ketentuan</Link>
        </nav>
      </div>
    </main>
  )
}
