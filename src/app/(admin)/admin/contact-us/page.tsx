import { connection } from "next/server";
import { AdminContactUs } from "@/components/admin/admin-contact-us";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { enquiryStatuses, generalEnquiryTypes } from "@/lib/enquiry-constants";
import { getPrisma } from "@/lib/prisma";
import { adminCan } from "@/lib/authorization";

export const instant = false;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
const pageNumber = (value: string | undefined) => {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : 1;
};

export default function AdminContactUsPage({ searchParams }: { searchParams: SearchParams }) {
  return <AdminPermissionBoundary permission="enquiries.view"><ContactContent searchParams={searchParams} /></AdminPermissionBoundary>;
}

async function ContactContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const q = first(params.q)?.trim().slice(0, 120) ?? "";
  const statusValue = first(params.status) ?? "";
  const status = enquiryStatuses.find((value) => value === statusValue) ?? "";
  const requestedPage = pageNumber(first(params.page));
  const where = {
    deletedAt: null,
    enquiryType: { in: ["CONTACT", ...generalEnquiryTypes.map((type) => type.value)] },
    ...(status ? { status } : {}),
    ...(q ? { OR: [
      { enquiryNumber: { contains: q, mode: "insensitive" as const } },
      { customerName: { contains: q, mode: "insensitive" as const } },
      { customerEmail: { contains: q, mode: "insensitive" as const } },
      { customerPhone: { contains: q, mode: "insensitive" as const } },
      { subject: { contains: q, mode: "insensitive" as const } },
      { description: { contains: q, mode: "insensitive" as const } },
    ] } : {}),
  };
  const prisma = getPrisma();
  const pageSize = 25;
  const [total, rows] = await Promise.all([
    prisma.enquiry.count({ where }),
    prisma.enquiry.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (requestedPage - 1) * pageSize, take: pageSize,
      select: { id: true, enquiryNumber: true, customerName: true, customerEmail: true, customerPhone: true, subject: true, description: true, enquiryType: true, status: true, createdAt: true },
    }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const [canDelete] = await adminCan("enquiries.manage");
  return <AdminContactUs contacts={rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }))} filters={{ q, status, page }} pageCount={pageCount} total={total} canDelete={canDelete} />;
}
