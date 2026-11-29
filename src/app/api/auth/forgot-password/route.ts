
import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";

export const runtime = "nodejs";

type UserRow = RowDataPacket & {
  id: number;
  name: string;
  email: string;
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char] || char);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    if (!email || email.length > 254) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const [users] = await db().execute<UserRow[]>(
      `SELECT id, name, email
       FROM users
       WHERE email = ? AND status = 'active'
       LIMIT 1`,
      [email]
    );

    // Always return the same public message to avoid
    // revealing whether an email belongs to an account.
    if (users[0]) {
      const user = users[0];

      const token = randomBytes(32).toString("hex");
      const tokenHash = createHash("sha256")
        .update(token)
        .digest("hex");

      await db().execute(
        `DELETE FROM password_reset_tokens
         WHERE user_id = ? OR expires_at < NOW()`,
        [user.id]
      );

      await db().execute(
        `INSERT INTO password_reset_tokens
         (user_id, token_hash, expires_at)
         VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 MINUTE))`,
        [user.id, tokenHash]
      );

      const configuredUrl = process.env.APP_URL;

      if (!configuredUrl) {
        throw new Error("APP_URL is not configured.");
      }

      const baseUrl = configuredUrl.replace(/\/+$/, "");

      if (
        process.env.NODE_ENV === "production" &&
        !baseUrl.startsWith("https://")
      ) {
        throw new Error("Production APP_URL must use HTTPS.");
      }

      const resetUrl =
        `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;

      const safeName = escapeHtml(user.name);

      const html = `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#222">
          <h2 style="color:#16a34a">GreenMarket Password Reset</h2>
          <p>Hello ${safeName},</p>
          <p>We received a request to reset your GreenMarket password.</p>
          <p>
            <a href="${resetUrl}"
               style="display:inline-block;background:#16a34a;color:#fff;padding:14px 24px;text-decoration:none;border-radius:8px;font-weight:bold">
              Reset My Password
            </a>
          </p>
          <p>This link expires in 30 minutes and can only be used once.</p>
          <p>If you did not request this, you can safely ignore this email.</p>
          <p>GreenMarket Support</p>
        </div>
      `;

      await sendEmail(
        user.email,
        "Reset your GreenMarket password",
        html
      );
    }

    return NextResponse.json({
      message:
        "If an active account exists for that email, a password reset link will be sent.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);

    return NextResponse.json(
      { error: "Unable to process your request. Please try again later." },
      { status: 500 }
    );
  }
}
