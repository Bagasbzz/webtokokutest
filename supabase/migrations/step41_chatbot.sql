-- ============================================================
-- STEP 41: AI CHATBOT ASISTEN TOKO
-- ============================================================

CREATE TABLE IF NOT EXISTS store_chatbot_settings (
  store_id UUID PRIMARY KEY REFERENCES stores(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT false,
  bot_name TEXT NOT NULL DEFAULT 'Asisten Toko',
  tone TEXT NOT NULL DEFAULT 'ramah' CHECK (tone IN ('ramah', 'santai', 'formal')),
  greeting_message TEXT,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chatbot_faq_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chatbot_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chatbot_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES chatbot_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chatbot_faq_store_id ON chatbot_faq_entries(store_id);
CREATE INDEX IF NOT EXISTS idx_chatbot_conversations_store_id ON chatbot_conversations(store_id);
CREATE INDEX IF NOT EXISTS idx_chatbot_conversations_session_id ON chatbot_conversations(store_id, session_id);
CREATE INDEX IF NOT EXISTS idx_chatbot_messages_conversation_id ON chatbot_messages(conversation_id);

ALTER TABLE store_chatbot_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_faq_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_messages ENABLE ROW LEVEL SECURITY;

-- Seller mengelola settings & FAQ toko sendiri lewat RLS biasa (pola sama seperti halaman pengaturan lain).
-- Percakapan pelanggan (conversations/messages) HANYA ditulis/dibaca lewat service-role di API route,
-- jadi tidak ada kebijakan publik untuk dua tabel itu -- pembeli tidak pernah akses Supabase langsung.

DROP POLICY IF EXISTS "chatbot_settings_select_owner" ON store_chatbot_settings;
CREATE POLICY "chatbot_settings_select_owner" ON store_chatbot_settings
  FOR SELECT TO authenticated
  USING (
    store_id IN (
      SELECT id FROM stores WHERE seller_id IN (
        SELECT id FROM sellers WHERE user_id = auth.uid()
      )
    ) OR EXISTS (
      SELECT 1 FROM sellers WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "chatbot_settings_upsert_owner" ON store_chatbot_settings;
CREATE POLICY "chatbot_settings_upsert_owner" ON store_chatbot_settings
  FOR INSERT TO authenticated
  WITH CHECK (
    store_id IN (
      SELECT id FROM stores WHERE seller_id IN (
        SELECT id FROM sellers WHERE user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "chatbot_settings_update_owner" ON store_chatbot_settings;
CREATE POLICY "chatbot_settings_update_owner" ON store_chatbot_settings
  FOR UPDATE TO authenticated
  USING (
    store_id IN (
      SELECT id FROM stores WHERE seller_id IN (
        SELECT id FROM sellers WHERE user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "chatbot_faq_select_owner" ON chatbot_faq_entries;
CREATE POLICY "chatbot_faq_select_owner" ON chatbot_faq_entries
  FOR SELECT TO authenticated
  USING (
    store_id IN (
      SELECT id FROM stores WHERE seller_id IN (
        SELECT id FROM sellers WHERE user_id = auth.uid()
      )
    ) OR EXISTS (
      SELECT 1 FROM sellers WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "chatbot_faq_insert_owner" ON chatbot_faq_entries;
CREATE POLICY "chatbot_faq_insert_owner" ON chatbot_faq_entries
  FOR INSERT TO authenticated
  WITH CHECK (
    store_id IN (
      SELECT id FROM stores WHERE seller_id IN (
        SELECT id FROM sellers WHERE user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "chatbot_faq_update_owner" ON chatbot_faq_entries;
CREATE POLICY "chatbot_faq_update_owner" ON chatbot_faq_entries
  FOR UPDATE TO authenticated
  USING (
    store_id IN (
      SELECT id FROM stores WHERE seller_id IN (
        SELECT id FROM sellers WHERE user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "chatbot_faq_delete_owner" ON chatbot_faq_entries;
CREATE POLICY "chatbot_faq_delete_owner" ON chatbot_faq_entries
  FOR DELETE TO authenticated
  USING (
    store_id IN (
      SELECT id FROM stores WHERE seller_id IN (
        SELECT id FROM sellers WHERE user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "chatbot_conversations_select_owner" ON chatbot_conversations;
CREATE POLICY "chatbot_conversations_select_owner" ON chatbot_conversations
  FOR SELECT TO authenticated
  USING (
    store_id IN (
      SELECT id FROM stores WHERE seller_id IN (
        SELECT id FROM sellers WHERE user_id = auth.uid()
      )
    ) OR EXISTS (
      SELECT 1 FROM sellers WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "chatbot_messages_select_owner" ON chatbot_messages;
CREATE POLICY "chatbot_messages_select_owner" ON chatbot_messages
  FOR SELECT TO authenticated
  USING (
    conversation_id IN (
      SELECT id FROM chatbot_conversations WHERE store_id IN (
        SELECT id FROM stores WHERE seller_id IN (
          SELECT id FROM sellers WHERE user_id = auth.uid()
        )
      )
    ) OR EXISTS (
      SELECT 1 FROM sellers WHERE user_id = auth.uid() AND role = 'admin'
    )
  );
