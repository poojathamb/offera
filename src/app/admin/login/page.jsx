"use client";
import { Localized } from "@/components/localized";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Loader2, LockKeyhole } from "lucide-react";
import { Logo, LanguageSelector } from "@/components/ui";
import { GuestOnly } from "@/components/guest-only";
import { useApp } from "@/components/store";
import { api, useAuth } from "@/lib/client";

export default function AdminLoginPage() {
  const { t } = useApp();
  const router = useRouter();
  const { clearAuthCache } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState(null);
  const [setup, setSetup] = useState(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [complete, setComplete] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(fn) {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  function enter(result) {
    clearAuthCache();
    router.replace(result?.mustChangePassword ? "/admin/change-password" : "/admin");
  }
  function submit(e) {
    e.preventDefault();
    run(async () => {
      if (!challenge) {
        setChallenge(await api("/auth/admin-login", { method: "POST", body: { username, password } }));
      } else if (!setup) {
        if (!emailVerified) {
          await api("/auth/login-otp", { method: "POST", body: { email: challenge.email, role: "ADMIN", code } });
          setEmailVerified(true);
          setCode("");
        }
        setSetup(await api("/auth/admin-mfa-setup", { method: "POST", body: {} }));
      } else {
        const result = await api("/auth/admin-mfa-verify", { method: "POST", body: { code } });
        if (result.recoveryCodes) setComplete(result);
        else enter(result);
      }
    });
  }
  return <GuestOnly redirectRole="ADMIN">
    <main className="flex min-h-dvh items-center justify-center bg-paper p-4">
      <div className="card w-full max-w-md space-y-4 p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3"><Logo /><LanguageSelector /></div>
        <h1 className="text-xl font-extrabold text-ink">{complete ? <Localized text={"Save recovery codes"} /> : setup ? <Localized text={"Authenticator verification"} /> : challenge ? t("Verify sign in") : t("Admin sign in")}</h1>
        {complete ? <>
          <p className="text-sm text-muted"><Localized text={"Store these single-use recovery codes somewhere safe. They will not be shown again."} /></p>
          <div className="grid gap-2 rounded-xl bg-paper p-3 font-mono text-xs">{complete.recoveryCodes.map(c => <span key={c}>{c}</span>)}</div>
          <button className="btn-primary w-full" onClick={() => enter(complete)}><Localized text={"I saved my codes"} /></button>
        </> : <form onSubmit={submit} className="space-y-4">
          {!challenge ? <>
            <label className="block"><span className="label">{t("Username")}</span><input className="input" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} required /></label>
            <label className="block"><span className="label">{t("Password")}</span><input className="input" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required /></label><a className="block text-right text-sm font-bold text-green-800 hover:underline" href="/forgot-password?role=admin"><Localized text="Forgot password?" /></a>
          </> : <>
            {setup?.enrollment && <div className="space-y-2 text-sm text-muted">
              <p>Scan this QR code in Microsoft Authenticator, then enter the six-digit code shown in the app.</p>
              {setup.qrDataUrl && <Image src={setup.qrDataUrl} alt="Scan to set up OfferA in your authenticator app"
                width={320} height={320} unoptimized className="mx-auto h-auto w-full max-w-[240px] rounded-lg bg-white" />}
              <a href={setup.uri} className="font-bold text-primary"><Localized text={"Open authenticator"} /></a>
              <details>
                <summary className="cursor-pointer font-bold text-primary">Enter setup key manually</summary>
                <p className="select-all break-all rounded-lg bg-paper p-3 font-mono text-ink">{setup.secret}</p>
              </details>
            </div>}
            {!setup && !emailVerified && <p className="text-sm text-muted">Enter the latest six-digit sign-in code from your email. You will use your authenticator app on the next screen.</p>}
            {setup && !setup.enrollment && <p className="text-sm text-muted">Enter the current code from your OfferA authenticator entry or a saved recovery code.</p>}
            {(!emailVerified || setup) &&
            <label className="block"><span className="label">{setup ? <Localized text={"Authenticator or recovery code"} /> : <Localized text={"Email verification code"} />}</span>
              <input className="input" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value.trim())} required /></label>}
          </>}
          {error && <p role="alert" className="text-sm font-bold text-rosex">{error}</p>}
          {setup && error && /authenticator code|already used code/i.test(error) &&
            <p className="text-sm text-muted">Check that your phone and computer use automatic date and time. Enter the latest code from the OfferA entry matching this QR.</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" size={16} /> : <LockKeyhole size={16} />}{t("Continue")}</button>
          {challenge && <button type="button" className="w-full text-sm font-bold text-primary" onClick={() => { setChallenge(null); setSetup(null); setEmailVerified(false); setCode(""); setError(""); }}>{t("Back")}</button>}
        </form>}
      </div>
    </main>
  </GuestOnly>;
}
