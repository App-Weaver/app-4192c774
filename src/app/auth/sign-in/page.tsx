import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getServerSession } from "@/lib/auth/server";
import { AuthForm } from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default async function SignInPage() {
  const session = await getServerSession();
  if (session?.user) {
    redirect("/");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C81E2B] text-white shadow-xs">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <span className="block text-base font-bold text-slate-900">SlabCheck</span>
          <span className="block text-xs text-slate-500">Pokémon TCG PSA Verifier</span>
        </div>
      </div>
      <AuthForm initialMode="sign-in" />
    </div>
  );
}
