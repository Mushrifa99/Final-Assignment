
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";

export const runtime = "nodejs";

type ResetTokenRow = RowDataPacket & {
  id: number;
  user_id: number;
};

export async function POST(request: Request) {
  const connection = await db().getConnection();

  try {
    const body = await request.json();

    const token =
      typeof body.token === "string" ? body.token : "";

    const password =
      typeof body.password === "string" ? body.password : "";

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return NextResponse.json(
        { error: "Invalid or expired reset link." },
        { status: 400 }
      );
    }

    if (password.length < 8 || password.length > 128) {
      return NextResponse.json(
        { error: "Password must contain 8–128 characters." },
        { status: 400 }
      );
    }

    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const passwordHash = await hashPassword(password);

    await connection.beginTransaction();

    const [rows] = await connection.execute<ResetTokenRow[]>(
      `SELECT id, user_id
       FROM password_reset_tokens
       WHERE token_hash = ?
         AND used_at IS NULL
         AND expires_at > NOW()
       LIMIT 1
       FOR UPDATE`,
      [tokenHash]
    );

    const reset = rows[0];

    if (!reset) {
      await connection.rollback();

      return NextResponse.json(
        { error: "This reset link is invalid, expired or already used." },
        { status: 400 }
      );
    }

    const [userResult] = await connection.execute(
      `UPDATE users
       SET password_hash = ?
       WHERE id = ? AND status = 'active'`,
      [passwordHash, reset.user_id]
    );

    if ((userResult as { affectedRows: number }).affectedRows !== 1) {
      await connection.rollback();

      return NextResponse.json(
        { error: "Unable to update this account password." },
        { status: 400 }
      );
    }

    await connection.execute(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE id = ?`,
      [reset.id]
    );

    await connection.execute(
      `DELETE FROM password_reset_tokens
       WHERE user_id = ? AND id <> ?`,
      [reset.user_id, reset.id]
    );

    await connection.commit();

    return NextResponse.json({
      message: "Your password has been reset successfully. Please sign in.",
    });
  } catch (error) {
    await connection.rollback();

    console.error("Reset password error:", error);

    return NextResponse.json(
      { error: "Unable to reset password. Please try again." },
      { status: 500 }
    );
  } finally {
    connection.release();
  }
}
