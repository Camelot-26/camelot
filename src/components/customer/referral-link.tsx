"use client";

import { useState } from "react";

/** The guest's referral link with a copy button. */
export function ReferralLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="referral-link">
      <input aria-label="Your referral link" readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
      <button
        className="customer-primary-link"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
        type="button"
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}
