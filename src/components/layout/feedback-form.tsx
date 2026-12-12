"use client";

import { useState, useTransition } from "react";
import { sendFeedback } from "@/app/(public)/feedback/actions";

export function FeedbackForm() {
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<{ rating: number; reviewUrl: string | null } | null>(null);
  const [pending, startTransition] = useTransition();

  if (result) {
    return (
      <div className="feedback-done" role="status">
        {result.rating === 5 ? (
          <>
            <p>Thank you. We are so glad you had a great night.</p>
            {result.reviewUrl && (
              <a className="button primary" href={result.reviewUrl} target="_blank" rel="noreferrer">Share it on Google <span>↗</span></a>
            )}
          </>
        ) : result.rating === 4 ? (
          <p>Thank you. We read every note and use it to get better.</p>
        ) : (
          <p>We are sorry we let you down. A manager will call you within 24 hours to make it right.</p>
        )}
      </div>
    );
  }

  return (
    <form
      className="reward-claim feedback-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        data.set("rating", String(rating));
        startTransition(async () => {
          const response = await sendFeedback(data);
          if (response.success) setResult({ rating: response.rating, reviewUrl: response.reviewUrl });
          else setMessage(response.message);
        });
      }}
    >
      <div className="feedback-stars" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            aria-checked={rating === star}
            aria-label={`${star} star${star === 1 ? "" : "s"}`}
            className={star <= rating ? "is-on" : ""}
            key={star}
            onClick={() => setRating(star)}
            role="radio"
            type="button"
          >
            ★
          </button>
        ))}
      </div>
      <label>What stood out?<textarea name="comment" rows={3} maxLength={2000} /></label>
      <label>First name (optional)<input name="name" maxLength={120} autoComplete="given-name" /></label>
      <label>Mobile {rating > 0 && rating <= 3 ? "(so a manager can call you)" : "(optional)"}<input name="phone" type="tel" maxLength={40} autoComplete="tel" required={rating > 0 && rating <= 3} /></label>
      <input className="founding-honeypot" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <button className="button" disabled={pending || rating === 0} type="submit">{pending ? "Sending…" : "Send"} <span>↗</span></button>
      <p className="reward-status" aria-live="polite">{message}</p>
    </form>
  );
}
