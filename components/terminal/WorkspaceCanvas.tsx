"use client";

import * as React from "react";
import { Panel, PanelGroup, PanelResizeHandle, type ImperativePanelGroupHandle } from "react-resizable-panels";
import { Columns2, Rows2, X, Plus, GripVertical } from "lucide-react";
import type { LayoutNode, LeafNode, WidgetInstance } from "@/store/workspaces";
import { useWorkspaces } from "@/store/workspaces";
import { useUi } from "@/store/ui";
import { WidgetRenderer } from "@/components/widgets/widget-loader";
import { WIDGET_MAP } from "@/lib/widgets/registry";
import { cn } from "@/lib/utils";
import { Tip } from "@/components/ui/tooltip";
import { EmptyState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";

/** Renders the active workspace layout tree. */
export function WorkspaceCanvas() {
  const ws = useWorkspaces((s) => s.workspaces.find((w) => w.id === s.activeId));
  if (!ws) return null;
  return (
    <div className="h-full min-h-0">
      <NodeView node={ws.layout} />
    </div>
  );
}

function NodeView({ node }: { node: LayoutNode }) {
  return node.kind === "leaf" ? <LeafView leaf={node} /> : <SplitView node={node} />;
}

function SplitView({ node }: { node: Extract<LayoutNode, { kind: "split" }> }) {
  const setSplitSizes = useWorkspaces((s) => s.setSplitSizes);
  const pending = React.useRef<[number, number] | null>(null);
  const groupRef = React.useRef<ImperativePanelGroupHandle>(null);

  return (
    <PanelGroup
      ref={groupRef}
      direction={node.direction === "row" ? "horizontal" : "vertical"}
      className="h-full"
      onLayout={(sizes: number[]) => {
        pending.current = [sizes[0] ?? 50, sizes[1] ?? 50];
      }}
    >
      <Panel defaultSize={node.sizes[0]} minSize={8}>
        <NodeView node={node.children[0]} />
      </Panel>
      <PanelResizeHandle
        onDragging={(dragging: boolean) => {
          if (!dragging && pending.current) {
            setSplitSizes(node.id, pending.current);
          }
        }}
      />
      <Panel defaultSize={node.sizes[1]} minSize={8}>
        <NodeView node={node.children[1]} />
      </Panel>
    </PanelGroup>
  );
}

function LeafView({ leaf }: { leaf: LeafNode }) {
  const setActiveWidget = useWorkspaces((s) => s.setActiveWidget);
  const removeWidget = useWorkspaces((s) => s.removeWidget);
  const moveWidget = useWorkspaces((s) => s.moveWidget);
  const splitLeaf = useWorkspaces((s) => s.splitLeaf);
  const closeLeaf = useWorkspaces((s) => s.closeLeaf);
  const openAddWidget = useUi((s) => s.openAddWidget);
  const [dragOver, setDragOver] = React.useState(false);
  const dragWidget = React.useRef<string | null>(null);

  // module-level drag payload (HTML5 dnd dataTransfer is unreliable for ids across frames)
  const active = leaf.widgets[Math.min(leaf.activeIndex, leaf.widgets.length - 1)];

  return (
    <div
      className={cn("flex h-full min-h-0 min-w-0 flex-col border border-transparent bg-background", dragOver && "border-accent/60")}
      onDragOver={(e) => {
        if (dragWidget.current) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const id = dragWidget.current ?? e.dataTransfer.getData("text/widget-id");
        if (id) moveWidget(id, leaf.id);
        dragWidget.current = null;
      }}
    >
      {/* widget tabs */}
      {leaf.widgets.length > 0 && (
        <div className="flex h-7 shrink-0 items-stretch border-b border-border bg-panel">
          <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto">
            {leaf.widgets.map((w, i) => (
              <button
                key={w.id}
                draggable
                onDragStart={(e) => {
                  dragWidget.current = w.id;
                  e.dataTransfer.setData("text/widget-id", w.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragEnd={() => { dragWidget.current = null; }}
                onClick={() => setActiveWidget(leaf.id, i)}
                className={cn(
                  "group flex shrink-0 cursor-grab items-center gap-1.5 border-r border-border px-2 text-[11px] transition-colors active:cursor-grabbing",
                  i === leaf.activeIndex ? "bg-background text-foreground" : "text-muted hover:bg-hover",
                )}
              >
                <GripVertical className="size-2.5 text-faint opacity-0 group-hover:opacity-100" />
                {i === leaf.activeIndex && <span className="absolute top-0 h-0.5 w-0" />}
                <span className="max-w-32 truncate font-medium">{w.title ?? WIDGET_MAP[w.type]?.label ?? w.type}</span>
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => { e.stopPropagation(); removeWidget(w.id); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); removeWidget(w.id); } }}
                  className="text-faint hover:text-negative"
                >
                  <X className="size-3" />
                </span>
              </button>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-0.5 px-1">
            <Tip label="Add widget here">
              <button onClick={() => openAddWidget(leaf.id)} className="p-0.5 text-faint hover:text-accent">
                <Plus className="size-3.5" />
              </button>
            </Tip>
            <Tip label="Split right">
              <button onClick={() => splitLeaf(leaf.id, "row")} className="p-0.5 text-faint hover:text-accent">
                <Columns2 className="size-3.5" />
              </button>
            </Tip>
            <Tip label="Split down">
              <button onClick={() => splitLeaf(leaf.id, "column")} className="p-0.5 text-faint hover:text-accent">
                <Rows2 className="size-3.5" />
              </button>
            </Tip>
            {leaf.widgets.length === 0 && (
              <Tip label="Close panel">
                <button onClick={() => closeLeaf(leaf.id)} className="p-0.5 text-faint hover:text-negative">
                  <X className="size-3.5" />
                </button>
              </Tip>
            )}
          </div>
        </div>
      )}

      {/* widget body */}
      <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
        {active ? (
          <WidgetRenderer instance={active} leafId={leaf.id} />
        ) : (
          <EmptyState
            className="h-full border border-dashed border-border"
            icon={<Plus />}
            title="Empty panel"
            hint="Add a widget, drop a tab here, or split from another panel."
            action={
              <Button size="sm" variant="outline" onClick={() => openAddWidget(leaf.id)}>
                <Plus className="size-3.5" /> Add Widget
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}

export type { WidgetInstance };
