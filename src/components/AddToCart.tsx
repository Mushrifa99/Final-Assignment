"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ShoppingCart, Zap } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { Product } from "@/types";

export default function AddToCart({ product }: { product: Product }) {
  const { add, items } = useCart();
  const router = useRouter();
  const [added, setAdded] = useState(false);
  const inCart = added || items.some((i) => i.slug === product.slug);

  const item = {
    slug: product.slug,
    title: product.title,
    price: product.price,
    image: product.images[0],
    kind: "product" as const,
  };

  return (
    <div className="buy-row">
      <button
        className="btn btn-primary"
        onClick={() => {
          add(item);
          setAdded(true);
        }}
        disabled={inCart}
      >
        {inCart ? <Check size={18} /> : <ShoppingCart size={18} />}
        {inCart ? "In your cart" : "Add to cart"}
      </button>
      <button
        className="btn"
        onClick={() => {
          add(item);
          router.push("/checkout");
        }}
      >
        <Zap size={18} /> Buy now
      </button>
    </div>
  );
}
