import Link from "next/link";
import { connection } from "next/server";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminEnquiryDeleteButton } from "@/components/admin/admin-enquiry-delete-button";
import { AdminHorizontalTableScroll } from "@/components/admin/admin-horizontal-table-scroll";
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
      {requests.length ? <AdminHorizontalTableScroll className="admin-private-events-scroll" label="Private event submissions"><table className="admin-directory-table admin-private-events-table">
        <thead><tr><th>Enquiry</th><th>Guest</th><th>Event</th><th>Preferred date</th><th>Guests</th><th>Status</th><th>Received</th><th>Action</th></tr></thead>
        <tbody>{requests.map((request) => <tr key={request.id}>
          <td>{request.enquiryNumber}</td>
          <td>{request.customerName}<span className="admin-enquiry-cell-subtitle">{request.customerEmail || request.customerPhone || "No contact details"}</span></td>
          <td>{request.details?.eventName || request.subject}<span className="admin-enquiry-cell-subtitle">{request.details?.categoryName}</span></td>
          <td>{request.preferredEventDate?.toISOString().slice(0, 10) || request.details?.preferredDate || "—"}</td>
          <td>{request.eventExpectedGuests ?? request.details?.expectedGuests ?? "—"}</td>
          <td>{request.status.replaceAll("_", " ")}</td>
          <td>{request.createdAt.toLocaleDateString()}</td>
          <td><details><summary>View details</summary><dl className="admin-booking-details"><dt>Name</dt><dd>{request.customerName}</dd><dt>Email</dt><dd>{request.customerEmail || "Not provided"}</dd><dt>Phone</dt><dd>{request.customerPhone || "Not provided"}</dd><dt>Status</dt><dd>{request.status.replaceAll("_", " ")}</dd><dt>Received</dt><dd>{request.createdAt.toLocaleString()}</dd></dl>{request.details && <pre style={{ whiteSpace: "pre-wrap" }}>{formatCustomerEventRequest(request.details)}</pre>}</details><Link className="admin-directory-action" href={`/admin/enquiries?q=${encodeURIComponent(request.enquiryNumber)}`}>Manage</Link>{canDelete && <AdminEnquiryDeleteButton id={request.id} reference={`private event enquiry ${request.enquiryNumber}`} />}</td>
        </tr>)}</tbody>
      </table></AdminHorizontalTableScroll> : <div className="admin-directory-empty"><h2>No private event enquiries</h2><p>New submissions from the Private Events form will appear here.</p></div>}
      <p style={{ margin: "1rem" }}>Open a record in Enquiries to read full requirements and respond to the guest.</p>
    </section>
  </section>;
}
