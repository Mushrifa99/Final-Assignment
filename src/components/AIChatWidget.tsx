
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bot, Send, X, ShoppingBag } from "lucide-react";

type ProductResult = {
  id: number;
  slug: string;
  title: string;
  image: string | null;
  category: string;
  type: string;
  price: number | string;
  currency: string;
  description: string | null;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  results?: ProductResult[];
};

export default function AIChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm GreenMarket AI. I can help you discover digital products, services and courses. How can I help you today?",
    },
  ]);

  useEffect(() => {
    const handleOpenChat = () => setOpen(true);

    window.addEventListener("open-greenmarket-ai", handleOpenChat);

    return () => {
      window.removeEventListener("open-greenmarket-ai", handleOpenChat);
    };
  }, []);

  async function sendMessage(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const message = input.trim();

    if (!message || busy) return;

    const previousMessages = messages;

    const updatedMessages: Message[] = [
      ...previousMessages,
      { role: "user", content: message },
    ];

    setMessages(updatedMessages);
    setInput("");
    setBusy(true);

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message,
          history: previousMessages.slice(-6).map((item) => ({
            role: item.role,
            content: item.content,
          })),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessages([
          ...updatedMessages,
          {
            role: "assistant",
            content: data.error || "AI assistant is unavailable.",
          },
        ]);
        return;
      }

      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: data.answer || "I couldn't find an answer.",
          results: Array.isArray(data.results) ? data.results : [],
        },
      ]);
    } catch {
      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: "I couldn't connect. Please try again.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {open && (
        <section
          className="ai-chat-panel"
          aria-label="GreenMarket AI assistant"
        >
          <header className="ai-chat-header">
            <div className="ai-chat-title">
              <span className="ai-chat-avatar">
                <Bot size={21} />
              </span>

              <div>
                <strong>GreenMarket AI</strong>
                <small>Marketplace Assistant</small>
              </div>
            </div>

            <button
              type="button"
              className="ai-chat-close"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
            >
              <X size={20} />
            </button>
          </header>

          <div className="ai-chat-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div key={index} className={`ai-message-group ${message.role}`}>
                <p className={`ai-message ${message.role}`}>
                  {message.content}
                </p>

                {message.results && message.results.length > 0 && (
                  <div className="ai-product-results">
                    {message.results.map((product) => (
                      <article
                        className="ai-product-card"
                        key={product.id}
                      >
                        <Link
                          href={`/marketplace/${encodeURIComponent(product.slug)}`}
                          className="ai-product-image"
                          onClick={() => setOpen(false)}
                        >
                          {product.image ? (
                            <Image
                              src={product.image}
                              alt={product.title}
                              width={120}
                              height={100}
                              unoptimized
                            />
                          ) : (
                            <ShoppingBag size={32} />
                          )}
                        </Link>

                        <div className="ai-product-info">
                          <span className="ai-product-category">
                            {product.category}
                          </span>

                          <strong>{product.title}</strong>

                          <span className="ai-product-price">
                            {Number(product.price).toFixed(2)} {product.currency}
                          </span>

                          <Link
                            href={`/marketplace/${encodeURIComponent(product.slug)}`}
                            className="ai-product-link"
                            onClick={() => setOpen(false)}
                          >
                            View Product →
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {busy && (
              <p className="ai-message assistant">
                Thinking...
              </p>
            )}
          </div>

          <form className="ai-chat-form" onSubmit={sendMessage}>
            <input
              className="ai-chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about products or courses..."
              maxLength={2000}
              aria-label="Your message"
            />

            <button
              type="submit"
              className="ai-chat-send"
              disabled={busy || !input.trim()}
              aria-label="Send message"
            >
              <Send size={18} />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="ai-fab"
        onClick={() => setOpen((value) => !value)}
        aria-label="Open GreenMarket AI assistant"
        title="Chat with GreenMarket AI"
      >
        <span className="ai-pulse" />
        <Bot size={25} />
      </button>
    </>
  );
}
