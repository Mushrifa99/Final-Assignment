
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  dashboardForRole,
  setSessionCookie,
  verifyPassword,
  type AppRole,
} from "@/lib/auth";
import type { RowDataPacket } from "mysql2";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    console.log("LOGIN API CALLED");
console.log("Email received:", body.email);
console.log("Password received:", Boolean(body.password));

    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    // Validate input
    if (!email || !password) {
      return NextResponse.json(
        { error: "Please enter your email and password." },
        { status: 400 }
      );
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    // Find account in MySQL
    const [rows] = await db().execute<
      (RowDataPacket & {
        id: number;
        name: string;
        email: string;
        password_hash: string;
        primary_role: AppRole;
        status: string;
      })[]
    >(
      `SELECT id, name, email, password_hash, primary_role, status
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email]
    );

    const user = rows[0];

    if (!user || user.status !== "active") {
      return NextResponse.json(
        { error: "Account not found or not active." },
        { status: 401 }
      );
    }

    // Verify password
    const passwordIsValid = await verifyPassword(
      password,
      user.password_hash
    );

    if (!passwordIsValid) {
      return NextResponse.json(
        { error: "Incorrect email or password." },
        { status: 401 }
      );
    }

    // Get active roles
    const [roleRows] = await db().execute<
      (RowDataPacket & { role: AppRole })[]
    >(
      `SELECT role
       FROM user_roles
       WHERE user_id = ? AND status = 'active'`,
      [user.id]
    );

    const roles = roleRows.map((row) => row.role);

    const preferredRole = roles.includes(user.primary_role)
      ? user.primary_role
      : roles[0] ?? "buyer";

    // Create login session
    await setSessionCookie(user.id);

    return NextResponse.json({
      ok: true,
      message: "Login successful!",
      redirectTo: dashboardForRole(preferredRole),
      roles,
      name: user.name,
    });
   } catch (error) {
  console.error("LOGIN API ACTUAL ERROR:", error);

  return NextResponse.json(
    {
      error: "Login failed. Check the VS Code terminal.",
    },
    { status: 500 }
  );
}
}