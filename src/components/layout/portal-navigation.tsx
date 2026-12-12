"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { SignOutButton } from "@/components/layout/sign-out-button";
import {
  getAdminPermissionForPath,
  hasAdminPermission,
} from "@/lib/admin-permissions";
import type { UserRole } from "@/types";

type NavigationItem = {
  href?: string;
  icon: AdminNavigationIcon;
  label: string;
};

type AdminNavigationItem = {
  href?: string;
  icon: AdminNavigationIcon;
  label: string;
};

type AdminNavigationSection = {
  id: string;
  icon: AdminNavigationIcon;
  label: string;
  items: AdminNavigationItem[];
};

type AdminNavigationIcon =
  | "dashboard"
  | "booking"
  | "mail"
  | "calendar"
  | "users"
  | "user"
  | "referral"
  | "restaurant"
  | "category"
  | "performance"
  | "page"
  | "image"
  | "folder"
  | "shield"
  | "key"
  | "chart"
  | "settings"
  | "bell";

const adminNavigationIconPaths: Record<AdminNavigationIcon, string> = {
  dashboard: "M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z",
  booking: "M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2ZM8 2v4m8-4v4M3 10h18",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  calendar: "M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2ZM8 2v4m8-4v4M3 10h18m5 5h.01M12 15h.01M16 19h.01",
  users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7a4 4 0 0 1 0 8m2 3a4 4 0 0 1 3 4v2",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  referral: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm9-5v6m-3-3h6",
  restaurant: "M7 2v8m4-8v8M7 6h4m-2 4v12m9-20v20m0-20a5 5 0 0 1 5 5v4h-5",
  category: "M12 3 3 8l9 5 9-5-9-5Zm-9 9 9 5 9-5m-18 5 9 5 9-5",
  performance: "M3 18V6m6 12V3m6 15V9m6 9V5",
  page: "M6 2h9l5 5v15H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm8 1v5h5m-9 5h5m-5 4h8",
  image: "M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4m-9-8h.01",
  folder: "M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v11H3z",
  shield: "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Zm-3-11 2 2 4-4",
  key: "M21 2l-2 2m-7.5 7.5a5 5 0 1 1-7.07 7.07 5 5 0 0 1 7.07-7.07Zm0 0L17 4l3 3-2 2 2 2-3 3",
  chart: "M3 3v18h18M8 16v-4m5 4V6m5 10v-7",
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v3m0 14v3m10-10h-3M5 12H2m17.07-7.07-2.12 2.12M7.05 16.95l-2.12 2.12m14.14 0-2.12-2.12M7.05 7.05 4.93 4.93",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4",
};

function AdminNavigationIconView({ icon }: { icon: AdminNavigationIcon }) {
  return (
    <svg
      aria-hidden="true"
      className="portal-nav-icon"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.6"
      viewBox="0 0 24 24"
    >
      <path d={adminNavigationIconPaths[icon]} />
    </svg>
  );
}

const navigation: Record<"customer", NavigationItem[]> = {
  customer: [
    { href: "/customer/dashboard", icon: "dashboard", label: "Dashboard" },
    { href: "/customer/bookings", icon: "booking", label: "My Bookings" },
    { href: "/customer/enquiries", icon: "mail", label: "My Enquiries" },
    { href: "/customer/events", icon: "calendar", label: "My Events" },
    { href: "/customer/rewards", icon: "bell", label: "My Rewards" },
    { icon: "bell", label: "Notifications" },
    { href: "/customer/profile", icon: "user", label: "My Profile" },
  ],
};

const adminNavigation: AdminNavigationSection[] = [
  {
    id: "overview",
    icon: "dashboard",
    label: "Overview",
    items: [
      { href: "/admin/dashboard", icon: "dashboard", label: "Dashboard" },
      { href: "/admin/scorecard", icon: "dashboard", label: "Scorecard" },
    ],
  },
  {
    id: "operations",
    icon: "booking",
    label: "Operations",
    items: [
      { href: "/admin/bookings", icon: "booking", label: "Booking" },
      { href: "/admin/contact-us", icon: "mail", label: "Contact Us" },
      { href: "/admin/enquiries", icon: "mail", label: "Enquiry" },
      { href: "/admin/event-categories", icon: "category", label: "Event Category" },
      { href: "/admin/shows", icon: "calendar", label: "What's On (shows)" },
      { href: "/admin/events", icon: "calendar", label: "Events" },
      { href: "/admin/tasks", icon: "calendar", label: "Tasks and checklists" },
      { href: "/admin/training", icon: "users", label: "Training and policies" },
      { href: "/admin/food-safety", icon: "restaurant", label: "Food safety and comps" },
    ],
  },
  {
    id: "marketing",
    icon: "mail",
    label: "Marketing",
    items: [
      { href: "/admin/rewards", icon: "bell", label: "Rewards" },
      { href: "/admin/feedback", icon: "mail", label: "Guest feedback" },
      { href: "/admin/marketing/opening-list", icon: "calendar", label: "Opening List" },
      { href: "/admin/marketing/subscribers", icon: "users", label: "Subscribers" },
      { href: "/admin/marketing/announcements", icon: "bell", label: "Announcements" },
    ],
  },
  {
    id: "users",
    icon: "users",
    label: "Users",
    items: [
      { href: "/admin/guests", icon: "users", label: "Guests" },
      { href: "/admin/customers", icon: "user", label: "Customer" },
      { href: "/admin/agents", icon: "users", label: "Agents" },
      // { label: "Referrals" },
    ],
  },
  {
    id: "restaurant",
    icon: "restaurant",
    label: "Restaurant",
    items: [
      { href: "/admin/restaurant/categories", icon: "category", label: "Menu Categories" },
      { href: "/admin/restaurant/menus", icon: "restaurant", label: "Menus" },
      { icon: "performance", label: "Performances" },
    ],
  },
  {
    id: "website",
    icon: "page",
    label: "Website",
    items: [
      { href: "/admin/pages", icon: "page", label: "Pages" },
      { href: "/admin/banners", icon: "image", label: "Banners" },
      { icon: "folder", label: "Media" },
    ],
  },
  {
    id: "management",
    icon: "shield",
    label: "Management",
    items: [
      { href: "/admin/admin-users", icon: "users", label: "Back-office User" },
      { href: "/admin/roles", icon: "shield", label: "Roles" },
      { href: "/admin/permissions", icon: "key", label: "Permissions" },
    ],
  },
  {
    id: "reports",
    icon: "chart",
    label: "Reports",
    items: [
      { href: "/admin/reports/enquiries", icon: "chart", label: "Enquiry Report" },
      { href: "/admin/reports/events", icon: "chart", label: "Event Report" },
      { href: "/admin/reports/bookings", icon: "chart", label: "Booking Report" },
      { href: "/admin/reports/agents", icon: "chart", label: "Agent Report" },
    ],
  },
  {
    id: "settings",
    icon: "settings",
    label: "Settings",
    items: [
      { href: "/admin/settings", icon: "settings", label: "General Settings" },
      { href: "/admin/settings/reservation", icon: "booking", label: "Reservation Settings" },
      { href: "/admin/settings/venue", icon: "page", label: "Venue Information" },
      { href: "/admin/settings/notifications", icon: "bell", label: "Notifications" },
    ],
  },
];

const agentNavigation: AdminNavigationSection[] = [
  {
    id: "agent-workspace",
    icon: "dashboard",
    label: "Workspace",
    items: [
      { href: "/agent/dashboard", icon: "dashboard", label: "Overview" },
      { href: "/agent/referrals", icon: "referral", label: "Referrals" },
      { href: "/agent/enquiries", icon: "mail", label: "Enquiries" },
      { href: "/agent/profile", icon: "user", label: "My Profile" },
    ],
  },
];

export function PortalNavigation({
  adminPermissions = [],
  isSuperAdmin = false,
  isSidebarCollapsed = false,
  onToggleSidebar,
  role,
  title,
  user,
}: {
  isSidebarCollapsed?: boolean;
  adminPermissions?: string[];
  isSuperAdmin?: boolean;
  onToggleSidebar?: () => void;
  role: UserRole;
  title: string;
  user?: { name: string; image: string | null };
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const groupedNavigation = useMemo(
    () =>
      role === "admin"
      ? adminNavigation
      : role === "agent"
        ? agentNavigation
        : [],
    [role],
  );
  const [expandedSection, setExpandedSection] = useState<string | null>(
    () =>
      groupedNavigation.find((section) =>
        section.items.some((item) => item.href === pathname),
      )?.id ?? groupedNavigation[0]?.id ?? null,
  );
  useEffect(() => {
    const activeSection = groupedNavigation.find((section) =>
      section.items.some((item) => item.href === pathname),
    );
    if (activeSection) {
      const timeout = window.setTimeout(
        () => setExpandedSection(activeSection.id),
        0,
      );
      return () => window.clearTimeout(timeout);
    }
  }, [groupedNavigation, pathname]);
  const visibleAdminNavigation = adminNavigation
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (!item.href) return true;
        const permission = getAdminPermissionForPath(item.href);
        return (
          !permission ||
          hasAdminPermission(adminPermissions, permission, isSuperAdmin)
        );
      }),
    }))
    .filter((section) => section.items.length > 0);
  const visibleNavigationSections =
    role === "admin" ? visibleAdminNavigation : groupedNavigation;

  return (
    <aside
      className={`portal-sidebar${isSidebarCollapsed ? " is-collapsed" : ""}`}
    >
      <div className="portal-sidebar-header">
        <Link
          aria-label="Camelot home"
          className="brand portal-brand"
          href="/"
          title={isSidebarCollapsed ? "Camelot home" : undefined}
        >
          <Image
            alt=""
            className="portal-brand-mark"
            height={32}
            src="/assets/camelot-mark.png"
            width={20}
          />
          <span className="portal-brand-full">
            <Image alt="Camelot" className="portal-brand-logo portal-brand-logo-silver" height={100} priority src="/assets/camelot-logo-silver.png" width={156} />
            <Image alt="" aria-hidden="true" className="portal-brand-logo portal-brand-logo-dark" height={100} src="/assets/camelot-logo-dark.png" width={156} />
          </span>
        </Link>
        <button
          aria-controls="portal-navigation"
          aria-expanded={!isSidebarCollapsed}
          aria-label={
            isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
          }
          className="portal-sidebar-collapse-toggle"
          onClick={onToggleSidebar}
          title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          type="button"
        >
          <span aria-hidden="true">
            {isSidebarCollapsed ? "›" : "‹"}
          </span>
        </button>
        <button
          aria-controls="portal-navigation"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          className="portal-menu-toggle"
          onClick={() => setMenuOpen((open) => !open)}
          type="button"
        >
          <span />
          <span />
          <span className="sr-only">
            {menuOpen ? "Close navigation" : "Open navigation"}
          </span>
        </button>
      </div>
      {(role === "admin" || role === "customer" || role === "agent") && user && (
        <div
          className="portal-sidebar-profile"
          title={isSidebarCollapsed ? user.name : undefined}
        >
          {user.image ? (
            <Image
              alt=""
              className="portal-sidebar-avatar"
              height={40}
              src={user.image}
              unoptimized
              width={40}
            />
          ) : (
            <span aria-hidden="true" className="portal-sidebar-avatar-fallback">
              {user.name.trim().slice(0, 1).toUpperCase() || "U"}
            </span>
          )}
          <span className="portal-sidebar-profile-name">{user.name}</span>
        </div>
      )}
      <div
        className={`portal-sidebar-content${menuOpen ? " is-open" : ""}`}
        id="portal-navigation"
      >
        <p className="portal-title">{title}</p>
        <nav
          aria-label={`${title} navigation`}
          className={`portal-nav${role === "admin" || role === "agent" ? " portal-nav-grouped" : ""}`}
        >
          {visibleNavigationSections.length > 0
            ? visibleNavigationSections.map((section) => {
                const expanded = expandedSection === section.id;
                const panelId = `admin-navigation-${section.id}`;

                return (
                  <section className="portal-nav-section" key={section.id}>
                    <button
                      aria-controls={panelId}
                      aria-expanded={expanded}
                      aria-label={section.label}
                      className="portal-nav-section-toggle"
                      onClick={() =>
                        setExpandedSection((current) =>
                          current === section.id ? null : section.id,
                        )
                      }
                      type="button"
                    >
                      <span className="portal-nav-section-label">
                        <AdminNavigationIconView icon={section.icon} />
                        {section.label}
                      </span>
                      <span
                        aria-hidden="true"
                        className="portal-nav-chevron"
                      />
                    </button>
                    <div
                      className="portal-nav-section-items"
                      hidden={!expanded}
                      id={panelId}
                    >
                      {section.items.map((item) =>
                        item.href ? (
                          <Link
                            aria-label={
                              isSidebarCollapsed ? item.label : undefined
                            }
                            aria-current={
                              pathname === item.href ? "page" : undefined
                            }
                            className={
                              pathname === item.href ? "is-active" : undefined
                            }
                            href={item.href}
                            key={item.label}
                            onClick={() => setMenuOpen(false)}
                            title={isSidebarCollapsed ? item.label : undefined}
                          >
                            <AdminNavigationIconView icon={item.icon} />
                            <span className="portal-nav-item-label">
                              {item.label}
                            </span>
                          </Link>
                        ) : (
                          <span
                            aria-disabled="true"
                            aria-label={
                              isSidebarCollapsed
                                ? `${item.label}, coming soon`
                                : undefined
                            }
                            className="portal-nav-disabled"
                            key={item.label}
                            title={isSidebarCollapsed ? item.label : undefined}
                          >
                            <span className="portal-nav-disabled-label">
                              <AdminNavigationIconView icon={item.icon} />
                              <span className="portal-nav-item-label">
                                {item.label}
                              </span>
                            </span>
                            {!isSidebarCollapsed && <small>Coming soon</small>}
                          </span>
                        ),
                      )}
                    </div>
                  </section>
                );
              })
            : navigation.customer.map((item) =>
                item.href ? (
                  <Link
                    aria-current={
                      pathname === item.href ? "page" : undefined
                    }
                    aria-label={
                      isSidebarCollapsed ? item.label : undefined
                    }
                    className={
                      pathname === item.href ? "is-active" : undefined
                    }
                    href={item.href}
                    key={item.label}
                    onClick={() => setMenuOpen(false)}
                    title={isSidebarCollapsed ? item.label : undefined}
                  >
                    <AdminNavigationIconView icon={item.icon} />
                    <span className="portal-nav-item-label">{item.label}</span>
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    aria-label={
                      isSidebarCollapsed
                        ? `${item.label}, coming soon`
                        : undefined
                    }
                    className="portal-nav-disabled"
                    key={item.label}
                    title={isSidebarCollapsed ? item.label : undefined}
                  >
                    <span className="portal-nav-disabled-label">
                      <AdminNavigationIconView icon={item.icon} />
                      <span className="portal-nav-item-label">{item.label}</span>
                    </span>
                    <small>Coming soon</small>
                  </span>
                ),
              )}
          {role === "admin" && (
            <Link
              aria-label={isSidebarCollapsed ? "My Profile" : undefined}
              aria-current={pathname === "/admin/profile" ? "page" : undefined}
              className={pathname === "/admin/profile" ? "is-active" : undefined}
              href="/admin/profile"
              onClick={() => setMenuOpen(false)}
              title={isSidebarCollapsed ? "My Profile" : undefined}
            >
              <AdminNavigationIconView icon="user" />
              <span className="portal-nav-item-label">My Profile</span>
            </Link>
          )}
        </nav>
        <SignOutButton
          collapsed={isSidebarCollapsed}
        />
        <Link
            aria-label="Back to Camelot"
            className="portal-back"
            href="/"
            onClick={() => setMenuOpen(false)}
            title={isSidebarCollapsed ? "Back to Camelot" : undefined}
          >
            <span aria-hidden="true">←</span>
            <span className="portal-nav-item-label">Back to Camelot</span>
          </Link>
      </div>
    </aside>
  );
}
