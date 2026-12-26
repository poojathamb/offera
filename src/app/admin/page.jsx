"use client";
import { imageProps } from "@/lib/image-delivery.mjs";
import { LocalizedElement } from "@/components/localized";

import { Localized } from "@/components/localized";
import { useState } from "react";
import Link from "next/link";
import { Users, Store, BadgeCheck, Tags, Clock, CheckCircle2, Ticket, Flame, IndianRupee, Eye } from "lucide-react";
import { api, useFetch } from "@/lib/client";
import { adminAllowed } from "@/lib/operations.mjs";
import { useAuth } from "@/lib/client";
import { useApp } from "@/components/store";
import { DashHead, ChartCard, TrendChart, DonutChart, Busy } from "@/components/dash";
import { StatCard, StatusPill, Modal, Field } from "@/components/ui";
import { DiscountBadge } from "@/components/offer";
import { fmtDateTime } from "@/lib/constants";

export default function AdminOverview() {
  const { toast } = useApp();
  const { user } = useAuth();
  const { data, loading, reload } = useFetch("/admin/stats");
  const an = useFetch("/analytics/admin");
  const [reject, setReject] = useState(null);
  const [reason, setReason] = useState("");
  const [busyId, setBusyId] = useState(null);
  const s = data?.stats;
  if (user?.adminRole && user.adminRole !== "SUPER") return <div>
    <DashHead title="Workspace" sub="Your available administration tools" />
    <div className="flex flex-wrap gap-3">{[
      ["merchants", "Merchants"], ["offers", "Offers & Approval"], ["claims", "Claims"],
      ["disputes", "Disputes"], ["fraud", "Fraud Monitor"], ["reports", "Reports"], ["subscriptions", "Subscriptions"]
    ].filter(([key]) => adminAllowed(user.adminRole, key)).map(([key, label]) =>
      <Link key={key} className="btn-outline" href={"/admin/" + key}>{label}</Link>)}</div>
  </div>;

  const approve = async (o) => {
    setBusyId(o.id);
    try {
      await api(`/admin/offers/${o.id}`, { method: "PATCH", body: { action: "approve" } });
      toast(`“${o.title}” is now live ✅`);
      reload();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusyId(null);
    }
  };

  const doReject = async () => {
    if (reason.trim().length < 6) return toast("Give a short reason (min 6 characters).", "error");
    setBusyId(reject.id);
    try {
      await api(`/admin/offers/${reject.id}`, { method: "PATCH", body: { action: "reject", reason } });
      toast("Offer rejected and merchant notified.");
      setReject(null);
      setReason("");
      reload();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <DashHead title="Platform Overview" sub="Kolhapur first — built for every Indian city" />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard icon={Users} label="Customers" value={s?.customers ?? "…"} sub="unique claimants" />
        <StatCard icon={Store} label="Merchants" value={s?.merchants ?? "…"} sub={`${s?.pendingMerchants ?? 0} awaiting verification`} tone="blue" />
        <StatCard icon={BadgeCheck} label="Verified" value={s?.verifiedMerchants ?? "…"} tone="mint" />
        <StatCard icon={Tags} label="Total offers" value={s?.offers ?? "…"} sub={`${s?.activeOffers ?? 0} live now`} />
        <StatCard icon={Clock} label="Pending offers" value={s?.pendingOffers ?? "…"} tone="blue" />
        <StatCard icon={Ticket} label="Total claims" value={s?.claims ?? "…"} />
        <StatCard icon={Flame} label="Pending claims" value={s?.pendingClaims ?? "…"} tone="blue" />
        <StatCard icon={CheckCircle2} label="Redeemed" value={s?.redeemedClaims ?? "…"} tone="mint" />
        <StatCard icon={IndianRupee} label={s?.paymentsEnabled ? "MRR" : "Projected MRR"} value={`₹${(s?.mrr ?? 0).toLocaleString("en-IN")}`} sub={s?.paymentsEnabled ? "active subscriptions" : "payments not activated"} tone="sky" />
        <StatCard icon={Eye} label="Live offers" value={s?.activeOffers ?? "…"} tone="primary" />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ChartCard title="Platform activity — last 14 days" sub="Claims, redemptions and new offer submissions">
          {an.data ? (
            <TrendChart data={an.data.series} series={[
              { key: "value", name: "Claims", color: "#2458D3" },
              { key: "redeemed", name: "Redeemed", color: "#20A477" },
              { key: "offers", name: "New offers", color: "#087CA8" },
            ]} />
          ) : <Busy />}
        </ChartCard>
        <ChartCard title="Offers by category" sub="Live + historical">
          {an.data ? <DonutChart data={an.data.categoryDist} /> : <Busy />}
        </ChartCard>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Approval queue" sub="Oldest submissions reviewed first" action={<Link href="/admin/offers" className="text-[12px] font-extrabold text-primary"><Localized text={"All offers →"} /></Link>}>
          {loading && !data ? <Busy /> : (
            <div className="space-y-3">
              {(data?.pendingOffers || []).length === 0 && <p className="py-6 text-center text-[12.5px] font-semibold text-muted"><Localized text={"Queue is clear 🎉"} /></p>}
              {(data?.pendingOffers || []).map((o) => (
                <div key={o.id} className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img {...imageProps(o.imageUrl, 64)} decoding="async" alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-[12.5px] font-bold text-ink">{o.title}</p>
                    <p className="text-[10.5px] font-semibold text-muted">{o.merchant.businessName} · <Localized text={o.category.name} /></p>
                  </div>
                  <DiscountBadge offer={o} className="hidden shrink-0 px-1.5 text-[9.5px] sm:inline-flex" />
                  <div className="flex shrink-0 gap-1.5">
                    <button onClick={() => approve(o)} disabled={busyId === o.id} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-emerald-50 px-3 text-[11px] font-extrabold text-emerald-700 hover:bg-emerald-100">{<Localized text={"Approve"} />}</button>
                    <button onClick={() => { setReject(o); setReason(""); }} disabled={busyId === o.id} className="h-8 min-h-11 sm:min-h-8 cursor-pointer rounded-full bg-rose-50 px-3 text-[11px] font-extrabold text-rose-600 hover:bg-rose-100">{<Localized text={"Reject"} />}</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ChartCard>
        <ChartCard title="Latest claims" sub="Across all businesses" action={<Link href="/admin/claims" className="text-[12px] font-extrabold text-primary"><Localized text={"All claims →"} /></Link>}>
          {loading && !data ? <Busy /> : (
            <div className="space-y-2.5">
              {(data?.recentClaims || []).map((c) => (
                <div key={c.id} className="flex items-center gap-3">
                  <span className="font-mono text-[11px] font-extrabold text-primary">{c.claimId}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-bold text-ink">{c.customerName} <span className="font-semibold text-muted">→ {c.businessName}</span></p>
                    <p className="text-[10.5px] font-semibold text-muted">{fmtDateTime(c.claimedAt)}</p>
                  </div>
                  <StatusPill status={c.status} kind="claim" />
                </div>
              ))}
            </div>
          )}
        </ChartCard>
      </div>

      <Modal open={!!reject} onClose={() => setReject(null)} title="Reject offer">
        <div className="space-y-4 p-5">
          <p className="text-[13px] font-bold text-ink">{reject?.title}</p>
          <Field label="Reason (shared with merchant)">
            <LocalizedElement as="textarea" className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Discount terms are unclear — please specify exclusions." maxLength={300} />
          </Field>
          <div className="flex gap-2.5">
            <button className="btn-outline flex-1" onClick={() => setReject(null)}>{<Localized text={"Cancel"} />}</button>
            <button className="btn-danger h-11 flex-1 rounded-full" onClick={doReject}>{<Localized text={"Reject offer"} />}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
