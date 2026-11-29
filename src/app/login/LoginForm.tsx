
"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setError("Please enter your email and password.");
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setBusy(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: cleanEmail,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Sign in failed.");
      }

      router.replace(data.redirectTo || "/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <form
        className="panel auth-box auth-glow-form"
        onSubmit={submit}
      >
        <span className="badge">Welcome to GreenMarket</span>

        <h1 style={{ fontSize: "2rem", marginTop: "1rem" }}>
          Welcome back
        </h1>

        <p>
          Sign in to continue to your marketplace or learning dashboard.
        </p>

        <div className="field">
          <label htmlFor="email">Email address</label>

          <input
            id="email"
            type="email"
            className="input"
            placeholder="Enter your email"
            autoComplete="email"
            required
            value={email}
            disabled={busy}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>

          <input
            id="password"
            type="password"
            className="input"
            placeholder="Enter your password"
            autoComplete="current-password"
            required
            value={password}
            disabled={busy}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div style={{ textAlign: "right", marginBottom: "1rem" }}>
          <Link href="/forgot-password" className="glow-text">
            Forgot password?
          </Link>
        </div>

        {error && (
          <p className="form-error" role="alert" aria-live="polite">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="btn btn-primary btn-block"
          disabled={busy}
        >
          {busy ? "Signing in..." : "Sign in"}
        </button>

        <p className="auth-switch">
          New to GreenMarket?{" "}
          <Link href="/signup" className="glow-text">
            Create an account
          </Link>
        </p>
      </form>
    </div>
  );
}
