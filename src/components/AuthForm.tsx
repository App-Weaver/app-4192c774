"use client";

import { useState, type FormEvent } from "react";
import {
  Mail,
  Lock,
  User,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";

interface AuthFormProps {
  initialMode?: "sign-in" | "sign-up";
}

export function AuthForm({ initialMode = "sign-in" }: AuthFormProps) {
  const [mode, setMode] = useState<"sign-in" | "sign-up">(initialMode);
  const [step, setStep] = useState<"credentials" | "verify-email">("credentials");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    const normalizedEmail = email.trim().toLowerCase();

    try {
      if (mode === "sign-up") {
        const res = await authClient.signUp.email({
          email: normalizedEmail,
          password,
          name: name.trim() || normalizedEmail.split("@")[0] || "Collector",
          callbackURL: `${window.location.origin}/`,
        });

        if (res.error) {
          setError(res.error.message || "Could not create account.");
          setLoading(false);
          return;
        }

        const hasToken = Boolean(
          res.data && "token" in res.data && res.data.token
        );

        if (hasToken) {
          window.location.href = "/";
          return;
        }

        // Email verification is enabled on Neon Auth: let user verify with OTP or link
        setStep("verify-email");
        setInfo(
          `Account created! Check ${normalizedEmail} for a verification code or link.`
        );
        setLoading(false);
        return;
      }

      const res = await authClient.signIn.email({
        email: normalizedEmail,
        password,
        callbackURL: `${window.location.origin}/`,
      });

      if (res.error) {
        const errCode = (res.error as { code?: string }).code || "";
        const errMsg = res.error.message || "Invalid email or password.";
        if (
          errCode === "EMAIL_NOT_VERIFIED" ||
          /not verified|verify your email/i.test(errMsg)
        ) {
          setStep("verify-email");
          setInfo(
            `Please verify ${normalizedEmail} before signing in. Enter the code from your inbox or request a new one.`
          );
          setLoading(false);
          return;
        }

        setError(errMsg);
        setLoading(false);
        return;
      }

      window.location.href = "/";
    } catch {
      setError("Authentication request failed. Please try again.");
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    const normalizedEmail = email.trim().toLowerCase();
    const cleanedOtp = otp.trim();

    try {
      const verifyRes = await authClient.emailOtp.verifyEmail({
        email: normalizedEmail,
        otp: cleanedOtp,
      });

      if (verifyRes.error) {
        setError(
          verifyRes.error.message || "Invalid or expired verification code."
        );
        setLoading(false);
        return;
      }

      const hasToken = Boolean(
        verifyRes.data && "token" in verifyRes.data && verifyRes.data.token
      );
      if (hasToken) {
        window.location.href = "/";
        return;
      }

      // If verification didn't auto-create a session, sign in with the entered password
      if (password) {
        const signInRes = await authClient.signIn.email({
          email: normalizedEmail,
          password,
          callbackURL: `${window.location.origin}/`,
        });
        if (!signInRes.error) {
          window.location.href = "/";
          return;
        }
      }

      setStep("credentials");
      setMode("sign-in");
      setInfo("Email verified! You can now sign in.");
      setLoading(false);
    } catch {
      setError("Could not verify code. Please try again.");
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    setError(null);
    setResending(true);
    try {
      const res = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim().toLowerCase(),
        type: "email-verification",
      });
      if (res.error) {
        setError(res.error.message || "Could not resend verification code.");
      } else {
        setInfo("A new verification code has been sent to your email.");
      }
    } catch {
      setError("Could not resend verification code.");
    } finally {
      setResending(false);
    }
  }

  async function handleGoogleSignIn() {
    setError(null);
    setInfo(null);
    setGoogleLoading(true);
    try {
      const callbackURL = `${window.location.origin}/`;
      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL,
      });
      if (res?.error) {
        setError(res.error.message || "Could not start Google sign-in.");
        setGoogleLoading(false);
        return;
      }
      if (res?.data && "url" in res.data && typeof res.data.url === "string") {
        window.location.assign(res.data.url);
      }
    } catch {
      setError("Could not start Google sign-in. Please try again.");
      setGoogleLoading(false);
    }
  }

  if (step === "verify-email") {
    return (
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-lg shadow-slate-200/60 animate-fade-up">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C81E2B]/10 text-[#C81E2B]">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Verify your email
            </h2>
            <p className="text-xs text-slate-500">{email.trim().toLowerCase()}</p>
          </div>
        </div>

        {info && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{info}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Verification code
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="Enter 6-digit code"
              autoComplete="one-time-code"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tracking-widest text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#C81E2B] focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/15"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !otp.trim()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#C81E2B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#A61722] active:scale-[0.99] disabled:opacity-60"
          >
            {loading ? "Verifying..." : "Verify & Continue"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-xs">
          <button
            type="button"
            onClick={() => void handleResendOtp()}
            disabled={resending}
            className="inline-flex items-center gap-1.5 font-semibold text-[#C81E2B] transition hover:underline disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
            {resending ? "Sending..." : "Resend code"}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("credentials");
              setMode("sign-in");
              setError(null);
            }}
            className="font-medium text-slate-500 transition hover:text-slate-800"
          >
            Back to Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-lg shadow-slate-200/60 animate-fade-up">
      <div className="mb-5 flex rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => {
            setMode("sign-in");
            setError(null);
            setInfo(null);
          }}
          className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
            mode === "sign-in"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("sign-up");
            setError(null);
            setInfo(null);
          }}
          className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
            mode === "sign-up"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Create Account
        </button>
      </div>

      <button
        type="button"
        onClick={() => void handleGoogleSignIn()}
        disabled={googleLoading || loading}
        className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
          />
        </svg>
        {googleLoading ? "Redirecting to Google..." : "Continue with Google"}
      </button>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-xs font-medium text-slate-400">or with email</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      {info && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{info}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3.5">
        {mode === "sign-up" && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ash Ketchum"
                autoComplete="name"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C81E2B] focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/15"
              />
            </div>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="collector@example.com"
              autoComplete="email"
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C81E2B] focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/15"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C81E2B] focus:outline-none focus:ring-2 focus:ring-[#C81E2B]/15"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || googleLoading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#C81E2B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#A61722] active:scale-[0.99] disabled:opacity-60"
        >
          {loading
            ? mode === "sign-up"
              ? "Creating account..."
              : "Signing in..."
            : mode === "sign-up"
              ? "Create Account"
              : "Sign In"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
