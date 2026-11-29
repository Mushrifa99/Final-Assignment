
import Link from "next/link";
import {
  Leaf,
  ShoppingBag,
  BookOpen,
  Store,
  LayoutDashboard,
  ShieldCheck,
  Headphones,
  Mail,
  ArrowUpRight,
  Facebook,
  Instagram,
  Linkedin,
  Github,
  Sparkles,
} from "lucide-react";

const shopLinks = [
  { label: "All Products", href: "/marketplace", icon: ShoppingBag },
  { label: "Ebooks", href: "/marketplace?category=ebook", icon: BookOpen },
  { label: "Courses", href: "/courses", icon: BookOpen },
  { label: "Services", href: "/services", icon: Sparkles },
];

const accountLinks = [
  { label: "Buyer Dashboard", href: "/dashboard/buyer", icon: LayoutDashboard },
  { label: "Student Dashboard", href: "/dashboard/student", icon: BookOpen },
  { label: "Seller Dashboard", href: "/dashboard/seller", icon: Store },
  { label: "Admin Dashboard", href: "/dashboard/admin", icon: ShieldCheck },
];

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">

        {/* Main footer */}
        <div className="footer-grid">

          {/* Brand section */}
          <div className="footer-brand">
            <Link href="/" className="brand footer-logo">
              <span className="footer-logo-icon">
                <Leaf size={24} />
              </span>
              <span>
                Green<span className="glow-text">Market</span>
              </span>
            </Link>

            <p className="footer-description">
              Discover digital products, ebooks, online courses,
              creative resources and professional services in one
              marketplace. Learn, create and grow with GreenMarket.
            </p>

            <div className="footer-actions">
              <Link href="/marketplace" className="footer-button">
                Explore Marketplace
                <ArrowUpRight size={16} />
              </Link>

              <Link href="/services" className="footer-button footer-button-outline">
                Explore Services
              </Link>
            </div>

            {/* Social media buttons */}
            <div className="footer-socials">
              <a
                href="https://facebook.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-button"
                aria-label="Facebook"
              >
                <Facebook size={18} />
              </a>

              <a
                href="https://instagram.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-button"
                aria-label="Instagram"
              >
                <Instagram size={18} />
              </a>

              <a
                href="https://linkedin.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-button"
                aria-label="LinkedIn"
              >
                <Linkedin size={18} />
              </a>

              <a
                href="https://github.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-button"
                aria-label="GitHub"
              >
                <Github size={18} />
              </a>
            </div>
          </div>

          {/* Shop links */}
          <div className="footer-column">
            <h4>Explore</h4>
            <ul>
              {shopLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link href={item.href}>
                      <Icon size={16} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Account links */}
          <div className="footer-column">
            <h4>My Account</h4>
            <ul>
              {accountLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link href={item.href}>
                      <Icon size={16} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}

              <li>
                <Link href="/login">
                  <ShieldCheck size={16} />
                  Sign In
                </Link>
              </li>
            </ul>
          </div>

          {/* Support section */}
          <div className="footer-column">
            <h4>Support</h4>

            <ul>
              <li>
                <a href="mailto:support@greenmarket.example">
                  <Mail size={16} />
                  Email Support
                </a>
              </li>

              <li>
                <Link href="/marketplace">
                  <ShoppingBag size={16} />
                  Shopping Help
                </Link>
              </li>

              <li>
                <Link href="/services">
                  <Headphones size={16} />
                  Services Help
                </Link>
              </li>
            </ul>

            <div className="footer-contact-card">
              <span className="footer-contact-icon">
                <Headphones size={20} />
              </span>
              <strong>Need assistance?</strong>
              <p>Our marketplace team is here to help.</p>
              <a href="mailto:support@greenmarket.example">
                Contact Support <ArrowUpRight size={14} />
              </a>
            </div>
          </div>
        </div>

        {/* Footer bottom */}
        <div className="footer-bottom">
          <p className="copyright">
            © {new Date().getFullYear()} GreenMarket.
            All rights reserved.
          </p>

          <div className="footer-bottom-links">
            <Link href="/marketplace">Marketplace</Link>
            <Link href="/services">Services</Link>
            <Link href="/login">Account</Link>
          </div>

          <a href="#top" className="footer-top-button">
            Back to top ↑
          </a>
        </div>

      </div>
    </footer>
  );
}
