import { connection } from "next/server";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminContactUs } from "@/components/admin/admin-contact-us";
import { enquiryStatuses } from "@/lib/enquiry-constants";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parsePage(value: string | undefined) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

export default function AdminContactUsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <AdminPermissionBoundary permission="enquiries.view">
      <AdminContactUsContent searchParams={searchParams} />
    </AdminPermissionBoundary>
  );
}

async function AdminContactUsContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  const params = await searchParams;
  const query = firstValue(params.q)?.trim().slice(0, 120) ?? "";
  const statusValue = firstValue(params.status);
  const status = enquiryStatuses.find((value) => value === statusValue) ?? "";
  const pageSize = 25;
  const requestedPage = parsePage(firstValue(params.page));
  const where = {
    deletedAt: null,
    enquiryType: "CONTACT",
    ...(status ? { status } : {}),
    ...(query
      ? {
          OR: [
            { enquiryNumber: { contains: query, mode: "insensitive" as const } },
            { customerName: { contains: query, mode: "insensitive" as const } },
            { customerEmail: { contains: query, mode: "insensitive" as const } },
            { customerPhone: { contains: query, mode: "insensitive" as const } },
            { subject: { contains: query, mode: "insensitive" as const } },
            { description: { contains: query, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const prisma = getPrisma();
  const total = await prisma.enquiry.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const contacts = await prisma.enquiry.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      enquiryNumber: true,
      customerName: true,
      customerEmail: true,
      customerPhone: true,
      subject: true,
      description: true,
      status: true,
      createdAt: true,
    },
  });

  return (
    <AdminContactUs
      contacts={contacts.map((contact) => ({
        ...contact,
        createdAt: contact.createdAt.toISOString(),
      }))}
      filters={{ q: query, status, page }}
      pageCount={pageCount}
      total={total}
    />
  );
}
