
import type { Metadata } from "next";
import MarketplaceBrowser from "@/components/MarketplaceBrowser";
import { getMarketplaceProducts } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Marketplace | GreenMarket",
  description:
    "Explore ebooks, AI prompts, templates, courses and digital products.",
};

export const dynamic = "force-dynamic";

interface MarketplacePageProps {
  searchParams: {
    category?: string;
  };
}

export default async function MarketplacePage({
  searchParams,
}: MarketplacePageProps) {
  const products = await getMarketplaceProducts();

  return (
    <main className="container">
      <div className="page-title">
        <h1>Marketplace</h1>
        <p>
          Explore admin-approved ebooks, AI prompts, templates,
          courses and other digital resources.
        </p>
      </div>

      <MarketplaceBrowser
        products={products}
        initialCategory={searchParams.category ?? "all"}
      />
    </main>
  );
}
