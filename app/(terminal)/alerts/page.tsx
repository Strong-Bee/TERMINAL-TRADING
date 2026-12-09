"use client";

import { Bell } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { AlertManager } from "@/components/market/AlertManager";
import { Panel } from "@/components/ui/panel";

export default function AlertsPage() {
  return (
    <PageShell
      title="Alerts"
      subtitle="Price · percentage · volume · RSI conditions evaluated in the background against live quotes"
      icon={<Bell />}
    >
      <div className="h-full min-h-0 p-2">
        <Panel fill noPad title="Alert Manager">
          <AlertManager />
        </Panel>
      </div>
    </PageShell>
  );
}

