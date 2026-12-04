import "server-only";

import { headers } from "next/headers";
import { getAuth } from "@/lib/auth";
import { requireUserRole } from "@/lib/authorization";
import { getPrisma } from "@/lib/prisma";

export async function getActiveAgentEnquiryUser() {
  await requireUserRole("agent");
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "agent") return null;

  return getPrisma().user.findFirst({
    where: {
      id: session.user.id,
      role: "agent",
      banned: false,
    },
    select: { id: true, name: true, email: true },
  });
}
