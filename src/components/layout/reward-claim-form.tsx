"use client";

import { useState, useTransition } from "react";
import { claimReward } from "@/app/(public)/reward/[code]/actions";

export function RewardClaimForm({ code }: { code: string }) {
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  if (saved) return <p className="reward-status" role="status">{message}</p>;

  return (
    <form
      className="reward-claim"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        data.set("code", code);
        startTransition(async () => {
          const result = await claimReward(data);
          setMessage(result.message);
          if (result.success) setSaved(true);
        });
      }}
    >
      <p>Save it to your mobile number so it&apos;s never lost.</p>
      <label>
        First name
        <input name="name" autoComplete="given-name" maxLength={120} />
      </label>
      <label>
        Mobile number
        <input name="phone" type="tel" autoComplete="tel" required />
      </label>
      <input className="founding-honeypot" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <button className="button primary" disabled={pending} type="submit">
        {pending ? "Saving…" : "Save my reward"} <span>↗</span>
      </button>
      <p className="reward-status" aria-live="polite">{message}</p>
    </form>
  );
}
