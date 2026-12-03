import DashboardNav from "@/components/DashboardNav";

import { requireRole } from "@/lib/roles";
export default async function InstructorDashboard() {
  const user = await requireRole("seller");
  return (
    <div className="container dash">
      <DashboardNav active="/dashboard/instructor" roles={user.roles} />
      <section>
        <div className="dash-heading">
          <div>
            <h1 style={{ fontSize: "2rem" }}>Instructor dashboard</h1>
            <p>Welcome, {user.name}. Manage your learning content.</p>
          </div>
        </div>
        <div className="stats">
          <div className="stat">
            <span>Courses</span>
            <strong>—</strong>
          </div>
          <div className="stat">
            <span>Students</span>
            <strong>—</strong>
          </div>
          <div className="stat">
            <span>Course revenue</span>
            <strong>—</strong>
          </div>
        </div>
        <div className="panel">
          <h3>Course studio</h3>
          <p>
            Course sections, recorded video lessons, study files, assignments,
            quizzes, grading and certificates are represented in the database
            schema. Course publishing and protected video storage still need
            provider credentials and the course authoring screens.
          </p>
        </div>
      </section>
    </div>
  );
}
