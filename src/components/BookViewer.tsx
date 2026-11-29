"use client";

import { useState } from "react";
import { RotateCw } from "lucide-react";

interface Props {
  title: string;
  images: [string, string];
  labels: [string, string];
}

/**
 * Click the book (or a thumbnail) to flip it and see the front and back,
 * like holding a real product.
 */
export default function BookViewer({ title, images, labels }: Props) {
  const [side, setSide] = useState<0 | 1>(0);
  const flip = () => setSide((s) => (s === 0 ? 1 : 0));

  return (
    <div className="viewer">
      <div className="viewer-stage">
        <button
          type="button"
          className={`book ${side === 1 ? "flipped" : ""}`}
          onClick={flip}
          aria-label={`Flip ${title} to see the ${side === 0 ? labels[1] : labels[0]}`}
        >
          <span className="book-face book-front">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={images[0]} alt={`${title}: ${labels[0]}`} />
          </span>
          <span className="book-face book-back">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={images[1]} alt={`${title}: ${labels[1]}`} />
          </span>
        </button>
      </div>

      <p className="viewer-hint">
        <RotateCw size={14} /> Click the cover to flip
      </p>

      <div className="thumbs">
        {images.map((src, i) => (
          <button
            key={src}
            type="button"
            className={`thumb ${side === i ? "active" : ""}`}
            onClick={() => setSide(i as 0 | 1)}
            aria-label={`Show ${labels[i]}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" />
            <span>{labels[i]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
