import { AdminMarketing } from "@/components/admin/admin-marketing";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

export default function AdminSubscribersPage() {
  return (
    <AdminPermissionBoundary permission="marketing.view">
      <SubscribersContent />
    </AdminPermissionBoundary>
  );
}

async function SubscribersContent() {
  const subscribers = await getPrisma().marketingSubscriber.findMany({ orderBy: [{ createdAt: "desc" }] });
  return <AdminMarketing kind="subscribers" items={subscribers.map((subscriber) => ({ id: subscriber.id, name: subscriber.name, email: subscriber.email, phone: subscriber.phone, source: subscriber.source, isSubscribed: subscriber.isSubscribed }))} />;
}
