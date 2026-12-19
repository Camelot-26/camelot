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
    <button className="admin-directory-action" disabled={busy} onClick={remove} type="button">
      {busy ? "Deleting…" : "Delete"}
    </button>
    {error && <span role="alert">{error}</span>}
  </span>;
}
