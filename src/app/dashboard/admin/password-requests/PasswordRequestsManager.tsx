
"use client";

import { useCallback, useEffect, useState } from "react";

type PasswordRequest = {
  id: number;
  email: string;
  status: "pending" | "approved" | "rejected";
  requested_at: string;
};

export default function PasswordRequestsManager() {
  const [requests, setRequests] = useState<PasswordRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/password-change-requests", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Unable to load requests.");
        return;
      }

      setRequests(data.requests || []);
    } catch {
      setError("Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function reviewRequest(
    requestId: number,
    action: "approve" | "reject"
  ) {
    const confirmed = window.confirm(
      action === "approve"
        ? "Approve this request and change the user's password?"
        : "Reject this password change request?"
    );

    if (!confirmed) return;

    setBusyId(requestId);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/password-change-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Unable to process request.");
      } else {
        setMessage(data.message);
        await loadRequests();
      }
    } catch {
      setError("Unable to connect to the server.");
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = requests.filter(
    (item) => item.status === "pending"
  ).length;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-white">
            Password Change Requests
          </h1>
          <p className="mt-2 text-sm text-gray-400">
            Review and approve buyer and seller password requests.
          </p>
        </div>

        <button
          onClick={loadRequests}
          className="rounded-lg border border-green-500/40 px-4 py-2 text-sm text-green-400 hover:bg-green-500/10"
        >
          Refresh
        </button>
      </div>

      <div className="rounded-xl border border-green-500/20 bg-gray-900 p-5">
        <p className="text-sm text-gray-400">Pending Requests</p>
        <p className="mt-1 text-3xl font-bold text-green-400">
          {pendingCount}
        </p>
      </div>

      {error && (
        <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </p>
      )}

      {message && (
        <p className="rounded-lg bg-green-500/10 p-3 text-sm text-green-400">
          {message}
        </p>
      )}

      {loading ? (
        <p className="py-8 text-center text-gray-400">
          Loading requests...
        </p>
      ) : requests.length === 0 ? (
        <div className="rounded-xl border border-gray-800 p-8 text-center text-gray-400">
          No password change requests found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-gray-900 text-gray-300">
              <tr>
                <th className="p-4">User Email</th>
                <th className="p-4">Requested Date</th>
                <th className="p-4">Status</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>

            <tbody>
              {requests.map((item) => (
                <tr key={item.id} className="border-t border-gray-800">
                  <td className="p-4 text-white">{item.email}</td>
                  <td className="p-4 text-gray-400">
                    {new Date(item.requested_at).toLocaleString()}
                  </td>
                  <td className="p-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        item.status === "pending"
                          ? "bg-yellow-500/10 text-yellow-400"
                          : item.status === "approved"
                            ? "bg-green-500/10 text-green-400"
                            : "bg-red-500/10 text-red-400"
                      }`}
                    >
                      {item.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="p-4">
                    {item.status === "pending" ? (
                      <div className="flex gap-2">
                        <button
                          disabled={busyId !== null}
                          onClick={() =>
                            reviewRequest(item.id, "approve")
                          }
                          className="rounded-md bg-green-600 px-3 py-2 text-xs font-semibold text-white hover:bg-green-500 disabled:opacity-50"
                        >
                          {busyId === item.id ? "Please wait..." : "Approve"}
                        </button>

                        <button
                          disabled={busyId !== null}
                          onClick={() =>
                            reviewRequest(item.id, "reject")
                          }
                          className="rounded-md bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-gray-500">Reviewed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
