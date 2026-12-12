import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminFeedback } from "@/components/admin/admin-feedback";
import { getPrisma } from "@/lib/prisma";
import { formatPhone } from "@/lib/rewards";
import { VENUE_TIME_ZONE } from "@/lib/tonight";

export const instant = false;

export default function AdminFeedbackPage() {
  return (
    <AdminPermissionBoundary permission="marketing.view">
      <FeedbackContent />
    </AdminPermissionBoundary>
  );
}

function thirtyDaysAgo() {
  return new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
}

async function FeedbackContent() {
  const prisma = getPrisma();
  const since = thirtyDaysAgo();
  const [items, stats] = await Promise.all([
    prisma.guestFeedback.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.guestFeedback.aggregate({ where: { createdAt: { gte: since } }, _avg: { rating: true }, _count: true }),
  ]);
  const guests = await prisma.guest.findMany({
    where: { id: { in: items.map((item) => item.guestId).filter((id): id is string => Boolean(id)) } },
    select: { id: true, name: true, phone: true, visitCount: true },
  });
  const guestById = new Map(guests.map((guest) => [guest.id, guest]));
  return (
    <AdminFeedback
      average={stats._avg.rating ?? null}
      count={stats._count}
      items={items.map((item) => {
        const guest = item.guestId ? guestById.get(item.guestId) : undefined;
        return {
          id: item.id,
          rating: item.rating,
          comment: item.comment,
          when: item.createdAt.toLocaleString("en-US", { timeZone: VENUE_TIME_ZONE, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
          guest: guest ? `${guest.name ?? "Guest"} · ${formatPhone(guest.phone)} · ${guest.visitCount} ${guest.visitCount === 1 ? "visit" : "visits"}` : "Anonymous",
          status: item.status,
          handled: item.handledByName ? `${item.handledByName}: ${item.handledNote ?? ""}` : null,
        };
      })}
    />
  );
}
