import type { Metadata } from "next";
import Image from "next/image";
import { PrivateEventForm } from "@/components/private-events/private-event-form";
import { PageBackLink } from "@/components/layout/page-back-link";
import { getPrivateEventBudgetOptions } from "@/lib/private-event-options";

export const metadata: Metadata = {
  title: "Private Events | Camelot",
  description:
    "Enquire about private events, celebrations, and group dining at Camelot Dining Entertainment.",
};

export default function PrivateEventsPage() {
  const budgetOptions = getPrivateEventBudgetOptions();

  return (
    <div className="private-events-page">
      <header className="private-events-hero">
        <Image
          alt="An elegant candlelit Camelot table setting for a private event"
          className="private-events-hero-image"
          fill
          fetchPriority="high"
          loading="eager"
          sizes="100vw"
          src="/assets/centerpieces-wide.webp"
        />
        <div className="private-events-hero-shade" />
        <div className="private-events-hero-copy">
          <PageBackLink href="/">Back to Camelot</PageBackLink>
          <p className="eyebrow">Private events at Camelot</p>
          <h1>Celebrate Something Extraordinary at Camelot.</h1>
          <p>
            Whether you&apos;re planning a birthday celebration, corporate
            gathering, anniversary or private dining experience, tell us about
            your event and our team will help you plan it.
          </p>
          <span className="private-events-enquiry-note">
            Your request is an enquiry, not a confirmed event or booking.
          </span>
        </div>
      </header>

      <section
        aria-labelledby="private-event-form-title"
        className="private-events-content"
      >
        <aside className="private-events-note">
          <p className="eyebrow">A thoughtful beginning</p>
          <h2>Let&apos;s make it memorable.</h2>
          <p>
            Share your preferred date and the details that matter most. Our
            team will review availability and follow up about arrangements.
          </p>
          <Image
            alt="A formally set Camelot dining table"
            className="private-events-note-image"
            height={520}
            sizes="(max-width: 760px) 100vw, 34vw"
            src="/assets/table-service.webp"
            width={760}
          />
        </aside>
        <section className="private-events-card">
          <header className="private-events-card-heading">
            <p className="eyebrow">Tell us about your plans</p>
            <h2 id="private-event-form-title">Private Events Enquiry</h2>
            <p>Fields marked with * are required.</p>
          </header>
          <PrivateEventForm budgetOptions={budgetOptions} />
        </section>
      </section>
    </div>
  );
}
