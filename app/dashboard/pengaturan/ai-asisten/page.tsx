'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { getMyStore } from '@/lib/store'
import {
  Loader2,
  ChevronRight,
  Bot,
  Save,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
} from 'lucide-react'
import styles from '../page.module.css'

interface FaqEntry {
  id?: string
  question: string
  answer: string
  sort_order: number
}

const MAX_BOT_NAME = 40
const MAX_GREETING = 300
const MAX_FAQ_FIELD = 500

export default function AiAsistenPage() {
  const [store, setStore] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [enabled, setEnabled] = useState(false)
  const [botName, setBotName] = useState('Asisten Toko')
  const [tone, setTone] = useState<'ramah' | 'santai' | 'formal'>('ramah')
  const [greeting, setGreeting] = useState('')
  const [faqs, setFaqs] = useState<FaqEntry[]>([])

  useEffect(() => {
    async function fetchData() {
      try {
        const storeData = await getMyStore()
        if (storeData) {
          setStore(storeData)
          const supabase = createClient()

          const { data: settings } = await supabase
            .from('store_chatbot_settings')
            .select('*')
            .eq('store_id', storeData.id)
            .maybeSingle()

          if (settings) {
            setEnabled(settings.enabled)
            setBotName(settings.bot_name || 'Asisten Toko')
            setTone(settings.tone || 'ramah')
            setGreeting(settings.greeting_message || '')
          }

          const { data: faqRows } = await supabase
            .from('chatbot_faq_entries')
            .select('id, question, answer, sort_order')
            .eq('store_id', storeData.id)
            .order('sort_order', { ascending: true })

          setFaqs((faqRows || []).map((f: any) => ({ id: f.id, question: f.question, answer: f.answer, sort_order: f.sort_order })))
        }
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  const handleAddFaq = () => {
    setFaqs([...faqs, { question: '', answer: '', sort_order: faqs.length }])
  }

  const handleRemoveFaq = (index: number) => {
    setFaqs(faqs.filter((_, i) => i !== index))
  }

  const handleFaqChange = (index: number, field: 'question' | 'answer', value: string) => {
    setFaqs(faqs.map((f, i) => (i === index ? { ...f, [field]: value.slice(0, MAX_FAQ_FIELD) } : f)))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!store) return

    setIsSubmitting(true)
    setSuccess(false)
    setError(null)

    try {
      const supabase = createClient()

      const { error: settingsError } = await supabase
        .from('store_chatbot_settings')
        .upsert({
          store_id: store.id,
          enabled,
          bot_name: botName.trim() || 'Asisten Toko',
          tone,
          greeting_message: greeting.trim() || null,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'store_id' })

      if (settingsError) throw settingsError

      const validFaqs = faqs.filter((f) => f.question.trim() && f.answer.trim())

      const { error: deleteError } = await supabase
        .from('chatbot_faq_entries')
        .delete()
        .eq('store_id', store.id)

      if (deleteError) throw deleteError

      if (validFaqs.length > 0) {
        const { error: insertError } = await supabase
          .from('chatbot_faq_entries')
          .insert(validFaqs.map((f, index) => ({
            store_id: store.id,
            question: f.question.trim(),
            answer: f.answer.trim(),
            sort_order: index,
            is_active: true,
          })))

        if (insertError) throw insertError
      }

      setSuccess(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err: any) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className={styles.loadingState}>
        <Loader2 className="animate-spin text-emerald-600" size={32} />
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <div className={styles.breadcrumb}>
        <Link href="/dashboard" className={styles.link}>Dashboard</Link>
        <ChevronRight size={14} />
        <Link href="/dashboard/pengaturan" className={styles.link}>Pengaturan</Link>
        <ChevronRight size={14} />
        <span className={styles.current}>Asisten AI</span>
      </div>

      <div className={styles.header}>
        <h1 className={styles.title}>Asisten AI Toko</h1>
        <p className={styles.subtitle}>Chatbot otomatis yang menjawab pertanyaan pembeli di halaman toko Anda, kapan saja.</p>
      </div>

      {success && (
        <div className={styles.alertSuccess}>
          <CheckCircle2 size={18} />
          <span>Pengaturan asisten AI berhasil disimpan!</span>
        </div>
      )}

      {error && (
        <div className={styles.alertError}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className={styles.formGrid}>
        <div className={styles.mainColumn}>
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div className={styles.cardIcon}><Bot size={18} /></div>
              <h3 className={styles.cardTitle}>Pengaturan Dasar</h3>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.formGroup}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
                  Aktifkan Asisten AI di halaman toko
                </label>
                <p className={styles.hint}>Kalau dimatikan, widget chat tidak akan muncul di halaman toko publik.</p>
              </div>

              <div className={styles.formGroup}>
                <label>Nama Bot</label>
                <input
                  type="text"
                  value={botName}
                  onChange={(e) => setBotName(e.target.value.slice(0, MAX_BOT_NAME))}
                  placeholder="Asisten Toko"
                  maxLength={MAX_BOT_NAME}
                />
              </div>

              <div className={styles.formGroup}>
                <label>Gaya Bicara</label>
                <select value={tone} onChange={(e) => setTone(e.target.value as any)}>
                  <option value="ramah">Ramah</option>
                  <option value="santai">Santai</option>
                  <option value="formal">Formal</option>
                </select>
              </div>

              <div className={styles.formGroup}>
                <label>Pesan Sapaan (opsional)</label>
                <textarea
                  value={greeting}
                  onChange={(e) => setGreeting(e.target.value.slice(0, MAX_GREETING))}
                  placeholder="Halo! Ada yang bisa dibantu seputar produk kami?"
                  rows={2}
                  maxLength={MAX_GREETING}
                />
              </div>
            </div>
          </section>

          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>FAQ Khusus Toko</h3>
            </div>
            <div className={styles.cardBody}>
              <p className={styles.hint} style={{ marginBottom: '12px' }}>
                Tambahkan pertanyaan yang sering ditanyakan beserta jawabannya, biar asisten AI jawab sesuai keinginan Anda.
              </p>
              {faqs.map((faq, index) => (
                <div key={index} style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px', marginBottom: '10px' }}>
                  <div className={styles.formGroup}>
                    <label>Pertanyaan</label>
                    <input
                      type="text"
                      value={faq.question}
                      onChange={(e) => handleFaqChange(index, 'question', e.target.value)}
                      placeholder="Contoh: Apakah bisa COD?"
                      maxLength={MAX_FAQ_FIELD}
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Jawaban</label>
                    <textarea
                      value={faq.answer}
                      onChange={(e) => handleFaqChange(index, 'answer', e.target.value)}
                      placeholder="Contoh: Bisa, khusus area Jabodetabek."
                      rows={2}
                      maxLength={MAX_FAQ_FIELD}
                    />
                  </div>
                  <button type="button" onClick={() => handleRemoveFaq(index)} className={styles.btnSecondary} style={{ color: '#dc2626' }}>
                    <Trash2 size={14} /> Hapus
                  </button>
                </div>
              ))}
              <button type="button" onClick={handleAddFaq} className={styles.btnSecondary}>
                <Plus size={16} /> Tambah FAQ
              </button>
            </div>
          </section>
        </div>

        <div className={styles.sideColumn}>
          <div className={styles.stickyAction}>
            <button type="submit" className={styles.btnPrimary} disabled={isSubmitting}>
              {isSubmitting ? <><Loader2 size={18} className="animate-spin" /> Menyimpan...</> : <><Save size={18} /> Simpan Pengaturan</>}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
