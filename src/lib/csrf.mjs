const encoder = new TextEncoder();
const names = ["dl_admin_session", "dl_merchant_session", "dl_customer_session"];
export function csrfBinding(cookies) {
  return names.map(name => cookies.get(name)?.value || "").join("|");
}
async function key() {
  const secret = process.env.JWT_SECRET;
  if (!secret || encoder.encode(secret).length < 32) throw new Error("JWT_SECRET must contain at least 32 bytes.");
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
export async function createCsrfToken(binding = "") {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(32)));
  const signature = await crypto.subtle.sign("HMAC", await key(), encoder.encode("offera-csrf-v1|" + binding + "|" + nonce));
  return nonce + "." + hex(signature);
}
export async function verifyCsrfToken(token, binding = "") {
  if (typeof token !== "string" || !/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(token)) return false;
  const [nonce, sig] = token.split(".");
  const bytes = Uint8Array.from(sig.match(/../g), v => parseInt(v, 16));
  return crypto.subtle.verify("HMAC", await key(), bytes, encoder.encode("offera-csrf-v1|" + binding + "|" + nonce));
}
