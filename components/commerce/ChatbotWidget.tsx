'use client'

import React, { useEffect, useRef, useState } from 'react'
import { MessageCircle, X, Send, Loader2 } from 'lucide-react'

type ChatEntry = { role: 'user' | 'assistant'; content: string }

interface ChatbotWidgetProps {
  storeId: string
  storeSlug: string
  botName: string
  greeting?: string | null
}

function getSessionId(storeSlug: string): string {
  const key = `wtk_chat_session_${storeSlug}`
  try {
    const existing = localStorage.getItem(key)
    if (existing) return existing
    const fresh = crypto.randomUUID()
    localStorage.setItem(key, fresh)
    return fresh
  } catch {
    return crypto.randomUUID()
  }
}

export function ChatbotWidget({ storeId, storeSlug, botName, greeting }: ChatbotWidgetProps) {
  const [mounted, setMounted] = useState(false)
  const [open, setOpen] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [messages, setMessages] = useState<ChatEntry[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMounted(true)
    setSessionId(getSessionId(storeSlug))
    // The server keeps the conversation per session, so show the same history
    // after a reload instead of a blank chat the bot still "remembers".
    try {
      const saved = JSON.parse(localStorage.getItem(`wtk_chat_log_${storeSlug}`) || '[]')
      if (Array.isArray(saved)) {
        setMessages(saved.filter((m: any) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string'))
      }
    } catch {
      // ignore corrupt or unavailable storage
    }
  }, [storeSlug])

  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem(`wtk_chat_log_${storeSlug}`, JSON.stringify(messages.slice(-30)))
    } catch {
      // storage full or blocked: history just won't survive a reload
    }
  }, [messages, mounted, storeSlug])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open])

  if (!mounted) return null

  const handleSend = async () => {
    const text = input.trim()
    if (!text || sending) return

    setMessages((prev) => [...prev, { role: 'user', content: text }])
    setInput('')
    setSending(true)

    try {
      const res = await fetch('/api/chatbot/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ store_id: storeId, session_id: sessionId, message: text }),
      })
      const data = await res.json()
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply || 'Maaf, terjadi kesalahan.' }])
    } catch {
      setMessages((prev) => [...prev, { role: 'assistant', content: 'Maaf, asisten sedang tidak bisa dihubungi.' }])
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-6 left-6 z-[9997] bg-white text-black p-4 rounded-full shadow-[0_8px_30px_rgb(0,0,0,0.12)] hover:scale-105 transition-transform flex items-center justify-center border border-black/10"
        aria-label={open ? 'Tutup chat' : 'Buka chat'}
      >
        {open ? <X size={24} /> : <MessageCircle size={24} />}
      </button>

      {open && (
        <div className="fixed bottom-24 left-6 z-[9998] w-[320px] max-w-[90vw] h-[420px] max-h-[70vh] bg-white rounded-2xl shadow-2xl border border-black/10 flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-black/10 font-semibold text-sm">
            {botName}
          </div>
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
            {messages.length === 0 && (
              <div className="text-sm text-gray-500 bg-gray-50 rounded-lg p-2">
                {greeting || `Halo! Saya ${botName}, ada yang bisa dibantu?`}
              </div>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`text-sm rounded-lg p-2 max-w-[85%] whitespace-pre-line break-words ${m.role === 'user' ? 'bg-black text-white self-end' : 'bg-gray-100 text-black self-start'}`}
              >
                {m.content}
              </div>
            ))}
            {sending && (
              <div className="text-sm text-gray-400 self-start flex items-center gap-1">
                <Loader2 size={14} className="animate-spin" /> mengetik...
              </div>
            )}
          </div>
          <div className="p-2 border-t border-black/10 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleSend()
                }
              }}
              placeholder="Tulis pesan..."
              className="flex-1 text-sm border border-black/10 rounded-full px-3 py-2 outline-none"
              maxLength={500}
            />
            <button
              onClick={handleSend}
              disabled={sending || !input.trim()}
              className="bg-black text-white rounded-full p-2 disabled:opacity-40"
              aria-label="Kirim"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  )
}
