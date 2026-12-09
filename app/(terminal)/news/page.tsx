"use client";

import { Newspaper } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { NewsFeed } from "@/components/market/NewsFeed";
import { Panel } from "@/components/ui/panel";

export default function NewsPage() {
  return (
    <PageShell
      title="Financial News"
      subtitle="Headlines aggregated from public RSS feeds — every item links to its original source"
      icon={<Newspaper />}
    >
      <div className="h-full min-h-0 p-2">
        <Panel fill noPad title="Live Feed">
          <NewsFeed />
        </Panel>
      </div>
    </PageShell>
  );
}

