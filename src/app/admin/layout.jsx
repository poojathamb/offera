"use client";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Store, Tags, Ticket, Users, Map, Megaphone, CreditCard, BarChart3, ShieldAlert, UserCog, ScrollText, Settings,
} from "lucide-react";
import { adminAllowed } from "@/lib/operations.mjs";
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
    { href: "/admin/disputes", label: "Disputes", icon: Ticket },
    { href: "/admin/fraud", label: "Fraud Monitor", icon: ShieldAlert },
    { href: "/admin/team", label: "Team & Roles", icon: UserCog },
    { href: "/admin/audit", label: "Audit Log", icon: ScrollText },
    { href: "/admin/health", label: "System health", icon: ShieldAlert },
    { href: "/admin/settings", label: "Settings", icon: Settings },
  ];

  // The login screen lives under /admin, but it must not be wrapped in the
  // authenticated dashboard shell (which intentionally waits for an admin).
  if (pathname === "/admin/login") return children;

  const sections = { "Offers & Approval": "offers", "Categories & Cities": "settings", "Team & Roles": "users", "Audit Log": "audit", "Fraud Monitor": "fraud" };
  const visible = nav.filter(n => n.href === "/admin" || adminAllowed(user?.adminRole, sections[n.label] || n.href.split("/").pop()));
  return <DashShell kind="ADMIN" nav={visible}>{children}</DashShell>;
}
