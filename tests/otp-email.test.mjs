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

test("verification and reset emails personalize safely and describe the right action", async () => {
  const logo = await readFile(new URL("../public/offera-mark.png", import.meta.url));
  const verify = otpEmailContent("012345", logo, false, "a<&@example.com");
  assert.match(verify.html, /Hello, a&lt;&amp;@example\.com/);
  assert.doesNotMatch(verify.html, /a<&@example/);
  assert.match(verify.html, /verify your email address/);
  assert.match(verify.plain, /012345/);
  assert.match(verify.html, /5 minutes/);
  const reset = otpEmailContent("654321", logo, true, "admin@example.com");
  assert.match(reset.html, /reset your password/);
  assert.match(reset.plain, /admin@example\.com/);
  const htmlPart = verify.body.match(/Content-Type: text\/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n([\s\S]*?)\r\n--/)[1];
  assert.equal(Buffer.from(htmlPart.replace(/\s/g, ""), "base64").toString("utf8"), verify.html);
});
