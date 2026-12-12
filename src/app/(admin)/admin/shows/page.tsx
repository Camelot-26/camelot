import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminShows, type ShowRow } from "@/components/admin/admin-shows";
import { getPrisma } from "@/lib/prisma";
import { formatPhone } from "@/lib/rewards";
import { saleState } from "@/lib/shows";
import { VENUE_TIME_ZONE } from "@/lib/tonight";

export const instant = false;

export default function AdminShowsPage() {
  return (
    <AdminPermissionBoundary permission="events.view">
      <ShowsContent />
    </AdminPermissionBoundary>
  );
}

/** Formats a date as the value of a datetime-local input, in venue time. */
function localInput(value: Date | null) {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: VENUE_TIME_ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(value);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
function when(value: Date) {
  return value.toLocaleString("en-US", { timeZone: VENUE_TIME_ZONE, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function oneWeekAgo() {
  return new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
}

async function ShowsContent() {
  const prisma = getPrisma();
  const recent = oneWeekAgo();
  const shows = await prisma.show.findMany({
    where: { startsAt: { gte: recent } },
    orderBy: { startsAt: "asc" },
    include: { requests: { orderBy: { createdAt: "asc" } } },
    take: 100,
  });
  const guestIds = [...new Set(shows.flatMap((show) => show.requests.map((request) => request.guestId)))];
  const guests = await prisma.guest.findMany({ where: { id: { in: guestIds } }, select: { id: true, name: true, phone: true, visitCount: true } });
  const guestById = new Map(guests.map((guest) => [guest.id, guest]));

  const rows: ShowRow[] = shows.map((show) => {
    const taken = show.requests.filter((request) => request.status !== "DECLINED").reduce((sum, request) => sum + request.partySize, 0);
    return {
      id: show.id,
      title: show.title,
      category: show.category,
      description: show.description,
      when: when(show.startsAt),
      startsAt: localInput(show.startsAt),
      presaleAt: localInput(show.presaleAt),
      onSaleAt: localInput(show.onSaleAt),
      priceNote: show.priceNote,
      image: show.image,
      capacity: show.capacity,
      status: show.status,
      seatsTaken: taken,
      sale: show.status === "PUBLISHED" ? saleState(show, taken) : null,
      requests: show.requests.map((request) => {
        const guest = guestById.get(request.guestId);
        return {
          id: request.id,
          name: guest?.name ?? "Guest",
          phone: guest ? formatPhone(guest.phone) : "",
          visits: guest?.visitCount ?? 0,
          partySize: request.partySize,
          isMember: request.isMember,
          status: request.status,
          notes: request.notes,
        };
      }),
    };
  });
  return <AdminShows shows={rows} />;
}
