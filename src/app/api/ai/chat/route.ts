
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export async function POST(request: Request) {
  try {
    // Require login
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please sign in to use GreenMarket AI." },
        { status: 401 }
      );
    }

    // Read API key on the server only
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "AI assistant is not configured yet." },
        { status: 503 }
      );
    }

    const body = await request.json();

    const message = String(body.message ?? "").trim();

    if (!message || message.length > 2000) {
      return NextResponse.json(
        {
          error:
            "Message must be between 1 and 2,000 characters.",
        },
        { status: 400 }
      );
    }

    // Validate conversation history
    const history: ChatMessage[] = Array.isArray(body.history)
      ? body.history
          .filter(
            (item: unknown): item is ChatMessage => {
              if (
                typeof item !== "object" ||
                item === null
              ) {
                return false;
              }

              const candidate = item as Record<string, unknown>;

              return (
                (candidate.role === "user" ||
                  candidate.role === "assistant") &&
                typeof candidate.content === "string"
              );
            }
          )
          .slice(-6)
          .map((item: ChatMessage) => ({
            role: item.role,
            content: item.content.slice(0, 1500),
          }))
      : [];

    // Connect to OpenAI
    const aiResponse = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model:
            process.env.OPENAI_MODEL || "gpt-4.1-mini",
          messages: [
            {
              role: "system",
              content: `
You are GreenMarket AI, the helpful assistant for GreenMarket,
a digital products and services marketplace.

GreenMarket includes:
- Digital products
- E-books and PDF resources
- AI prompts and templates
- Graphic design resources
- UI/UX design resources
- Web development resources
- AI images and services
- Data analysis resources
- Online courses and learning resources
- Buyer, seller, student, instructor and admin dashboards

Help buyers:
- Discover digital products, ebooks and templates.
- Understand product descriptions and pricing.
- Navigate cart, checkout and buyer dashboard features.
- Understand order and download processes.

Help sellers:
- Understand how to list digital products.
- Navigate seller dashboard features.
- Understand product submission and admin approval.
- Understand orders, reviews and seller earnings.

Help students:
- Understand how to navigate courses and learning resources.
- Understand course enrolment and learning features.
- Find information about assignments and certificates.

Help instructors:
- Understand course management.
- Understand student enrolments.
- Navigate instructor dashboard features.

Important rules:
- Never claim an order, payment, download, enrollment or certificate
  has been completed unless the system actually confirms it.
- Never invent product availability, prices or course details.
- Never request passwords, card numbers, CVV, API keys or private
  payment information.
- Never expose database credentials or secret environment variables.
- For account-specific actions, direct users to the appropriate
  GreenMarket dashboard.
- Be friendly, helpful, clear and concise.
- If you do not know an answer, say so honestly.
              `.trim(),
            },
            ...history,
            {
              role: "user",
              content: message,
            },
          ],
          temperature: 0.5,
        }),
        cache: "no-store",
      }
    );

    const data = await aiResponse.json();

    if (!aiResponse.ok) {
      console.error(
        "OpenAI response:",
        aiResponse.status,
        JSON.stringify(data).slice(0, 500)
      );

      return NextResponse.json(
        {
          error:
            "The AI assistant is temporarily unavailable.",
        },
        { status: 502 }
      );
    }

    const answer = data.choices?.[0]?.message?.content;

    if (
      typeof answer !== "string" ||
      !answer.trim()
    ) {
      return NextResponse.json(
        { error: "AI returned an empty response." },
        { status: 502 }
      );
    }

    return NextResponse.json({ answer });
  } catch (error) {
    console.error("GreenMarket AI error:", error);

    return NextResponse.json(
      { error: "Could not contact the AI service." },
      { status: 500 }
    );
  }
}
