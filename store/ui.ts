"use client";

import { create } from "zustand";

/** Transient UI coordination (dialogs shared between shell, canvas, pages). */
interface UiState {
  addWidgetOpen: boolean;
  addWidgetTarget: string | null;
  newWorkspaceOpen: boolean;
  openAddWidget: (leafId?: string | null) => void;
  closeAddWidget: () => void;
  openNewWorkspace: () => void;
  closeNewWorkspace: () => void;
}

export const useUi = create<UiState>()((set) => ({
  addWidgetOpen: false,
  addWidgetTarget: null,
  newWorkspaceOpen: false,
  openAddWidget: (leafId = null) => set({ addWidgetOpen: true, addWidgetTarget: leafId }),
  closeAddWidget: () => set({ addWidgetOpen: false }),
  openNewWorkspace: () => set({ newWorkspaceOpen: true }),
  closeNewWorkspace: () => set({ newWorkspaceOpen: false }),
}));
