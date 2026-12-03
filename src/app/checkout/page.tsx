"use client";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";
import PaymentActions from "@/components/PaymentActions";

export default function CheckoutPage() {
  const { items, total, ready } = useCart();
  if (!ready)
    return (
      <div className="container">
        <p>Loading your cart…</p>
      </div>
    );
  if (items.length === 0)
    return (
      <div className="container success">
        <h1>Your cart is empty</h1>
        <Link href="/marketplace" className="btn btn-primary">
          Browse marketplace
        </Link>
      </div>
    );
  return (
    <div className="container">
      <div className="page-title">
        <h1>Secure checkout</h1>
        <p>
          Payment options depend on your detected location and the marketplace
          merchant accounts configured for GreenMarket.
        </p>
      </div>
      <div className="two-col">
        <section>
          <PaymentActions items={items} />
        </section>
        <aside className="panel">
          <h3>Order summary</h3>
          {items.map((item) => (
            <div
              className="summary-line"
              key={`${item.slug}-${item.tier || ""}`}
            >
              <span>
                {item.title}
                {item.tier ? ` · ${item.tier}` : ""}
              </span>
              <span>{formatPrice(item.price)}</span>
            </div>
          ))}
          <div className="summary-line summary-total">
            <span>Total</span>
            <span className="glow-text">{formatPrice(total)}</span>
          </div>
          <p className="muted tiny">
            Final prices are reloaded from approved MySQL listings on the
            server. Browser cart prices are never trusted for charging.
          </p>
        </aside>
      </div>
    </div>
  );
}
