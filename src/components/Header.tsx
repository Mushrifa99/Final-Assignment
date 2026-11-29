
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, ShoppingCart, X } from "lucide-react";

import { useCart } from "@/context/CartContext";
import LogoutButton from "@/components/LogoutButton";
import type { AppRole } from "@/lib/auth";

type HeaderUser = {
  id: number;
  name: string;
  primaryRole: AppRole;
  roles: AppRole[];
};

const links = [
  { href: "/", label: "Home" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/services", label: "Services" },
  { href: "/courses", label: "Courses" },
];

export default function Header() {
  const pathname = usePathname();
  const { count, ready } = useCart();

  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<HeaderUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkLogin() {
      setAuthChecked(false);

      try {
        const response = await fetch("/api/auth/me", {
          cache: "no-store",
        });

        const data = await response.json();

        if (active) {
          setUser(data.user ?? null);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setAuthChecked(true);
        }
      }
    }

    checkLogin();

    return () => {
      active = false;
    };
  }, [pathname]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  // Only Seller and Admin dashboard links appear in the navbar.
  const dashboardLinks: { href: string; label: string }[] = [];

  if (user?.roles.includes("seller")) {
    dashboardLinks.push({
      href: "/dashboard/seller",
      label: "Seller Dashboard",
    });
  }

  if (user?.roles.includes("admin")) {
    dashboardLinks.push({
      href: "/dashboard/admin",
      label: "Admin Panel",
    });
  }

  return (
    <header className="site-header">
      <div className="container nav">
        <Link
          href="/"
          className="brand"
          onClick={() => setOpen(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo.svg" alt="" />
          <span>
            Green<span className="glow-text">Market</span>
          </span>
        </Link>

        <nav
          className={`nav-links ${open ? "open" : ""}`}
          aria-label="Main"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={isActive(link.href) ? "active" : ""}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}

          {dashboardLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={isActive(link.href) ? "active" : ""}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="nav-actions">
          <Link
            href="/cart"
            className="cart-link"
            aria-label={`Cart, ${count} items`}
          >
            <ShoppingCart size={20} />
            {ready && count > 0 && (
              <span className="cart-count">{count}</span>
            )}
          </Link>

          {authChecked && (
            <>
              {user ? (
                <LogoutButton />
              ) : (
                <>
                  <Link
                    href="/login"
                    className="btn btn-primary btn-sm btn-hide-sm"
                  >
                    Sign in
                  </Link>

                  <Link
                    href="/signup"
                    className="btn btn-sm btn-hide-sm"
                  >
                    Join
                  </Link>
                </>
              )}
            </>
          )}

          <button
            className="menu-btn"
            onClick={() => setOpen((value) => !value)}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}
