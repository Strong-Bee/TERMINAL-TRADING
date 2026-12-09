"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Theme = "dark" | "light";
export type Density = "compact" | "cozy";

interface SettingsState {
  theme: Theme;
  density: Density;
  timezone: string; // IANA name or "local"
  sidebarCollapsed: boolean;
  showTicker: boolean;
  showSeconds: boolean;
  animations: boolean;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  setDensity: (d: Density) => void;
  setTimezone: (tz: string) => void;
  toggleSidebar: () => void;
  setSidebar: (collapsed: boolean) => void;
  setShowTicker: (v: boolean) => void;
  setShowSeconds: (v: boolean) => void;
  setAnimations: (v: boolean) => void;
}

/** Detects browser timezone; SSR-safe default. */
function initialTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
  } catch {
    return "UTC";
  }
}

export const useSettings = create<SettingsState>()(
  persist(
    (set, get) => ({
      theme: "dark",
      density: "compact",
      timezone: "UTC",
      sidebarCollapsed: false,
      showTicker: true,
      showSeconds: true,
      animations: true,
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set({ theme: get().theme === "dark" ? "light" : "dark" }),
      setDensity: (density) => set({ density }),
      setTimezone: (timezone) => set({ timezone }),
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
      setSidebar: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setShowTicker: (showTicker) => set({ showTicker }),
      setShowSeconds: (v) => set({ showSeconds: v }),
      setAnimations: (v) => set({ animations: v }),
    }),
    {
      name: "tt-settings",
      onRehydrateStorage: () => (state) => {
        if (state && state.timezone === "UTC" && typeof window !== "undefined") {
          // first run: adopt the browser timezone
          state.setTimezone(initialTimezone());
        }
      },
      partialize: (s) => ({
        theme: s.theme,
        density: s.density,
        timezone: s.timezone,
        sidebarCollapsed: s.sidebarCollapsed,
        showTicker: s.showTicker,
        showSeconds: s.showSeconds,
        animations: s.animations,
      }),
    },
  ),
);

/** Applies theme class to <html>; call once from the shell. */
export function applyTheme(theme: Theme): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("light", theme === "light");
  document.documentElement.classList.toggle("dark", theme === "dark");
}
