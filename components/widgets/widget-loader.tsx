"use client";

import * as React from "react";
import type { WidgetInstance } from "@/store/workspaces";
import type { WidgetType } from "@/lib/widgets/registry";
import type { WidgetProps } from "./types";
import { Skeleton } from "@/components/ui/states";

/**
 * Lazy widget loader — each widget type is a separate chunk, so workspaces
 * only download the modules they actually render.
 */

type WidgetComponent = React.ComponentType<WidgetProps>;

const L = {
  "market-overview": React.lazy(() => import("./data-widgets").then((m) => ({ default: m.MarketOverviewWidget }))),
  "sectors": React.lazy(() => import("./data-widgets").then((m) => ({ default: m.SectorsWidget }))),
  "commodities": React.lazy(() => import("./data-widgets").then((m) => ({ default: m.CommoditiesWidget }))),
  "forex-majors": React.lazy(() => import("./data-widgets").then((m) => ({ default: m.ForexMajorsWidget }))),
  "market-breadth": React.lazy(() => import("./data-widgets").then((m) => ({ default: m.MarketBreadthWidget }))),
  "fear-greed": React.lazy(() => import("./data-widgets").then((m) => ({ default: m.FearGreedWidget }))),
  "crypto-markets": React.lazy(() => import("./data-widgets").then((m) => ({ default: m.CryptoMarketsWidget }))),
  "funding": React.lazy(() => import("./data-widgets").then((m) => ({ default: m.FundingWidget }))),
  "watchlist": React.lazy(() => import("./watchlist-widget").then((m) => ({ default: m.WatchlistWidget }))),
  "chart": React.lazy(() => import("./chart-widget").then((m) => ({ default: m.ChartWidget }))),
  "orderbook": React.lazy(() => import("./orderbook-widget").then((m) => ({ default: m.OrderBookWidget }))),
  "tape": React.lazy(() => import("./orderbook-widget").then((m) => ({ default: m.TapeWidget }))),
  "news": React.lazy(() => import("./panel-widgets").then((m) => ({ default: m.NewsWidget }))),
  "calendar": React.lazy(() => import("./panel-widgets").then((m) => ({ default: m.CalendarWidget }))),
  "heatmap": React.lazy(() => import("./panel-widgets").then((m) => ({ default: m.HeatmapWidget }))),
  "order-ticket": React.lazy(() => import("./trading-widgets").then((m) => ({ default: m.OrderTicketWidget }))),
  "positions": React.lazy(() => import("./trading-widgets").then((m) => ({ default: m.PositionsWidget }))),
  "portfolio-summary": React.lazy(() => import("./trading-widgets").then((m) => ({ default: m.PortfolioSummaryWidget }))),
  "equity-curve": React.lazy(() => import("./trading-widgets").then((m) => ({ default: m.EquityCurveWidget }))),
  "alerts": React.lazy(() => import("./trading-widgets").then((m) => ({ default: m.AlertsWidget }))),
} satisfies Record<WidgetType, React.LazyExoticComponent<WidgetComponent>>;

function WidgetFallback() {
  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-full w-full" />
    </div>
  );
}

export function WidgetRenderer({ instance, leafId }: { instance: WidgetInstance; leafId?: string }) {
  const Component = L[instance.type];
  if (!Component) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-center text-xs text-negative">
        Unknown widget type “{instance.type}”. Remove this tab or reset workspaces to defaults.
      </div>
    );
  }
  return (
    <React.Suspense fallback={<WidgetFallback />}>
      <div key={instance.id} className="h-full min-h-0">
        <Component instance={instance} leafId={leafId} />
      </div>
    </React.Suspense>
  );
}
