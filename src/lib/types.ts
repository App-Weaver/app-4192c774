export type VerificationVerdict =
  | "high_match"
  | "review_carefully"
  | "low_match";

export interface PsaCertData {
  certNumber: string;
  subject: string;
  brand: string;
  year: string;
  category: string;
  cardNumber: string;
  grade: string;
  labelType: string;
  totalPopulation: number | null;
  populationHigher: number | null;
  frontImageUrl: string | null;
  backImageUrl: string | null;
  psaCertUrl: string;
  source: "psa_api" | "psa_public" | "manual" | "sample";
}

export interface SimilarityMetrics {
  overall: number;
  structure: number;
  edges: number;
  color: number;
  labelZone: number;
  cardZone: number;
  verdict: VerificationVerdict;
}

export interface SavedVerification {
  id: string;
  cert_number: string;
  card_name: string;
  card_set: string | null;
  card_year: string | null;
  grade: string | null;
  label_type: string | null;
  similarity_overall: number;
  similarity_structure: number | null;
  similarity_edges: number | null;
  similarity_color: number | null;
  similarity_label_zone: number | null;
  similarity_card_zone: number | null;
  verdict: VerificationVerdict;
  official_image_url: string | null;
  user_notes: string | null;
  ai_summary: string | null;
  created_at: string;
}
