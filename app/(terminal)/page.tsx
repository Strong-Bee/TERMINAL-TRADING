import type { Metadata } from "next";
import { WorkspaceCanvas } from "@/components/terminal/WorkspaceCanvas";

export const metadata: Metadata = { title: "Overview" };


/**
 * Overview = the customizable multi-panel workspace. Users add/remove/resize/
 * drag widgets; layouts persist per workspace and can be switched from the
 * header or sidebar.
 */
export default function OverviewPage() {
  return <WorkspaceCanvas />;
}
