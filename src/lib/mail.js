import { readFile } from "node:fs/promises";
import path from "node:path";
import { otpEmailContent } from "./otp-email.mjs";
import tls from "node:tls";

function smtpClient(host, port) {
  const socket = tls.connect({ host, port, servername: host, rejectUnauthorized: true });
  let buffer = "";
  let lines = [];
  const readers = [];
  const replies = [];
  let failure;
  socket.setTimeout(12000, () => socket.destroy(new Error("SMTP connection timed out.")));
  socket.on("error", (error) => {
    failure = error;
    while (readers.length) readers.shift().reject(error);
  });
  socket.on("close", () => {
    failure ??= new Error("SMTP connection closed.");
    while (readers.length) readers.shift().reject(failure);
  });
  socket.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    let end;
    while ((end = buffer.indexOf("\r\n")) >= 0) {
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      lines.push(line);
      if (/^\d{3} /.test(line)) {
        const reply = lines.join("\n");
        lines = [];
        const reader = readers.shift();
        if (reader) reader.resolve(reply);
        else replies.push(reply);
      }
    }
  });
  const reply = () => failure ? Promise.reject(failure) : replies.length
    ? Promise.resolve(replies.shift())
    : new Promise((resolve, reject) => readers.push({ resolve, reject }));
  const expect = async (...codes) => {
    const text = await reply();
    const code = Number(text.slice(0, 3));
    if (!codes.includes(code)) throw new Error(`SMTP server rejected a command (${code}).`);
    return text;
  };
  const command = async (value, ...codes) => { socket.write(`${value}\r\n`); return expect(...codes); };
  return { socket, expect, command };
}

async function withSmtp(deliver) {
  const host = process.env.MAIL_HOST || "smtp.gmail.com";
  const port = Number(process.env.MAIL_PORT || 465);
  const username = process.env.MAIL_USER;
  const password = process.env.MAIL_APP_PASSWORD?.replace(/\s/g, "");
  const from = process.env.MAIL_FROM || username;
  const addressPattern = /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/;
  if (!username || !password || !from || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Email OTP delivery is not configured.");
  }
  if (![username, from].every((address) => addressPattern.test(address))) throw new Error("Email OTP address configuration is invalid.");
  const client = smtpClient(host, port);
  try {
    await new Promise((resolve, reject) => {
      client.socket.once("secureConnect", resolve);
      client.socket.once("error", reject);
    });
    await client.expect(220);
    await client.command("EHLO offera.local", 250);
    await client.command("AUTH LOGIN", 334);
    await client.command(Buffer.from(username).toString("base64"), 334);
    await client.command(Buffer.from(password).toString("base64"), 235);
    await deliver(client, from);
    await client.command("QUIT", 221).catch(() => {});
  } finally {
    client.socket.end();
  }
}

export function checkMailConnection() {
  return withSmtp(async () => {});
}

export function sendOtpEmail(to, code, reset = false) {
  if (!/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(to)) throw new Error("Invalid recipient.");
  return withSmtp(async (client, from) => {
    await client.command(`MAIL FROM:<${from}>`, 250);
    await client.command(`RCPT TO:<${to}>`, 250, 251);
    await client.command("DATA", 354);
    const logo = await readFile(path.join(process.cwd(), "public", "offera-mark.png"));
    const { body } = otpEmailContent(code, logo, reset, to);
    const message = [
      `From: OfferA <${from}>`, `To: ${to}`, reset ? "Subject: Your OfferA password reset code" : "Subject: Your OfferA verification code",
      `Date: ${new Date().toUTCString()}`, "MIME-Version: 1.0", body,
    ].join("\r\n").replace(/^\./gm, "..");
    client.socket.write(`${message}\r\n.\r\n`);
    await client.expect(250);
  });
}
