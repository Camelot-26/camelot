"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteCustomerEnquiry } from "@/app/(customer)/customer/enquiries/actions";

export function CustomerEnquiryDeleteButton({
  enquiryId,
  reference,
  redirectAfterDelete = false,
}: {
  enquiryId: string;
  reference: string;
  redirectAfterDelete?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (
      !window.confirm(
        `Delete enquiry ${reference}? It will be removed from your enquiry list.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await deleteCustomerEnquiry(enquiryId);
      if (!result.success) {
        setError(result.message);
        return;
      }
      if (redirectAfterDelete) {
        router.push("/customer/enquiries");
      } else {
        router.refresh();
      }
    } catch (actionError) {
      console.error("Could not delete customer enquiry.", actionError);
      setError("The enquiry could not be deleted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="customer-enquiry-delete">
      <button
        aria-label={`Delete enquiry ${reference}`}
        className="admin-directory-action"
        disabled={busy}
        onClick={remove}
        title={busy ? "Deleting…" : "Delete"}
        type="button"
      >
        {busy ? "Deleting…" : "Delete"}
      </button>
      {error && (
        <span className="customer-enquiry-delete-error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
