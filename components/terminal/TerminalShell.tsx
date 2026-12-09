"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { TerminalHeader } from "./TerminalHeader";
import { TerminalSidebar } from "./TerminalSidebar";
import { MarketTicker } from "./MarketTicker";
import { StatusBar } from "./StatusBar";
import { CommandPalette } from "./CommandPalette";
import { AddWidgetDialog, NewWorkspaceDialog } from "./WorkspaceDialogs";
import { useAuth } from "@/store/auth";
import { useUi } from "@/store/ui";
import { useTerminalEngine } from "@/lib/hooks/use-terminal-engine";
import { useKeyboardShortcuts } from "@/lib/hooks/use-keyboard-shortcuts";
import { initCloudSync } from "@/lib/backend/sync";

function BootSplash() {
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center gap-3 bg-background">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center bg-accent font-mono text-lg font-black text-black">T</span>
        <span className="text-lg font-bold tracking-tight text-foreground">
          TERMINAL<span className="text-accent">·</span>TRADING
        </span>
      </div>
      <div className="num flex items-center gap-1 text-[11px] text-faint">
        <span className="size-1.5 animate-pulse rounded-full bg-accent" />
        initializing session…
      </div>
    </div>
  );
}

/**
 * Headless component that hosts the background engine (paper matching,
 * alerts, equity marking). Isolated from the visual shell so high-frequency
 * market-data updates only re-render this null node.
 */
function TerminalEngine() {
  useTerminalEngine();
  return null;
}

function ShellInner({ children }: { children: React.ReactNode }) {
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const addWidgetOpen = useUi((s) => s.addWidgetOpen);
  const addWidgetTarget = useUi((s) => s.addWidgetTarget);
  const closeAddWidget = useUi((s) => s.closeAddWidget);
  const openAddWidget = useUi((s) => s.openAddWidget);
  const newWsOpen = useUi((s) => s.newWorkspaceOpen);
  const closeNewWs = useUi((s) => s.closeNewWorkspace);
  const openNewWs = useUi((s) => s.openNewWorkspace);

  // Account sync to the SQLite backend when signed in (no-op in demo mode).
  React.useEffect(() => initCloudSync(), []);

  const openPalette = React.useCallback(() => setPaletteOpen(true), []);
  useKeyboardShortcuts({ onOpenPalette: openPalette, enabled: true });

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-background">
      {/* Headless background engine — isolated so live ticks re-render only this null node. */}
      <TerminalEngine />
      <TerminalHeader
        onOpenPalette={openPalette}
        onAddWidget={() => openAddWidget(null)}
        onNewWorkspace={openNewWs}
      />
      <MarketTicker />
      <div className="flex min-h-0 flex-1">
        <TerminalSidebar />
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">{children}</main>
      </div>
      <StatusBar />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onAddWidget={() => openAddWidget(null)}
        onNewWorkspace={openNewWs}
      />
      <AddWidgetDialog open={addWidgetOpen} onOpenChange={(v) => (v ? openAddWidget(addWidgetTarget) : closeAddWidget())} targetLeafId={addWidgetTarget} />
      <NewWorkspaceDialog open={newWsOpen} onOpenChange={(v) => (v ? openNewWs() : closeNewWs())} />
    </div>
  );
}

/**
 * Root terminal shell: auth gate + persistent chrome (header, ticker,
 * sidebar, status bar) + background engines. Pages render inside <main>.
 */
export function TerminalShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const status = useAuth((s) => s.status);
  const initialize = useAuth((s) => s.initialize);

  React.useEffect(() => {
    void initialize();
  }, [initialize]);

  React.useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  if (status !== "authenticated") return <BootSplash />;

  return <ShellInner>{children}</ShellInner>;
}
