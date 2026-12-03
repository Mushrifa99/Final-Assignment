
import type { Metadata } from "next";
import ServiceCard from "@/components/ServiceCard";
import { getMarketplaceServices } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Digital Services | GreenMarket",
  description:
    "Explore digital services, compare packages and order services from talented sellers.",
};

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const services = await getMarketplaceServices();

  return (
    <main className="container">
      <div className="page-title">
        <h1>Digital Services</h1>
        <p>
          Explore professional digital services, compare packages and find
          the right service for your needs.
        </p>
      </div>

      {services.length === 0 ? (
        <div className="panel">
          <p>No services are available right now. Please check back soon.</p>
        </div>
      ) : (
        <div className="grid grid-services">
          {services.map((service) => (
            <ServiceCard
              key={service.slug}
              service={service}
            />
          ))}
        </div>
      )}
    </main>
  );
}
