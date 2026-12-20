"use client";
import { Localized } from "@/components/localized";

import Link from "next/link";
import { useState } from "react";
import { useParams } from "next/navigation";
import { CalendarDays, CalendarRange, Download, Footprints, Pencil, Users } from "lucide-react";
import { useFetch, downloadCSV } from "@/lib/client";
import { Busy, DashHead } from "@/components/dash";
import { StatCard, StatusPill, Pagination } from "@/components/ui";
import MerchantProfileForm from "@/components/merchant-profile";

const dateLabel = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

export default function MerchantRecord() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(`/admin/merchants/${id}`);
  const [editing, setEditing] = useState(false);
  const [page, setPage] = useState(1);
  if (error) return <p role="alert">{error.message}</p>;
  if (loading || !data || data.merchant.id !== Number(id)) return <Busy />;
  const { merchant: m, report } = data;
  const days = report.days.slice((page - 1) * 14, page * 14);
  return (
    <div>
      <Link href="/admin/merchants" className="mb-4 inline-block text-sm font-bold text-primary"><Localized text={"← All merchants"} /></Link>
      <DashHead title={m.businessName} sub={[m.ownerName, m.cityName, m.plan].filter(Boolean).join(" · ")}>
        <StatusPill status={m.status} kind="merchant" />
        <button className="btn-outline btn-sm" onClick={() => setEditing(!editing)}>
          <Pencil size={14} /> {editing ? <Localized text={"Cancel editing"} /> : <Localized text={"Edit profile"} />}
        </button>
      </DashHead>
      {editing ? <MerchantProfileForm admin merchant={m} onSaved={() => { setEditing(false); reload(); }} /> : (
        <div className="card space-y-1 p-4 text-sm text-muted">
          <p className="font-bold text-ink">{m.address}</p>
          <p>{[m.phone, m.email].filter(Boolean).join(" · ")}</p>
          {m.description && <p>{m.description}</p>}
        </div>
      )}
      <h2 className="mb-3 mt-6 text-lg font-extrabold"><Localized text={"Estimated store visits"} /></h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={CalendarDays} label="Today" value={report.today} />
        <StatCard icon={CalendarRange} label="This month" value={report.month} />
        <StatCard icon={Footprints} label="All visits" value={report.total} />
        <StatCard icon={Users} label="Unique customers" value={report.unique} sub="All time" />
      </div>
      <p className="my-4 text-xs leading-relaxed text-muted"><Localized text={"Based on optional location sharing. Each account counts once per shop per day (IST). A return on another day adds a visit. Purchases are not verified."} /></p>
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-extrabold"><Localized text={"Daily history"} /></h3>
          <button className="btn-outline btn-sm" disabled={!days.length} onClick={() => downloadCSV(
            `merchant-${m.id}-visits.csv`, report.days.map(row => ({ Date_IST: row.day, Estimated_visits: row.visits }))
          )}><Download size={14} />{" "}<Localized text={" Download CSV"} /></button>
        </div>
        {days.length ? <>
          <table className="mt-4 w-full text-left text-sm">
            <thead><tr><th className="py-2"><Localized text={"Date (IST)"} /></th><th className="text-right"><Localized text={"Estimated visits"} /></th></tr></thead>
            <tbody>{days.map(row => <tr key={row.day} className="border-t border-line">
              <td className="py-3">{dateLabel.format(new Date(row.day))}</td><td className="text-right font-bold">{row.visits}</td>
            </tr>)}</tbody>
          </table>
          <Pagination page={page} pages={Math.ceil(report.days.length / 14)} onPage={setPage} />
        </> : <p className="mt-4 text-sm text-muted"><Localized text={"No estimated visits recorded yet."} /></p>}
      </div>
    </div>
  );
}
