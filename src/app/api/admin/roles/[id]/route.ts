
import { NextResponse } from "next/server";
import type { ResultSetHeader } from "mysql2";

import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  request: Request,
  { params }: RouteContext
) {
  try {
    const admin = await getCurrentUser();

    if (!admin) {
      return NextResponse.json(
        { error: "Sign in first." },
        { status: 401 }
      );
    }

    if (!admin.roles.includes("admin")) {
      return NextResponse.json(
        { error: "Admin access required." },
        { status: 403 }
      );
    }

    const { id: idParam } = await params;
    const id = Number(idParam);

    if (!Number.isSafeInteger(id) || id < 1) {
      return NextResponse.json(
        { error: "Invalid role request ID." },
        { status: 400 }
      );
    }

    let body: { action?: string };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    if (
      body.action !== "approve" &&
      body.action !== "reject"
    ) {
      return NextResponse.json(
        { error: "Choose approve or reject." },
        { status: 400 }
      );
    }

    const newStatus =
      body.action === "approve" ? "active" : "rejected";

    const [result] = await db().execute<ResultSetHeader>(
      `UPDATE user_roles
       SET status = ?
       WHERE id = ?
         AND role = 'seller'
         AND status = 'pending'`,
      [newStatus, id]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json(
        { error: "Pending Seller request not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: `Seller role ${newStatus} successfully.`,
      status: newStatus,
    });
  } catch (error) {
    console.error("Admin role review error:", error);

    return NextResponse.json(
      { error: "Unable to update Seller role." },
      { status: 500 }
    );
  }
}
