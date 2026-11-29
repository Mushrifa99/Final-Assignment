import type { Metadata } from "next";
import MarketplaceBrowser from "@/components/MarketplaceBrowser";
import { getMarketplaceProducts } from "@/lib/catalog";
export const metadata: Metadata = { title: "Marketplace" };
export const dynamic = "force-dynamic";
export default async function MarketplacePage({ searchParams }: { searchParams: { category?: string } }) {
  const products=await getMarketplaceProducts();
  return <div className="container"><div className="page-title"><h1>Marketplace</h1><p>Explore admin-approved ebooks, AI prompts, templates, courses and other digital resources.</p></div>
    <MarketplaceBrowser products={products} initialCategory={searchParams.category ?? "all"} /></div>;
}
