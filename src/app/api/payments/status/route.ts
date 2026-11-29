
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PaymentStatusRow = RowDataPacket & {
  order_number: string;
  status: string;
  total: string | number;
  currency: string;
  provider: string;
  payment_status: string;
};

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "Sign in required." },
        { status: 401 }
      );
    }

    const orderNumber = new URL(request.url).searchParams.get("order");

    if (!orderNumber?.trim()) {
      return NextResponse.json(
        { error: "Order reference required." },
        { status: 400 }
      );
    }

    const [rows] = await db().execute<PaymentStatusRow[]>(
      `SELECT
         o.order_number,
         o.status,
         o.total,
         o.currency,
         p.provider,
         p.status AS payment_status
       FROM orders o
       INNER JOIN payments p ON p.order_id = o.id
       WHERE o.order_number = ?
         AND o.buyer_id = ?
       ORDER BY p.id DESC
       LIMIT 1`,
      [orderNumber.trim(), user.id]
    );

    if (!rows[0]) {
      return NextResponse.json(
        { error: "Order not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { order: rows[0] },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
        },
      }
    );
  } catch (error) {
    console.error("Payment status error:", error);

    return NextResponse.json(
      { error: "Unable to retrieve payment status." },
      { status: 500 }
    );
  }
}
