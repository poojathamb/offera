import crypto from "node:crypto";
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32(bytes) {
  let bits = 0, value = 0, out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += alphabet[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits) out += alphabet[(value << (5 - bits)) & 31];
  return out;
}
function decode(text) {
  let bits = 0, value = 0; const bytes = [];
  for (const char of text.toUpperCase()) {
    const n = alphabet.indexOf(char);
    if (n < 0) throw new Error("Invalid TOTP secret");
    value = (value << 5) | n; bits += 5;
    if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(bytes);
}
export const newTotpSecret = () => base32(crypto.randomBytes(20));
export function totpAt(secret, step) {
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(step));
  const digest = crypto.createHmac("sha1", decode(secret)).update(counter).digest();
  const offset = digest[19] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, "0");
}
export function matchingStep(secret, code, now = Date.now(), window = 1) {
  if (!/^\d{6}$/.test(String(code))) return null;
  if (!Number.isInteger(window) || window < 0 || window > 3) throw new RangeError("Invalid TOTP window");
  const step = Math.floor(now / 30000);
  const candidates = [step];
  for (let offset = 1; offset <= window; offset++) candidates.push(step - offset, step + offset);
  for (const n of candidates) {
    if (n < 0) continue;
    if (crypto.timingSafeEqual(Buffer.from(totpAt(secret, n)), Buffer.from(String(code)))) return n;
  }
  return null;
}

// Local development machines can have an unsynchronized system clock.
// Deployed environments retain the standard one-step tolerance.
export function adminTotpStep(secret, code, now = Date.now(), environment = process.env.NODE_ENV) {
  return matchingStep(secret, code, now, environment === "development" ? 3 : 1);
}
