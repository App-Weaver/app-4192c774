import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

interface AnalyzeRequestBody {
  mode?: "authenticity_report" | "extract_cert";
  certNumber?: string;
  cardName?: string;
  cardSet?: string;
  cardYear?: string;
  grade?: string;
  labelType?: string;
  metrics?: {
    overall: number;
    structure: number;
    edges: number;
    color: number;
    labelZone: number;
    cardZone: number;
    verdict: string;
  };
  userNotes?: string;
  rawLabelText?: string;
}

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "unauthorized", message: "Please sign in to use AI inspection." },
      { status: 401 }
    );
  }

  const aiUrl = process.env.APP_GENERATOR_AI_URL?.trim();
  const aiToken = process.env.APP_GENERATOR_AI_TOKEN?.trim();

  if (!aiUrl || !aiToken) {
    return NextResponse.json(
      {
        error: "ai_unavailable",
        message: "AI inspection is not enabled in this environment.",
      },
      { status: 503 }
    );
  }

  let body: AnalyzeRequestBody;
  try {
    body = (await request.json()) as AnalyzeRequestBody;
  } catch {
    return NextResponse.json(
      { error: "invalid_json", message: "Invalid request payload." },
      { status: 400 }
    );
  }

  const mode = body.mode === "extract_cert" ? "extract_cert" : "authenticity_report";

  let operation: "summarize" | "extract";
  let input: string;
  let instructions: string;
  let maxOutputTokens: number;

  if (mode === "extract_cert") {
    const rawText = clampString(body.rawLabelText, 2000);
    if (!rawText) {
      return NextResponse.json(
        { error: "missing_input", message: "Provide label text to extract the cert ID." },
        { status: 400 }
      );
    }
    operation = "extract";
    input = rawText;
    instructions =
      "Extract only the PSA certification number (5 to 12 digits) from this PSA slab label text. Return ONLY the digits, or NONE if no cert number is present.";
    maxOutputTokens = 32;
  } else {
    const certNumber = clampString(body.certNumber, 20) || "Unknown";
    const cardName = clampString(body.cardName, 140) || "Pokémon TCG Card";
    const cardSet = clampString(body.cardSet, 120) || "Unknown Set";
    const cardYear = clampString(body.cardYear, 12) || "Unknown Year";
    const grade = clampString(body.grade, 40) || "Unknown Grade";
    const labelType = clampString(body.labelType, 60) || "Standard";
    const userNotes = clampString(body.userNotes, 800);
    const m = body.metrics;

    if (!m || typeof m.overall !== "number") {
      return NextResponse.json(
        {
          error: "missing_metrics",
          message: "Run a visual comparison first to generate an AI authenticity review.",
        },
        { status: 400 }
      );
    }

    operation = "summarize";
    input = [
      `PSA Cert #: ${certNumber}`,
      `Card: ${cardYear} ${cardSet} — ${cardName}`,
      `Grade: ${grade} (${labelType} label)`,
      `Visual Comparison Scores:`,
      `- Overall Similarity: ${m.overall.toFixed(1)}% (${m.verdict})`,
      `- Structural Match (SSIM): ${m.structure.toFixed(1)}%`,
      `- Edge & Font Alignment: ${m.edges.toFixed(1)}%`,
      `- Color Distribution Match: ${m.color.toFixed(1)}%`,
      `- PSA Flip Label Zone: ${m.labelZone.toFixed(1)}%`,
      `- Card Art & Case Zone: ${m.cardZone.toFixed(1)}%`,
      userNotes ? `Collector Physical Observations: ${userNotes}` : "Collector Physical Observations: None provided.",
    ]
      .join("\n")
      .slice(0, 8000);

    instructions =
      "Write a concise plain-text authenticity inspection summary for a Pokémon TCG collector in 3-5 short bullet points: interpret the similarity scores, flag any specific PSA counterfeit red flags to verify in hand (flip font 'G' and '2', lighthouse hologram, frosted sonic weld seams, holo pattern), and state a clear next step. No markdown HTML.";
    maxOutputTokens = 280;
  }

  const safeKey = `slab-${session.user.id.replace(/[^A-Za-z0-9._:-]/g, "").slice(0, 32)}-${Date.now()}`;

  try {
    const aiRes = await fetch(aiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${aiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        operation,
        input,
        instructions,
        maxOutputTokens,
        idempotencyKey: safeKey,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });

    if (!aiRes.ok) {
      let upstreamCode = "";
      try {
        const errJson = (await aiRes.json()) as { error?: string; code?: string };
        upstreamCode = errJson.error || errJson.code || "";
      } catch {
        // ignore parse errors
      }

      if (aiRes.status === 403) {
        return NextResponse.json(
          {
            error: upstreamCode || "ai_disabled",
            message: "AI authenticity summaries are currently disabled for this app.",
          },
          { status: 403 }
        );
      }

      if (aiRes.status === 429) {
        return NextResponse.json(
          {
            error: upstreamCode || "quota_exceeded",
            message:
              upstreamCode === "rate_limited" || upstreamCode === "concurrency_limited"
                ? "AI inspection is temporarily rate-limited. Please wait a moment and try again."
                : "AI inspection quota has been reached for now. Your visual comparison and similarity rating remain fully available.",
          },
          { status: 429 }
        );
      }

      if (aiRes.status === 503) {
        return NextResponse.json(
          {
            error: upstreamCode || "unavailable",
            message:
              upstreamCode === "platform_quota_exceeded"
                ? "Platform AI quota is temporarily reached. Please try again later."
                : "AI inspection service is temporarily unavailable.",
          },
          { status: 503 }
        );
      }

      return NextResponse.json(
        {
          error: "ai_request_failed",
          message: "Could not complete AI inspection right now.",
        },
        { status: 502 }
      );
    }

    const data = (await aiRes.json()) as { output?: unknown };
    const output = typeof data.output === "string" ? data.output.trim() : "";

    return NextResponse.json({ output });
  } catch {
    return NextResponse.json(
      {
        error: "unavailable",
        message: "AI inspection service could not be reached.",
      },
      { status: 503 }
    );
  }
}
