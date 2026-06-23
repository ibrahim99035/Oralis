import { create } from "zustand";
import type { DentalCase, ToothData } from "@/types/dental";

export type ViewMode = "natural" | "denture" | "both";
export type ArchMode = "upper" | "lower" | "both";

interface DentalState {
  cases: DentalCase[];
  activeCaseId: string | null;
  selectedFdi: string | null;
  mode: ViewMode;
  arch: ArchMode;
  search: string;
  sidebarOpen: boolean;

  setActiveCase: (id: string) => void;
  selectTooth: (fdi: string | null) => void;
  setMode: (m: ViewMode) => void;
  setArch: (a: ArchMode) => void;
  setSearch: (q: string) => void;
  toggleSidebar: () => void;
  updateTooth: (fdi: string, patch: Partial<ToothData>) => void;
  addCase: (c: DentalCase) => void;
  importJson: (json: string) => void;
}

export const useDentalStore = create<DentalState>((set, get) => ({
  cases: [],
  activeCaseId: null,
  selectedFdi: null,
  mode: "natural",
  arch: "both",
  search: "",
  sidebarOpen: true,

  setActiveCase: (id) => set((s) => s.activeCaseId === id ? {} : { activeCaseId: id, selectedFdi: null }),
  selectTooth: (fdi) => set({ selectedFdi: fdi }),
  setMode: (mode) => set({ mode }),
  setArch: (arch) => set({ arch }),
  setSearch: (search) => set({ search }),
  toggleSidebar: () => set({ sidebarOpen: !get().sidebarOpen }),

  updateTooth: (fdi, patch) =>
    set((s) => ({
      cases: s.cases.map((c) =>
        c.id !== s.activeCaseId
          ? c
          : { ...c, teeth: c.teeth.map((t) => (t.fdi === fdi ? { ...t, ...patch } : t)) },
      ),
    })),

  addCase: (c) => set((s) => {
    const exists = s.cases.some((item) => item.id === c.id);
    const newCases = exists
      ? s.cases.map((item) => item.id === c.id ? c : item)
      : [c, ...s.cases];
    return { cases: newCases, activeCaseId: c.id };
  }),

  importJson: (json) => {
    try {
      const parsed = JSON.parse(json) as DentalCase;
      get().addCase(parsed);
    } catch (e) {
      console.error("Invalid case JSON", e);
    }
  },
}));

export function activeCase(s: DentalState): DentalCase | null {
  return s.cases.find((c) => c.id === s.activeCaseId) ?? null;
}
