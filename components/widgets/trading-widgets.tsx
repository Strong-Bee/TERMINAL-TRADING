"use client";

import * as React from "react";
import { Panel } from "@/components/ui/panel";
import { OrderTicket } from "@/components/market/OrderTicket";
import { PositionsTable, AccountSummaryBar } from "@/components/market/PositionsTable";
import { AllocationDonut, EquityCurve, RiskMetrics } from "@/components/market/PortfolioCharts";
import { AlertManager } from "@/components/market/AlertManager";
import { useWorkspaces } from "@/store/workspaces";
import type { WidgetProps } from "./types";

export function OrderTicketWidget({ instance }: WidgetProps) {
  const updateConfig = useWorkspaces((s) => s.updateWidgetConfig);
  const symbol = String(instance.config.symbol ?? "BTCUSDT").toUpperCase();
  return (
    <Panel fill title="Order Ticket — Paper Trading">
      <div className="h-full overflow-y-auto pr-1">
        <OrderTicket symbol={symbol} onSymbolChange={(s) => updateConfig(instance.id, { symbol: s })} />
      </div>
    </Panel>
  );
}

export function PositionsWidget(_props: WidgetProps) {
  return (
    <Panel fill noPad title="Open Positions (paper)">
      <AccountSummaryBar />
      <div className="min-h-0 flex-1 overflow-auto">
        <PositionsTable />
      </div>
    </Panel>
  );
}

export function PortfolioSummaryWidget(_props: WidgetProps) {
  return (
    <Panel fill title="Portfolio Summary — simulated account" noPad>
      <AccountSummaryBar />
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-auto p-2 lg:grid-cols-2">
        <div>
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-faint">Allocation</div>
          <AllocationDonut size={130} />
        </div>
        <div>
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-faint">Equity curve</div>
          <EquityCurve height={110} />
        </div>
      </div>
    </Panel>
  );
}

export function EquityCurveWidget(_props: WidgetProps) {
  return (
    <Panel fill title="Equity Curve & Drawdown — paper account">
      <div className="flex h-full flex-col gap-2 overflow-y-auto">
        <EquityCurve height={140} showDrawdown />
        <RiskMetrics />
      </div>
    </Panel>
  );
}

export function AlertsWidget(_props: WidgetProps) {
  return (
    <Panel fill noPad title="Alerts">
      <AlertManager compact />
    </Panel>
  );
}
