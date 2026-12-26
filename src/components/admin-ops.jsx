"use client";
import { LocalizedElement } from "@/components/localized";

import { Localized } from "@/components/localized";

import { useState } from "react";
import { Plus, Megaphone, Download, Save, UserCog, ScrollText, MapPin, Sparkles, LockKeyhole } from "lucide-react";
import { api, useFetch, downloadCSV, useAuth } from "@/lib/client";
import { useApp } from "@/components/store";
import { DashHead, Chips, TableShell, Busy, ChartCard, TrendChart, DonutChart, BarsChart } from "@/components/dash";
import { Modal, Field, Toggle, CatIcon, EmptyState, ICONS } from "@/components/ui";
import { fmtDateTime, fmtDate } from "@/lib/constants";

/* ---------------- TAXONOMY ---------------- */
export function TaxonomySection() {
  const { toast } = useApp();
  const [tab, setTab] = useState("categories");
  const cats = useFetch("/categories?admin=1");
  const cities = useFetch("/cities?admin=1");
  const [areaCity, setAreaCity] = useState("");
  const areas = useFetch(`/areas${areaCity ? `?cityId=${areaCity}` : ""}`, [areaCity]);
  const [add, setAdd] = useState(null); // 'category' | 'city' | 'area'
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);

  const openAdd = (kind) => { setF(kind === "city" ? { state: "Maharashtra", active: true } : {}); setAdd(kind); };

  const save = async () => {
    setBusy(true);
    try {
      if (add === "category") await api("/categories", { method: "POST", body: f });
      if (add === "city") await api("/cities", { method: "POST", body: f });
      if (add === "area") await api("/areas", { method: "POST", body: { ...f, cityId: Number(f.cityId) } });
      toast(`${add[0].toUpperCase() + add.slice(1)} added.`);
      setAdd(null);
      cats.reload(); cities.reload(); areas.reload();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const toggleCat = async (c) => {
    try {
      await api(`/categories/${c.id}`, { method: "PATCH", body: { active: !c.active } });
      toast(c.active ? `${c.name} hidden from customers.` : `${c.name} is visible again.`);
      cats.reload();
    } catch (e) { toast(e.message, "error"); }
  };
  const toggleCity = async (c) => {
    try {
      await api(`/cities/${c.id}`, { method: "PATCH", body: { active: !c.active } });
      toast(c.active ? `${c.name} set to coming soon.` : `${c.name} is live 🎉`);
      cities.reload();
    } catch (e) { toast(e.message, "error"); }
  };

  return (
    <div>
      <DashHead title="Categories & Cities" sub="Shape the marketplace taxonomy for every city">
        <button className="btn-primary btn-sm" onClick={() => openAdd(tab === "categories" ? "category" : tab === "cities" ? "city" : "area")}>
          <Plus size={13} />{" "}<Localized text={" Add "} />{" "}{tab === "categories" ? <Localized text={"category"} /> : tab === "cities" ? <Localized text={"city"} /> : <Localized text={"area"} />}
        </button>
      </DashHead>
      <Chips value={tab} onChange={setTab} options={[{ v: "categories", label: "Categories" }, { v: "cities", label: "Cities" }, { v: "areas", label: "Areas" }]} />

      <div className="mt-4">
        {tab === "categories" && (cats.loading && !cats.data ? <Busy /> : (
          <TableShell headers={["Category", "Slug", "Offers", "Visible", ""]}>
            {cats.data.categories.map((c) => (
              <tr key={c.id} className="hover:bg-paper/60">
                <td className="table-td"><span className="flex items-center gap-2 font-extrabold"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary"><CatIcon icon={c.icon} size={14} /></span>{c.name}</span></td>
                <td className="table-td font-mono text-[11px] text-muted">{c.slug}</td>
                <td className="table-td font-bold">{c.offerCount}</td>
                <td className="table-td"><Toggle checked={c.active} onChange={() => toggleCat(c)} /></td>
                <td className="table-td text-[11px] font-semibold text-muted">#{c.sortOrder}</td>
              </tr>
            ))}
          </TableShell>
        ))}
        {tab === "cities" && (cities.loading && !cities.data ? <Busy /> : (
          <TableShell headers={["City", "State", "Centre", "Merchants", "Live"]}>
            {cities.data.cities.map((c) => (
              <tr key={c.id} className="hover:bg-paper/60">
                <td className="table-td font-extrabold"><span className="flex items-center gap-1.5"><MapPin size={13} className="text-primary" />{c.name}</span></td>
                <td className="table-td text-muted">{c.state}</td>
                <td className="table-td font-mono text-[11px] text-muted">{c.lat.toFixed(3)}, {c.lng.toFixed(3)}</td>
                <td className="table-td font-bold">{c.merchantCount}</td>
                <td className="table-td"><Toggle checked={c.active} onChange={() => toggleCity(c)} /></td>
              </tr>
            ))}
          </TableShell>
        ))}
        {tab === "areas" && (
          <div>
            <select className="input mb-3 w-auto" value={areaCity} onChange={(e) => setAreaCity(e.target.value)}>
              <option value=""><Localized text={"All cities"} /></option>
              {(cities.data?.cities || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {areas.loading && !areas.data ? <Busy /> : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {areas.data.areas.map((a) => (
                  <div key={a.id} className="card flex items-center gap-2.5 px-4 py-3">
                    <MapPin size={14} className="text-primary" />
                    <span className="text-[13px] font-bold text-ink">{a.name}</span>
                    <span className="ml-auto text-[11px] font-semibold text-muted">{cities.data?.cities.find((c) => c.id === a.cityId)?.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <Modal open={!!add} onClose={() => setAdd(null)} title={`Add ${add || ""}`}>
        <div className="space-y-4 p-5">
          <Field label="Name"><input className="input" value={f.name || ""} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          {add === "category" && (
            <Field label="Icon">
              <div className="flex flex-wrap gap-2">
                {Object.keys(ICONS).map((k) => (
                  <button key={k} onClick={() => setF({ ...f, icon: k })} className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border transition ${f.icon === k ? "border-primary bg-action text-white" : "border-line text-muted hover:text-primary"}`} title={k}>
                    <CatIcon icon={k} size={16} />
                  </button>
                ))}
              </div>
            </Field>
          )}
          {add === "city" && (
            <>
              <Field label="State"><input className="input" value={f.state || ""} onChange={(e) => setF({ ...f, state: e.target.value })} /></Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Centre latitude"><input className="input" type="number" step="0.0001" value={f.lat || ""} onChange={(e) => setF({ ...f, lat: e.target.value })} placeholder="16.7050" /></Field>
                <Field label="Centre longitude"><input className="input" type="number" step="0.0001" value={f.lng || ""} onChange={(e) => setF({ ...f, lng: e.target.value })} placeholder="74.2433" /></Field>
              </div>
              <Toggle checked={!!f.active} onChange={(v) => setF({ ...f, active: v })} label="Live for customers" />
            </>
          )}
          {add === "area" && (
            <Field label="City">
              <select className="input" value={f.cityId || ""} onChange={(e) => setF({ ...f, cityId: e.target.value })}>
                <option value=""><Localized text={"Select city…"} /></option>
                {(cities.data?.cities || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          )}
          <button className="btn-primary w-full" onClick={save} disabled={busy}>{busy ? <Localized text={"Saving…"} /> : <Localized text={"Add"} />}</button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- NOTIFICATIONS ---------------- */
export function NotificationsSection() {
  const { toast } = useApp();
  const cities = useFetch("/cities");
  const recent = useFetch("/notifications");
  const [f, setF] = useState({ audience: "CUSTOMERS", cityId: "", title: "", body: "" });
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    try {
      await api("/notifications", { method: "POST", body: { ...f, cityId: f.cityId ? Number(f.cityId) : null } });
      toast("Notification broadcast sent 📣");
      setF({ ...f, title: "", body: "" });
      recent.reload();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <DashHead title="Notification Management" sub="Targeted broadcasts — never spam every customer with every offer" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-4 p-5">
          <p className="flex items-center gap-2 text-[14px] font-extrabold text-ink"><Megaphone size={15} className="text-primary" />{" "}<Localized text={" Compose broadcast"} /></p>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Audience">
              <select className="input" value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })}>
                <option value="CUSTOMERS"><Localized text={"Customers"} /></option>
                <option value="MERCHANTS"><Localized text={"All verified merchants"} /></option>
                <option value="ADMINS"><Localized text={"Admin team"} /></option>
              </select>
            </Field>
            {f.audience === "CUSTOMERS" && (
              <Field label="City">
                <select className="input" value={f.cityId} onChange={(e) => setF({ ...f, cityId: e.target.value })}>
                  <option value=""><Localized text={"All cities"} /></option>
                  {(cities.data?.cities || []).filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
            )}
          </div>
          <Field label="Title"><LocalizedElement as="input" className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Diwali Dhamaka week is live 🪔" maxLength={90} /></Field>
          <Field label="Message"><LocalizedElement as="textarea" className="input" rows={3} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} placeholder="Short, useful, and specific to this audience…" maxLength={300} /></Field>
          <button className="btn-primary w-full" onClick={send} disabled={busy}>{busy ? <Localized text={"Sending…"} /> : <Localized text={"Send broadcast"} />}</button>
          <p className="text-[11px] leading-relaxed text-muted"><Localized text={"Delivered to in-app notification centres instantly. FCM push dispatch activates when FCM_SERVER_KEY is configured; customers must opt in."} /></p>
        </div>
        <div className="card p-5">
          <p className="text-[14px] font-extrabold text-ink"><Localized text={"Recent admin notifications"} /></p>
          <div className="mt-3 max-h-[420px] space-y-3 overflow-y-auto">
            {(recent.data?.notifications || []).map((n) => (
              <div key={n.id} className="rounded-xl bg-paper p-3.5">
                <p className="text-[12.5px] font-bold text-ink">{n.title}</p>
                <p className="mt-0.5 text-[11.5px] font-semibold text-muted">{n.body}</p>
                <p className="mt-1 text-[10px] font-extrabold uppercase tracking-wide text-muted/70">{fmtDateTime(n.createdAt)}</p>
              </div>
            ))}
            {recent.data && !recent.data.notifications.length && <p className="py-8 text-center text-[12.5px] font-semibold text-muted"><Localized text={"No notifications yet."} /></p>}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- SUBSCRIPTIONS / SETTINGS ---------------- */
export function SubscriptionsSection() {
  const { toast } = useApp();
  const { user } = useAuth();
  const { data, loading, reload } = useFetch("/admin/settings");
  const [plans, setPlans] = useState(null);
  const [busy, setBusy] = useState(false);
  const list = plans || data?.plans || [];

  const savePlans = async () => {
    setBusy(true);
    try {
      await api("/admin/settings", { method: "PATCH", body: { plans: list } });
      toast("Plan pricing updated across the platform.");
      reload();
    } catch (e) { toast(e.message, "error"); } finally { setBusy(false); }
  };

  const togglePayments = async (v) => {
    try {
      await api("/admin/settings", { method: "PATCH", body: { paymentsEnabled: v } });
      toast(v ? "Payments enabled — Razorpay checkout will be used when keys are set." : "Payments disabled — plan changes are instant (pilot mode).", "info");
      reload();
    } catch (e) { toast(e.message, "error"); }
  };

  if (loading && !data) return <Busy />;
  const isAdmin = user?.role === "ADMIN" && (!user.adminRole || user.adminRole === "SUPER");

  return (
    <div>
      <DashHead title="Subscription Management" sub="Editable launch pricing · Razorpay-ready architecture">
        {isAdmin && <button className="btn-primary btn-sm" onClick={savePlans} disabled={busy}><Save size={13} /> {busy ? <Localized text={"Saving…"} /> : <Localized text={"Save pricing"} />}</button>}
      </DashHead>

      <div className="card mb-5 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-[14px] font-extrabold text-ink"><Localized text={"Payment activation"} /></p>
          <p className="text-[12px] font-semibold text-muted"><Localized text={"Razorpay keys: "} />{" "}{data.razorpayConfigured ? <Localized text={"configured ✅"} /> : <Localized text={"not configured (set RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)"} />}{" "}<Localized text={" · FCM: "} />{" "}{data.fcmConfigured ? <Localized text={"on"} /> : <Localized text={"off"} />}{" "}<Localized text={" · Cloudinary: "} />{" "}{data.cloudinaryConfigured ? <Localized text={"on"} /> : <Localized text={"local uploads"} />}
          </p>
        </div>
        <Toggle checked={!!data.paymentsEnabled} onChange={isAdmin ? togglePayments : () => toast("Only admins can change this.", "info")} label={data.paymentsEnabled ? "Payments ON" : "Pilot mode (free)"} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {list.map((p, i) => (
          <div key={p.code} className="card p-5">
            <p className="text-[13px] font-extrabold text-ink">{p.name} <span className="font-mono text-[10px] text-muted">{p.code}</span></p>
            <div className="mt-3 space-y-3">
              <Field label="Price ₹/month">
                <input className="input" type="number" min={0} value={p.price} disabled={!isAdmin}
                  onChange={(e) => setPlans(list.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)))} />
              </Field>
              <Field label="Active offer limit">
                <input className="input" type="number" min={1} value={p.offerLimit} disabled={!isAdmin}
                  onChange={(e) => setPlans(list.map((x, j) => (j === i ? { ...x, offerLimit: Number(e.target.value) } : x)))} />
              </Field>
              <Toggle checked={p.featuredEligible} label="Featured eligible"
                onChange={(v) => isAdmin ? setPlans(list.map((x, j) => (j === i ? { ...x, featuredEligible: v } : x))) : null} />
            </div>
            <ul className="mt-3 space-y-1 text-[11.5px] font-semibold text-muted">
              {p.perks.map((perk) => <li key={perk}>· {perk}</li>)}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[12px] font-semibold text-muted"><Localized text={"Additional monetization ready: sponsored offers, featured placements, festival & city-wide campaigns (via featured scheduling + broadcasts)."} /></p>
    </div>
  );
}

/* ---------------- REPORTS ---------------- */
export function ReportsSection() {
  const { toast } = useApp();
  const { user } = useAuth();
  const an = useFetch("/analytics/admin");
  const exportClaims = async () => {
    try {
      const j = await api("/admin/claims?status=ALL");
      downloadCSV("dealora-report-claims.csv", j.claims.map((c) => ({ ClaimID: c.claimId, Customer: c.customerName, Business: c.businessName, Offer: c.offerTitle, Status: c.status, Claimed: fmtDateTime(c.claimedAt), Redeemed: c.redeemedAt ? fmtDateTime(c.redeemedAt) : "" })));
      toast("Report exported.");
    } catch (e) { toast(e.message, "error"); }
  };
  if (!an.data) return <Busy />;
  return (
    <div>
      <DashHead title="Reports & Analytics" sub="Platform-wide performance">
        {user?.adminRole !== "FINANCE" && <button className="btn-outline btn-sm" onClick={exportClaims}><Download size={13} />{" "}<Localized text={" Export claims report"} /></button>}
      </DashHead>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Activity trend" sub="Claims · redemptions · new offers (14 days)">
          <TrendChart data={an.data.series} series={[
            { key: "value", name: "Claims", color: "#2458D3" },
            { key: "redeemed", name: "Redeemed", color: "#20A477" },
            { key: "offers", name: "Offers", color: "#087CA8" },
          ]} />
        </ChartCard>
        <ChartCard title="Top merchants" sub="By customer claims">
          <BarsChart data={an.data.topMerchants} name="Claims" />
        </ChartCard>
        <ChartCard title="Category distribution" sub="Offers per category">
          <DonutChart data={an.data.categoryDist} />
        </ChartCard>
        <ChartCard title="City footprint" sub="Offers per city — ready for multi-city expansion">
          <BarsChart data={an.data.cityDist} name="Offers" color="#20A477" />
        </ChartCard>
      </div>
      <div className="card mt-4 flex items-center justify-between p-5">
        <div>
          <p className="text-[13px] font-extrabold text-ink">{an.data.paymentsEnabled ? <Localized text={"Monthly recurring revenue"} /> : <Localized text={"Projected MRR (pilot)"} />}</p>
          <p className="text-[11.5px] font-semibold text-muted"><Localized text={"Sum of active subscription plans"} /></p>
        </div>
        <p className="text-[26px] font-extrabold text-primary">₹{an.data.mrr.toLocaleString("en-IN")}</p>
      </div>
    </div>
  );
}

/* ---------------- TEAM ---------------- */
export function TeamSection() {
  const { toast } = useApp();
  const { user } = useAuth();
  const { data, loading, reload } = useFetch("/admin/users");
  const [add, setAdd] = useState(false);
  const [f, setF] = useState({ name: "", email: "", password: "", adminRole: "SUPPORT" });
  const [busy, setBusy] = useState(false);
  const isAdmin = user?.role === "ADMIN" && (!user.adminRole || user.adminRole === "SUPER");

  const create = async () => {
    setBusy(true);
    try {
      await api("/admin/users", { method: "POST", body: f });
      toast("Team member created.");
      setAdd(false);
      setF({ name: "", email: "", password: "", adminRole: "SUPPORT" });
      reload();
    } catch (e) { toast(e.message, "error"); } finally { setBusy(false); }
  };

  const toggle = async (u) => {
    try {
      await api(`/admin/users/${u.id}`, { method: "PATCH", body: { active: !u.active } });
      toast(u.active ? `${u.name} deactivated.` : `${u.name} re-activated.`);
      reload();
    } catch (e) { toast(e.message, "error"); }
  };

  return (
    <div>
      <DashHead title="Team & Permissions" sub="Admins manage everything · Moderators handle verification & offer review">
        {isAdmin && <button className="btn-primary btn-sm" onClick={() => setAdd(true)}><Plus size={13} />{" "}<Localized text={" Add team member"} /></button>}
      </DashHead>
      {loading && !data ? <Busy /> : (
        <TableShell headers={["User", "Email", "Role", "Business", "Joined", "Active"]}>
          {data.users.map((u) => (
            <tr key={u.id} className="hover:bg-paper/60">
              <td className="table-td font-extrabold">{u.name}{u.id === user?.uid && <span className="ml-1.5 text-[10px] font-bold text-primary"><Localized text={"(you)"} /></span>}</td>
              <td className="table-td text-muted">{u.email}</td>
              <td className="table-td">
                <span className="pill border-primary/20 bg-primary-soft text-primary">{u.role}</span>
              </td>
              <td className="table-td text-muted">{u.businessName || "—"}
                {isAdmin && u.role === "ADMIN" && u.id !== user?.uid && <select aria-label="Admin permissions" className="input mt-1"
                  value={u.adminRole || "SUPER"} onChange={async e => {
                    try { await api("/admin/users/" + u.id, { method: "PATCH", body: { adminRole: e.target.value } }); reload(); }
                    catch (err) { toast(err.message, "error"); }
                  }}>{["SUPER", "MODERATOR", "SUPPORT", "FINANCE"].map(r => <option key={r}>{r}</option>)}</select>}
              </td>
              <td className="table-td text-muted">{fmtDate(u.createdAt)}</td>
              <td className="table-td">{isAdmin && u.role !== "MERCHANT" && u.id !== user?.uid ? <Toggle checked={u.active} onChange={() => toggle(u)} /> : <span className="text-[11px] font-bold text-muted">{u.active ? <Localized text={"Yes"} /> : <Localized text={"No"} />}</span>}</td>
            </tr>
          ))}
        </TableShell>
      )}
      <Modal open={add} onClose={() => setAdd(false)} title="Add team member">
        <div className="space-y-4 p-5">
          <Field label="Name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Email"><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Temporary password" hint="Min 8 characters"><input className="input" type="text" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
          <Field label="Role">
            <select className="input" value={f.adminRole} onChange={(e) => setF({ ...f, adminRole: e.target.value })}>
              <option value="SUPER">Super admin</option>
              <option value="MODERATOR">Moderator</option>
              <option value="SUPPORT">Support</option>
              <option value="FINANCE">Finance</option>
            </select>
          </Field>
          <button className="btn-primary w-full" onClick={create} disabled={busy}>{busy ? <Localized text={"Creating…"} /> : <Localized text={"Create member"} />}</button>
        </div>
      </Modal>
    </div>
  );
}

/* ---------------- AUDIT ---------------- */
export function AuditSection() {
  const { data, loading } = useFetch("/admin/audit");
  return (
    <div>
      <DashHead title="Audit Log" sub="Every admin action, timestamped" />
      {loading && !data ? <Busy /> : (data?.logs || []).length === 0 ? <EmptyState icon={ScrollText} title="No audit entries yet" /> : (
        <TableShell headers={["When", "Who", "Action", "Entity", "Details"]}>
          {data.logs.map((l) => (
            <tr key={l.id} className="hover:bg-paper/60">
              <td className="table-td whitespace-nowrap text-muted">{fmtDateTime(l.createdAt)}</td>
              <td className="table-td font-bold">{l.adminName}</td>
              <td className="table-td"><span className="pill border-primary/20 bg-primary-soft font-mono text-[10px] text-primary">{l.action}</span></td>
              <td className="table-td text-muted">{l.entityType}{l.entityId ? ` #${l.entityId}` : ""}</td>
              <td className="table-td max-w-[300px]"><span className="line-clamp-1 font-mono text-[10.5px] text-muted">{l.meta ? JSON.stringify(l.meta) : "—"}</span></td>
            </tr>
          ))}
        </TableShell>
      )}
    </div>
  );
}

/* ---------------- ADMIN SETTINGS ---------------- */
export function SettingsSection() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) { setError("New passwords do not match."); return; }
    setBusy(true);
    try {
      await api("/auth/change-password", { method: "POST", body: { currentPassword, newPassword } });
      setSaved(true);
      window.setTimeout(() => { window.location.href = "/admin/login"; }, 1500);
    } catch (e2) {
      setError(e2.message);
      setBusy(false);
    }
  };

  return (
    <div>
      <DashHead title="Settings" sub="Manage your administrator account" />
      <div className="card max-w-xl p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-ink"><LockKeyhole size={16} />{" "}<Localized text={" Change password"} /></h2>
        <p className="mt-1 text-[12px] font-semibold text-muted"><Localized text={"Choose a new password with at least 8 characters."} /></p>
        <form onSubmit={submit} className="mt-5 space-y-3.5">
          <Field label="Current password"><input className="input" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required /></Field>
          <Field label="New password"><input className="input" type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required /></Field>
          <Field label="Confirm new password"><input className="input" type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required /></Field>
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600">{error}</p>}
          {saved && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700"><Localized text={"Password updated. Sign in again with your new password."} /></p>}
          <button className="btn-primary" disabled={busy || saved}>{busy ? <Localized text={"Updating…"} /> : <Localized text={"Update password"} />}</button>
        </form>
      </div>
    </div>
  );
}
