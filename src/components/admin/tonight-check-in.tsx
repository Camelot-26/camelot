"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkInGuest } from "@/app/(admin)/admin/rewards/actions";

/** One-tap check-in from tonight's booking list. Adds the guest to Camelot Rewards if they are new. */
export function TonightCheckIn({ phone, name, checkedIn }: { phone: string; name: string; checkedIn: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState(checkedIn);
  const [message, setMessage] = useState("");
  if (done) return <span className="tonight-badge is-first" title={message || undefined}>Checked in</span>;
  return (
    <>
    <button
      className="button button-dark tonight-checkin"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await checkInGuest({ query: phone, add: true, name });
          setMessage(result.message);
          if (result.success) {
            setDone(true);
            router.refresh();
          }
        })
      }
      type="button"
    >
      {pending ? "…" : "Check in"}
    </button>
    {message && <small className="tonight-checkin-error" role="alert">{message}</small>}
    </>
  );
}
