
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { RowDataPacket } from "mysql2";

import DashboardNav from "@/components/DashboardNav";
import { requireRole } from "@/lib/roles";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Student Dashboard | GreenMarket",
};

type StatsRow = RowDataPacket & {
  enrolled_courses: number;
  lessons_completed: number;
  certificates: number;
};

type EnrollmentCheckRow = RowDataPacket & {
  total: number;
};

type CourseRow = RowDataPacket & {
  enrollment_id: number;
  title: string;
  slug: string;
  description: string | null;
  thumbnail: string | null;
  level: string | null;
  enrollment_status: string;
  progress_percent: number | string;
  enrolled_at: Date | string;
};

type AssignmentRow = RowDataPacket & {
  id: number;
  title: string;
  description: string | null;
  course_title: string;
  due_date: Date | string | null;
  submission_status: string | null;
  marks: number | string | null;
  feedback: string | null;
};

type CertificateRow = RowDataPacket & {
  certificate_code: string;
  issued_at: Date | string;
  course_title: string;
};

function formatDate(value: Date | string | null) {
  if (!value) return "No deadline";

  return new Date(value).toLocaleDateString("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default async function StudentDashboard() {
  // Only signed-in buyers can access Student Learning.
  const user = await requireRole("buyer");

  // Check whether the buyer has an active or completed course.
  const [enrollmentCheck] = await db().execute<EnrollmentCheckRow[]>(
    `SELECT COUNT(*) AS total
     FROM enrollments
     WHERE student_id = ?
       AND status IN ('active', 'completed')`,
    [user.id]
  );

  // Buyers without course enrollment use the normal Buyer Dashboard.
  if (Number(enrollmentCheck[0]?.total || 0) === 0) {
    redirect("/dashboard/buyer");
  }

  const [statsRows] = await db().execute<StatsRow[]>(
    `SELECT
      (
        SELECT COUNT(*)
        FROM enrollments
        WHERE student_id = ?
          AND status IN ('active', 'completed')
      ) AS enrolled_courses,

      (
        SELECT COUNT(*)
        FROM lesson_progress lp
        JOIN enrollments e ON e.id = lp.enrollment_id
        WHERE e.student_id = ?
          AND e.status IN ('active', 'completed')
          AND lp.completed = 1
      ) AS lessons_completed,

      (
        SELECT COUNT(*)
        FROM certificates cert
        JOIN enrollments e ON e.id = cert.enrollment_id
        WHERE e.student_id = ?
      ) AS certificates`,
    [user.id, user.id, user.id]
  );

  const [courses] = await db().execute<CourseRow[]>(
    `SELECT
      e.id AS enrollment_id,
      c.title,
      c.slug,
      c.description,
      c.thumbnail,
      c.level,
      e.status AS enrollment_status,
      e.progress_percent,
      e.enrolled_at
    FROM enrollments e
    JOIN courses c ON c.id = e.course_id
    WHERE e.student_id = ?
      AND e.status IN ('active', 'completed')
    ORDER BY e.enrolled_at DESC`,
    [user.id]
  );

  const [assignments] = await db().execute<AssignmentRow[]>(
    `SELECT
      a.id,
      a.title,
      a.description,
      a.due_date,
      c.title AS course_title,

      (
        SELECT s.status
        FROM assignment_submissions s
        WHERE s.assignment_id = a.id
          AND s.student_id = ?
        ORDER BY s.submitted_at DESC
        LIMIT 1
      ) AS submission_status,

      (
        SELECT s.marks
        FROM assignment_submissions s
        WHERE s.assignment_id = a.id
          AND s.student_id = ?
        ORDER BY s.submitted_at DESC
        LIMIT 1
      ) AS marks,

      (
        SELECT s.feedback
        FROM assignment_submissions s
        WHERE s.assignment_id = a.id
          AND s.student_id = ?
        ORDER BY s.submitted_at DESC
        LIMIT 1
      ) AS feedback

    FROM assignments a
    JOIN courses c ON c.id = a.course_id
    JOIN enrollments e ON e.course_id = a.course_id
    WHERE e.student_id = ?
      AND e.status IN ('active', 'completed')
    ORDER BY a.due_date IS NULL, a.due_date ASC
    LIMIT 8`,
    [user.id, user.id, user.id, user.id]
  );

  const [certificates] = await db().execute<CertificateRow[]>(
    `SELECT
      cert.certificate_code,
      cert.issued_at,
      c.title AS course_title
    FROM certificates cert
    JOIN enrollments e ON e.id = cert.enrollment_id
    JOIN courses c ON c.id = e.course_id
    WHERE e.student_id = ?
    ORDER BY cert.issued_at DESC`,
    [user.id]
  );

  const stats = statsRows[0];

  return (
    <main className="container dash">
      <DashboardNav
        active="/dashboard/student"
        roles={user.roles}
      />

      <section>
        <div className="dash-heading">
          <div>
            <h1 style={{ fontSize: "2rem" }}>
              Student Dashboard
            </h1>
            <p>
              Welcome, {user.name}. Continue your learning journey.
            </p>
          </div>
        </div>

        {/* Learning statistics */}
        <div className="stats">
          <div className="stat">
            <span>Enrolled Courses</span>
            <strong>{stats?.enrolled_courses ?? 0}</strong>
          </div>

          <div className="stat">
            <span>Completed Lessons</span>
            <strong>{stats?.lessons_completed ?? 0}</strong>
          </div>

          <div className="stat">
            <span>Certificates</span>
            <strong>{stats?.certificates ?? 0}</strong>
          </div>
        </div>

        {/* My courses */}
        <div className="panel">
          <div className="dash-heading">
            <div>
              <h2>My Learning</h2>
              <p className="muted">
                Continue your enrolled courses.
              </p>
            </div>

            <Link href="/courses" className="btn btn-primary btn-sm">
              Explore Courses
            </Link>
          </div>

          {courses.length === 0 ? (
            <div className="empty-state">
              <h3>No enrolled courses yet</h3>
              <p>Explore our courses and start learning.</p>
              <Link href="/courses" className="btn btn-primary">
                Browse Courses
              </Link>
            </div>
          ) : (
            <div className="dashboard-tiles">
              {courses.map((course) => {
                const progress = Math.min(
                  100,
                  Math.max(0, Number(course.progress_percent) || 0)
                );

                return (
                  <div className="panel" key={course.enrollment_id}>
                    {course.thumbnail && (
                      <img
                        src={course.thumbnail}
                        alt={course.title}
                        style={{
                          width: "100%",
                          height: "170px",
                          objectFit: "cover",
                          borderRadius: "10px",
                          marginBottom: "12px",
                        }}
                      />
                    )}

                    <h3>{course.title}</h3>

                    <p className="muted">
                      {course.level || "Beginner"} ·{" "}
                      {course.enrollment_status}
                    </p>

                    <div style={{ margin: "16px 0" }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: "7px",
                        }}
                      >
                        <span>Learning Progress</span>
                        <strong>{progress.toFixed(0)}%</strong>
                      </div>

                      <div
                        style={{
                          height: "9px",
                          background: "var(--border, #333)",
                          borderRadius: "20px",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${progress}%`,
                            height: "100%",
                            background: "#16a34a",
                            borderRadius: "20px",
                          }}
                        />
                      </div>
                    </div>

                    <p className="muted">
                      Enrolled: {formatDate(course.enrolled_at)}
                    </p>

                    <Link
                      href={`/courses/${encodeURIComponent(course.slug)}`}
                      className="btn btn-primary btn-sm"
                    >
                      Continue Learning
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Assignments */}
        <div className="panel">
          <h2>My Assignments</h2>
          <p className="muted">
            Check your course assignments, submission status and feedback.
          </p>

          {assignments.length === 0 ? (
            <p>No assignments available yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Assignment</th>
                    <th>Course</th>
                    <th>Due Date</th>
                    <th>Status</th>
                    <th>Marks</th>
                  </tr>
                </thead>

                <tbody>
                  {assignments.map((assignment) => (
                    <tr key={assignment.id}>
                      <td>
                        <strong>{assignment.title}</strong>
                        {assignment.feedback && (
                          <p className="muted">
                            Feedback: {assignment.feedback}
                          </p>
                        )}
                      </td>
                      <td>{assignment.course_title}</td>
                      <td>{formatDate(assignment.due_date)}</td>
                      <td>
                        {assignment.submission_status || "Not submitted"}
                      </td>
                      <td>{assignment.marks ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Certificates */}
        <div className="panel">
          <h2>My Certificates</h2>

          {certificates.length === 0 ? (
            <p>
              Your certificates will appear here after completing eligible courses.
            </p>
          ) : (
            <div className="dashboard-tiles">
              {certificates.map((certificate) => (
                <div
                  className="panel"
                  key={certificate.certificate_code}
                >
                  <h3>{certificate.course_title}</h3>
                  <p className="muted">
                    Certificate: {certificate.certificate_code}
                  </p>
                  <p>
                    Issued: {formatDate(certificate.issued_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Learning shortcuts */}
        <div className="dashboard-tiles">
          <Link href="/courses" className="panel">
            <h3>Explore Courses</h3>
            <p>Find new courses and develop your skills.</p>
          </Link>

          <Link href="/dashboard/buyer" className="panel">
            <h3>My Purchases</h3>
            <p>View your orders and payment history.</p>
          </Link>
        </div>
      </section>
    </main>
  );
}
