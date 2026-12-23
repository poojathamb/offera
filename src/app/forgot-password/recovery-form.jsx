"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { Logo } from "@/components/ui";

export default function RecoveryForm({ account }) {
  const [step, setStep] = useState("request");
  const [identifier, setIdentifier] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const admin = account === "admin";
  const login = account === "customer" ? "/login" : "/" + account + "/login";
  const reset = step === "reset";

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const body = { role: account.toUpperCase(), identifier: identifier.trim() };
    if (reset) {
      body.code = fields.get("code");
      body.newPassword = fields.get("password");
      if (body.newPassword !== fields.get("confirm")) return setError("Passwords do not match.");
    }
    setBusy(true);
    setError("");
    try {
      await api(reset ? "/auth/reset-password" : "/auth/forgot-password", { method: "POST", body });
      setStep(reset ? "done" : "reset");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="flex min-h-dvh items-center justify-center bg-paper p-4">
    <section className="card w-full max-w-md space-y-5 p-7">
      <Logo />
      <div aria-live="polite">
        <p className="text-xs font-bold uppercase tracking-widest text-green-800">{account} account</p>
        <h1 className="mt-2 text-2xl font-bold">{step === "done" ? "Password updated" : reset ? "Reset password" : "Forgot password?"}</h1>
        <p className="mt-2 text-sm text-muted">{step === "done" ? "Sign in again with your new password." :
          reset ? "If the account is eligible, check the registered inbox and spam folder for a 6-digit code. It expires in 5 minutes." :
          "We’ll send a one-time code to your registered email."}</p>
      </div>
      {step !== "done" && <form key={step} onSubmit={submit} className="space-y-4">
        {!reset ? <label className="block"><span className="label">{admin ? "Admin username" : "Registered email"}</span>
          <input className="input" type={admin ? "text" : "email"} autoComplete="username" required maxLength={254}
            value={identifier} onChange={e => setIdentifier(e.target.value)} /></label> : <>
          <label className="block"><span className="label">Email code</span>
            <input className="input" name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6} /></label>
          <label className="block"><span className="label">New password (at least 8 characters)</span>
            <input className="input" name="password" type="password" autoComplete="new-password" required minLength={8} /></label>
          <label className="block"><span className="label">Confirm new password</span>
            <input className="input" name="confirm" type="password" autoComplete="new-password" required minLength={8} /></label>
        </>}
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Please wait…" : reset ? "Reset password" : "Send code"}</button>
        {reset && <button type="button" className="w-full text-sm font-bold" disabled={busy}
          onClick={() => { setError(""); setStep("request"); }}>Change details or request another code</button>}
      </form>}
      <Link className="block text-center text-sm font-bold text-green-800" href={login}>Back to sign in</Link>
    </section>
  </main>;
}
