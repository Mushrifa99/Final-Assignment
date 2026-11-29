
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
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "Sign in first." },
        { status: 401 }
      );
    }

    if (!user.roles.includes("admin")) {
      return NextResponse.json(
        { error: "Admin access required." },
        { status: 403 }
      );
    }

    const { id: idParam } = await params;
    const id = Number(idParam);

    if (!Number.isSafeInteger(id) || id < 1) {
      return NextResponse.json(
        { error: "Invalid product ID." },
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
      body.action === "approve" ? "approved" : "rejected";

    const [result] = await db().execute<ResultSetHeader>(
      `UPDATE products
       SET status = ?
       WHERE id = ?
         AND status = 'pending'`,
      [newStatus, id]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json(
        { error: "Product not found or already reviewed." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: `Product ${newStatus} successfully.`,
      status: newStatus,
    });
  } catch (error) {
    console.error("Admin product review error:", error);

    return NextResponse.json(
      { error: "Unable to update product status." },
      { status: 500 }
    );
  }
}
