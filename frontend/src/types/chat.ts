export type RouteType = "web" | "document";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: "bearer";
  user: AuthUser;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface ChatSummary {
  chat_id: string;
  title: string;
  message_count: number;
  last_message: string;
  last_route: RouteType | null;
  updated_at: string;
}

export interface ChatHistoryResponse {
  chat_id: string;
  title: string;
  route: RouteType | null;
  messages: ChatMessage[];
}

export type ChatStreamEvent =
  | { type: "route"; route: RouteType }
  | { type: "token"; content: string }
  | { type: "done"; chat_id: string }
  | { type: "error"; message: string };
