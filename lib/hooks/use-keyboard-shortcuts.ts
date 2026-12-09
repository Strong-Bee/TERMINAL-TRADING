"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { NAV_MODULES } from "@/lib/nav";
import { useSettings } from "@/store/settings";
import { useWorkspaces } from "@/store/workspaces";

interface ShortcutOptions {
  onOpenPalette: () => void;
  onOpenHelp?: () => void;
  enabled: boolean;
}

/**
 * Global keyboard shortcuts:
 *   Ctrl/⌘+K or "/"     → command palette
 *   Ctrl/⌘+B            → toggle sidebar
 *   Ctrl/⌘+Shift+L      → toggle theme
 *   Alt+1..9            → switch workspace
 *   g then <key>        → navigate module (Bloomberg-style two-key nav)
 *   ?                   → shortcut help
 */
export function useKeyboardShortcuts({ onOpenPalette, onOpenHelp, enabled }: ShortcutOptions) {
  const router = useRouter();
  const toggleSidebar = useSettings((s) => s.toggleSidebar);
  const toggleTheme = useSettings((s) => s.toggleTheme);
  const gPending = React.useRef<number>(0);

  React.useEffect(() => {
    if (!enabled) return;

    const isTyping = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
    };

    const handler = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenPalette();
        return;
      }
      if (mod && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === "l") {
        e.preventDefault();
        toggleTheme();
        return;
      }
      if (e.altKey && /^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        const ws = useWorkspaces.getState().workspaces[idx];
        if (ws) {
          e.preventDefault();
          useWorkspaces.getState().setActiveWorkspace(ws.id);
          router.push("/");
        }
        return;
      }

      if (isTyping(e.target)) return;

      if (e.key === "/") {
        e.preventDefault();
        onOpenPalette();
        return;
      }
      if (e.key === "?" ) {
        e.preventDefault();
        onOpenHelp?.();
        return;
      }

      // g-prefix navigation
      if (e.key === "g") {
        gPending.current = Date.now();
        return;
      }
      if (Date.now() - gPending.current < 1200 && /^[a-z,]$/i.test(e.key)) {
        const combo = `g ${e.key.toLowerCase()}`;
        const mod2 = NAV_MODULES.find((m) => m.shortcut === combo);
        gPending.current = 0;
        if (mod2) {
          e.preventDefault();
          router.push(mod2.href);
        }
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [enabled, onOpenPalette, onOpenHelp, router, toggleSidebar, toggleTheme]);
}
