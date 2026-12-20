"use client";
import { Localized } from "@/components/localized";

import { BadgeCheck } from "lucide-react";
import { useFetch, useAuth } from "@/lib/client";
import { DashHead, Busy } from "@/components/dash";
import { StatusPill } from "@/components/ui";
import MerchantProfileForm from "@/components/merchant-profile";

export default function MerchantProfile() {
  const { clearAuthCache } = useAuth();
  const { data, loading, error } = useFetch("/merchants/me");
  const m = data?.merchant;
  if (loading) return <Busy label="Loading business profile…" />;
  if (!m) return <p role="alert">{error?.message || <Localized text={"Profile unavailable."} />}</p>;

  return (
    <div>
      <DashHead title="Business Profile" sub="This is what customers see on your business page">
        <StatusPill status={m.status} kind="merchant" />
        {m.verified && <span className="pill border-primary/20 bg-primary-soft text-primary"><BadgeCheck size={11} />{" "}<Localized text={" Verified"} /></span>}
      </DashHead>

      <MerchantProfileForm key={m.id} merchant={m} onSaved={clearAuthCache} />
    </div>
  );
}
