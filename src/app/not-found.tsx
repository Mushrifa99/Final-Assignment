import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container success">
      <h1 className="glow-text">404</h1>
      <p>We could not find that page.</p>
      <Link href="/marketplace" className="btn btn-primary">Browse the marketplace</Link>
    </div>
  );
}
