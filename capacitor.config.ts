import type { CapacitorConfig } from "@capacitor/cli";

const backend = process.env.OFFERA_BACKEND_URL?.trim();
if (backend && new URL(backend).protocol !== "https:") {
  throw new Error("OFFERA_BACKEND_URL must use HTTPS.");
}

const config: CapacitorConfig = {
  appId: "com.offera.app",
  appName: "OfferA",
  webDir: "mobile-web",
  ...(backend ? { server: { url: backend, cleartext: false } } : {}),
  android: { allowMixedContent: false },
};
export default config;
