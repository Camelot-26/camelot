import "server-only";
import { getPrisma } from "@/lib/prisma";

/** Active procedures and policies that apply to a staff role. */
export async function requiredSopsForRole(role: string) {
  return getPrisma().sop.findMany({
    where: { isActive: true, roles: { has: role } },
    orderBy: [{ isPolicy: "desc" }, { title: "asc" }],
  });
}

/** What a user still has to sign for their role (current versions only). */
export async function unsignedSops(userId: string, role: string) {
  const prisma = getPrisma();
  const required = await requiredSopsForRole(role);
  if (!required.length) return [];
  const signed = await prisma.sopAcknowledgement.findMany({
    where: { userId, sopId: { in: required.map((sop) => sop.id) } },
    select: { sopId: true, version: true },
  });
  const signedSet = new Set(signed.map((row) => `${row.sopId}:${row.version}`));
  return required.filter((sop) => !signedSet.has(`${sop.id}:${sop.version}`));
}

/** Staff with an assigned role must finish their training before closing tasks. */
export async function trainingBlocker(userId: string | null) {
  if (!userId) return null;
  const profile = await getPrisma().staffProfile.findUnique({ where: { userId } });
  if (!profile) return null;
  const missing = await unsignedSops(userId, profile.staffRole);
  return missing.length
    ? `Finish your training first: ${missing.length} item${missing.length === 1 ? "" : "s"} to read and sign in Training and policies.`
    : null;
}
