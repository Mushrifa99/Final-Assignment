import { Star } from "lucide-react";

export default function Rating({
  value,
  reviews,
}: {
  value: number;
  reviews?: number;
}) {
  return (
    <span className="rating" aria-label={`Rated ${value} out of 5`}>
      <Star size={14} fill="currentColor" />
      {value.toFixed(1)}
      {reviews !== undefined && <span className="muted">({reviews})</span>}
    </span>
  );
}
