import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2";

export const runtime = "nodejs";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "can",
  "you",
  "help",
  "find",
  "show",
  "me",
  "please",
  "want",
  "need",
  "looking",
  "search",
  "some",
  "any",
  "what",
  "are",
  "is",
  "how",
  "about",
  "from",
  "have",
  "get",
  "give",
  "available",
  "products",
  "product",
  "services",
  "service",
  "courses",
  "course",
  "greenmarket",
  "recommend",
  "recommendations",
  "browse",
  "do",
  "does",
  "there",
]);

function getSearchWords(message: string): string[] {
  return [
    ...new Set(
      (message.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter(
        (word) => !STOP_WORDS.has(word),
      ),
    ),
  ].slice(0, 6);
}

function getCatalogueIntent(
  message: string,
): "products" | "services" | "courses" | "all" | null {
  const text = message.toLowerCase();

  if (/\b(service|services|hire|freelancer|freelancers)\b/.test(text)) {
    return "services";
  }

  if (
    /\b(course|courses|class|classes|training|lessons|enrollment|enrolment)\b/.test(
      text,
    )
  ) {
    return "courses";
  }

  if (
    /\b(product|products|ebook|ebooks|e-book|e-books|pdf|pdfs|template|templates|prompt|prompts|playbook|handbook|graphics|kit|kits)\b/.test(
      text,
    )
  ) {
    return "products";
  }

  if (
    /\b(catalogue|catalog|browse|what do you sell|what is available|all listings)\b/.test(
      text,
    )
  ) {
    return "all";
  }

  return null;
}

function createSearchConditions(
  words: string[],
  columns: string[],
): { sql: string; params: string[] } {
  if (!words.length) {
    return { sql: "", params: [] };
  }

  const sql = words
    .map(
      () =>
        `(${columns
          .map((column) => `LOWER(COALESCE(${column}, '')) LIKE ?`)
          .join(" OR ")})`,
    )
    .join(" OR ");

  return {
    sql: `AND (${sql})`,
    params: words.flatMap((word) => columns.map(() => `%${word}%`)),
  };
}

function formatPrice(price: number | string, currency: string) {
  return `${Number(price).toFixed(2)} ${currency}`;
}

type ProductRow = RowDataPacket & {
  id: number;
  slug: string;
  title: string;
  tagline: string | null;
  description: string | null;
  type: string;
  price: number | string;
  currency: string;
  front_image: string | null;
  category_name: string | null;
};

type ServiceRow = RowDataPacket & {
  id: number;
  slug: string;
  title: string;
  tagline: string | null;
  summary: string | null;
  description: string | null;
  category_name: string | null;
};

type TierRow = RowDataPacket & {
  service_id: number;
  name: string;
  price: number | string;
  currency: string;
  delivery: string | null;
  features: unknown;
};

type CourseRow = RowDataPacket & {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  price: number | string;
  currency: string;
  level: string | null;
};

async function searchProducts(words: string[]) {
  const search = createSearchConditions(words, [
    "p.title",
    "p.tagline",
    "p.description",
    "p.type",
    "c.name",
  ]);

  const [rows] = await db().execute<ProductRow[]>(
    `
    SELECT
      p.id,
      p.slug,
      p.title,
      p.tagline,
      p.description,
      p.type,
      p.price,
      p.currency,
      p.front_image,
      c.name AS category_name
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE p.status = 'approved'
    ${search.sql}
    ORDER BY p.created_at DESC
    LIMIT 8
    `,
    search.params,
  );

  return rows;
}

async function searchServices(words: string[]) {
  const search = createSearchConditions(words, [
    "s.title",
    "s.tagline",
    "s.summary",
    "s.description",
    "c.name",
  ]);

  const [services] = await db().execute<ServiceRow[]>(
    `
    SELECT
      s.id,
      s.slug,
      s.title,
      s.tagline,
      s.summary,
      s.description,
      c.name AS category_name
    FROM services s
    LEFT JOIN categories c ON c.id = s.category_id
    WHERE s.status = 'approved'
    ${search.sql}
    ORDER BY s.created_at DESC
    LIMIT 8
    `,
    search.params,
  );

  if (!services.length) return [];

  const ids = services.map((service) => service.id);
  const placeholders = ids.map(() => "?").join(",");

  const [tiers] = await db().execute<TierRow[]>(
    `
    SELECT service_id, name, price, currency, delivery, features
    FROM service_tiers
    WHERE service_id IN (${placeholders})
    ORDER BY FIELD(name, 'Basic', 'Standard', 'Premium')
    `,
    ids,
  );

  return services.map((service) => ({
    ...service,
    packages: tiers
      .filter((tier) => tier.service_id === service.id)
      .map((tier) => ({
        name: tier.name,
        price: tier.price,
        currency: tier.currency,
        delivery: tier.delivery,
        features: tier.features,
      })),
  }));
}

async function searchCourses(words: string[]) {
  const search = createSearchConditions(words, [
    "title",
    "description",
    "level",
  ]);

  const [rows] = await db().execute<CourseRow[]>(
    `
    SELECT id, slug, title, description, price, currency, level
    FROM courses
    WHERE status = 'approved'
    ${search.sql}
    ORDER BY created_at DESC
    LIMIT 8
    `,
    search.params,
  );

  return rows;
}

const SYSTEM_PROMPT = `
You are GreenMarket AI, a helpful assistant for GreenMarket.

Help customers understand the marketplace, its features,
digital products, services, courses and account functions.

Never invent product names, services, courses, prices or links.
Never claim an order or payment is completed without confirmation.
Never request passwords, API keys or payment card information.
Never expose database credentials or secrets.
Be friendly, clear and concise.
`;

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please sign in to use GreenMarket AI." },
        { status: 401 },
      );
    }

    const body = await request.json();
    const message = String(body.message ?? "").trim();

    if (!message || message.length > 2000) {
      return NextResponse.json(
        { error: "Message must be between 1 and 2,000 characters." },
        { status: 400 },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API key is not configured." },
        { status: 503 },
      );
    }

    const words = getSearchWords(message);
    const intent = getCatalogueIntent(message);

    const [products, services, courses] = await Promise.all([
      searchProducts(words),
      searchServices(words),
      searchCourses(words),
    ]);

    const catalogue = {
      products: products.map((item) => ({
        id: item.id,
        slug: item.slug,
        title: item.title,
        image: item.front_image,
        category: item.category_name || "Uncategorized",
        type: item.type,
        price: item.price,
        currency: item.currency,
        description: item.description || item.tagline,
      })),

      services: services.map((item) => ({
        id: item.id,
        slug: item.slug,
        title: item.title,
        category: item.category_name || "Uncategorized",
        description: item.description || item.summary || item.tagline,
        packages: item.packages,
      })),

      courses: courses.map((item) => ({
        id: item.id,
        slug: item.slug,
        title: item.title,
        description: item.description,
        price: item.price,
        currency: item.currency,
        level: item.level,
      })),
    };

    // Return actual database products for product searches.
    if (intent === "products") {
      return NextResponse.json({
        answer: catalogue.products.length
          ? `I found ${catalogue.products.length} approved product(s) in GreenMarket.`
          : "There are currently no matching approved products available.",
        results: catalogue.products,
      });
    }

    // Services are read from the approved services table.
    if (intent === "services") {
      const answer = catalogue.services.length
        ? catalogue.services
            .map((service) => {
              const packages = service.packages.length
                ? service.packages
                    .map(
                      (pkg) =>
                        `- ${pkg.name}: ${formatPrice(pkg.price, pkg.currency)}`,
                    )
                    .join("\n")
                : "- No packages or prices listed.";

              return `${service.title}\n${service.description || ""}\n${packages}`;
            })
            .join("\n\n")
        : "There are currently no approved services available in GreenMarket.";

      return NextResponse.json({ answer });
    }

    // Courses are read from the approved courses table.
    if (intent === "courses") {
      const answer = catalogue.courses.length
        ? catalogue.courses
            .map(
              (course) =>
                `${course.title}\nLevel: ${course.level || "Not specified"}\nPrice: ${formatPrice(course.price, course.currency)}`,
            )
            .join("\n\n")
        : "There are currently no matching approved courses available.";

      return NextResponse.json({ answer });
    }

    if (intent === "all") {
      const sections = [
        catalogue.products.length
          ? "APPROVED PRODUCTS\n" +
            catalogue.products
              .map((p) => `- ${p.title}: ${formatPrice(p.price, p.currency)}`)
              .join("\n")
          : "No approved products found.",

        catalogue.services.length
          ? "APPROVED SERVICES\n" +
            catalogue.services.map((s) => `- ${s.title}`).join("\n")
          : "No approved services found.",

        catalogue.courses.length
          ? "APPROVED COURSES\n" +
            catalogue.courses
              .map((c) => `- ${c.title}: ${formatPrice(c.price, c.currency)}`)
              .join("\n")
          : "No approved courses found.",
      ];

      return NextResponse.json({ answer: sections.join("\n\n") });
    }

    // Gemini handles normal marketplace questions.
    const history: ChatMessage[] = Array.isArray(body.history)
      ? body.history
          .filter((item: unknown): item is ChatMessage => {
            if (!item || typeof item !== "object") return false;

            const candidate = item as Record<string, unknown>;

            return (
              (candidate.role === "user" || candidate.role === "assistant") &&
              typeof candidate.content === "string"
            );
          })
          .slice(-6)
          .map((item: ChatMessage) => ({
            role: item.role,
            content: item.content.slice(0, 1500),
          }))
      : [];

    const contents = [
      ...history.map((item) => ({
        role: item.role === "assistant" ? "model" : "user",
        parts: [{ text: item.content }],
      })),
      {
        role: "user",
        parts: [
          {
            text: `
Customer message:
${message}

CURRENT APPROVED GREENMARKET CATALOGUE:
${JSON.stringify(catalogue, null, 2)}

Answer helpfully. Do not invent catalogue items or prices.
          `.trim(),
          },
        ],
      },
    ];

    const model = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";

    const aiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents,
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1000,
          },
        }),
        cache: "no-store",
      },
    );

    const data = await aiResponse.json();

    if (!aiResponse.ok) {
      console.error("Gemini API error:", aiResponse.status, data);

      return NextResponse.json(
        {
          error:
            aiResponse.status === 429
              ? "Gemini usage limit reached. Please try again later."
              : "Gemini AI is temporarily unavailable.",
        },
        { status: 502 },
      );
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text || "")
      .join("")
      .trim();

    if (!answer) {
      return NextResponse.json(
        { error: "Gemini returned an empty response." },
        { status: 502 },
      );
    }

    return NextResponse.json({ answer });
  } catch (error) {
    console.error("GreenMarket AI error:", error);

    return NextResponse.json(
      { error: "Could not contact GreenMarket AI. Please try again." },
      { status: 500 },
    );
  }
}
