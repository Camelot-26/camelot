"use client";

import { useState, type ReactNode } from "react";
import { PortalNavigation } from "@/components/layout/portal-navigation";
import { AdminSectionTabs } from "@/components/layout/admin-section-tabs";
import { AdminTopBar, useAdminTheme } from "@/components/layout/admin-theme";
import type { UserRole } from "@/types";

export function PortalFrame({
  children,
  role,
  title,
  user,
}: {
  children: ReactNode;
  role: UserRole;
  title: string;
  user: { name: string; image: string | null };
}) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { theme } = useAdminTheme();

  return (
    <div
      className={`portal${sidebarCollapsed ? " portal-sidebar-collapsed" : ""}`}
      data-admin-theme={theme}
    >
      <PortalNavigation
        isSidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed((collapsed) => !collapsed)}
        role={role}
        title={title}
        user={user}
      />
      <main className="portal-main">
        <AdminTopBar />
        {role === "customer" && <AdminSectionTabs adminPermissions={[]} isSuperAdmin />}
        {children}
      </main>
    </div>
  );
}
