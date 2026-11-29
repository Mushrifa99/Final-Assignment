
import Link from "next/link";
import type { AppRole } from "@/lib/auth";

const tabs: { role: AppRole; href: string; label: string }[] = [
  { role: "seller", href: "/dashboard/seller", label: "Seller" },
  { role: "admin", href: "/dashboard/admin", label: "Admin" },
];

export default function DashboardNav({
  active,
  roles,
}: {
  active: string;
  roles: AppRole[];
}) {
  return (
    <nav className="dash-nav" aria-label="Your dashboards">
      {tabs
        .filter((tab) => roles.includes(tab.role))
        .map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={tab.href === active ? "active" : ""}
          >
            {tab.label}
          </Link>
        ))}
    </nav>
  );
}
