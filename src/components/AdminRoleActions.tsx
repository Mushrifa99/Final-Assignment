
"use client";

import { useState } from "react";

type RoleAction = "approve" | "reject";

export default function AdminRoleActions({
  roleId,
}: {
  roleId: number;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function run(action: RoleAction) {
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/roles/${roleId}`,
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
        throw new Error(data.error || "Role update failed.");
      }

      setMessage(
        action === "approve"
          ? "Seller role approved."
          : "Seller role rejected."
      );

      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not update Seller role."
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
        onClick={() => run("approve")}
      >
        Approve
      </button>

      <button
        type="button"
        className="btn btn-sm"
        disabled={busy}
        onClick={() => run("reject")}
      >
        Reject
      </button>

      {message && <small>{message}</small>}
    </div>
  );
}
