import { TerminalShell } from "@/components/terminal/TerminalShell";

// The terminal is a dense, fully client-interactive workstation (persisted
// layouts, live charts, drag/resize). Opt this route tree out of Next's
// instant-navigation prerender validation, which cannot meaningfully
// validate client-driven segments (dev-only diagnostic).
export const instant = false;

export default function TerminalLayout({ children }: { children: React.ReactNode }) {
  return <TerminalShell>{children}</TerminalShell>;
}
