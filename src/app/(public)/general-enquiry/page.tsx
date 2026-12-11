import type { Metadata } from "next";
import { GeneralEnquiryForm } from "@/components/contact/contact-form";
import { PageBackLink } from "@/components/layout/page-back-link";

export const metadata: Metadata = {
  title: "General Enquiry | Camelot",
  description:
    "Ask Camelot Dining Entertainment about dining, food and drinks, performances, facilities, and services.",
};

export default function GeneralEnquiryPage() {
  return (
    <div className="contact-page">
      <header className="contact-hero contact-hero--general">
        <PageBackLink href="/">Back to Camelot</PageBackLink>
        <p className="eyebrow">Camelot Dining Entertainment</p>
        <h1>How Can We Help?</h1>
        <p>
          Have a question about dining, entertainment, or our facilities? Tell
          us what you would like to know and our team will be happy to help.
        </p>
      </header>
      <div className="contact-content page-width">
        <aside className="contact-note">
          <span className="contact-note-rule" aria-hidden="true" />
          <p className="eyebrow">Your visit, your way</p>
          <h2>Tell us what you have in mind.</h2>
          <p>
            From a relaxed dinner to a special group gathering, we are here to
            help you make the most of Camelot.
          </p>
          <p className="contact-note-signoff">The Camelot team</p>
        </aside>
        <section className="contact-card" aria-labelledby="general-enquiry-heading">
          <div className="contact-card-heading">
            <p className="eyebrow">How may we assist?</p>
            <h2 id="general-enquiry-heading">Send an enquiry</h2>
            <p>Share a few details and we will be in touch.</p>
          </div>
          <GeneralEnquiryForm />
        </section>
      </div>
    </div>
  );
}
