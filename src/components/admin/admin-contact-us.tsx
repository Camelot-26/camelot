import Link from "next/link";
import {
  enquiryStatuses,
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
          <div className="admin-directory-table-wrap">
            <table className="admin-directory-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email / Phone</th>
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
                    <td>{contact.subject}</td>
                    <td className="admin-contact-message">
                      {contact.description}
                    </td>
                    <td>{contact.status.replaceAll("_", " ")}</td>
                    <td>
                      {contact.createdAt.slice(0, 10)}
                    </td>
                    <td>
                      <details>
                        <summary>View details</summary>
                        <dl className="admin-booking-details">
                          <dt>Name</dt><dd>{contact.customerName}</dd>
                          <dt>Email</dt><dd>{contact.customerEmail || "Not provided"}</dd>
                          <dt>Phone</dt><dd>{contact.customerPhone || "Not provided"}</dd>
                          <dt>Subject</dt><dd>{contact.subject}</dd>
                          <dt>Message</dt><dd style={{ whiteSpace: "pre-wrap" }}>{contact.description}</dd>
                          <dt>Status</dt><dd>{contact.status.replaceAll("_", " ")}</dd>
                          <dt>Received</dt><dd>{contact.createdAt.slice(0, 10)}</dd>
                        </dl>
                      </details>
                      <Link
                        className="admin-directory-action"
                        href={`/admin/enquiries?type=CONTACT&q=${encodeURIComponent(contact.enquiryNumber)}`}
                      >
                        Process
                      </Link>
                      {canDelete && <AdminEnquiryDeleteButton id={contact.id} reference={`contact message ${contact.enquiryNumber}`} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
    </section>
  );
}
