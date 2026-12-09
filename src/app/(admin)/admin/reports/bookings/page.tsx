import { connection } from "next/server";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminReportPage } from "@/components/admin/admin-report-page";
import { bookingStatuses, bookingTypes } from "@/lib/booking-constants";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function validDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

function titleCase(value: string) {
  return value.toLowerCase().split("_").map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
}

export default function BookingReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AdminPermissionBoundary permission="bookings.view">
      <BookingReportContent searchParams={searchParams} />
    </AdminPermissionBoundary>
  );
}

async function BookingReportContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const from = validDate(firstValue(params.from));
  const to = validDate(firstValue(params.to));
  const statusValue = firstValue(params.status);
  const status = bookingStatuses.find((value) => value === statusValue);
  const type = bookingTypes.find((value) => value === firstValue(params.type));
  const agentId = firstValue(params.agent)?.slice(0, 128) ?? "";
  const toExclusive = to ? new Date(to.getTime() + 24 * 60 * 60 * 1000) : null;
  const where = {
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(type ? { bookingType: type } : {}),
    ...(agentId ? { assignedAgentId: agentId } : {}),
    ...((from || toExclusive)
      ? { bookingDate: { ...(from ? { gte: from } : {}), ...(toExclusive ? { lt: toExclusive } : {}) } }
      : {}),
  };
  const prisma = getPrisma();
  const [rows, agents, confirmed, cancelled, partySize] = await Promise.all([
    prisma.booking.findMany({
      where,
      orderBy: [{ bookingDate: "asc" }, { bookingTime: "asc" }, { id: "asc" }],
      take: 500,
      select: {
        id: true,
        bookingNumber: true,
        bookingType: true,
        bookingDate: true,
        bookingTime: true,
        adults: true,
        children: true,
        status: true,
        occasion: true,
        customer: { select: { name: true, phone: true, email: true } },
        assignedAgent: { select: { name: true } },
      },
    }),
    prisma.user.findMany({
      where: { role: "agent", banned: false },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.booking.count({ where: { ...where, status: "CONFIRMED" } }),
    prisma.booking.count({ where: { ...where, status: "CANCELLED" } }),
    prisma.booking.aggregate({ where, _sum: { adults: true, children: true } }),
  ]);
  const totalGuests = (partySize._sum.adults ?? 0) + (partySize._sum.children ?? 0);
  const reportRows = rows.map((row) => ({
    id: row.id,
    number: row.bookingNumber,
    customer: row.customer.name,
    contact: row.customer.phone || row.customer.email,
    type: row.bookingType,
    date: row.bookingDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    time: row.bookingTime,
    party: row.adults + row.children,
    occasion: row.occasion || "—",
    agent: row.assignedAgent?.name || "Unassigned",
    status: titleCase(row.status),
  }));

  return (
    <AdminReportPage
      title="Booking Report"
      description="Review reservation volume, party sizes, status, type, and agent assignments."
      metrics={[
        { label: "Total bookings", value: rows.length },
        { label: "Total guests", value: totalGuests },
        { label: "Confirmed", value: confirmed },
        { label: "Cancelled", value: cancelled },
      ]}
      rows={reportRows}
      columns={[
        { key: "number", label: "Booking" },
        { key: "customer", label: "Customer" },
        { key: "contact", label: "Contact" },
        { key: "type", label: "Type" },
        { key: "date", label: "Date" },
        { key: "time", label: "Time" },
        { key: "party", label: "Party" },
        { key: "occasion", label: "Occasion" },
        { key: "agent", label: "Agent" },
        { key: "status", label: "Status" },
      ]}
      filters={{
        from: firstValue(params.from) ?? "",
        to: firstValue(params.to) ?? "",
        status: status ?? "",
        type: type ?? "",
        agent: agentId,
      }}
      filterOptions={[
        { key: "status", label: "Status", options: bookingStatuses.map((value) => ({ value, label: titleCase(value) })) },
        { key: "type", label: "Type", options: bookingTypes.map((value) => ({ value, label: value })) },
        { key: "agent", label: "Agent", options: agents.map((agent) => ({ value: agent.id, label: agent.name })) },
      ]}
      countLabel="bookings"
    />
  );
}
