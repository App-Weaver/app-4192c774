-- App-owned schema migration (does not touch managed neon_auth schema)
CREATE TABLE IF NOT EXISTS public.slab_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  cert_number TEXT NOT NULL,
  card_name TEXT NOT NULL,
  card_set TEXT,
  card_year TEXT,
  grade TEXT,
  label_type TEXT,
  similarity_overall NUMERIC(5, 2) NOT NULL,
  similarity_structure NUMERIC(5, 2),
  similarity_edges NUMERIC(5, 2),
  similarity_color NUMERIC(5, 2),
  similarity_label_zone NUMERIC(5, 2),
  similarity_card_zone NUMERIC(5, 2),
  verdict TEXT NOT NULL,
  official_image_url TEXT,
  user_notes TEXT,
  ai_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_slab_verifications_user_created
  ON public.slab_verifications (user_id, created_at DESC);
