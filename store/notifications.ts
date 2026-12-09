"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uid } from "@/lib/utils";

export type NotificationKind = "alert" | "fill" | "system" | "data";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body?: string;
  time: number;
  read: boolean;
  /** optional navigation target for click-through */
  href?: string;
}

interface NotificationState {
  items: AppNotification[];
  unreadCount: () => number;
  push: (n: Omit<AppNotification, "id" | "time" | "read">) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clear: () => void;
}

export const useNotifications = create<NotificationState>()(
  persist(
    (set, get) => ({
      items: [],

      unreadCount: () => get().items.filter((i) => !i.read).length,

      push: (n) =>
        set((s) => ({
          items: [{ ...n, id: uid("ntf"), time: Date.now(), read: false }, ...s.items].slice(0, 200),
        })),

      markRead: (id) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, read: true } : i)) })),
      markAllRead: () => set((s) => ({ items: s.items.map((i) => ({ ...i, read: true })) })),
      clear: () => set({ items: [] }),
    }),
    { name: "tt-notifications", partialize: (s) => ({ items: s.items.slice(0, 50) }) },
  ),
);

/* ------------------------------- toasts -------------------------------- */

export interface Toast {
  id: string;
  title: string;
  body?: string;
  variant: "info" | "success" | "error" | "warning";
  durationMs: number;
}

interface ToastState {
  toasts: Toast[];
  show: (t: Omit<Toast, "id"> & { id?: string }) => string;
  dismiss: (id: string) => void;
}

export const useToasts = create<ToastState>()((set) => ({
  toasts: [],
  show: (t) => {
    const id = t.id ?? uid("tst");
    set((s) => ({ toasts: [...s.toasts.filter((x) => x.id !== id), { ...t, id }].slice(-5) }));
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));

export function toast(title: string, opts: Partial<Omit<Toast, "id" | "title">> = {}): string {
  return useToasts.getState().show({
    title,
    variant: "info",
    durationMs: 4000,
    ...opts,
  });
}

/** Auto-dismiss helper called by the viewport component. */
export function scheduleDismiss(id: string, durationMs: number): void {
  setTimeout(() => {
    if (useToasts.getState().toasts.some((t) => t.id === id)) {
      useToasts.getState().dismiss(id);
    }
  }, durationMs);
}
