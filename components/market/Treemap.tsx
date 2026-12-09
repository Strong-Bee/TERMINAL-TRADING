"use client";

import * as React from "react";
import { hierarchy, treemap, type HierarchyRectangularNode } from "d3-hierarchy";
import type { HeatmapNode } from "@/lib/market-data/types";
import { cn, formatCompact, formatPercent } from "@/lib/utils";

/**
 * Interactive treemap heatmap.
 * - Area ∝ market cap (real values from provider).
 * - Color ∝ percent change over the selected timeframe.
 * - Two-level layout: sector/group boxes containing symbol cells.
 */

interface TreemapDatum {
  name: string;
  group?: string;
  value?: number;
  changePercent?: number | null;
  symbol?: string;
  children?: TreemapDatum[];
}

export interface TreemapProps {
  nodes: HeatmapNode[];
  groupBy?: boolean;
  onSelect?: (symbol: string) => void;
  className?: string;
}

/** Diverging red→neutral→green scale, intensity capped at ±4%. */
function heatColor(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(pct)) return "#1B2431";
  const t = Math.max(-1, Math.min(1, pct / 4));
  if (t >= 0) {
    // neutral panel → positive green
    const a = 0.12 + t * 0.75;
    return `rgba(0, 192, 135, ${a.toFixed(3)})`;
  }
  const a = 0.12 + -t * 0.75;
  return `rgba(240, 68, 82, ${a.toFixed(3)})`;
}

function textColor(pct: number | null | undefined): string {
  if (pct == null) return "#8795A8";
  return Math.abs(pct) > 0.8 ? "#FFFFFF" : "#E6EDF5";
}

export function Treemap({ nodes, groupBy = true, onSelect, className }: TreemapProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ width: 600, height: 400 });
  const [hovered, setHovered] = React.useState<HeatmapNode | null>(null);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      if (r.width > 0 && r.height > 0) setSize({ width: r.width, height: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const root = React.useMemo(() => {
    const valid = nodes.filter((n) => n.marketCap != null && n.marketCap > 0);
    if (valid.length === 0) return null;

    let data: TreemapDatum;
    if (groupBy) {
      const groups = new Map<string, TreemapDatum[]>();
      for (const n of valid) {
        const g = n.group || "Other";
        const list = groups.get(g) ?? [];
        list.push({ name: n.name, symbol: n.symbol, value: n.marketCap ?? 1, changePercent: n.changePercent });
        groups.set(g, list);
      }
      data = {
        name: "root",
        children: Array.from(groups.entries())
          .map(([name, children]) => ({
            name,
            children: children.sort((a, b) => (b.value ?? 0) - (a.value ?? 0)),
          }))
          .sort(
            (a, b) =>
              (b.children ?? []).reduce((s, c) => s + (c.value ?? 0), 0) -
              (a.children ?? []).reduce((s, c) => s + (c.value ?? 0), 0),
          ),
      };
    } else {
      data = {
        name: "root",
        children: valid
          .map((n) => ({ name: n.name, symbol: n.symbol, value: n.marketCap ?? 1, changePercent: n.changePercent }))
          .sort((a, b) => (b.value ?? 0) - (a.value ?? 0)),
      };
    }

    const h = hierarchy(data)
      .sum((d) => d.value ?? 0)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    return treemap<TreemapDatum>()
      .size([size.width, size.height])
      .paddingInner(groupBy ? 2 : 1)
      .paddingTop(groupBy ? 16 : 0)
      .round(true)(h);
  }, [nodes, groupBy, size]);

  const nodeMap = React.useMemo(() => {
    const m = new Map<string, HeatmapNode>();
    for (const n of nodes) m.set(n.symbol, n);
    return m;
  }, [nodes]);

  return (
    <div ref={containerRef} className={cn("relative h-full w-full", className)}>
      {!root && (
        <div className="flex h-full items-center justify-center text-xs text-faint">
          No market-cap data available for sizing the heatmap.
        </div>
      )}
      {root && (
        <svg width={size.width} height={size.height} className="block">
          {groupBy &&
            (root.children ?? []).map((g) => (
              <g key={`grp-${g.data.name}`}>
                <rect
                  x={g.x0} y={g.y0} width={Math.max(0, g.x1 - g.x0)} height={Math.max(0, g.y1 - g.y0)}
                  fill="transparent" stroke="var(--border-strong)" strokeWidth={1}
                />
                <text x={g.x0 + 4} y={g.y0 + 11} fontSize={9} fill="var(--foreground-secondary)" fontWeight={700} letterSpacing={1}>
                  {String(g.data.name).toUpperCase()}
                </text>
                {(g.children ?? []).map((cell) => renderCell(cell, nodeMap, hovered, setHovered, onSelect))}
              </g>
            ))}
          {!groupBy && (root.children ?? []).map((cell) => renderCell(cell, nodeMap, hovered, setHovered, onSelect))}
        </svg>
      )}

      {/* hover tooltip */}
      {hovered && (
        <div className="pointer-events-none absolute bottom-2 left-2 z-10 border border-border-strong bg-panel/95 px-2 py-1.5 text-[11px] shadow-lg">
          <div className="num font-bold text-foreground">{hovered.symbol}</div>
          <div className="text-muted">{hovered.name}</div>
          <div className="num flex gap-3 text-[10px]">
            <span className={hovered.changePercent != null && hovered.changePercent >= 0 ? "text-positive" : "text-negative"}>
              {formatPercent(hovered.changePercent)}
            </span>
            {hovered.price != null && <span className="text-muted">last {hovered.price.toLocaleString()}</span>}
            {hovered.marketCap != null && <span className="text-muted">cap {formatCompact(hovered.marketCap)}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function renderCell(
  cell: HierarchyRectangularNode<TreemapDatum>,
  nodeMap: Map<string, HeatmapNode>,
  hovered: HeatmapNode | null,
  setHovered: (n: HeatmapNode | null) => void,
  onSelect?: (symbol: string) => void,
) {
  const w = cell.x1 - cell.x0;
  const h = cell.y1 - cell.y0;
  if (w < 2 || h < 2 || !cell.data.symbol) return null;
  const full = nodeMap.get(cell.data.symbol);
  const pct = cell.data.changePercent ?? null;
  const dim = hovered && hovered.symbol !== cell.data.symbol ? 0.75 : 1;
  return (
    <g
      key={cell.data.symbol}
      transform={`translate(${cell.x0},${cell.y0})`}
      className="cursor-pointer"
      onMouseEnter={() => full && setHovered(full)}
      onMouseLeave={() => setHovered(null)}
      onClick={() => onSelect?.(cell.data.symbol!)}
      opacity={dim}
    >
      <rect width={w} height={h} fill={heatColor(pct)} stroke="rgba(8,11,16,0.6)" strokeWidth={0.5} />
      {w > 34 && h > 22 && (
        <text x={3} y={13} fontSize={w > 70 ? 11 : 9} fontWeight={700} fill={textColor(pct)} style={{ fontFamily: "var(--font-geist-mono), monospace" }}>
          {cell.data.symbol.length > Math.floor(w / 7) ? cell.data.symbol.slice(0, Math.max(1, Math.floor(w / 7))) : cell.data.symbol}
        </text>
      )}
      {w > 52 && h > 36 && pct != null && (
        <text x={3} y={26} fontSize={9} fill={textColor(pct)} opacity={0.85} style={{ fontFamily: "var(--font-geist-mono), monospace" }}>
          {formatPercent(pct)}
        </text>
      )}
    </g>
  );
}
