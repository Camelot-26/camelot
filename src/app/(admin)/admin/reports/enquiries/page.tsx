import { connection } from "next/server";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminReportPage } from "@/components/admin/admin-report-page";
import { enquiryStatuses, enquirySources, enquiryPriorities } from "@/lib/enquiry-constants";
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

export default function EnquiryReportPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AdminPermissionBoundary permission="enquiries.view">
      <EnquiryReportContent searchParams={searchParams} />
    </AdminPermissionBoundary>
  );
}

async function EnquiryReportContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const from = validDate(firstValue(params.from));
  const to = validDate(firstValue(params.to));
  const statusValue = firstValue(params.status);
  const status = enquiryStatuses.find((value) => value === statusValue);
  const priorityValue = firstValue(params.priority);
  const priority = enquiryPriorities.find((value) => value === priorityValue);
  const source = firstValue(params.source)?.trim().slice(0, 100) ?? "";
  const toExclusive = to ? new Date(to.getTime() + 24 * 60 * 60 * 1000) : null;
  const where = {
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
    ...(source ? { source } : {}),
    ...((from || toExclusive)
      ? { createdAt: { ...(from ? { gte: from } : {}), ...(toExclusive ? { lt: toExclusive } : {}) } }
      : {}),
  };
  const prisma = getPrisma();
  const [rows, converted, open, overdue] = await Promise.all([
    prisma.enquiry.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 500,
      select: {
        id: true,
        enquiryNumber: true,
        customerName: true,
        customerEmail: true,
        customerPhone: true,
        subject: true,
        enquiryType: true,
        source: true,
        priority: true,
        status: true,
        nextFollowUpAt: true,
        createdAt: true,
        assignedAgent: { select: { name: true } },
      },
    }),
    prisma.enquiry.count({ where: { ...where, status: "CONVERTED" } }),
    prisma.enquiry.count({ where: { ...where, status: { in: ["NEW", "OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "FOLLOW_UP_REQUIRED"] } } }),
    prisma.enquiry.count({ where: { ...where, nextFollowUpAt: { lt: new Date() } } }),
  ]);

  const reportRows = rows.map((row) => ({
    id: row.id,
    number: row.enquiryNumber,
    customer: row.customerName,
    contact: row.customerEmail || row.customerPhone || "—",
    subject: row.subject,
    type: titleCase(row.enquiryType),
    source: row.source,
    priority: titleCase(row.priority),
    status: titleCase(row.status),
    agent: row.assignedAgent?.name || "Unassigned",
    created: row.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
  }));

  return (
    <AdminReportPage
      title="Enquiry Report"
      description="Review enquiry volume, status, ownership, and follow-up activity."
      metrics={[
        { label: "Total enquiries", value: rows.length },
        { label: "Converted", value: converted },
        { label: "Open enquiries", value: open },
        { label: "Overdue follow-ups", value: overdue },
      ]}
      rows={reportRows}
      columns={[
        { key: "number", label: "Enquiry" },
        { key: "customer", label: "Customer" },
        { key: "contact", label: "Contact" },
        { key: "subject", label: "Subject" },
        { key: "type", label: "Type" },
        { key: "source", label: "Source" },
        { key: "priority", label: "Priority" },
        { key: "status", label: "Status" },
        { key: "agent", label: "Agent" },
        { key: "created", label: "Created" },
      ]}
      filters={{
        from: firstValue(params.from) ?? "",
        to: firstValue(params.to) ?? "",
        status: status ?? "",
        priority: priority ?? "",
        source,
      }}
      filterOptions={[
        { key: "status", label: "Status", options: enquiryStatuses.map((value) => ({ value, label: titleCase(value) })) },
        { key: "priority", label: "Priority", options: enquiryPriorities.map((value) => ({ value, label: titleCase(value) })) },
        { key: "source", label: "Source", options: enquirySources.map((value) => ({ value, label: value })) },
      ]}
      countLabel="enquiries"
    />
  );
}
