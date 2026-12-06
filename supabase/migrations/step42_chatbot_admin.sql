-- ============================================================
-- STEP 42: CHATBOT USAGE LOG + ADMIN KILL SWITCH FLAG
-- ============================================================

CREATE TABLE IF NOT EXISTS chatbot_api_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('success', 'error', 'skipped_quota')),
  status_code INT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chatbot_usage_logs_store_id ON chatbot_api_usage_logs(store_id);
CREATE INDEX IF NOT EXISTS idx_chatbot_usage_logs_created_at ON chatbot_api_usage_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_chatbot_usage_logs_status ON chatbot_api_usage_logs(status);

ALTER TABLE chatbot_api_usage_logs ENABLE ROW LEVEL SECURITY;

-- Hanya admin yang boleh baca; tidak ada policy publik -- penulisan hanya lewat service-role client.
DROP POLICY IF EXISTS "chatbot_usage_logs_select_admin" ON chatbot_api_usage_logs;
CREATE POLICY "chatbot_usage_logs_select_admin" ON chatbot_api_usage_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sellers WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Kill switch global untuk fitur asisten AI (admin bisa matikan lewat tab Feature Flag / Asisten AI).
INSERT INTO feature_flags (key, name, description, enabled_globally)
VALUES ('ai_chatbot', 'Asisten AI Toko', 'Chatbot AI di halaman toko untuk menjawab pertanyaan pembeli. Matikan kalau ada masalah biaya/provider AI.', true)
ON CONFLICT (key) DO NOTHING;
