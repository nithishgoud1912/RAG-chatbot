import { create } from "zustand";
import type { ChatMessage, RouteType } from "@/types/chat";

interface ChatUIState {
  activeChatId: string | null;
  sidebarOpen: boolean;
  isStreaming: boolean;
  streamingChatId: string | null;
  streamingContent: string;
  activeRoute: RouteType | null;
  pendingUserMessage: ChatMessage | null;
  streamError: string | null;
  setActiveChatId: (chatId: string | null) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  startStream: (chatId: string, question: string) => void;
  setActiveRoute: (route: RouteType) => void;
  appendToken: (token: string) => void;
  setStreamError: (message: string | null) => void;
  finishStream: () => void;
  resetChatUI: () => void;
}

export const useChatStore = create<ChatUIState>((set) => ({
  activeChatId: null,
  sidebarOpen: true,
  isStreaming: false,
  streamingChatId: null,
  streamingContent: "",
  activeRoute: null,
  pendingUserMessage: null,
  streamError: null,
  setActiveChatId: (chatId) =>
    set({ activeChatId: chatId, streamError: null }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  startStream: (chatId, question) =>
    set({
      isStreaming: true,
      streamingChatId: chatId,
      streamingContent: "",
      activeRoute: null,
      streamError: null,
      pendingUserMessage: {
        id: `pending-${Date.now()}`,
        role: "user",
        content: question,
      },
    }),
  setActiveRoute: (route) => set({ activeRoute: route }),
  appendToken: (token) =>
    set((state) => ({ streamingContent: state.streamingContent + token })),
  setStreamError: (message) => set({ streamError: message }),
  finishStream: () =>
    set({
      isStreaming: false,
      streamingChatId: null,
      streamingContent: "",
      pendingUserMessage: null,
    }),
  resetChatUI: () =>
    set({
      activeChatId: null,
      isStreaming: false,
      streamingChatId: null,
      streamingContent: "",
      activeRoute: null,
      pendingUserMessage: null,
      streamError: null,
    }),
}));
