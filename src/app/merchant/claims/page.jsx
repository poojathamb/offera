"use client";
import { LocalizedElement } from "@/components/localized";

import { Localized } from "@/components/localized";
import { useState } from "react";
import { CheckCircle2, XCircle, Download, Ticket, Copy } from "lucide-react";
import { api, useFetch, useDebounce, downloadCSV } from "@/lib/client";
import { useApp } from "@/components/store";
import { DashHead, Chips, TableShell, Busy } from "@/components/dash";
import { Modal, Field, StatusPill, EmptyState, Pagination, SearchBox } from "@/components/ui";
import { fmtDateTime } from "@/lib/constants";

export default function MerchantClaims() {
  const { toast, t } = useApp();
  const [q, setQ] = useState("");
  const dq = useDebounce(q);
  const [status, setStatus] = useState("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState(null); // {claim, action}
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const { data, loading, reload, setData } = useFetch(
    `/claims?status=${status}&q=${encodeURIComponent(dq)}&from=${from}&to=${to}&page=${page}&limit=15`,
    [status, dq, from, to, page]
  );
  const rows = data?.claims || [];
  const counts = data?.counts || {};

  const doAction = async () => {
    if (!confirm) return;
    const { claim, action } = confirm;
    if (action === "reject" && reason.trim().length < 4) return toast("Please give a short reason for rejecting.", "error");
    setBusy(true);
    // optimistic update
    setData((d) => ({ ...d, claims: d.claims.map((c) => (c.id === claim.id ? { ...c, status: action === "redeem" ? "REDEEMED" : "REJECTED", redeemedAt: new Date().toISOString(), rejectionReason: reason } : c)) }));
    try {
      await api(`/claims/${claim.id}`, { method: "PATCH", body: { action, reason } });
      toast(action === "redeem" ? `${claim.customerName}'s claim marked redeemed ✅` : "Claim rejected with reason.");
      setConfirm(null);
      setReason("");
      reload();
    } catch (e) {
      toast(e.message, "error");
      reload();
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    downloadCSV("dealora-claims.csv", rows.map((c) => ({
      ClaimID: c.claimId, Customer: c.customerName, Phone: c.customerPhone, Offer: c.offerTitle,
      Status: c.status, ClaimedAt: fmtDateTime(c.claimedAt), RedeemedAt: c.redeemedAt ? fmtDateTime(c.redeemedAt) : "",
    })));
    toast("Claims exported as CSV.");
  };

  const Actions = ({ c }) =>
    c.status === "PENDING" ? (
      <div className="flex gap-1.5">
        <button onClick={() => { setConfirm({ claim: c, action: "redeem" }); setReason(""); }} className="inline-flex h-8 min-h-11 sm:min-h-8 cursor-pointer items-center gap-1 rounded-full bg-emerald-50 px-3 text-[11.5px] font-extrabold text-emerald-700 transition hover:bg-emerald-100">
          <CheckCircle2 size={12} />{" "}<Localized text={" Redeem"} /></button>
        <button onClick={() => { setConfirm({ claim: c, action: "reject" }); setReason(""); }} className="inline-flex h-8 min-h-11 sm:min-h-8 cursor-pointer items-center gap-1 rounded-full bg-rose-50 px-3 text-[11.5px] font-extrabold text-rose-600 transition hover:bg-rose-100">
          <XCircle size={12} />{" "}<Localized text={" Reject"} /></button>
      </div>
    ) : <span className="text-[11px] font-bold text-muted">{c.status === "REDEEMED" ? fmtDateTime(c.redeemedAt) : c.rejectionReason || "—"}</span>;

  return (
    <div>
      <DashHead title="Customer Claims" sub="Customers show their Claim ID at your counter — confirm it here">
        <button onClick={exportCsv} className="btn-outline btn-sm" disabled={!rows.length}><Download size={13} />{<Localized text={"Export CSV"} />}</button>
      </DashHead>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name, phone, claim ID or offer…" className="w-full sm:w-80" />
          <div className="flex items-center gap-2">
            <LocalizedElement as="input" type="date" className="input h-10 w-auto text-[12px] font-bold" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
            <span className="text-[11px] font-bold text-muted"><Localized text={"to"} /></span>
            <LocalizedElement as="input" type="date" className="input h-10 w-auto text-[12px] font-bold" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
          </div>
        </div>
        <Chips
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          options={[
            { v: "ALL", label: "All", count: counts.ALL ?? 0 },
            { v: "PENDING", label: "Pending", count: counts.PENDING ?? 0 },
            { v: "REDEEMED", label: "Redeemed", count: counts.REDEEMED ?? 0 },
            { v: "REJECTED", label: "Rejected", count: counts.REJECTED ?? 0 },
            { v: "EXPIRED", label: "Expired", count: counts.EXPIRED ?? 0 },
          ]}
        />
      </div>

      <div className="mt-4">
        {loading && !data ? <Busy /> : rows.length === 0 ? (
          <EmptyState icon={Ticket} title="No claims found" body="When customers claim your offers, they appear here instantly." />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block">
              <TableShell headers={["Claim ID", "Customer", "Phone", "Offer", "Claim date", "Status", "Actions"]}>
                {rows.map((c) => (
                  <tr key={c.id} className="transition hover:bg-paper/60">
                    <td className="table-td">
                      <button
                        className="flex cursor-pointer items-center gap-1 font-mono text-[12px] font-extrabold text-primary"
                        onClick={async () => { try { await navigator.clipboard.writeText(c.claimId); toast("Claim ID copied."); } catch {} }}
                      >
                        {c.claimId} <Copy size={10} />
                      </button>
                    </td>
                    <td className="table-td font-bold">{c.customerName}</td>
                    <td className="table-td font-semibold text-muted">+91 {c.customerPhone}</td>
                    <td className="table-td max-w-[220px]"><span className="line-clamp-1 font-semibold">{c.offerTitle}</span></td>
                    <td className="table-td whitespace-nowrap text-muted">{fmtDateTime(c.claimedAt)}</td>
                    <td className="table-td"><StatusPill status={c.status} kind="claim" /></td>
                    <td className="table-td"><Actions c={c} /></td>
                  </tr>
                ))}
              </TableShell>
            </div>
            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {rows.map((c) => (
                <div key={c.id} className="card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-extrabold text-primary">{c.claimId}</span>
                    <StatusPill status={c.status} kind="claim" />
                  </div>
                  <p className="mt-2 text-[14px] font-bold text-ink">{c.customerName} <span className="text-[12px] font-semibold text-muted">· +91 {c.customerPhone}</span></p>
                  <p className="mt-0.5 line-clamp-1 text-[12px] font-semibold text-muted">{c.offerTitle}</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-muted">{fmtDateTime(c.claimedAt)}</p>
                  <div className="mt-3"><Actions c={c} /></div>
                </div>
              ))}
            </div>
            <Pagination page={data.page} pages={data.pages} onPage={setPage} />
          </>
        )}
      </div>

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={confirm?.action === "redeem" ? "Confirm redemption" : "Reject claim"}>
        <div className="space-y-4 p-5">
          {confirm && (
            <div className="rounded-2xl bg-paper p-4 text-[13px] font-semibold text-muted">
              <p><span className="font-mono font-extrabold text-primary">{confirm.claim.claimId}</span> · {confirm.claim.customerName}</p>
              <p className="mt-1 line-clamp-1">{confirm.claim.offerTitle}</p>
            </div>
          )}
          {confirm?.action === "redeem" ? (
            <p className="text-[13px] leading-relaxed text-muted"><Localized text={"Confirm the customer visited your store and used this offer. This marks the claim as "} />{" "}<span className="font-extrabold text-mint"><Localized text={"REDEEMED"} /></span>{" "}<Localized text={" and cannot be undone."} /></p>
          ) : (
            <Field label="Reason for rejection" hint="The customer sees this in their claim history">
              <LocalizedElement as="textarea" className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Offer slots full for requested date" maxLength={200} />
            </Field>
          )}
          <div className="flex gap-2.5">
            <button className="btn-outline flex-1" onClick={() => setConfirm(null)}>{<Localized text={"Cancel"} />}</button>
            <button className={`${confirm?.action === "redeem" ? "btn-primary" : "btn-danger h-11 rounded-full"} flex-1`} onClick={doAction} disabled={busy}>
              {busy ? <Localized text={"Saving…"} /> : confirm?.action === "redeem" ? <Localized text={"Mark as Redeemed"} /> : <Localized text={"Reject Claim"} />}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
