"use client";
import { useApp } from "@/components/store";

export function Localized({ text }) {
  const { t } = useApp();
  return t(text);
}

import { createElement } from "react";

export function LocalizedElement({ as, ...props }) {
  const { t } = useApp();
  for (const key of ["placeholder", "title", "aria-label", "alt"]) {
    if (typeof props[key] === "string") props[key] = t(props[key]);
  }
  return createElement(as, props);
}
