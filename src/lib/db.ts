import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let cachedSql: NeonQueryFunction<false, false> | null = null;
let schemaReadyPromise: Promise<void> | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getDb(): NeonQueryFunction<false, false> {
  if (cachedSql) {
    return cachedSql;
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured.");
  }
  cachedSql = neon(url);
  return cachedSql;
}

export async function ensureSchema(): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      const sql = getDb();
      await sql`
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
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_slab_verifications_user_created
          ON public.slab_verifications (user_id, created_at DESC)
      `;
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
}
