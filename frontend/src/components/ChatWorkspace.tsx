"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { AuthScreen } from "@/components/AuthScreen";
import { ChatComposer } from "@/components/ChatComposer";
import { ChatHeader } from "@/components/ChatHeader";
import { ChatSidebar } from "@/components/ChatSidebar";
import { MessageList } from "@/components/MessageList";
import {
  ApiError,
  clearChatMessages,
  createChat,
  deleteChat,
  fetchChatHistory,
  fetchChats,
  fetchCurrentUser,
  fetchHealth,
  streamChatTurn,
} from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";

export function ChatWorkspace() {
  const queryClient = useQueryClient();
  const abortControllerRef = useRef<AbortController | null>(null);

  const { token, user, hydrated, hydrate, setUser, signOut } = useAuthStore();
  const {
    activeChatId,
    sidebarOpen,
    isStreaming,
    streamingChatId,
    streamingContent,
    activeRoute,
    pendingUserMessage,
    streamError,
    setActiveChatId,
    setSidebarOpen,
    toggleSidebar,
    startStream,
    setActiveRoute,
    appendToken,
    setStreamError,
    finishStream,
    resetChatUI,
  } = useChatStore();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const handleSignOut = () => {
    abortControllerRef.current?.abort();
    signOut();
    resetChatUI();
    queryClient.clear();
  };

  const healthQuery = useQuery({
    queryKey: ["health"],
    queryFn: fetchHealth,
    retry: false,
    refetchInterval: 15_000,
  });

  const meQuery = useQuery({
    queryKey: ["auth", "me", token],
    queryFn: () => fetchCurrentUser(token!),
    enabled: hydrated && Boolean(token),
    retry: false,
  });

  useEffect(() => {
    if (meQuery.data) {
      setUser(meQuery.data);
    }
  }, [meQuery.data, setUser]);

  useEffect(() => {
    if (meQuery.error instanceof ApiError && meQuery.error.status === 401) {
      signOut();
      resetChatUI();
      queryClient.clear();
    }
  }, [meQuery.error, signOut, resetChatUI, queryClient]);

  const isAuthenticated = Boolean(token && user);

  const chatsQuery = useQuery({
    queryKey: ["chats", user?.id],
    queryFn: () => fetchChats(token!),
    enabled: isAuthenticated,
    retry: false,
  });

  useEffect(() => {
    if (!chatsQuery.data) return;
    if (
      chatsQuery.data.length > 0 &&
      (!activeChatId ||
        !chatsQuery.data.some((c) => c.chat_id === activeChatId))
    ) {
      setActiveChatId(chatsQuery.data[0].chat_id);
    }
  }, [chatsQuery.data, activeChatId, setActiveChatId]);

  const historyQuery = useQuery({
    queryKey: ["history", user?.id, activeChatId],
    queryFn: () => fetchChatHistory(token!, activeChatId!),
    enabled: isAuthenticated && Boolean(activeChatId),
    retry: false,
  });

  const createChatMutation = useMutation({
    mutationFn: (customTitle?: string) => createChat(token!, customTitle),
    onSuccess: async (created) => {
      setActiveChatId(created.chat_id);
      await queryClient.invalidateQueries({ queryKey: ["chats", user?.id] });
    },
  });

  const clearChatMutation = useMutation({
    mutationFn: (chatId: string) => clearChatMessages(token!, chatId),
    onSuccess: async (_data, chatId) => {
      await queryClient.invalidateQueries({ queryKey: ["chats", user?.id] });
      await queryClient.invalidateQueries({
        queryKey: ["history", user?.id, chatId],
      });
    },
  });

  const deleteChatMutation = useMutation({
    mutationFn: (chatId: string) => deleteChat(token!, chatId),
    onSuccess: async (_data, deletedChatId) => {
      if (activeChatId === deletedChatId) {
        setActiveChatId(null);
      }
      await queryClient.invalidateQueries({ queryKey: ["chats", user?.id] });
      queryClient.removeQueries({
        queryKey: ["history", user?.id, deletedChatId],
      });
    },
  });

  const handleSend = async (question: string) => {
    if (!token) return;

    let targetChatId = activeChatId;
    if (!targetChatId) {
      try {
        const created = await createChat(token);
        targetChatId = created.chat_id;
        setActiveChatId(targetChatId);
        await queryClient.invalidateQueries({ queryKey: ["chats", user?.id] });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          handleSignOut();
          return;
        }
        setStreamError(
          error instanceof Error ? error.message : "Failed to start chat.",
        );
        return;
      }
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    startStream(targetChatId, question);

    try {
      await streamChatTurn(
        token,
        targetChatId,
        question,
        (event) => {
          if (event.type === "route") {
            setActiveRoute(event.route);
          } else if (event.type === "token") {
            appendToken(event.content);
          } else if (event.type === "error") {
            setStreamError(event.message);
          }
        },
        controller.signal,
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        handleSignOut();
        return;
      }
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setStreamError(
          error instanceof Error ? error.message : "Failed to stream response.",
        );
      }
    } finally {
      abortControllerRef.current = null;
      await queryClient.invalidateQueries({
        queryKey: ["history", user?.id, targetChatId],
      });
      await queryClient.invalidateQueries({ queryKey: ["chats", user?.id] });
      finishStream();
    }
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
  };

  if (!hydrated || (Boolean(token) && !user && meQuery.isLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F4EE] text-sm text-[#57534E]">
        Restoring your session...
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <AuthScreen backendHealthy={healthQuery.isSuccess} />;
  }

  const chats = chatsQuery.data ?? [];
  const activeChat = chats.find((c) => c.chat_id === activeChatId);
  const persistedMessages = activeChatId
    ? (historyQuery.data?.messages ?? [])
    : [];
  const isStreamingActiveChat =
    isStreaming && streamingChatId === activeChatId;
  const displayedMessages =
    isStreamingActiveChat && pendingUserMessage
      ? [...persistedMessages, pendingUserMessage]
      : persistedMessages;
  const displayedRoute = isStreamingActiveChat
    ? activeRoute
    : (historyQuery.data?.route ?? null);
  const activeTitle =
    activeChat?.title ?? historyQuery.data?.title ?? "New Chat";

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F7F4EE] text-[#1C1917]">
      <ChatSidebar
        open={sidebarOpen}
        chats={chats}
        activeChatId={activeChatId}
        user={user}
        backendHealthy={healthQuery.isSuccess}
        isBusy={isStreaming}
        onClose={() => setSidebarOpen(false)}
        onSelectChat={(chatId) => setActiveChatId(chatId)}
        onCreateChat={(customTitle) => createChatMutation.mutate(customTitle)}
        onDeleteChat={(chatId) => deleteChatMutation.mutate(chatId)}
        onSignOut={handleSignOut}
      />

      <main className="flex min-w-0 flex-1 flex-col bg-[#F7F4EE]">
        <ChatHeader
          chatTitle={activeTitle}
          messageCount={persistedMessages.length}
          activeRoute={displayedRoute}
          sidebarOpen={sidebarOpen}
          isBusy={
            isStreaming ||
            clearChatMutation.isPending ||
            deleteChatMutation.isPending
          }
          onToggleSidebar={toggleSidebar}
          onClearChat={() => {
            if (activeChatId) clearChatMutation.mutate(activeChatId);
          }}
        />

        <MessageList
          messages={displayedMessages}
          isLoading={
            Boolean(activeChatId) &&
            historyQuery.isLoading &&
            !isStreamingActiveChat
          }
          isStreaming={isStreamingActiveChat}
          streamingContent={streamingContent}
          streamError={streamError}
          onSelectSuggestion={handleSend}
        />

        <ChatComposer
          isStreaming={isStreaming}
          disabled={!healthQuery.isSuccess}
          onSend={handleSend}
          onStop={handleStop}
        />
      </main>
    </div>
  );
}
