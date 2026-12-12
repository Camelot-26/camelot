"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkInGuest } from "@/app/(admin)/admin/rewards/actions";

/** Check-in from tonight's booking list once the bill is paid. Adds the guest to Camelot Rewards if they are new. */
export function TonightCheckIn({ phone, name, checkedIn }: { phone: string; name: string; checkedIn: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState(checkedIn);
  const [total, setTotal] = useState("");
  const [message, setMessage] = useState("");
  if (done) return <span className="tonight-badge is-first" title={message || undefined}>Checked in</span>;
  return (
    <form
      className="tonight-checkin-form"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await checkInGuest({ query: phone, add: true, name, total });
          setMessage(result.message);
          if (result.success) {
            setDone(true);
            router.refresh();
          }
        });
      }}
    >
      <input aria-label={`Bill total for ${name}`} className="tonight-checkin-total" inputMode="decimal" min="0.01" onChange={(event) => setTotal(event.target.value)} placeholder="Bill $" required step="0.01" type="number" value={total} />
      <button className="button button-dark tonight-checkin" disabled={pending} type="submit">
        {pending ? "…" : "Check in"}
      </button>
      {message && <small className="tonight-checkin-error" role="alert">{message}</small>}
    </form>
  );
}
