import photoUrls from "./photo-urls.json" with { type: "json" };

// Keep original URLs in the database. Request only the pixels needed by each view.
const upload = /^(https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/)(?=v\d+\/)/;
const demo = /^https:\/\/images\.pexels\.com\/photos\//;

export function imageProps(url, width, sizes) {
  if (Object.hasOwn(photoUrls, url)) url = photoUrls[url];
  if (typeof url !== "string" || (!upload.test(url) && !demo.test(url))) return { src: url };
  function resize(w) {
    if (upload.test(url)) return url.replace(upload, "$1f_auto,q_auto,c_limit,w_" + w + "/");
    const image = new URL(url);
    const original = Number(image.searchParams.get("w"));
    const height = Number(image.searchParams.get("h"));
    if (original && height) image.searchParams.set("h", String(Math.round(height * w / original)));
    image.searchParams.set("w", String(w));
    return image.href;
  }
  if (!sizes) return { src: resize(width), srcSet: resize(width * 2) + " 2x" };
  const widths = [240, 360, 480, 640, 800, 1024, 1200, 1600].filter(w => w <= width);
  return { src: resize(width), srcSet: widths.map(w => resize(w) + " " + w + "w").join(", "), sizes };
}
