"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell, ChevronDown, Command, Copy, LayoutGrid, LogOut, Moon, PanelLeft,
  Pencil, Plus, RotateCcw, Search, Settings, Sun, Terminal as TerminalIcon, User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tip } from "@/components/ui/tooltip";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown";
import { TerminalClock } from "./TerminalClock";
import { useSettings } from "@/store/settings";
import { useWorkspaces } from "@/store/workspaces";
import { useAuth } from "@/store/auth";
import { useNotifications } from "@/store/notifications";
import { useSessions } from "@/lib/hooks/use-market-data";
import { timeAgo, cn } from "@/lib/utils";

export function TerminalHeader({
  onOpenPalette,
  onAddWidget,
  onNewWorkspace,
}: {
  onOpenPalette: () => void;
  onAddWidget: () => void;
  onNewWorkspace: () => void;
}) {
  const router = useRouter();
  const { theme, toggleTheme, toggleSidebar } = useSettings();
  const workspaces = useWorkspaces((s) => s.workspaces);
  const activeId = useWorkspaces((s) => s.activeId);
  const setActive = useWorkspaces((s) => s.setActiveWorkspace);
  const resetWorkspaces = useWorkspaces((s) => s.resetToDefaults);
  const duplicateWorkspace = useWorkspaces((s) => s.duplicateWorkspace);
  const renameWorkspace = useWorkspaces((s) => s.renameWorkspace);
  const deleteWorkspace = useWorkspaces((s) => s.deleteWorkspace);
  const auth = useAuth();
  const notifications = useNotifications((s) => s.items);
  const markAllRead = useNotifications((s) => s.markAllRead);
  const { sessions } = useSessions();
  const us = sessions.find((s) => s.name === "NYSE / NASDAQ");

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b border-border bg-panel px-2">
      {/* Logo */}
      <Link href="/" className="flex shrink-0 items-center gap-1.5 px-1 text-foreground">
        <span className="flex size-6 items-center justify-center bg-accent text-black">
          <TerminalIcon className="size-4" strokeWidth={2.5} />
        </span>
        <span className="hidden text-sm font-bold tracking-tight xl:inline">
          TERMINAL<span className="text-accent">·</span>TRADING
        </span>
      </Link>

      {/* Command palette trigger */}
      <button
        onClick={onOpenPalette}
        className="ml-1 flex h-7 min-w-0 max-w-md flex-1 items-center gap-2 border border-border bg-background px-2 text-left text-xs text-faint transition-colors hover:border-border-strong hover:text-muted"
      >
        <Search className="size-3.5 shrink-0" />
        <span className="truncate">Search symbols or type /command…</span>
        <span className="num ml-auto hidden shrink-0 items-center gap-0.5 border border-border px-1 text-[10px] text-faint sm:flex">
          <Command className="size-2.5" />K
        </span>
      </button>

      {/* Market status */}
      {us && (
        <Tip label={`${us.name} · ${us.nextEvent ?? ""}`}>
          <div className="hidden items-center gap-1.5 border border-border bg-surface px-2 py-1 lg:flex">
            <span
              className={cn(
                "size-1.5 rounded-full",
                us.state === "open" ? "bg-positive pulse-dot" : us.state === "pre" || us.state === "post" ? "bg-accent" : "bg-negative",
              )}
            />
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">
              {us.state === "open" ? "Markets Open" : us.state === "pre" ? "Pre-Market" : us.state === "post" ? "After-Hours" : "Markets Closed"}
            </span>
          </div>
        </Tip>
      )}

      <div className="hidden items-center border border-border bg-surface px-2 py-1.5 md:flex">
        <TerminalClock />
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1">
        {/* Workspace selector */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-1">
              <LayoutGrid className="size-3.5" />
              <span className="hidden max-w-28 truncate text-xs md:inline">
                {workspaces.find((w) => w.id === activeId)?.name ?? "Workspace"}
              </span>
              <ChevronDown className="size-3 text-faint" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
            {workspaces.map((w) => (
              <DropdownMenuItem key={w.id} onSelect={() => setActive(w.id)} className="justify-between">
                <span className={cn("truncate", w.id === activeId && "text-accent")}>{w.name}</span>
                {w.id === activeId && <span className="text-[9px] uppercase text-accent">active</span>}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onNewWorkspace}>
              <Plus /> New Workspace
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onAddWidget}>
              <LayoutGrid /> Add Widget…
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                const ws = workspaces.find((w) => w.id === activeId);
                if (!ws) return;
                const next = window.prompt("Rename workspace", ws.name);
                if (next?.trim()) renameWorkspace(ws.id, next.trim());
              }}
            >
              <Pencil className="size-3.5" /> Rename Active
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => duplicateWorkspace(activeId)}>
              <Copy /> Duplicate Active
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-negative focus:text-negative"
              onSelect={() => {
                if (workspaces.length > 1 && window.confirm("Delete the active workspace?")) deleteWorkspace(activeId);
              }}
            >
              <LogOut /> Delete Active
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={resetWorkspaces}>
              <RotateCcw /> Reset to Defaults
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="size-4" />
              {unread > 0 && (
                <span className="num absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center bg-accent px-0.5 text-[9px] font-bold text-black">
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-96 w-80 overflow-y-auto">
            <div className="flex items-center justify-between px-2 py-1">
              <DropdownMenuLabel className="px-0">Notifications</DropdownMenuLabel>
              {unread > 0 && (
                <button onClick={markAllRead} className="text-[10px] text-accent hover:underline">
                  Mark all read
                </button>
              )}
            </div>
            {notifications.length === 0 && (
              <div className="px-2 py-4 text-center text-xs text-faint">
                No notifications yet. Triggered alerts and paper fills appear here.
              </div>
            )}
            {notifications.slice(0, 30).map((n) => (
              <DropdownMenuItem
                key={n.id}
                className={cn("flex-col items-start gap-0.5", !n.read && "bg-accent/5")}
                onSelect={() => {
                  useNotifications.getState().markRead(n.id);
                  if (n.href) router.push(n.href);
                }}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={cn(
                      "text-xs font-medium",
                      n.kind === "alert" ? "text-accent" : n.kind === "fill" ? "text-positive" : "text-foreground",
                    )}
                  >
                    {n.title}
                  </span>
                  <span className="shrink-0 text-[10px] text-faint">{timeAgo(n.time)}</span>
                </div>
                {n.body && <span className="text-[11px] leading-4 text-muted">{n.body}</span>}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Settings / theme / sidebar */}
        <Tip label="Toggle theme">
          <Button variant="ghost" size="icon" onClick={toggleTheme}>
            {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
        </Tip>
        <Tip label="Go to Settings">
          <Button variant="ghost" size="icon" onClick={() => router.push("/settings")}>
            <Settings className="size-4" />
          </Button>
        </Tip>
        <Tip label="Toggle sidebar (Ctrl+B)">
          <Button variant="ghost" size="icon" onClick={toggleSidebar}>
            <PanelLeft className="size-4" />
          </Button>
        </Tip>

        {/* Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-1.5">
              <span className="flex size-5 items-center justify-center bg-info/20 text-[10px] font-bold text-info">
                {(auth.user?.name ?? "G").slice(0, 1).toUpperCase()}
              </span>
              <ChevronDown className="size-3 text-faint" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="flex items-center gap-1.5 normal-case">
              <User className="size-3" />
              {auth.user?.name ?? "Guest"}
            </DropdownMenuLabel>
            <div className="px-2 pb-1 text-[11px] text-faint">{auth.user?.email}</div>
            <div className="px-2 pb-1.5">
              {auth.mode === "demo" ? (
                <Badge variant="demo">Demo session · local data</Badge>
              ) : (
                <Badge variant="live">SQLite account · synced</Badge>
              )}
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => router.push("/settings")}>
              <Settings /> Account Settings
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={async () => {
                await auth.signOut();
                router.push("/login");
              }}
            >
              <LogOut /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
