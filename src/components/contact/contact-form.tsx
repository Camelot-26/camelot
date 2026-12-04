"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { submitPublicEnquiry } from "@/app/(public)/contact/actions";
import { generalEnquiryTypes } from "@/lib/enquiry-constants";

type TurnstileOptions = {
  sitekey: string;
  action: string;
  callback: (token: string) => void;
  "error-callback": () => void;
  "expired-callback": () => void;
  theme: "light";
};

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileOptions) => string;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

type PublicEnquiryField =
  | "fullName"
  | "email"
  | "phone"
  | "enquiryType"
  | "subject"
  | "message";
type PublicEnquiryErrors = Partial<Record<PublicEnquiryField, string>>;

export function ContactForm() {
  return <PublicEnquiryForm variant="contact" />;
}

export function GeneralEnquiryForm() {
  return <PublicEnquiryForm variant="general" />;
}

function PublicEnquiryForm({
  variant,
}: {
  variant: "contact" | "general";
}) {
  const isGeneral = variant === "general";
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<PublicEnquiryErrors>({});
  const [message, setMessage] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaWidgetKey, setCaptchaWidgetKey] = useState(0);
  const [confirmation, setConfirmation] = useState<{
    enquiryNumber: string;
    customerLinked: boolean;
  } | null>(null);

  const handleCaptchaToken = useCallback((token: string) => {
    setCaptchaToken(token);
    setMessage("");
  }, []);

  const handleCaptchaError = useCallback(() => {
    setCaptchaToken("");
    setMessage("CAPTCHA verification failed or expired. Please try again.");
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!captchaToken) {
      setMessage("Please complete the CAPTCHA verification before submitting.");
      return;
    }
    setBusy(true);
    setErrors({});
    setMessage("");
    try {
      const result = await submitPublicEnquiry(new FormData(event.currentTarget));
      if (!result.success) {
        setErrors(result.errors ?? {});
        setMessage(result.message);
        setCaptchaToken("");
        setCaptchaWidgetKey((key) => key + 1);
        return;
      }
      setConfirmation({
        enquiryNumber: result.enquiryNumber,
        customerLinked: result.customerLinked,
      });
    } catch (error) {
      console.error(
        `Could not submit the public ${isGeneral ? "general" : "contact"} enquiry.`,
        error,
      );
      setMessage(
        `Your ${isGeneral ? "enquiry" : "message"} could not be sent. Please try again.`,
      );
      setCaptchaToken("");
      setCaptchaWidgetKey((key) => key + 1);
    } finally {
      setBusy(false);
    }
  }

  if (confirmation) {
    return (
      <section className="contact-success" aria-live="polite" role="status">
        <span className="contact-success-mark" aria-hidden="true">
          ✓
        </span>
        <p className="eyebrow">
          {isGeneral ? "Enquiry received" : "Message received"}
        </p>
        <h2>Thank you for reaching out.</h2>
        <p>
          Your {isGeneral ? "enquiry" : "message"} is with the Camelot team
          {confirmation.enquiryNumber
            ? ` (reference ${confirmation.enquiryNumber})`
            : ""}
          . We look forward to speaking with you.
        </p>
        {confirmation.customerLinked && (
          <Link className="button button-dark" href="/customer/enquiries">
            View my enquiries
          </Link>
        )}
      </section>
    );
  }

  function fieldError(field: PublicEnquiryField) {
    return errors[field] ? (
      <span className="contact-field-error" id={`${field}-error`}>
        {errors[field]}
      </span>
    ) : null;
  }

  return (
    <form className="contact-form" noValidate onSubmit={submit}>
      {!isGeneral && (
        <input name="enquiryType" type="hidden" value="CONTACT" />
      )}
      <div className="contact-form-grid">
        <label>
          <span className="contact-label-title">
            Full Name <span aria-hidden="true">*</span>
          </span>
          <input
            autoComplete="name"
            aria-describedby={errors.fullName ? "fullName-error" : undefined}
            aria-invalid={!!errors.fullName}
            maxLength={120}
            name="fullName"
            required
          />
          {fieldError("fullName")}
        </label>
        <label>
          <span className="contact-label-title">
            Email Address <span aria-hidden="true">*</span>
          </span>
          <input
            autoComplete="email"
            aria-describedby={errors.email ? "email-error" : undefined}
            aria-invalid={!!errors.email}
            maxLength={254}
            name="email"
            required
            type="email"
          />
          {fieldError("email")}
        </label>
        <label>
          <span className="contact-label-title">
            Phone Number <span aria-hidden="true">*</span>
          </span>
          <input
            autoComplete="tel"
            aria-describedby={errors.phone ? "phone-error" : undefined}
            aria-invalid={!!errors.phone}
            maxLength={40}
            name="phone"
            required
            type="tel"
          />
          {fieldError("phone")}
        </label>
        <label>
          <span className="contact-label-title">
            Subject <span aria-hidden="true">*</span>
          </span>
          <input
            aria-describedby={errors.subject ? "subject-error" : undefined}
            aria-invalid={!!errors.subject}
            maxLength={180}
            name="subject"
            required
          />
          {fieldError("subject")}
        </label>
      </div>
      {isGeneral && (
        <label>
          <span className="contact-label-title">
            Enquiry Category <span aria-hidden="true">*</span>
          </span>
          <select
            aria-describedby={errors.enquiryType ? "enquiryType-error" : undefined}
            aria-invalid={!!errors.enquiryType}
            defaultValue=""
            name="enquiryType"
            required
          >
            <option disabled value="">
              Choose a category
            </option>
            {generalEnquiryTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
          {fieldError("enquiryType")}
        </label>
      )}
      <label className="contact-message-field">
        <span className="contact-label-title">
          Message <span aria-hidden="true">*</span>
        </span>
        <textarea
          aria-describedby={errors.message ? "message-error" : undefined}
          aria-invalid={!!errors.message}
          maxLength={10000}
          name="message"
          required
          rows={7}
        />
        {fieldError("message")}
      </label>
      <div className="contact-honeypot" aria-hidden="true">
        <label>
          Leave this field empty
          <input
            autoComplete="off"
            name="website"
            tabIndex={-1}
          />
        </label>
      </div>
      <TurnstileCaptcha
        key={captchaWidgetKey}
        onError={handleCaptchaError}
        onToken={handleCaptchaToken}
      />
      <input name="captchaToken" type="hidden" value={captchaToken} />
      {message && (
        <p className="contact-form-error" role="alert">
          {message}
        </p>
      )}
      <div className="contact-form-footer">
        <p>Fields marked with * are required.</p>
        <button className="button button-dark" disabled={busy} type="submit">
          {busy
            ? isGeneral
              ? "Submitting…"
              : "Sending…"
            : isGeneral
              ? "Submit Enquiry"
              : "Send Message"}
          {!busy && <span aria-hidden="true">↗</span>}
        </button>
      </div>
    </form>
  );
}

function TurnstileCaptcha({
  onToken,
  onError,
}: {
  onToken: (token: string) => void;
  onError: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [scriptFailed, setScriptFailed] = useState(false);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    if (!scriptReady || !containerRef.current || !siteKey) return;
    if (!window.turnstile) return;

    const widgetId = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      action: "public-enquiry",
      callback: onToken,
      "error-callback": onError,
      "expired-callback": onError,
      theme: "light",
    });

    return () => window.turnstile?.remove(widgetId);
  }, [onError, onToken, scriptReady, siteKey]);

  if (!siteKey) {
    return (
      <p className="contact-captcha-status" role="alert">
        CAPTCHA verification is not configured. Please try again later.
      </p>
    );
  }

  return (
    <div className="contact-captcha">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onError={() => setScriptFailed(true)}
        onReady={() => {
          if (!window.turnstile) {
            setScriptFailed(true);
            return;
          }
          setScriptReady(true);
        }}
      />
      <div aria-label="CAPTCHA verification" ref={containerRef} />
      {scriptFailed ? (
        <p className="contact-captcha-status" role="alert">
          CAPTCHA could not be loaded. Please refresh and try again.
        </p>
      ) : (
        !scriptReady && (
          <p className="contact-captcha-status" aria-live="polite">
            Loading CAPTCHA…
          </p>
        )
      )}
    </div>
  );
}
