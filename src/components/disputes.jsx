"use client";
import { useState } from "react";
import { api, useFetch } from "@/lib/client";
import { useApp } from "@/components/store";
import { DashHead, Busy } from "@/components/dash";
import { Field } from "@/components/ui";

const reasons = {
  OFFER_REFUSED: "Offer refused", WRONG_DISCOUNT: "Incorrect discount", MISLEADING_OFFER: "Misleading offer",
  CLAIM_REJECTED: "Claim rejected", OTHER: "Other issue"
};
export function CustomerDisputes() {
  const { toast, t } = useApp();
  const { data, loading, error, reload } = useFetch("/disputes");
  const [form, setForm] = useState({ claimId: "", reason: "OFFER_REFUSED", details: "" });
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true);
    try {
      await api("/disputes", { method: "POST", body: form });
      setForm({ claimId: "", reason: "OFFER_REFUSED", details: "" }); reload(); toast("Support ticket created.");
    } catch (e) { toast(e.message, "error"); } finally { setBusy(false); }
  }
  return <div className="space-y-5">
    <DashHead title="Offer support" sub="Report an issue with a claim and track your ticket" />
    <form onSubmit={submit} className="card space-y-4 p-5">
      <Field label="Claim ID"><input className="input" required value={form.claimId} onChange={e => setForm({ ...form, claimId: e.target.value })} /></Field>
      <Field label="Reason"><select className="input" value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })}>
        {Object.entries(reasons).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
      </select></Field>
      <Field label="Details"><textarea className="input" required minLength={10} maxLength={2000} value={form.details} onChange={e => setForm({ ...form, details: e.target.value })} /></Field>
      <button className="btn-primary" disabled={busy}>{t("Submit ticket")}</button>
    </form>
    <h2 className="section-title">{t("My tickets")}</h2>
    {loading ? <Busy /> : error ? <p role="alert">{error.message}</p> : (data?.disputes || []).map(d =>
      <article key={d.id} className="card space-y-2 p-4"><p className="font-bold">{d.claimId} · {d.status}</p>
        <p>{t(reasons[d.reason] || d.reason)}</p><p>{d.details}</p>{d.resolutionNote && <p>{d.resolutionNote}</p>}</article>)}
  </div>;
}
export function AdminDisputes() {
  const { toast, t } = useApp();
  const { data, loading, error, reload } = useFetch("/admin/disputes");
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState(null);
  async function update(id, status) {
    setBusy(id);
    try {
      await api("/admin/disputes", { method: "PATCH", body: { id, status, note: notes[id] || "" } });
      reload(); toast("Ticket updated.");
    } catch (e) { toast(e.message, "error"); } finally { setBusy(null); }
  }
  return <div className="space-y-4"><DashHead title="Disputes" sub="Review customer claim issues" />
    {loading && !data ? <Busy /> : error ? <p role="alert">{error.message}</p> : (data?.disputes || []).map(d =>
      <article key={d.id} className="card space-y-3 p-4">
        <p className="font-bold">{d.claimId} · {d.status}</p><p>{t(reasons[d.reason] || d.reason)}</p><p>{d.details}</p>
        {d.resolutionNote && <p>{d.resolutionNote}</p>}
        {["OPEN", "IN_REVIEW"].includes(d.status) && <>
          <Field label="Review note"><textarea className="input" maxLength={1000} value={notes[d.id] || ""} onChange={e => setNotes({ ...notes, [d.id]: e.target.value })} /></Field>
          <div className="flex flex-wrap gap-2">{(d.status === "OPEN" ? ["IN_REVIEW"] : ["RESOLVED", "CLOSED"]).map(status =>
            <button key={status} disabled={busy === d.id || (notes[d.id] || "").trim().length < 3} className="btn-outline" onClick={() => update(d.id, status)}>{t(status.replace("_", " "))}</button>)}</div>
        </>}
      </article>)}
  </div>;
}
