import type { Service } from "@/types";

export const services: Service[] = [
  {
    slug: "virtual-assistant",
    title: "Virtual Assistant",
    summary:
      "Inbox, calendar, data entry and customer replies handled for you.",
    image: "/images/services/virtual-assistant.jpg",
    startingPrice: 12,
    priceUnit: "per hour",
    includes: [
      "Email and calendar management",
      "Data entry and research",
      "Customer support replies",
      "Daily progress report",
    ],
    tiers: [
      {
        name: "Basic",
        price: 12,
        delivery: "10 hours / week",
        features: ["Email management", "Data entry"],
      },
      {
        name: "Standard",
        price: 20,
        delivery: "20 hours / week",
        features: [
          "Everything in Basic",
          "Calendar and travel",
          "Customer replies",
        ],
      },
      {
        name: "Premium",
        price: 32,
        delivery: "40 hours / week",
        features: [
          "Everything in Standard",
          "Daily report",
          "Priority replies",
        ],
      },
    ],
  },
  {
    slug: "email-marketing",
    title: "Email Marketing",
    summary:
      "Campaigns written, designed and sent, with a report after every send.",
    image: "/images/services/email-marketing.jpg",
    startingPrice: 99,
    priceUnit: "per campaign",
    includes: [
      "Copywriting and subject lines",
      "Responsive email design",
      "List cleaning",
      "Open and click report",
    ],
    tiers: [
      {
        name: "Basic",
        price: 99,
        delivery: "3 days",
        features: ["1 campaign", "Copywriting"],
      },
      {
        name: "Standard",
        price: 249,
        delivery: "7 days",
        features: ["3 campaigns", "Email design", "Report"],
      },
      {
        name: "Premium",
        price: 549,
        delivery: "14 days",
        features: ["Welcome automation", "6 campaigns", "A/B tests"],
      },
    ],
  },
  {
    slug: "logo-brand-design",
    title: "Logo and Brand Design",
    summary:
      "A logo and colour palette that fit your business, ready for web and print.",
    image: "/images/services/logo-brand-design.jpg",
    startingPrice: 49,
    priceUnit: "per project",
    includes: [
      "3 logo concepts",
      "Colour palette and fonts",
      "All file formats",
      "Commercial rights",
    ],
    tiers: [
      {
        name: "Basic",
        price: 49,
        delivery: "3 days",
        features: ["1 concept", "PNG and SVG"],
      },
      {
        name: "Standard",
        price: 129,
        delivery: "5 days",
        features: ["3 concepts", "Colour palette", "Social media kit"],
      },
      {
        name: "Premium",
        price: 299,
        delivery: "10 days",
        features: ["Full brand guide", "Stationery", "Unlimited revisions"],
      },
    ],
  },
  {
    slug: "web-development",
    title: "Web Development",
    summary: "Fast, responsive websites built with Next.js and TypeScript.",
    image: "/images/services/web-development.jpg",
    startingPrice: 299,
    priceUnit: "per website",
    includes: [
      "Responsive design",
      "Contact form and email",
      "SEO basics",
      "Deployment",
    ],
    tiers: [
      {
        name: "Basic",
        price: 299,
        delivery: "7 days",
        features: ["1-page website", "Contact form"],
      },
      {
        name: "Standard",
        price: 699,
        delivery: "14 days",
        features: ["5 pages", "Blog", "SEO basics"],
      },
      {
        name: "Premium",
        price: 1499,
        delivery: "30 days",
        features: ["Online shop", "Payments", "Admin panel"],
      },
    ],
  },
  {
    slug: "ui-ux-design",
    title: "UI/UX Design",
    summary: "App and website screens designed in Figma, ready for developers.",
    image: "/images/services/ui-ux-design.jpg",
    startingPrice: 149,
    priceUnit: "per project",
    includes: [
      "Wireframes",
      "High-fidelity screens",
      "Clickable prototype",
      "Developer hand-off",
    ],
    tiers: [
      {
        name: "Basic",
        price: 149,
        delivery: "5 days",
        features: ["3 screens", "Wireframes"],
      },
      {
        name: "Standard",
        price: 399,
        delivery: "10 days",
        features: ["10 screens", "Prototype"],
      },
      {
        name: "Premium",
        price: 899,
        delivery: "21 days",
        features: ["25 screens", "Design system", "Hand-off"],
      },
    ],
  },
  {
    slug: "data-analysis",
    title: "Data Analysis",
    summary: "Clean your data and get clear dashboards and a written summary.",
    image: "/images/services/data-analysis.jpg",
    startingPrice: 79,
    priceUnit: "per project",
    includes: [
      "Data cleaning",
      "Charts and dashboards",
      "Written findings",
      "Source file included",
    ],
    tiers: [
      {
        name: "Basic",
        price: 79,
        delivery: "3 days",
        features: ["1 dataset", "5 charts"],
      },
      {
        name: "Standard",
        price: 199,
        delivery: "7 days",
        features: ["3 datasets", "Dashboard", "Summary"],
      },
      {
        name: "Premium",
        price: 449,
        delivery: "14 days",
        features: ["Unlimited charts", "Live dashboard", "Presentation"],
      },
    ],
  },
];

export const getService = (slug: string) =>
  services.find((s) => s.slug === slug);
