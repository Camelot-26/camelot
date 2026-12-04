"use client";

import Link from "next/link";
import { useState } from "react";
import { submitPrivateEventEnquiry } from "@/app/(public)/private-events/actions";
import {
  privateEventTypes,
  privateEventVenueOptions,
} from "@/lib/private-event-constants";
import type { PrivateEventBudgetOption } from "@/lib/private-event-options";

type PrivateEventField =
  | "fullName"
  | "email"
  | "phone"
  | "eventType"
  | "preferredDate"
  | "alternativeDate"
  | "guestCount"
  | "eventName"
  | "requirements"
  | "preferredVenue"
  | "estimatedBudget"
  | "preferredContactMethod";
type PrivateEventErrors = Partial<Record<PrivateEventField, string>>;

export function PrivateEventForm({
  budgetOptions,
}: {
  budgetOptions: PrivateEventBudgetOption[];
}) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<PrivateEventErrors>({});
  const [message, setMessage] = useState("");
  const [confirmation, setConfirmation] = useState<{
    enquiryNumber: string;
    customerLinked: boolean;
    emailSent: boolean;
  } | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    setMessage("");
    try {
      const result = await submitPrivateEventEnquiry(
        new FormData(event.currentTarget),
      );
      if (!result.success) {
        setErrors(result.errors ?? {});
        setMessage(result.message);
        return;
      }
      setConfirmation({
        enquiryNumber: result.enquiryNumber,
        customerLinked: result.customerLinked,
        emailSent: result.confirmationEmailSent,
      });
    } catch (error) {
      console.error("Could not submit a private event enquiry.", error);
      setMessage("Your request could not be submitted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (confirmation) {
    return (
      <section
        aria-live="polite"
        className="private-event-success"
        role="status"
      >
        <span aria-hidden="true" className="private-event-success-mark">
          ✓
        </span>
        <p className="eyebrow">Enquiry received</p>
        <h3>Thank you. We&apos;ll be in touch.</h3>
        <p>
          Your reference is <strong>{confirmation.enquiryNumber}</strong>. Our
          team will review your preferred date and requirements, then contact
          you about availability, pricing, and arrangements. This is not a
          confirmed event or booking.
        </p>
        {confirmation.emailSent && (
          <p className="private-event-email-confirmation">
            A confirmation email has been sent to the address you provided.
          </p>
        )}
        {confirmation.customerLinked && (
          <Link className="button button-dark" href="/customer/events">
            View My Events
          </Link>
        )}
      </section>
    );
  }

  function fieldError(field: PrivateEventField) {
    return errors[field] ? (
      <span className="private-event-field-error" id={`${field}-error`}>
        {errors[field]}
      </span>
    ) : null;
  }

  return (
    <form className="private-event-form" noValidate onSubmit={submit}>
      <fieldset>
        <legend>Contact Details</legend>
        <div className="private-event-form-grid">
          <label>
            <span>
              Full Name <b aria-hidden="true">*</b>
            </span>
            <input
              aria-describedby={errors.fullName ? "fullName-error" : undefined}
              aria-invalid={!!errors.fullName}
              autoComplete="name"
              maxLength={120}
              name="fullName"
              required
            />
            {fieldError("fullName")}
          </label>
          <label>
            <span>
              Email Address <b aria-hidden="true">*</b>
            </span>
            <input
              aria-describedby={errors.email ? "email-error" : undefined}
              aria-invalid={!!errors.email}
              autoComplete="email"
              maxLength={254}
              name="email"
              required
              type="email"
            />
            {fieldError("email")}
          </label>
          <label>
            <span>
              Phone Number <b aria-hidden="true">*</b>
            </span>
            <input
              aria-describedby={errors.phone ? "phone-error" : undefined}
              aria-invalid={!!errors.phone}
              autoComplete="tel"
              maxLength={40}
              name="phone"
              required
              type="tel"
            />
            {fieldError("phone")}
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Event Details</legend>
        <div className="private-event-form-grid">
          <label>
            <span>
              Event Type <b aria-hidden="true">*</b>
            </span>
            <select
              aria-describedby={errors.eventType ? "eventType-error" : undefined}
              aria-invalid={!!errors.eventType}
              defaultValue=""
              name="eventType"
              required
            >
              <option disabled value="">
                Select an event type
              </option>
              {privateEventTypes.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
            {fieldError("eventType")}
          </label>
          <label>
            <span>
              Preferred Event Date <b aria-hidden="true">*</b>
            </span>
            <input
              aria-describedby={
                errors.preferredDate ? "preferredDate-error" : undefined
              }
              aria-invalid={!!errors.preferredDate}
              name="preferredDate"
              required
              type="date"
            />
            {fieldError("preferredDate")}
          </label>
          <label>
            Alternative Event Date
            <input
              aria-describedby={
                errors.alternativeDate ? "alternativeDate-error" : undefined
              }
              aria-invalid={!!errors.alternativeDate}
              name="alternativeDate"
              type="date"
            />
            {fieldError("alternativeDate")}
          </label>
          <label>
            <span>
              Estimated Number of Guests <b aria-hidden="true">*</b>
            </span>
            <input
              aria-describedby={errors.guestCount ? "guestCount-error" : undefined}
              aria-invalid={!!errors.guestCount}
              max={10000}
              min={1}
              name="guestCount"
              required
              type="number"
            />
            {fieldError("guestCount")}
          </label>
          <label>
            Preferred Venue / Space
            <select defaultValue="" name="preferredVenue">
              {privateEventVenueOptions.map((option) => (
                <option key={option.value || "none"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {fieldError("preferredVenue")}
          </label>
          <label>
            Estimated Budget
            <select defaultValue="" name="estimatedBudget">
              <option value="">Not specified</option>
              {budgetOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
              <option value="DISCUSS">I&apos;d prefer to discuss this</option>
            </select>
            {fieldError("estimatedBudget")}
          </label>
          <label>
            Event Name (optional)
            <input maxLength={180} name="eventName" />
            {fieldError("eventName")}
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Additional Requirements</legend>
        <label>
          Additional Requirements / Message
          <textarea
            aria-describedby={errors.requirements ? "requirements-error" : undefined}
            aria-invalid={!!errors.requirements}
            maxLength={10000}
            name="requirements"
            rows={5}
          />
          {fieldError("requirements")}
        </label>
        <label className="private-event-contact-method">
          Preferred Contact Method
          <select defaultValue="" name="preferredContactMethod">
            <option value="">No preference</option>
            <option value="EMAIL">Email</option>
            <option value="PHONE">Phone</option>
          </select>
          {fieldError("preferredContactMethod")}
        </label>
      </fieldset>

      <div aria-hidden="true" className="private-event-honeypot">
        <label>
          Leave this field empty
          <input autoComplete="off" name="website" tabIndex={-1} />
        </label>
      </div>
      {message && (
        <p className="private-event-form-error" role="alert">
          {message}
        </p>
      )}
      <div className="private-event-form-footer">
        <p>
          Submitting this form requests a conversation only; Camelot will
          confirm availability, pricing, and arrangements with you.
        </p>
        <button className="button button-dark" disabled={busy} type="submit">
          {busy ? "Sending request…" : "Send Private Event Enquiry"}
          {!busy && <span aria-hidden="true">↗</span>}
        </button>
      </div>
    </form>
  );
}
