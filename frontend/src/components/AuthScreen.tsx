"use client";

import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, Lock, Mail, MessageSquare, User } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ApiError, signIn, signUp } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";

type AuthMode = "signin" | "signup";

interface AuthScreenProps {
  backendHealthy: boolean;
}

export function AuthScreen({ backendHealthy }: AuthScreenProps) {
  const setAuth = useAuthStore((state) => state.setAuth);
  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const authMutation = useMutation({
    mutationFn: async () => {
      if (mode === "signup") {
        return signUp(name.trim(), email.trim(), password);
      }
      return signIn(email.trim(), password);
    },
    onSuccess: (data) => {
      setErrorMessage(null);
      setAuth(data.access_token, data.user);
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Unable to complete authentication.",
        );
      }
    },
  });

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    if (mode === "signup" && name.trim().length < 2) {
      setErrorMessage("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!email.trim()) {
      setErrorMessage("Please enter your email address.");
      return;
    }
    if (mode === "signup" && password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }
    if (!password) {
      setErrorMessage("Please enter your password.");
      return;
    }
    authMutation.mutate();
  };

  const isSignUp = mode === "signup";

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#F7F4EE] px-4 py-10 text-[#1C1917]">
      <div className="w-full max-w-md rounded-2xl border border-[#DBD2C3] bg-[#FDFBF7] p-6 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[#DBD2C3] bg-[#EFEAE0] text-[#C2410C]">
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[#1C1917]">
            {isSignUp ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            {isSignUp
              ? "Sign up to save and access your private chats."
              : "Sign in to continue your saved conversations."}
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 rounded-xl border border-[#DBD2C3] bg-[#EFEAE0] p-1">
          <button
            type="button"
            onClick={() => switchMode("signin")}
            className={
              !isSignUp
                ? "rounded-lg bg-[#FDFBF7] py-2 text-sm font-medium text-[#1C1917]"
                : "rounded-lg py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917]"
            }
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={
              isSignUp
                ? "rounded-lg bg-[#FDFBF7] py-2 text-sm font-medium text-[#1C1917]"
                : "rounded-lg py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917]"
            }
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1.5 block text-xs font-medium text-[#57534E]"
              >
                Full Name
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#CFC5B4] bg-[#FFFFFF] px-3 py-2.5 focus-within:border-[#C2410C]">
                <User
                  className="h-4 w-4 shrink-0 text-[#78716C]"
                  aria-hidden="true"
                />
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full bg-transparent text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-medium text-[#57534E]"
            >
              Email Address
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-[#CFC5B4] bg-[#FFFFFF] px-3 py-2.5 focus-within:border-[#C2410C]">
              <Mail
                className="h-4 w-4 shrink-0 text-[#78716C]"
                aria-hidden="true"
              />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-transparent text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-medium text-[#57534E]"
            >
              Password
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-[#CFC5B4] bg-[#FFFFFF] px-3 py-2.5 focus-within:border-[#C2410C]">
              <Lock
                className="h-4 w-4 shrink-0 text-[#78716C]"
                aria-hidden="true"
              />
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                autoComplete={isSignUp ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  isSignUp ? "At least 8 characters" : "Enter your password"
                }
                className="w-full bg-transparent text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="text-[#78716C] hover:text-[#1C1917]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-[#FCA5A5] bg-[#FEE2E2] px-3.5 py-2.5 text-xs text-[#B91C1C]"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={authMutation.isPending || !backendHealthy}
            className="w-full rounded-xl bg-[#C2410C] py-2.5 text-sm font-medium text-[#FFFDF9] transition-colors hover:bg-[#9A3412] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {authMutation.isPending
              ? isSignUp
                ? "Creating account..."
                : "Signing in..."
              : isSignUp
                ? "Create Account"
                : "Sign In"}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-center gap-2 border-t border-[#DBD2C3] pt-4 text-xs text-[#57534E]">
          <span
            className={
              backendHealthy
                ? "h-2 w-2 rounded-full bg-[#3F6212]"
                : "h-2 w-2 rounded-full bg-[#B91C1C]"
            }
            aria-hidden="true"
          />
          <span>
            {backendHealthy
              ? "Server connected"
              : "Server offline — start backend on port 8000"}
          </span>
        </div>
      </div>
    </div>
  );
}
