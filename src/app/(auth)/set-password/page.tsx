import { Suspense } from "react";
import { SetPasswordForm } from "@/components/forms/set-password-form";

export const metadata = { title: "Set your password | Camelot" };

export default function SetPasswordPage() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <SetPasswordForm />
    </Suspense>
  );
}
