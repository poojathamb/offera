"use client";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Store, Tags, Ticket, Users, Map, Megaphone, CreditCard, BarChart3, ShieldAlert, UserCog, ScrollText, Settings,
} from "lucide-react";
import { DashShell } from "@/components/dash";
import { useAuth, useFetch } from "@/lib/client";

export default function AdminLayout({ children }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const isAdmin = user && user.role === "ADMIN";
  const stats = useFetch(isAdmin ? "/admin/stats" : null, [isAdmin]);
  const s = stats.data?.stats;

  const nav = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/merchants", label: "Merchants", icon: Store, badge: s?.pendingMerchants },
    { href: "/admin/offers", label: "Offers & Approval", icon: Tags, badge: s?.pendingOffers },
    { href: "/admin/claims", label: "Claims", icon: Ticket },
    { href: "/admin/customers", label: "Customers", icon: Users },
    { href: "/admin/taxonomy", label: "Categories & Cities", icon: Map },
    { href: "/admin/notifications", label: "Notifications", icon: Megaphone },
    { href: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard },
    { href: "/admin/reports", label: "Reports", icon: BarChart3 },
    { href: "/admin/fraud", label: "Fraud Monitor", icon: ShieldAlert },
    { href: "/admin/team", label: "Team & Roles", icon: UserCog },
    { href: "/admin/audit", label: "Audit Log", icon: ScrollText },
    { href: "/admin/settings", label: "Settings", icon: Settings },
  ];

  // The login screen lives under /admin, but it must not be wrapped in the
  // authenticated dashboard shell (which intentionally waits for an admin).
  if (pathname === "/admin/login") return children;

  return <DashShell kind="ADMIN" nav={nav}>{children}</DashShell>;
}
