
"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Role = "buyer" | "seller";

export default function SignupForm() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("buyer");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          role,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Signup failed.");
      }

      setNotice(data.message || "Account created successfully!");

      if (data.redirectTo) {
        router.push(data.redirectTo);
      } else {
        router.push("/dashboard");
      }

      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to create account."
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
        <span className="badge">Join GreenMarket</span>

        <h1 style={{ fontSize: "2rem", marginTop: "1rem" }}>
          Create your account
        </h1>

        <p>
          One account gives you access to marketplace and learning
          features.
        </p>

        <div className="field">
          <label htmlFor="name">Full name</label>
          <input
            id="name"
            className="input"
            autoComplete="name"
            required
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="signup-email">Email address</label>
          <input
            id="signup-email"
            type="email"
            className="input"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="signup-password">
            Password (at least 10 characters)
          </label>
          <input
            id="signup-password"
            type="password"
            className="input"
            autoComplete="new-password"
            required
            minLength={10}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="role">I want to join as</label>

          <select
            id="role"
            className="input"
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
          >
            <option value="buyer">Buyer</option>
            <option value="seller">Seller</option>
          </select>
        </div>

        {role === "seller" && (
          <p>
            Your Seller account will be active immediately. Products
            you upload will need Admin approval before appearing in
            the marketplace.
          </p>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {notice && (
          <p className="form-success" role="status">
            {notice}
          </p>
        )}

        <button
          className="btn btn-primary btn-block"
          disabled={busy}
        >
          {busy ? "Creating account..." : "Create account"}
        </button>

        <p className="auth-switch">
          Already registered?{" "}
          <Link href="/login" className="glow-text">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
