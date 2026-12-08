import { AdminMarketing } from "@/components/admin/admin-marketing";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

export default function AdminAnnouncementsPage() {
  return (
    <AdminPermissionBoundary permission="marketing.view">
      <AnnouncementsContent />
    </AdminPermissionBoundary>
  );
}

async function AnnouncementsContent() {
  const announcements = await getPrisma().marketingAnnouncement.findMany({ orderBy: [{ createdAt: "desc" }] });
  return <AdminMarketing kind="announcements" items={announcements.map((announcement) => ({ id: announcement.id, title: announcement.title, content: announcement.content, isPublished: announcement.isPublished, publishedAt: announcement.publishedAt?.toISOString() ?? null }))} />;
}
