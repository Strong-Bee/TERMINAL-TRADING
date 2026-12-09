import type { LucideIcon } from "lucide-react";
import {
  Activity, Bitcoin, BookOpen, CalendarDays, CandlestickChart,
  Coins, DollarSign, Flame, Gauge, Layers, LineChart, ListOrdered,
  Newspaper, PieChart, Rows3, Star, TreePine, Banknote, AlertTriangle,
} from "lucide-react";

/**
 * Widget registry — the single source of truth for what can be placed in a
 * workspace. Components are lazy-loaded by WorkspaceCanvas via this table.
 * Adding a widget = add entry here + component under components/widgets/.
 */

export type WidgetType =
  | "market-overview"
  | "watchlist"
  | "chart"
  | "orderbook"
  | "tape"
  | "news"
  | "heatmap"
  | "crypto-markets"
  | "funding"
  | "calendar"
  | "order-ticket"
  | "positions"
  | "portfolio-summary"
  | "alerts"
  | "market-breadth"
  | "fear-greed"
  | "sectors"
  | "commodities"
  | "forex-majors"
  | "equity-curve";

export interface WidgetDef {
  type: WidgetType;
  label: string;
  description: string;
  category: "Market Data" | "Trading" | "Analytics" | "News & Events";
  icon: LucideIcon;
  defaultSize?: { w: number; h: number };
  defaultConfig?: Record<string, string | number | boolean>;
}

export const WIDGET_TYPES: WidgetDef[] = [
  { type: "market-overview", label: "Global Indices", description: "World index board with live quotes", category: "Market Data", icon: Activity },
  { type: "watchlist", label: "Watchlist", description: "Active watchlist with live prices", category: "Market Data", icon: Star },
  { type: "chart", label: "Advanced Chart", description: "Candlestick chart with indicators & drawings", category: "Market Data", icon: CandlestickChart, defaultConfig: { symbol: "BTCUSDT", interval: "1h" } },
  { type: "orderbook", label: "Order Book", description: "Market depth (Binance symbols)", category: "Market Data", icon: BookOpen, defaultConfig: { symbol: "BTCUSDT" } },
  { type: "tape", label: "Time & Sales", description: "Live trade tape", category: "Market Data", icon: ListOrdered, defaultConfig: { symbol: "BTCUSDT" } },
  { type: "crypto-markets", label: "Crypto Markets", description: "Top coins by market cap", category: "Market Data", icon: Bitcoin },
  { type: "heatmap", label: "Heatmap", description: "Treemap of market performance", category: "Analytics", icon: TreePine, defaultConfig: { universe: "us-stocks", timeframe: "1d" } },
  { type: "market-breadth", label: "Market Breadth", description: "Advancers vs decliners", category: "Analytics", icon: Gauge },
  { type: "fear-greed", label: "Fear & Greed", description: "Crypto sentiment index", category: "Analytics", icon: Flame },
  { type: "sectors", label: "Sector Performance", description: "SPDR sector ETF board", category: "Analytics", icon: Layers },
  { type: "commodities", label: "Commodities", description: "Energy, metals & agriculture", category: "Market Data", icon: Coins },
  { type: "forex-majors", label: "FX Majors", description: "Major currency pairs + sessions", category: "Market Data", icon: Banknote },
  { type: "news", label: "News Feed", description: "Live financial headlines (RSS)", category: "News & Events", icon: Newspaper },
  { type: "calendar", label: "Economic Calendar", description: "Upcoming macro events", category: "News & Events", icon: CalendarDays },
  { type: "order-ticket", label: "Order Ticket", description: "Paper trading buy/sell ticket", category: "Trading", icon: DollarSign, defaultConfig: { symbol: "BTCUSDT" } },
  { type: "positions", label: "Positions", description: "Open paper positions & P&L", category: "Trading", icon: Rows3 },
  { type: "portfolio-summary", label: "Portfolio Summary", description: "Equity, exposure & allocation", category: "Trading", icon: PieChart },
  { type: "equity-curve", label: "Equity Curve", description: "Paper account performance", category: "Analytics", icon: LineChart },
  { type: "alerts", label: "Alerts", description: "Active price/indicator alerts", category: "Trading", icon: AlertTriangle },
];

export const WIDGET_MAP: Record<WidgetType, WidgetDef> = Object.fromEntries(
  WIDGET_TYPES.map((d) => [d.type, d]),
) as Record<WidgetType, WidgetDef>;

export const WIDGET_CATEGORIES = ["Market Data", "Trading", "Analytics", "News & Events"] as const;
