"use client";
import { useCallback, useEffect, useRef, useState } from "react";

// Configurable API base — supports Capacitor builds pointing at a remote host.
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "";

export async function api(path, { method = "GET", body, headers = {}, formData, csrfRetry = true } = {}) {
  if (typeof document !== "undefined" && method !== "GET" && !document.cookie.split("; ").some(v => v.startsWith("dl_csrf="))) {
    await fetch(`${API_BASE}/api/v1/auth/me`, { credentials: "same-origin" });
  }
  const csrf = typeof document !== "undefined" ? document.cookie.split("; ").find((v) => v.startsWith("dl_csrf="))?.split("=")[1] : "";
  const opts = { method, headers: { ...headers, ...(csrf ? { "x-csrf-token": csrf } : {}) }, credentials: "same-origin" };
  if (formData) opts.body = formData;
  else if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`${API_BASE}/api/v1${path}`, opts);
  let json = null;
  try {
    json = await res.json();
  } catch {}
  if (res.status === 403 && json?.error === "Security token missing or expired. Refresh and try again." && csrfRetry && method !== "GET") {
    // The server rejects CSRF before executing the mutation, so this retry is safe.
    await fetch(`${API_BASE}/api/v1/auth/me`, { credentials: "same-origin", cache: "no-store" });
    return api(path, { method, body, headers, formData, csrfRetry: false });
  }
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/") && typeof window !== "undefined") emitAuthChanged();
    const err = new Error(json?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = json;
    throw err;
  }
  return json;
}

export function useFetch(path, deps = []) {
  const [data, setData] = useState(null);
  const [dataPath, setDataPath] = useState(null);
  const [loading, setLoading] = useState(!!path);
  const [error, setError] = useState(null);
  const tick = useRef(0);
  const load = useCallback(async () => {
    if (!path) {
      setData(null);
      setLoading(false);
      return;
    }
    const id = ++tick.current;
    setLoading(true);
    setError(null);
    try {
      const json = await api(path);
      if (id === tick.current) { setData(json); setDataPath(path); }
    } catch (e) {
      if (id === tick.current) setError(e);
    } finally {
      if (id === tick.current) setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => load());
    return () => cancelAnimationFrame(frame);
  }, [load, ...deps]);
  return { data, dataPath, loading, error, reload: load, setData };
}

let authPromise = null;
const AUTH_CHANGED_EVENT = "dealora-auth-changed";
const AUTH_STORAGE_EVENT = "dealora-auth-sync";

function emitAuthChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
  try { localStorage.setItem(AUTH_STORAGE_EVENT, String(Date.now())); } catch {}
}

export function useAuth() {
  const [state, setState] = useState({ user: null, merchant: null, loading: true });
  const load = useCallback(async (fresh) => {
    if (fresh || !authPromise) authPromise = api("/auth/me").catch(() => ({ user: null, merchant: null }));
    const json = await authPromise;
    setState({ user: json.user, merchant: json.merchant, loading: false });
    return json;
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(() => load());
    const refresh = () => load(true);
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const refreshFromOtherTab = (event) => {
      if (event.key === AUTH_STORAGE_EVENT) refresh();
    };
    window.addEventListener(AUTH_CHANGED_EVENT, refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("storage", refreshFromOtherTab);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener(AUTH_CHANGED_EVENT, refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("storage", refreshFromOtherTab);
    };
  }, [load]);
  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      return false;
    }
    authPromise = null;
    setState({ user: null, merchant: null, loading: false });
    emitAuthChanged();
    return true;
  }, []);
  const clearAuthCache = useCallback(() => {
    authPromise = null;
    emitAuthChanged();
  }, []);
  return { ...state, refresh: () => load(true), logout, clearAuthCache };
}

export function useDebounce(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function readLS(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

export function writeLS(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function downloadCSV(filename, rows) {
  if (!rows?.length) return;
  const keys = Object.keys(rows[0]);
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [keys.join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export * from "@/lib/constants";
