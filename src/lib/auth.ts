import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin, twoFactor } from "better-auth/plugins";
import { getPrisma } from "@/lib/prisma";
import { sendAccountLinkEmail } from "@/lib/email";

function createAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  const baseURL = process.env.BETTER_AUTH_URL;

  if (!secret || !baseURL) {
    throw new Error(
      "Authentication is not configured. Copy .env.example to .env and set BETTER_AUTH_SECRET and BETTER_AUTH_URL.",
    );
  }

  return betterAuth({
    baseURL,
    secret,
    database: prismaAdapter(getPrisma(), {
      provider: "postgresql",
    }),
    plugins: [
      admin({
        defaultRole: "customer",
        adminRoles: ["admin"],
      }),
      twoFactor({ issuer: "Camelot" }),
    ],
    emailAndPassword: {
      enabled: true,
      // New rewards members get a link to set their password; it stays valid for 7 days.
      resetPasswordTokenExpiresIn: 60 * 60 * 24 * 7,
      sendResetPassword: async ({ user, url }) => {
        // A welcome link carries the member's card number so the email shows it.
        const guest = /welcome(=|%3D)1/i.test(url)
          ? await getPrisma().guest.findFirst({
              where: { email: user.email.toLowerCase() },
              select: { cardCode: true, cards: { where: { kind: "first_visit", status: "ISSUED" }, select: { offer: true }, take: 1 } },
            })
          : null;
        const code = guest?.cardCode?.match(/^CM(\d{4})(\d{4})$/);
        await sendAccountLinkEmail({ name: user.name, email: user.email, url, cardNumber: code ? `CM ${code[1]} ${code[2]}` : undefined, gift: guest?.cards[0]?.offer });
      },
    },
    user: {
      additionalFields: {
        phone: {
          type: "string",
          required: false,
        },
        adminRoleId: {
          type: "string",
          required: false,
          input: false,
        },
        role: {
          type: "string",
          required: true,
          defaultValue: "customer",
          input: false,
        },
        passwordChangeRequired: {
          type: "boolean",
          required: true,
          defaultValue: false,
          input: false,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          // Public sign-up only ever creates guest accounts. Staff accounts are
          // created by the owner or GM in Users, never through the website.
          before: async (user) => ({
            data: { ...user, role: "customer" },
          }),
        },
      },
    },
  });
}

let authInstance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  authInstance ??= createAuth();
  return authInstance;
}
