"use client";

import { AdminSectionTabs } from "@/components/layout/admin-section-tabs";
import {
  Suspense,
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { PortalNavigation } from "@/components/layout/portal-navigation";
import { AdminMotion } from "@/components/layout/admin-motion";

type AdminTheme = "light" | "dark";

type AdminThemeContextValue = {
  theme: AdminTheme;
  setTheme: (theme: AdminTheme) => void;
  error: string | null;
};

// Night (dark) is the Camelot look by default; Day (light) is the bright option.
const ADMIN_THEME_STORAGE_KEY = "camelot-admin-look";
const AdminThemeContext = createContext<AdminThemeContextValue | null>(null);

type AdminThemeSnapshot = {
  theme: AdminTheme;
  error: string | null;
};

const serverThemeSnapshot: AdminThemeSnapshot = {
  theme: "dark",
  error: null,
};
let themeSnapshot = serverThemeSnapshot;
let themeSnapshotLoaded = false;
const themeListeners = new Set<() => void>();

function getThemeSnapshot(): AdminThemeSnapshot {
  if (!themeSnapshotLoaded) {
    themeSnapshotLoaded = true;
    try {
      const savedTheme = window.localStorage.getItem(ADMIN_THEME_STORAGE_KEY);
      if (savedTheme === "light" || savedTheme === "dark") {
        themeSnapshot = { theme: savedTheme, error: null };
      }
    } catch {
      themeSnapshot = {
        ...themeSnapshot,
        error: "Theme preference could not be read from this browser.",
      };
    }
  }
  return themeSnapshot;
}

function subscribeToTheme(listener: () => void) {
  themeListeners.add(listener);
  return () => themeListeners.delete(listener);
}

function getServerThemeSnapshot() {
  return serverThemeSnapshot;
}

function setAdminTheme(nextTheme: AdminTheme) {
  try {
    window.localStorage.setItem(ADMIN_THEME_STORAGE_KEY, nextTheme);
    themeSnapshot = { theme: nextTheme, error: null };
  } catch {
    themeSnapshot = {
      ...getThemeSnapshot(),
      error: "Theme preference could not be saved in this browser.",
    };
  }
  themeListeners.forEach((listener) => listener());
}

export function AdminThemeProvider({ children }: { children: ReactNode }) {
  const { theme, error } = useSyncExternalStore(
    subscribeToTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );

  return (
    <AdminThemeContext.Provider
      value={{ theme, setTheme: setAdminTheme, error }}
    >
      {children}
    </AdminThemeContext.Provider>
  );
}

function useAdminTheme() {
  const context = useContext(AdminThemeContext);
  if (!context) {
    throw new Error("Admin theme controls must be used within AdminThemeProvider.");
  }
  return context;
}

export function AdminPortalFrame({
  children,
  title,
  user,
}: {
  children: ReactNode;
  title: string;
  user: {
    name: string;
    image: string | null;
    adminPermissions: string[];
    isSuperAdmin: boolean;
    adminRoleId: string | null;
  };
}) {
  const { theme } = useAdminTheme();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div
      className={`portal${sidebarCollapsed ? " portal-sidebar-collapsed" : ""}`}
      data-admin-theme={theme}
    >
      <PortalNavigation
        isSidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed((collapsed) => !collapsed)}
        role="admin"
        title={title}
        user={user}
        adminPermissions={user.adminPermissions}
        isSuperAdmin={user.isSuperAdmin}
      />
      <main className="portal-main">
        <AdminTopBar theme={theme} />
        <div className="portal-admin-content">
          <AdminSectionTabs adminPermissions={user.adminPermissions} isSuperAdmin={user.isSuperAdmin} />
          {children}
        </div>
        <Suspense fallback={null}><AdminMotion /></Suspense>
        <footer className="portal-admin-footer">
          <small>© 2026 Camelot. All rights reserved.</small>
        </footer>
      </main>
    </div>
  );
}

export function AdminThemeSettings() {
  const { theme, setTheme, error } = useAdminTheme();

  return (
    <section aria-labelledby="admin-appearance-title" className="admin-settings">
      <header className="admin-settings-header">
        <p className="eyebrow">Administration</p>
        <h1>Settings</h1>
        <p>Configure the operational preferences for the Camelot platform.</p>
      </header>
      <fieldset className="admin-appearance-options">
        <legend id="admin-appearance-title">Admin appearance</legend>
        <p className="admin-appearance-description">
          Choose Night or Day for your back office. You can also switch at the
          top of any screen. Your choice is saved in this browser.
        </p>
        <div className="admin-theme-options">
          <label className="admin-theme-option">
            <input
              checked={theme === "light"}
              name="admin-theme"
              onChange={() => setTheme("light")}
              type="radio"
              value="light"
            />
            <span className="admin-theme-preview admin-theme-preview-light" />
            <span>
              <strong>Day</strong>
              <small>Cream and gold, easy to read in bright light</small>
            </span>
          </label>
          <label className="admin-theme-option">
            <input
              checked={theme === "dark"}
              name="admin-theme"
              onChange={() => setTheme("dark")}
              type="radio"
              value="dark"
            />
            <span className="admin-theme-preview admin-theme-preview-dark" />
            <span>
              <strong>Night</strong>
              <small>Black and gold, the Camelot look</small>
            </span>
          </label>
        </div>
        {error && (
          <p className="admin-theme-error" role="alert">
            {error}
          </p>
        )}
      </fieldset>
    </section>
  );
}

function AdminTopBar({ theme }: { theme: AdminTheme }) {
  const { setTheme } = useAdminTheme();
  return (
    <div className="portal-preview-notice admin-topbar">
      <span className="admin-live"><i aria-hidden="true" /> <AdminClock /></span>
      <span className="admin-look" role="group" aria-label="Look">
        <button aria-pressed={theme === "dark"} className={theme === "dark" ? "on" : ""} onClick={() => setTheme("dark")} type="button">Night</button>
        <button aria-pressed={theme === "light"} className={theme === "light" ? "on" : ""} onClick={() => setTheme("light")} type="button">Day</button>
      </span>
    </div>
  );
}

function subscribeMinute(listener: () => void) {
  const id = window.setInterval(listener, 30_000);
  return () => window.clearInterval(id);
}

function AdminClock() {
  const label = useSyncExternalStore(
    subscribeMinute,
    () => new Date().toLocaleTimeString("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit" }),
    () => "",
  );
  return <span>{label ? `Live · ${label}` : "Live"}</span>;
}
