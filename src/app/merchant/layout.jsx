"use client";
import { Localized } from "@/components/localized";

import { usePathname } from "next/navigation";
import { LayoutDashboard, Tags, Ticket, CreditCard, Store, Clock } from "lucide-react";
import { DashShell } from "@/components/dash";
import { useAuth, useFetch } from "@/lib/client";

export default function MerchantLayout({ children }) {
  const pathname = usePathname();
  const { merchant } = useAuth();
  const claims = useFetch(pathname === "/merchant/login" || pathname === "/merchant/register" ? null : "/claims?limit=1");
  const pending = claims.data?.counts?.PENDING || 0;

  if (pathname === "/merchant/login" || pathname === "/merchant/register") return children;

  const nav = [
    { href: "/merchant", label: "Overview", icon: LayoutDashboard },
    { href: "/merchant/offers", label: "My Offers", icon: Tags },
    { href: "/merchant/claims", label: "Customer Claims", icon: Ticket, badge: pending },
    { href: "/merchant/subscription", label: "Subscription", icon: CreditCard },
    { href: "/merchant/profile", label: "Business Profile", icon: Store },
  ];

  return (
    <DashShell kind="MERCHANT" nav={nav}>
      {merchant && merchant.status !== "APPROVED" && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3.5">
          <Clock size={17} className="mt-0.5 shrink-0 text-blue-600" />
          <div>
            <p className="text-[13.5px] font-extrabold text-blue-800">
              {merchant.status === "PENDING" ? <Localized text={"Your business is awaiting admin verification"} /> : `Your business is ${merchant.status.toLowerCase()}`}
            </p>
            <p className="text-[12px] font-semibold leading-relaxed text-blue-700">
              {merchant.status === "PENDING"
                ? <Localized text={"You can explore the dashboard now. Publishing offers unlocks as soon as our team verifies your business — usually within a day."} />
                : <Localized text={"Contact support@dealora.in to resolve this. Your offers are hidden from customers meanwhile."} />}
            </p>
          </div>
        </div>
      )}
      {children}
    </DashShell>
  );
}
