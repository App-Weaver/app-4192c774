"use client";

import { ShieldCheck, ShieldAlert, AlertTriangle } from "lucide-react";
import type { SimilarityMetrics } from "@/lib/types";

interface SimilarityScoreCardProps {
  metrics: SimilarityMetrics | null;
  computing: boolean;
}

const VERDICT_CONFIG = {
  high_match: {
    label: "Strong Visual Match",
    description:
      "Typography, slab proportions, and card zones closely match the official PSA reference.",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    ringColor: "#059669",
    Icon: ShieldCheck,
  },
  review_carefully: {
    label: "Review Carefully",
    description:
      "Moderate match. Lighting or slight angle shifts may cause variance—use Difference or Transparency overlay to inspect the flip font and edges.",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    ringColor: "#D97706",
    Icon: AlertTriangle,
  },
  low_match: {
    label: "Low Match — Potential Fake",
    description:
      "Significant visual divergence detected. Verify alignment first, then closely check PSA label typography, red border hue, and card centering.",
    badgeClass: "bg-red-50 text-[#C81E2B] border-red-200",
    ringColor: "#C81E2B",
    Icon: ShieldAlert,
  },
} as const;

export function SimilarityScoreCard({
  metrics,
  computing,
}: SimilarityScoreCardProps) {
  if (computing && !metrics) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#C81E2B] border-t-transparent" />
          Computing visual similarity rating...
        </div>
      </div>
    );
  }

  if (!metrics) return null;

  const cfg = VERDICT_CONFIG[metrics.verdict];
  const Icon = cfg.Icon;
  const circumference = 2 * Math.PI * 36;
  const dashOffset = circumference * (1 - metrics.overall / 100);

  const subScores = [
    { label: "Structural Match (SSIM)", value: metrics.structure },
    { label: "Edge & Font Alignment", value: metrics.edges },
    { label: "Color Distribution", value: metrics.color },
    { label: "PSA Flip Label Zone", value: metrics.labelZone },
    { label: "Card Art & Case Zone", value: metrics.cardZone },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center gap-5">
        {/* Radial gauge */}
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
          <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88">
            <circle
              cx="44"
              cy="44"
              r="36"
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="8"
            />
            <circle
              cx="44"
              cy="44"
              r="36"
              fill="none"
              stroke={cfg.ringColor}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-500 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-xl font-bold text-slate-900">
              {Math.round(metrics.overall)}%
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Match
            </span>
          </div>
        </div>

        {/* Verdict details */}
        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${cfg.badgeClass}`}
            >
              <Icon className="h-3.5 w-3.5" />
              {cfg.label}
            </span>
            {computing && (
              <span className="text-xs text-slate-400">Updating...</span>
            )}
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            {cfg.description}
          </p>
        </div>
      </div>

      {/* Sub-score bars */}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 border-t border-slate-100 pt-4">
        {subScores.map((item) => (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">{item.label}</span>
              <span className="font-mono font-semibold text-slate-900">
                {item.value.toFixed(1)}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full transition-[width] duration-500 ease-out"
                style={{
                  width: `${Math.max(2, Math.min(100, item.value))}%`,
                  backgroundColor:
                    item.value >= 78
                      ? "#059669"
                      : item.value >= 55
                        ? "#D97706"
                        : "#C81E2B",
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
