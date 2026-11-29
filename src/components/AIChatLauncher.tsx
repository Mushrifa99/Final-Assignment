
"use client";

import { Bot } from "lucide-react";

export default function AIChatLauncher() {
  function openAIChat() {
    window.dispatchEvent(new Event("open-greenmarket-ai"));
  }

  return (
    <button
      type="button"
      className="footer-ai-link"
      onClick={openAIChat}
    >
      <Bot size={17} />
      Chat with GreenMarket AI
    </button>
  );
}
