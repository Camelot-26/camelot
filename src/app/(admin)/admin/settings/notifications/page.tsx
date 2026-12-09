import { AdminNotificationSettings } from "@/components/admin/admin-settings-pages";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

export default function NotificationSettingsPage() {
  return (
    <AdminPermissionBoundary permission="settings.view">
      <NotificationSettingsContent />
    </AdminPermissionBoundary>
  );
}

async function NotificationSettingsContent() {
  const settings = await getPrisma().notificationSettings.findUnique({ where: { id: "default" } });
  return (
    <AdminNotificationSettings
      settings={{
        bookingNotifications: settings?.bookingNotifications ?? true,
        enquiryNotifications: settings?.enquiryNotifications ?? true,
        eventNotifications: settings?.eventNotifications ?? true,
        followupNotifications: settings?.followupNotifications ?? true,
        emailNotifications: settings?.emailNotifications ?? true,
      }}
    />
  );
}
