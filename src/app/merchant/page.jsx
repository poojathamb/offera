"use client";
import { Localized } from "@/components/localized";

import { MerchantProgress } from "@/components/merchant-progress";
import Link from "next/link";
import { useApp } from "@/components/store";
import { Tags, CheckCircle2, Clock, Ticket, Flame, Eye, ArrowRight, Crown } from "lucide-react";
import { useFetch, useAuth } from "@/lib/client";
import { DashHead, ChartCard, TrendChart, Busy } from "@/components/dash";
import { StatCard, StatusPill } from "@/components/ui";
import { fmtDateTime } from "@/lib/constants";

export default function MerchantOverview() {
  const { t } = useApp();
  const { user, merchant } = useAuth();
  const me = useFetch("/merchants/me");
  const cl = useFetch("/claims?limit=5");
  const an = useFetch("/analytics/merchant");
  const s = me.data?.stats;
  const counts = cl.data?.counts;

  return (
    <div>
      <DashHead title={`${t("Namaskar")}, ${user?.name?.split(" ")[0] || "Merchant"} 🙏`} sub={merchant?.businessName}>
        <Link href="/merchant/claims" className="btn-outline btn-sm">{t("Verify claim")}</Link>
        <Link href="/merchant/offers/new" className="btn-primary btn-sm">+ {t("Create offer")}</Link>
      </DashHead>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={Tags} label="Total offers" value={s?.totalOffers ?? "…"} />
        <StatCard icon={CheckCircle2} label="Active" value={s?.activeOffers ?? "…"} tone="mint" />
        <StatCard icon={Clock} label="Pending review" value={s?.pendingOffers ?? "…"} tone="blue" />
        <StatCard icon={Ticket} label="Total claims" value={counts?.ALL ?? "…"} />
        <StatCard icon={Flame} label="Pending claims" value={counts?.PENDING ?? "…"} tone="blue" />
        <StatCard icon={CheckCircle2} label="Redeemed" value={counts?.REDEEMED ?? "…"} tone="mint" />
      </div>


      <MerchantProgress merchant={me.data?.merchant} stats={s} analytics={an.data} />
      <div className="mt-5 grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Top offers" sub="By customer claims" action={<Link href="/merchant/offers" className="text-[12px] font-extrabold text-primary">{t("Manage")} →</Link>}>
          {an.data ? (
            <div className="space-y-2.5">
              {an.data.topOffers.length === 0 && <p className="py-6 text-center text-[12.5px] font-semibold text-muted">{t("No offers yet — create your first one!")}</p>}
              {an.data.topOffers.map((o, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-[11px] font-extrabold text-primary">{i + 1}</span>
                  <p className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-ink">{o.title}</p>
                  <span className="text-[11.5px] font-extrabold text-muted">{o.claims}{" "}<Localized text={" claims · "} />{" "}{o.views}{" "}<Localized text={" views"} /></span>
                </div>
              ))}
            </div>
          ) : <Busy />}
        </ChartCard>
        <ChartCard title="Recent claims" sub="Confirm redemptions in Customer Claims" action={<Link href="/merchant/claims" className="text-[12px] font-extrabold text-primary">{t("Open claims")} →</Link>}>
          {cl.data ? (
            <div className="space-y-2.5">
              {cl.data.claims.length === 0 && <p className="py-6 text-center text-[12.5px] font-semibold text-muted">{t("No claims yet. Share your offers to get started!")}</p>}
              {cl.data.claims.map((c) => (
                <div key={c.id} className="flex items-center gap-3">
                  <span className="font-mono text-[11px] font-extrabold text-primary">{c.claimId}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-bold text-ink">{c.customerName}</p>
                    <p className="truncate text-[10.5px] font-semibold text-muted">{c.offerTitle} · {fmtDateTime(c.claimedAt)}</p>
                  </div>
                  <StatusPill status={c.status} kind="claim" />
                </div>
              ))}
            </div>
          ) : <Busy />}
        </ChartCard>
      </div>
    </div>
  );
}

