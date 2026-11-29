
"use client";

import { useState } from "react";

type ReviewAction = "approve" | "reject";

export default function AdminReviewActions({
  productId,
}: {
  productId: number;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function review(action: ReviewAction) {
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/products/${productId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ action }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Product review failed.");
      }

      setMessage(
        action === "approve"
          ? "Product approved successfully."
          : "Product rejected successfully."
      );

      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to review product."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="review-actions">
      <button
        type="button"
        className="btn btn-primary btn-sm"
        disabled={busy}
        onClick={() => review("approve")}
      >
        {busy ? "Please wait..." : "Approve"}
      </button>

      <button
        type="button"
        className="btn btn-sm"
        disabled={busy}
        onClick={() => review("reject")}
      >
        Reject
      </button>

      {message && <small>{message}</small>}
    </div>
  );
}
