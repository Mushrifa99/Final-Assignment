"use client";
import { useState } from "react";
export default function AdminServiceReviewActions({
  serviceId,
}: {
  serviceId: number;
}) {
  const [busy, setBusy] = useState(false);
  async function review(action: "approve" | "reject") {
    setBusy(true);
    try {
      const r = await fetch(`/api/admin/services/${serviceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Review failed");
      window.location.reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Could not review service");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="review-actions">
      <button
        className="btn btn-primary btn-sm"
        disabled={busy}
        onClick={() => review("approve")}
      >
        Approve
      </button>
      <button
        className="btn btn-sm"
        disabled={busy}
        onClick={() => review("reject")}
      >
        Reject
      </button>
    </div>
  );
}
