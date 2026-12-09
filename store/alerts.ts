"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uid } from "@/lib/utils";

export type AlertCondition =
  | "price_above"
  | "price_below"
  | "pct_change_above"
  | "pct_change_below"
  | "volume_above"
  | "rsi_above"
  | "rsi_below";

export interface Alert {
  id: string;
  symbol: string;
  condition: AlertCondition;
  value: number;
  enabled: boolean;
  /** once=true → stops after first trigger; once=false → re-arms after cooldown */
  once: boolean;
  cooldownMinutes: number;
  triggered: boolean;
  triggeredAt: number | null;
  lastTriggerPrice: number | null;
  note?: string;
  createdAt: number;
}

export interface AlertEvaluationInput {
  symbol: string;
  price?: number | null;
  changePercent?: number | null;
  volume?: number | null;
  rsi14?: number | null;
}

interface AlertState {
  alerts: Alert[];
  create: (input: Omit<Alert, "id" | "createdAt" | "triggered" | "triggeredAt" | "lastTriggerPrice">) => string;
  update: (id: string, patch: Partial<Alert>) => void;
  remove: (id: string) => void;
  toggle: (id: string) => void;
  pauseAll: () => void;
  resumeAll: () => void;
  /** Evaluate against latest market data; returns newly triggered alerts. */
  evaluate: (inputs: AlertEvaluationInput[], rsiBySymbol?: Record<string, number | null>) => Alert[];
}

function conditionLabel(a: Alert): string {
  switch (a.condition) {
    case "price_above": return `price > ${a.value}`;
    case "price_below": return `price < ${a.value}`;
    case "pct_change_above": return `24h % > ${a.value}%`;
    case "pct_change_below": return `24h % < ${a.value}%`;
    case "volume_above": return `volume > ${a.value}`;
    case "rsi_above": return `RSI(14) > ${a.value}`;
    case "rsi_below": return `RSI(14) < ${a.value}`;
  }
}

export { conditionLabel as alertConditionLabel };

export const useAlerts = create<AlertState>()(
  persist(
    (set, get) => ({
      alerts: [],

      create: (input) => {
        const id = uid("alr");
        set((s) => ({
          alerts: [
            { ...input, id, createdAt: Date.now(), triggered: false, triggeredAt: null, lastTriggerPrice: null },
            ...s.alerts,
          ],
        }));
        return id;
      },

      update: (id, patch) =>
        set((s) => ({ alerts: s.alerts.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),

      remove: (id) => set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) })),

      toggle: (id) =>
        set((s) => ({
          alerts: s.alerts.map((a) => (a.id === id ? { ...a, enabled: !a.enabled, triggered: !a.enabled ? false : a.triggered } : a)),
        })),

      pauseAll: () => set((s) => ({ alerts: s.alerts.map((a) => ({ ...a, enabled: false })) })),
      resumeAll: () => set((s) => ({ alerts: s.alerts.map((a) => ({ ...a, enabled: true })) })),

      evaluate: (inputs, rsiBySymbol = {}) => {
        const now = Date.now();
        const bySymbol = new Map(inputs.map((i) => [i.symbol.toUpperCase(), i]));
        const triggeredNow: Alert[] = [];

        const next = get().alerts.map((a) => {
          if (!a.enabled) return a;
          if (a.once && a.triggered) return a;
          if (a.triggeredAt && !a.once && now - a.triggeredAt < a.cooldownMinutes * 60_000) return a;

          const input = bySymbol.get(a.symbol.toUpperCase());
          if (!input) return a;
          const rsi = rsiBySymbol[a.symbol.toUpperCase()] ?? input.rsi14 ?? null;

          let fired = false;
          switch (a.condition) {
            case "price_above": fired = input.price != null && input.price >= a.value; break;
            case "price_below": fired = input.price != null && input.price <= a.value; break;
            case "pct_change_above": fired = input.changePercent != null && input.changePercent >= a.value; break;
            case "pct_change_below": fired = input.changePercent != null && input.changePercent <= a.value; break;
            case "volume_above": fired = input.volume != null && input.volume >= a.value; break;
            case "rsi_above": fired = rsi != null && rsi >= a.value; break;
            case "rsi_below": fired = rsi != null && rsi <= a.value; break;
          }

          if (fired) {
            const updated: Alert = { ...a, triggered: true, triggeredAt: now, lastTriggerPrice: input.price ?? null };
            triggeredNow.push(updated);
            return updated;
          }
          // re-arm repeating alerts once the condition clears
          if (a.triggered && !a.once) {
            let stillFired = false;
            switch (a.condition) {
              case "price_above": stillFired = input.price != null && input.price >= a.value; break;
              case "price_below": stillFired = input.price != null && input.price <= a.value; break;
              default: stillFired = true;
            }
            if (!stillFired) return { ...a, triggered: false };
          }
          return a;
        });

        if (triggeredNow.length > 0) set({ alerts: next });
        return triggeredNow;
      },
    }),
    { name: "tt-alerts" },
  ),
);
