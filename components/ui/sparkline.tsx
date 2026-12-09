"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Lightweight SVG sparkline for price cards & portfolio tiles.
 * No chart library needed for 40-point mini series.
 */

export interface SparklineProps {
  data: number[];
  width?: number;
  height?: number;
  className?: string;
  /** override automatic up/down coloring */
  color?: string;
  strokeWidth?: number;
  fill?: boolean;
}

export function Sparkline({
  data,
  width = 96,
  height = 28,
  className,
  color,
  strokeWidth = 1.25,
  fill = true,
}: SparklineProps) {
  const gid = React.useId();
  const path = React.useMemo(() => {
    if (data.length < 2) return null;
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const stepX = width / (data.length - 1);
    const points = data.map((v, i) => [i * stepX, height - 2 - ((v - min) / range) * (height - 4)] as const);
    const line = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
    const area = `${line} L${width},${height} L0,${height} Z`;
    return { line, area };
  }, [data, width, height]);

  if (!path) return <div className={cn("h-7 w-24 bg-hover/40", className)} />;

  const up = data[data.length - 1] >= data[0];
  const stroke = color ?? (up ? "var(--positive)" : "var(--negative)");

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={cn("overflow-visible", className)}>
      {fill && (
        <>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity="0.25" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={path.area} fill={`url(#${gid})`} />
        </>
      )}
      <path d={path.line} fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" />
    </svg>
  );
}
