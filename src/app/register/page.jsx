"use client";
import { LocalizedElement } from "@/components/localized";

import { useApp } from "@/components/store";
import { Localized } from "@/components/localized";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, UserRound } from "lucide-react";
import { Logo, Field } from "@/components/ui";
import { GuestOnly } from "@/components/guest-only";
import { api, useAuth } from "@/lib/client";

function CustomerRegisterContent() {
  const { t } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const { refresh, clearAuthCache } = useAuth();
  const requestedReturnTo = params.get("returnTo") || "/profile";
  const returnTo = requestedReturnTo.startsWith("/") && !requestedReturnTo.startsWith("//") ? requestedReturnTo : "/profile";
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key, value) => setForm((v) => ({ ...v, [key]: value }));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const j = await api("/auth/customer-register", { method: "POST", body: form });
      if (!j.requiresOtp) {
        clearAuthCache();
        await refresh();
        router.push(returnTo);
        return;
      }
      setSent(true);
    } catch (e2) { setError(e2.message); } finally { setBusy(false); }
  };
  const verify = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try {
      await api("/auth/customer-otp", { method: "POST", body: { email: form.email, code } });
      clearAuthCache();
      await refresh();
      router.push(returnTo);
    }
    catch (e2) { setError(e2.message); } finally { setBusy(false); }
  };
  return (
    <div className="flex min-h-dvh items-center justify-center bg-paper p-4">
      <div className="card grid w-full max-w-4xl overflow-hidden md:grid-cols-2">
        <div className="relative hidden flex-col justify-between bg-gradient-to-br from-action to-action-deep p-8 text-white md:flex"><Logo light /><div><h2 className="text-[26px] font-extrabold leading-tight">{<Localized text={"Keep every claimed deal handy."} />}</h2><p className="mt-3 text-[13.5px] font-semibold text-white/80">{<Localized text={"Your account keeps your claim history private and accessible."} />}</p></div><p className="text-[11.5px] font-semibold text-white/60">{<Localized text={"OfferA customer account"} />}</p></div>
        <div className="p-6 sm:p-8"><div className="md:hidden"><Logo /></div><h1 className="mt-4 text-[22px] font-extrabold tracking-tight text-ink md:mt-0">{sent ? t("Verify your email") : t("Create customer account")}</h1>
          {!sent ? <form onSubmit={submit} className="mt-5 space-y-3.5"><Field label="Full Name"><input className="input" value={form.name} onChange={(e) => set("name", e.target.value)} required /></Field><Field label="Email address"><input className="input" type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} required /></Field><Field label="Mobile Number"><LocalizedElement as="input" className="input" inputMode="numeric" value={form.phone} onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="10-digit Indian number" required /></Field><Field label="Password" hint="At least 8 characters"><input className="input" type="password" value={form.password} onChange={(e) => set("password", e.target.value)} minLength={8} required /></Field>{error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>}<button className="btn-primary w-full" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <UserRound size={15} />}{" "}<Localized text={" Create account"} /></button></form>
            : <form onSubmit={verify} className="mt-5 space-y-3.5"><p className="text-[13px] font-semibold text-muted"><Localized text={"Enter the verification code sent to "} />{" "}{form.email}.</p><input className="input text-center font-mono text-lg tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" required />{error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>}<button className="btn-primary w-full" disabled={busy}>{busy ? t("Verifying…") : <Localized text={"Verify and continue"} />}</button></form>}
          <p className="mt-5 text-center text-[13px] font-semibold text-muted"><Localized text={"Already registered? "} />{" "}<Link href={`/login?returnTo=${encodeURIComponent(returnTo)}`} className="font-extrabold text-primary">{<Localized text={t("Sign in")} />}</Link></p>
        </div>
      </div>
    </div>
  );
}

export default function CustomerRegisterPage() {
  return <GuestOnly><Suspense fallback={<div className="min-h-dvh bg-paper" />}><CustomerRegisterContent /></Suspense></GuestOnly>;
}
