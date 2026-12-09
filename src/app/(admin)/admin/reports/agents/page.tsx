import { connection } from "next/server";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminReportPage } from "@/components/admin/admin-report-page";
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

export default function AgentReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AdminPermissionBoundary permission="users.view">
      <AgentReportContent searchParams={searchParams} />
    </AdminPermissionBoundary>
  );
}

async function AgentReportContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const from = validDate(firstValue(params.from));
  const to = validDate(firstValue(params.to));
  const agentId = firstValue(params.agent)?.slice(0, 128) ?? "";
  const toExclusive = to ? new Date(to.getTime() + 24 * 60 * 60 * 1000) : null;
  const dateFilter = (from || toExclusive)
    ? { ...(from ? { gte: from } : {}), ...(toExclusive ? { lt: toExclusive } : {}) }
    : null;

  const prisma = getPrisma();
  const [agents, bookingGroups, enquiryGroups, eventGroups] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: "agent",
        banned: false,
        ...(agentId ? { id: agentId } : {}),
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, phone: true, createdAt: true },
    }),
    prisma.booking.groupBy({
      by: ["assignedAgentId"],
      where: { deletedAt: null, ...(dateFilter ? { createdAt: dateFilter } : {}) },
      _count: { id: true },
    }),
    prisma.enquiry.groupBy({
      by: ["assignedAgentId"],
      where: { deletedAt: null, ...(dateFilter ? { createdAt: dateFilter } : {}) },
      _count: { id: true },
    }),
    prisma.event.groupBy({
      by: ["assignedAgentId"],
      where: { deletedAt: null, ...(dateFilter ? { createdAt: dateFilter } : {}) },
      _count: { id: true },
    }),
  ]);
  const allAgents = await prisma.user.findMany({
    where: { role: "agent", banned: false },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const countFor = (groups: { assignedAgentId: string | null; _count: { id: number } }[], id: string) =>
    groups.find((group) => group.assignedAgentId === id)?._count.id ?? 0;
  const reportRows = agents.map((agent) => ({
    id: agent.id,
    agent: agent.name,
    email: agent.email,
    phone: agent.phone || "—",
    bookings: countFor(bookingGroups, agent.id),
    enquiries: countFor(enquiryGroups, agent.id),
    events: countFor(eventGroups, agent.id),
    joined: agent.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
  }));
  const totals = reportRows.reduce(
    (sum, row) => ({
      bookings: sum.bookings + Number(row.bookings),
      enquiries: sum.enquiries + Number(row.enquiries),
      events: sum.events + Number(row.events),
    }),
    { bookings: 0, enquiries: 0, events: 0 },
  );

  return (
    <AdminReportPage
      title="Agent Report"
      description="Review active agents and their assigned bookings, enquiries, and events."
      metrics={[
        { label: "Active agents", value: agents.length },
        { label: "Assigned bookings", value: totals.bookings },
        { label: "Assigned enquiries", value: totals.enquiries },
        { label: "Assigned events", value: totals.events },
      ]}
      rows={reportRows}
      columns={[
        { key: "agent", label: "Agent" },
        { key: "email", label: "Email" },
        { key: "phone", label: "Phone" },
        { key: "bookings", label: "Bookings" },
        { key: "enquiries", label: "Enquiries" },
        { key: "events", label: "Events" },
        { key: "joined", label: "Joined" },
      ]}
      filters={{
        from: firstValue(params.from) ?? "",
        to: firstValue(params.to) ?? "",
        agent: agentId,
      }}
      filterOptions={[
        { key: "agent", label: "Agent", options: allAgents.map((agent) => ({ value: agent.id, label: agent.name })) },
      ]}
      countLabel="agents"
    />
  );
}
