"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { api } from "@/lib/client";
import { Logo } from "@/components/ui";

export default function AdminChangePasswordPage() {
  const router = useRouter(); const [currentPassword, setCurrentPassword] = useState(""); const [newPassword, setNewPassword] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); setError(""); try { await api("/auth/change-password", { method: "POST", body: { currentPassword, newPassword } }); router.replace("/admin"); } catch (e2) { setError(e2.message); setBusy(false); } };
  return <div className="flex min-h-[70vh] items-center justify-center"><div className="card w-full max-w-md p-6"><Logo /><h1 className="mt-6 text-xl font-extrabold text-ink">Change your administrator password</h1><p className="mt-1 text-[13px] font-semibold text-muted">A new password is required before accessing the admin console.</p><form onSubmit={submit} className="mt-5 space-y-3.5"><div><label className="label">Initial password</label><input className="input" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required /></div><div><label className="label">New password</label><input className="input" type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required /></div>{error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600">{error}</p>}<button className="btn-primary w-full" disabled={busy}>{busy ? "Updating…" : <><LockKeyhole size={15} /> Update password</>}</button></form></div></div>;
}
