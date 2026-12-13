"use client";

import { ArrowUp, Square } from "lucide-react";
import { useState, type KeyboardEvent } from "react";

interface ChatComposerProps {
  isStreaming: boolean;
  disabled: boolean;
  onSend: (question: string) => void;
  onStop: () => void;
}

export function ChatComposer({
  isStreaming,
  disabled,
  onSend,
  onStop,
}: ChatComposerProps) {
  const [input, setInput] = useState("");

  const submit = () => {
    const trimmed = input.trim();
    if (!trimmed || isStreaming || disabled) return;
    onSend(trimmed);
    setInput("");
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className="border-t border-[#DBD2C3] bg-[#F7F4EE] px-4 py-3.5 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-end gap-2 rounded-2xl border border-[#CFC5B4] bg-[#FDFBF7] p-2 focus-within:border-[#C2410C]">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question... (Enter to send, Shift+Enter for new line)"
            disabled={disabled}
            className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none disabled:cursor-not-allowed"
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop generating"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#292524] text-[#FFFDF9] transition-colors hover:bg-[#1C1917]"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={disabled || !input.trim()}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C2410C] text-[#FFFDF9] transition-colors hover:bg-[#9A3412] disabled:cursor-not-allowed disabled:bg-[#CFC5B4] disabled:text-[#78716C]"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
