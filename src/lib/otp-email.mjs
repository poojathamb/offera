import { randomBytes } from "node:crypto";

const encodePart = value => Buffer.from(value).toString("base64").match(/.{1,76}/g)?.join("\r\n") || "";
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

export function otpEmailContent(code, logo, reset = false, recipient = "") {
  if (!/^\d{6}$/.test(String(code))) throw new Error("Invalid verification code.");
  if (!Buffer.isBuffer(logo) || !logo.length) throw new Error("Email logo is unavailable.");
  const id = randomBytes(12).toString("hex");
  const related = "offera-related-" + id;
  const alternative = "offera-alt-" + id;
  const logoId = "offera-mark-" + id + "@offera";
  const greeting = recipient ? `Hello, ${recipient}` : "Hello";
  const instruction = reset
    ? "Enter this code in OfferA to reset your password."
    : "Enter this code in OfferA to verify your email address.";
  const plain = `${greeting}\n\n${instruction}\n\n${code}\n\nThis code expires in 5 minutes. Do not share it with anyone.\nIf you didn’t request this, you can ignore this email.\n\nOfferA`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#eef0f3;color:#263247;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef0f3"><tr><td align="center" style="padding:24px 12px">
<!--[if mso]><table role="presentation" width="580" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff">
<tr><td align="center" style="padding:32px 24px 24px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="vertical-align:middle"><img src="cid:${logoId}" width="32" height="32" alt="" style="display:block;border:0"></td><td style="padding-left:7px;vertical-align:middle;font-size:26px;font-weight:700;letter-spacing:-1px;color:#263247">Offer<span style="color:#3454d1">A</span></td></tr></table>
</td></tr>
<tr><td style="padding:0 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px solid #dce0e7;font-size:1px;line-height:1px">&nbsp;</td></tr></table></td></tr>
<tr><td align="center" style="padding:36px 28px 32px">
<p style="margin:0 0 20px;font-size:15px;line-height:1.5;font-weight:700;color:#263247;word-break:break-word">${escapeHtml(greeting)}</p>
<p style="margin:0;font-size:15px;line-height:1.6;color:#485367">${instruction}</p>
<p style="margin:26px 0 20px;font-size:42px;line-height:1.2;font-weight:700;letter-spacing:5px;color:#283957">${code}</p>
<p style="margin:0;font-size:13px;line-height:1.6;color:#596579">This code expires in 5 minutes.<br>Never share it with anyone.</p>
</td></tr>
<tr><td style="padding:0 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px solid #dce0e7;font-size:1px;line-height:1px">&nbsp;</td></tr></table></td></tr>
<tr><td align="center" style="padding:22px 24px 26px;font-size:12px;line-height:1.6;color:#596579">If you didn’t request this code, you can ignore this email.<br>&copy; ${new Date().getFullYear()} OfferA</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  const body = [
    `Content-Type: multipart/related; boundary="${related}"`, "",
    `--${related}`, `Content-Type: multipart/alternative; boundary="${alternative}"`, "",
    `--${alternative}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", encodePart(plain),
    `--${alternative}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", encodePart(html),
    `--${alternative}--`,
    `--${related}`, "Content-Type: image/png", "Content-Transfer-Encoding: base64",
    `Content-ID: <${logoId}>`, "Content-Disposition: inline; filename=offera-mark.png", "", encodePart(logo),
    `--${related}--`,
  ].join("\r\n");
  return { body, html, plain };
}
