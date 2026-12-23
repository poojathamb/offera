"use client";
import { imageProps } from "@/lib/image-delivery.mjs";
import { Localized } from "@/components/localized";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Pause, Play, RotateCcw, Tags } from "lucide-react";
import { api, useFetch } from "@/lib/client";
import { useApp } from "@/components/store";
import { DashHead, Chips, Busy } from "@/components/dash";
import { EmptyState, StatusPill } from "@/components/ui";
import { DiscountBadge } from "@/components/offer";
import { fmtDate, offerLive } from "@/lib/constants";

export default function MerchantOffers() {
  const { toast, t } = useApp();
  const { data, loading, reload } = useFetch("/offers?mine=1");
  const [tab, setTab] = useState("ALL");
  const [busyId, setBusyId] = useState(null);
  const offers = data?.offers || [];

  const buckets = useMemo(() => {
    const expired = (o) => new Date(o.expiresAt) < new Date();
    return {
      ALL: offers,
      APPROVED: offers.filter((o) => o.status === "APPROVED" && !expired(o)),
      PENDING_REVIEW: offers.filter((o) => o.status === "PENDING_REVIEW"),
      PAUSED: offers.filter((o) => o.status === "PAUSED" && !expired(o)),
      REJECTED: offers.filter((o) => o.status === "REJECTED"),
      EXPIRED: offers.filter(expired),
    };
  }, [offers]);

  const act = async (o, action) => {
    setBusyId(o.id);
    try {
      await api(`/offers/${o.id}`, { method: "PATCH", body: { action } });
      toast(action === "pause" ? "Offer paused — hidden from customers." : action === "resume" ? "Offer is live again ✅" : "Offer resubmitted for review.");
      reload();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusyId(null);
    }
  };

  const rows = buckets[tab] || [];

  return (
    <div>
      <DashHead title="My Offers" sub="Every offer goes through admin review before customers see it">
        <Link href="/merchant/offers/new" className="btn-primary btn-sm"><Plus size={14} />{<Localized text={"Create offer"} />}</Link>
      </DashHead>

      <Chips
        value={tab}
        onChange={setTab}
        options={[
          { v: "ALL", label: "All", count: buckets.ALL.length },
          { v: "APPROVED", label: "Active", count: buckets.APPROVED.length },
          { v: "PENDING_REVIEW", label: "Pending", count: buckets.PENDING_REVIEW.length },
          { v: "PAUSED", label: "Paused", count: buckets.PAUSED.length },
          { v: "REJECTED", label: "Rejected", count: buckets.REJECTED.length },
          { v: "EXPIRED", label: "Expired", count: buckets.EXPIRED.length },
        ]}
      />

      <div className="mt-4 space-y-3">
        {loading && !data ? <Busy /> : rows.length === 0 ? (
          <EmptyState icon={Tags} title="No offers here" body="Create an offer and submit it for review — it takes two minutes."
            action={<Link href="/merchant/offers/new" className="btn-primary btn-sm"><Plus size={13} />{<Localized text={"Create your first offer"} />}</Link>} />
        ) : rows.map((o) => {
          const expired = new Date(o.expiresAt) < new Date();
          return (
            <div key={o.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-3.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img {...imageProps(o.imageUrl, 96)} decoding="async" alt="" className="h-16 w-24 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 flex-1 basis-52">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={expired ? "EXPIRED" : o.status} />
                    <DiscountBadge offer={o} className="px-1.5 py-0.5 text-[10px]" />
                    {o.featured && !expired && <span className="pill border-primary/20 bg-primary-soft text-primary"><Localized text={"★ Featured"} /></span>}
                  </div>
                  <p className="mt-1.5 line-clamp-1 text-[14px] font-bold text-ink">{o.title}</p>
                  <p className="mt-0.5 text-[11.5px] font-semibold text-muted">
                    {fmtDate(o.startsAt, { day: "numeric", month: "short" })} – {fmtDate(o.expiresAt)} · {o.claimCount}{o.maxClaims ? `/${o.maxClaims}` : ""}{" "}<Localized text={" claimed · "} />{" "}{o.viewCount}{" "}<Localized text={" views"} /></p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Link href={`/merchant/offers/${o.id}`} className="btn-outline btn-sm"><Pencil size={12} />{<Localized text={"Edit"} />}</Link>
                  {o.status === "APPROVED" && !expired && (
                    <button onClick={() => act(o, "pause")} disabled={busyId === o.id} className="btn-outline btn-sm"><Pause size={12} />{<Localized text={"Pause"} />}</button>
                  )}
                  {o.status === "PAUSED" && !expired && (
                    <button onClick={() => act(o, "resume")} disabled={busyId === o.id} className="btn-primary btn-sm"><Play size={12} />{<Localized text={"Resume"} />}</button>
                  )}
                  {(o.status === "REJECTED" || expired) && (
                    <button onClick={() => act(o, "resubmit")} disabled={busyId === o.id || (expired && new Date(o.expiresAt) < new Date() && o.status !== "REJECTED")} className="btn-outline btn-sm" title={expired ? "Edit the dates first, then resubmit" : ""}>
                      <RotateCcw size={12} />{" "}<Localized text={" Resubmit"} /></button>
                  )}
                </div>
              </div>
              {o.status === "REJECTED" && o.rejectionReason && (
                <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2 text-[12px] font-bold text-rose-600"><Localized text={"Admin: "} />{" "}{o.rejectionReason}</p>
              )}
              {expired && o.status !== "REJECTED" && (
                <p className="mt-3 rounded-xl bg-paper px-3.5 py-2 text-[12px] font-semibold text-muted"><Localized text={"This offer has expired. Edit it with new dates to run it again."} /></p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
