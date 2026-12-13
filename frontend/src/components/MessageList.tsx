"use client";

import { Bot, Sparkles, User } from "lucide-react";
import { useEffect, useRef } from "react";
import type { ChatMessage } from "@/types/chat";

interface MessageListProps {
  messages: ChatMessage[];
  isLoading: boolean;
  isStreaming: boolean;
  streamingContent: string;
  streamError: string | null;
  onSelectSuggestion: (prompt: string) => void;
}

const STARTER_PROMPTS = [
  "What is RAG?",
  "What is the latest Python release?",
  "Give me a quick overview of LangGraph.",
];

export function MessageList({
  messages,
  isLoading,
  isStreaming,
  streamingContent,
  streamError,
  onSelectSuggestion,
}: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, streamingContent, isStreaming]);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-sm text-[#78716C]">
        Loading chat history...
      </div>
    );
  }

  if (messages.length === 0 && !isStreaming) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#DBD2C3] bg-[#EFEAE0] text-[#C2410C]">
          <Sparkles className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-semibold text-[#1C1917]">
          How can I help you today?
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-[#57534E]">
          Ask a question below to begin a conversation, or choose an existing
          chat from the sidebar.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onSelectSuggestion(prompt)}
              className="rounded-lg border border-[#DBD2C3] bg-[#FDFBF7] px-3.5 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:border-[#C2410C] hover:bg-[#FBF4EE]"
            >
              {prompt}
            </button>
          ))}
        </div>

        {streamError && (
          <div
            role="alert"
            className="mt-6 max-w-lg rounded-lg border border-[#FCA5A5] bg-[#FEE2E2] px-4 py-2.5 text-xs text-[#B91C1C]"
          >
            {streamError}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        {messages.map((message) => {
          const isUser = message.role === "user";
          return (
            <div
              key={message.id}
              className={
                isUser
                  ? "flex items-start justify-end gap-3"
                  : "flex items-start justify-start gap-3"
              }
            >
              {!isUser && (
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DBD2C3] bg-[#EFEAE0] text-[#C2410C]">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </div>
              )}

              <div
                className={
                  isUser
                    ? "max-w-[82%] rounded-2xl rounded-tr-sm bg-[#C2410C] px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-[#FFFDF9]"
                    : "max-w-[85%] rounded-2xl rounded-tl-sm border border-[#DBD2C3] bg-[#FDFBF7] px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-[#1C1917]"
                }
              >
                {message.content}
              </div>

              {isUser && (
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#292524] text-[#F7F4EE]">
                  <User className="h-4 w-4" aria-hidden="true" />
                </div>
              )}
            </div>
          );
        })}

        {isStreaming && (
          <div className="flex items-start justify-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DBD2C3] bg-[#EFEAE0] text-[#C2410C]">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-[#DBD2C3] bg-[#FDFBF7] px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-[#1C1917]">
              {streamingContent || (
                <span className="text-[#78716C]">Thinking...</span>
              )}
            </div>
          </div>
        )}

        {streamError && (
          <div
            role="alert"
            className="rounded-lg border border-[#FCA5A5] bg-[#FEE2E2] px-4 py-2.5 text-xs text-[#B91C1C]"
          >
            {streamError}
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
