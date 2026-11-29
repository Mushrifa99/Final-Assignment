
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { RowDataPacket } from "mysql2";
import FreeEnrollButton from "@/components/FreeEnrollButton";

interface Course extends RowDataPacket {
  id: number;
  instructor_id: number;
  title: string;
  slug: string;
  description: string | null;
  price: number;
  currency: string;
  thumbnail: string | null;
  level: string | null;
}

interface Section extends RowDataPacket {
  id: number;
  title: string;
  sort_order: number;
}

interface Lesson extends RowDataPacket {
  id: number;
  section_id: number;
  title: string;
  description: string | null;
  video_url: string | null;
  file_url: string | null;
  sort_order: number;
  is_preview: number;
}

interface Enrollment extends RowDataPacket {
  id: number;
  status: string;
  progress_percent: number;
}

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;

  try {
    const [rows] = await db().execute<Course[]>(
      `SELECT title, description
       FROM courses
       WHERE slug = ? AND status = 'approved'
       LIMIT 1`,
      [slug]
    );

    const course = rows[0];

    return {
      title: course ? `${course.title} | GreenMarket` : "Course | GreenMarket",
      description: course?.description || "Explore online courses on GreenMarket.",
    };
  } catch (error) {
    console.error("Course metadata error:", error);
    return { title: "Course | GreenMarket" };
  }
}

export default async function CourseDetailPage({ params }: PageProps) {
  const { slug } = await params;

  const [courseRows] = await db().execute<Course[]>(
    `SELECT id, instructor_id, title, slug, description,
            price, currency, thumbnail, level
     FROM courses
     WHERE slug = ? AND status = 'approved'
     LIMIT 1`,
    [slug]
  );

  const course = courseRows[0];

  if (!course) {
    notFound();
  }

  const [sections] = await db().execute<Section[]>(
    `SELECT id, title, sort_order
     FROM course_sections
     WHERE course_id = ?
     ORDER BY sort_order ASC, id ASC`,
    [course.id]
  );

  const [lessons] = await db().execute<Lesson[]>(
    `SELECT l.id, l.section_id, l.title, l.description,
            l.video_url, l.file_url, l.sort_order, l.is_preview
     FROM lessons l
     INNER JOIN course_sections s ON s.id = l.section_id
     WHERE s.course_id = ?
     ORDER BY s.sort_order ASC, l.sort_order ASC, l.id ASC`,
    [course.id]
  );

  const user = await getCurrentUser();

  const isBuyer = Boolean(user?.roles.includes("buyer"));

  let enrollment: Enrollment | null = null;

  if (user && isBuyer) {
    const [enrollmentRows] = await db().execute<Enrollment[]>(
      `SELECT id, status, progress_percent
       FROM enrollments
       WHERE course_id = ? AND student_id = ?
       LIMIT 1`,
      [course.id, user.id]
    );

    enrollment = enrollmentRows[0] || null;
  }

  const hasAccess =
    enrollment?.status === "active" ||
    enrollment?.status === "completed";

  const visibleLessons = lessons.filter(
    (lesson) => hasAccess || Boolean(lesson.is_preview)
  );

  const completedProgress = Number(enrollment?.progress_percent || 0);

  return (
    <main className="container">
      <div className="page-title">
        <span className="badge">GreenMarket Learning</span>
        <h1>{course.title}</h1>
        <p>{course.description || "Explore this online course."}</p>
      </div>

      <section className="card">
        {course.thumbnail && (
          <img
            src={course.thumbnail}
            alt={course.title}
            className="course-detail-thumbnail"
          />
        )}

        <p>
          <strong>Level:</strong> {course.level || "Beginner"}
        </p>

        <p>
          <strong>Price:</strong>{" "}
          {Number(course.price) === 0
            ? "Free"
            : `${course.currency} ${Number(course.price).toFixed(2)}`}
        </p>

        {hasAccess ? (
          <>
            <p>
              <strong>Your progress:</strong> {completedProgress}%
            </p>

            <div
              className="progress-track"
              aria-label={`Course progress ${completedProgress}%`}
            >
              <div
                className="progress-fill"
                style={{
                  width: `${Math.min(100, Math.max(0, completedProgress))}%`,
                }}
              />
            </div>

            <p>You are enrolled in this course.</p>
          </>
        ) : Number(course.price) === 0 ? (
          user ? (
            isBuyer ? (
              <FreeEnrollButton slug={course.slug} />
            ) : (
              <p>You need Buyer access to enroll in this course.</p>
            )
          ) : (
            <Link
              href={`/login?redirect=${encodeURIComponent(`/courses/${course.slug}`)}`}
              className="btn btn-primary"
            >
              Sign in to Enroll
            </Link>
          )
        ) : (
          <Link
            href={`/checkout?type=course&id=${course.id}`}
            className="btn btn-primary"
          >
            Buy Course
          </Link>
        )}
      </section>

      <section className="card">
        <h2>Course Curriculum</h2>

        {sections.length === 0 ? (
          <p>No lessons have been added yet.</p>
        ) : (
          sections.map((section) => {
            const sectionLessons = visibleLessons.filter(
              (lesson) => lesson.section_id === section.id
            );

            const totalSectionLessons = lessons.filter(
              (lesson) => lesson.section_id === section.id
            ).length;

            return (
              <div key={section.id} className="course-section">
                <h3>{section.title}</h3>

                {!hasAccess && totalSectionLessons > sectionLessons.length && (
                  <p>Some lessons are available after enrollment.</p>
                )}

                {sectionLessons.length === 0 ? (
                  <p>Enroll to access these lessons.</p>
                ) : (
                  <ul>
                    {sectionLessons.map((lesson) => (
                      <li key={lesson.id}>
                        <h4>{lesson.title}</h4>

                        {lesson.description && (
                          <p>{lesson.description}</p>
                        )}

                        {Boolean(lesson.is_preview) && !hasAccess && (
                          <span className="badge">Free Preview</span>
                        )}

                        {lesson.video_url && (
                          <p>
                            <a
                              href={lesson.video_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Watch Lesson
                            </a>
                          </p>
                        )}

                        {lesson.file_url && (
                          <p>
                            <a
                              href={lesson.file_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Download Lesson File
                            </a>
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })
        )}
      </section>

      <Link href="/courses" className="btn">
        Back to Courses
      </Link>
    </main>
  );
}
