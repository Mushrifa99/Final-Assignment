export type ProductType = "ebook" | "course" | "template" | "design" | "ai" | "data" | "certificate";

export interface Product {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  category: string;
  type: ProductType;
  price: number;
  oldPrice?: number;
  rating: number;
  reviews: number;
  sales: number;
  seller: string;
  /** [front, back] image paths inside /public */
  images: [string, string];
  /** labels shown under the viewer, e.g. Front cover / Back cover */
  imageLabels: [string, string];
  highlights: string[];
  details: { label: string; value: string }[];
  featured?: boolean;
}

export interface ServiceTier {
  name: "Basic" | "Standard" | "Premium";
  price: number;
  delivery: string;
  features: string[];
}

export interface Service {
  slug: string;
  title: string;
  summary: string;
  image: string;
  startingPrice: number;
  priceUnit: string;
  includes: string[];
  tiers: ServiceTier[];
}

export interface CartItem {
  slug: string;
  title: string;
  price: number;
  image: string;
  kind: "product" | "service" | "course";
  tier?: string;
}