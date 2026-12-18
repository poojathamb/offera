"use client";
import { useParams } from "next/navigation";
import { EmptyState } from "@/components/ui";
import { MerchantsSection, OffersSection, ClaimsSection, CustomersSection, FraudSection } from "@/components/admin-core";
import { TaxonomySection, NotificationsSection, SubscriptionsSection, ReportsSection, TeamSection, AuditSection, SettingsSection } from "@/components/admin-ops";

const SECTIONS = {
  merchants: MerchantsSection,
  offers: OffersSection,
  claims: ClaimsSection,
  customers: CustomersSection,
  fraud: FraudSection,
  taxonomy: TaxonomySection,
  notifications: NotificationsSection,
  subscriptions: SubscriptionsSection,
  reports: ReportsSection,
  team: TeamSection,
  audit: AuditSection,
  settings: SettingsSection,
};

export default function AdminSectionPage() {
  const { section } = useParams();
  const C = SECTIONS[section];
  if (!C) return <EmptyState title="Section not found" body="Pick a module from the sidebar." />;
  return <C />;
}
