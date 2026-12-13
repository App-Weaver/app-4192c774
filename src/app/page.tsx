import {
  ShieldCheck,
  ScanBarcode,
  Layers,
  Gauge,
} from "lucide-react";
import { getServerSession } from "@/lib/auth/server";
import { AuthForm } from "@/components/AuthForm";
import { SlabVerifierWorkspace } from "@/components/SlabVerifierWorkspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getServerSession();

  if (session?.user) {
    return <SlabVerifierWorkspace user={session.user} />;
  }

  const features = [
    {
      icon: ScanBarcode,
      title: "Instant Barcode & Cert Scan",
      desc: "Snap or upload your slab photo to automatically read the PSA barcode or QR code and look up the official PSA cert scan.",
    },
    {
      icon: Layers,
      title: "Side-by-Side & Transparency Overlay",
      desc: "Compare your slab beside or stacked on top of the official PSA photo with opacity, difference blend, and split-curtain wipe.",
    },
    {
      icon: Gauge,
      title: "Visual Similarity Rating",
      desc: "Get an instant 0–100% match score across structural similarity, flip typography edges, color hue, and card centering.",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-[#F8FAFC] to-slate-100">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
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
          <span className="rounded-full border border-[#C81E2B]/20 bg-[#C81E2B]/5 px-3 py-1 text-xs font-semibold text-[#C81E2B]">
            PSA Cert & Visual Check
          </span>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 lg:grid-cols-12 items-center gap-10 px-4 py-12 sm:px-6 lg:py-16">
        <div className="lg:col-span-7 space-y-6 animate-fade-up">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-[#C81E2B]" />
            Spot counterfeit Pokémon PSA slabs in seconds
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950 leading-[1.1]">
            Verify your Pokémon PSA slab against the{" "}
            <span className="text-[#C81E2B]">official PSA scan</span>.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-slate-600">
            Take a photo of your graded Pokémon card, automatically read its PSA
            barcode or certification ID, overlay it with transparency against the
            official PSA registry image, and check its visual similarity score.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-sm"
                >
                  <div className="mb-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-[#C81E2B]/10 text-[#C81E2B]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="text-xs font-bold text-slate-900">{f.title}</h2>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 flex justify-center lg:justify-end">
          <AuthForm initialMode="sign-in" />
        </div>
      </main>
    </div>
  );
}
