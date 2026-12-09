"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface TerminalUser {
  id: string;
  email: string;
  name: string;
}

export type AuthMode = "server" | "demo";
export type AuthStatus = "initializing" | "authenticated" | "unauthenticated";

interface AuthState {
  user: TerminalUser | null;
  status: AuthStatus;
  /** "server" = SQLite-backed account (session cookie); "demo" = local guest. */
  mode: AuthMode;
  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, name: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ error?: string; resetUrl?: string; delivery?: string }>;
  resetPassword: (token: string, password: string) => Promise<{ error?: string }>;
  continueAsDemo: () => void;
}

/** Module-level latch: initialize() runs at most once per page load. */
let initStarted = false;

async function post<T>(path: string, body: unknown): Promise<{ data?: T; error?: string; status: number }> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
    });
    const json = (await res.json()) as { ok: boolean; data?: T; error?: string };
    if (!json.ok) return { error: json.error ?? "Request failed", status: res.status };
    return { data: json.data, status: res.status };
  } catch {
    return { error: "Network error — is the server running?", status: 0 };
  }
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      status: "initializing",
      mode: "server",

      initialize: async () => {
        // Run once per page load: subsequent calls (re-renders, remounts) are no-ops.
        if (initStarted || get().status !== "initializing") return;
        initStarted = true;
        // Local demo guest sessions restore instantly without a server call.
        if (get().mode === "demo" && get().user) {
          set({ status: "authenticated" });
          return;
        }
        try {
          const res = await fetch("/api/auth/session", { credentials: "same-origin" });
          const json = (await res.json()) as { ok: boolean; data: { user: TerminalUser | null } };
          if (json.ok && json.data.user) {
            set({ user: json.data.user, status: "authenticated", mode: "server" });
          } else {
            set({ user: null, status: "unauthenticated", mode: "server" });
          }
        } catch {
          // Server unreachable: if a demo session exists, fall back to it.
          if (get().mode === "demo" && get().user) {
            set({ status: "authenticated" });
          } else {
            set({ user: null, status: "unauthenticated" });
          }
        }
      },

      signIn: async (email, password) => {
        const { data, error } = await post<{ user: TerminalUser }>("/api/auth/login", { email, password });
        if (error || !data) return { error: error ?? "Login failed" };
        set({ user: data.user, status: "authenticated", mode: "server" });
        return {};
      },

      signUp: async (email, password, name) => {
        const { data, error } = await post<{ user: TerminalUser }>("/api/auth/register", { email, password, name });
        if (error || !data) return { error: error ?? "Registration failed" };
        set({ user: data.user, status: "authenticated", mode: "server" });
        return {};
      },

      signOut: async () => {
        if (get().mode === "server") {
          await post("/api/auth/logout", {});
        }
        set({ user: null, status: "unauthenticated", mode: "server" });
      },

      requestPasswordReset: async (email) => {
        const { data, error } = await post<{ message: string; resetUrl?: string; delivery?: string }>(
          "/api/auth/forgot-password",
          { email },
        );
        if (error) return { error };
        return { resetUrl: data?.resetUrl, delivery: data?.delivery };
      },

      resetPassword: async (token, password) => {
        const { data, error } = await post<{ user: TerminalUser }>("/api/auth/reset-password", { token, password });
        if (error || !data) return { error: error ?? "Reset failed" };
        set({ user: data.user, status: "authenticated", mode: "server" });
        return {};
      },

      continueAsDemo: () => {
        set({
          user: { id: "demo-guest", email: "guest@terminal.local", name: "Demo Guest" },
          status: "authenticated",
          mode: "demo",
        });
      },
    }),
    {
      name: "tt-auth",
      partialize: (s) => ({
        // Only demo sessions are persisted locally; server sessions live in the cookie.
        user: s.mode === "demo" ? s.user : null,
        status: s.status === "authenticated" && s.mode === "demo" ? "authenticated" : "unauthenticated",
        mode: s.mode,
      }),
    },
  ),
);
