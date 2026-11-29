
"use client";

import { useState } from "react";

export default function FreeEnrollButton({
  slug,
}: {
  slug: string;
}) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function enroll() {
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/courses/enroll-free", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ slug }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Enrollment failed.");
      }

      setMessage(data.message || "Enrollment successful!");

      window.location.href =
        data.redirectTo || "/dashboard/student";
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        className="btn btn-primary"
        onClick={enroll}
        disabled={loading}
      >
        {loading ? "Enrolling..." : "Enroll in Free Course"}
      </button>

      {message && <p role="alert">{message}</p>}
    </div>
  );
}
