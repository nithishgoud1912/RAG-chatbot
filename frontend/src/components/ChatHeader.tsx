"use client";

import { PanelLeft, Trash2 } from "lucide-react";
import { RouteBadge } from "@/components/RouteBadge";
import type { RouteType } from "@/types/chat";

interface ChatHeaderProps {
  chatTitle: string;
  messageCount: number;
  activeRoute: RouteType | null;
  sidebarOpen: boolean;
  isBusy: boolean;
  onToggleSidebar: () => void;
  onClearChat: () => void;
}

export function ChatHeader({
  chatTitle,
  messageCount,
  activeRoute,
  sidebarOpen,
  isBusy,
  onToggleSidebar,
  onClearChat,
}: ChatHeaderProps) {
  return (
    <header className="flex items-center justify-between border-b border-[#DBD2C3] bg-[#FDFBF7] px-4 py-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
          className="rounded-lg border border-[#DBD2C3] bg-[#F7F4EE] p-1.5 text-[#57534E] transition-colors hover:bg-[#E7DFD1] hover:text-[#1C1917]"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-base font-semibold text-[#1C1917]">
              {chatTitle}
            </h1>
            <RouteBadge route={activeRoute} />
          </div>
          <p className="text-xs text-[#78716C]">
            {messageCount === 0
              ? "Ready to chat"
              : `${messageCount} ${messageCount === 1 ? "message" : "messages"}`}
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={isBusy || messageCount === 0}
        onClick={onClearChat}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBD2C3] bg-[#F7F4EE] px-3 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#FCA5A5] hover:bg-[#FEE2E2] hover:text-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Clear Chat</span>
      </button>
    </header>
  );
}
