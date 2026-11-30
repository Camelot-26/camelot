import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { headers } from "next/headers";
import { AccountProfileForm } from "@/components/account/account-profile-form";
import { getAuth } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

export default function AdminProfilePage() {
  return (
    <div className="customer-profile-page">
      <Suspense fallback={<p role="status">Loading your profile…</p>}>
        <AdminProfileContent />
      </Suspense>
    </div>
  );
}

async function AdminProfileContent() {
  await connection();
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "admin") redirect("/admin/login");
  const admin = await getPrisma().user.findFirst({
    where: { id: session.user.id, role: "admin" },
    select: { name: true, email: true, phone: true, image: true },
  });
  if (!admin) redirect("/admin/login");

  return <AccountProfileForm {...admin} role="admin" />;
}
