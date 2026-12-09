import type { LucideIcon } from "lucide-react";
import {
  BarChart3, Bell, Bitcoin, BookOpen, Briefcase, CalendarDays, CandlestickChart,
  Coins, Filter, FlaskConical, Globe, LayoutDashboard, Layers, Moon, Newspaper,
  Plus, RotateCcw, Settings, Sidebar, Star, Sun, TreePine, TrendingUp, Banknote,
} from "lucide-react";

/**
 * Command registry — single source of truth for palette commands.
 * The palette never hardcodes navigation; it resolves everything through
 * this registry (Bloomberg-style "GO" semantics included).
 */

export interface CommandContext {
  navigate: (href: string) => void;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  openChart: (symbol: string) => void;
  openAddWidget: () => void;
  resetWorkspaces: () => void;
  newWorkspace: () => void;
  focusSearch: () => void;
}

export type CommandSection = "Navigate" | "Workspace" | "Actions" | "Symbols";

export interface Command {
  id: string;
  title: string;
  section: CommandSection;
  icon?: LucideIcon;
  keywords?: string[];
  /** slash syntax, e.g. "chart BTCUSDT" */
  slash?: string;
  hint?: string;
  run: (ctx: CommandContext, arg?: string) => void;
}

export const COMMANDS: Command[] = [
  /* --- slash / GO commands --- */
  {
    id: "cmd-market", title: "/market — Global Markets", section: "Navigate", icon: Globe,
    slash: "market", keywords: ["market", "markets", "indices", "global"],
    run: (c) => c.navigate("/markets"),
  },
  {
    id: "cmd-chart", title: "/chart <SYMBOL> — Open Advanced Chart", section: "Navigate", icon: CandlestickChart,
    slash: "chart", keywords: ["chart", "candles", "plot"], hint: "/chart BTCUSDT",
    run: (c, arg) => c.openChart(arg?.trim().toUpperCase() || "BTCUSDT"),
  },
  {
    id: "cmd-screener", title: "/screener — Stock & Crypto Screener", section: "Navigate", icon: Filter,
    slash: "screener", keywords: ["screener", "scan", "filter"],
    run: (c) => c.navigate("/screener"),
  },
  {
    id: "cmd-portfolio", title: "/portfolio — Portfolio Management", section: "Navigate", icon: Briefcase,
    slash: "portfolio", keywords: ["portfolio", "positions", "holdings"],
    run: (c) => c.navigate("/portfolio"),
  },
  {
    id: "cmd-news", title: "/news — Financial News Terminal", section: "Navigate", icon: Newspaper,
    slash: "news", keywords: ["news", "headlines"],
    run: (c) => c.navigate("/news"),
  },
  {
    id: "cmd-calendar", title: "/calendar — Economic Calendar", section: "Navigate", icon: CalendarDays,
    slash: "calendar", keywords: ["calendar", "economic", "events", "fomc"],
    run: (c) => c.navigate("/calendar"),
  },
  {
    id: "cmd-watchlist", title: "/watchlist — Watchlist Manager", section: "Navigate", icon: Star,
    slash: "watchlist", keywords: ["watchlist", "favorites"],
    run: (c) => c.navigate("/watchlists"),
  },
  {
    id: "cmd-orderbook", title: "/orderbook <SYMBOL> — Market Depth", section: "Navigate", icon: BookOpen,
    slash: "orderbook", keywords: ["orderbook", "depth", "book"], hint: "/orderbook BTCUSDT",
    run: (c, arg) => c.navigate(`/orderbook?symbol=${encodeURIComponent(arg?.trim().toUpperCase() || "BTCUSDT")}`),
  },
  {
    id: "cmd-trade", title: "/trade <SYMBOL> — Paper Trading Ticket", section: "Navigate", icon: TrendingUp,
    slash: "trade", keywords: ["trade", "trading", "ticket", "order"], hint: "/trade ETHUSDT",
    run: (c, arg) => c.navigate(`/trading?symbol=${encodeURIComponent(arg?.trim().toUpperCase() || "BTCUSDT")}`),
  },
  {
    id: "cmd-research", title: "/research <SYMBOL> — Company Research", section: "Navigate", icon: FlaskConical,
    slash: "research", keywords: ["research", "fundamentals", "statements"], hint: "/research AAPL",
    run: (c, arg) => c.navigate(arg ? `/research/${encodeURIComponent(arg.trim().toUpperCase())}` : "/research"),
  },
  {
    id: "cmd-settings", title: "/settings — Terminal Settings", section: "Navigate", icon: Settings,
    slash: "settings", keywords: ["settings", "preferences"],
    run: (c) => c.navigate("/settings"),
  },
  {
    id: "cmd-heatmap", title: "/heatmap — Market Heatmap", section: "Navigate", icon: TreePine,
    slash: "heatmap", keywords: ["heatmap", "treemap"],
    run: (c) => c.navigate("/heatmap"),
  },
  {
    id: "cmd-crypto", title: "/crypto — Crypto Terminal", section: "Navigate", icon: Bitcoin,
    slash: "crypto", keywords: ["crypto", "bitcoin", "coins"],
    run: (c) => c.navigate("/crypto"),
  },
  {
    id: "cmd-forex", title: "/forex — FX Terminal", section: "Navigate", icon: Banknote,
    slash: "forex", keywords: ["forex", "fx", "currency"],
    run: (c) => c.navigate("/forex"),
  },
  {
    id: "cmd-commodities", title: "/commodities — Commodities", section: "Navigate", icon: Coins,
    slash: "commodities", keywords: ["commodities", "gold", "oil"],
    run: (c) => c.navigate("/commodities"),
  },
  {
    id: "cmd-derivatives", title: "/derivatives — Derivatives Analytics", section: "Navigate", icon: Layers,
    slash: "derivatives", keywords: ["derivatives", "options", "futures", "funding"],
    run: (c) => c.navigate("/derivatives"),
  },
  {
    id: "cmd-analytics", title: "/analytics — Portfolio Analytics", section: "Navigate", icon: BarChart3,
    slash: "analytics", keywords: ["analytics", "risk", "metrics"],
    run: (c) => c.navigate("/analytics"),
  },
  {
    id: "cmd-alerts", title: "/alerts — Alert Manager", section: "Navigate", icon: Bell,
    slash: "alerts", keywords: ["alerts", "notifications"],
    run: (c) => c.navigate("/alerts"),
  },
  {
    id: "cmd-overview", title: "/overview — Terminal Overview", section: "Navigate", icon: LayoutDashboard,
    slash: "overview", keywords: ["overview", "home", "dashboard"],
    run: (c) => c.navigate("/"),
  },

  /* --- workspace commands --- */
  {
    id: "cmd-add-widget", title: "Add Widget to Workspace", section: "Workspace", icon: Plus,
    keywords: ["add", "widget", "panel", "layout"],
    run: (c) => c.openAddWidget(),
  },
  {
    id: "cmd-new-workspace", title: "New Workspace", section: "Workspace", icon: Plus,
    keywords: ["new", "workspace", "create"],
    run: (c) => c.newWorkspace(),
  },
  {
    id: "cmd-reset-workspaces", title: "Reset Workspaces to Defaults", section: "Workspace", icon: RotateCcw,
    keywords: ["reset", "restore", "default", "workspace"],
    run: (c) => c.resetWorkspaces(),
  },

  /* --- actions --- */
  {
    id: "cmd-toggle-theme", title: "Toggle Light / Dark Theme", section: "Actions", icon: Sun,
    keywords: ["theme", "dark", "light", "toggle"],
    run: (c) => c.toggleTheme(),
  },
  {
    id: "cmd-toggle-sidebar", title: "Toggle Sidebar", section: "Actions", icon: Sidebar,
    keywords: ["sidebar", "nav", "collapse"],
    run: (c) => c.toggleSidebar(),
  },
  {
    id: "cmd-moon", title: "Switch to Dark Theme", section: "Actions", icon: Moon,
    keywords: ["dark", "night"],
    run: (c) => { if (document.documentElement.classList.contains("light")) c.toggleTheme(); },
  },
];

export function findSlashCommand(input: string): { command: Command; arg?: string } | null {
  if (!input.startsWith("/")) return null;
  const rest = input.slice(1);
  const [head, ...tail] = rest.split(/\s+/);
  const arg = tail.join(" ");
  const cmd = COMMANDS.find((c) => c.slash === head.toLowerCase());
  return cmd ? { command: cmd, arg } : null;
}

export function fuzzyScore(query: string, text: string): number {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (t.startsWith(q)) return 1000 - t.length;
  const idx = t.indexOf(q);
  if (idx >= 0) return 500 - idx - t.length * 0.1;
  // subsequence match
  let qi = 0;
  let score = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      score += 10 - Math.min(ti, 9);
      qi++;
    }
  }
  return qi === q.length ? score : -1;
}
