// URLs are validated when saved. Existing records remain readable.
export function allowedImageUrl(value, cloudName = "") {
  if (typeof value !== "string" || value.length > 2048) return false;
  if (/^\/api\/v1\/uploads\?name=[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(value) && !value.includes("..")) return true;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return false;
    if (url.hostname === "images.pexels.com" && /^\/photos\/\d+\/[^/]+$/.test(url.pathname)) return true;
    return !!cloudName && url.hostname === "res.cloudinary.com" &&
      url.pathname.startsWith("/" + cloudName + "/image/upload/") && !url.pathname.includes("..");
  } catch { return false; }
}

export function configuredCloudName() {
  try {
    const url = new URL(process.env.CLOUDINARY_URL);
    return url.protocol === "cloudinary:" ? url.hostname : "";
  } catch { return ""; }
}

export function isAllowedImage(value) {
  return allowedImageUrl(value, configuredCloudName());
}
