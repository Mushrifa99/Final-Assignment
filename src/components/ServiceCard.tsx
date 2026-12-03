"use client";

import { useState } from "react";
import { Check, ShoppingCart } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format";
import type { Service } from "@/types";

export default function ServiceCard({ service }: { service: Service }) {
  const [tierIndex, setTierIndex] = useState(0);
  const { add, items } = useCart();
  const tier = service.tiers[tierIndex];
  const inCart = items.some(
    (i) => i.slug === service.slug && i.tier === tier.name,
  );

  return (
    <article className="service-card">
      <div className="service-media">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={service.image}
          alt={`${service.title} service`}
          loading="lazy"
        />
      </div>
      <div className="service-body">
        <div>
          <h3>{service.title}</h3>
          <span className="from">
            From{" "}
            <strong className="glow-text">
              {formatPrice(service.startingPrice)}
            </strong>{" "}
            {service.priceUnit}
          </span>
        </div>
        <p>{service.summary}</p>

        <div
          className="tabs"
          role="tablist"
          aria-label={`${service.title} packages`}
        >
          {service.tiers.map((t, i) => (
            <button
              key={t.name}
              role="tab"
              aria-selected={i === tierIndex}
              className={`tab ${i === tierIndex ? "active" : ""}`}
              onClick={() => setTierIndex(i)}
            >
              {t.name}
            </button>
          ))}
        </div>

        <div className="tier-box">
          <div className="price">{formatPrice(tier.price)}</div>
          <div className="tier-meta">{tier.delivery}</div>
          <ul>
            {tier.features.map((f) => (
              <li key={f}>
                <Check size={15} /> {f}
              </li>
            ))}
          </ul>
        </div>

        <button
          className="btn btn-primary btn-block"
          disabled={inCart}
          onClick={() =>
            add({
              slug: service.slug,
              title: `${service.title} (${tier.name})`,
              price: tier.price,
              image: service.image,
              kind: "service",
              tier: tier.name,
            })
          }
        >
          {inCart ? <Check size={18} /> : <ShoppingCart size={18} />}
          {inCart ? "In your cart" : `Order ${tier.name}`}
        </button>
      </div>
    </article>
  );
}
