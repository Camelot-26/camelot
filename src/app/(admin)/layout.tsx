import type { ReactNode } from "react";
import "./admin-camelot.css";
import { PortalLayout } from "@/components/layout/portal-layout";

export const instant = false;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <PortalLayout role="admin" title="Admin console">
      {children}
    </PortalLayout>
  );
}
