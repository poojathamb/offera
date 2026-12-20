"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";
import { api, readLS, writeLS } from "@/lib/client";

import { translate } from "@/lib/translations";
const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  const [cities, setCities] = useState([]);
  const [citySlug, setCitySlug] = useState(() => readLS("dl_city", "kolhapur"));
  const [bookmarks, setBookmarks] = useState(() => readLS("dl_saved", []));
  const [profile, setProfile] = useState(() => readLS("dl_profile", null));
  const [prefs, setPrefs] = useState(() => readLS("dl_prefs", { featured: true, campaigns: true, categories: true, expiry: true }));
  const [theme, setThemeState] = useState("system");
  const [language, setLanguageState] = useState("en");
  const [toasts, setToasts] = useState([]);
  const [location, setLocation] = useState(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    const storedLanguage = readLS("offera_language", "en");
    const nextLanguage = ["en", "mr", "hi"].includes(storedLanguage) ? storedLanguage : "en";
    const frame = requestAnimationFrame(() => setLanguageState(nextLanguage));
    document.documentElement.lang = nextLanguage;
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const syncLanguage = event => {
      if (event.key !== "offera_language") return;
      const next = readLS("offera_language", "en");
      const valid = ["en", "mr", "hi"].includes(next) ? next : "en";
      setLanguageState(valid);
      document.documentElement.lang = valid;
    };
    window.addEventListener("storage", syncLanguage);
    return () => window.removeEventListener("storage", syncLanguage);
  }, []);

  const setLanguage = useCallback((nextLanguage) => {
    const next = ["en", "mr", "hi"].includes(nextLanguage) ? nextLanguage : "en";
    setLanguageState(next);
    document.documentElement.lang = next;
    writeLS("offera_language", next);
  }, []);

  useEffect(() => {
    const stored = readLS("offera_theme", "system");
    const nextTheme = ["light", "dark", "system"].includes(stored) ? stored : "system";
    const frame = requestAnimationFrame(() => setThemeState(nextTheme));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute("content", theme === "dark" ? "#0C1320" : "#FFFFFF");
  }, [theme]);

  const setTheme = useCallback((nextTheme) => {
    const next = ["light", "dark", "system"].includes(nextTheme) ? nextTheme : "system";
    setThemeState(next);
    writeLS("offera_theme", next);
  }, []);

  useEffect(() => {
    api("/cities").then((j) => setCities(j.cities || [])).catch(() => {});
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const city = useMemo(
    () => cities.find((c) => c.slug === citySlug) || cities.find((c) => c.slug === "kolhapur") || { name: "Kolhapur", slug: "kolhapur", lat: 16.705, lng: 74.2433, active: true },
    [cities, citySlug]
  );

  const toast = useCallback((msg, type = "success") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-3), { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const setCity = useCallback((slug) => {
    setCitySlug(slug);
    writeLS("dl_city", slug);
  }, []);

  const toggleBookmark = useCallback((id) => {
    setBookmarks((b) => {
      const next = b.includes(id) ? b.filter((x) => x !== id) : [...b, id];
      writeLS("dl_saved", next);
      return next;
    });
  }, []);

  const saveProfile = useCallback((p) => {
    setProfile(p);
    writeLS("dl_profile", p);
  }, []);

  const savePrefs = useCallback((p) => {
    setPrefs(p);
    writeLS("dl_prefs", p);
  }, []);

  const requestLocation = useCallback(() => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        toast("Location is not supported on this device.", "error");
        return resolve(null);
      }
      setLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setLocation(loc);
          setLocating(false);
          toast("Location found — showing distances near you.");
          resolve(loc);
        },
        () => {
          setLocating(false);
          toast("Location permission denied — showing all of " + city.name + ".", "info");
          resolve(null);
        },
        { timeout: 8000, maximumAge: 120000 }
      );
    });
  }, [city.name, toast]);

  const value = useMemo(
    () => ({ cities, city, setCity, bookmarks, toggleBookmark, profile, saveProfile, prefs, savePrefs, theme, setTheme, language, setLanguage, t: (text, values) => translate(language, text, values), toast, location, locating, requestLocation }),
    [cities, city, setCity, bookmarks, toggleBookmark, profile, saveProfile, prefs, savePrefs, theme, setTheme, language, setLanguage, toast, location, locating, requestLocation]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function Toasts() {
  const { toasts, t } = useApp() || { toasts: [], t: text => text };
  return (
    <div aria-live="polite" aria-atomic="false" className="pointer-events-none fixed left-1/2 top-4 z-[200] flex w-full max-w-sm -translate-x-1/2 flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {(toasts || []).map((item) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="pointer-events-auto flex w-full items-start gap-2.5 rounded-2xl border border-line bg-surface/95 px-4 py-3 shadow-[0_16px_40px_-12px_rgba(36,35,42,0.25)] backdrop-blur"
          >
            {item.type === "success" && <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-mint" />}
            {item.type === "error" && <AlertCircle size={18} className="mt-0.5 shrink-0 text-rosex" />}
            {item.type === "info" && <Info size={18} className="mt-0.5 shrink-0 text-primary" />}
            <p className="text-[13px] font-semibold leading-snug text-ink">{t(item.msg)}</p>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}


