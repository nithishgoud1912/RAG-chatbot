import { create } from "zustand";
import type { AuthUser } from "@/types/chat";

const TOKEN_STORAGE_KEY = "rag_chatbot_jwt";

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  hydrated: boolean;
  hydrate: () => void;
  setAuth: (token: string, user: AuthUser) => void;
  setUser: (user: AuthUser | null) => void;
  signOut: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  hydrated: false,
  hydrate: () => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    set({ token: saved, hydrated: true });
  },
  setAuth: (token, user) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
    set({ token, user, hydrated: true });
  },
  setUser: (user) => set({ user }),
  signOut: () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    set({ token: null, user: null, hydrated: true });
  },
}));
