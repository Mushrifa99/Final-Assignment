"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import ProductCard from "./ProductCard";
import { categories } from "@/data/categories";
import type { Product } from "@/types";

type Sort = "popular" | "price-asc" | "price-desc" | "rating";

export default function MarketplaceBrowser({
  products,
  initialCategory = "all",
}: {
  products: Product[];
  initialCategory?: string;
}) {
  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("popular");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter(
      (p) =>
        category === "all" ||
        (p.category?.toLowerCase().replace(/[^a-z0-9]/g, "") ===
          categories
            .find((c) => c.slug === category)
            ?.name.toLowerCase()
            .replace(/[^a-z0-9]/g, "") &&
          (!q ||
            `${p.title} ${p.tagline} ${p.category}`.toLowerCase().includes(q))),
    );
    const sorters: Record<Sort, (a: Product, b: Product) => number> = {
      popular: (a, b) => b.sales - a.sales,
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating,
    };
    return [...list].sort(sorters[sort]);
  }, [products, category, query, sort]);

  return (
    <>
      <div className="toolbar">
        <div className="toolbar-row">
          <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
            <Search
              size={18}
              style={{
                position: "absolute",
                left: 14,
                top: 14,
                color: "var(--muted)",
              }}
            />
            <input
              className="input"
              style={{ paddingLeft: "2.6rem" }}
              placeholder="Search ebooks, courses, templates..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search products"
            />
          </div>
          <select
            className="input"
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            aria-label="Sort products"
          >
            <option value="popular">Most popular</option>
            <option value="rating">Top rated</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
        </div>
        <div className="chips">
          <button
            className={`chip ${category === "all" ? "active" : ""}`}
            onClick={() => setCategory("all")}
          >
            All
          </button>
          {categories.map((c) => (
            <button
              key={c.slug}
              className={`chip ${category === c.slug ? "active" : ""}`}
              onClick={() => setCategory(c.slug)}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="empty">
          <h3>No products found</h3>
          <p>Try a different word or choose another category.</p>
        </div>
      ) : (
        <div className="grid grid-products">
          {visible.map((p) => (
            <ProductCard key={p.slug} product={p} />
          ))}
        </div>
      )}
    </>
  );
}
