import type { Metadata } from "next";
import { FeedbackForm } from "@/components/layout/feedback-form";

export const metadata: Metadata = {
  title: "How was your night? — Camelot",
  robots: { index: false, follow: false },
};

export default function FeedbackPage() {
  return (
    <section className="reward-page">
      <div className="reward-card">
        <p className="eyebrow">Camelot</p>
        <h1>How was your night?</h1>
        <p>Tell us honestly. Every answer is read by a manager.</p>
        <FeedbackForm />
      </div>
    </section>
  );
}
