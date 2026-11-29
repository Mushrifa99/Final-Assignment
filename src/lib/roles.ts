
import { redirect } from "next/navigation";
import {
  getCurrentUser,
  dashboardForRole,
  type AppRole,
} from "@/lib/auth";

export async function requireRole(role: AppRole) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!user.roles.includes(role)) {
    redirect(dashboardForRole(user.primaryRole));
  }

  return user;
}
