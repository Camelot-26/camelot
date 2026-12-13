import type { Metadata } from "next";
import { GeneralEnquiryForm } from "@/components/contact/contact-form";
import { PageBackLink } from "@/components/layout/page-back-link";

export const metadata: Metadata = {
  title: "Get in Touch | Camelot",
  description:
    "Contact the Camelot Dining Entertainment team with questions about dining, celebrations, or your next visit.",
};

export default function ContactPage() {
  return (
    <div className="contact-page">
      <header className="contact-hero contact-hero--contact">
        <PageBackLink href="/">Back to Camelot</PageBackLink>
        <p className="eyebrow">Camelot Dining Entertainment</p>
        <h1>Get in Touch</h1>
        <p>
          We would love to hear from you. Share a question, tell us about your
          plans, or let us know how we can make your next visit special.
        </p>
      </header>
      <div className="contact-content page-width">
        <aside className="contact-note">
          <span className="contact-note-rule" aria-hidden="true" />
          <p className="eyebrow">A note from our team</p>
          <h2>Every occasion begins with a conversation.</h2>
          <p>
            Whether you are joining us for dinner or gathering with friends and
            family, our team is here to help you find the right experience.
          </p>
          <p className="contact-note-signoff">The Camelot team</p>
        </aside>
        <section className="contact-card" aria-labelledby="contact-form-heading">
          <div className="contact-card-heading">
            <p className="eyebrow">We are listening</p>
            <h2 id="contact-form-heading">Send us a message</h2>
            <p>Complete the form and our team will be in touch.</p>
          </div>
          <GeneralEnquiryForm />
        </section>
      </div>
    </div>
  );
}
