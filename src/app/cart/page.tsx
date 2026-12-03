"use client";

import Link from "next/link";
import { ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";

export default function CartPage() {
  const { items, total, remove, ready } = useCart();

  if (!ready)
    return (
      <div className="container page-title">
        <h1>Your cart</h1>
      </div>
    );

  if (items.length === 0) {
    return (
      <div className="container success">
        <ShoppingBag size={48} color="var(--neon)" />
        <h1>Your cart is empty</h1>
        <p>Add an ebook, course or service to get started.</p>
        <Link href="/marketplace" className="btn btn-primary">
          Browse the marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="page-title">
        <h1>Your cart</h1>
      </div>
      <div className="two-col">
        <div>
          {items.map((item) => (
            <div className="cart-item" key={`${item.slug}-${item.tier ?? ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image} alt="" />
              <div>
                <h3>{item.title}</h3>
                <p>{item.kind === "service" ? "Service" : "Digital product"}</p>
                <span className="price" style={{ fontSize: "1.05rem" }}>
                  {formatPrice(item.price)}
                </span>
              </div>
              <button
                className="icon-btn"
                onClick={() => remove(item.slug, item.tier)}
                aria-label={`Remove ${item.title}`}
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>

        <aside className="panel">
          <h3>Order summary</h3>
          <div className="summary-line">
            <span>Items</span>
            <span>{items.length}</span>
          </div>
          <div className="summary-line">
            <span>Subtotal</span>
            <span>{formatPrice(total)}</span>
          </div>
          <div className="summary-line summary-total">
            <span>Total</span>
            <span className="glow-text">{formatPrice(total)}</span>
          </div>
          <Link
            href="/checkout"
            className="btn btn-primary btn-block"
            style={{ marginTop: "1rem" }}
          >
            Checkout
          </Link>
        </aside>
      </div>
    </div>
  );
}
