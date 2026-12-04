import "server-only";

import { createSmtpTransport } from "@/lib/email";

function hasSmtpConfiguration() {
  const required = [
    process.env.SMTP_HOST,
    process.env.SMTP_PORT,
    process.env.SMTP_USER,
    process.env.SMTP_PASSWORD,
    process.env.SMTP_FROM,
  ];
  if (required.every((value) => !value)) return false;
  if (required.some((value) => !value)) {
    throw new Error("SMTP configuration is incomplete.");
  }
  return true;
}

export async function sendPrivateEventEmail(
  recipients: string | string[],
  subject: string,
  text: string,
) {
  const recipientList = Array.isArray(recipients) ? recipients : [recipients];
  if (!recipientList.length) return false;

  try {
    if (!hasSmtpConfiguration()) return false;
    const from = process.env.SMTP_FROM;
    if (!from) throw new Error("SMTP_FROM is not configured.");
    await createSmtpTransport().sendMail({
      from,
      to: recipientList,
      subject,
      text,
    });
    return true;
  } catch (error) {
    console.error("Could not send a private event enquiry email.", error);
    return false;
  }
}
