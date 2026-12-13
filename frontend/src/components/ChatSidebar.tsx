"use client";

import {
  LogOut,
  MessageSquare,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import type { AuthUser, ChatSummary } from "@/types/chat";

interface ChatSidebarProps {
  open: boolean;
  chats: ChatSummary[];
  activeChatId: string | null;
  user: AuthUser;
  backendHealthy: boolean;
  isBusy: boolean;
  onClose: () => void;
  onSelectChat: (chatId: string) => void;
  onCreateChat: (customTitle?: string) => void;
  onDeleteChat: (chatId: string) => void;
  onSignOut: () => void;
}

export function ChatSidebar({
  open,
  chats,
  activeChatId,
  user,
  backendHealthy,
  isBusy,
  onClose,
  onSelectChat,
  onCreateChat,
  onDeleteChat,
  onSignOut,
}: ChatSidebarProps) {
  const [customTitle, setCustomTitle] = useState("");

  const handleCustomCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = customTitle.trim();
    if (!trimmed) return;
    onCreateChat(trimmed);
    setCustomTitle("");
  };

  if (!open) return null;

  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 z-20 bg-[#1C1917]/25 md:hidden"
      />
      <aside
        aria-label="Chats"
        className="fixed inset-y-0 left-0 z-30 flex h-full w-72 shrink-0 flex-col border-r border-[#DBD2C3] bg-[#EFEAE0] text-[#1C1917] md:static md:z-auto"
      >
        <div className="flex items-center justify-between border-b border-[#DBD2C3] px-4 py-3.5">
          <div className="flex items-center gap-2">
            <MessageSquare
              className="h-4 w-4 text-[#C2410C]"
              aria-hidden="true"
            />
            <span className="text-sm font-semibold tracking-tight">Chats</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-md p-1 text-[#57534E] transition-colors hover:bg-[#E2D9CA] hover:text-[#1C1917] md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[#DBD2C3] p-3">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onCreateChat()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-3 py-2 text-sm font-medium text-[#FFFDF9] transition-colors hover:bg-[#9A3412] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Chat</span>
          </button>

          <form onSubmit={handleCustomCreate} className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Name a new chat..."
              disabled={isBusy}
              className="min-w-0 flex-1 rounded-md border border-[#CFC5B4] bg-[#FDFBF7] px-2.5 py-1.5 text-xs text-[#1C1917] placeholder:text-[#78716C] focus:border-[#C2410C] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isBusy || !customTitle.trim()}
              className="rounded-md border border-[#CFC5B4] bg-[#FDFBF7] px-2.5 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#E2D9CA] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Create
            </button>
          </form>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5">
          <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
            Recent Chats
          </p>

          <ul className="space-y-1">
            {chats.map((chat) => {
              const isActive = chat.chat_id === activeChatId;
              return (
                <li
                  key={chat.chat_id}
                  className={
                    isActive
                      ? "group flex items-center gap-1 rounded-lg border border-[#D8B8A5] bg-[#FBF4EE] pr-1.5"
                      : "group flex items-center gap-1 rounded-lg border border-transparent pr-1.5 hover:bg-[#E5DDD0]"
                  }
                >
                  <button
                    type="button"
                    disabled={isBusy && !isActive}
                    onClick={() => onSelectChat(chat.chat_id)}
                    className="min-w-0 flex-1 px-2.5 py-2 text-left disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <MessageSquare
                          className={
                            isActive
                              ? "h-3.5 w-3.5 shrink-0 text-[#C2410C]"
                              : "h-3.5 w-3.5 shrink-0 text-[#78716C]"
                          }
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm font-medium text-[#1C1917]">
                          {chat.title}
                        </span>
                      </span>
                      <span className="shrink-0 rounded bg-[#E4DCCE] px-1.5 py-0.5 text-[10px] font-medium text-[#57534E]">
                        {chat.message_count}
                      </span>
                    </div>
                    {chat.last_message && (
                      <p className="mt-0.5 truncate text-xs text-[#57534E]">
                        {chat.last_message}
                      </p>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onDeleteChat(chat.chat_id)}
                    aria-label={`Delete chat ${chat.title}`}
                    title="Delete chat"
                    className="rounded p-1.5 text-[#78716C] opacity-75 transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C] group-hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}

            {chats.length === 0 && (
              <li className="px-2 py-3 text-xs text-[#78716C]">
                No chats yet. Start a conversation to create your first chat.
              </li>
            )}
          </ul>
        </nav>

        <div className="border-t border-[#DBD2C3] p-3">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#DBD2C3] bg-[#FDFBF7] p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#292524] text-xs font-semibold text-[#FFFDF9]">
                {initials || "U"}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#1C1917]">
                  {user.name}
                </p>
                <p className="truncate text-[11px] text-[#78716C]">
                  {user.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-lg p-1.5 text-[#57534E] transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2.5 flex items-center gap-2 px-1 text-xs text-[#57534E]">
            <span
              className={
                backendHealthy
                  ? "h-2 w-2 rounded-full bg-[#3F6212]"
                  : "h-2 w-2 rounded-full bg-[#B91C1C]"
              }
              aria-hidden="true"
            />
            <span>
              {backendHealthy ? "Connected" : "Server offline (port 8000)"}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
