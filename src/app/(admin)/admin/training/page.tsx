import { headers } from "next/headers";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminTraining, type SopRow, type TeamRow } from "@/components/admin/admin-training";
import { getAuth } from "@/lib/auth";
import { requireUserRole } from "@/lib/authorization";
import { hasAdminPermission } from "@/lib/admin-permissions";
import { getPrisma } from "@/lib/prisma";
import { STAFF_ROLES } from "@/lib/tasks";
import { staffRoleOf } from "@/lib/training";

export const instant = false;

export default function AdminTrainingPage() {
  return (
    <AdminPermissionBoundary permission="dashboard.view">
      <TrainingContent />
    </AdminPermissionBoundary>
  );
}

async function TrainingContent() {
  const actor = await requireUserRole("admin");
  const session = await getAuth().api.getSession({ headers: await headers() });
  const userId = session?.user.id ?? "";
  const canManage = hasAdminPermission(actor.adminPermissions, "training.manage", actor.isSuperAdmin);
  const prisma = getPrisma();

  const [sops, myRole, mySignatures] = await Promise.all([
    prisma.sop.findMany({ where: { isActive: true }, orderBy: [{ isPolicy: "desc" }, { title: "asc" }] }),
    staffRoleOf(userId),
    prisma.sopAcknowledgement.findMany({ where: { userId } }),
  ]);
  const signed = new Map(mySignatures.map((row) => [`${row.sopId}:${row.version}`, row.signedAt]));

  const rows: SopRow[] = sops.map((sop) => {
    const signedAt = signed.get(`${sop.id}:${sop.version}`);
    return {
      id: sop.id,
      title: sop.title,
      category: sop.category,
      roles: sop.roles,
      summary: sop.summary,
      steps: sop.steps,
      videoUrl: sop.videoUrl,
      isPolicy: sop.isPolicy,
      version: sop.version,
      signedAt: signedAt ? signedAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : null,
      requiredForMe: myRole ? sop.roles.includes(myRole) : false,
    };
  });

  let team: TeamRow[] = [];
  if (canManage) {
    const [staff, signatures] = await Promise.all([
      prisma.user.findMany({ where: { role: "admin", banned: false }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, adminRole: { select: { name: true } } } }),
      prisma.sopAcknowledgement.findMany({ select: { sopId: true, userId: true, version: true } }),
    ]);
    const signedSet = new Set(signatures.map((row) => `${row.userId}:${row.sopId}:${row.version}`));
    team = staff.map((person) => {
      const roleName = person.adminRole?.name ?? null;
      const role = roleName && (STAFF_ROLES as readonly string[]).includes(roleName) ? roleName : null;
      const required = role ? sops.filter((sop) => sop.roles.includes(role)) : [];
      const done = required.filter((sop) => signedSet.has(`${person.id}:${sop.id}:${sop.version}`));
      return {
        userId: person.id,
        name: person.name,
        email: person.email,
        role,
        required: required.length,
        signed: done.length,
        missing: required.filter((sop) => !done.includes(sop)).map((sop) => sop.title),
      };
    });
  }

  return (
    <AdminTraining
      sops={rows}
      myRole={myRole}
      canManage={canManage}
      team={team}
      roles={[...STAFF_ROLES]}
    />
  );
}
