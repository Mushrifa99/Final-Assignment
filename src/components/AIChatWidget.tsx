
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Bot, Send, X } from "lucide-react";

type Message = {
  role: "user" | "assistant";
  content: string;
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

  // Listen for the footer AI Chat button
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

    const updatedMessages: Message[] = [
      ...messages,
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
          history: messages.slice(-6),
        }),
      });

      const data = await response.json();

      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: response.ok
            ? data.answer
            : data.error || "AI assistant is unavailable.",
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
              <p
                key={index}
                className={`ai-message ${message.role}`}
              >
                {message.content}
              </p>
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
