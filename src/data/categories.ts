export interface Category {
  name: string;
  slug: string;
  blurb: string;
}

export const categories: Category[] = [
  { name: "Ebooks", slug: "ebook", blurb: "Guides you can read today" },
  { name: "Courses", slug: "course", blurb: "Video lessons with certificates" },
  { name: "Graphic Design", slug: "graphic design", blurb: "Logos, packs and brand kits" },
  { name: "UI/UX", slug: "ui/ux", blurb: "Figma kits and screens" },
  { name: "Web Development", slug: "web development", blurb: "Templates and starter code" },
  { name: "AI Images", slug: "ai images", blurb: "Prompt packs and art" },
  { name: "Data Analysis", slug: "data analysis", blurb: "Dashboards and datasets" },
  { name: "AI Integration", slug: "ai integration", blurb: "Add AI to your apps" },
  { name: "Certificates", slug: "certificates", blurb: "Printable certificate designs" },
];
