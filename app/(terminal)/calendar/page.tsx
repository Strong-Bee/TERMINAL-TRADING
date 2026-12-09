"use client";

import { CalendarDays } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { EconomicCalendarView } from "@/components/market/EconomicCalendarView";
import { Panel } from "@/components/ui/panel";

export default function CalendarPage() {
  return (
    <PageShell
      title="Economic Calendar"
      subtitle="Central banks · inflation · employment · growth — actual vs forecast vs previous"
      icon={<CalendarDays />}
    >
      <div className="h-full min-h-0 p-2">
        <Panel fill noPad title="Events (yesterday → +10 days)">
          <EconomicCalendarView />
        </Panel>
      </div>
    </PageShell>
  );
}

