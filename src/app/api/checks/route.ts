import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { ensureSchema, getDb, isDatabaseConfigured } from "@/lib/db";
import type { SavedVerification, VerificationVerdict } from "@/lib/types";

export const dynamic = "force-dynamic";

function normalizeVerdict(value: unknown): VerificationVerdict {
  if (value === "high_match" || value === "review_carefully" || value === "low_match") {
    return value;
  }
  return "review_carefully";
}

function clampScore(value: unknown): number | null {
  if (typeof value !== "number" || Number.isNaN(value)) return null;
  return Math.max(0, Math.min(100, Math.round(value * 100) / 100));
}

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      checks: [],
      dbConfigured: false,
    });
  }

  try {
    await ensureSchema();
    const sql = getDb();
    const rows = await sql`
      SELECT
        id,
        cert_number,
        card_name,
        card_set,
        card_year,
        grade,
        label_type,
        similarity_overall::float AS similarity_overall,
        similarity_structure::float AS similarity_structure,
        similarity_edges::float AS similarity_edges,
        similarity_color::float AS similarity_color,
        similarity_label_zone::float AS similarity_label_zone,
        similarity_card_zone::float AS similarity_card_zone,
        verdict,
        official_image_url,
        user_notes,
        ai_summary,
        created_at
      FROM public.slab_verifications
      WHERE user_id = ${session.user.id}
      ORDER BY created_at DESC
      LIMIT 50
    `;

    return NextResponse.json({
      checks: rows as unknown as SavedVerification[],
      dbConfigured: true,
    });
  } catch {
    return NextResponse.json(
      { error: "db_error", message: "Could not load verification history." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "db_not_configured", message: "Database is not configured." },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const certNumber = String(body.certNumber || "").replace(/\D/g, "").slice(0, 20);
  const cardName = String(body.cardName || "Pokémon TCG Slab").trim().slice(0, 160);
  const overall = clampScore(body.similarityOverall);

  if (!certNumber || overall === null) {
    return NextResponse.json(
      { error: "invalid_input", message: "Cert number and similarity score are required." },
      { status: 400 }
    );
  }

  const cardSet = body.cardSet ? String(body.cardSet).trim().slice(0, 140) : null;
  const cardYear = body.cardYear ? String(body.cardYear).trim().slice(0, 16) : null;
  const grade = body.grade ? String(body.grade).trim().slice(0, 50) : null;
  const labelType = body.labelType ? String(body.labelType).trim().slice(0, 60) : null;
  const verdict = normalizeVerdict(body.verdict);
  const officialImageUrl = body.officialImageUrl
    ? String(body.officialImageUrl).trim().slice(0, 500)
    : null;
  const userNotes = body.userNotes ? String(body.userNotes).trim().slice(0, 1000) : null;
  const aiSummary = body.aiSummary ? String(body.aiSummary).trim().slice(0, 2500) : null;

  try {
    await ensureSchema();
    const sql = getDb();
    const inserted = await sql`
      INSERT INTO public.slab_verifications (
        user_id,
        cert_number,
        card_name,
        card_set,
        card_year,
        grade,
        label_type,
        similarity_overall,
        similarity_structure,
        similarity_edges,
        similarity_color,
        similarity_label_zone,
        similarity_card_zone,
        verdict,
        official_image_url,
        user_notes,
        ai_summary
      ) VALUES (
        ${session.user.id},
        ${certNumber},
        ${cardName},
        ${cardSet},
        ${cardYear},
        ${grade},
        ${labelType},
        ${overall},
        ${clampScore(body.similarityStructure)},
        ${clampScore(body.similarityEdges)},
        ${clampScore(body.similarityColor)},
        ${clampScore(body.similarityLabelZone)},
        ${clampScore(body.similarityCardZone)},
        ${verdict},
        ${officialImageUrl},
        ${userNotes},
        ${aiSummary}
      )
      RETURNING
        id,
        cert_number,
        card_name,
        card_set,
        card_year,
        grade,
        label_type,
        similarity_overall::float AS similarity_overall,
        similarity_structure::float AS similarity_structure,
        similarity_edges::float AS similarity_edges,
        similarity_color::float AS similarity_color,
        similarity_label_zone::float AS similarity_label_zone,
        similarity_card_zone::float AS similarity_card_zone,
        verdict,
        official_image_url,
        user_notes,
        ai_summary,
        created_at
    `;

    return NextResponse.json({ check: inserted[0] }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "db_error", message: "Could not save verification check." },
      { status: 500 }
    );
  }
}
