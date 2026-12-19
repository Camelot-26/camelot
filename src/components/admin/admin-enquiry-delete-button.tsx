"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteEnquiry } from "@/app/(admin)/admin/enquiries/actions";

export function AdminEnquiryDeleteButton({ id, reference }: { id: string; reference: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (!window.confirm(`Delete ${reference}? It will be removed from the active list.`)) return;
    setBusy(true);
    setError("");
    try {
      const result = await deleteEnquiry(id);
      if (!result.success) {
        setError(result.message);
        return;
      }
      router.refresh();
    } catch (actionError) {
      console.error("Could not delete enquiry.", actionError);
      setError("The enquiry could not be deleted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <span>
    <button aria-label={`Delete ${reference}`} className="admin-directory-action admin-contact-icon-action" disabled={busy} onClick={remove} title={busy ? "Deleting…" : "Delete"} type="button">
      {busy ? <span aria-hidden="true">…</span> : <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>}
    </button>
    {error && <span role="alert">{error}</span>}
  </span>;
}
