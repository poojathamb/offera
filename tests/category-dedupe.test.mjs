import test from "node:test";
import assert from "node:assert/strict";
import { uniqueCategories, matchingCategoryIds } from "../src/lib/category-dedupe.mjs";

test("duplicate categories appear once while offers retain all matching IDs", () => {
  const rows = [
    { id: 1, name: "Travel", slug: "travel" },
    { id: 2, name: " TRAVEL ", slug: "travel" },
    { id: 3, name: "Entertainment", slug: "entertainment" },
    { id: 4, name: "Travel", slug: "travel-2" },
  ];
  assert.deepEqual(uniqueCategories(rows).map(c => c.id), [1, 3]);
  assert.deepEqual(matchingCategoryIds(rows, "travel"), [1, 2, 4]);
});
