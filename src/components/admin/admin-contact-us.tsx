"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  enquiryStatuses,
  enquiryTypeLabel,
  type EnquiryStatusValue,
} from "@/lib/enquiry-constants";
import { AdminEnquiryDeleteButton } from "@/components/admin/admin-enquiry-delete-button";

type ContactUsSubmission = {
  id: string;
  enquiryNumber: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  subject: string;
  description: string;
  enquiryType: string;
  status: EnquiryStatusValue;
  createdAt: string;
};

export function AdminContactUs({
  contacts,
  filters,
  pageCount,
  total,
  canDelete,
}: {
  contacts: ContactUsSubmission[];
  filters: { q: string; status: string; page: number };
  pageCount: number;
  total: number;
  canDelete: boolean;
}) {
  const [viewing, setViewing] = useState<ContactUsSubmission | null>(null);
  const tableScroller = useRef<HTMLDivElement>(null);
  const [scrollPosition, setScrollPosition] = useState(0);
  const [maxScroll, setMaxScroll] = useState(0);

  useEffect(() => {
    const element = tableScroller.current;
    if (!element) return;
    const updateMax = () => setMaxScroll(Math.max(0, element.scrollWidth - element.clientWidth));
    updateMax();
    const observer = new ResizeObserver(updateMax);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [contacts.length]);
  function pageHref(page: number) {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.status) params.set("status", filters.status);
    params.set("page", String(page));
    return `/admin/contact-us?${params.toString()}`;
  }

  return (
    <section className="admin-enquiries-page">
      <header className="admin-enquiries-header">
        <div>
          <p className="eyebrow">Operations</p>
          <h1>Contact Us</h1>
          <p>Review and process messages submitted through the Contact Us form.</p>
        </div>
      </header>

      <section aria-label="Contact Us submissions" className="admin-enquiries-panel">
        <form action="/admin/contact-us" className="admin-enquiries-filters">
          <label className="admin-directory-search">
            <span className="sr-only">Search Contact Us messages</span>
            <span aria-hidden="true">⌕</span>
            <input
              defaultValue={filters.q}
              maxLength={120}
              name="q"
              placeholder="Search name, email, phone, subject or message"
              type="search"
            />
          </label>
          <label>
            <span className="sr-only">Filter by status</span>
            <select defaultValue={filters.status} name="status">
              <option value="">All statuses</option>
              {enquiryStatuses.map((status) => (
                <option key={status} value={status}>
                  {status.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <button className="admin-booking-filter-submit" type="submit">
            Search
          </button>
          <span className="admin-directory-count">
            {total} {total === 1 ? "message" : "messages"}
          </span>
        </form>

        {contacts.length ? (
          <>
          <div aria-label="Contact Us submissions table; scroll horizontally to see all columns" className="admin-directory-table-wrap admin-contact-us-table-wrap" onScroll={(event) => setScrollPosition(event.currentTarget.scrollLeft)} ref={tableScroller} role="region" tabIndex={0}>
            <table className="admin-directory-table admin-contact-us-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email / Phone</th>
                  <th scope="col">Category</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Message</th>
                  <th scope="col">Status</th>
                  <th scope="col">Received</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((contact) => (
                  <tr key={contact.id}>
                    <td>{contact.customerName}</td>
                    <td>
                      {contact.customerEmail || "—"}
                      <span className="admin-enquiry-cell-subtitle">
                        {contact.customerPhone || "No phone provided"}
                      </span>
                    </td>
                    <td>{enquiryTypeLabel(contact.enquiryType)}</td>
                    <td>{contact.subject}</td>
                    <td className="admin-contact-message">{contact.description.length > 120 ? `${contact.description.slice(0, 120)}…` : contact.description}</td>
                    <td>{contact.status.replaceAll("_", " ")}</td>
                    <td>
                      {contact.createdAt.slice(0, 10)}
                    </td>
                    <td>
                      <button aria-label={`View details for ${contact.enquiryNumber}`} className="admin-directory-action admin-contact-icon-action" onClick={() => setViewing(contact)} title="View details" type="button"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg></button>
                      <Link
                        aria-label={`Process ${contact.enquiryNumber}`}
                        className="admin-directory-action admin-contact-icon-action"
                        href={`/admin/enquiries?q=${encodeURIComponent(contact.enquiryNumber)}`}
                        title="Open in Enquiries"
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6" /></svg>
                      </Link>
                      {canDelete && <AdminEnquiryDeleteButton id={contact.id} reference={`contact message ${contact.enquiryNumber}`} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-contact-scroll-control">
            <label className="sr-only" htmlFor="contact-us-horizontal-scroll">Scroll Contact Us columns</label>
            <input aria-label="Scroll Contact Us table horizontally" disabled={maxScroll === 0} id="contact-us-horizontal-scroll" max={maxScroll} min={0} onChange={(event) => { const next = Number(event.currentTarget.value); setScrollPosition(next); if (tableScroller.current) tableScroller.current.scrollLeft = next; }} type="range" value={Math.min(scrollPosition, maxScroll)} />
          </div>
          </>
        ) : (
          <div className="admin-directory-empty">
            <h2>No Contact Us messages found</h2>
            <p>
              {filters.q || filters.status
                ? "Try changing the search or status filter."
                : "New Contact Us form submissions will appear here."}
            </p>
          </div>
        )}

        {pageCount > 1 && (
          <nav aria-label="Contact Us message pages" className="admin-directory-pagination">
            <span>
              Page {filters.page} of {pageCount}
            </span>
            {filters.page > 1 && (
              <Link
                className="admin-directory-action"
                href={pageHref(filters.page - 1)}
              >
                Previous
              </Link>
            )}
            {filters.page < pageCount && (
              <Link
                className="admin-directory-action"
                href={pageHref(filters.page + 1)}
              >
                Next
              </Link>
            )}
          </nav>
        )}
      </section>
      {viewing && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewing(null); }}>
        <section aria-labelledby="contact-details-title" aria-modal="true" className="admin-modal admin-user-view-modal" role="dialog">
          <div className="admin-modal-heading"><div><p className="eyebrow">Contact Us submission · {viewing.enquiryNumber}</p><h2 id="contact-details-title">{viewing.subject}</h2></div><button aria-label="Close contact details" className="admin-modal-close" onClick={() => setViewing(null)} type="button">×</button></div>
          <dl className="admin-booking-details">
            <div><dt>Name</dt><dd>{viewing.customerName}</dd></div>
            <div><dt>Email</dt><dd>{viewing.customerEmail || "Not provided"}</dd></div>
            <div><dt>Phone</dt><dd>{viewing.customerPhone || "Not provided"}</dd></div>
            <div><dt>Category</dt><dd>{enquiryTypeLabel(viewing.enquiryType)}</dd></div>
            <div><dt>Status</dt><dd>{viewing.status.replaceAll("_", " ")}</dd></div>
            <div><dt>Received</dt><dd>{new Date(viewing.createdAt).toLocaleString()}</dd></div>
            <div><dt>Message</dt><dd>{viewing.description}</dd></div>
          </dl>
          <div className="admin-modal-actions"><Link className="admin-directory-action" href={`/admin/enquiries?q=${encodeURIComponent(viewing.enquiryNumber)}`}>Open in Enquiries</Link><button className="admin-modal-cancel" onClick={() => setViewing(null)} type="button">Close</button></div>
        </section>
      </div>}
    </section>
  );
}
