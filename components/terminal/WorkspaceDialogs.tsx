"use client";

import * as React from "react";
import { Plus, LayoutGrid } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { WIDGET_CATEGORIES, WIDGET_TYPES, type WidgetType } from "@/lib/widgets/registry";
import { useWorkspaces, type LeafNode, type LayoutNode } from "@/store/workspaces";
import { cn } from "@/lib/utils";

/** Finds the first leaf in the layout tree (drop target for "Add Widget"). */
export function firstLeafId(node: LayoutNode): string {
  if (node.kind === "leaf") return node.id;
  return firstLeafId(node.children[0]);
}

export function AddWidgetDialog({
  open,
  onOpenChange,
  targetLeafId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  targetLeafId: string | null;
}) {
  const addWidget = useWorkspaces((s) => s.addWidget);
  const activeWs = useWorkspaces((s) => s.workspaces.find((w) => w.id === s.activeId));
  const [query, setQuery] = React.useState("");

  const targetLeaf = targetLeafId ?? (activeWs ? firstLeafId(activeWs.layout) : null);

  const filtered = WIDGET_TYPES.filter(
    (w) =>
      !query.trim() ||
      w.label.toLowerCase().includes(query.toLowerCase()) ||
      w.description.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LayoutGrid className="size-4 text-accent" /> Add Widget
          </DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Input
            autoFocus
            placeholder="Filter widgets…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mb-3"
          />
          <div className="space-y-3">
            {WIDGET_CATEGORIES.map((cat) => {
              const items = filtered.filter((w) => w.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat}>
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-faint">{cat}</div>
                  <div className="grid grid-cols-2 gap-1.5 md:grid-cols-3">
                    {items.map((w) => (
                      <button
                        key={w.type}
                        onClick={() => {
                          if (targetLeaf) addWidget(targetLeaf, w.type as WidgetType, w.defaultConfig ?? {});
                          onOpenChange(false);
                        }}
                        className="flex items-start gap-2 border border-border bg-surface p-2 text-left transition-colors hover:border-accent/50 hover:bg-hover"
                      >
                        <w.icon className="mt-0.5 size-4 shrink-0 text-accent" />
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-medium text-foreground">{w.label}</span>
                          <span className="block truncate text-[10px] leading-3.5 text-faint">{w.description}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && <div className="py-6 text-center text-xs text-faint">No widgets match “{query}”.</div>}
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

export function NewWorkspaceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const createWorkspace = useWorkspaces((s) => s.createWorkspace);
  const [name, setName] = React.useState("");

  const submit = () => {
    const trimmed = name.trim() || `Workspace ${Date.now() % 1000}`;
    const empty: LeafNode = { kind: "leaf", id: `leaf_${Date.now().toString(36)}`, widgets: [], activeIndex: 0 };
    createWorkspace(trimmed, empty);
    setName("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="size-4 text-accent" /> New Workspace
          </DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Label htmlFor="ws-name">Workspace name</Label>
          <Input
            id="ws-name"
            autoFocus
            value={name}
            placeholder="e.g. Earnings Season, FX Desk…"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            className="mt-1"
          />
          <p className={cn("mt-2 text-[11px] leading-4 text-faint")}>
            Starts as a single empty panel. Add widgets with the panel toolbar, drag tabs between panels, and resize
            by dragging the dividers. Layouts persist automatically.
          </p>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="primary" size="sm" onClick={submit}>Create</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
