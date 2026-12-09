"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uid } from "@/lib/utils";
import { WIDGET_TYPES, type WidgetType } from "@/lib/widgets/registry";

/* ------------------------------------------------------------------ */
/* Layout model: binary split tree with widget-stack leaves             */
/* ------------------------------------------------------------------ */

export interface WidgetInstance {
  id: string;
  type: WidgetType;
  title?: string;
  config: Record<string, string | number | boolean>;
}

export interface LeafNode {
  kind: "leaf";
  id: string;
  widgets: WidgetInstance[];
  activeIndex: number;
}

export interface SplitNode {
  kind: "split";
  id: string;
  direction: "row" | "column";
  sizes: [number, number];
  children: [LayoutNode, LayoutNode];
}

export type LayoutNode = LeafNode | SplitNode;

export interface Workspace {
  id: string;
  name: string;
  layout: LayoutNode;
  createdAt: number;
  updatedAt: number;
}

function leaf(widgets: WidgetInstance[] = []): LeafNode {
  return { kind: "leaf", id: uid("leaf"), widgets, activeIndex: 0 };
}

function w(type: WidgetType, config: Record<string, string | number | boolean> = {}): WidgetInstance {
  const def = WIDGET_TYPES.find((t) => t.type === type);
  return { id: uid("wg"), type, title: def?.label, config };
}

/* ------------------------------------------------------------------ */
/* Default workspace presets                                            */
/* ------------------------------------------------------------------ */

export function buildDefaultWorkspaces(): Workspace[] {
  const now = Date.now();
  return [
    {
      id: "ws-overview",
      name: "Market Overview",
      createdAt: now,
      updatedAt: now,
      layout: {
        kind: "split",
        id: uid("sp"),
        direction: "row",
        sizes: [62, 38],
        children: [
          {
            kind: "split",
            id: uid("sp"),
            direction: "column",
            sizes: [58, 42],
            children: [
              leaf([w("chart", { symbol: "BTCUSDT", interval: "1h" })]),
              leaf([w("watchlist"), w("market-breadth")]),
            ],
          },
          {
            kind: "split",
            id: uid("sp"),
            direction: "column",
            sizes: [50, 50],
            children: [
              leaf([w("market-overview"), w("sectors")]),
              leaf([w("news"), w("fear-greed")]),
            ],
          },
        ],
      },
    },
    {
      id: "ws-crypto",
      name: "Crypto Trader",
      createdAt: now,
      updatedAt: now,
      layout: {
        kind: "split",
        id: uid("sp"),
        direction: "row",
        sizes: [70, 30],
        children: [
          {
            kind: "split",
            id: uid("sp"),
            direction: "column",
            sizes: [65, 35],
            children: [
              leaf([w("chart", { symbol: "BTCUSDT", interval: "15m" }), w("heatmap", { universe: "crypto" })]),
              leaf([w("order-ticket", { symbol: "BTCUSDT" }), w("positions")]),
            ],
          },
          {
            kind: "split",
            id: uid("sp"),
            direction: "column",
            sizes: [55, 45],
            children: [
              leaf([w("orderbook", { symbol: "BTCUSDT" }), w("crypto-markets")]),
              leaf([w("tape", { symbol: "BTCUSDT" }), w("funding")]),
            ],
          },
        ],
      },
    },
    {
      id: "ws-macro",
      name: "Global Macro",
      createdAt: now,
      updatedAt: now,
      layout: {
        kind: "split",
        id: uid("sp"),
        direction: "row",
        sizes: [50, 50],
        children: [
          {
            kind: "split",
            id: uid("sp"),
            direction: "column",
            sizes: [50, 50],
            children: [leaf([w("market-overview"), w("commodities")]), leaf([w("forex-majors")])],
          },
          {
            kind: "split",
            id: uid("sp"),
            direction: "column",
            sizes: [55, 45],
            children: [leaf([w("calendar"), w("news")]), leaf([w("market-breadth")])],
          },
        ],
      },
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Tree helpers                                                         */
/* ------------------------------------------------------------------ */

function mapTree(node: LayoutNode, fn: (n: LayoutNode) => LayoutNode): LayoutNode {
  const mapped = fn(node);
  if (mapped.kind === "split") {
    return {
      ...mapped,
      children: [mapTree(mapped.children[0], fn), mapTree(mapped.children[1], fn)] as [LayoutNode, LayoutNode],
    };
  }
  return mapped;
}

function findNode(node: LayoutNode, id: string): LayoutNode | null {
  if (node.id === id) return node;
  if (node.kind === "split") {
    return findNode(node.children[0], id) ?? findNode(node.children[1], id);
  }
  return null;
}

/** Replace an empty-leaf split with its non-empty sibling (auto-collapse). */
function pruneEmptySplits(node: LayoutNode): LayoutNode {
  if (node.kind === "leaf") return node;
  const [a, b] = [pruneEmptySplits(node.children[0]), pruneEmptySplits(node.children[1])];
  const aEmpty = a.kind === "leaf" && a.widgets.length === 0;
  const bEmpty = b.kind === "leaf" && b.widgets.length === 0;
  if (aEmpty && bEmpty) return a;
  if (aEmpty) return b;
  if (bEmpty) return a;
  return { ...node, children: [a, b] };
}

function removeNodeById(node: LayoutNode, leafId: string): LayoutNode | null {
  if (node.kind === "leaf") return node.id === leafId ? null : node;
  const [a, b] = node.children;
  if (a.id === leafId) return b;
  if (b.id === leafId) return a;
  const na = removeNodeById(a, leafId);
  if (na !== a) return na ?? b;
  const nb = removeNodeById(b, leafId);
  if (nb !== b) return nb ?? a;
  return node;
}

function findWidget(node: LayoutNode, widgetId: string): { leaf: LeafNode; index: number } | null {
  if (node.kind === "leaf") {
    const index = node.widgets.findIndex((x) => x.id === widgetId);
    return index >= 0 ? { leaf: node, index } : null;
  }
  return findWidget(node.children[0], widgetId) ?? findWidget(node.children[1], widgetId);
}

/* ------------------------------------------------------------------ */
/* Store                                                                */
/* ------------------------------------------------------------------ */

interface WorkspaceState {
  workspaces: Workspace[];
  activeId: string;
  /** true after user edits, for the header "unsaved" indicator */
  setActiveWorkspace: (id: string) => void;
  createWorkspace: (name: string, layout?: LayoutNode) => string;
  renameWorkspace: (id: string, name: string) => void;
  duplicateWorkspace: (id: string) => void;
  deleteWorkspace: (id: string) => void;
  resetToDefaults: () => void;

  addWidget: (leafId: string, type: WidgetType, config?: Record<string, string | number | boolean>) => void;
  removeWidget: (widgetId: string) => void;
  moveWidget: (widgetId: string, targetLeafId: string) => void;
  setActiveWidget: (leafId: string, index: number) => void;
  updateWidgetConfig: (widgetId: string, patch: Record<string, string | number | boolean>) => void;
  splitLeaf: (leafId: string, direction: "row" | "column", moveWidgetId?: string) => void;
  closeLeaf: (leafId: string) => void;
  setSplitSizes: (splitId: string, sizes: [number, number]) => void;

  activeWorkspace: () => Workspace | undefined;
}

function withActiveLayout(
  state: WorkspaceState,
  mutate: (layout: LayoutNode) => LayoutNode,
): Partial<WorkspaceState> {
  return {
    workspaces: state.workspaces.map((ws) =>
      ws.id === state.activeId ? { ...ws, layout: pruneEmptySplits(mutate(ws.layout)), updatedAt: Date.now() } : ws,
    ),
  };
}

export const useWorkspaces = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      workspaces: buildDefaultWorkspaces(),
      activeId: "ws-overview",

      setActiveWorkspace: (id) => set({ activeId: id }),

      createWorkspace: (name, layout) => {
        const id = uid("ws");
        const now = Date.now();
        set((s) => ({
          workspaces: [
            ...s.workspaces,
            { id, name, layout: layout ?? leaf([]), createdAt: now, updatedAt: now },
          ],
          activeId: id,
        }));
        return id;
      },

      renameWorkspace: (id, name) =>
        set((s) => ({
          workspaces: s.workspaces.map((ws) => (ws.id === id ? { ...ws, name, updatedAt: Date.now() } : ws)),
        })),

      duplicateWorkspace: (id) =>
        set((s) => {
          const src = s.workspaces.find((x) => x.id === id);
          if (!src) return s;
          const newId = uid("ws");
          const now = Date.now();
          // deep-clone with fresh ids
          const clone = JSON.parse(JSON.stringify(src.layout)) as LayoutNode;
          const reId = (n: LayoutNode): LayoutNode => {
            n.id = uid(n.kind === "leaf" ? "leaf" : "sp");
            if (n.kind === "split") n.children.forEach(reId);
            else n.widgets.forEach((wg) => (wg.id = uid("wg")));
            return n;
          };
          reId(clone);
          return {
            workspaces: [...s.workspaces, { ...src, id: newId, name: `${src.name} (copy)`, layout: clone, createdAt: now, updatedAt: now }],
            activeId: newId,
          };
        }),

      deleteWorkspace: (id) =>
        set((s) => {
          if (s.workspaces.length <= 1) return s;
          const workspaces = s.workspaces.filter((x) => x.id !== id);
          return { workspaces, activeId: s.activeId === id ? workspaces[0].id : s.activeId };
        }),

      resetToDefaults: () => {
        const defaults = buildDefaultWorkspaces();
        set({ workspaces: defaults, activeId: defaults[0].id });
      },

      addWidget: (leafId, type, config = {}) =>
        set((s) =>
          withActiveLayout(s, (layout) =>
            mapTree(layout, (n) => {
              if (n.kind === "leaf" && n.id === leafId) {
                const widgets = [...n.widgets, w(type, config)];
                return { ...n, widgets, activeIndex: widgets.length - 1 };
              }
              return n;
            }),
          ),
        ),

      removeWidget: (widgetId) =>
        set((s) =>
          withActiveLayout(s, (layout) =>
            mapTree(layout, (n) => {
              if (n.kind !== "leaf") return n;
              const idx = n.widgets.findIndex((x) => x.id === widgetId);
              if (idx < 0) return n;
              const widgets = n.widgets.filter((x) => x.id !== widgetId);
              return { ...n, widgets, activeIndex: Math.min(n.activeIndex, Math.max(0, widgets.length - 1)) };
            }),
          ),
        ),

      moveWidget: (widgetId, targetLeafId) =>
        set((s) => {
          const ws = s.workspaces.find((x) => x.id === s.activeId);
          if (!ws) return s;
          const found = findWidget(ws.layout, widgetId);
          if (!found || found.leaf.id === targetLeafId) return s;
          const widget = found.leaf.widgets[found.index];
          let layout: LayoutNode = mapTree(ws.layout, (n) => {
            if (n.kind !== "leaf") return n;
            if (n.id === found.leaf.id) {
              const widgets = n.widgets.filter((x) => x.id !== widgetId);
              return { ...n, widgets, activeIndex: Math.min(n.activeIndex, Math.max(0, widgets.length - 1)) };
            }
            if (n.id === targetLeafId) {
              const widgets = [...n.widgets, widget];
              return { ...n, widgets, activeIndex: widgets.length - 1 };
            }
            return n;
          });
          layout = pruneEmptySplits(layout);
          return {
            workspaces: s.workspaces.map((x) => (x.id === s.activeId ? { ...x, layout, updatedAt: Date.now() } : x)),
          };
        }),

      setActiveWidget: (leafId, index) =>
        set((s) =>
          withActiveLayout(s, (layout) =>
            mapTree(layout, (n) => (n.kind === "leaf" && n.id === leafId ? { ...n, activeIndex: index } : n)),
          ),
        ),

      updateWidgetConfig: (widgetId, patch) =>
        set((s) =>
          withActiveLayout(s, (layout) =>
            mapTree(layout, (n) => {
              if (n.kind !== "leaf") return n;
              const idx = n.widgets.findIndex((x) => x.id === widgetId);
              if (idx < 0) return n;
              const widgets = [...n.widgets];
              widgets[idx] = { ...widgets[idx], config: { ...widgets[idx].config, ...patch } };
              return { ...n, widgets };
            }),
          ),
        ),

      splitLeaf: (leafId, direction, moveWidgetId) =>
        set((s) =>
          withActiveLayout(s, (layout) =>
            mapTree(layout, (n) => {
              if (n.kind !== "leaf" || n.id !== leafId) return n;
              const moving = moveWidgetId ? n.widgets.find((x) => x.id === moveWidgetId) : undefined;
              const keepWidgets = moving ? n.widgets.filter((x) => x.id !== moveWidgetId) : n.widgets;
              const newLeafWidgets = moving ? [moving] : [];
              return {
                kind: "split",
                id: uid("sp"),
                direction,
                sizes: [50, 50],
                children: [
                  { ...n, widgets: keepWidgets, activeIndex: Math.min(n.activeIndex, Math.max(0, keepWidgets.length - 1)) },
                  leaf(newLeafWidgets),
                ],
              } as SplitNode;
            }),
          ),
        ),

      closeLeaf: (leafId) =>
        set((s) => {
          const ws = s.workspaces.find((x) => x.id === s.activeId);
          if (!ws) return s;
          const node = findNode(ws.layout, leafId);
          if (!node || node.kind !== "leaf") return s;
          const next = removeNodeById(ws.layout, leafId);
          if (!next) return s; // never remove the root
          return {
            workspaces: s.workspaces.map((x) =>
              x.id === s.activeId ? { ...x, layout: pruneEmptySplits(next), updatedAt: Date.now() } : x,
            ),
          };
        }),

      setSplitSizes: (splitId, sizes) =>
        set((s) =>
          withActiveLayout(s, (layout) =>
            mapTree(layout, (n) => (n.kind === "split" && n.id === splitId ? { ...n, sizes } : n)),
          ),
        ),

      activeWorkspace: () => {
        const s = get();
        return s.workspaces.find((x) => x.id === s.activeId);
      },
    }),
    {
      name: "tt-workspaces",
      version: 1,
      migrate: (persisted) => {
        // If schema changed or data is corrupt, fall back to defaults.
        const state = persisted as Partial<WorkspaceState> | undefined;
        if (!state?.workspaces?.length) {
          const defaults = buildDefaultWorkspaces();
          return { workspaces: defaults, activeId: defaults[0].id };
        }
        return state as WorkspaceState;
      },
    },
  ),
);
