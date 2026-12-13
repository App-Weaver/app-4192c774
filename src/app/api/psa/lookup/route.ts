import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import type { PsaCertData } from "@/lib/types";

export const dynamic = "force-dynamic";

interface PsaApiCertResponse {
  PSACert?: {
    CertNumber?: string;
    SpecNumber?: string;
    LabelType?: string;
    Year?: string;
    Brand?: string;
    Category?: string;
    CardNumber?: string;
    Subject?: string;
    Variety?: string;
    CardGrade?: string;
    TotalPopulation?: number;
    PopulationHigher?: number;
  };
}

interface PsaApiImageItem {
  IsFrontImage?: boolean;
  ImageURL?: string;
}

function sanitizeCertNumber(raw: string): string {
  return raw.replace(/\D/g, "").trim();
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

async function fetchFromPsaApi(
  certNumber: string,
  token: string
): Promise<PsaCertData | null> {
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  };

  const [certRes, imagesRes] = await Promise.all([
    fetch(
      `https://api.psacard.com/publicapi/cert/GetByCertNumber/${encodeURIComponent(certNumber)}`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(10000) }
    ),
    fetch(
      `https://api.psacard.com/publicapi/cert/GetImagesByCertNumber/${encodeURIComponent(certNumber)}`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(10000) }
    ).catch(() => null),
  ]);

  if (!certRes.ok) {
    return null;
  }

  const certJson = (await certRes.json()) as PsaApiCertResponse;
  const cert = certJson.PSACert;
  if (!cert || !cert.CertNumber) {
    return null;
  }

  let frontImageUrl: string | null = null;
  let backImageUrl: string | null = null;

  if (imagesRes && imagesRes.ok) {
    try {
      const imagesJson = (await imagesRes.json()) as PsaApiImageItem[];
      if (Array.isArray(imagesJson)) {
        const front = imagesJson.find((i) => i.IsFrontImage && i.ImageURL);
        const back = imagesJson.find((i) => i.IsFrontImage === false && i.ImageURL);
        frontImageUrl = front?.ImageURL ?? imagesJson[0]?.ImageURL ?? null;
        backImageUrl = back?.ImageURL ?? null;
      }
    } catch {
      // Images endpoint optional
    }
  }

  const subjectParts = [cert.Subject, cert.Variety].filter(Boolean);

  return {
    certNumber: cert.CertNumber || certNumber,
    subject: subjectParts.join(" — ") || "Pokémon TCG Card",
    brand: cert.Brand || "POKEMON",
    year: cert.Year || "",
    category: cert.Category || "TCG Cards",
    cardNumber: cert.CardNumber || "",
    grade: cert.CardGrade || "Graded",
    labelType: cert.LabelType || "Lighthouse",
    totalPopulation:
      typeof cert.TotalPopulation === "number" ? cert.TotalPopulation : null,
    populationHigher:
      typeof cert.PopulationHigher === "number" ? cert.PopulationHigher : null,
    frontImageUrl,
    backImageUrl,
    psaCertUrl: `https://www.psacard.com/cert/${certNumber}`,
    source: "psa_api",
  };
}

async function fetchFromPublicPsaPage(
  certNumber: string
): Promise<PsaCertData | null> {
  const psaCertUrl = `https://www.psacard.com/cert/${certNumber}`;
  try {
    const res = await fetch(psaCertUrl, {
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) {
      return null;
    }

    const html = await res.text();
    if (
      html.includes("Just a moment") ||
      html.includes("cf-browser-verification") ||
      html.includes("Attention Required! | Cloudflare")
    ) {
      return null;
    }

    const cloudfrontMatches = Array.from(
      html.matchAll(
        /https:\/\/[a-z0-9-]+\.cloudfront\.net\/cert\/[a-zA-Z0-9/_-]+\.(?:jpg|jpeg|png|webp)/gi
      )
    ).map((m) => m[0]);

    const uniqueImages = Array.from(new Set(cloudfrontMatches));
    const frontImageUrl =
      uniqueImages.find((u) => /large|front/i.test(u)) ||
      uniqueImages[0] ||
      null;
    const backImageUrl =
      uniqueImages.find((u) => u !== frontImageUrl && /back/i.test(u)) ||
      uniqueImages[1] ||
      null;

    const ogTitleMatch = html.match(
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i
    );
    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    const rawTitle = decodeHtmlEntities(
      ogTitleMatch?.[1] || titleMatch?.[1] || ""
    );

    if (!frontImageUrl && !rawTitle.includes(certNumber)) {
      return null;
    }

    const gradeMatch = html.match(
      /(?:GEM\s+MT\s+10|MINT\s+9|NM-MT\s+8|NM\s+7|EX-MT\s+6|EX\s+5|VG-EX\s+4|VG\s+3|GOOD\s+2|PR\s+1|PSA\s+\d+(?:\.\d)?)/i
    );

    const cleanedTitle = rawTitle
      .replace(/\s*\|\s*PSA.*$/i, "")
      .replace(new RegExp(`#?${certNumber}`, "g"), "")
      .trim();

    return {
      certNumber,
      subject: cleanedTitle || `PSA Cert #${certNumber}`,
      brand: "PSA Certified",
      year: cleanedTitle.match(/\b(199\d|20[0-2]\d)\b/)?.[1] || "",
      category: "TCG Cards",
      cardNumber: "",
      grade: gradeMatch?.[0] || "PSA Graded",
      labelType: "PSA Standard",
      totalPopulation: null,
      populationHigher: null,
      frontImageUrl,
      backImageUrl,
      psaCertUrl,
      source: "psa_public",
    };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "unauthorized", message: "Please sign in to look up PSA certs." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawCert = searchParams.get("cert") || "";
  const certNumber = sanitizeCertNumber(rawCert);

  if (certNumber.length < 5 || certNumber.length > 12) {
    return NextResponse.json(
      {
        error: "invalid_cert",
        message: "Enter a valid PSA certification number (5–12 digits).",
      },
      { status: 400 }
    );
  }

  const psaApiToken = process.env.PSA_API_TOKEN?.trim() || "";
  const psaCertUrl = `https://www.psacard.com/cert/${certNumber}`;

  if (psaApiToken) {
    const apiData = await fetchFromPsaApi(certNumber, psaApiToken);
    if (apiData) {
      return NextResponse.json({
        found: true,
        needsApiToken: false,
        cert: apiData,
      });
    }
  }

  const publicData = await fetchFromPublicPsaPage(certNumber);
  if (publicData) {
    return NextResponse.json({
      found: true,
      needsApiToken: !psaApiToken && !publicData.frontImageUrl,
      cert: publicData,
    });
  }

  return NextResponse.json({
    found: false,
    needsApiToken: !psaApiToken,
    certNumber,
    psaCertUrl,
    message: psaApiToken
      ? `No official PSA scan was returned for cert #${certNumber}. Check the cert number on PSA's site or upload/paste the official PSA photo below.`
      : `Direct PSA API lookup requires PSA_API_TOKEN to be configured in environment variables. You can open the official PSA cert page for #${certNumber} and paste/upload the official scan below to run the visual comparison.`,
  });
}
