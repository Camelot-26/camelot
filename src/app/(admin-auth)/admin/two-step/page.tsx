import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { TwoStepSetup } from "@/components/forms/two-step-setup";
import { getAuth } from "@/lib/auth";

export default function TwoStepPage() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <TwoStepContent />
    </Suspense>
  );
}

async function TwoStepContent() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "admin") redirect("/admin/login");
  return <TwoStepSetup alreadyOn={Boolean(session.user.twoFactorEnabled)} />;
}
