"use client";
import { useParams, useRouter } from "next/navigation";
import { useAuth, useFetch } from "@/lib/client";
import { DashHead } from "@/components/dash";
import { PageLoader, EmptyState } from "@/components/ui";
import OfferForm from "@/components/offer-form";

export default function EditOfferPage() {
  const { id } = useParams();
  const router = useRouter();
  const { merchant } = useAuth();
  const { data, loading, error } = useFetch(`/offers/${id}`, [id]);

  if (loading) return <PageLoader />;
  if (error) return <EmptyState title="Offer not found" body={error.message} />;

  return (
    <div>
      <DashHead title="Edit offer" sub={data.offer.title} />
      <OfferForm merchant={merchant} initial={data.offer} onSaved={() => router.push("/merchant/offers")} />
    </div>
  );
}
