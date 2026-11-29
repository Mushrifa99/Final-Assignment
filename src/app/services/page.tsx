import type { Metadata } from "next";
import ServiceCard from "@/components/ServiceCard";
import { getMarketplaceServices } from "@/lib/catalog";
export const metadata:Metadata={title:"Digital services"};
export const dynamic="force-dynamic";
export default async function ServicesPage(){
 const services=await getMarketplaceServices();
 return <div className="container"><div className="page-title"><h1>Digital services</h1><p>Find approved creators for web development, design, AI and digital work.</p></div><div className="grid grid-services">{services.map(s=><ServiceCard key={s.slug} service={s}/>)}</div></div>;
}
