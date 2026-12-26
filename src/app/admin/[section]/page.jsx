"use client";
import { useAuth } from "@/lib/client";
import { FinanceSubscriptions } from "@/components/finance-subscriptions";
import { useParams } from "next/navigation";
import { SystemHealth } from "@/components/system-health";
import { AdminDisputes } from "@/components/disputes";
import { EmptyState } from "@/components/ui";
import { MerchantsSection, OffersSection, ClaimsSection, CustomersSection, FraudSection } from "@/components/admin-core";
import { TaxonomySection, NotificationsSection, SubscriptionsSection, ReportsSection, TeamSection, AuditSection, SettingsSection } from "@/components/admin-ops";

const SECTIONS = {
  merchants: MerchantsSection,
  offers: OffersSection,
  claims: ClaimsSection,
  customers: CustomersSection,
  fraud: FraudSection,
  disputes: AdminDisputes,
  health: SystemHealth,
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
  const { user } = useAuth();
  if (section === "subscriptions" && user?.adminRole === "FINANCE") return <FinanceSubscriptions />;
  const C = SECTIONS[section];
  if (!C) return <EmptyState title="Section not found" body="Pick a module from the sidebar." />;
  return <C />;
}
