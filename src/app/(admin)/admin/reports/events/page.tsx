import { connection } from "next/server";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminReportPage } from "@/components/admin/admin-report-page";
import { eventStatuses } from "@/lib/event-constants";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function validDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? date
    : null;
}

function titleCase(value: string) {
  return value.toLowerCase().split("_").map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
}

export default function EventReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AdminPermissionBoundary permission="events.view">
      <EventReportContent searchParams={searchParams} />
    </AdminPermissionBoundary>
  );
}

async function EventReportContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const from = validDate(firstValue(params.from));
  const to = validDate(firstValue(params.to));
  const statusValue = firstValue(params.status);
  const status = eventStatuses.find((value) => value === statusValue);
  const categoryId = firstValue(params.category)?.slice(0, 128) ?? "";
  const toExclusive = to ? new Date(to.getTime() + 24 * 60 * 60 * 1000) : null;
  const where = {
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...((from || toExclusive)
      ? { eventDate: { ...(from ? { gte: from } : {}), ...(toExclusive ? { lt: toExclusive } : {}) } }
      : {}),
  };
  const prisma = getPrisma();
  const [rows, categories, confirmed, completed] = await Promise.all([
    prisma.event.findMany({
      where,
      orderBy: [{ eventDate: "asc" }, { startTime: "asc" }, { id: "asc" }],
      take: 500,
      select: {
        id: true,
        eventNumber: true,
        name: true,
        eventDate: true,
        startTime: true,
        endTime: true,
        venue: true,
        expectedGuests: true,
        status: true,
        category: { select: { id: true, name: true } },
        customerName: true,
        coordinator: { select: { name: true } },
      },
    }),
    prisma.eventCategory.findMany({
      where: { isActive: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true },
    }),
    prisma.event.count({ where: { ...where, status: "CONFIRMED" } }),
    prisma.event.count({ where: { ...where, status: "COMPLETED" } }),
  ]);

  const totalGuests = rows.reduce((sum, row) => sum + row.expectedGuests, 0);
  const reportRows = rows.map((row) => ({
    id: row.id,
    number: row.eventNumber,
    name: row.name,
    category: row.category.name,
    date: row.eventDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    time: `${row.startTime}–${row.endTime}`,
    venue: row.venue,
    customer: row.customerName,
    guests: row.expectedGuests,
    coordinator: row.coordinator?.name || "Unassigned",
    status: titleCase(row.status),
  }));

  return (
    <AdminReportPage
      title="Event Report"
      description="Review scheduled events, venues, guests, coordinators, and event status."
      metrics={[
        { label: "Total events", value: rows.length },
        { label: "Expected guests", value: totalGuests },
        { label: "Confirmed", value: confirmed },
        { label: "Completed", value: completed },
      ]}
      rows={reportRows}
      columns={[
        { key: "number", label: "Event" },
        { key: "name", label: "Name" },
        { key: "category", label: "Category" },
        { key: "date", label: "Date" },
        { key: "time", label: "Time" },
        { key: "venue", label: "Venue" },
        { key: "customer", label: "Customer" },
        { key: "guests", label: "Guests" },
        { key: "coordinator", label: "Coordinator" },
        { key: "status", label: "Status" },
      ]}
      filters={{
        from: firstValue(params.from) ?? "",
        to: firstValue(params.to) ?? "",
        status: status ?? "",
        category: categoryId,
      }}
      filterOptions={[
        { key: "status", label: "Status", options: eventStatuses.map((value) => ({ value, label: titleCase(value) })) },
        { key: "category", label: "Category", options: categories.map((category) => ({ value: category.id, label: category.name })) },
      ]}
      countLabel="events"
    />
  );
}
