"use client";

import * as React from "react";
import {
  createChart,
  CandlestickSeries, BarSeries, LineSeries, AreaSeries, HistogramSeries,
  ColorType, CrosshairMode, LineStyle,
  type IChartApi, type ISeriesApi, type SeriesType, type UTCTimestamp, type Time,
  type ISeriesPrimitive, type IPrimitivePaneView, type SeriesAttachedParameter,
} from "lightweight-charts";
import type { CanvasRenderingTarget2D } from "fancy-canvas";
import {
  CandlestickChart, Eraser, Fullscreen, Minimize2, Minus, Save, TrendingUp,
} from "lucide-react";
import { useChart, useLiveQuotes } from "@/lib/hooks/use-market-data";
import { useSettings } from "@/store/settings";
import { useChartStore, DEFAULT_CHART_CONFIG, type ChartType, type Drawing, type IndicatorId } from "@/store/presets";
import { atr, bollingerBands, ema, heikinAshi, macd, rsi, sma, stochastic, vwap } from "@/lib/market-data/indicators";
import type { Candle, CandleInterval } from "@/lib/market-data/types";
import { describeSymbol } from "@/lib/market-data/universe";
import { cn, formatPrice } from "@/lib/utils";
import { toast } from "@/store/notifications";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tip } from "@/components/ui/tooltip";
import { DataStatusBadge } from "@/components/ui/panel";
import { ErrorState, TableSkeleton } from "@/components/ui/states";

/* ------------------------------------------------------------------ */
/* Constants                                                            */
/* ------------------------------------------------------------------ */

const INTERVALS: CandleInterval[] = ["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w", "1M"];

const INDICATOR_DEFS: Array<{ id: IndicatorId; label: string; pane: "main" | "sub" }> = [
  { id: "sma20", label: "SMA 20", pane: "main" },
  { id: "sma50", label: "SMA 50", pane: "main" },
  { id: "sma200", label: "SMA 200", pane: "main" },
  { id: "ema9", label: "EMA 9", pane: "main" },
  { id: "ema21", label: "EMA 21", pane: "main" },
  { id: "ema50", label: "EMA 50", pane: "main" },
  { id: "vwap", label: "VWAP", pane: "main" },
  { id: "bb", label: "Bollinger (20,2)", pane: "main" },
  { id: "volume", label: "Volume", pane: "main" },
  { id: "rsi", label: "RSI 14", pane: "sub" },
  { id: "macd", label: "MACD (12,26,9)", pane: "sub" },
  { id: "stoch", label: "Stochastic (14,3)", pane: "sub" },
  { id: "atr", label: "ATR 14 (overlay %)", pane: "main" },
];

const LINE_COLORS = ["#F0B90B", "#3B82F6", "#00C087", "#F04452", "#A78BFA", "#F97316", "#22D3EE"];

/* ------------------------------------------------------------------ */
/* Drawing primitive (trendline / horizontal / fibonacci)               */
/* ------------------------------------------------------------------ */

const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIB_COLORS = ["#8795A8", "#F04452", "#F0B90B", "#00C087", "#3B82F6", "#A78BFA", "#8795A8"];

class DrawingsPrimitive implements ISeriesPrimitive<Time> {
  private drawings: Drawing[] = [];
  private series: ISeriesApi<SeriesType> | null = null;
  private chart: IChartApi | null = null;

  setDrawings(d: Drawing[]) {
    this.drawings = d;
  }

  attached(param: SeriesAttachedParameter<Time>) {
    this.chart = param.chart as unknown as IChartApi;
    this.series = param.series as ISeriesApi<SeriesType>;
  }
  detached() {
    this.chart = null;
    this.series = null;
  }

  updateAllViews() { /* stateless draw */ }

  paneViews(): readonly IPrimitivePaneView[] {
    return [
      {
        zOrder: () => "top" as const,
        renderer: () => ({
          draw: (target: CanvasRenderingTarget2D) => {
            const series = this.series;
            const chart = this.chart;
            if (!series || !chart) return;
            target.useMediaCoordinateSpace((scope) => {
              const canvas = scope.context;
              const width = scope.mediaSize.width;
              canvas.save();
              canvas.lineWidth = 1;
              canvas.font = "10px ui-monospace, monospace";
              for (const d of this.drawings) {
                const y1 = series.priceToCoordinate(d.p1.price as never);
                if (y1 == null) continue;
                if (d.tool === "horizontal") {
                  canvas.strokeStyle = d.color ?? "#F0B90B";
                  canvas.setLineDash([4, 3]);
                  canvas.beginPath();
                  canvas.moveTo(0, y1);
                  canvas.lineTo(width, y1);
                  canvas.stroke();
                  canvas.setLineDash([]);
                  canvas.fillStyle = d.color ?? "#F0B90B";
                  canvas.fillText(formatPrice(d.p1.price), 4, y1 - 3);
                } else if (d.tool === "trendline" && d.p2) {
                  const x1 = chart.timeScale().timeToCoordinate(d.p1.time as UTCTimestamp);
                  const x2 = chart.timeScale().timeToCoordinate(d.p2.time as UTCTimestamp);
                  const y2 = series.priceToCoordinate(d.p2.price as never);
                  if (x1 == null || x2 == null || y2 == null) continue;
                  canvas.strokeStyle = d.color ?? "#3B82F6";
                  canvas.beginPath();
                  const dx = x2 - x1 || 1e-6;
                  const slope = (y2 - y1) / dx;
                  canvas.moveTo(0, y1 - slope * x1);
                  canvas.lineTo(width, y1 - slope * x1 + slope * width);
                  canvas.stroke();
                  canvas.fillStyle = d.color ?? "#3B82F6";
                  canvas.beginPath();
                  canvas.arc(x1, y1, 2.5, 0, Math.PI * 2);
                  canvas.arc(x2, y2, 2.5, 0, Math.PI * 2);
                  canvas.fill();
                } else if (d.tool === "fib" && d.p2) {
                  const hi = Math.max(d.p1.price, d.p2.price);
                  const lo = Math.min(d.p1.price, d.p2.price);
                  const x1 = chart.timeScale().timeToCoordinate(d.p1.time as UTCTimestamp) ?? 0;
                  const x2 = chart.timeScale().timeToCoordinate(d.p2.time as UTCTimestamp) ?? width;
                  const left = Math.min(x1, x2);
                  const right = Math.max(x1, x2);
                  FIB_LEVELS.forEach((lvl, i) => {
                    const price = hi - (hi - lo) * lvl;
                    const y = series.priceToCoordinate(price as never);
                    if (y == null) return;
                    canvas.strokeStyle = FIB_COLORS[i];
                    canvas.globalAlpha = 0.75;
                    canvas.setLineDash(lvl === 0 || lvl === 1 ? [] : [3, 3]);
                    canvas.beginPath();
                    canvas.moveTo(left, y);
                    canvas.lineTo(right, y);
                    canvas.stroke();
                    canvas.setLineDash([]);
                    canvas.globalAlpha = 1;
                    canvas.fillStyle = FIB_COLORS[i];
                    canvas.fillText(`${(lvl * 100).toFixed(1)}%  ${formatPrice(price)}`, left + 4, y - 2);
                  });
                }
              }
              canvas.restore();
            });
          },
        }),
      },
    ];
  }
}

/* ------------------------------------------------------------------ */
/* Theme-aware chart options                                            */
/* ------------------------------------------------------------------ */

function cssVar(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/* ------------------------------------------------------------------ */
/* TradingChart                                                         */
/* ------------------------------------------------------------------ */

export interface TradingChartProps {
  symbol: string;
  onSymbolChange?: (symbol: string) => void;
  /** hide toolbar (for compact embedded usage) */
  compact?: boolean;
  className?: string;
}

export function TradingChart({ symbol, compact = false, className }: TradingChartProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const chartRef = React.useRef<IChartApi | null>(null);
  const priceSeriesRef = React.useRef<ISeriesApi<SeriesType> | null>(null);
  const volumeSeriesRef = React.useRef<ISeriesApi<"Histogram"> | null>(null);
  const subSeriesRef = React.useRef<Array<{ api: ISeriesApi<SeriesType>; pane: number }>>([]);
  const drawingsPrimitiveRef = React.useRef<DrawingsPrimitive | null>(null);
  const lastCandleRef = React.useRef<Candle | null>(null);

  const theme = useSettings((s) => s.theme);
  const stored = useChartStore((s) => s.lastBySymbol[symbol]);
  const remember = useChartStore((s) => s.remember);
  const savedConfigs = useChartStore((s) => s.saved);
  const saveConfig = useChartStore((s) => s.saveConfig);

  const [chartType, setChartType] = React.useState<ChartType>(stored?.chartType ?? DEFAULT_CHART_CONFIG.chartType);
  const [interval, setInterval] = React.useState<CandleInterval>(stored?.interval ?? DEFAULT_CHART_CONFIG.interval);
  const [indicators, setIndicators] = React.useState<IndicatorId[]>(stored?.indicators ?? DEFAULT_CHART_CONFIG.indicators);
  const [drawings, setDrawings] = React.useState<Drawing[]>([]);
  const [activeTool, setActiveTool] = React.useState<"none" | "trendline" | "horizontal" | "fib">("none");
  const [pendingPoint, setPendingPoint] = React.useState<{ time: number; price: number } | null>(null);
  const [fullscreen, setFullscreen] = React.useState(false);
  const [indicatorMenu, setIndicatorMenu] = React.useState(false);

  // Refs consumed by the click handler created in the mount effect; kept
  // fresh via effects (never written during render).
  const activeToolRef = React.useRef(activeTool);
  const pendingPointRef = React.useRef(pendingPoint);
  const drawingsRef = React.useRef(drawings);
  React.useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);
  React.useEffect(() => {
    pendingPointRef.current = pendingPoint;
  }, [pendingPoint]);
  React.useEffect(() => {
    drawingsRef.current = drawings;
  }, [drawings]);

  const addDrawing = React.useCallback((d: Drawing) => {
    setDrawings((prev) => [...prev, d]);
  }, []);

  // Adjust config state when the symbol prop changes (React "adjusting state
  // when props change" pattern — runs during render, guarded, no cascade).
  const [prevSymbol, setPrevSymbol] = React.useState(symbol);
  if (prevSymbol !== symbol) {
    setPrevSymbol(symbol);
    const cfg = useChartStore.getState().lastBySymbol[symbol];
    setChartType(cfg?.chartType ?? DEFAULT_CHART_CONFIG.chartType);
    setInterval((cfg?.interval as CandleInterval) ?? DEFAULT_CHART_CONFIG.interval);
    setIndicators(cfg?.indicators ?? DEFAULT_CHART_CONFIG.indicators);
    setDrawings([]);
    setPendingPoint(null);
    setActiveTool("none");
  }

  React.useEffect(() => {
    remember(symbol, { chartType, interval, indicators });
  }, [symbol, chartType, interval, indicators, remember]);

  const { data, isLoading, error, refetch } = useChart(symbol, interval, 500, { refetchIntervalMs: 60_000 });
  const candles = data?.candles;
  const desc = describeSymbol(symbol);

  /* ------------------------------ chart lifecycle ---------------------------- */

  React.useEffect(() => {
    if (!containerRef.current) return;
    const bg = cssVar("--background-panel", "#10151D");
    const border = cssVar("--border", "#263241");
    const text = cssVar("--foreground-secondary", "#8795A8");

    const chart = createChart(containerRef.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: bg },
        textColor: text,
        fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
        fontSize: 10,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: border, style: LineStyle.Solid },
        horzLines: { color: border, style: LineStyle.Solid },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: text, labelBackgroundColor: cssVar("--background-secondary", "#151C26") },
        horzLine: { color: text, labelBackgroundColor: cssVar("--background-secondary", "#151C26") },
      },
      rightPriceScale: { borderColor: border, scaleMargins: { top: 0.08, bottom: 0.22 } },
      timeScale: { borderColor: border, timeVisible: true, secondsVisible: false, rightOffset: 4 },
      handleScale: { axisPressedMouseMove: { time: true, price: true } },
    });
    chartRef.current = chart;

    const primitive = new DrawingsPrimitive();
    drawingsPrimitiveRef.current = primitive;

    const clickHandler = (param: { time?: Time; point?: { x: number; y: number } }) => {
      const tool = activeToolRef.current;
      if (tool === "none" || !param.time) return;
      const series = priceSeriesRef.current;
      if (!series || !param.point) return;
      // derive price from the click's y coordinate via the series' price scale
      const price = series.coordinateToPrice(param.point.y) as number | null;
      if (price == null) return;
      const t = param.time as UTCTimestamp as unknown as number;
      if (tool === "horizontal") {
        addDrawing({ id: crypto.randomUUID(), tool, p1: { time: t, price } });
        setActiveTool("none");
      } else if (tool === "trendline" || tool === "fib") {
        if (!pendingPointRef.current) {
          setPendingPoint({ time: t, price });
        } else {
          addDrawing({ id: crypto.randomUUID(), tool, p1: pendingPointRef.current, p2: { time: t, price } });
          setPendingPoint(null);
          setActiveTool("none");
        }
      }
    };
    chart.subscribeClick(clickHandler as never);

    return () => {
      chart.unsubscribeClick(clickHandler as never);
      chart.remove();
      chartRef.current = null;
      priceSeriesRef.current = null;
      volumeSeriesRef.current = null;
      subSeriesRef.current = [];
      drawingsPrimitiveRef.current = null;
    };
    // re-create on theme change (colors are baked into options)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, fullscreen]);

  /* --------------------------- series (re)creation --------------------------- */

  React.useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !candles || candles.length === 0) return;

    // clear previous
    for (const s of subSeriesRef.current) chart.removeSeries(s.api);
    subSeriesRef.current = [];
    if (priceSeriesRef.current) {
      chart.removeSeries(priceSeriesRef.current);
      priceSeriesRef.current = null;
    }
    if (volumeSeriesRef.current) {
      chart.removeSeries(volumeSeriesRef.current);
      volumeSeriesRef.current = null;
    }

    const up = cssVar("--positive", "#00C087");
    const down = cssVar("--negative", "#F04452");
    const processed = chartType === "heikin-ashi" ? heikinAshi(candles) : candles;
    const closes = processed.map((c) => c.close);

    // main price series
    let series: ISeriesApi<SeriesType>;
    const times = processed.map((c) => c.time as UTCTimestamp);
    if (chartType === "candlestick" || chartType === "heikin-ashi") {
      series = chart.addSeries(CandlestickSeries, {
        upColor: up, downColor: down, borderUpColor: up, borderDownColor: down,
        wickUpColor: up, wickDownColor: down, priceLineColor: cssVar("--foreground-muted", "#5B6879"),
      });
      series.setData(processed.map((c, i) => ({ time: times[i], open: c.open, high: c.high, low: c.low, close: c.close })));
    } else if (chartType === "bar") {
      series = chart.addSeries(BarSeries, { upColor: up, downColor: down });
      series.setData(processed.map((c, i) => ({ time: times[i], open: c.open, high: c.high, low: c.low, close: c.close })));
    } else if (chartType === "area") {
      series = chart.addSeries(AreaSeries, {
        lineColor: cssVar("--accent", "#F0B90B"), topColor: "rgba(240,185,11,0.25)", bottomColor: "rgba(240,185,11,0.02)", lineWidth: 2,
      });
      series.setData(processed.map((c, i) => ({ time: times[i], value: c.close })));
    } else {
      series = chart.addSeries(LineSeries, { color: cssVar("--accent", "#F0B90B"), lineWidth: 2 });
      series.setData(processed.map((c, i) => ({ time: times[i], value: c.close })));
    }
    priceSeriesRef.current = series;
    lastCandleRef.current = processed[processed.length - 1] ?? null;

    // drawings primitive attached to main series
    if (drawingsPrimitiveRef.current) {
      drawingsPrimitiveRef.current.setDrawings(drawingsRef.current);
      series.attachPrimitive(drawingsPrimitiveRef.current as never);
    }

    // volume
    if (indicators.includes("volume")) {
      const vol = chart.addSeries(HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "vol",
        lastValueVisible: false,
        priceLineVisible: false,
      });
      vol.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      vol.setData(
        processed.map((c, i) => ({
          time: times[i],
          value: c.volume ?? 0,
          color: c.close >= c.open ? "rgba(0,192,135,0.35)" : "rgba(240,68,82,0.35)",
        })),
      );
      volumeSeriesRef.current = vol;
    }

    // main-pane overlays
    const line = (values: (number | null)[], color: string, title?: string, width: 1 | 2 = 1) => {
      const s = chart.addSeries(LineSeries, {
        color, lineWidth: width, priceLineVisible: false, lastValueVisible: false,
        crosshairMarkerVisible: false, title,
      });
      s.setData(
        values
          .map((v, i) => (v == null ? null : { time: times[i], value: v }))
          .filter((v): v is { time: UTCTimestamp; value: number } => v != null),
      );
      return s;
    };

    let colorIdx = 0;
    const nextColor = () => LINE_COLORS[colorIdx++ % LINE_COLORS.length];
    for (const ind of indicators) {
      if (ind === "volume") continue;
      switch (ind) {
        case "sma20": line(sma(closes, 20), nextColor(), "SMA20"); break;
        case "sma50": line(sma(closes, 50), nextColor(), "SMA50"); break;
        case "sma200": line(sma(closes, 200), nextColor(), "SMA200"); break;
        case "ema9": line(ema(closes, 9), nextColor(), "EMA9"); break;
        case "ema21": line(ema(closes, 21), nextColor(), "EMA21"); break;
        case "ema50": line(ema(closes, 50), nextColor(), "EMA50"); break;
        case "vwap": line(vwap(processed), "#22D3EE", "VWAP"); break;
        case "bb": {
          const bb = bollingerBands(closes, 20, 2);
          line(bb.upper, "rgba(167,139,250,0.8)", "BB+");
          line(bb.middle, "rgba(167,139,250,0.5)", "BBμ");
          line(bb.lower, "rgba(167,139,250,0.8)", "BB−");
          break;
        }
        case "atr": {
          // ATR as % bands around close (overlay form usable on any symbol)
          const a = atr(processed, 14);
          line(a.map((v, i) => (v == null ? null : closes[i] + v)), "rgba(240,68,82,0.45)", "ATR+");
          line(a.map((v, i) => (v == null ? null : closes[i] - v)), "rgba(0,192,135,0.45)", "ATR−");
          break;
        }
        default: break;
      }
    }

    // sub-pane indicators (panes 1..3)
    let paneIdx = 1;
    const subSeries: Array<{ api: ISeriesApi<SeriesType>; pane: number }> = [];
    if (indicators.includes("rsi")) {
      const r = chart.addSeries(LineSeries, { color: "#A78BFA", lineWidth: 2, title: "RSI 14", priceLineVisible: false }, paneIdx);
      const rsiVals = rsi(closes, 14);
      r.setData(rsiVals.map((v, i) => (v == null ? null : { time: times[i], value: v })).filter((v): v is { time: UTCTimestamp; value: number } => v != null));
      r.createPriceLine({ price: 70, color: "rgba(240,68,82,0.5)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: "" });
      r.createPriceLine({ price: 30, color: "rgba(0,192,135,0.5)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: "" });
      r.priceScale().applyOptions({ scaleMargins: { top: 0.1, bottom: 0.1 } });
      subSeries.push({ api: r, pane: paneIdx });
      paneIdx++;
    }
    if (indicators.includes("macd")) {
      const m = macd(closes);
      const hist = chart.addSeries(HistogramSeries, { priceFormat: { type: "price", precision: 4, minMove: 0.0001 }, priceLineVisible: false, lastValueVisible: false, title: "MACD" }, paneIdx);
      hist.setData(
        m.histogram.map((v, i) => (v == null ? null : { time: times[i], value: v, color: v >= 0 ? "rgba(0,192,135,0.6)" : "rgba(240,68,82,0.6)" })).filter((v): v is { time: UTCTimestamp; value: number; color: string } => v != null),
      );
      const macdLine = chart.addSeries(LineSeries, { color: "#3B82F6", lineWidth: 2, priceLineVisible: false, lastValueVisible: false }, paneIdx);
      macdLine.setData(m.macd.map((v, i) => (v == null ? null : { time: times[i], value: v })).filter((v): v is { time: UTCTimestamp; value: number } => v != null));
      const sig = chart.addSeries(LineSeries, { color: "#F0B90B", lineWidth: 2, priceLineVisible: false, lastValueVisible: false }, paneIdx);
      sig.setData(m.signal.map((v, i) => (v == null ? null : { time: times[i], value: v })).filter((v): v is { time: UTCTimestamp; value: number } => v != null));
      subSeries.push({ api: hist, pane: paneIdx }, { api: macdLine, pane: paneIdx }, { api: sig, pane: paneIdx });
      paneIdx++;
    }
    if (indicators.includes("stoch")) {
      const st = stochastic(processed, 14, 3);
      const k = chart.addSeries(LineSeries, { color: "#3B82F6", lineWidth: 2, title: "STOCH %K", priceLineVisible: false }, paneIdx);
      k.setData(st.k.map((v, i) => (v == null ? null : { time: times[i], value: v })).filter((v): v is { time: UTCTimestamp; value: number } => v != null));
      const d = chart.addSeries(LineSeries, { color: "#F04452", lineWidth: 2, title: "%D", priceLineVisible: false, lastValueVisible: false }, paneIdx);
      d.setData(st.d.map((v, i) => (v == null ? null : { time: times[i], value: v })).filter((v): v is { time: UTCTimestamp; value: number } => v != null));
      k.createPriceLine({ price: 80, color: "rgba(240,68,82,0.4)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" });
      k.createPriceLine({ price: 20, color: "rgba(0,192,135,0.4)", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" });
      subSeries.push({ api: k, pane: paneIdx }, { api: d, pane: paneIdx });
      paneIdx++;
    }
    subSeriesRef.current = subSeries;
  }, [candles, chartType, indicators, theme, fullscreen]);

  // keep primitive drawings fresh without rebuilding series
  React.useEffect(() => {
    drawingsPrimitiveRef.current?.setDrawings(drawings);
    priceSeriesRef.current?.attachPrimitive(drawingsPrimitiveRef.current as never);
  }, [drawings]);

  /* ------------------------------ live last-bar ------------------------------ */
  const { quotes } = useLiveQuotes([symbol], { refetchIntervalMs: 60_000 });
  const livePrice = quotes[0]?.price;
  React.useEffect(() => {
    const last = lastCandleRef.current;
    const series = priceSeriesRef.current;
    if (!last || !series || livePrice == null) return;
    const updated = {
      ...last,
      close: livePrice,
      high: Math.max(last.high, livePrice),
      low: Math.min(last.low, livePrice),
    };
    if (chartType === "candlestick" || chartType === "bar") {
      (series as ISeriesApi<"Candlestick">).update({ time: updated.time as UTCTimestamp, open: updated.open, high: updated.high, low: updated.low, close: updated.close });
    } else {
      (series as ISeriesApi<"Line">).update({ time: updated.time as UTCTimestamp, value: updated.close });
    }
  }, [livePrice, chartType]);

  /* -------------------------------- helpers --------------------------------- */

  /* --------------------------------- render ---------------------------------- */

  const provenance = data?.provenance;
  const statusBadge = provenance ? (
    <DataStatusBadge status={provenance.status} isDemo={provenance.status === "demo"} />
  ) : null;

  const toolbar = !compact && (
    <div className="flex h-9 shrink-0 flex-wrap items-center gap-1 border-b border-border bg-surface px-2">
      {/* symbol */}
      <div className="mr-1 flex items-center gap-1.5">
        <CandlestickChart className="size-4 text-accent" />
        <span className="num text-sm font-bold text-foreground">{symbol}</span>
        <span className="hidden max-w-40 truncate text-[10px] text-faint xl:inline">{desc.name !== symbol ? desc.name : ""}</span>
        {livePrice != null && <span className="num ml-1 text-xs text-foreground">{formatPrice(livePrice)}</span>}
        {quotes[0]?.changePercent != null && (
          <span className={cn("num text-xs", quotes[0].changePercent! >= 0 ? "text-positive" : "text-negative")}>
            {quotes[0].changePercent >= 0 ? "+" : ""}{quotes[0].changePercent.toFixed(2)}%
          </span>
        )}
        {statusBadge}
      </div>

      <div className="mx-1 h-4 w-px bg-border" />

      {/* intervals */}
      <div className="flex items-center gap-px">
        {INTERVALS.map((iv) => (
          <button
            key={iv}
            onClick={() => setInterval(iv)}
            className={cn(
              "num px-1.5 py-0.5 text-[11px] transition-colors",
              interval === iv ? "bg-accent/20 font-bold text-accent" : "text-muted hover:bg-hover hover:text-foreground",
            )}
          >
            {iv}
          </button>
        ))}
      </div>

      <div className="mx-1 h-4 w-px bg-border" />

      {/* chart type */}
      <div className="flex items-center gap-px">
        {(["candlestick", "heikin-ashi", "bar", "line", "area"] as ChartType[]).map((t) => (
          <Tip key={t} label={t}>
            <button
              onClick={() => setChartType(t)}
              className={cn(
                "px-1.5 py-0.5 text-[10px] uppercase transition-colors",
                chartType === t ? "bg-hover font-bold text-accent" : "text-muted hover:bg-hover",
              )}
            >
              {t === "candlestick" ? "Cand" : t === "heikin-ashi" ? "HA" : t === "bar" ? "Bar" : t === "line" ? "Line" : "Area"}
            </button>
          </Tip>
        ))}
      </div>

      <div className="mx-1 h-4 w-px bg-border" />

      {/* indicators */}
      <div className="relative">
        <Button variant="ghost" size="xs" onClick={() => setIndicatorMenu((v) => !v)}>
          <TrendingUp className="size-3.5" /> Indicators ({indicators.length})
        </Button>
        {indicatorMenu && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setIndicatorMenu(false)} />
            <div className="absolute left-0 top-7 z-30 max-h-80 w-52 overflow-y-auto border border-border-strong bg-panel p-1 shadow-xl">
              {INDICATOR_DEFS.map((ind) => (
                <button
                  key={ind.id}
                  onClick={() =>
                    setIndicators((prev) => (prev.includes(ind.id) ? prev.filter((x) => x !== ind.id) : [...prev, ind.id]))
                  }
                  className={cn(
                    "flex w-full items-center justify-between px-2 py-1 text-left text-xs hover:bg-hover",
                    indicators.includes(ind.id) && "text-accent",
                  )}
                >
                  <span>{ind.label}</span>
                  <span className="text-[9px] uppercase text-faint">{ind.pane === "sub" ? "pane" : "overlay"}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="mx-1 h-4 w-px bg-border" />

      {/* drawing tools */}
      <div className="flex items-center gap-px">
        {(["horizontal", "trendline", "fib"] as const).map((tool) => (
          <Tip key={tool} label={tool === "horizontal" ? "Horizontal line" : tool === "trendline" ? "Trendline (2 clicks)" : "Fib retracement (2 clicks)"}>
            <button
              onClick={() => { setActiveTool(activeTool === tool ? "none" : tool); setPendingPoint(null); }}
              className={cn(
                "px-1.5 py-0.5 text-[10px] uppercase transition-colors",
                activeTool === tool ? "bg-accent/20 font-bold text-accent" : "text-muted hover:bg-hover",
              )}
            >
              {tool === "horizontal" ? <Minus className="size-3.5" /> : tool === "trendline" ? "╱" : "Fib"}
            </button>
          </Tip>
        ))}
        {drawings.length > 0 && (
          <Tip label="Clear all drawings">
            <button onClick={() => { setDrawings([]); setPendingPoint(null); }} className="px-1.5 text-muted hover:text-negative">
              <Eraser className="size-3.5" />
            </button>
          </Tip>
        )}
      </div>

      <div className="ml-auto flex items-center gap-1">
        {/* saved configs */}
        <Select
          value=""
          onValueChange={(v) => {
            const cfg = savedConfigs.find((c) => c.id === v);
            if (!cfg) return;
            setChartType(cfg.config.chartType);
            setInterval(cfg.config.interval);
            setIndicators(cfg.config.indicators);
          }}
        >
          <SelectTrigger className="h-6 w-28 text-[11px]">
            <SelectValue placeholder="Load config" />
          </SelectTrigger>
          <SelectContent>
            {savedConfigs.length === 0 && <div className="px-2 py-1 text-[11px] text-faint">No saved configs</div>}
            {savedConfigs.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Tip label="Save current chart configuration">
          <Button
            variant="ghost"
            size="iconSm"
            onClick={() => {
              const name = window.prompt("Configuration name", `${symbol} ${interval}`);
              if (name?.trim()) {
                saveConfig(name.trim(), { chartType, interval, indicators, drawings });
                toast("Chart configuration saved", { variant: "success" });
              }
            }}
          >
            <Save className="size-3.5" />
          </Button>
        </Tip>
        <Tip label={fullscreen ? "Exit fullscreen" : "Fullscreen (F)"}>
          <Button variant="ghost" size="iconSm" onClick={() => setFullscreen((f) => !f)}>
            {fullscreen ? <Minimize2 className="size-3.5" /> : <Fullscreen className="size-3.5" />}
          </Button>
        </Tip>
      </div>
    </div>
  );

  const chartBody = (
    <div className="relative min-h-0 flex-1">
      <div ref={containerRef} className="absolute inset-0" />
      {activeTool !== "none" && (
        <div className="pointer-events-none absolute left-2 top-2 z-10 border border-accent/50 bg-panel/90 px-2 py-1 text-[10px] text-accent">
          {activeTool === "horizontal" ? "Click chart to place horizontal line · ESC to cancel" : pendingPoint ? "Click second point to finish · ESC to cancel" : "Click first point · ESC to cancel"}
        </div>
      )}
      {isLoading && !candles && (
        <div className="absolute inset-0 flex items-center justify-center bg-panel/60">
          <TableSkeleton rows={4} cols={1} />
        </div>
      )}
      {error && !candles && (
        <div className="absolute inset-0 flex items-center justify-center bg-panel/80">
          <ErrorState error={error} onRetry={() => refetch()} />
        </div>
      )}
      {provenance?.status === "demo" && (
        <div className="absolute bottom-2 left-2 z-10">
          <DataStatusBadge status="demo" />
        </div>
      )}
    </div>
  );

  // ESC cancels drawing
  React.useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveTool("none");
        setPendingPoint(null);
      }
      if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey && document.activeElement?.tagName !== "INPUT") {
        setFullscreen((f) => !f);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-[80] flex flex-col bg-panel">
        {toolbar}
        {chartBody}
      </div>
    );
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)}>
      {toolbar}
      {chartBody}
    </div>
  );
}
