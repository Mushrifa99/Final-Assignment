
import Link from "next/link";
import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2";

interface Course extends RowDataPacket {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  price: number;
  currency: string;
  level: string | null;
  thumbnail: string | null;
}

async function getCourses(): Promise<Course[]> {
  const [rows] = await db().execute<Course[]>(
    `SELECT id, title, slug, description, price, currency, level, thumbnail
     FROM courses
     WHERE status = 'approved'
     ORDER BY created_at DESC`
  );

  return rows;
}

export default async function CoursesPage() {
  let courses: Course[] = [];
  let hasError = false;

  try {
    courses = await getCourses();
  } catch (error) {
    console.error("Courses loading error:", error);
    hasError = true;
  }

  return (
    <main className="container">
      <div className="page-title">
        <span className="badge">GreenMarket Learning</span>
        <h1>Online Courses</h1>
        <p>
          Discover quality online courses and improve your skills.
        </p>
      </div>

      {hasError ? (
        <div className="empty-state">
          <h2>Unable to load courses</h2>
          <p>Please try again later.</p>
        </div>
      ) : courses.length === 0 ? (
        <div className="empty-state">
          <h2>No courses available</h2>
          <p>Approved courses will appear here.</p>
        </div>
      ) : (
        <div className="grid grid-products">
          {courses.map((course) => (
            <article className="product-card" key={course.id}>
              {course.thumbnail ? (
                <img
                  src={course.thumbnail}
                  alt={course.title}
                  className="course-thumbnail"
                />
              ) : (
                <div className="course-thumbnail course-placeholder">
                  Course
                </div>
              )}

              <div className="product-info">
                <span className="badge">
                  {course.level || "Beginner"}
                </span>

                <h2>{course.title}</h2>

                <p>
                  {course.description || "Explore this online course."}
                </p>

                <div className="product-price">
                  {Number(course.price) === 0
                    ? "Free"
                    : `${course.currency} ${Number(course.price).toFixed(2)}`}
                </div>

                <Link
                  href={`/courses/${encodeURIComponent(course.slug)}`}
                  className="btn btn-primary"
                >
                  View Course
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
