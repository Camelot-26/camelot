"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminEnquiryDeleteButton } from "@/components/admin/admin-enquiry-delete-button";
import { AdminHorizontalTableScroll } from "@/components/admin/admin-horizontal-table-scroll";

export type PrivateEventEnquiryRow = {
  id: string;
  enquiryNumber: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  subject: string;
  eventName: string;
  categoryName: string;
  preferredDate: string;
  expectedGuests: number;
  status: string;
  createdAt: string;
  details: string;
};

export function AdminPrivateEventEnquiries({
  requests,
  canDelete,
}: {
  requests: PrivateEventEnquiryRow[];
  canDelete: boolean;
}) {
  const [viewing, setViewing] = useState<PrivateEventEnquiryRow | null>(null);

  return <>
    <AdminHorizontalTableScroll className="admin-private-events-scroll" label="Private event submissions">
      <table className="admin-directory-table admin-private-events-table">
        <thead><tr><th>Enquiry</th><th>Guest</th><th>Event</th><th>Preferred date</th><th>Guests</th><th>Status</th><th>Received</th><th>Action</th></tr></thead>
        <tbody>{requests.map((request) => <tr key={request.id}>
          <td>{request.enquiryNumber}</td>
          <td>{request.customerName}<span className="admin-enquiry-cell-subtitle">{request.customerEmail || request.customerPhone || "No contact details"}</span></td>
          <td>{request.eventName || request.subject}<span className="admin-enquiry-cell-subtitle">{request.categoryName}</span></td>
          <td>{request.preferredDate}</td>
          <td>{request.expectedGuests}</td>
          <td>{request.status.replaceAll("_", " ")}</td>
          <td>{new Date(request.createdAt).toLocaleDateString()}</td>
          <td className="admin-private-event-actions">
            <button aria-label={`View details for ${request.enquiryNumber}`} className="admin-directory-action admin-contact-icon-action" onClick={() => setViewing(request)} title="View details" type="button"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg></button>
            <Link aria-label={`Manage ${request.enquiryNumber}`} className="admin-directory-action admin-contact-icon-action" href={`/admin/enquiries?q=${encodeURIComponent(request.enquiryNumber)}`} title="Open in Enquiries"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6" /></svg></Link>
            {canDelete && <AdminEnquiryDeleteButton id={request.id} reference={`private event enquiry ${request.enquiryNumber}`} />}
          </td>
        </tr>)}</tbody>
      </table>
    </AdminHorizontalTableScroll>
    {viewing && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewing(null); }}>
      <section aria-labelledby="private-event-details-title" aria-modal="true" className="admin-modal admin-user-view-modal" role="dialog">
        <div className="admin-modal-heading"><div><p className="eyebrow">Private Event Enquiry · {viewing.enquiryNumber}</p><h2 id="private-event-details-title">{viewing.eventName || viewing.subject}</h2></div><button aria-label="Close private event details" className="admin-modal-close" onClick={() => setViewing(null)} type="button">×</button></div>
        <dl className="admin-booking-details">
          <div><dt>Name</dt><dd>{viewing.customerName}</dd></div>
          <div><dt>Email</dt><dd>{viewing.customerEmail || "Not provided"}</dd></div>
          <div><dt>Phone</dt><dd>{viewing.customerPhone || "Not provided"}</dd></div>
          <div><dt>Status</dt><dd>{viewing.status.replaceAll("_", " ")}</dd></div>
          <div><dt>Received</dt><dd>{new Date(viewing.createdAt).toLocaleString()}</dd></div>
          <div><dt>Event request</dt><dd>{viewing.details}</dd></div>
        </dl>
        <div className="admin-modal-actions"><Link className="admin-directory-action" href={`/admin/enquiries?q=${encodeURIComponent(viewing.enquiryNumber)}`}>Manage enquiry</Link><button className="admin-modal-cancel" onClick={() => setViewing(null)} type="button">Close</button></div>
      </section>
    </div>}
  </>;
}
