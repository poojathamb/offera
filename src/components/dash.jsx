"use client";
import { LocalizedElement } from "@/components/localized";

import { AccountProfile } from "@/components/account-profile";
import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, ExternalLink, Loader2, Menu, MoreHorizontal } from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, BarChart, Bar,
} from "recharts";
import { Logo, PageLoader, Modal, ThemeControl, LanguageSelector } from "@/components/ui";
import { NotificationBell } from "@/components/nav";
import { useAuth } from "@/lib/client";
import { useApp } from "@/components/store";
import { initials, CHART_COLORS } from "@/lib/constants";

export function DashShell({ kind, nav, children }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { toast, t } = useApp();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const allowed = kind === "ADMIN" ? ["ADMIN"] : ["MERCHANT"];
  const okUser = user && allowed.includes(user.role);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(kind === "MERCHANT" ? "/merchant/login" : "/admin/login");
    else if (kind === "ADMIN" && user.mustChangePassword && pathname !== "/admin/change-password") router.replace("/admin/change-password");
    else if (!allowed.includes(user.role)) {
      const destination = user.role === "ADMIN" ? "/admin" : user.role === "MERCHANT" ? "/merchant" : "/";
      router.replace(destination);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, pathname]);

  if (loading || !okUser) return <div className="min-h-dvh bg-paper"><PageLoader /></div>;

  const navLinks = (mobile = false) =>
    nav.map((n) => {
      const active = n.href === `/${kind.toLowerCase()}` ? pathname === n.href : pathname.startsWith(n.href);
      const I = n.icon;
      return (
        <Link
          key={n.href}
          href={n.href}
          onClick={() => { if (mobileNavOpen) setMobileNavOpen(false); }}
          className={
            mobile
              ? `chip min-h-11 w-full justify-start text-[13px] ${active ? "chip-active" : ""}`
              : `flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-bold transition-colors ${active ? "bg-action text-white shadow-[0_10px_22px_-10px_rgba(36,88,211,0.35)]" : "text-muted hover:bg-primary-soft hover:text-primary"}`
          }
        >
          <I size={mobile ? 13 : 16} />
          {t(n.label)}
          {n.badge > 0 && (
            <span className={`ml-auto rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${mobile ? "bg-surface/20" : active ? "bg-surface/20 text-white" : "bg-rosex text-white"}`}>
              {n.badge}
            </span>
          )}
        </Link>
      );
    });

  return (
    <div className="min-h-dvh bg-paper">
      <aside className="fixed inset-y-0 left-0 z-[90] hidden w-60 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center border-b border-line px-5"><Logo /></div>
        <div className="px-5 pt-4">
          <span className="pill border-primary/20 bg-primary-soft text-primary">{t(kind === "ADMIN" ? "Admin console" : "Merchant portal")}</span>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3.5">{navLinks()}</nav>
        <div className="border-t border-line p-3.5">
          <div className="mb-2 flex items-center justify-between gap-3 px-3">
            <span className="text-[12px] font-semibold text-muted">{t("Appearance")}</span>
            <ThemeControl />
          </div>
          <div className="mb-3 flex items-center justify-between gap-3 px-3">
            <span className="text-[12px] font-semibold text-muted">{t("Language")}</span>
            <LanguageSelector />
          </div>
          <Link href="/" className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-bold text-muted transition hover:text-primary">
            <ExternalLink size={14} /> {t("View customer app")}
          </Link>
          <div className="mt-1 flex items-center gap-2.5 rounded-xl bg-paper px-3 py-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-action text-[11px] font-extrabold text-white">{initials(user.name)}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-extrabold text-ink">{user.name}</p>
              <p className="truncate text-[10px] font-semibold text-muted">{user.email}</p>
            </div>
            
          </div>
          <button type="button" onClick={async () => {
            if (!(await logout())) return toast("Sign-out failed. Please try again.", "error");
            toast("Signed out.", "info");
            router.replace(kind === "MERCHANT" ? "/merchant/login" : "/admin/login");
          }} className="mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-line text-[13px] font-bold text-muted hover:text-rosex">
            <LogOut size={15} /> {t("Logout")}
          </button>
        </div>
      </aside>

      <div className="lg:pl-60">
        <header className="pt-safe sticky top-0 z-[80] border-b border-line bg-surface/85 backdrop-blur-lg">
          <div className="flex h-14 items-center justify-between gap-3 px-3 sm:h-16 sm:px-6">
            <div className="flex min-w-0 items-center gap-2 lg:hidden">
              <LocalizedElement as="button" type="button" onClick={() => setMobileNavOpen(true)} className="icon-btn shrink-0" aria-label="Open section navigation" aria-haspopup="dialog"><Menu size={18} /></LocalizedElement>
              <div className="min-w-0"><Logo small /><span className="block truncate text-[11px] font-bold text-muted">{t(nav.find((n) => (n.href === `/${kind.toLowerCase()}` ? pathname === n.href : pathname.startsWith(n.href)))?.label || "Workspace")}</span></div>
            </div>
            <p className="hidden text-[14px] font-bold text-muted lg:block">
              {t(nav.find((n) => (n.href === `/${kind.toLowerCase()}` ? pathname === n.href : pathname.startsWith(n.href)))?.label || "Dashboard")}
            </p>
            <div className="flex items-center gap-2">
              <LanguageSelector />
              <div className="hidden sm:block"><ThemeControl /></div>
              <NotificationBell scope="server" />
              <LocalizedElement as="button"
                onClick={async () => { if (!(await logout())) return toast("Sign-out failed. Please try again.", "error"); toast("Signed out.", "info"); router.replace(kind === "MERCHANT" ? "/merchant/login" : "/admin/login"); }}
                className="icon-btn hidden sm:inline-flex lg:hidden" aria-label="Sign out"
              >
                <LogOut size={16} />
              </LocalizedElement>
              <div className="hidden sm:block"><AccountProfile user={user} /></div>
            </div>
          </div>
        </header>
        <Modal open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} title={kind === "ADMIN" ? "Admin sections" : "Merchant sections"}>
          <nav aria-label={`${kind === "ADMIN" ? "Admin" : "Merchant"} navigation`} className="space-y-1 p-3">
            {navLinks(true)}
            <div className="flex items-center justify-between gap-3 border-t border-line px-3 py-3">
              <span className="text-sm font-bold text-muted">{t("Appearance")}</span><ThemeControl />
            </div>
            <button className="btn-outline w-full sm:hidden" onClick={async () => {
              if (!(await logout())) return toast("Sign-out failed. Please try again.", "error");
              setMobileNavOpen(false); router.replace(kind === "MERCHANT" ? "/merchant/login" : "/admin/login");
            }}><LogOut size={16} /> {t("Logout")}</button>
          </nav>
        </Modal>
        <main className={`mx-auto max-w-[1200px] p-4 sm:p-6 ${kind === "MERCHANT" ? "pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-16" : "pb-16"}`}>{children}</main>
        {kind === "MERCHANT" && <nav className="merchant-mobile-nav" aria-label="Merchant navigation">
          {nav.slice(0, 3).map(n => {
            const Icon = n.icon;
            const active = n.href === "/merchant" ? pathname === n.href : pathname.startsWith(n.href);
            return <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}>
              <Icon size={20} aria-hidden="true" /><span>{t(n.href === "/merchant/claims" ? "Claims" : n.label)}</span>
            </Link>;
          })}
          <button type="button" onClick={() => setMobileNavOpen(true)} aria-haspopup="dialog">
            <MoreHorizontal size={20} aria-hidden="true" /><span>{t("More")}</span>
          </button>
        </nav>}
      </div>
    </div>
  );
}

export function DashHead({ title, sub, children }) {
  const { t } = useApp();
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">{t(title)}</h1>
        {sub && <p className="mt-0.5 text-[13px] font-semibold text-muted">{t(sub)}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Chips({ options, value, onChange }) {
  const { t } = useApp();
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto">
      {options.map((o) => (
        <button key={o.v} onClick={() => onChange(o.v)} className={`chip h-9 text-[12px] ${value === o.v ? "chip-active" : ""}`}>
          {t(o.label)}
          {o.count != null && <span className={`rounded-full px-1.5 text-[10.5px] font-extrabold ${value === o.v ? "bg-surface/20" : "bg-paper"}`}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function TableShell({ headers, children, empty }) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse">
          <thead className="border-b border-line bg-paper/70">
            <tr>{headers.map((h) => <th key={h} className="table-th">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line/70">{children}</tbody>
        </table>
      </div>
      {empty}
    </div>
  );
}

export function Busy({ label = "Loading…" }) {
  return (
    <div className="flex items-center justify-center gap-2 py-14 text-muted">
      <Loader2 size={18} className="animate-spin text-primary" />
      <span className="text-[13px] font-bold">{label}</span>
    </div>
  );
}

const tooltipStyle = { color: "var(--color-ink)", background: "var(--color-surface)", borderRadius: 14, border: "1px solid var(--color-line)", boxShadow: "0 12px 30px -12px rgba(20,32,51,0.16)", fontSize: 12, fontFamily: "Manrope, Inter, sans-serif", fontWeight: 600 };

export function ChartCard({ title, sub, children, action }) {
  const { t } = useApp();
  return (
    <div className="card min-w-0 p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[14px] font-bold text-ink">{t(title)}</h3>
          {sub && <p className="text-[11.5px] font-semibold text-muted">{t(sub)}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export function TrendChart({ data, series, height = 240 }) {
  const uid = useId().replace(/:/g, "");
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 5, right: 5, left: -18, bottom: 0 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color || CHART_COLORS[i]} stopOpacity={0.28} />
              <stop offset="100%" stopColor={s.color || CHART_COLORS[i]} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke="var(--color-line)" />
        <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--color-muted)", fontWeight: 700 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
        <YAxis tick={{ fontSize: 10, fill: "var(--color-muted)", fontWeight: 700 }} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} />
        {series.map((s, i) => (
          <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color || CHART_COLORS[i]} strokeWidth={2.4} fill={`url(#${uid}-${s.key})`} dot={false} activeDot={{ r: 4 }} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, height = 220 }) {
  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="88%" paddingAngle={3} strokeWidth={0}>
            {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
        </PieChart>
      </ResponsiveContainer>
      <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
        {data.map((d, i) => (
          <span key={d.name} className="flex items-center gap-1.5 text-[11px] font-bold text-muted">
            <span className="h-2 w-2 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
            {d.name} · {d.value}
          </span>
        ))}
      </div>
    </div>
  );
}

export function BarsChart({ data, height = 240, color = "#2458D3", name = "Count" }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 5, right: 5, left: -22, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--color-line)" />
        <XAxis dataKey="name" tick={{ fontSize: 9.5, fill: "var(--color-muted)", fontWeight: 700 }} tickLine={false} axisLine={false} interval={0} />
        <YAxis tick={{ fontSize: 10, fill: "var(--color-muted)", fontWeight: 700 }} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(36,88,211,0.06)" }} />
        <Bar dataKey="value" name={name} fill={color} radius={[7, 7, 0, 0]} maxBarSize={38} />
      </BarChart>
    </ResponsiveContainer>
  );
}
