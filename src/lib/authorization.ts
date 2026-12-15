import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { UserRole } from "@/types";
import { getAuth } from "@/lib/auth";
import {
  hasAdminPermission,
  type AdminPermission,
} from "@/lib/admin-permissions";
import { getPrisma } from "@/lib/prisma";

const STAFF_SESSION_HOURS = 12;

const rolePaths: Record<UserRole, string> = {
  customer: "/customer/rewards",
  agent: "/agent/dashboard",
  admin: "/admin/dashboard",
};

function isUserRole(role: string): role is UserRole {
  return role === "customer" || role === "agent" || role === "admin";
}

export async function requireUserRole(expectedRole: UserRole) {
  const session = await getAuth().api.getSession({
    headers: await headers(),
  });

  if (!session) {
    if (expectedRole === "admin") {
      redirect("/admin/login");
    }
    redirect(`/login?role=${expectedRole}`);
  }

  const role = session.user.role;
  if (!isUserRole(role)) {
    redirect("/login");
  }

  if (role !== expectedRole) {
    redirect(rolePaths[role]);
  }

  if (session.user.passwordChangeRequired) {
    redirect("/change-password");
  }

  let adminPermissions: string[] = [];
  let isSuperAdmin = false;
  let adminRoleId: string | null = null;
  if (role === "admin") {
    const account = await getPrisma().user.findUnique({
      where: { id: session.user.id },
      select: {
        adminRoleId: true,
        twoFactorEnabled: true,
        adminRole: { select: { permissions: true, name: true } },
      },
    });
    // Back-office sessions end after 12 hours, so a forgotten tablet does not stay signed in.
    if (Date.now() - new Date(session.session.createdAt).getTime() > STAFF_SESSION_HOURS * 3600_000) {
      await getPrisma().session.deleteMany({ where: { id: session.session.id } });
      redirect("/admin/login?expired=1");
    }
    isSuperAdmin = account !== null && account.adminRoleId === null;
    // Owner and GM accounts must use two-step sign-in once ADMIN_TWO_STEP is set to "on".
    if (
      process.env.ADMIN_TWO_STEP === "on" &&
      account &&
      (isSuperAdmin || account.adminRole?.name === "GM") &&
      !account.twoFactorEnabled
    ) {
      redirect("/admin/two-step");
    }
    adminRoleId = account?.adminRoleId ?? null;
    adminPermissions = account?.adminRole?.permissions ?? [];
  }

  return {
    userId: session.user.id,
    name: session.user.name,
    image: session.user.image ?? null,
    adminPermissions,
    isSuperAdmin,
    adminRoleId,
  };
}

export async function requireAdminPermission(permission: AdminPermission) {
  const user = await requireUserRole("admin");
  if (!hasAdminPermission(user.adminPermissions, permission, user.isSuperAdmin)) {
    redirect("/admin/unauthorized");
  }
  return user;
}

export async function requirePasswordChange() {
  const session = await getAuth().api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const role = session.user.role;
  if (!isUserRole(role)) {
    redirect("/login");
  }
  if (!session.user.passwordChangeRequired) {
    redirect(rolePaths[role]);
  }
}

/** For showing or hiding controls: does the signed-in admin hold this permission? */
export async function adminCan(...permissions: AdminPermission[]) {
  const user = await requireUserRole("admin");
  return permissions.map((permission) => hasAdminPermission(user.adminPermissions, permission, user.isSuperAdmin));
}
