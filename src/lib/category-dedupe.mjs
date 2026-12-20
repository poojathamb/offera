export function categoryKey(value) {
  return String(value || "").normalize("NFKC").trim().toLocaleLowerCase("en").replace(/\s+/g, " ");
}

export function uniqueCategories(rows) {
  const slugs = new Set(), names = new Set(), result = [];
  for (const row of rows) {
    const slug = categoryKey(row.slug), name = categoryKey(row.name);
    if ((slug && slugs.has(slug)) || (name && names.has(name))) continue;
    if (slug) slugs.add(slug);
    if (name) names.add(name);
    result.push(row);
  }
  return result;
}

export function matchingCategoryIds(rows, slug) {
  const key = categoryKey(slug);
  const selected = rows.find(row => categoryKey(row.slug) === key);
  if (!selected) return [];
  return rows.filter(row => categoryKey(row.slug) === key ||
    (categoryKey(selected.name) && categoryKey(row.name) === categoryKey(selected.name))).map(row => row.id);
}
