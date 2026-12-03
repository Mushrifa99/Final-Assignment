
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { hashPassword, getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

type UserRow = RowDataPacket & {
  id: number;
  email: string;
};

type RequestRow = RowDataPacket & {
  id: number;
  email: string;
  status: string;
  requested_at: Date;
};

async function isAdmin() {
  const user = await getCurrentUser();
  return user?.roles.includes("admin") ? user : null;
}

// Submit a password change request
export async function POST(request: Request) {
  try {
    const body = await request.json();

    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const confirmPassword = String(body.confirmPassword ?? "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (password.length < 10 || password.length > 128) {
      return NextResponse.json(
        { error: "Password must contain 10–128 characters." },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: "Passwords do not match." },
        { status: 400 }
      );
    }

    const [users] = await db().execute<UserRow[]>(
      `SELECT id, email
       FROM users
       WHERE email = ? AND status = 'active'
       LIMIT 1`,
      [email]
    );

    if (!users[0]) {
      return NextResponse.json(
        { error: "No active account found with this email." },
        { status: 404 }
      );
    }

    const passwordHash = await hashPassword(password);

    const [pending] = await db().execute<RowDataPacket[]>(
      `SELECT id
       FROM password_change_requests
       WHERE user_id = ? AND status = 'pending'
       LIMIT 1`,
      [users[0].id]
    );

    if (pending.length > 0) {
      return NextResponse.json(
        { error: "You already have a pending password request." },
        { status: 409 }
      );
    }

    await db().execute(
      `INSERT INTO password_change_requests
       (user_id, email, password_hash, status)
       VALUES (?, ?, ?, 'pending')`,
      [users[0].id, users[0].email, passwordHash]
    );

    return NextResponse.json({
      ok: true,
      message: "Your password change request has been submitted for admin approval.",
    });
  } catch (error) {
    console.error("Password request error:", error);

    return NextResponse.json(
      { error: "Unable to submit your request." },
      { status: 500 }
    );
  }
}

// Admin: view pending requests
export async function GET() {
  try {
    const admin = await isAdmin();

    if (!admin) {
      return NextResponse.json(
        { error: "Admin access required." },
        { status: 403 }
      );
    }

    const [rows] = await db().execute<RequestRow[]>(
      `SELECT id, email, status, requested_at
       FROM password_change_requests
       ORDER BY requested_at DESC`
    );

    return NextResponse.json({ requests: rows });
  } catch (error) {
    console.error("Load password requests error:", error);

    return NextResponse.json(
      { error: "Unable to load password requests." },
      { status: 500 }
    );
  }
}

// Admin: approve or reject a request
export async function PATCH(request: Request) {
  const admin = await isAdmin();

  if (!admin) {
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403 }
    );
  }

  const connection = await db().getConnection();

  try {
    const body = await request.json();
    const requestId = Number(body.requestId);
    const action = String(body.action ?? "");

    if (!Number.isSafeInteger(requestId) || requestId < 1) {
      return NextResponse.json(
        { error: "Invalid request ID." },
        { status: 400 }
      );
    }

    if (!["approve", "reject"].includes(action)) {
      return NextResponse.json(
        { error: "Invalid approval action." },
        { status: 400 }
      );
    }

    await connection.beginTransaction();

    const [rows] = await connection.execute<
      (RowDataPacket & {
        id: number;
        user_id: number;
        password_hash: string;
      })[]
    >(
      `SELECT id, user_id, password_hash
       FROM password_change_requests
       WHERE id = ? AND status = 'pending'
       LIMIT 1
       FOR UPDATE`,
      [requestId]
    );

    const item = rows[0];

    if (!item) {
      await connection.rollback();
      return NextResponse.json(
        { error: "Request not found or already reviewed." },
        { status: 404 }
      );
    }

    if (action === "approve") {
      const [update] = await connection.execute(
        `UPDATE users
         SET password_hash = ?
         WHERE id = ? AND status = 'active'`,
        [item.password_hash, item.user_id]
      );

      if ((update as { affectedRows: number }).affectedRows !== 1) {
        await connection.rollback();
        return NextResponse.json(
          { error: "The user account is not active." },
          { status: 400 }
        );
      }
    }

    await connection.execute(
      `UPDATE password_change_requests
       SET status = ?, reviewed_at = NOW(), reviewed_by = ?
       WHERE id = ?`,
      [action === "approve" ? "approved" : "rejected", admin.id, requestId]
    );

    await connection.commit();

    return NextResponse.json({
      ok: true,
      message:
        action === "approve"
          ? "Password request approved. The user's password has been updated."
          : "Password request rejected. The user's password was not changed.",
    });
  } catch (error) {
    await connection.rollback();
    console.error("Review password request error:", error);

    return NextResponse.json(
      { error: "Unable to process this request." },
      { status: 500 }
    );
  } finally {
    connection.release();
  }
}
