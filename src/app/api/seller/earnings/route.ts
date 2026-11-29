
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!user.roles.includes("seller")) {
      return NextResponse.json(
        { error: "Seller access required" },
        { status: 403 }
      );
    }

    const [rows] = await db().execute(
      `SELECT
         id,
         order_item_id,
         gross_amount,
         commission_amount,
         net_amount,
         currency,
         status,
         created_at
       FROM seller_earnings
       WHERE seller_id = ?
       ORDER BY created_at DESC`,
      [user.id]
    );

    return NextResponse.json({
      success: true,
      earnings: rows
    });

  } catch (error) {
    console.error("Seller earnings error:", error);

    return NextResponse.json(
      { error: "Unable to load seller earnings" },
      { status: 500 }
    );
  }
}
