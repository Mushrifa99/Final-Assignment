import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Download, RefreshCw, ShieldCheck } from "lucide-react";
import AddToCart from "@/components/AddToCart";
import BookViewer from "@/components/BookViewer";
import ProductCard from "@/components/ProductCard";
import Rating from "@/components/Rating";
import { getMarketplaceProduct, getRelatedProducts } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";

interface Props {
  params: { slug: string };
}
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getMarketplaceProduct(params.slug);
  return { title: product?.title ?? "Product", description: product?.tagline };
}
export default async function ProductPage({ params }: Props) {
  const product = await getMarketplaceProduct(params.slug);
  if (!product) notFound();
  const related = getRelatedProducts(product);
  const savePct = product.oldPrice
    ? Math.round((1 - product.price / product.oldPrice) * 100)
    : 0;
  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link> /{" "}
        <Link href="/marketplace">Marketplace</Link> / {product.title}
      </nav>
      <div className="product-layout">
        <BookViewer
          title={product.title}
          images={product.images}
          labels={product.imageLabels}
        />
        <div className="product-info">
          <span className="badge">{product.category}</span>
          <h1 style={{ marginTop: "0.8rem" }}>{product.title}</h1>
          <p>{product.tagline}</p>
          <div
            style={{
              display: "flex",
              gap: "1rem",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <Rating value={product.rating} reviews={product.reviews} />
            <span className="muted">by {product.seller}</span>
          </div>
          <div className="price-row">
            <span className="price-big">{formatPrice(product.price)}</span>
            {product.oldPrice && (
              <span className="price-old">{formatPrice(product.oldPrice)}</span>
            )}
            {savePct > 0 && <span className="save-badge">Save {savePct}%</span>}
          </div>
          <AddToCart product={product} />
          <div className="trust">
            <span>
              <Download size={16} /> Digital access
            </span>
            <span>
              <ShieldCheck size={16} /> Payment verification required
            </span>
            <span>
              <RefreshCw size={16} /> Review refund policy
            </span>
          </div>
          <div className="panel" style={{ marginTop: "1.5rem" }}>
            <h3>About this product</h3>
            <p style={{ margin: 0 }}>{product.description}</p>
          </div>
          <div className="panel">
            <h3>What you get</h3>
            <ul className="check-list">
              {product.highlights.map((h) => (
                <li key={h}>
                  <Check size={18} />
                  {h}
                </li>
              ))}
            </ul>
          </div>
          <div className="panel">
            <h3>Product details</h3>
            <table className="details-table">
              <tbody>
                {product.details.map((d) => (
                  <tr key={d.label}>
                    <td>{d.label}</td>
                    <td>{d.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {related.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <h2>You may also like</h2>
          <div className="grid grid-products">
            {related.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
