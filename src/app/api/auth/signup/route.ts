
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  hashPassword,
  setSessionCookie,
  dashboardForRole,
  type AppRole,
} from "@/lib/auth";
import { sendEmail } from "@/lib/email";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

export const runtime = "nodejs";

type PublicRole = "buyer" | "seller";

export async function POST(request: Request) {
  let connection;
  let transactionStarted = false;

  try {
    const body = await request.json();

    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const requestedRole = String(body.role ?? "buyer");

    if (name.length < 2 || name.length > 120) {
      return NextResponse.json(
        { error: "Enter a name between 2 and 120 characters." },
        { status: 400 }
      );
    }

    if (
      email.length > 190 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    if (password.length < 10 || password.length > 128) {
      return NextResponse.json(
        { error: "Password must be at least 10 characters." },
        { status: 400 }
      );
    }

    // Public signup allows Buyer and Seller only.
    if (
      requestedRole !== "buyer" &&
      requestedRole !== "seller"
    ) {
      return NextResponse.json(
        { error: "Choose Buyer or Seller." },
        { status: 400 }
      );
    }

    const role: PublicRole = requestedRole;
    const primaryRole: AppRole = role;

    connection = await db().getConnection();

    const [existing] = await connection.execute<
      (RowDataPacket & { id: number })[]
    >(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [email]
    );

    if (existing.length > 0) {
      return NextResponse.json(
        {
          error:
            "An account with this email already exists. Please sign in.",
        },
        { status: 409 }
      );
    }

    // Find role IDs from the roles table.
    const [roleRows] = await connection.execute<
      (RowDataPacket & {
        id: number;
        role_name: PublicRole;
      })[]
    >(
      `SELECT id, role_name
       FROM roles
       WHERE role_name IN ('buyer', 'seller')`
    );

    const roleIds = new Map(
      roleRows.map((item) => [item.role_name, item.id])
    );

    const buyerRoleId = roleIds.get("buyer");
    const sellerRoleId = roleIds.get("seller");

    if (!buyerRoleId || (role === "seller" && !sellerRoleId)) {
      return NextResponse.json(
        { error: "Buyer or Seller role is missing in the database." },
        { status: 500 }
      );
    }

    await connection.beginTransaction();
    transactionStarted = true;

    const passwordHash = await hashPassword(password);

    const [insert] = await connection.execute<ResultSetHeader>(
      `INSERT INTO users
       (name, email, password_hash, role, primary_role, status)
       VALUES (?, ?, ?, ?, ?, 'active')`,
      [name, email, passwordHash, role, primaryRole]
    );

    const userId = insert.insertId;

    // Every account receives an active Buyer role.
    await connection.execute(
      `INSERT INTO user_roles
       (user_id, role_id, role, status)
       VALUES (?, ?, 'buyer', 'active')`,
      [userId, buyerRoleId]
    );

    // Seller signup also receives an active Seller role.
    if (role === "seller" && sellerRoleId) {
      await connection.execute(
        `INSERT INTO user_roles
         (user_id, role_id, role, status)
         VALUES (?, ?, 'seller', 'active')`,
        [userId, sellerRoleId]
      );
    }

    await connection.commit();
    transactionStarted = false;

    let sessionCreated = true;

    try {
      await setSessionCookie(userId);
    } catch (sessionError) {
      sessionCreated = false;
      console.error("Signup session error:", sessionError);
    }

    await sendEmail(
      email,
      "Welcome to GreenMarket",
      `<p>Hello ${name.replace(/[&<>"']/g, "")},</p>
       <p>Your GreenMarket account has been created.</p>`
    ).catch((error) => {
      console.error("Welcome email failed:", error);
    });

    return NextResponse.json(
      {
        ok: true,
        redirectTo: sessionCreated
          ? dashboardForRole(primaryRole)
          : "/login",
        message: sessionCreated
          ? "Your GreenMarket account has been created successfully!"
          : "Your account was created successfully. Please sign in to continue.",
      },
      { status: 201 }
    );
  } catch (error) {
    if (connection && transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Signup rollback error:", rollbackError);
      }
    }

    console.error("Signup error:", error);

    return NextResponse.json(
      { error: "Unable to create your account right now." },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}
