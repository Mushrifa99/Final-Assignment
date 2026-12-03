import Link from "next/link";
import type { Product } from "@/types";
import { formatPrice } from "@/lib/format";
import Rating from "./Rating";

export default function ProductCard({ product }: { product: Product }) {
  const image =
    product.images?.[0] ||
    "/images/products/ai-prompts-for-business-front.jpg";

  return (
    <Link href={`/products/${product.slug}`} className="card">
      <div className="card-media">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          alt={`${product.title} cover`}
          loading="lazy"
        />
      </div>

      <div className="card-body">
        <span className="badge" style={{ alignSelf: "flex-start" }}>
          {product.category}
        </span>

        <h3>{product.title}</h3>
        <p>{product.tagline}</p>

        <div className="card-foot">
          <span>
            <span className="price">{formatPrice(product.price)}</span>
            {product.oldPrice && (
              <span className="price-old">
                {formatPrice(product.oldPrice)}
              </span>
            )}
          </span>
          <Rating value={product.rating} />
        </div>
      </div>
    </Link>
  );
}