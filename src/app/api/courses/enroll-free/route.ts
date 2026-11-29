
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { error: "Please sign in first." },
      { status: 401 }
    );
  }

  if (!user.roles.includes("buyer")) {
    return NextResponse.json(
      { error: "Buyer access is required." },
      { status: 403 }
    );
  }

  let body: { slug?: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 }
    );
  }

  const slug = String(body.slug || "").trim();

  if (!slug) {
    return NextResponse.json(
      { error: "Course reference is required." },
      { status: 400 }
    );
  }

  const connection = await db().getConnection();

  try {
    await connection.beginTransaction();

    const [courses] = await connection.execute<
      (RowDataPacket & {
        id: number;
        price: string;
        status: string;
      })[]
    >(
      `SELECT id, price, status
       FROM courses
       WHERE slug = ?
       LIMIT 1
       FOR UPDATE`,
      [slug]
    );

    const course = courses[0];

    if (!course || course.status !== "approved") {
      await connection.rollback();

      return NextResponse.json(
        { error: "This course is unavailable." },
        { status: 404 }
      );
    }

    if (Number(course.price) !== 0) {
      await connection.rollback();

      return NextResponse.json(
        { error: "This course requires payment." },
        { status: 400 }
      );
    }

    await connection.execute(
      `INSERT INTO enrollments
        (course_id, student_id, payment_id, status)
       VALUES (?, ?, NULL, 'active')
       ON DUPLICATE KEY UPDATE
        status = IF(status = 'cancelled', 'active', status)`,
      [course.id, user.id]
    );

    await connection.commit();

    return NextResponse.json({
      success: true,
      message: "Successfully enrolled in the free course.",
      redirectTo: "/dashboard/student"
    });

  } catch (error) {
    await connection.rollback();
    console.error("Free course enrolment error:", error);

    return NextResponse.json(
      { error: "Unable to enrol in this course." },
      { status: 500 }
    );

  } finally {
    connection.release();
  }
}
