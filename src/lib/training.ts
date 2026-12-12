import "server-only";
import { getPrisma } from "@/lib/prisma";
import { STAFF_ROLES } from "@/lib/tasks";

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

/**
 * A person's staff role is the name of their admin role in Roles & permissions
 * (GM, Manager, Host, Server / Bar, Kitchen, Events, Marketing). Owners (super admins) have none.
 */
export async function staffRoleOf(userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const user = await getPrisma().user.findUnique({ where: { id: userId }, select: { adminRole: { select: { name: true } } } });
  const name = user?.adminRole?.name ?? null;
  return name && (STAFF_ROLES as readonly string[]).includes(name) ? name : null;
}

/** Staff with a role must finish their training before closing tasks. */
export async function trainingBlocker(userId: string | null) {
  const role = await staffRoleOf(userId);
  if (!userId || !role) return null;
  const missing = await unsignedSops(userId, role);
  return missing.length
    ? `Finish your training first: ${missing.length} item${missing.length === 1 ? "" : "s"} to read and sign in Training and policies.`
    : null;
}
