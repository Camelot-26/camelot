"use client";

import { useState } from "react";
import { updateAssignedEnquiry } from "@/app/(agent)/agent/enquiries/actions";
import {
  agentEnquiryStatuses,
  type EnquiryStatusValue,
} from "@/lib/enquiry-constants";

type AgentEnquiry = {
  id: string;
  enquiryNumber: string;
  customerLinked: boolean;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  subject: string;
  enquiryType: string;
  enquiryTypeLabel: string;
  description: string;
  internalNotes: string | null;
  status: EnquiryStatusValue;
  priority: "LOW" | "MEDIUM" | "HIGH";
  createdAt: string;
  updatedAt: string;
  activities: {
    id: string;
    activityType: string;
    description: string;
    createdAt: string;
    createdBy: { name: string } | null;
  }[];
};

type AgentStatusOption = { value: EnquiryStatusValue; label: string };

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function statusLabel(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

export function AgentEnquiries({
  enquiries,
  filters,
  statusOptions,
  total,
}: {
  enquiries: AgentEnquiry[];
  filters: { q: string; status: string };
  statusOptions: AgentStatusOption[];
  total: number;
}) {
  return (
    <section className="admin-enquiries-page agent-enquiries-page">
      <header className="admin-enquiries-header">
        <div>
          <p className="eyebrow">Assigned guest conversations</p>
          <h1>My Enquiries</h1>
          <p>Review your assigned enquiries and continue guest conversations.</p>
        </div>
      </header>

      <section aria-label="Assigned enquiries" className="admin-enquiries-panel">
        <form className="admin-enquiry-filters" method="get">
          <label className="admin-directory-search">
            <span className="sr-only">
              Search assigned enquiries by reference or contact details
            </span>
            <span aria-hidden="true">⌕</span>
            <input
              defaultValue={filters.q}
              name="q"
              placeholder="Reference, name, email or phone"
              type="search"
            />
          </label>
          <label>
            <span className="sr-only">Filter by enquiry status</span>
            <select defaultValue={filters.status} name="status">
              <option value="">All statuses</option>
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button className="admin-booking-filter-submit" type="submit">
            Apply filters
          </button>
          <span className="admin-directory-count">
            {total} {total === 1 ? "enquiry" : "enquiries"}
            {total > enquiries.length ? ` · showing ${enquiries.length}` : ""}
          </span>
        </form>

        {enquiries.length ? (
          <div className="agent-enquiry-work-list">
            {enquiries.map((enquiry) => (
              <AgentEnquiryCard
                enquiry={enquiry}
                key={enquiry.id}
              />
            ))}
          </div>
        ) : (
          <div className="agent-empty-state">
            <span aria-hidden="true">✦</span>
            <h2>{total ? "No enquiries match these filters" : "You’re all caught up"}</h2>
            <p>
              {total
                ? "Adjust your search or status filter."
                : "Enquiries assigned to you will appear here."}
            </p>
          </div>
        )}
      </section>
    </section>
  );
}

function AgentEnquiryCard({ enquiry }: { enquiry: AgentEnquiry }) {
  const [status, setStatus] = useState<EnquiryStatusValue>(enquiry.status);
  const [response, setResponse] = useState("");
  const [internalNote, setInternalNote] = useState(
    enquiry.internalNotes ?? "",
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [failed, setFailed] = useState(false);
  const canUpdate = enquiry.status !== "CONVERTED";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback("");
    try {
      const result = await updateAssignedEnquiry(
        enquiry.id,
        status,
        response,
        internalNote,
      );
      if (!result.success) {
        setFailed(true);
        setFeedback(result.message);
        return;
      }
      setFailed(false);
      setResponse("");
      setFeedback(
        result.customerEmailSent
          ? "Your update was saved and the response was emailed to the guest."
          : !enquiry.customerLinked && response.trim()
            ? "Your update was saved, but no email was sent. Contact the guest directly if needed."
            : "Your update has been saved.",
      );
    } catch (error) {
      console.error("Could not update the assigned enquiry.", error);
      setFailed(true);
      setFeedback("Your update could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="agent-enquiry-work-card">
      <header>
        <div>
          <p className="eyebrow">{enquiry.enquiryNumber}</p>
          <h2>{enquiry.subject}</h2>
        </div>
        <span
          className={`enquiry-status enquiry-status-${enquiry.status.toLowerCase().replaceAll("_", "-")}`}
        >
          {statusLabel(enquiry.status)}
        </span>
      </header>
      <dl className="agent-enquiry-contact-details">
        <div>
          <dt>Guest</dt>
          <dd>{enquiry.customerName}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{enquiry.customerEmail || "Not provided"}</dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>{enquiry.customerPhone || "Not provided"}</dd>
        </div>
        <div>
          <dt>Category</dt>
          <dd>{enquiry.enquiryTypeLabel}</dd>
        </div>
        <div>
          <dt>Submitted</dt>
          <dd>
            <time dateTime={enquiry.createdAt}>{formatDate(enquiry.createdAt)}</time>
          </dd>
        </div>
        <div>
          <dt>Priority</dt>
          <dd>{statusLabel(enquiry.priority)}</dd>
        </div>
        <div className="agent-enquiry-description">
          <dt>Message</dt>
          <dd>{enquiry.description}</dd>
        </div>
        <div className="agent-enquiry-description">
          <dt>Internal notes</dt>
          <dd>{enquiry.internalNotes || "No internal notes"}</dd>
        </div>
      </dl>

      <section className="agent-enquiry-conversation" aria-label="Guest conversation">
        <h3>Conversation</h3>
        {enquiry.activities.length ? (
          <ol>
            {enquiry.activities.map((activity) => (
              <li key={activity.id}>
                <div>
                  <strong>
                    {activity.activityType === "CUSTOMER_MESSAGE"
                      ? enquiry.customerName
                      : activity.createdBy?.name ?? "Camelot team"}
                  </strong>
                  <time dateTime={activity.createdAt}>
                    {formatDate(activity.createdAt)}
                  </time>
                </div>
                <p>{activity.description}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="agent-enquiry-no-messages">No replies yet.</p>
        )}
      </section>

      {canUpdate ? (
        <form className="agent-enquiry-update-form" onSubmit={submit}>
          <label>
            Update status
            <select
              onChange={(event) =>
                setStatus(event.target.value as EnquiryStatusValue)
              }
              value={status}
            >
              {agentEnquiryStatuses.map((value) => (
                <option key={value} value={value}>
                  {statusLabel(value)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Reply to guest
            <textarea
              maxLength={10000}
              onChange={(event) => setResponse(event.target.value)}
              placeholder="Write a response for the guest"
              rows={4}
              value={response}
            />
          </label>
          <label>
            Internal notes
            <textarea
              maxLength={4000}
              onChange={(event) => setInternalNote(event.target.value)}
              placeholder="Private note for Camelot staff"
              rows={3}
              value={internalNote}
            />
          </label>
          {feedback && (
            <p className={failed ? "agent-enquiry-error" : "agent-enquiry-feedback"} role={failed ? "alert" : "status"}>
              {feedback}
            </p>
          )}
          <button className="button button-dark" disabled={busy} type="submit">
            {busy ? "Saving…" : "Save update"}
          </button>
        </form>
      ) : (
        <p className="agent-enquiry-locked">
          This enquiry has been converted and can no longer be updated here.
        </p>
      )}
    </article>
  );
}
