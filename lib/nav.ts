import type { LucideIcon } from "lucide-react";
import {
  BarChart3, Bell, Bitcoin, BookOpen, Briefcase, CalendarDays, CandlestickChart,
  Coins, Filter, FlaskConical, Globe, LayoutDashboard, Layers, Newspaper,
  Settings, Star, TreePine, TrendingUp, Banknote,
} from "lucide-react";

export interface NavModule {
  href: string;
  label: string;
  icon: LucideIcon;
  group: "Workspace" | "Markets" | "Trade" | "Intelligence" | "System";
  /** command-palette keywords beyond the label */
  keywords?: string[];
  shortcut?: string;
}

export const NAV_MODULES: NavModule[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard, group: "Workspace", keywords: ["home", "dashboard", "terminal"], shortcut: "g o" },
  { href: "/markets", label: "Markets", icon: Globe, group: "Markets", keywords: ["indices", "global", "stocks"], shortcut: "g m" },
  { href: "/watchlists", label: "Watchlists", icon: Star, group: "Markets", keywords: ["favorites", "symbols"], shortcut: "g w" },
  { href: "/charts", label: "Charts", icon: CandlestickChart, group: "Markets", keywords: ["chart", "candles", "technical"], shortcut: "g c" },
  { href: "/screener", label: "Screener", icon: Filter, group: "Markets", keywords: ["filter", "scan", "search stocks"], shortcut: "g s" },
  { href: "/heatmap", label: "Market Heatmap", icon: TreePine, group: "Markets", keywords: ["treemap", "sectors", "performance"], shortcut: "g h" },
  { href: "/orderbook", label: "Order Book", icon: BookOpen, group: "Markets", keywords: ["depth", "market depth", "l2"], shortcut: "g b" },
  { href: "/trading", label: "Trading", icon: TrendingUp, group: "Trade", keywords: ["paper", "simulator", "orders", "ticket"], shortcut: "g t" },
  { href: "/portfolio", label: "Portfolio", icon: Briefcase, group: "Trade", keywords: ["positions", "performance", "pnl"], shortcut: "g p" },
  { href: "/derivatives", label: "Derivatives", icon: Layers, group: "Trade", keywords: ["options", "futures", "funding", "greek"], shortcut: "g d" },
  { href: "/crypto", label: "Crypto", icon: Bitcoin, group: "Markets", keywords: ["bitcoin", "ethereum", "coins", "tokens"], shortcut: "g k" },
  { href: "/forex", label: "Forex", icon: Banknote, group: "Markets", keywords: ["fx", "currency", "exchange rates"], shortcut: "g f" },
  { href: "/commodities", label: "Commodities", icon: Coins, group: "Markets", keywords: ["gold", "oil", "silver", "metals"], shortcut: "g x" },
  { href: "/calendar", label: "Economic Calendar", icon: CalendarDays, group: "Intelligence", keywords: ["events", "macro", "fomc", "cpi"], shortcut: "g e" },
  { href: "/news", label: "Financial News", icon: Newspaper, group: "Intelligence", keywords: ["headlines", "articles", "rss"], shortcut: "g n" },
  { href: "/research", label: "Research", icon: FlaskConical, group: "Intelligence", keywords: ["fundamentals", "statements", "company"], shortcut: "g r" },
  { href: "/analytics", label: "Analytics", icon: BarChart3, group: "Intelligence", keywords: ["risk", "metrics", "analysis"], shortcut: "g a" },
  { href: "/alerts", label: "Alerts", icon: Bell, group: "System", keywords: ["notifications", "price alert"], shortcut: "g l" },
  { href: "/settings", label: "Settings", icon: Settings, group: "System", keywords: ["preferences", "providers", "theme"], shortcut: "g ," },
];

export const NAV_GROUPS = ["Workspace", "Markets", "Trade", "Intelligence", "System"] as const;

export function moduleForPath(pathname: string): NavModule | undefined {
  if (pathname === "/") return NAV_MODULES[0];
  const byHref = NAV_MODULES.find((m) => m.href !== "/" && pathname.startsWith(m.href));
  return byHref;
}
