import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { ensureSchema, getDb, isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "db_not_configured" }, { status: 503 });
  }

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "invalid_id" }, { status: 400 });
  }

  try {
    await ensureSchema();
    const sql = getDb();
    await sql`
      DELETE FROM public.slab_verifications
      WHERE id = ${id}::uuid AND user_id = ${session.user.id}
    `;
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json(
      { error: "db_error", message: "Could not delete verification." },
      { status: 500 }
    );
  }
}
