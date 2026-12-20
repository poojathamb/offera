"use client";
import { Localized } from "@/components/localized";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { Clock } from "lucide-react";
import { useAuth } from "@/lib/client";
import { DashHead } from "@/components/dash";
import { EmptyState, PageLoader } from "@/components/ui";
import OfferForm from "@/components/offer-form";

export default function NewOfferPage() {
  const { merchant, loading } = useAuth();
  const router = useRouter();
  if (loading) return <PageLoader />;
  return (
    <div>
      <DashHead title="Create offer" sub="Fill the details — our team reviews and publishes it" />
      {merchant?.status !== "APPROVED" ? (
        <EmptyState icon={Clock} title="Verification required"
          body="Your business must be verified by our admin team before you can publish offers. This usually takes less than a day."
          action={<Link href="/merchant" className="btn-outline btn-sm"><Localized text={"Back to overview"} /></Link>} />
      ) : (
        <OfferForm merchant={merchant} onSaved={() => router.push("/merchant/offers")} />
      )}
    </div>
  );
}
