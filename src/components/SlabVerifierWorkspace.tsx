"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Upload,
  ScanBarcode,
  Search,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  History,
  LogOut,
  Trash2,
  BookmarkCheck,
  AlertCircle,
  CheckCircle2,
  Info,
  ImagePlus,
  RotateCcw,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import type { AuthenticatedUser } from "@/lib/auth/server";
import type {
  PsaCertData,
  SavedVerification,
  SimilarityMetrics,
} from "@/lib/types";
import { scanSlabBarcode, type BarcodeScanResult } from "@/lib/barcode";
import {
  autoAlignSlab,
  computeSlabSimilarity,
  DEFAULT_ALIGNMENT,
  type AlignmentTransform,
} from "@/lib/similarity";
import { buildSampleSlabs, type SampleSlabPair } from "@/lib/sampleSlabs";
import { SlabComparator } from "@/components/SlabComparator";
import { SimilarityScoreCard } from "@/components/SimilarityScoreCard";
import { CameraModal } from "@/components/CameraModal";

interface SlabVerifierWorkspaceProps {
  user: AuthenticatedUser;
}

export function SlabVerifierWorkspace({ user }: SlabVerifierWorkspaceProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const officialFileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<"verify" | "history">("verify");
  const [cameraOpen, setCameraOpen] = useState(false);

  // User slab photo & barcode state
  const [userImageSrc, setUserImageSrc] = useState<string | null>(null);
  const [scanningBarcode, setScanningBarcode] = useState(false);
  const [barcodeResult, setBarcodeResult] = useState<BarcodeScanResult | null>(null);

  // PSA lookup state
  const [certInput, setCertInput] = useState("");
  const [lookingUpPsa, setLookingUpPsa] = useState(false);
  const [psaCert, setPsaCert] = useState<PsaCertData | null>(null);
  const [lookupNotice, setLookupNotice] = useState<{
    type: "info" | "warning" | "error";
    message: string;
    psaCertUrl?: string;
    needsApiToken?: boolean;
  } | null>(null);
  const [officialImageSrc, setOfficialImageSrc] = useState<string | null>(null);
  const [officialImageSide, setOfficialImageSide] = useState<"front" | "back">("front");
  const [manualOfficialUrl, setManualOfficialUrl] = useState("");

  // Alignment & similarity
  const [alignment, setAlignment] = useState<AlignmentTransform>({
    ...DEFAULT_ALIGNMENT,
  });
  const [autoAligning, setAutoAligning] = useState(false);
  const [metrics, setMetrics] = useState<SimilarityMetrics | null>(null);
  const [computingMetrics, setComputingMetrics] = useState(false);

  // AI inspection
  const [userNotes, setUserNotes] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiError, setAiError] = useState<{
    status: number;
    message: string;
  } | null>(null);

  // Saved history
  const [savedChecks, setSavedChecks] = useState<SavedVerification[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [savingCheck, setSavingCheck] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const sampleSlabs = useMemo<SampleSlabPair[]>(() => {
    if (typeof document === "undefined") return [];
    return buildSampleSlabs();
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/checks", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { checks?: SavedVerification[] } | null) => {
        if (!cancelled && data?.checks) {
          setSavedChecks(data.checks);
        }
      })
      .catch(() => {
        // ignore
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingHistory(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const toCanvasSafeOfficialUrl = useCallback((url: string | null): string | null => {
    if (!url) return null;
    if (url.startsWith("data:") || url.startsWith("blob:")) return url;
    return `/api/psa/image?url=${encodeURIComponent(url)}`;
  }, []);

  const runPsaLookup = useCallback(
    async (certNumberRaw: string) => {
      const cleaned = certNumberRaw.replace(/\D/g, "").trim();
      if (cleaned.length < 5) {
        setLookupNotice({
          type: "error",
          message: "Enter a valid PSA certification number (5–12 digits).",
        });
        return;
      }

      setLookingUpPsa(true);
      setLookupNotice(null);
      setAiSummary(null);
      setAiError(null);
      setSavedToast(false);

      try {
        const res = await fetch(
          `/api/psa/lookup?cert=${encodeURIComponent(cleaned)}`,
          { cache: "no-store" }
        );
        const data = (await res.json()) as {
          found?: boolean;
          needsApiToken?: boolean;
          cert?: PsaCertData;
          psaCertUrl?: string;
          message?: string;
          error?: string;
        };

        if (!res.ok) {
          setLookupNotice({
            type: "error",
            message: data.message || "Could not look up that PSA cert number.",
          });
          return;
        }

        if (data.found && data.cert) {
          setPsaCert(data.cert);
          setOfficialImageSide("front");
          const imgUrl = toCanvasSafeOfficialUrl(data.cert.frontImageUrl);
          setOfficialImageSrc(imgUrl);

          if (!imgUrl) {
            setLookupNotice({
              type: "warning",
              message: data.needsApiToken
                ? "PSA cert metadata was found, but an official scan requires PSA_API_TOKEN or manual official photo upload below."
                : "PSA does not have an official Cert Verification scan on file for this older cert. You can upload a reference photo below to compare.",
              psaCertUrl: data.cert.psaCertUrl,
              needsApiToken: data.needsApiToken,
            });
          }
        } else {
          setPsaCert({
            certNumber: cleaned,
            subject: `PSA Cert #${cleaned}`,
            brand: "Pokémon TCG",
            year: "",
            category: "TCG Cards",
            cardNumber: "",
            grade: "Unverified",
            labelType: "Standard",
            totalPopulation: null,
            populationHigher: null,
            frontImageUrl: null,
            backImageUrl: null,
            psaCertUrl: data.psaCertUrl || `https://www.psacard.com/cert/${cleaned}`,
            source: "manual",
          });
          setOfficialImageSrc(null);
          setLookupNotice({
            type: "warning",
            message:
              data.message ||
              "Official PSA scan could not be fetched automatically. Open the PSA cert page or upload the official photo below.",
            psaCertUrl: data.psaCertUrl || `https://www.psacard.com/cert/${cleaned}`,
            needsApiToken: data.needsApiToken,
          });
        }
      } catch {
        setLookupNotice({
          type: "error",
          message: "Network error while contacting PSA lookup.",
        });
      } finally {
        setLookingUpPsa(false);
      }
    },
    [toCanvasSafeOfficialUrl]
  );

  const handleUserImageSelected = useCallback(
    async (dataUrl: string) => {
      setUserImageSrc(dataUrl);
      setAlignment({ ...DEFAULT_ALIGNMENT });
      setMetrics(null);
      setAiSummary(null);
      setAiError(null);
      setSavedToast(false);

      setScanningBarcode(true);
      setBarcodeResult(null);
      try {
        const result = await scanSlabBarcode(dataUrl);
        setBarcodeResult(result);
        if (result.certNumber) {
          setCertInput(result.certNumber);
          void runPsaLookup(result.certNumber);
        }
      } finally {
        setScanningBarcode(false);
      }
    },
    [runPsaLookup]
  );

  function handleFileUpload(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        void handleUserImageSelected(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleOfficialFileUpload(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setOfficialImageSrc(reader.result);
        setLookupNotice(null);
        setAlignment({ ...DEFAULT_ALIGNMENT });
      }
    };
    reader.readAsDataURL(file);
  }

  function handleApplyManualOfficialUrl() {
    const trimmed = manualOfficialUrl.trim();
    if (!trimmed) return;
    setOfficialImageSrc(toCanvasSafeOfficialUrl(trimmed));
    setLookupNotice(null);
    setAlignment({ ...DEFAULT_ALIGNMENT });
  }

  function handleLoadSample(sample: SampleSlabPair) {
    setUserImageSrc(sample.userPhotoDataUrl);
    setOfficialImageSrc(sample.officialPhotoDataUrl);
    setPsaCert(sample.cert);
    setCertInput(sample.cert.certNumber);
    setBarcodeResult({
      certNumber: sample.cert.certNumber,
      rawValue: sample.cert.certNumber,
      format: "CODE_128",
      method: "native",
    });
    setLookupNotice(null);
    setAlignment({ ...DEFAULT_ALIGNMENT });
    setAiSummary(null);
    setAiError(null);
    setSavedToast(false);
    setUserNotes("");
  }

  function handleResetWorkspace() {
    setUserImageSrc(null);
    setOfficialImageSrc(null);
    setPsaCert(null);
    setCertInput("");
    setBarcodeResult(null);
    setLookupNotice(null);
    setAlignment({ ...DEFAULT_ALIGNMENT });
    setMetrics(null);
    setAiSummary(null);
    setAiError(null);
    setUserNotes("");
    setSavedToast(false);
  }

  // Automatically compute similarity metrics whenever both images & alignment are ready
  useEffect(() => {
    if (!userImageSrc || !officialImageSrc) {
      return;
    }

    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      setComputingMetrics(true);
      computeSlabSimilarity(userImageSrc, officialImageSrc, alignment)
        .then((res) => {
          if (!cancelled) {
            setMetrics(res);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setMetrics(null);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setComputingMetrics(false);
          }
        });
    }, 140);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [userImageSrc, officialImageSrc, alignment]);

  async function handleAutoAlign() {
    if (!userImageSrc || !officialImageSrc) return;
    setAutoAligning(true);
    try {
      const next = await autoAlignSlab(userImageSrc, officialImageSrc);
      setAlignment(next);
    } finally {
      setAutoAligning(false);
    }
  }

  async function handleGenerateAiReport() {
    if (!metrics) return;
    setAiLoading(true);
    setAiError(null);

    try {
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "authenticity_report",
          certNumber: psaCert?.certNumber || certInput || "Unknown",
          cardName: psaCert?.subject || "Pokémon TCG Card",
          cardSet: psaCert?.brand || "",
          cardYear: psaCert?.year || "",
          grade: psaCert?.grade || "",
          labelType: psaCert?.labelType || "",
          metrics,
          userNotes,
        }),
      });

      const data = (await res.json()) as { output?: string; message?: string };

      if (!res.ok) {
        setAiError({
          status: res.status,
          message:
            data.message ||
            "AI authenticity inspection is currently unavailable.",
        });
        return;
      }

      setAiSummary(data.output || "No summary returned.");
    } catch {
      setAiError({
        status: 503,
        message: "Could not reach AI inspection service.",
      });
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSaveVerification() {
    if (!metrics) return;
    setSavingCheck(true);
    setSavedToast(false);

    try {
      const res = await fetch("/api/checks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certNumber: psaCert?.certNumber || certInput || "00000000",
          cardName: psaCert?.subject || "Pokémon TCG Slab",
          cardSet: psaCert?.brand || null,
          cardYear: psaCert?.year || null,
          grade: psaCert?.grade || null,
          labelType: psaCert?.labelType || null,
          similarityOverall: metrics.overall,
          similarityStructure: metrics.structure,
          similarityEdges: metrics.edges,
          similarityColor: metrics.color,
          similarityLabelZone: metrics.labelZone,
          similarityCardZone: metrics.cardZone,
          verdict: metrics.verdict,
          officialImageUrl:
            psaCert?.frontImageUrl && psaCert.frontImageUrl.startsWith("https://")
              ? psaCert.frontImageUrl
              : null,
          userNotes: userNotes.trim() || null,
          aiSummary: aiSummary || null,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { check?: SavedVerification };
        if (data.check) {
          setSavedChecks((prev) => [data.check!, ...prev]);
        }
        setSavedToast(true);
      }
    } finally {
      setSavingCheck(false);
    }
  }

  async function handleDeleteCheck(id: string) {
    setSavedChecks((prev) => prev.filter((c) => c.id !== id));
    await fetch(`/api/checks/${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/auth/sign-in");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C81E2B] text-white shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-slate-900">
                SlabCheck
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Pokémon TCG PSA Verifier
              </span>
            </div>
          </div>

          <nav className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("verify")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "verify"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ScanBarcode className="h-3.5 w-3.5" />
              Verify Slab
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                activeTab === "history"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Saved Checks
              {savedChecks.length > 0 && (
                <span className="rounded-full bg-[#C81E2B]/10 px-1.5 py-0.2 text-[10px] font-bold text-[#C81E2B]">
                  {savedChecks.length}
                </span>
              )}
            </button>
          </nav>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs font-medium text-slate-500 max-w-[180px] truncate">
              {user.name || user.email}
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === "verify" ? (
          <div className="space-y-6">
            {/* Step 1 & Step 2 Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Step 1: Capture / Upload */}
              <section className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-fade-up">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C81E2B] text-xs font-bold text-white">
                      1
                    </span>
                    <h2 className="text-sm font-bold text-slate-900">
                      Take or Upload PSA Slab Photo
                    </h2>
                  </div>
                  {userImageSrc && (
                    <button
                      type="button"
                      onClick={handleResetWorkspace}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-slate-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Start Over
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  className="hidden"
                />

                {!userImageSrc ? (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFileUpload(e.dataTransfer.files?.[0]);
                    }}
                    className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center transition hover:border-[#C81E2B]/50 hover:bg-red-50/20"
                  >
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C81E2B]/10 text-[#C81E2B]">
                      <Camera className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      Drop your PSA slab photo here
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-slate-500">
                      Include the top red PSA flip label & barcode for automatic
                      certification ID detection.
                    </p>

                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setCameraOpen(true)}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#C81E2B] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#A61722] active:scale-[0.98]"
                      >
                        <Camera className="h-4 w-4" />
                        Take Photo
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-[0.98]"
                      >
                        <Upload className="h-4 w-4" />
                        Upload Image
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={userImageSrc}
                      alt="Uploaded PSA slab preview"
                      className="h-28 w-20 shrink-0 rounded-lg border border-slate-200 bg-white object-contain"
                    />
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-800">
                          Slab photo ready
                        </span>
                        {scanningBarcode && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                            <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-slate-600 border-t-transparent" />
                            Scanning barcode & QR...
                          </span>
                        )}
                        {!scanningBarcode && barcodeResult?.certNumber && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Detected Cert #{barcodeResult.certNumber}
                          </span>
                        )}
                        {!scanningBarcode &&
                          barcodeResult &&
                          !barcodeResult.certNumber && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                              No barcode detected — enter Cert ID in Step 2
                            </span>
                          )}
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setCameraOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                        >
                          <Camera className="h-3.5 w-3.5" />
                          Retake
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Replace Photo
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Quick sample slabs for instant demo */}
                {sampleSlabs.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-3.5">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Or test immediately with a sample Pokémon slab
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {sampleSlabs.map((sample) => (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => handleLoadSample(sample)}
                          className="flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left transition hover:border-[#C81E2B]/40 hover:bg-white active:scale-[0.99]"
                        >
                          <span className="text-xs font-semibold text-slate-800">
                            {sample.title}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {sample.subtitle}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Step 2: Cert Lookup & Official PSA Photo */}
              <section className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm animate-fade-up">
                <div className="mb-4 flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C81E2B] text-xs font-bold text-white">
                    2
                  </span>
                  <h2 className="text-sm font-bold text-slate-900">
                    Find Official PSA Slab Photo
                  </h2>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runPsaLookup(certInput);
                  }}
                  className="flex gap-2"
                >
                  <div className="relative flex-1">
                    <ScanBarcode className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={certInput}
                      onChange={(e) => setCertInput(e.target.value)}
                      placeholder="PSA Cert # (e.g. 84920145)"
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#C81E2B] focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/15"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={lookingUpPsa || !certInput.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
                  >
                    <Search className="h-3.5 w-3.5" />
                    {lookingUpPsa ? "Looking up..." : "Lookup PSA"}
                  </button>
                </form>

                {/* Fetched PSA Cert Details */}
                {psaCert && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2 animate-fade-in">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {psaCert.subject}
                        </p>
                        <p className="text-xs text-slate-500">
                          {[psaCert.year, psaCert.brand, psaCert.cardNumber && `#${psaCert.cardNumber}`]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-[#C81E2B] px-2.5 py-1 font-mono text-xs font-bold text-white">
                        {psaCert.grade}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                      <span>
                        Cert:{" "}
                        <strong className="font-mono text-slate-900">
                          #{psaCert.certNumber}
                        </strong>
                      </span>
                      {psaCert.labelType && (
                        <span>
                          Label: <strong className="text-slate-800">{psaCert.labelType}</strong>
                        </span>
                      )}
                      {psaCert.totalPopulation !== null && (
                        <span>
                          Pop:{" "}
                          <strong className="font-mono text-slate-800">
                            {psaCert.totalPopulation.toLocaleString()}
                          </strong>
                        </span>
                      )}
                      <a
                        href={psaCert.psaCertUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#C81E2B] hover:underline"
                      >
                        PSA Cert Page
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    {psaCert.frontImageUrl && psaCert.backImageUrl && (
                      <div className="flex items-center gap-2 pt-1">
                        <span className="text-[11px] font-medium text-slate-500">
                          Official scan side:
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setOfficialImageSide("front");
                            setOfficialImageSrc(
                              toCanvasSafeOfficialUrl(psaCert.frontImageUrl)
                            );
                          }}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            officialImageSide === "front"
                              ? "bg-slate-900 text-white"
                              : "bg-white border border-slate-200 text-slate-600"
                          }`}
                        >
                          Front
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOfficialImageSide("back");
                            setOfficialImageSrc(
                              toCanvasSafeOfficialUrl(psaCert.backImageUrl)
                            );
                          }}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            officialImageSide === "back"
                              ? "bg-slate-900 text-white"
                              : "bg-white border border-slate-200 text-slate-600"
                          }`}
                        >
                          Back
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Lookup Notice / PSA_API_TOKEN setup message + manual fallback */}
                {lookupNotice && (
                  <div
                    className={`mt-4 rounded-xl border p-3.5 text-xs space-y-2.5 animate-fade-in ${
                      lookupNotice.type === "error"
                        ? "border-red-200 bg-red-50 text-red-800"
                        : "border-amber-200 bg-amber-50 text-amber-900"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {lookupNotice.type === "error" ? (
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      ) : (
                        <Info className="mt-0.5 h-4 w-4 shrink-0" />
                      )}
                      <div className="space-y-1">
                        <p className="leading-relaxed">{lookupNotice.message}</p>
                        {lookupNotice.psaCertUrl && (
                          <a
                            href={lookupNotice.psaCertUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold underline"
                          >
                            Open official PSA Cert page
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Fallback: upload or paste official PSA scan */}
                    <div className="border-t border-amber-200/70 pt-2.5 space-y-2">
                      <p className="font-semibold text-amber-950">
                        Load official PSA photo manually to compare:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={officialFileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleOfficialFileUpload(e.target.files?.[0])
                          }
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => officialFileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-amber-300 px-3 py-1.5 font-semibold text-amber-950 transition hover:bg-amber-100/60"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          Upload Official PSA Photo
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={manualOfficialUrl}
                          onChange={(e) => setManualOfficialUrl(e.target.value)}
                          placeholder="Or paste official PSA CloudFront image URL (https://...)"
                          className="flex-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#C81E2B] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleApplyManualOfficialUrl}
                          disabled={!manualOfficialUrl.trim()}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white transition hover:bg-slate-800 disabled:opacity-40"
                        >
                          Load
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {!psaCert && !lookupNotice && (
                  <p className="mt-4 text-xs leading-relaxed text-slate-500">
                    When you take or upload a slab photo, SlabCheck automatically
                    reads the PSA barcode or QR code and fetches the official scan
                    from PSA&apos;s registry. You can also enter any cert number
                    above.
                  </p>
                )}
              </section>
            </div>

            {/* Step 3: Visual Comparison + Similarity Rating + AI Inspection */}
            {userImageSrc && officialImageSrc && (
              <div className="space-y-6 animate-fade-up">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C81E2B] text-xs font-bold text-white">
                      3
                    </span>
                    <h2 className="text-base font-bold text-slate-900">
                      Visual Comparison & Similarity Rating
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSaveVerification()}
                      disabled={savingCheck || !metrics}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#C81E2B] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#A61722] active:scale-[0.98] disabled:opacity-50"
                    >
                      <BookmarkCheck className="h-4 w-4" />
                      {savingCheck
                        ? "Saving..."
                        : savedToast
                          ? "Saved to History"
                          : "Save Verification"}
                    </button>
                  </div>
                </div>

                <SlabComparator
                  userImageSrc={userImageSrc}
                  officialImageSrc={officialImageSrc}
                  alignment={alignment}
                  onAlignmentChange={setAlignment}
                  onAutoAlign={handleAutoAlign}
                  autoAligning={autoAligning}
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7">
                    <SimilarityScoreCard
                      metrics={metrics}
                      computing={computingMetrics}
                    />
                  </div>

                  {/* AI Authenticity Review (Runtime AI Text Pilot) */}
                  <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-[#C81E2B]" />
                          <h3 className="text-sm font-bold text-slate-900">
                            AI Authenticity Checklist
                          </h3>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          AI Pilot
                        </span>
                      </div>

                      <p className="text-xs text-slate-500">
                        Add any in-hand observations (frosting on edges, lighthouse
                        hologram shift, plastic feel) for a tailored counterfeit
                        check summary.
                      </p>

                      <textarea
                        rows={2}
                        value={userNotes}
                        onChange={(e) => setUserNotes(e.target.value)}
                        placeholder="Optional notes: e.g., edges look slightly cloudy, holo pattern matches..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#C81E2B] focus:bg-white focus:outline-none"
                      />

                      <button
                        type="button"
                        onClick={() => void handleGenerateAiReport()}
                        disabled={aiLoading || !metrics}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-900 bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {aiLoading
                          ? "Generating inspection notes..."
                          : "Generate AI Authenticity Review"}
                      </button>

                      {aiError && (
                        <div
                          role="status"
                          className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
                        >
                          <p className="font-semibold">
                            {aiError.status === 403
                              ? "AI Inspection Disabled"
                              : aiError.status === 429
                                ? "AI Quota Reached"
                                : "AI Temporarily Unavailable"}
                          </p>
                          <p className="mt-0.5 text-amber-800">{aiError.message}</p>
                        </div>
                      )}

                      {aiSummary && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                          {aiSummary}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Saved Verification History Tab */
          <section className="space-y-4 animate-fade-up">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Saved Verification History
                </h2>
                <p className="text-xs text-slate-500">
                  Your logged PSA slab authenticity checks stored in your account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("verify")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C81E2B] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#A61722]"
              >
                <ScanBarcode className="h-3.5 w-3.5" />
                New Check
              </button>
            </div>

            {loadingHistory ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Loading saved checks...
              </div>
            ) : savedChecks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <History className="mx-auto mb-3 h-8 w-8 text-slate-300" />
                <p className="text-sm font-semibold text-slate-800">
                  No saved checks yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Compare a PSA slab photo against its official PSA scan and click
                  Save Verification to build your audit trail.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedChecks.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {item.card_name}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Cert #{item.cert_number}
                          {item.grade ? ` · ${item.grade}` : ""}
                          {item.card_year ? ` · ${item.card_year}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                            item.verdict === "high_match"
                              ? "bg-emerald-50 text-emerald-700"
                              : item.verdict === "review_carefully"
                                ? "bg-amber-50 text-amber-800"
                                : "bg-red-50 text-[#C81E2B]"
                          }`}
                        >
                          {Math.round(item.similarity_overall)}%
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCheck(item.id)}
                          aria-label="Delete saved verification"
                          className="rounded-lg p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-600">
                      {item.similarity_structure !== null && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5">
                          SSIM {item.similarity_structure}%
                        </span>
                      )}
                      {item.similarity_edges !== null && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5">
                          Edges {item.similarity_edges}%
                        </span>
                      )}
                      {item.similarity_color !== null && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5">
                          Color {item.similarity_color}%
                        </span>
                      )}
                    </div>

                    {item.ai_summary && (
                      <p className="mt-3 line-clamp-3 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600 whitespace-pre-line">
                        {item.ai_summary}
                      </p>
                    )}

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
                      <span>
                        {new Date(item.created_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                      <a
                        href={`https://www.psacard.com/cert/${item.cert_number}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#C81E2B] hover:underline"
                      >
                        PSA Cert
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <CameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(dataUrl) => void handleUserImageSelected(dataUrl)}
      />
    </div>
  );
}
