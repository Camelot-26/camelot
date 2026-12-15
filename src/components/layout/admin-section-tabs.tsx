"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getAdminPermissionForPath, hasAdminPermission } from "@/lib/admin-permissions";

/** Screens that are one item in the menu, shown as tabs at the top of the page. */
const GROUPS: { href: string; label: string }[][] = [
  [
    { href: "/customer/bookings", label: "Table bookings" },
    { href: "/customer/events", label: "Private events" },
  ],
  [
    { href: "/admin/scorecard", label: "Scorecard" },
    { href: "/admin/reports/bookings", label: "Bookings" },
    { href: "/admin/reports/enquiries", label: "Enquiries" },
    { href: "/admin/reports/events", label: "Events" },
    { href: "/admin/reports/agents", label: "Agents" },
  ],
  [
    { href: "/admin/guests", label: "All guests" },
    { href: "/admin/customers", label: "Guest accounts" },
  ],
  [
    { href: "/admin/events", label: "Events" },
    { href: "/admin/event-categories", label: "Event categories" },
  ],
  [
    { href: "/admin/admin-users", label: "Staff" },
    { href: "/admin/roles", label: "Roles" },
    { href: "/admin/permissions", label: "Permissions" },
  ],
  [
    { href: "/admin/restaurant/menus", label: "Menu items" },
    { href: "/admin/restaurant/categories", label: "Categories" },
  ],
  [
    { href: "/admin/settings/venue", label: "Venue" },
    { href: "/admin/settings/reservation", label: "Reservations" },
    { href: "/admin/settings/rewards", label: "Reward rules" },
    { href: "/admin/settings/notifications", label: "Notifications" },
  ],
  [
    { href: "/admin/integrations/settings", label: "Integration Settings" },
    { href: "/admin/integrations", label: "All Integrations" },
    { href: "/admin/integrations/bookings", label: "External Bookings" },
    { href: "/admin/integrations/logs", label: "Integration Logs" },
  ],
];

function matches(href: string, pathname: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminSectionTabs({ adminPermissions, isSuperAdmin }: { adminPermissions: string[]; isSuperAdmin: boolean }) {
  const pathname = usePathname();
  // The tab whose address is the longest match is the current one.
  let current: string | null = null;
  const group = GROUPS.find((tabs) => tabs.some((tab) => matches(tab.href, pathname)));
  if (!group) return null;
  for (const tab of group) {
    if (matches(tab.href, pathname) && (!current || tab.href.length > current.length)) current = tab.href;
  }
  const visible = group.filter((tab) => {
    const permission = getAdminPermissionForPath(tab.href);
    return !permission || hasAdminPermission(adminPermissions, permission, isSuperAdmin);
  });
  if (visible.length < 2) return null;
  return (
    <nav aria-label="Sections" className="admin-section-tabs">
      {visible.map((tab) => (
        <Link aria-current={tab.href === current ? "page" : undefined} className={tab.href === current ? "is-active" : undefined} href={tab.href} key={tab.href}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
