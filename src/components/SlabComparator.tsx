"use client";

import { useState } from "react";
import {
  Columns2,
  Layers,
  SlidersHorizontal,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
  Grid2x2,
} from "lucide-react";
import {
  DEFAULT_ALIGNMENT,
  type AlignmentTransform,
} from "@/lib/similarity";

interface SlabComparatorProps {
  userImageSrc: string;
  officialImageSrc: string;
  alignment: AlignmentTransform;
  onAlignmentChange: (next: AlignmentTransform) => void;
  onAutoAlign: () => Promise<void>;
  autoAligning: boolean;
}

type CompareMode = "side-by-side" | "stacked";
type OverlayBlend = "normal" | "difference" | "split";

export function SlabComparator({
  userImageSrc,
  officialImageSrc,
  alignment,
  onAlignmentChange,
  onAutoAlign,
  autoAligning,
}: SlabComparatorProps) {
  const [mode, setMode] = useState<CompareMode>("stacked");
  const [opacity, setOpacity] = useState<number>(50);
  const [blend, setBlend] = useState<OverlayBlend>("normal");
  const [splitPercent, setSplitPercent] = useState<number>(50);
  const [zoom, setZoom] = useState<number>(1);
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [showAlignControls, setShowAlignControls] = useState<boolean>(false);

  const userTransformStyle = {
    transform: `translate(${alignment.offsetX}%, ${alignment.offsetY}%) scale(${alignment.scale * zoom}) rotate(${alignment.rotation}deg)`,
  };

  const officialTransformStyle = {
    transform: `scale(${zoom})`,
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-3">
        <div className="inline-flex rounded-xl bg-slate-200/75 p-1">
          <button
            type="button"
            onClick={() => setMode("side-by-side")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              mode === "side-by-side"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            Side by Side
          </button>
          <button
            type="button"
            onClick={() => setMode("stacked")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              mode === "stacked"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Stacked Transparency
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              aria-label="Zoom out"
              className="rounded p-0.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[2.75rem] text-center font-mono text-[11px] font-medium text-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
              aria-label="Zoom in"
              className="rounded p-0.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              showGrid
                ? "border-[#C81E2B]/40 bg-[#C81E2B]/10 text-[#C81E2B]"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Grid2x2 className="h-3.5 w-3.5" />
            Grid
          </button>

          <button
            type="button"
            onClick={() => void onAutoAlign()}
            disabled={autoAligning}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#C81E2B]" />
            {autoAligning ? "Aligning..." : "Auto-Align"}
          </button>

          <button
            type="button"
            onClick={() => setShowAlignControls((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              showAlignControls
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Fine Align
          </button>
        </div>
      </div>

      {/* Stacked Transparency Controls */}
      {mode === "stacked" && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Overlay:</span>
            {(["normal", "difference", "split"] as OverlayBlend[]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBlend(b)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition ${
                  blend === b
                    ? "bg-[#C81E2B] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {b === "normal"
                  ? "Transparency"
                  : b === "difference"
                    ? "Difference"
                    : "Split Wipe"}
              </button>
            ))}
          </div>

          {blend !== "split" ? (
            <div className="flex flex-1 min-w-[220px] max-w-md items-center gap-3">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                Your Photo
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                aria-label="Official PSA photo opacity"
                className="w-full accent-[#C81E2B] cursor-pointer"
              />
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                Official ({opacity}%)
              </span>
            </div>
          ) : (
            <div className="flex flex-1 min-w-[220px] max-w-md items-center gap-3">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                Split Curtain
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={splitPercent}
                onChange={(e) => setSplitPercent(Number(e.target.value))}
                aria-label="Split curtain position"
                className="w-full accent-[#C81E2B] cursor-pointer"
              />
              <span className="font-mono text-xs text-slate-600 w-9 text-right">
                {splitPercent}%
              </span>
            </div>
          )}
        </div>
      )}

      {/* Fine Alignment Controls */}
      {showAlignControls && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs animate-fade-in">
          <label className="flex flex-col gap-1">
            <span className="flex justify-between text-slate-600 font-medium">
              <span>Offset X</span>
              <span className="font-mono">{alignment.offsetX}%</span>
            </span>
            <input
              type="range"
              min={-20}
              max={20}
              step={0.5}
              value={alignment.offsetX}
              onChange={(e) =>
                onAlignmentChange({ ...alignment, offsetX: Number(e.target.value) })
              }
              className="accent-[#C81E2B]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="flex justify-between text-slate-600 font-medium">
              <span>Offset Y</span>
              <span className="font-mono">{alignment.offsetY}%</span>
            </span>
            <input
              type="range"
              min={-20}
              max={20}
              step={0.5}
              value={alignment.offsetY}
              onChange={(e) =>
                onAlignmentChange({ ...alignment, offsetY: Number(e.target.value) })
              }
              className="accent-[#C81E2B]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="flex justify-between text-slate-600 font-medium">
              <span>Scale</span>
              <span className="font-mono">{Math.round(alignment.scale * 100)}%</span>
            </span>
            <input
              type="range"
              min={0.8}
              max={1.25}
              step={0.01}
              value={alignment.scale}
              onChange={(e) =>
                onAlignmentChange({ ...alignment, scale: Number(e.target.value) })
              }
              className="accent-[#C81E2B]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="flex justify-between text-slate-600 font-medium">
              <span>Rotate</span>
              <span className="font-mono">{alignment.rotation}°</span>
            </span>
            <input
              type="range"
              min={-10}
              max={10}
              step={0.5}
              value={alignment.rotation}
              onChange={(e) =>
                onAlignmentChange({ ...alignment, rotation: Number(e.target.value) })
              }
              className="accent-[#C81E2B]"
            />
          </label>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => onAlignmentChange({ ...DEFAULT_ALIGNMENT })}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      )}

      {/* Visual Comparison Stage */}
      <div className="p-4 sm:p-6 bg-slate-100/70">
        {mode === "side-by-side" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Your Slab Photo
                </span>
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  Uploaded
                </span>
              </div>
              <div className="relative aspect-[5/8] w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-inner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={userImageSrc}
                  alt="Your uploaded PSA slab"
                  style={userTransformStyle}
                  className="h-full w-full object-contain transition-transform duration-150"
                />
                {showGrid && <AlignmentGrid />}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#C81E2B]">
                  Official PSA Scan
                </span>
                <span className="rounded-full bg-[#C81E2B]/10 px-2 py-0.5 text-[11px] font-semibold text-[#C81E2B]">
                  Reference
                </span>
              </div>
              <div className="relative aspect-[5/8] w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-inner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={officialImageSrc}
                  alt="Official PSA slab scan"
                  style={officialTransformStyle}
                  className="h-full w-full object-contain transition-transform duration-150"
                />
                {showGrid && <AlignmentGrid />}
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-[420px]">
            <div className="mb-2 flex items-center justify-between px-1 text-xs text-slate-500">
              <span className="font-semibold uppercase tracking-wider">
                {blend === "difference"
                  ? "Difference Overlay (bright = mismatch)"
                  : blend === "split"
                    ? "Split Curtain (Left: Yours · Right: Official)"
                    : "Stacked Transparency Overlay"}
              </span>
            </div>
            <div className="relative aspect-[5/8] w-full overflow-hidden rounded-xl border border-slate-300 bg-white shadow-md">
              {/* Base layer: User photo */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={userImageSrc}
                alt="Your PSA slab"
                style={userTransformStyle}
                className="absolute inset-0 h-full w-full object-contain transition-transform duration-150"
              />

              {/* Top layer: Official PSA scan */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={
                  blend === "split"
                    ? { clipPath: `inset(0 0 0 ${splitPercent}%)` }
                    : undefined
                }
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={officialImageSrc}
                  alt="Official PSA slab overlay"
                  style={{
                    ...officialTransformStyle,
                    opacity: blend === "split" ? 1 : opacity / 100,
                    mixBlendMode: blend === "difference" ? "difference" : "normal",
                  }}
                  className="h-full w-full object-contain transition-transform duration-150"
                />
              </div>

              {blend === "split" && (
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#C81E2B] shadow-[0_0_8px_rgba(200,30,43,0.7)]"
                  style={{ left: `${splitPercent}%` }}
                />
              )}

              {showGrid && <AlignmentGrid />}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AlignmentGrid() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgba(200,30,43,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(200,30,43,0.18) 1px, transparent 1px)",
        backgroundSize: "12.5% 12.5%",
      }}
    >
      {/* PSA Flip boundary guide at ~24% height */}
      <div className="absolute left-0 right-0 top-[24%] border-t-2 border-dashed border-[#C81E2B]/50" />
    </div>
  );
}
