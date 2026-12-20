import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { otpEmailContent } from "../src/lib/otp-email.mjs";

test("OTP email includes a plain alternative and inline OfferA logo", async () => {
  const logo = await readFile(new URL("../public/offera-mark.png", import.meta.url));
  const { body, html, plain } = otpEmailContent("123456", logo);
  assert.match(body, /^Content-Type: multipart\/related/);
  assert.match(body, /Content-Type: multipart\/alternative/);
  assert.match(body, /Content-Type: image\/png/);
  const cid = html.match(/src="cid:([^"]+)"/)[1];
  assert.ok(body.includes(`Content-ID: <${cid}>`));
  assert.match(plain, /123456/);
  assert.match(html, /123456/);
  assert.throws(() => otpEmailContent("<script>", logo));
  assert.throws(() => otpEmailContent("123456", null));
});
