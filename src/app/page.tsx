import Link from "next/link";
import { Download, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { categories } from "@/data/categories";
import { getFeatured, products } from "@/data/products";
import { services } from "@/data/services";
import { formatPrice } from "@/lib/format";

export default function HomePage() {
  const featured = getFeatured();
  const [first, second] = products;

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <h1>
              Digital products that{" "}
              <span className="glow-text">power your next move</span>
            </h1>
            <p className="lead">
              Ebooks, courses, templates and design services from independent
              creators. Pay once, download instantly, and keep it forever.
            </p>
            <div className="hero-actions">
              <Link href="/marketplace" className="btn btn-primary">
                Browse products
              </Link>
              <Link href="/services" className="btn">
                See services
              </Link>
            </div>
            <div className="hero-stats">
              <div>
                <strong>{products.length}+</strong>
                <span>Digital products</span>
              </div>
              <div>
                <strong>{services.length}</strong>
                <span>Creative services</span>
              </div>
              <div>
                <strong>{formatPrice(9)}</strong>
                <span>Prices from</span>
              </div>
            </div>
          </div>

          <div className="hero-books" aria-hidden="true">
            <div className="hb hb-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={second.images[0]} alt="" />
            </div>
            <div className="hb hb-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={first.images[0]} alt="" />
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>Shop by category</h2>
              <p>From ebooks to AI integration kits, find what you need.</p>
            </div>
          </div>
          <div className="grid grid-cats">
            {categories.map((c) => (
              <Link
                key={c.slug}
                href={`/marketplace?category=${encodeURIComponent(c.slug)}`}
                className="cat-card"
              >
                <h3>{c.name}</h3>
                <p>{c.blurb}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>Featured products</h2>
              <p>
                Open any product to see the price, front and back cover, and
                what is inside.
              </p>
            </div>
            <Link href="/marketplace" className="btn btn-sm">
              View all
            </Link>
          </div>
          <div className="grid grid-products">
            {featured.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>Services from real creators</h2>
              <p>
                Need something made for you? Pick a package and place your
                order.
              </p>
            </div>
            <Link href="/services" className="btn btn-sm">
              All services
            </Link>
          </div>
          <div className="grid grid-services">
            {services.slice(0, 3).map((s) => (
              <Link key={s.slug} href="/services" className="service-card">
                <div className="service-media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={s.image}
                    alt={`${s.title} service`}
                    loading="lazy"
                  />
                </div>
                <div className="service-body">
                  <h3>{s.title}</h3>
                  <p>{s.summary}</p>
                  <span className="from">
                    From{" "}
                    <strong className="glow-text">
                      {formatPrice(s.startingPrice)}
                    </strong>{" "}
                    {s.priceUnit}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2>How it works</h2>
          </div>
          <div className="steps">
            <div className="step">
              <Sparkles size={30} />
              <h3>Find</h3>
              <p>Search or browse by category and open the product page.</p>
            </div>
            <div className="step">
              <Wallet size={30} />
              <h3>Pay</h3>
              <p>Check out with a card or bank transfer in one page.</p>
            </div>
            <div className="step">
              <Download size={30} />
              <h3>Download</h3>
              <p>Your files are ready the moment the order is complete.</p>
            </div>
            <div className="step">
              <ShieldCheck size={30} />
              <h3>Stay safe</h3>
              <p>Secure payments and a refund policy for faulty files.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta-band">
            <h2>Create something people want to buy</h2>
            <p>
              Open a seller account and list your first ebook, course or
              template today.
            </p>
            <Link href="/signup" className="btn btn-primary">
              Start selling
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
