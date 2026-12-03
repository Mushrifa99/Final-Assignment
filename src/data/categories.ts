export interface Category {
  name: string;
  slug: string;
  blurb: string;
}

export const categories: Category[] = [
  { name: "Ebooks", slug: "ebooks", blurb: "Guides you can read today" },
  { name: "AI Prompts", slug: "ai-prompts", blurb: "AI prompts and creative resources" },
  { name: "Templates", slug: "templates", blurb: "Ready-to-use digital templates" },
  { name: "Software", slug: "software", blurb: "Useful software and digital tools" },
  { name: "Graphics & UI Kits", slug: "graphics-ui-kits", blurb: "Graphics, designs and UI kits" },
  { name: "Programming Courses", slug: "programming-courses", blurb: "Programming lessons and courses" },
];