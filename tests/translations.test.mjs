import test from "node:test";
import assert from "node:assert/strict";
import { translate } from "../src/lib/translations.js";

test("shared and role-specific labels translate in both languages", () => {
  for (const label of ["Healthcare", "Offer category", "Customer sign in", "Admin console", "Create offer", "Privacy Policy"]) {
    for (const language of ["mr", "hi"]) {
      assert.notEqual(translate(language, label), label, language + ": " + label);
    }
    assert.equal(translate("en", label), label);
  }
});

test("localized templates preserve supplied names and formatted offers", () => {
  assert.match(translate("mr", "Good finds in {city}.", { city: "Kolhapur" }), /Kolhapur/);
  assert.match(translate("hi", "3 days left"), /3 दिन/);
  assert.match(translate("mr", "20% OFF"), /20% सूट/);
  assert.equal(translate("hi", "A merchant's own description"), "A merchant's own description");
});
