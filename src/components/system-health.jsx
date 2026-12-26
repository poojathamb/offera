"use client";
import { useFetch } from "@/lib/client";
import { DashHead, Busy } from "@/components/dash";
import { useApp } from "@/components/store";
export function SystemHealth() {
  const { data, loading, error, reload } = useFetch("/admin/health");
  const { t } = useApp();
  return <div><DashHead title="System health" sub="Current service configuration and database status">
    <button className="btn-outline" onClick={reload}>{t("Refresh")}</button></DashHead>
    {loading && !data ? <Busy /> : error ? <p role="alert">{error.message}</p> : data && <div className="card space-y-2 p-5">
      <p>{t("Database")}: {t(data.database)} · {data.latencyMs} ms</p>
      <p>{t("Queued push offers")}: {data.queued}</p><p>{t("Open disputes")}: {data.open}</p>
      <p>{t("Cloudinary configured")}: {t(data.cloudinary ? "Yes" : "No")}</p>
      <p>{t("Payments configured")}: {t(data.payments ? "Yes" : "No")}</p>
    </div>}
  </div>;
}
