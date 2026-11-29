import { redirect } from "next/navigation";
import { getCurrentUser, dashboardForRole } from "@/lib/auth";
export default async function DashboardIndex() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const preferred = user.roles.includes(user.primaryRole) ? user.primaryRole : user.roles[0] ?? "buyer";
  redirect(dashboardForRole(preferred));
}
