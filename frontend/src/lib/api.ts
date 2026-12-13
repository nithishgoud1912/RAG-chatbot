import type {
  AuthResponse,
  AuthUser,
  ChatHistoryResponse,
  ChatStreamEvent,
  ChatSummary,
} from "@/types/chat";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function extractErrorMessage(response: Response): Promise<string> {
  const text = await response.text();
  if (!text) return `Request failed (${response.status})`;
  try {
    const parsed = JSON.parse(text) as {
      detail?: string | Array<{ msg?: string }>;
    };
    if (typeof parsed.detail === "string") {
      return parsed.detail;
    }
    if (Array.isArray(parsed.detail) && parsed.detail.length > 0) {
      return parsed.detail[0]?.msg ?? text;
    }
  } catch {
    // Fall back to raw text if response is not JSON
  }
  return text;
}

async function parseJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status);
  }
  return response.json() as Promise<T>;
}

function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

export async function fetchHealth(): Promise<{ status: string }> {
  const response = await fetch(`${API_BASE_URL}/api/health`, {
    cache: "no-store",
  });
  return parseJson<{ status: string }>(response);
}

export async function signUp(
  name: string,
  email: string,
  password: string,
): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  return parseJson<AuthResponse>(response);
}

export async function signIn(
  email: string,
  password: string,
): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/auth/signin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return parseJson<AuthResponse>(response);
}

export async function fetchCurrentUser(token: string): Promise<AuthUser> {
  const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
    headers: authHeaders(token),
    cache: "no-store",
  });
  return parseJson<AuthUser>(response);
}

export async function fetchChats(token: string): Promise<ChatSummary[]> {
  const response = await fetch(`${API_BASE_URL}/api/chats`, {
    headers: authHeaders(token),
    cache: "no-store",
  });
  return parseJson<ChatSummary[]>(response);
}

export async function createChat(
  token: string,
  title?: string,
): Promise<ChatSummary> {
  const response = await fetch(`${API_BASE_URL}/api/chats`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(token),
    },
    body: JSON.stringify(title ? { title } : {}),
  });
  return parseJson<ChatSummary>(response);
}

export async function fetchChatHistory(
  token: string,
  chatId: string,
): Promise<ChatHistoryResponse> {
  const encoded = encodeURIComponent(chatId);
  const response = await fetch(
    `${API_BASE_URL}/api/chats/${encoded}/history`,
    {
      headers: authHeaders(token),
      cache: "no-store",
    },
  );
  return parseJson<ChatHistoryResponse>(response);
}

export async function clearChatMessages(
  token: string,
  chatId: string,
): Promise<{ cleared: string }> {
  const encoded = encodeURIComponent(chatId);
  const response = await fetch(`${API_BASE_URL}/api/chats/${encoded}/clear`, {
    method: "POST",
    headers: authHeaders(token),
  });
  return parseJson<{ cleared: string }>(response);
}

export async function deleteChat(
  token: string,
  chatId: string,
): Promise<{ deleted: string }> {
  const encoded = encodeURIComponent(chatId);
  const response = await fetch(`${API_BASE_URL}/api/chats/${encoded}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  return parseJson<{ deleted: string }>(response);
}

export async function streamChatTurn(
  token: string,
  chatId: string,
  question: string,
  onEvent: (event: ChatStreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(token),
    },
    body: JSON.stringify({ chat_id: chatId, question }),
    signal,
  });

  if (!response.ok || !response.body) {
    throw new ApiError(await extractErrorMessage(response), response.status);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split(/\r?\n\r?\n/);
    buffer = blocks.pop() ?? "";

    for (const block of blocks) {
      for (const line of block.split(/\r?\n/)) {
        if (!line.startsWith("data: ")) continue;
        const parsed = JSON.parse(line.slice(6)) as ChatStreamEvent;
        onEvent(parsed);
      }
    }
  }

  if (buffer.trim()) {
    for (const line of buffer.split(/\r?\n/)) {
      if (!line.startsWith("data: ")) continue;
      const parsed = JSON.parse(line.slice(6)) as ChatStreamEvent;
      onEvent(parsed);
    }
  }
}
