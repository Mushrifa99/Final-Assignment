
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

interface CourseRow extends RowDataPacket {
  id: number;
  price: number;
}

interface EnrollmentRow extends RowDataPacket {
  id: number;
  status: string;
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please sign in first." },
        { status: 401 }
      );
    }

    // Allow Buyer and Seller accounts to enroll.
    const canEnroll =
      user.roles.includes("buyer") ||
      user.roles.includes("seller");

    if (!canEnroll) {
      return NextResponse.json(
        { error: "Buyer or Seller access is required." },
        { status: 403 }
      );
    }

    const { slug } = await params;

    const [courses] = await db().execute<CourseRow[]>(
      `SELECT id, price
       FROM courses
       WHERE slug = ? AND status = 'approved'
       LIMIT 1`,
      [slug]
    );

    const course = courses[0];

    if (!course) {
      return NextResponse.json(
        { error: "Course not found." },
        { status: 404 }
      );
    }

    if (Number(course.price) !== 0) {
      return NextResponse.json(
        { error: "This course requires payment." },
        { status: 400 }
      );
    }

    await db().execute<ResultSetHeader>(
      `INSERT INTO enrollments
       (course_id, student_id, payment_id, status)
       VALUES (?, ?, NULL, 'active')
       ON DUPLICATE KEY UPDATE
       status = IF(status = 'completed', 'completed', 'active')`,
      [course.id, user.id]
    );

    const [enrollments] = await db().execute<EnrollmentRow[]>(
      `SELECT id, status
       FROM enrollments
       WHERE course_id = ? AND student_id = ?
       LIMIT 1`,
      [course.id, user.id]
    );

    return NextResponse.json({
      success: true,
      message: "You are successfully enrolled!",
      enrollment: enrollments[0],
    });
  } catch (error) {
    console.error("Course enrollment error:", error);

    return NextResponse.json(
      { error: "Unable to enroll. Please try again." },
      { status: 500 }
    );
  }
}
