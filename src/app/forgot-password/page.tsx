
"use client";

import { useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    if (password.length < 10) {
      setError("Password must contain at least 10 characters.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/password-change-requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
          confirmPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to submit your request.");
      }

      setMessage(
        "Your password change request has been submitted successfully. Please wait for admin approval."
      );

      setEmail("");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "15px 16px",
    background: "#101713",
    border: "1px solid #293b30",
    borderRadius: "12px",
    color: "#ffffff",
    fontSize: "14px",
    outline: "none",
    boxSizing: "border-box",
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(ellipse at top left, #123b25 0%, transparent 38%), radial-gradient(ellipse at bottom right, #12301f 0%, transparent 35%), #050907",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "35px 18px",
        color: "#ffffff",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <style jsx>{`
        @keyframes glow {
          0%, 100% { opacity: .35; transform: scale(1); }
          50% { opacity: .7; transform: scale(1.08); }
        }

        @keyframes appear {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .forgot-card {
          width: 100%;
          max-width: 470px;
          padding: 38px;
          background: rgba(11, 19, 14, .94);
          border: 1px solid rgba(34, 197, 94, .28);
          border-radius: 24px;
          box-shadow: 0 0 55px rgba(34, 197, 94, .10);
          backdrop-filter: blur(18px);
          animation: appear .6s ease;
          position: relative;
          z-index: 1;
        }

        .field:focus {
          border-color: #22c55e !important;
          box-shadow: 0 0 0 3px rgba(34, 197, 94, .12);
        }

        .submit-button {
          width: 100%;
          padding: 15px;
          background: linear-gradient(110deg, #16a34a, #22c55e);
          color: #031108;
          border: none;
          border-radius: 12px;
          font-size: 15px;
          font-weight: 800;
          cursor: pointer;
          transition: .25s;
          box-shadow: 0 5px 24px rgba(34, 197, 94, .2);
        }

        .submit-button:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 30px rgba(34, 197, 94, .38);
        }

        .submit-button:disabled {
          opacity: .65;
          cursor: not-allowed;
          transform: none;
        }

        @media (max-width: 520px) {
          .forgot-card { padding: 26px 20px; }
        }
      `}</style>

      {/* Background glow */}
      <div
        style={{
          position: "absolute",
          width: "280px",
          height: "280px",
          borderRadius: "50%",
          background: "#16a34a",
          filter: "blur(120px)",
          opacity: 0.13,
          animation: "glow 5s infinite",
          top: "10%",
          left: "5%",
        }}
      />

      <div className="forgot-card">
        {/* Logo / brand */}
        <div style={{ textAlign: "center", marginBottom: "30px" }}>
          <Link href="/" style={{ textDecoration: "none" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "10px",
                marginBottom: "25px",
              }}
            >
              <img
                src="/images/logo.svg"
                alt="GreenMarket"
                style={{ width: "43px", height: "43px", objectFit: "contain" }}
              />
              <span
                style={{
                  fontSize: "25px",
                  fontWeight: 900,
                  color: "#ffffff",
                }}
              >
                Green<span style={{ color: "#22c55e" }}>Market</span>
              </span>
            </div>
          </Link>

          <div
            style={{
              width: "70px",
              height: "70px",
              margin: "0 auto 20px",
              borderRadius: "22px",
              background: "rgba(34,197,94,.12)",
              border: "1px solid rgba(34,197,94,.35)",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              fontSize: "32px",
              boxShadow: "0 0 25px rgba(34,197,94,.12)",
            }}
          >
            🔐
          </div>

          <h1
            style={{
              fontSize: "29px",
              fontWeight: 850,
              margin: "0 0 10px",
              letterSpacing: "-.7px",
            }}
          >
            Forgot Password?
          </h1>

          <p
            style={{
              color: "#9ca3af",
              fontSize: "14px",
              lineHeight: 1.7,
              margin: 0,
            }}
          >
            Create a new password and send a request
            <br />
            to our admin team for approval.
          </p>
        </div>

        {/* Success message */}
        {message && (
          <div
            role="status"
            style={{
              padding: "15px",
              borderRadius: "12px",
              background: "rgba(22,163,74,.12)",
              border: "1px solid #16a34a",
              color: "#86efac",
              fontSize: "13px",
              lineHeight: 1.6,
              marginBottom: "20px",
            }}
          >
            <strong>✓ Request submitted!</strong>
            <br />
            {message}
          </div>
        )}

        {/* Error message */}
        {error && (
          <div
            role="alert"
            style={{
              padding: "13px",
              borderRadius: "12px",
              background: "rgba(220,38,38,.12)",
              border: "1px solid #dc2626",
              color: "#fca5a5",
              fontSize: "13px",
              marginBottom: "20px",
            }}
          >
            ⚠ {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Email */}
          <div style={{ marginBottom: "19px" }}>
            <label
              htmlFor="email"
              style={{
                display: "block",
                fontSize: "13px",
                fontWeight: 700,
                marginBottom: "9px",
                color: "#d1d5db",
              }}
            >
              Registered Email Address
            </label>

            <input
              id="email"
              className="field"
              type="email"
              placeholder="Enter your registered email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              style={inputStyle}
            />
          </div>

          {/* New password */}
          <div style={{ marginBottom: "19px" }}>
            <label
              htmlFor="password"
              style={{
                display: "block",
                fontSize: "13px",
                fontWeight: 700,
                marginBottom: "9px",
                color: "#d1d5db",
              }}
            >
              New Password
            </label>

            <div style={{ position: "relative" }}>
              <input
                id="password"
                className="field"
                type={showPassword ? "text" : "password"}
                placeholder="Create a new password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
                style={{ ...inputStyle, paddingRight: "65px" }}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: "absolute",
                  right: "13px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "transparent",
                  color: "#22c55e",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: 700,
                }}
              >
                {showPassword ? "HIDE" : "SHOW"}
              </button>
            </div>
          </div>

          {/* Confirm password */}
          <div style={{ marginBottom: "15px" }}>
            <label
              htmlFor="confirmPassword"
              style={{
                display: "block",
                fontSize: "13px",
                fontWeight: 700,
                marginBottom: "9px",
                color: "#d1d5db",
              }}
            >
              Confirm New Password
            </label>

            <div style={{ position: "relative" }}>
              <input
                id="confirmPassword"
                className="field"
                type={showConfirm ? "text" : "password"}
                placeholder="Confirm your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                autoComplete="new-password"
                style={{ ...inputStyle, paddingRight: "65px" }}
              />

              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                style={{
                  position: "absolute",
                  right: "13px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "transparent",
                  color: "#22c55e",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: 700,
                }}
              >
                {showConfirm ? "HIDE" : "SHOW"}
              </button>
            </div>
          </div>

          <p
            style={{
              fontSize: "12px",
              color: "#87948b",
              margin: "0 0 23px",
            }}
          >
            Password must contain at least 10 characters.
          </p>

          <button
            type="submit"
            className="submit-button"
            disabled={loading}
          >
            {loading ? "Submitting Request..." : "Submit Password Request →"}
          </button>
        </form>

        <div
          style={{
            textAlign: "center",
            borderTop: "1px solid #243329",
            marginTop: "27px",
            paddingTop: "22px",
          }}
        >
          <Link
            href="/login"
            style={{
              color: "#22c55e",
              fontSize: "14px",
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            ← Back to Login
          </Link>
        </div>

        <p
          style={{
            textAlign: "center",
            color: "#647067",
            fontSize: "11px",
            margin: "22px 0 0",
          }}
        >
          Your request must be reviewed by an administrator.
        </p>
      </div>
    </main>
  );
}
