"use client";
import { LocalizedElement } from "@/components/localized";

import { Localized } from "@/components/localized";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, LockKeyhole, ShieldCheck, Ticket } from "lucide-react";
import { Logo } from "@/components/ui";
import { GuestOnly } from "@/components/guest-only";
import { api, useAuth } from "@/lib/client";
import { useApp } from "@/components/store";

function CustomerLoginContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { toast, t } = useApp();
  const { clearAuthCache } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");
  const requestedReturnTo = params.get("returnTo") || "/profile";
  const returnTo = requestedReturnTo.startsWith("/") && !requestedReturnTo.startsWith("//") ? requestedReturnTo : "/profile";

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const j = await api("/auth/customer-login", { method: "POST", body: { email, password } });
      if (j.requiresOtp) { setChallenge(j); setBusy(false); return; }
      clearAuthCache();
      toast(`Welcome back, ${j.user.name.split(" ")[0]}!`);
      router.push(returnTo);
    } catch (e2) {
      setError(e2.message);
      setBusy(false);
    }

  };

  const verify = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const j = await api("/auth/login-otp", { method: "POST", body: { email: challenge.email, role: challenge.role, code } });
      clearAuthCache(); toast(`Welcome back, ${j.user.name.split(" ")[0]}!`);
      router.push(returnTo);
    } catch (e2) { setError(e2.message); } finally { setBusy(false); }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-paper p-4">
      <div className="card grid w-full max-w-4xl overflow-hidden md:grid-cols-2">
        <div className="relative hidden flex-col justify-between bg-gradient-to-br from-action to-action-deep p-8 text-white md:flex">
          <Ticket size={200} className="absolute -bottom-10 -right-10 opacity-10" />
          <Logo light />
          <div>
            <h2 className="text-[26px] font-extrabold leading-tight"><Localized text={"Your local deals, all in one place."} /></h2>
            <p className="mt-3 text-[13.5px] font-semibold leading-relaxed text-white/80"><Localized text={"Sign in to keep your claims secure and access them anytime."} /></p>
            <div className="mt-6 flex items-center gap-2 text-[13px] font-bold text-white/90"><ShieldCheck size={17} />{" "}<Localized text={" Secure account-based claims"} /></div>
          </div>
          <p className="text-[11.5px] font-semibold text-white/60"><Localized text={"Browse freely. Sign in only when you claim."} /></p>
        </div>
        <div className="p-6 sm:p-8">
          <div className="md:hidden"><Logo /></div>
          <h1 className="mt-4 text-[22px] font-extrabold tracking-tight text-ink md:mt-0"><Localized text={"Customer sign in"} /></h1>
          <p className="mt-1 text-[13px] font-semibold text-muted"><Localized text={"Use the email address linked to your OfferA account."} /></p>
          {!challenge ? <form onSubmit={submit} className="mt-5 space-y-3.5">
            <div><label className="label">{<Localized text={"Email address"} />}</label><LocalizedElement as="input" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required /></div>
            <div><label className="label">{<Localized text={"Password"} />}</label><input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></div><a className="block text-right text-sm font-bold text-green-800 hover:underline" href="/forgot-password?role=customer"><Localized text="Forgot password?" /></a>
            {error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>}
            <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <LockKeyhole size={15} />}{" "}<Localized text={" Sign in"} /></button>
          </form> : <form onSubmit={verify} className="mt-5 space-y-3.5">
            <p className="text-[13px] font-semibold text-muted"><Localized text={"Enter the code sent to "} />{" "}{challenge.email}.</p>
            <input className="input text-center font-mono text-lg tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" required />
            {error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>}
            <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? t("Verifying…") : t("Verify and sign in")}</button>
            <button type="button" className="w-full text-sm font-bold text-primary" onClick={() => { setChallenge(null); setCode(""); setError(""); }}>{<Localized text={"Back"} />}</button>
          </form>}
          <p className="mt-5 text-center text-[13px] font-semibold text-muted"><Localized text={"New customer? "} />{" "}<Link href={`/register?returnTo=${encodeURIComponent(returnTo)}`} className="font-extrabold text-primary"><Localized text={"Create an account"} /></Link></p>
        </div>
      </div>
    </div>
  );
}

export default function CustomerLoginPage() {
  return <GuestOnly><Suspense fallback={<div className="min-h-dvh bg-paper" />}><CustomerLoginContent /></Suspense></GuestOnly>;
}
