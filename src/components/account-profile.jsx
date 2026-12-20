"use client";
import { LocalizedElement } from "@/components/localized";

import { Localized } from "@/components/localized";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Modal } from "@/components/ui";
import { useApp } from "@/components/store";
import { api, useAuth } from "@/lib/client";
import { initials } from "@/lib/constants";

export function AccountProfile({ user, pencil = false }) {
  const [open, setOpen] = useState(false);
  if (!user) return null;
  return (
    <>
      <LocalizedElement as="button" type="button" aria-haspopup="dialog" aria-label="Edit my profile" title="My profile"
        onClick={() => setOpen(true)}
        className={pencil
          ? "ml-auto flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface/15 hover:bg-surface/25"
          : "flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary-soft text-xs font-extrabold text-primary hover:ring-2 hover:ring-primary/30 sm:h-10 sm:w-10"}>
        {pencil ? <Pencil size={15} /> : initials(user.name)}
      </LocalizedElement>
      <Modal open={open} onClose={() => setOpen(false)} title="My profile">
        {open && <ProfileForm key={user.role + user.uid} user={user} close={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

function ProfileForm({ user, close }) {
  const { clearAuthCache } = useAuth();
  const { toast, saveProfile } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await api("/users", {
        method: "PATCH",
        body: { name: form.get("name"), phone: form.get("phone") },
      });
      if (user.role === "CUSTOMER") saveProfile({ name: result.user.name, phone: result.user.phone });
      clearAuthCache();
      close();
      toast("Profile updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-4 p-5" onSubmit={submit}>
      <label className="block"><span className="label">{<Localized text={"Full name"} />}</span>
        <input className="input" name="name" autoComplete="name" defaultValue={user.name} required minLength={2} maxLength={60} />
      </label>
      <label className="block"><span className="label">{<Localized text={"Mobile number"} />}</span>
        <LocalizedElement as="input" className="input" name="phone" type="tel" autoComplete="tel" defaultValue={user.phone || ""} required={user.role !== "ADMIN"} placeholder="10-digit mobile number" />
      </label>
      <div>
        <p className="label">{<Localized text={"Registered email"} />}</p>
        <p className="break-all text-sm text-ink">{user.email}</p>
        <p className="mt-1 text-xs text-muted"><Localized text={"Sign-in codes go to this address."} /></p>
      </div>
      {user.role === "MERCHANT" && <p className="text-xs text-muted"><Localized text={"Use Business Profile to change your public shop details."} /></p>}
      {error && <p role="alert" className="text-sm text-rosex">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-outline" onClick={close}>{<Localized text={"Cancel"} />}</button>
        <button type="submit" className="btn-primary flex-1" disabled={busy}>{busy ? <Localized text={"Saving…"} /> : <Localized text={"Save profile"} />}</button>
      </div>
    </form>
  );
}
