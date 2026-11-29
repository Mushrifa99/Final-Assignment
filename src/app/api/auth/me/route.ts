
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2";

export const runtime = "nodejs";

interface EnrollmentCheckRow extends RowDataPacket {
  has_course_enrollment: number;
}

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { user: null, hasCourseEnrollment: false },
        { status: 401 }
      );
    }

    const [rows] = await db().execute<EnrollmentCheckRow[]>(
      `SELECT EXISTS (
        SELECT 1
        FROM enrollments
        WHERE student_id = ?
      ) AS has_course_enrollment`,
      [user.id]
    );

    return NextResponse.json({
      user,
      hasCourseEnrollment:
        Number(rows[0]?.has_course_enrollment) > 0,
    });
  } catch (error) {
    console.error("Auth check error:", error);

    return NextResponse.json(
      { user: null, hasCourseEnrollment: false },
      { status: 500 }
    );
  }
}
