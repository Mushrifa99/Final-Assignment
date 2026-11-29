
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setToken(params.get("token") || "");
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage("");
    setError("");

    if (!token) {
      setError("Reset link is missing or invalid.");
      return;
    }

    if (password.length < 8 || password.length > 128) {
      setError("Password must contain 8–128 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Password reset failed.");
      }

      setCompleted(true);
      setMessage(data.message);
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-black px-4 py-16 text-white">
      <div className="mx-auto max-w-md rounded-2xl border border-green-500/30 bg-zinc-950 p-8 shadow-[0_0_30px_rgba(34,197,94,0.12)]">
        <h1 className="mb-2 text-3xl font-bold">
          Reset Password
        </h1>

        <p className="mb-6 text-sm text-gray-400">
          Create a new password for your GreenMarket account.
        </p>

        {!token ? (
          <p className="rounded-lg bg-red-950 p-3 text-sm text-red-300">
            No reset token was found. Please request a new reset link.
          </p>
        ) : completed ? (
          <>
            <p role="status" className="rounded-lg bg-green-950 p-3 text-sm text-green-300">
              {message}
            </p>

            <Link
              href="/login"
              className="mt-5 block rounded-lg bg-green-500 px-5 py-3 text-center font-semibold text-black hover:bg-green-400"
            >
              Go to Login
            </Link>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm">New password</span>
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter new password"
                className="w-full rounded-lg border border-white/15 bg-black px-4 py-3 text-white outline-none focus:border-green-500"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm">Confirm password</span>
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Confirm new password"
                className="w-full rounded-lg border border-white/15 bg-black px-4 py-3 text-white outline-none focus:border-green-500"
              />
            </label>

            {error && (
              <p role="alert" className="rounded-lg bg-red-950 p-3 text-sm text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-green-500 px-5 py-3 font-semibold text-black hover:bg-green-400 disabled:opacity-50"
            >
              {loading ? "Updating password..." : "Reset Password"}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-gray-400">
          <Link href="/login" className="text-green-400 hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </main>
  );
}
