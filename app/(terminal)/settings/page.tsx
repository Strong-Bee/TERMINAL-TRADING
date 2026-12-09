"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Settings as SettingsIcon, Database, Keyboard, Palette, User as UserIcon } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Panel, DataStatusBadge } from "@/components/ui/panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { NumberInput } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { useSettings } from "@/store/settings";
import { usePaper, STARTING_CASH } from "@/store/paper";
import { useAuth } from "@/store/auth";
import { useProviderHealth } from "@/lib/hooks/use-market-data";
import { NAV_MODULES } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { toast } from "@/store/notifications";

const TIMEZONES = [
  "UTC", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
  "Europe/London", "Europe/Berlin", "Asia/Jakarta", "Asia/Singapore", "Asia/Tokyo", "Asia/Shanghai", "Australia/Sydney",
];

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/60 py-2 last:border-0">
      <div className="min-w-0">
        <div className="text-xs font-medium text-foreground">{label}</div>
        {hint && <div className="text-[10px] leading-4 text-faint">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const s = useSettings();
  const paper = usePaper();
  const auth = useAuth();
  const { data: health, refetch } = useProviderHealth();
  const [feeInput, setFeeInput] = React.useState(String(paper.feeBps));

  const d = health?.data;

  return (
    <PageShell title="Settings" subtitle="Terminal preferences · paper-trading · data providers · account" icon={<SettingsIcon />}>
      <div className="p-2">
        <Tabs defaultValue="appearance">
          <TabsList className="w-fit">
            <TabsTrigger value="appearance"><Palette className="mr-1 size-3" /> Appearance</TabsTrigger>
            <TabsTrigger value="trading">Paper Trading</TabsTrigger>
            <TabsTrigger value="data"><Database className="mr-1 size-3" /> Data Providers</TabsTrigger>
            <TabsTrigger value="account"><UserIcon className="mr-1 size-3" /> Account</TabsTrigger>
            <TabsTrigger value="shortcuts"><Keyboard className="mr-1 size-3" /> Shortcuts</TabsTrigger>
          </TabsList>

          <div className="mt-2 max-w-3xl">
            {/* ------------------------------- appearance ------------------------------- */}
            <TabsContent value="appearance">
              <Panel title="Appearance & Layout">
                <Row label="Theme" hint="Dark is the institutional default; light is available for bright rooms.">
                  <Select value={s.theme} onValueChange={(v) => s.setTheme(v as "dark" | "light")}>
                    <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="dark">Dark</SelectItem>
                      <SelectItem value="light">Light</SelectItem>
                    </SelectContent>
                  </Select>
                </Row>
                <Row label="Density" hint="Compact maximizes rows per screen (reserved for future spacing tuning).">
                  <Select value={s.density} onValueChange={(v) => s.setDensity(v as "compact" | "cozy")}>
                    <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="compact">Compact</SelectItem>
                      <SelectItem value="cozy">Cozy</SelectItem>
                    </SelectContent>
                  </Select>
                </Row>
                <Row label="Timezone" hint="Applies to the header clock, session board and calendar times.">
                  <Select value={s.timezone} onValueChange={s.setTimezone}>
                    <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TIMEZONES.map((tz) => (
                        <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Row>
                <Row label="Market ticker strip" hint="Scrolling live quotes under the header.">
                  <Switch checked={s.showTicker} onCheckedChange={s.setShowTicker} />
                </Row>
                <Row label="Clock seconds" hint="Show seconds in the header/status clocks.">
                  <Switch checked={s.showSeconds} onCheckedChange={s.setShowSeconds} />
                </Row>
                <Row label="Flash animations" hint="Green/red flash on live price ticks.">
                  <Switch checked={s.animations} onCheckedChange={s.setAnimations} />
                </Row>
              </Panel>
            </TabsContent>

            {/* -------------------------------- trading -------------------------------- */}
            <TabsContent value="trading">
              <Panel title="Paper-Trading Engine">
                <div className="mb-2 border border-accent/40 bg-accent/10 p-2 text-[11px] leading-4 text-accent">
                  This is a <strong>simulation</strong>. Orders fill locally against live provider prices. The terminal has
                  no brokerage integration and cannot place real orders. Starting balance: {STARTING_CASH.toLocaleString()} USD.
                </div>
                <Row label="Commission (bps)" hint="Per-side fee in basis points applied to notional (10 bps = 0.10%).">
                  <div className="flex items-center gap-2">
                    <NumberInput value={feeInput} min={0} max={500} onChange={(e) => setFeeInput(e.target.value)} className="w-24" suffix="bps" />
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        const bps = Math.max(0, Math.min(500, parseInt(feeInput, 10) || 0));
                        paper.setFeeBps(bps);
                        setFeeInput(String(bps));
                        toast(`Commission set to ${bps} bps`, { variant: "success" });
                      }}
                    >
                      Apply
                    </Button>
                  </div>
                </Row>
                <Row label="Current cash" hint="Available simulated buying power.">
                  <span className="num text-sm font-bold text-foreground">{paper.cash.toFixed(2)} USD</span>
                </Row>
                <Row label="Reset account" hint="Clears positions, orders, fills and history; restores starting cash.">
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      if (window.confirm("Reset the entire paper-trading account? This cannot be undone.")) {
                        paper.resetAccount();
                        toast("Paper account reset", { variant: "warning" });
                      }
                    }}
                  >
                    Reset
                  </Button>
                </Row>
              </Panel>
            </TabsContent>

            {/* --------------------------------- data ---------------------------------- */}
            <TabsContent value="data">
              <Panel
                title="Data Providers & Health"
                actions={<Button size="xs" variant="ghost" onClick={() => refetch()}>Refresh</Button>}
              >
                {d?.demoMode && (
                  <div className="mb-2 border border-accent/40 bg-accent/10 p-2 text-[11px] text-accent">
                    <strong>DEMO MODE</strong> is active (MARKET_DATA_DEMO=1). Demo payloads are clearly labeled and never
                    presented as live data.
                  </div>
                )}
                <div className="overflow-auto">
                  <Table>
                    <THead>
                      <tr>
                        <Th>Provider</Th>
                        <Th align="center">Configured</Th>
                        <Th align="right">Requests</Th>
                        <Th align="right">Failures</Th>
                        <Th align="right">Avg latency</Th>
                        <Th align="right">Last OK</Th>
                        <Th>Status</Th>
                      </tr>
                    </THead>
                    <tbody>
                      {(d?.providers ?? []).map((p) => {
                        const req = Number(p.requests ?? 0);
                        const fail = Number(p.failures ?? 0);
                        const healthy = req === 0 || fail / Math.max(1, req) < 0.5;
                        return (
                          <Tr key={String(p.provider)}>
                            <Td align="left" className="!font-sans font-medium">{String(p.provider)}</Td>
                            <Td align="center">{p.configured ? "yes" : "no"}</Td>
                            <Td align="right">{req}</Td>
                            <Td align="right" className={fail > 0 ? "text-negative" : "text-muted"}>{fail}</Td>
                            <Td align="right" className="text-muted">{p.avgLatencyMs != null ? `${p.avgLatencyMs} ms` : "—"}</Td>
                            <Td align="right" className="text-muted">
                              {p.lastOkAt ? new Date(Number(p.lastOkAt)).toLocaleTimeString("en-GB", { hour12: false }) : "—"}
                            </Td>
                            <Td align="left"><DataStatusBadge status={healthy ? "live" : "unavailable"} /></Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </div>
                {healthHint(d)}
                <div className="mt-3 border border-border bg-surface p-2 text-[11px] leading-4 text-muted">
                  <div className="mb-1 font-semibold text-foreground">Optional provider keys (server-side env)</div>
                  <ul className="space-y-0.5">
                    <li>• <Code k="FMP_API_KEY" /> — economic calendar, stock screener, analyst estimates {d?.optionalKeys?.fmp ? "· configured" : "· not set"}</li>
                    <li>• <Code k="TWELVE_DATA_API_KEY" /> — reserved for future equity real-time {d?.optionalKeys?.twelveData ? "· configured" : "· not set"}</li>
                    <li>• <Code k="ALPHA_VANTAGE_API_KEY" /> — reserved fallback {d?.optionalKeys?.alphaVantage ? "· configured" : "· not set"}</li>
                    <li>• <Code k="DATABASE_PATH" /> — SQLite auth + account sync {d?.database?.ok ? `· connected (${d.database.userCount} users${d.database.sizeBytes != null ? `, ${(d.database.sizeBytes / 1024).toFixed(0)} KB` : ""})` : "· unavailable"}</li>
                  </ul>
                  <p className="mt-1.5 text-faint">
                    Keys are read only on the server and proxied through <span className="num">/api/*</span>; they are never
                    exposed to the browser bundle. Binance and CoinGecko public endpoints need no key.
                  </p>
                </div>
              </Panel>
            </TabsContent>

            {/* -------------------------------- account -------------------------------- */}
            <TabsContent value="account">
              <Panel title="Account & Session">
                <Row label="Signed in as">
                  <span className="text-xs text-foreground">{auth.user?.email ?? "—"}</span>
                </Row>
                <Row label="Session mode" hint="SQLite-backed accounts sync to this server; demo mode stores locally in the browser.">
                  {auth.mode === "server" ? <DataStatusBadge status="live" /> : <DataStatusBadge status="demo" />}
                </Row>
                <Row label="Account sync (SQLite)" hint={d?.database?.ok ? `Connected to ${d.database.path} — workspaces, watchlists, alerts and paper trades sync per user.` : "Database unavailable — data persists in this browser only."}>
                  <span className={cn("text-xs", d?.database?.ok ? "text-positive" : "text-accent")}>
                    {d?.database?.ok ? "Enabled" : "Local only"}
                  </span>
                </Row>
                <Row label="Sign out">
                  <Button size="sm" variant="outline" onClick={async () => { await auth.signOut(); router.push("/login"); }}>
                    Sign out
                  </Button>
                </Row>
              </Panel>
            </TabsContent>

            {/* ------------------------------- shortcuts ------------------------------- */}
            <TabsContent value="shortcuts">
              <Panel title="Keyboard Shortcuts">
                <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                  <Shortcut keys="Ctrl/⌘ + K" desc="Open command palette" />
                  <Shortcut keys="/" desc="Open command palette (when not typing)" />
                  <Shortcut keys="Ctrl/⌘ + B" desc="Toggle sidebar" />
                  <Shortcut keys="Ctrl/⌘ + Shift + L" desc="Toggle light/dark theme" />
                  <Shortcut keys="Alt + 1..9" desc="Switch to workspace #n" />
                  <Shortcut keys="F" desc="Toggle chart fullscreen (chart focused)" />
                  <Shortcut keys="Esc" desc="Cancel active drawing tool" />
                  <Shortcut keys="?" desc="This shortcut help" />
                </div>
                <div className="mt-3">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-faint">Go-to navigation (press g, then key)</div>
                  <div className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">
                    {NAV_MODULES.filter((m) => m.shortcut).map((m) => (
                      <Shortcut key={m.href} keys={m.shortcut!.replace(" ", " then ")} desc={m.label} />
                    ))}
                  </div>
                </div>
              </Panel>
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </PageShell>
  );
}

function Code({ k }: { k: string }) {
  return <code className="num rounded-none bg-background px-1 text-[10px] text-accent">{k}</code>;
}

function Shortcut({ keys, desc }: { keys: string; desc: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/50 py-1.5">
      <span className="text-[11px] text-muted">{desc}</span>
      <span className="num shrink-0 border border-border bg-surface px-1.5 py-0.5 text-[10px] text-foreground">{keys}</span>
    </div>
  );
}

function healthHint(d: unknown): React.ReactNode {
  if (d) return null;
  return (
    <div className="mt-2 text-[11px] text-faint">
      Provider health loads from <span className="num">/api/providers/health</span>; if it stays empty the API route may be cold — hit Refresh.
    </div>
  );
}

