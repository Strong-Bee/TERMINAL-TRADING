"use client";

import { useEffect, useRef } from "react";
import { useRealtime } from "@/store/realtime";
import type { Quote } from "@/lib/market-data/types";

/**
 * Binance combined-stream WebSocket manager (singleton).
 * - Subscribes to <symbol>@ticker for every tracked crypto symbol.
 * - Exponential-backoff reconnect with jitter (max 30s).
 * - Idle watchdog: if no message for 90s while "open", force reconnect
 *   (Binance sends ~1 msg/s per stream; silence means a dead socket).
 * - Refcounted streams: a stream is dropped when the last component
 *   unsubscribes; socket closes when nothing is subscribed.
 */

const WS_URL = "https://stream.binance.com:9443/stream";
const HEARTBEAT_INTERVAL = 180_000; // Binance drops idle conns after ~24h; ping keeps proxies happy
const WATCHDOG_TIMEOUT = 90_000;
const MAX_RECONNECT_DELAY = 30_000;

type TickerMessage = {
  stream: string;
  data: {
    e: "24hrTicker";
    s: string;
    c: string; // last price
    P: string; // percent change
    p: string; // abs change
    o: string;
    h: string;
    l: string;
    v: string;
    q: string;
    b: string; // best bid
    a: string; // best ask
    E: number; // event time
  };
};

class BinanceWsManager {
  private ws: WebSocket | null = null;
  private symbols = new Set<string>();
  private refCounts = new Map<string, number>();
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionalClose = false;
  private pendingConnect: Promise<void> | null = null;

  subscribe(symbols: string[]): () => void {
    const normalized = symbols.map((s) => s.toLowerCase());
    const added: string[] = [];
    for (const s of normalized) {
      const count = this.refCounts.get(s) ?? 0;
      this.refCounts.set(s, count + 1);
      if (count === 0) {
        this.symbols.add(s);
        added.push(s);
      }
    }
    if (added.length > 0) this.reconnectWithCurrentStreams();
    return () => {
      for (const s of normalized) {
        const count = (this.refCounts.get(s) ?? 1) - 1;
        if (count <= 0) {
          this.refCounts.delete(s);
          this.symbols.delete(s);
        } else {
          this.refCounts.set(s, count);
        }
      }
      if (this.symbols.size === 0) this.close();
    };
  }

  private reconnectWithCurrentStreams(): void {
    // Combined-stream URLs are fixed at connect time → reconnect to apply changes.
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      this.intentionalClose = true;
      this.ws.close();
    }
    this.connect();
  }

  private buildUrl(): string {
    const streams = Array.from(this.symbols).map((s) => `${s}@ticker`).join("/");
    return `${WS_URL}?streams=${streams}`;
  }

  private connect(): void {
    if (this.symbols.size === 0) return;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.intentionalClose = false;
    const ws = new WebSocket(this.buildUrl());
    this.ws = ws;
    useRealtime.getState().setWsState("connecting");

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      useRealtime.getState().setWsState("open");
      this.startTimers();
    };

    ws.onmessage = (ev) => {
      this.touchWatchdog();
      try {
        const msg = JSON.parse(ev.data as string) as TickerMessage;
        const d = msg.data;
        if (!d || d.e !== "24hrTicker") return;
        const quote: Quote = {
          symbol: d.s,
          price: parseFloat(d.c),
          change: parseFloat(d.p),
          changePercent: parseFloat(d.P),
          open: parseFloat(d.o),
          high: parseFloat(d.h),
          low: parseFloat(d.l),
          previousClose: parseFloat(d.o),
          volume: parseFloat(d.v),
          quoteVolume: parseFloat(d.q),
          bid: parseFloat(d.b),
          ask: parseFloat(d.a),
          marketState: "open",
          provenance: { provider: "binance-ws", timestamp: d.E, fetchedAt: Date.now(), status: "live" },
        };
        useRealtime.getState().ingestQuote(quote);
        useRealtime.getState().touchWs();
      } catch {
        /* ignore malformed frames */
      }
    };

    ws.onerror = () => {
      useRealtime.getState().setWsState("error");
    };

    ws.onclose = () => {
      if (this.ws !== ws) return; // stale socket from a deliberate stream-set change
      this.stopTimers();
      if (this.intentionalClose || this.symbols.size === 0) {
        useRealtime.getState().setWsState("closed");
        if (this.symbols.size > 0) this.connect(); // intentional close was a stream-set change
        return;
      }
      useRealtime.getState().setWsState("closed");
      const delay = Math.min(1000 * 2 ** this.reconnectAttempts, MAX_RECONNECT_DELAY) + Math.random() * 500;
      this.reconnectAttempts += 1;
      this.reconnectTimer = setTimeout(() => this.connect(), delay);
    };
  }

  private startTimers(): void {
    this.stopTimers();
    this.heartbeatTimer = setInterval(() => {
      // Combined streams are server-push; sending a ping frame via raw WS API
      // isn't available in browsers, so the watchdog is our liveness check.
      this.touchWatchdog();
    }, HEARTBEAT_INTERVAL);
    this.touchWatchdog();
  }

  private touchWatchdog(): void {
    if (this.watchdogTimer) clearTimeout(this.watchdogTimer);
    this.watchdogTimer = setTimeout(() => {
      // No data for WATCHDOG_TIMEOUT → assume half-open connection.
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.close();
      }
    }, WATCHDOG_TIMEOUT);
  }

  private stopTimers(): void {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    if (this.watchdogTimer) clearTimeout(this.watchdogTimer);
    this.heartbeatTimer = null;
    this.watchdogTimer = null;
  }

  close(): void {
    this.intentionalClose = true;
    this.stopTimers();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
    useRealtime.getState().setWsState("closed");
  }

  get trackedSymbols(): string[] {
    return Array.from(this.symbols);
  }
}

export const binanceWs = new BinanceWsManager();

/** Hook: track crypto symbols over WebSocket while mounted. */
export function useBinanceWs(symbols: string[]): void {
  const joined = symbols.join(",");
  const lastRef = useRef(joined);
  useEffect(() => {
    const list = joined ? joined.split(",") : [];
    lastRef.current = joined;
    if (list.length === 0) return;
    const unsub = binanceWs.subscribe(list);
    return unsub;
  }, [joined]);
}
