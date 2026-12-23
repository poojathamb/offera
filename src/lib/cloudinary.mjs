// Server only. Never expose the connection string in browser bundles or logs.
import { createHash, randomUUID } from "node:crypto";

function credentials() {
  const url = new URL(process.env.CLOUDINARY_URL);
  const cloud = url.hostname;
  const key = decodeURIComponent(url.username);
  const secret = decodeURIComponent(url.password);
  if (url.protocol !== "cloudinary:" || !/^[a-zA-Z0-9_-]+$/.test(cloud) ||
      !/^\d+$/.test(key) || !secret || url.port) throw new Error("Invalid Cloudinary configuration.");
  return { cloud, key, secret };
}

export function cloudinaryConfigured() {
  try {
    credentials();
    return true;
  } catch {
    return false;
  }
}

export async function uploadImage(file) {
  const { cloud, key, secret } = credentials();
  const publicId = "offera/" + randomUUID();
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHash("sha256")
    .update("asset_folder=offera&overwrite=false&public_id=" + publicId + "&timestamp=" + timestamp + secret)
    .digest("hex");
  const body = new FormData();
  body.append("file", file, "image");
  body.append("asset_folder", "offera");
  body.append("overwrite", "false");
  body.append("public_id", publicId);
  body.append("timestamp", timestamp);
  body.append("api_key", key);
  body.append("signature", signature);
  const response = await fetch("https://api.cloudinary.com/v1_1/" + cloud + "/image/upload", {
    method: "POST", body, signal: AbortSignal.timeout(25000), redirect: "error",
  });
  if (!response.ok) {
    throw Object.assign(new Error("Cloudinary upload failed."), { cloudinaryStatus: response.status });
  }
  const result = await response.json();
  if (result.public_id !== publicId || !result.secure_url?.startsWith("https://res.cloudinary.com/" + cloud + "/image/upload/")) {
    throw new Error("Unexpected Cloudinary response.");
  }
  return result.secure_url;
}
