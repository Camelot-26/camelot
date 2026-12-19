import { connection } from "next/server";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminPrivateEventEnquiries } from "@/components/admin/admin-private-event-enquiries";
import { formatCustomerEventRequest, parseCustomerEventRequest } from "@/lib/customer-event-requests";
import { privateEventEnquiryTypes, privateEventRequestKind } from "@/lib/private-event-constants";
import { getPrisma } from "@/lib/prisma";
import { adminCan } from "@/lib/authorization";

export const instant = false;

export default function AdminPrivateEventsPage() {
  return <AdminPermissionBoundary permission="enquiries.view"><PrivateEventsContent /></AdminPermissionBoundary>;
}

async function PrivateEventsContent() {
  await connection();
  const enquiries = await getPrisma().enquiry.findMany({
    where: {
      deletedAt: null,
      enquiryType: { in: privateEventEnquiryTypes },
      description: { startsWith: "CAMELOT_CUSTOMER_EVENT_REQUEST_V1\n" },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 200,
    select: { id: true, enquiryNumber: true, customerName: true, customerEmail: true, customerPhone: true, subject: true, enquiryType: true, description: true, status: true, preferredEventDate: true, eventExpectedGuests: true, createdAt: true },
  });
  const requests = enquiries.map((enquiry) => ({ ...enquiry, details: parseCustomerEventRequest(enquiry.description) }))
    .filter((enquiry) => enquiry.details?.requestKind === privateEventRequestKind);
  const [canDelete] = await adminCan("enquiries.manage");

  return <section className="admin-enquiries-page">
    <header className="admin-enquiries-header"><div><p className="eyebrow">Operations</p><h1>Private Event Enquiries</h1><p>Review requests submitted through the Private Events form.</p></div></header>
    <section aria-label="Private event submissions" className="admin-enquiries-panel">
      {requests.length ? <AdminPrivateEventEnquiries canDelete={canDelete} requests={requests.map((request) => ({
        id: request.id,
        enquiryNumber: request.enquiryNumber,
        customerName: request.customerName,
        customerEmail: request.customerEmail,
        customerPhone: request.customerPhone,
        subject: request.subject,
        eventName: request.details?.eventName ?? "",
        categoryName: request.details?.categoryName ?? request.enquiryType,
        preferredDate: request.preferredEventDate?.toISOString().slice(0, 10) || request.details?.preferredDate || "—",
        expectedGuests: request.eventExpectedGuests ?? request.details?.expectedGuests ?? 0,
        status: request.status,
        createdAt: request.createdAt.toISOString(),
        details: request.details ? formatCustomerEventRequest(request.details) : request.description,
      }))} /> : <div className="admin-directory-empty"><h2>No private event enquiries</h2><p>New submissions from the Private Events form will appear here.</p></div>}
      <p style={{ margin: "1rem" }}>Open a record in Enquiries to read full requirements and respond to the guest.</p>
    </section>
  </section>;
}
