"use client";
import Link from "next/link";
import { onboarding } from "@/lib/operations.mjs";
import { useApp } from "@/components/store";
import { ChartCard, TrendChart } from "@/components/dash";
export function MerchantProgress({ merchant, stats, analytics }) {
  const { t } = useApp();
  const steps = onboarding(merchant, stats?.totalOffers || 0);
  const completed = steps.filter(s => s.done).length;
  const totals = analytics?.totals;
  return <div className="mt-5 grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
    {merchant && stats && completed < steps.length && <ChartCard title="Business setup" sub={completed + " / " + steps.length}>
      <ul className="space-y-2">{steps.map(s => <li key={s.label} className="flex items-center justify-between gap-2 text-sm">
        <span>{s.done ? "✓ " : "○ "}{t(s.label)}</span>
        {!s.done && <Link className="text-primary font-bold" href={s.label === "Create your first offer" ? "/merchant/offers/new" : "/merchant/profile"}>
          {t("Open")} →</Link>}
      </li>)}</ul>
    </ChartCard>}
    {analytics && <ChartCard title="Performance" sub="Last 14 days">
      <div className="mb-3 flex flex-wrap gap-4 text-sm font-bold">
        <span>{t("Views")}: {totals?.views ?? 0}</span>
        <span>{t("Redemption rate")}: {totals?.claims ? (100 * totals.redeemed / totals.claims).toFixed(1) : "0"}%</span>
        <span>{t("Estimated visits today")}: {totals?.estimatedVisitsToday ?? 0}</span>
      </div>
      <TrendChart data={analytics.series} series={[{ key: "value", name: t("Claims") }, { key: "redeemed", name: t("Redeemed") }]} height={200} />
    </ChartCard>}
  </div>;
}
