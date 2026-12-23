import { randomBytes } from "node:crypto";

const encodePart = value => Buffer.from(value).toString("base64").match(/.{1,76}/g)?.join("\r\n") || "";

export function otpEmailContent(code, logo, reset = false) {
  if (!/^\d{6}$/.test(String(code))) throw new Error("Invalid verification code.");
  if (!Buffer.isBuffer(logo) || !logo.length) throw new Error("Email logo is unavailable.");
  const id = randomBytes(12).toString("hex");
  const related = "offera-related-" + id;
  const alternative = "offera-alt-" + id;
  const logoId = "offera-mark-" + id + "@offera";
  const plain = `Your OfferA ${reset ? "password reset" : "verification"} code is ${code}.\nIt expires in 5 minutes. Do not share this code.\nIf you didn’t request this, you can ignore this email.`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f7;color:#202127;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f7"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:420px;background:#ffffff;border:1px solid #dedfe5;border-radius:12px">
<tr><td style="padding:22px 26px 16px;border-bottom:1px solid #dedfe5">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="vertical-align:middle"><img src="cid:${logoId}" width="32" height="32" alt="" style="display:block;border:0"></td><td style="padding-left:7px;vertical-align:middle;font-size:23px;font-weight:700;letter-spacing:-1px;color:#3454d1">OfferA</td></tr></table>
</td></tr>
<tr><td style="padding:22px 26px 24px">
<h1 style="margin:0 0 8px;font-size:21px;line-height:1.3;font-weight:700;color:#202127">${reset ? "Reset your password" : "Verify your email"}</h1>
<p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#50535f">Enter this code in OfferA to continue.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:13px 8px;background:#e9edff;border:1px solid #c6cff5;border-radius:8px;font-family:Consolas,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:6px;color:#3454d1">${code}</td></tr></table>
<p style="margin:15px 0 0;font-size:13px;line-height:1.5;color:#50535f">This code expires in 5 minutes. Never share it with anyone.</p>
</td></tr>
<tr><td style="padding:14px 26px;border-top:1px solid #dedfe5;font-size:12px;line-height:1.5;color:#626570">If you didn’t request this code, you can ignore this email.</td></tr>
</table></td></tr></table></body></html>`;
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
