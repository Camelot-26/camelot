import "server-only";

import { appendFile } from "node:fs/promises";
import { createTransport } from "nodemailer";

type TemporaryPasswordEmail = {
  name: string;
  email: string;
  password: string;
};

export function createSmtpTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;

  if (
    !host ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !user ||
    !password ||
    !process.env.SMTP_FROM
  ) {
    throw new Error(
      "SMTP is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM.",
    );
  }

  return createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass: password },
  });
}

export async function sendTemporaryPasswordEmail(
  transport: ReturnType<typeof createSmtpTransport>,
  { name, email, password }: TemporaryPasswordEmail,
) {
  const from = process.env.SMTP_FROM;
  if (!from) {
    throw new Error("SMTP_FROM is not configured.");
  }

  await transport.sendMail({
    from,
    to: email,
    subject: "Your Camelot temporary password",
    text: [
      `Hello ${name},`,
      "",
      "Use these credentials to sign in to your Camelot account:",
      `Email address: ${email}`,
      "",
      `Temporary password: ${password}`,
      "",
      `Sign in at ${process.env.BETTER_AUTH_URL ?? "http://localhost:3000"}/login`,
      "You will be asked to choose a new password after signing in.",
      "",
      "If you did not request this change, contact Camelot support.",
    ].join("\n"),
  });
}

type AccountLinkEmail = { name: string; email: string; url: string; cardNumber?: string; gift?: string };

/**
 * Sends the "set your password" link. A new Camelot Rewards member gets it as a welcome
 * email with their card number; anyone else gets it as a password reset.
 */
export async function sendAccountLinkEmail({ name, email, url, cardNumber, gift }: AccountLinkEmail) {
  const welcome = /welcome(=|%3D)1/i.test(url) || Boolean(cardNumber);
  const subject = welcome ? "Welcome to Camelot Rewards: open your account" : "Reset your Camelot password";
  const text = (welcome
    ? [
        `Hello ${name},`,
        "",
        "Welcome to Camelot Rewards. Your Knight card is ready.",
        ...(cardNumber ? [`Card number: ${cardNumber}`] : []),
        ...(gift ? ["", `A welcome gift is waiting on your card: ${gift}.`] : []),
        "",
        "Set your password to open your account and keep your card and scan code on your phone:",
        url,
        "",
        "This link works for 7 days. You earn points on every dollar from your first visit, and every 500 points becomes a $20 reward.",
      ]
    : [
        `Hello ${name},`,
        "",
        "Use this link to choose a new password for your Camelot account:",
        url,
        "",
        "If you did not ask for this, you can ignore this email.",
      ]).join("\n");

  await sendGuestEmail({ to: email, subject, text });
}

/**
 * Sends a plain email to a guest from the site's address.
 * MAIL_CAPTURE_FILE (local testing only) writes the email to a file instead of sending it.
 */
export async function sendGuestEmail({ to, subject, text }: { to: string; subject: string; text: string }) {
  if (process.env.MAIL_CAPTURE_FILE) {
    await appendFile(process.env.MAIL_CAPTURE_FILE, JSON.stringify({ to, subject, text }) + "\n");
    return;
  }
  const from = process.env.SMTP_FROM;
  if (!from) throw new Error("SMTP_FROM is not configured.");
  await createSmtpTransport().sendMail({ from, to, subject, text });
}
