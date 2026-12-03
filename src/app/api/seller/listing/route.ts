
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please sign in." },
        { status: 401 }
      );
    }

    const [products] = await db().execute<RowDataPacket[]>(
      `SELECT
        p.id,
        p.title,
        p.description,
        p.type,
        p.price,
        p.old_price,
        p.currency,
        p.front_image,
        p.back_image,
        p.status,
        p.slug,
        c.slug AS category
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.seller_id = ?
       ORDER BY p.created_at DESC`,
      [user.id]
    );

    const [categories] = await db().execute<RowDataPacket[]>(
      `SELECT id, name, slug FROM categories ORDER BY name`
    );

    return NextResponse.json({
      products,
      categories,
      services: [],
    });
  } catch (error) {
    console.error("Seller listings API error:", error);

    return NextResponse.json(
      { error: "Could not load seller products." },
      { status: 500 }
    );
  }
}
