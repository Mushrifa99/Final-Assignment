
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import type { Product, Service } from "@/types";
import { getRelated } from "@/data/products";
import { services as sampleServices } from "@/data/services";

type CatalogRow = RowDataPacket & {
  id: number;
  slug: string;
  title: string;
  tagline: string | null;
  description: string | null;
  type: string;
  category_name: string | null;
  price: string | number;
  old_price: string | number | null;
  front_image: string | null;
  back_image: string | null;
  seller_name: string | null;
};

function normalizeImagePath(image: string | null): string {
  const fallback =
    "/images/products/ai-prompts-for-business-front.jpg";

  if (!image?.trim()) return fallback;

  let value = image.trim().replace(/\\/g, "/");

  // Keep external image URLs unchanged.
  if (/^(https?:\/\/|data:|blob:)/i.test(value)) {
    return value;
  }

  // Convert public/uploads/... to /uploads/...
  value = value.replace(/^\/?public\//i, "/");

  // Ensure local image paths start with /
  if (!value.startsWith("/")) {
    value = `/${value}`;
  }

  return value;
}

function toProduct(row: CatalogRow): Product {
  const front =
    row.front_image ||
    "/images/products/ai-prompts-for-business-front.jpg";

  const back = row.back_image || front;

  return {
    slug: row.slug,
    title: row.title,
    tagline: row.tagline || row.title,
    description: row.description || "",
    category: row.category_name || "Uncategorized",
    type: (
      [
        "ebook",
        "course",
        "template",
        "design",
        "ai",
        "data",
        "certificate",
      ].includes(row.type)
        ? row.type
        : "template"
    ) as Product["type"],
    price: Number(row.price),
    oldPrice:
      row.old_price !== null
        ? Number(row.old_price)
        : undefined,
    rating: 0,
    reviews: 0,
    sales: 0,
    seller: row.seller_name || "GreenMarket Seller",
    images: [front, back],
    imageLabels: ["Preview", "More details"],
    highlights: [
      "Admin-approved listing",
      "Digital product",
      "Secure delivery after verified payment",
    ],
    details: [
      { label: "Type", value: row.type },
      { label: "Category", value: row.category_name || "Uncategorized" },
      { label: "Seller", value: row.seller_name || "GreenMarket Seller" },
      { label: "Delivery", value: "Digital access" },
    ],
  };
}

// Get all approved marketplace products
export async function getMarketplaceProducts(): Promise<Product[]> {
  try {
    const [rows] = await db().execute<CatalogRow[]>(
      `SELECT
        p.id,
        p.slug,
        p.title,
        p.tagline,
        p.description,
        p.type,
        c.name AS category_name,
        p.price,
        p.old_price,
        p.front_image,
        p.back_image,
        u.name AS seller_name
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN users u ON u.id = p.seller_id
      WHERE p.status = 'approved'
      ORDER BY p.created_at DESC`
    );

    return rows.map(toProduct);
  } catch (error) {
    console.error("Marketplace products error:", error);
    throw new Error("Unable to load marketplace products");
  }
}

// Get one approved product using its exact slug
export async function getMarketplaceProduct(
  slug: string
): Promise<Product | undefined> {
  try {
    const cleanSlug = decodeURIComponent(slug).trim();

    console.log("Marketplace slug requested:", cleanSlug);

    const [rows] = await db().execute<CatalogRow[]>(
      `SELECT
        p.id,
        p.slug,
        p.title,
        p.tagline,
        p.description,
        p.type,
        c.name AS category_name,
        p.price,
        p.old_price,
        p.front_image,
        p.back_image,
        u.name AS seller_name
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN users u ON u.id = p.seller_id
      WHERE p.slug = ?
        AND p.status = 'approved'
      LIMIT 1`,
      [cleanSlug]
    );

    console.log("Marketplace product found:", rows.length);

    return rows.length > 0 ? toProduct(rows[0]) : undefined;
  } catch (error) {
    console.error("Marketplace product lookup error:", error);
    throw new Error("Unable to look up marketplace product");
  }
}

// Related products
export function getRelatedProducts(product: Product) {
  return getRelated(product);
}

// Service database row
type ServiceRow = RowDataPacket & {
  id: number;
  slug: string;
  title: string;
  summary: string;
  image: string | null;
  seller_name: string;
  tier_name: "Basic" | "Standard" | "Premium";
  price: string | number;
  delivery_text: string;
  features: unknown;
};

// Get approved services
export async function getMarketplaceServices(): Promise<Service[]> {
  try {
    const [rows] = await db().execute<ServiceRow[]>(
      `SELECT
        s.id,
        s.slug,
        s.title,
        s.summary,
        s.image,
        u.name AS seller_name,
        t.name AS tier_name,
        t.price,
        t.delivery AS delivery_text,
        t.features
      FROM services s
      INNER JOIN users u ON u.id = s.seller_id
      INNER JOIN service_tiers t ON t.service_id = s.id
      WHERE s.status = 'approved'
      ORDER BY s.created_at DESC`
    );

    const serviceMap = new Map<number, Service>();

    for (const row of rows) {
      if (!serviceMap.has(row.id)) {
        serviceMap.set(row.id, {
          slug: row.slug,
          title: row.title,
          summary: row.summary,
          image: row.image || "/images/services/web-development.jpg",
          startingPrice: Number(row.price || 0),
          priceUnit: "per project",
          includes: ["Admin-approved digital service"],
          tiers: [],
        });
      }

      const service = serviceMap.get(row.id)!;

      let features: string[] = [];

      try {
        if (Array.isArray(row.features)) {
          features = row.features.map(String);
        } else if (typeof row.features === "string") {
          const parsed = JSON.parse(row.features);
          features = Array.isArray(parsed) ? parsed.map(String) : [];
        }
      } catch {
        features = [];
      }

      service.tiers.push({
        name: row.tier_name,
        price: Number(row.price),
        delivery: row.delivery_text,
        features,
      });
    }

    return Array.from(serviceMap.values()).filter(
      (service) => service.tiers.length > 0
    );
  } catch (error) {
    console.error("Marketplace services error:", error);
    return sampleServices;
  }
}
