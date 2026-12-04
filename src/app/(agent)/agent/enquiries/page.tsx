import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { AgentEnquiries } from "@/components/agent/agent-enquiries";
import { CustomerEnquiryLoading } from "@/components/customer/customer-enquiry-loading";
import {
  enquiryStatuses,
  enquiryTypeLabel,
} from "@/lib/enquiry-constants";
import { getActiveAgentEnquiryUser } from "@/lib/agent-enquiries";
import { formatCustomerEventRequest, parseCustomerEventRequest } from "@/lib/customer-event-requests";
import { getPrisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function statusLabel(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

export default function AgentEnquiriesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<CustomerEnquiryLoading message="Loading assigned enquiries…" />}>
      <AgentEnquiriesContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AgentEnquiriesContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  const agent = await getActiveAgentEnquiryUser();
  if (!agent) redirect("/login?role=agent");

  const params = await searchParams;
  const query = firstValue(params.q)?.trim().slice(0, 120) ?? "";
  const statusValue = firstValue(params.status);
  const status = enquiryStatuses.find((value) => value === statusValue);
  const where: Prisma.EnquiryWhereInput = {
    assignedAgentId: agent.id,
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(query
      ? {
          OR: [
            { enquiryNumber: { contains: query, mode: "insensitive" } },
            { customerName: { contains: query, mode: "insensitive" } },
            { customerEmail: { contains: query, mode: "insensitive" } },
            { customerPhone: { contains: query, mode: "insensitive" } },
            { subject: { contains: query, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const prisma = getPrisma();
  const [total, enquiries] = await Promise.all([
    prisma.enquiry.count({ where }),
    prisma.enquiry.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      take: 100,
      select: {
        id: true,
        enquiryNumber: true,
        customerId: true,
        customerName: true,
        customerEmail: true,
        customerPhone: true,
        subject: true,
        enquiryType: true,
        description: true,
        internalNotes: true,
        status: true,
        priority: true,
        createdAt: true,
        updatedAt: true,
        activities: {
          where: { activityType: { in: ["CUSTOMER_MESSAGE", "ADMIN_RESPONSE"] } },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: {
            id: true,
            activityType: true,
            description: true,
            createdAt: true,
            createdBy: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  const statusOptions = enquiryStatuses.map((value) => ({
    value,
    label: statusLabel(value),
  }));
  const rows = enquiries.map((enquiry) => {
    const eventRequest = parseCustomerEventRequest(enquiry.description);
    return {
      ...enquiry,
      customerLinked: enquiry.customerId !== null,
      enquiryTypeLabel: enquiryTypeLabel(enquiry.enquiryType),
      description: eventRequest
        ? formatCustomerEventRequest(eventRequest)
        : enquiry.description,
      createdAt: enquiry.createdAt.toISOString(),
      updatedAt: enquiry.updatedAt.toISOString(),
      activities: enquiry.activities.map((activity) => ({
        ...activity,
        createdAt: activity.createdAt.toISOString(),
      })),
    };
  });

  return (
    <AgentEnquiries
      enquiries={rows}
      filters={{ q: query, status: status ?? "" }}
      statusOptions={statusOptions}
      total={total}
    />
  );
}
