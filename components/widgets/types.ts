import type { WidgetInstance } from "@/store/workspaces";

/** Common props passed to every workspace widget component. */
export interface WidgetProps {
  instance: WidgetInstance;
  leafId?: string;
}
