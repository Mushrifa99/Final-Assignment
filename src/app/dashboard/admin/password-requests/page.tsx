
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import PasswordRequestsManager from "./PasswordRequestsManager";

export const metadata = {
  title: "Password Requests | GreenMarket",
};

export default async function PasswordRequestsPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!user.roles.includes("admin")) {
    redirect("/dashboard");
  }

  return (
    <main className="container mx-auto max-w-5xl px-4 py-10">
      <PasswordRequestsManager />
    </main>
  );
}
