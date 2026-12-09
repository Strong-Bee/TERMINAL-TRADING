"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uid } from "@/lib/utils";

/**
 * Paper-trading (simulated execution) engine.
 * - Strictly SIMULATED: fills happen locally against live provider prices.
 * - No brokerage connectivity exists in this codebase; nothing here can
 *   route a real order. The UI labels the account "PAPER / SIMULATED".
 */

export type OrderSide = "buy" | "sell";
export type OrderType = "market" | "limit" | "stop";
export type OrderStatus = "pending" | "filled" | "cancelled" | "rejected";

export interface PaperOrder {
  id: string;
  symbol: string;
  side: OrderSide;
  type: OrderType;
  qty: number;
  limitPrice?: number;
  stopPrice?: number;
  status: OrderStatus;
  filledQty: number;
  avgFillPrice: number | null;
  feeTotal: number;
  createdAt: number;
  updatedAt: number;
  rejectReason?: string;
  /** price used when submitting a market order */
  submittedAtPrice?: number;
}

export interface PaperTrade {
  id: string;
  orderId: string;
  symbol: string;
  side: OrderSide;
  qty: number;
  price: number;
  fee: number;
  time: number;
  /** realized P&L produced by this fill (0 when opening/increasing) */
  realizedPnl: number;
}

export interface Position {
  symbol: string;
  qty: number; // signed: negative = short
  avgPrice: number;
  realizedPnl: number;
  feesPaid: number;
}

export interface EquitySnapshot {
  t: number;
  equity: number;
  cash: number;
}

export const STARTING_CASH = 100_000;
export const DEFAULT_FEE_BPS = 10; // 0.10%

interface PaperState {
  cash: number;
  feeBps: number;
  positions: Record<string, Position>;
  orders: PaperOrder[];
  trades: PaperTrade[];
  equity: EquitySnapshot[];

  placeOrder: (input: {
    symbol: string;
    side: OrderSide;
    type: OrderType;
    qty: number;
    limitPrice?: number;
    stopPrice?: number;
    refPrice: number | null; // current market price for validation / market fills
  }) => { order: PaperOrder; error?: string };
  cancelOrder: (id: string) => void;
  cancelAllForSymbol: (symbol: string) => void;
  closePosition: (symbol: string, refPrice: number) => { error?: string };
  /** Matching engine tick: attempt to fill resting orders with live prices. */
  matchOrders: (prices: Record<string, number>) => PaperTrade[];
  /** Mark-to-market equity snapshot (throttled by caller). */
  recordEquity: (prices: Record<string, number>) => void;
  setFeeBps: (bps: number) => void;
  deposit: (amount: number) => void;
  resetAccount: () => void;
}

function applyFill(
  positions: Record<string, Position>,
  symbol: string,
  side: OrderSide,
  qty: number,
  price: number,
  fee: number,
): { positions: Record<string, Position>; realizedPnl: number } {
  const pos = positions[symbol] ?? { symbol, qty: 0, avgPrice: 0, realizedPnl: 0, feesPaid: 0 };
  const signedQty = side === "buy" ? qty : -qty;
  let realizedPnl = 0;
  let { qty: curQty, avgPrice } = pos;

  const sameDirection = curQty === 0 || Math.sign(curQty) === Math.sign(signedQty);
  if (sameDirection) {
    const newQty = curQty + signedQty;
    avgPrice = curQty === 0 ? price : (avgPrice * Math.abs(curQty) + price * qty) / Math.abs(newQty);
    curQty = newQty;
  } else {
    const closingQty = Math.min(Math.abs(signedQty), Math.abs(curQty));
    const direction = Math.sign(curQty); // closing a long → sell
    realizedPnl += direction * (price - avgPrice) * closingQty;
    curQty += signedQty;
    if (Math.abs(curQty) < 1e-12) {
      curQty = 0;
      avgPrice = 0;
    } else if (Math.sign(curQty) !== direction) {
      // flipped through zero: remainder opens at fill price
      avgPrice = price;
    }
  }

  return {
    positions: {
      ...positions,
      [symbol]: { ...pos, qty: curQty, avgPrice, realizedPnl: pos.realizedPnl + realizedPnl, feesPaid: pos.feesPaid + fee },
    },
    realizedPnl,
  };
}

export const usePaper = create<PaperState>()(
  persist(
    (set, get) => ({
      cash: STARTING_CASH,
      feeBps: DEFAULT_FEE_BPS,
      positions: {},
      orders: [],
      trades: [],
      equity: [],

      placeOrder: (input) => {
        const { symbol, side, type, qty, limitPrice, stopPrice, refPrice } = input;
        const now = Date.now();
        const base: PaperOrder = {
          id: uid("ord"),
          symbol,
          side,
          type,
          qty,
          limitPrice,
          stopPrice,
          status: "pending",
          filledQty: 0,
          avgFillPrice: null,
          feeTotal: 0,
          createdAt: now,
          updatedAt: now,
          submittedAtPrice: refPrice ?? undefined,
        };

        if (!Number.isFinite(qty) || qty <= 0) {
          return { order: { ...base, status: "rejected", rejectReason: "Quantity must be positive" }, error: "Quantity must be positive" };
        }
        if (type === "limit" && (!limitPrice || limitPrice <= 0)) {
          return { order: { ...base, status: "rejected", rejectReason: "Limit price required" }, error: "Limit price required" };
        }
        if (type === "stop" && (!stopPrice || stopPrice <= 0)) {
          return { order: { ...base, status: "rejected", rejectReason: "Stop price required" }, error: "Stop price required" };
        }

        // Market orders fill immediately against the reference price.
        if (type === "market") {
          if (refPrice == null || refPrice <= 0) {
            return { order: { ...base, status: "rejected", rejectReason: "No live price available for market order" }, error: "No live price available" };
          }
          const fee = (refPrice * qty * get().feeBps) / 10_000;
          const cost = refPrice * qty + fee;
          if (side === "buy" && cost > get().cash) {
            return {
              order: { ...base, status: "rejected", rejectReason: `Insufficient cash (need ${cost.toFixed(2)}, have ${get().cash.toFixed(2)})` },
              error: "Insufficient cash",
            };
          }
          const fillResult = applyFill(get().positions, symbol, side, qty, refPrice, fee);
          const trade: PaperTrade = {
            id: uid("trd"),
            orderId: base.id,
            symbol,
            side,
            qty,
            price: refPrice,
            fee,
            time: now,
            realizedPnl: fillResult.realizedPnl,
          };
          const order: PaperOrder = {
            ...base,
            status: "filled",
            filledQty: qty,
            avgFillPrice: refPrice,
            feeTotal: fee,
            updatedAt: now,
          };
          set((s) => ({
            cash: s.cash - (side === "buy" ? cost : -(refPrice * qty - fee)),
            positions: fillResult.positions,
            orders: [order, ...s.orders].slice(0, 500),
            trades: [trade, ...s.trades].slice(0, 2000),
          }));
          return { order };
        }

        // Resting orders: reserve cash for buys at the trigger price.
        const reservePrice = type === "limit" ? (limitPrice as number) : (stopPrice as number);
        if (side === "buy") {
          const fee = (reservePrice * qty * get().feeBps) / 10_000;
          if (reservePrice * qty + fee > get().cash) {
            return { order: { ...base, status: "rejected", rejectReason: "Insufficient cash for resting buy" }, error: "Insufficient cash" };
          }
          set((s) => ({ cash: s.cash - (reservePrice * qty + fee), orders: [base, ...s.orders].slice(0, 500) }));
        } else {
          set((s) => ({ orders: [base, ...s.orders].slice(0, 500) }));
        }
        return { order: base };
      },

      cancelOrder: (id) =>
        set((s) => {
          const order = s.orders.find((o) => o.id === id);
          if (!order || order.status !== "pending") return s;
          let cash = s.cash;
          if (order.side === "buy") {
            const reservePrice = order.type === "limit" ? (order.limitPrice as number) : (order.stopPrice as number);
            const fee = (reservePrice * order.qty * s.feeBps) / 10_000;
            cash += reservePrice * order.qty + fee;
          }
          return {
            cash,
            orders: s.orders.map((o) =>
              o.id === id ? { ...o, status: "cancelled" as const, updatedAt: Date.now() } : o,
            ),
          };
        }),

      cancelAllForSymbol: (symbol) => {
        const pending = get().orders.filter((o) => o.symbol === symbol && o.status === "pending");
        pending.forEach((o) => get().cancelOrder(o.id));
      },

      closePosition: (symbol, refPrice) => {
        const pos = get().positions[symbol];
        if (!pos || pos.qty === 0) return { error: "No open position" };
        if (refPrice == null || refPrice <= 0) return { error: "No live price available" };
        const side: OrderSide = pos.qty > 0 ? "sell" : "buy";
        const { error } = get().placeOrder({ symbol, side, type: "market", qty: Math.abs(pos.qty), refPrice });
        return { error };
      },

      matchOrders: (prices) => {
        const s = get();
        const pending = s.orders.filter((o) => o.status === "pending");
        if (pending.length === 0) return [];
        const newTrades: PaperTrade[] = [];
        let cash = s.cash;
        let positions = { ...s.positions };
        const now = Date.now();
        const orders = s.orders.map((o) => {
          if (o.status !== "pending") return o;
          const price = prices[o.symbol];
          if (price == null || price <= 0) return o;
          let triggerPrice: number | null = null;
          if (o.type === "limit") {
            const crosses = o.side === "buy" ? price <= (o.limitPrice as number) : price >= (o.limitPrice as number);
            if (crosses) triggerPrice = o.limitPrice as number; // limit fills at limit price or better
          } else if (o.type === "stop") {
            const triggers = o.side === "sell" ? price <= (o.stopPrice as number) : price >= (o.stopPrice as number);
            if (triggers) triggerPrice = price; // stop becomes a market order → fills at trigger price
          }
          if (triggerPrice == null) return o;

          const fee = (triggerPrice * o.qty * s.feeBps) / 10_000;
          if (o.side === "buy") {
            const totalCost = triggerPrice * o.qty + fee;
            // cash was reserved at order price; settle the difference
            const reservePrice = o.type === "limit" ? (o.limitPrice as number) : (o.stopPrice as number);
            const reserved = reservePrice * o.qty + (reservePrice * o.qty * s.feeBps) / 10_000;
            if (reserved + cash < totalCost) {
              return { ...o, status: "rejected" as const, rejectReason: "Insufficient cash at trigger", updatedAt: now };
            }
            cash += reserved - totalCost;
          } else {
            cash += triggerPrice * o.qty - fee;
          }
          const fillResult = applyFill(positions, o.symbol, o.side, o.qty, triggerPrice, fee);
          positions = fillResult.positions;
          newTrades.push({
            id: uid("trd"),
            orderId: o.id,
            symbol: o.symbol,
            side: o.side,
            qty: o.qty,
            price: triggerPrice,
            fee,
            time: now,
            realizedPnl: fillResult.realizedPnl,
          });
          return {
            ...o,
            status: "filled" as const,
            filledQty: o.qty,
            avgFillPrice: triggerPrice,
            feeTotal: fee,
            updatedAt: now,
          };
        });

        if (newTrades.length === 0) return [];
        set({
          cash,
          positions,
          orders,
          trades: [...newTrades.reverse(), ...s.trades].slice(0, 2000),
        });
        return newTrades;
      },

      recordEquity: (prices) => {
        const s = get();
        let positionsValue = 0;
        for (const p of Object.values(s.positions)) {
          const price = prices[p.symbol];
          if (price != null && p.qty !== 0) positionsValue += p.qty * price;
        }
        const equity = s.cash + positionsValue;
        const last = s.equity[s.equity.length - 1];
        const now = Date.now();
        if (last && now - last.t < 60_000) return; // throttle: 1/min
        set({ equity: [...s.equity, { t: now, equity, cash: s.cash }].slice(-5000) });
      },

      setFeeBps: (feeBps) => set({ feeBps }),

      deposit: (amount) => {
        if (amount > 0) set((s) => ({ cash: s.cash + amount }));
      },

      resetAccount: () =>
        set({
          cash: STARTING_CASH,
          positions: {},
          orders: [],
          trades: [],
          equity: [{ t: Date.now(), equity: STARTING_CASH, cash: STARTING_CASH }],
        }),
    }),
    { name: "tt-paper-v1" },
  ),
);

/* ------------------------------------------------------------------ */
/* Derived selectors                                                    */
/* ------------------------------------------------------------------ */

export interface PositionRow extends Position {
  price: number | null;
  marketValue: number | null;
  unrealizedPnl: number | null;
  unrealizedPnlPct: number | null;
}

export function derivePositions(
  positions: Record<string, Position>,
  prices: Record<string, number | undefined>,
): PositionRow[] {
  return Object.values(positions)
    .filter((p) => p.qty !== 0)
    .map((p) => {
      const price = prices[p.symbol] ?? null;
      const marketValue = price != null ? p.qty * price : null;
      const unrealizedPnl = price != null ? (price - p.avgPrice) * p.qty : null;
      const cost = p.avgPrice * Math.abs(p.qty);
      return {
        ...p,
        price,
        marketValue,
        unrealizedPnl,
        unrealizedPnlPct: unrealizedPnl != null && cost > 0 ? (unrealizedPnl / cost) * 100 : null,
      };
    });
}

export interface PortfolioSummary {
  cash: number;
  positionsValue: number;
  equity: number;
  unrealizedPnl: number;
  realizedPnl: number;
  feesPaid: number;
  totalPnl: number;
  totalPnlPct: number;
  exposurePct: number;
}

export function summarizePortfolio(state: PaperState, prices: Record<string, number | undefined>): PortfolioSummary {
  const rows = derivePositions(state.positions, prices);
  let positionsValue = 0;
  let unrealizedPnl = 0;
  for (const r of rows) {
    positionsValue += r.marketValue ?? 0;
    unrealizedPnl += r.unrealizedPnl ?? 0;
  }
  const realizedPnl = Object.values(state.positions).reduce((s, p) => s + p.realizedPnl, 0);
  const feesPaid = Object.values(state.positions).reduce((s, p) => s + p.feesPaid, 0);
  const equity = state.cash + positionsValue;
  const totalPnl = equity - STARTING_CASH;
  return {
    cash: state.cash,
    positionsValue,
    equity,
    unrealizedPnl,
    realizedPnl,
    feesPaid,
    totalPnl,
    totalPnlPct: (totalPnl / STARTING_CASH) * 100,
    exposurePct: equity > 0 ? (positionsValue / equity) * 100 : 0,
  };
}
