import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit'
import { isLockedModerationStatus } from '@/lib/moderation'
import { buildStoreChatContext, callChatbot, type ChatMessage } from '@/lib/ai-chat'

const MAX_MESSAGE_LENGTH = 500

export async function POST(request: NextRequest) {
  const ipLimited = checkRateLimit(request, {
    key: 'chatbot:message',
    limit: 15,
    windowMs: 10 * 60 * 1000,
  })
  if (!ipLimited.ok) return rateLimitResponse(ipLimited)

  const { store_id, session_id, message } = await request.json().catch(() => ({}))

  if (!store_id || typeof message !== 'string' || !message.trim()) {
    return NextResponse.json({ error: 'Parameter tidak lengkap' }, { status: 400 })
  }

  const trimmedMessage = message.trim().slice(0, MAX_MESSAGE_LENGTH)
  const sessionId: string = typeof session_id === 'string' && session_id.length > 0
    ? session_id.slice(0, 100)
    : crypto.randomUUID()

  const sessionLimited = checkRateLimit(request, {
    key: 'chatbot:message:session',
    identifier: sessionId,
    limit: 30,
    windowMs: 10 * 60 * 1000,
  })
  if (!sessionLimited.ok) return rateLimitResponse(sessionLimited)

  const admin = createAdminClient()

  const { data: store } = await admin
    .from('stores')
    .select('id, is_active, is_published, moderation_status')
    .eq('id', store_id)
    .single()

  if (!store) {
    return NextResponse.json({ error: 'Toko tidak ditemukan' }, { status: 404 })
  }

  if (!store.is_active || !store.is_published || isLockedModerationStatus(store.moderation_status)) {
    return NextResponse.json({ error: 'Toko belum dapat melayani chat saat ini.' }, { status: 403 })
  }

  const chatContext = await buildStoreChatContext(store_id)
  if (!chatContext || !chatContext.settings) {
    return NextResponse.json({ error: 'Asisten AI belum aktif untuk toko ini.' }, { status: 403 })
  }

  let { data: conversation } = await admin
    .from('chatbot_conversations')
    .select('id')
    .eq('store_id', store_id)
    .eq('session_id', sessionId)
    .maybeSingle()

  if (!conversation) {
    const { data: newConversation } = await admin
      .from('chatbot_conversations')
      .insert({ store_id, session_id: sessionId })
      .select('id')
      .single()
    conversation = newConversation
  }

  if (!conversation) {
    return NextResponse.json({ error: 'Gagal memulai percakapan' }, { status: 500 })
  }

  const { data: historyRows } = await admin
    .from('chatbot_messages')
    .select('role, content')
    .eq('conversation_id', conversation.id)
    .order('created_at', { ascending: false })
    .limit(20)

  const history: ChatMessage[] = (historyRows || []).reverse().map((row: any) => ({
    role: row.role,
    content: row.content,
  }))

  const reply = await callChatbot({
    storeId: store_id,
    settings: chatContext.settings,
    contextBlock: chatContext.contextBlock,
    waNumber: chatContext.waNumber,
    history,
    userMessage: trimmedMessage,
  })

  // Both rows go in one insert, so a column default would give them the same
  // created_at and the pair could come back swapped on the next turn. Give the
  // reply an explicitly later timestamp.
  const userAt = new Date()
  const replyAt = new Date(userAt.getTime() + 1)
  await admin.from('chatbot_messages').insert([
    { conversation_id: conversation.id, role: 'user', content: trimmedMessage, created_at: userAt.toISOString() },
    { conversation_id: conversation.id, role: 'assistant', content: reply, created_at: replyAt.toISOString() },
  ])

  return NextResponse.json({ reply, session_id: sessionId })
}
