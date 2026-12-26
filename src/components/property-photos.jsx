"use client";
import { Field } from "@/components/ui";
import { useApp } from "@/components/store";
import { api } from "@/lib/client";
import { imageProps } from "@/lib/image-delivery.mjs";

export async function uploadPropertyPhotos(photos) {
  const urls = [];
  for (const photo of photos) {
    if (typeof photo === "string") urls.push(photo);
    else {
      const formData = new FormData();
      formData.append("file", photo);
      const { url } = await api("/uploads", { method: "POST", formData });
      urls.push(url);
    }
  }
  return urls;
}

export function PropertyPhotos({ photos, onChange, busy }) {
  const { toast } = useApp();
  function add(event) {
    const files = Array.from(event.target.files);
    event.target.value = "";
    if (files.length + photos.length > 5) return toast("Choose up to 5 photos in total.", "error");
    if (files.some(file => file.size > 3 * 1024 * 1024)) return toast("Each photo must be 3 MB or smaller.", "error");
    onChange([...photos, ...files]);
  }
  return (
    <Field label="Property photos (optional)" hint="Up to 5 JPG, PNG or WebP photos, 3 MB each.">
      <div className="flex flex-wrap items-center gap-2">
        {photos.map((photo, index) => (
          <button key={index} type="button" className="btn-outline btn-sm" disabled={busy}
            aria-label={"Remove photo " + (index + 1)} onClick={() => onChange(photos.filter((_, i) => i !== index))}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {typeof photo === "string" ? <img {...imageProps(photo, 64)} alt="" className="h-8 w-12 rounded object-cover" /> : <span className="max-w-40 truncate">{photo.name}</span>}
            ×
          </button>
        ))}
        {photos.length < 5 && <input type="file" multiple disabled={busy} className="input" accept="image/jpeg,image/png,image/webp" onChange={add} />}
      </div>
    </Field>
  );
}
