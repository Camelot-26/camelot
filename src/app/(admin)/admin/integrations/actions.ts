"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdminPermission } from "@/lib/authorization";
import { encryptIntegrationCredential } from "@/lib/integrations/credentials";
import { getPrisma } from "@/lib/prisma";

export type IntegrationActionResult = { success: true; message?: string } | { success: false; message: string };

export async function createIntegrationProvider(formData: FormData) {
  await requireAdminPermission("integrations.manage");
  const name = String(formData.get("name") ?? "").trim().slice(0, 100);
  const code = String(formData.get("code") ?? "").trim().toUpperCase().replaceAll(/[^A-Z0-9]+/g, "_").replaceAll(/^_+|_+$/g, "").slice(0, 40);
  if (!name || !/^[A-Z][A-Z0-9_]{1,39}$/.test(code)) {
    return { success: false as const, message: "Enter a provider name and a code with at least two letters or numbers." };
  }
  try {
    const provider = await getPrisma().integrationProvider.create({
      data: { id: randomUUID(), code, name, enabled: true },
      select: { id: true, code: true, name: true },
    });
    revalidatePath("/admin/integrations");
    revalidatePath("/admin/integrations/settings");
    return { success: true as const, provider };
  } catch {
    return { success: false as const, message: "That provider code is already in use, or the provider could not be saved." };
  }
}

export async function saveIntegration(formData: FormData): Promise<IntegrationActionResult> {
  const actor = await requireAdminPermission("integrations.manage");
  const id = String(formData.get("id") ?? "").trim();
  const providerCode = String(formData.get("providerCode") ?? "").trim().toUpperCase();
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const clientId = String(formData.get("clientId") ?? "").trim();
  const secret = String(formData.get("clientSecret") ?? "");
  const apiBaseUrl = String(formData.get("apiBaseUrl") ?? "").trim();
  const venueGroupId = String(formData.get("venueGroupId") ?? "").trim() || null;
  const venueId = String(formData.get("venueId") ?? "").trim() || null;
  const enabled = formData.get("enabled") === "on";
  if (!name || !/^[A-Z][A-Z0-9_]{1,39}$/.test(providerCode)) return { success: false, message: "Enter a name and select a configured provider." };
  try {
    const parsedUrl = new URL(apiBaseUrl);
    if (parsedUrl.protocol !== "https:" && process.env.NODE_ENV === "production") throw new Error("https required");
  } catch {
    return { success: false, message: "Enter a valid API base URL." };
  }
  if ((!id && (!clientId || !secret)) || (id && Boolean(clientId) !== Boolean(secret))) {
    return { success: false, message: "Enter both API credentials. Leave both blank when keeping the saved credentials." };
  }
  const prisma = getPrisma();
  const provider = await prisma.integrationProvider.findUnique({ where: { code: providerCode } });
  if (!provider) return { success: false, message: "This provider has not been enabled in the system." };
  try {
    if (id) {
      const current = await prisma.integrationCredential.findUnique({ where: { id } });
      if (!current) return { success: false, message: "Integration not found." };
      await prisma.integrationCredential.update({ where: { id }, data: {
        name, providerId: provider.id, apiBaseUrl, venueGroupId, venueId, enabled,
        ...(clientId && secret ? { clientIdEncrypted: encryptIntegrationCredential(clientId), secretEncrypted: encryptIntegrationCredential(secret), connectionStatus: "UNKNOWN" as const } : {}),
        updatedById: actor.userId,
      } });
    } else {
      await prisma.integrationCredential.create({ data: {
        id: randomUUID(), providerId: provider.id, name,
        clientIdEncrypted: encryptIntegrationCredential(clientId), secretEncrypted: encryptIntegrationCredential(secret),
        apiBaseUrl, venueGroupId, venueId, enabled, createdById: actor.userId,
      } });
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes("encryption")) return { success: false, message: "Credential encryption is not configured on this server." };
    return { success: false, message: "Could not save this integration. Check for a duplicate integration name." };
  }
  revalidatePath("/admin/integrations");
  revalidatePath("/admin/integrations/settings");
  return { success: true };
}

export async function testIntegrationConnection(id: string): Promise<IntegrationActionResult> {
  await requireAdminPermission("integrations.manage");
  const integration = await getPrisma().integrationCredential.findUnique({ where: { id }, include: { provider: true } });
  if (!integration) return { success: false, message: "Integration not found." };
  await getPrisma().integrationSyncLog.create({ data: {
    id: randomUUID(), integrationCredentialId: id, operation: "TEST_CONNECTION", status: "FAILED",
    safeSummary: "Connection test is unavailable until authorized provider API documentation is configured.", completedAt: new Date(),
  } });
  await getPrisma().integrationCredential.update({ where: { id }, data: { connectionStatus: "UNKNOWN", lastTestedAt: new Date() } });
  revalidatePath("/admin/integrations");
  revalidatePath("/admin/integrations/settings");
  return { success: false, message: "Connection test is unavailable until authorized provider API documentation and permissions are supplied." };
}
