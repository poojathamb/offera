"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, LockKeyhole, Store } from "lucide-react";
import { Logo } from "@/components/ui";
import { GuestOnly } from "@/components/guest-only";
import { api, useAuth } from "@/lib/client";
import { useApp } from "@/components/store";

function MerchantLoginContent() {
  const router = useRouter(); const params = useSearchParams(); const { toast } = useApp(); const { refresh, clearAuthCache } = useAuth();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [challenge, setChallenge] = useState(null); const [code, setCode] = useState("");
  const finish = async (j) => { clearAuthCache(); await refresh(); toast(`Welcome, ${j.user.name.split(" ")[0]}!`); const destination = params.get("returnTo") || ""; router.push(destination.startsWith("/") && !destination.startsWith("//") ? destination : "/merchant"); };
  const submit = async (e) => { e.preventDefault(); setBusy(true); setError(""); try { const j = await api("/auth/merchant-login", { method: "POST", body: { email, password } }); setChallenge(j); } catch (e2) { setError(e2.message); } finally { setBusy(false); } };
  const verify = async (e) => { e.preventDefault(); setBusy(true); setError(""); try { await finish(await api("/auth/login-otp", { method: "POST", body: { email: challenge.email, role: challenge.role, code } })); } catch (e2) { setError(e2.message); } finally { setBusy(false); } };
  return <div className="flex min-h-dvh items-center justify-center bg-paper p-4"><div className="card grid w-full max-w-4xl overflow-hidden md:grid-cols-2"><div className="relative hidden flex-col justify-between bg-gradient-to-br from-action to-action-deep p-8 text-white md:flex"><Logo light /><div><h2 className="text-[26px] font-extrabold leading-tight">Grow your local business with OfferA.</h2><p className="mt-3 text-[13.5px] font-semibold text-white/80">Manage offers, claims, analytics and your verified business profile.</p></div><p className="text-[11.5px] font-semibold text-white/60">Merchant portal</p></div><div className="p-6 sm:p-8"><div className="md:hidden"><Logo /></div><h1 className="mt-4 text-[22px] font-extrabold tracking-tight text-ink md:mt-0">{challenge ? "Verify sign in" : "Merchant sign in"}</h1><p className="mt-1 text-[13px] font-semibold text-muted">{challenge ? `Enter the code sent to ${challenge.email}.` : "Your business must be approved before dashboard access."}</p>{!challenge ? <form onSubmit={submit} className="mt-5 space-y-3.5"><div><label className="label">Registered email</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div><div><label className="label">Password</label><input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>{error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>}<button className="btn-primary w-full" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <LockKeyhole size={15} />} Sign in</button></form> : <form onSubmit={verify} className="mt-5 space-y-3.5"><input className="input text-center font-mono text-lg tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" required />{error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>}<button className="btn-primary w-full" disabled={busy}>Verify and sign in</button><button type="button" onClick={() => setChallenge(null)} className="w-full text-sm font-bold text-primary">Back</button></form>}<p className="mt-5 text-center text-[13px] font-semibold text-muted">New business? <Link href="/merchant/register" className="font-extrabold text-primary">Register</Link></p></div></div></div>;
}

export default function MerchantLoginPage() {
  return <GuestOnly><Suspense fallback={<div className="min-h-dvh bg-paper" />}><MerchantLoginContent /></Suspense></GuestOnly>;
}
