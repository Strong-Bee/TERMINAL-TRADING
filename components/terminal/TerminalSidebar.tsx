"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { NAV_GROUPS, NAV_MODULES } from "@/lib/nav";
import { useSettings } from "@/store/settings";
import { useWorkspaces } from "@/store/workspaces";
import { cn } from "@/lib/utils";
import { Tip } from "@/components/ui/tooltip";

export function TerminalSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const collapsed = useSettings((s) => s.sidebarCollapsed);
  const setCollapsed = useSettings((s) => s.setSidebar);
  const workspaces = useWorkspaces((s) => s.workspaces);
  const activeWs = useWorkspaces((s) => s.activeId);
  const setActiveWs = useWorkspaces((s) => s.setActiveWorkspace);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      className={cn(
        "flex shrink-0 flex-col border-r border-border bg-panel transition-[width] duration-150",
        collapsed ? "w-11" : "w-48",
      )}
    >
      <div className="flex-1 overflow-y-auto overflow-x-hidden py-1">
        {NAV_GROUPS.map((group) => {
          const items = NAV_MODULES.filter((m) => m.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group} className="mb-1">
              {!collapsed && (
                <div className="px-3 pb-0.5 pt-2 text-[9px] font-bold uppercase tracking-[0.14em] text-faint">
                  {group}
                </div>
              )}
              {collapsed && <div className="mx-2 mb-1 mt-2 h-px bg-border first:hidden" />}
              {items.map((m) => {
                const active = isActive(m.href);
                const link = (
                  <Link
                    key={m.href}
                    href={m.href}
                    className={cn(
                      "group relative flex h-8 items-center gap-2.5 px-3 text-xs transition-colors",
                      active
                        ? "bg-hover font-semibold text-foreground"
                        : "text-muted hover:bg-hover/60 hover:text-foreground",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    {active && <span className="absolute left-0 top-0 h-full w-0.5 bg-accent" />}
                    <m.icon className={cn("size-4 shrink-0", active ? "text-accent" : "text-faint group-hover:text-muted")} />
                    {!collapsed && <span className="truncate">{m.label}</span>}
                  </Link>
                );
                return collapsed ? (
                  <Tip key={m.href} label={m.label} side="right">
                    {link}
                  </Tip>
                ) : (
                  link
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Workspace quick switch */}
      {!collapsed && (
        <div className="border-t border-border p-2">
          <div className="mb-1 text-[9px] font-bold uppercase tracking-[0.14em] text-faint">Workspaces</div>
          <div className="space-y-0.5">
            {workspaces.map((w) => (
              <button
                key={w.id}
                onClick={() => {
                  setActiveWs(w.id);
                  if (pathname !== "/") router.push("/");
                }}
                className={cn(
                  "flex w-full items-center gap-1.5 px-1.5 py-1 text-[11px] transition-colors",
                  w.id === activeWs ? "bg-accent/10 text-accent" : "text-muted hover:bg-hover hover:text-foreground",
                )}
              >
                <span className={cn("size-1.5 shrink-0", w.id === activeWs ? "bg-accent" : "bg-border-strong")} />
                <span className="truncate">{w.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex h-7 shrink-0 items-center justify-center border-t border-border text-faint transition-colors hover:bg-hover hover:text-foreground"
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        <span className="text-[10px]">{collapsed ? "»" : "«"}</span>
      </button>
    </nav>
  );
}
