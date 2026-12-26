"use client";
import { imageProps } from "@/lib/image-delivery.mjs";
import { LocalizedElement } from "@/components/localized";

import { Localized } from "@/components/localized";
import Link from "next/link";
import { useState } from "react";
import { BadgeCheck, Eye, Star, StarOff, ShieldAlert, Download, Store, Ticket, Users, Ban, RotateCcw, CalendarClock, Pencil } from "lucide-react";
import { api, useFetch, useDebounce, downloadCSV } from "@/lib/client";
import { useApp } from "@/components/store";
import { DashHead, Chips, TableShell, Busy } from "@/components/dash";
import { Modal, Field, StatusPill, EmptyState, SearchBox, Pagination } from "@/components/ui";
import { DiscountBadge } from "@/components/offer";
import { BusinessMap } from "@/components/map";
import { fmtDate, fmtDateTime, discountLabel } from "@/lib/constants";

function useModeration(reload) {
  const { toast } = useApp();
  const [busyId, setBusyId] = useState(null);
  const run = async (resource, id, body, msg) => {
    setBusyId(id);
    try {
      await api(`/admin/${resource}/${id}`, { method: "PATCH", body });
      toast(msg);
      reload();
      return true;
    } catch (e) {
      if (e.payload?.code === "NOT_ELIGIBLE") throw e;
      toast(e.message, "error");
      return false;
    } finally {
      setBusyId(null);
    }
  };
  return { run, busyId };
}

/* ---------------- MERCHANTS ---------------- */
export function MerchantsSection() {
  const { toast } = useApp();
  const [status, setStatus] = useState("ALL");
  const [q, setQ] = useState("");
  const dq = useDebounce(q);
  const { data, loading, reload } = useFetch(`/admin/merchants?status=${status}&q=${encodeURIComponent(dq)}`, [status, dq]);
  const { run, busyId } = useModeration(reload);
  const [view, setView] = useState(null);
  const [reject, setReject] = useState(null);
  const [reason, setReason] = useState("");

  return (
    <div>
      <DashHead title="Merchant Management" sub="Verify businesses before they can publish offers" />
      <div className="flex flex-wrap items-center gap-3">
        <Chips value={status} onChange={setStatus} options={["ALL", "PENDING", "APPROVED", "REJECTED", "SUSPENDED"].map((v) => ({ v, label: v === "ALL" ? "All" : v[0] + v.slice(1).toLowerCase() }))} />
        <SearchBox value={q} onChange={setQ} placeholder="Search business, owner or email…" className="w-full sm:w-72" />
      </div>
      <div className="mt-4">
        {loading && !data ? <Busy /> : (data?.merchants || []).length === 0 ? <EmptyState icon={Store} title="No merchants found" /> : (
          <TableShell headers={["Business", "Contact", "City · Category", "Plan", "Offers / Claims", "Status", "Actions"]}>
            {data.merchants.map((m) => (
              <tr key={m.id} className="hover:bg-paper/60">
                <td className="table-td">
                  <button onClick={() => setView(m)} className="text-left">
                    <p className="flex items-center gap-1 font-extrabold text-ink hover:text-primary">{m.businessName} {m.verified && <BadgeCheck size={13} className="text-primary" />}</p>
                    <p className="text-[11px] font-semibold text-muted">{m.ownerName}</p>
                  </button>
                  <Link className="mt-1 block text-xs font-bold text-primary hover:underline" href={`/admin/merchants/${m.id}`}>
                    {m.visits}{" "}<Localized text={" estimated visits · View profile"} /></Link>
                </td>
                <td className="table-td text-[11.5px] text-muted">{m.email}<br />+91 {m.phone}</td>
                <td className="table-td text-muted">{m.cityName} · {m.catName}</td>
                <td className="table-td"><span className="pill border-primary/20 bg-primary-soft text-primary">{m.plan}</span></td>
                <td className="table-td font-bold">{m.offerCount} / {m.claimCount}</td>
                <td className="table-td"><StatusPill status={m.status} kind="merchant" /></td>
                <td className="table-td">
                  <div className="flex flex-wrap gap-1.5">
                    {(m.status === "PENDING" || m.status === "REJECTED") && (
                      <>
                        <button disabled={busyId === m.id} onClick={() => run("merchants", m.id, { action: "approve" }, `${m.businessName} verified ✅`)} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-emerald-50 px-3 text-[11px] font-extrabold text-emerald-700 hover:bg-emerald-100"><Localized text={"Verify"} /></button>
                        <button disabled={busyId === m.id} onClick={() => { setReject(m); setReason(""); }} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-rose-50 px-3 text-[11px] font-extrabold text-rose-600 hover:bg-rose-100">{<Localized text={"Reject"} />}</button>
                      </>
                    )}
                    {m.status === "APPROVED" && (
                      <button disabled={busyId === m.id} onClick={() => run("merchants", m.id, { action: "suspend" }, `${m.businessName} suspended.`)} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-slate-100 px-3 text-[11px] font-extrabold text-slate-600 hover:bg-slate-200"><Ban size={11} className="mr-1 inline" /><Localized text={"Suspend"} /></button>
                    )}
                    {m.status === "SUSPENDED" && (
                      <button disabled={busyId === m.id} onClick={() => run("merchants", m.id, { action: "restore" }, `${m.businessName} restored.`)} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-primary-soft px-3 text-[11px] font-extrabold text-primary"><RotateCcw size={11} className="mr-1 inline" /><Localized text={"Restore"} /></button>
                    )}
                    <button onClick={() => setView(m)} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-paper px-3 text-[11px] font-extrabold text-muted hover:text-primary"><Eye size={11} className="mr-1 inline" /><Localized text={"View"} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </TableShell>
        )}
      </div>

      <Modal open={!!view} onClose={() => setView(null)} title={view?.businessName} wide>
        {view && (
          <div className="p-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...imageProps(view.coverUrl, 1200, "(max-width: 680px) 100vw, 640px")} decoding="async" alt="" className="h-40 w-full rounded-2xl object-cover" />
            <Link href={`/admin/merchants/${view.id}`} className="btn-outline btn-sm mt-4"><Localized text={"Visit history & edit profile"} /></Link>
            <div className="mt-4 grid gap-2 text-[13px] font-semibold text-muted sm:grid-cols-2">
              <p><span className="font-extrabold text-ink"><Localized text={"Owner:"} /></span> {view.ownerName}</p>
              <p><span className="font-extrabold text-ink"><Localized text={"Contact:"} /></span> +91 {view.phone} · {view.email}</p>
              <p><span className="font-extrabold text-ink"><Localized text={"Location:"} /></span> {view.cityName} · {view.catName}</p>
              <p><span className="font-extrabold text-ink"><Localized text={"Joined:"} /></span> {fmtDate(view.createdAt)}</p>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">{view.description}</p>
            <p className="mt-2 text-[12px] font-semibold text-muted">📍 {view.address}</p>
            <div className="mt-3"><BusinessMap lat={view.lat} lng={view.lng} className="h-48" /></div>
          </div>
        )}
      </Modal>

      <Modal open={!!reject} onClose={() => setReject(null)} title="Reject verification">
        <div className="space-y-4 p-5">
          <Field label="Reason (sent to merchant)">
            <LocalizedElement as="textarea" className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Business address could not be verified." />
          </Field>
          <button className="btn-danger h-11 w-full rounded-full" onClick={async () => {
            const okDone = await run("merchants", reject.id, { action: "reject", reason: reason || "Details could not be verified" }, "Merchant rejected and notified.");
            if (okDone) setReject(null);
          }}><Localized text={"Reject merchant"} /></button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- OFFERS ---------------- */
export function OffersSection() {
  const { toast } = useApp();
  const [tab, setTab] = useState("PENDING_REVIEW");
  const [q, setQ] = useState("");
  const dq = useDebounce(q);
  const { data, loading, reload } = useFetch(`/admin/offers?status=${tab}&q=${encodeURIComponent(dq)}`, [tab, dq]);
  const { run, busyId } = useModeration(reload);
  const [preview, setPreview] = useState(null);
  const [reasonModal, setReasonModal] = useState(null); // {offer, action}
  const [reason, setReason] = useState("");
  const [feature, setFeature] = useState(null);
  const [fOrder, setFOrder] = useState(9);
  const [fUntil, setFUntil] = useState("");
  const [canForce, setCanForce] = useState(false);
  const [edit, setEdit] = useState(null);
  const [editF, setEditF] = useState({});

  const doFeature = async (force = false) => {
    try {
      const done = await run("offers", feature.id, { action: "feature", featuredOrder: Number(fOrder), featuredUntil: fUntil || null, force }, force ? "Featured with plan override ⭐" : "Offer featured on homepage ⭐");
      if (done) { setFeature(null); setCanForce(false); }
    } catch (e) {
      setCanForce(true);
      toast(e.message, "info");
    }
  };

  const submitReason = async () => {
    if (reason.trim().length < 6) return toast("Reason must be at least 6 characters.", "error");
    const done = await run("offers", reasonModal.offer.id, { action: reasonModal.action, reason }, reasonModal.action === "reject" ? "Offer rejected & merchant notified." : "Offer disabled.");
    if (done) { setReasonModal(null); setReason(""); }
  };

  const saveEdit = async () => {
    const done = await run("offers", edit.id, { action: "edit", ...editF }, "Offer details updated.");
    if (done) setEdit(null);
  };

  return (
    <div>
      <DashHead title="Offer Moderation" sub="Only approved, in-date offers appear in the customer app" />
      <div className="flex flex-wrap items-center gap-3">
        <Chips value={tab} onChange={setTab} options={[
          { v: "PENDING_REVIEW", label: "Pending review" }, { v: "LIVE", label: "Live" }, { v: "FEATURED", label: "★ Featured" },
          { v: "PAUSED", label: "Paused" }, { v: "REJECTED", label: "Rejected" }, { v: "EXPIRED", label: "Expired" }, { v: "ALL", label: "All" },
        ]} />
        <SearchBox value={q} onChange={setQ} placeholder="Search offer or business…" className="w-full sm:w-72" />
      </div>

      <div className="mt-4 space-y-3">
        {loading && !data ? <Busy /> : (data?.offers || []).length === 0 ? (
          <EmptyState icon={Ticket} title="Nothing here" body={tab === "PENDING_REVIEW" ? "Approval queue is clear 🎉" : "No offers match this filter."} />
        ) : data.offers.map((o) => {
          const expired = new Date(o.expiresAt) < new Date();
          return (
            <div key={o.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-3.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img {...imageProps(o.imageUrl, 96)} decoding="async" alt="" className="h-16 w-24 shrink-0 cursor-pointer rounded-xl object-cover" onClick={() => setPreview(o)} />
                <div className="min-w-0 flex-1 basis-56">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={expired ? "EXPIRED" : o.status} />
                    <DiscountBadge offer={o} className="px-1.5 py-0.5 text-[10px]" />
                    {o.featured && <span className="pill border-primary/20 bg-primary-soft text-primary">★ #{o.featuredOrder}{o.featuredUntil ? ` until ${fmtDate(o.featuredUntil, { day: "numeric", month: "short" })}` : ""}</span>}
                  </div>
                  <p className="mt-1.5 line-clamp-1 cursor-pointer text-[14px] font-bold text-ink hover:text-primary" onClick={() => setPreview(o)}>{o.title}</p>
                  <p className="text-[11.5px] font-semibold text-muted">{o.merchant.businessName} ({o.merchant.plan}) · {o.city.name} · {fmtDate(o.startsAt, { day: "numeric", month: "short" })} – {fmtDate(o.expiresAt)} · {o.claimCount}{" "}<Localized text={" claims"} /></p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  <button onClick={() => setPreview(o)} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-paper px-3 text-[11px] font-extrabold text-muted hover:text-primary"><Eye size={11} className="mr-1 inline" /><Localized text={"Preview"} /></button>
                  {o.status !== "APPROVED" && !expired && (
                    <button disabled={busyId === o.id} onClick={() => run("offers", o.id, { action: "approve" }, "Approved & live ✅")} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-emerald-50 px-3 text-[11px] font-extrabold text-emerald-700 hover:bg-emerald-100">{<Localized text={"Approve"} />}</button>
                  )}
                  {o.status !== "REJECTED" && (
                    <button disabled={busyId === o.id} onClick={() => { setReasonModal({ offer: o, action: "reject" }); setReason(""); }} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-rose-50 px-3 text-[11px] font-extrabold text-rose-600 hover:bg-rose-100">{<Localized text={"Reject"} />}</button>
                  )}
                  {o.status === "APPROVED" && !expired && (o.featured ? (
                    <button disabled={busyId === o.id} onClick={() => run("offers", o.id, { action: "unfeature" }, "Removed from featured.")} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-primary-soft px-3 text-[11px] font-extrabold text-primary"><StarOff size={11} className="mr-1 inline" /><Localized text={"Unfeature"} /></button>
                  ) : (
                    <button disabled={busyId === o.id} onClick={() => { setFeature(o); setFOrder(9); setFUntil(""); setCanForce(false); }} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-primary-soft px-3 text-[11px] font-extrabold text-primary"><Star size={11} className="mr-1 inline" /><Localized text={"Feature"} /></button>
                  ))}
                  {o.status === "APPROVED" && !expired && (
                    <button disabled={busyId === o.id} onClick={() => { setReasonModal({ offer: o, action: "disable" }); setReason(""); }} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-slate-100 px-3 text-[11px] font-extrabold text-slate-600 hover:bg-slate-200"><Localized text={"Disable"} /></button>
                  )}
                  {!expired && (
                    <LocalizedElement as="button" disabled={busyId === o.id} onClick={() => run("offers", o.id, { action: "expire" }, "Offer expired & removed from customer app.")} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-slate-100 px-3 text-[11px] font-extrabold text-slate-600 hover:bg-slate-200" title="Remove expired/dead offer"><CalendarClock size={11} className="mr-1 inline" /><Localized text={"Expire"} /></LocalizedElement>
                  )}
                  <button onClick={() => { setEdit(o); setEditF({ title: o.title, description: o.description, expiresAt: new Date(o.expiresAt).toISOString().slice(0, 10) }); }} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-paper px-3 text-[11px] font-extrabold text-muted hover:text-primary"><Pencil size={11} className="mr-1 inline" />{<Localized text={"Edit"} />}</button>
                </div>
              </div>
              {o.rejectionReason && o.status !== "APPROVED" && (
                <p className="mt-2.5 rounded-xl bg-rose-50/70 px-3.5 py-2 text-[11.5px] font-bold text-rose-600"><Localized text={"Reason: "} />{" "}{o.rejectionReason}</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Preview */}
      <Modal open={!!preview} onClose={() => setPreview(null)} title="Offer preview" wide tall>
        {preview && (
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...imageProps(preview.imageUrl, 1200, "(max-width: 680px) 100vw, 640px")} decoding="async" alt="" className="h-52 w-full object-cover" />
            <div className="p-5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={preview.status} />
                <DiscountBadge offer={preview} />
                <span className="pill border-line bg-paper text-muted"><Localized text={preview.category.name} /></span>
              </div>
              <h3 className="mt-3 text-[19px] font-extrabold text-ink">{preview.title}</h3>
              <p className="mt-1 text-[12.5px] font-bold text-muted">{preview.merchant.businessName} · {preview.merchant.address}</p>
              <p className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-muted">{preview.description}</p>
              <div className="mt-4 rounded-2xl bg-paper p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted"><Localized text={"Terms"} /></p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[12.5px] font-semibold text-muted">
                  {(preview.terms || "").split("\n").filter(Boolean).map((t, i) => <li key={i}>{t}</li>)}
                </ul>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-[12.5px] font-semibold text-muted sm:grid-cols-4">
                <p><span className="block text-[10.5px] font-extrabold uppercase text-muted/70"><Localized text={"Starts"} /></span>{fmtDate(preview.startsAt)}</p>
                <p><span className="block text-[10.5px] font-extrabold uppercase text-muted/70">{<Localized text={"Expires"} />}</span>{fmtDate(preview.expiresAt)}</p>
                <p><span className="block text-[10.5px] font-extrabold uppercase text-muted/70"><Localized text={"Max claims"} /></span>{preview.maxClaims || <Localized text={"Unlimited"} />}</p>
                <p><span className="block text-[10.5px] font-extrabold uppercase text-muted/70"><Localized text={"Per phone"} /></span>{preview.maxPerPhone}</p>
              </div>
              {preview.status === "PENDING_REVIEW" && (
                <div className="mt-5 flex gap-2.5">
                  <button className="btn-primary flex-1" onClick={async () => { const d = await run("offers", preview.id, { action: "approve" }, "Approved & live ✅"); if (d) setPreview(null); }}><Localized text={"Approve offer"} /></button>
                  <button className="btn-danger h-11 flex-1 rounded-full" onClick={() => { setReasonModal({ offer: preview, action: "reject" }); setReason(""); setPreview(null); }}>{<Localized text={"Reject"} />}</button>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Reason modal */}
      <Modal open={!!reasonModal} onClose={() => setReasonModal(null)} title={reasonModal?.action === "reject" ? "Reject offer" : "Disable misleading offer"}>
        <div className="space-y-4 p-5">
          <p className="text-[13px] font-bold text-ink">{reasonModal?.offer.title}</p>
          <Field label="Reason (shared with merchant)">
            <LocalizedElement as="textarea" className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Discount appears misleading — clarify exclusions and resubmit." maxLength={300} />
          </Field>
          <button className="btn-danger h-11 w-full rounded-full" onClick={submitReason}>{reasonModal?.action === "reject" ? <Localized text={"Reject offer"} /> : <Localized text={"Disable offer"} />}</button>
        </div>
      </Modal>

      {/* Feature modal */}
      <Modal open={!!feature} onClose={() => { setFeature(null); setCanForce(false); }} title="Feature on homepage carousel">
        <div className="space-y-4 p-5">
          <p className="text-[13px] font-bold text-ink">{feature?.title}</p>
          <p className="text-[12px] font-semibold text-muted"><Localized text={"Merchant plan: "} />{" "}<span className="font-extrabold text-primary">{feature?.merchant.plan}</span>{" "}<Localized text={" — Growth & Premium are featured-eligible."} /></p>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Carousel position" hint="1 shows first">
              <input className="input" type="number" min={1} max={20} value={fOrder} onChange={(e) => setFOrder(e.target.value)} />
            </Field>
            <Field label="Feature until (optional)" hint="Auto-removes after this date">
              <input className="input" type="date" value={fUntil} onChange={(e) => setFUntil(e.target.value)} />
            </Field>
          </div>
          <button className="btn-primary w-full" onClick={() => doFeature(false)}><Star size={14} />{" "}<Localized text={" Feature offer"} /></button>
          {canForce && (
            <button className="btn-outline w-full border-blue-300 text-blue-700" onClick={() => doFeature(true)}><Localized text={"Override plan restriction & feature anyway"} /></button>
          )}
        </div>
      </Modal>

      {/* Edit modal */}
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Edit offer information">
        <div className="space-y-4 p-5">
          <Field label="Title"><input className="input" value={editF.title || ""} onChange={(e) => setEditF({ ...editF, title: e.target.value })} /></Field>
          <Field label="Description"><textarea className="input" rows={3} value={editF.description || ""} onChange={(e) => setEditF({ ...editF, description: e.target.value })} /></Field>
          <Field label="Expiry date"><input className="input" type="date" value={editF.expiresAt || ""} onChange={(e) => setEditF({ ...editF, expiresAt: e.target.value })} /></Field>
          <button className="btn-primary w-full" onClick={saveEdit}>{<Localized text={"Save changes"} />}</button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- CLAIMS ---------------- */
export function ClaimsSection() {
  const { toast } = useApp();
  const [status, setStatus] = useState("ALL");
  const [q, setQ] = useState("");
  const dq = useDebounce(q);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { data, loading } = useFetch(`/admin/claims?status=${status}&q=${encodeURIComponent(dq)}&from=${from}&to=${to}`, [status, dq, from, to]);
  const [page, setPage] = useState(1);
  const rows = data?.claims || [];
  const paged = rows.slice((page - 1) * 20, page * 20);

  return (
    <div>
      <DashHead title="Claims Management" sub="Every claim across the platform">
        <button className="btn-outline btn-sm" disabled={!rows.length} onClick={() => {
          downloadCSV("dealora-all-claims.csv", rows.map((c) => ({ ClaimID: c.claimId, Customer: c.customerName, Phone: c.customerPhone, Business: c.businessName, Offer: c.offerTitle, Status: c.status, ClaimedAt: fmtDateTime(c.claimedAt) })));
          toast("All claims exported.");
        }}><Download size={13} />{<Localized text={"Export CSV"} />}</button>
      </DashHead>
      <div className="flex flex-wrap items-center gap-2.5">
        <Chips value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={["ALL", "PENDING", "REDEEMED", "REJECTED", "EXPIRED"].map((v) => ({ v, label: v === "ALL" ? "All" : v[0] + v.slice(1).toLowerCase() }))} />
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search claim, customer, business…" className="w-full sm:w-72" />
        <LocalizedElement as="input" type="date" className="input h-10 w-auto text-[12px] font-bold" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
        <LocalizedElement as="input" type="date" className="input h-10 w-auto text-[12px] font-bold" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
      </div>
      <div className="mt-4">
        {loading && !data ? <Busy /> : rows.length === 0 ? <EmptyState icon={Ticket} title="No claims found" /> : (
          <>
            <TableShell headers={["Claim ID", "Customer", "Phone", "Business", "Offer", "Date", "Status"]}>
              {paged.map((c) => (
                <tr key={c.id} className="hover:bg-paper/60">
                  <td className="table-td font-mono text-[11.5px] font-extrabold text-primary">{c.claimId}</td>
                  <td className="table-td font-bold">{c.customerName}</td>
                  <td className="table-td text-muted">{c.customerPhone.startsWith("deleted-") ? <Localized text={"anonymised"} /> : `+91 ${c.customerPhone}`}</td>
                  <td className="table-td">{c.businessName}</td>
                  <td className="table-td max-w-[200px]"><span className="line-clamp-1 text-muted">{c.offerTitle}</span></td>
                  <td className="table-td whitespace-nowrap text-muted">{fmtDateTime(c.claimedAt)}</td>
                  <td className="table-td"><StatusPill status={c.status} kind="claim" /></td>
                </tr>
              ))}
            </TableShell>
            <Pagination page={page} pages={Math.ceil(rows.length / 20)} onPage={setPage} />
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------- CUSTOMERS ---------------- */
export function CustomersSection() {
  const [q, setQ] = useState("");
  const dq = useDebounce(q);
  const { data, loading } = useFetch(`/admin/customers?q=${encodeURIComponent(dq)}`, [dq]);
  return (
    <div>
      <DashHead title="Customers" sub="Authenticated customers who have claimed an offer" />
      <SearchBox value={q} onChange={setQ} placeholder="Search name or phone…" className="w-full sm:w-80" />
      <div className="mt-4">
        {loading && !data ? <Busy /> : (data?.customers || []).length === 0 ? <EmptyState icon={Users} title="No customers found" /> : (
          <TableShell headers={["Customer", "Phone", "Claims", "Redeemed", "Rejected", "Last claim", "Businesses visited"]}>
            {data.customers.map((c) => (
              <tr key={c.phone} className="hover:bg-paper/60">
                <td className="table-td font-bold">{c.name}</td>
                <td className="table-td text-muted">+91 {c.phone}</td>
                <td className="table-td font-extrabold">{c.claims}</td>
                <td className="table-td font-bold text-mint">{c.redeemed}</td>
                <td className="table-td font-bold text-rosex">{c.rejected}</td>
                <td className="table-td whitespace-nowrap text-muted">{fmtDateTime(c.lastClaim)}</td>
                <td className="table-td max-w-[260px]"><span className="line-clamp-1 text-[11.5px] text-muted">{c.businesses.join(", ")}</span></td>
              </tr>
            ))}
          </TableShell>
        )}
      </div>
    </div>
  );
}

/* ---------------- FRAUD ---------------- */
export function FraudSection() {
  const { data, loading, reload } = useFetch("/admin/fraud");
  const { toast } = useApp();
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(null);
  return (
    <div>
      <DashHead title="Fraud Monitoring" sub="Heuristics: 3+ claims/24h, 5+ total claims, or repeated rejections" />
      {loading && !data ? <Busy /> : (data?.flags || []).length === 0 ? (
        <EmptyState icon={ShieldAlert} title="No suspicious activity" body="Claim patterns look healthy across the platform." />
      ) : (
        <div className="space-y-3">
          {data.flags.map((f) => (
            <div key={f.phone} className="card p-4">
              <button className="flex w-full flex-wrap items-center gap-3 text-left" onClick={() => { setNote(""); setOpen(open === f.phone ? null : f.phone); }}>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rosex"><ShieldAlert size={17} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-extrabold text-ink">{f.name} <span className="font-mono text-[12px] font-bold text-muted">+91 {f.phone}</span></p>
                  <p className="text-[11.5px] font-semibold text-muted">{f.total}{" "}<Localized text={" total claims · "} />{" "}{f.rejected}{" "}<Localized text={" rejected"} /></p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {f.reasons.map((r) => <span key={r} className="pill border-rose-200 bg-rose-50 text-rose-600">{r}</span>)}
                </div>
              </button>
              {open === f.phone && (
                <div className="mt-3 space-y-2 border-t border-line pt-3">
                  {f.reviewedAt && <p className="text-sm text-muted">Reviewed {fmtDateTime(f.reviewedAt)}</p>}
                  <textarea className="input" aria-label="Review note" placeholder="Review note" maxLength={500}
                    value={note} onChange={e => setNote(e.target.value)} />
                  <button className="btn-outline" disabled={note.trim().length < 3} onClick={async () => {
                    try { await api("/admin/fraud", { method: "PATCH", body: { phone: f.phone, note } }); setNote(""); reload(); toast("Review saved."); }
                    catch (e) { toast(e.message, "error"); }
                  }}>Save review</button>
                  {f.offers.slice(0, 8).map((o, i) => (
                    <div key={i} className="flex items-center gap-2.5 text-[12px] font-semibold text-muted">
                      <StatusPill status={o.status} kind="claim" />
                      <span className="min-w-0 flex-1 truncate">{o.title} · {o.business}</span>
                      <span className="shrink-0">{fmtDateTime(o.at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
