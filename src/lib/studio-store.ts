import { create } from "zustand";
import { persist } from "zustand/middleware";
import { baseChoices, LESSONS } from "@/golf/presets";
import type { Choices, SavedSwing, Units } from "@/golf/types";

export type TabId = "why" | "setup" | "swing" | "place" | "study";

type State = {
  choices: Choices;
  units: Units;
  lessonId: string;
  tab: TabId;
  saves: SavedSwing[];
  setChoices: (partial: Partial<Choices>) => void;
  load: (choices: Choices, lessonId?: string) => void;
  setUnits: (units: Units) => void;
  setTab: (tab: TabId) => void;
  saveSwing: (name: string) => void;
  removeSave: (id: string) => void;
};

const storage = {
  getItem: (key: string) => (typeof window === "undefined" ? null : localStorage.getItem(key)),
  setItem: (key: string, value: string) => {
    if (typeof window !== "undefined") localStorage.setItem(key, value);
  },
  removeItem: (key: string) => {
    if (typeof window !== "undefined") localStorage.removeItem(key);
  },
};

export const useStudio = create<State>()(
  persist(
    (set, get) => ({
      choices: LESSONS[0]?.choices ?? baseChoices(),
      units: "yd",
      lessonId: LESSONS[0]?.id ?? "impact",
      tab: "why",
      saves: [],
      setChoices: (partial) => set({ choices: { ...get().choices, ...partial } }),
      load: (choices, lessonId) =>
        set({
          choices,
          lessonId: lessonId ?? get().lessonId,
        }),
      setUnits: (units) => set({ units }),
      setTab: (tab) => set({ tab }),
      saveSwing: (name) =>
        set({
          saves: [
            {
              id: crypto.randomUUID(),
              name: name.trim() || "Untitled swing",
              choices: get().choices,
            },
            ...get().saves,
          ].slice(0, 12),
        }),
      removeSave: (id) => set({ saves: get().saves.filter((s) => s.id !== id) }),
    }),
    {
      name: "lag-studio",
      skipHydration: true,
      storage: {
        getItem: (name) => {
          const raw = storage.getItem(name);
          return raw ? (JSON.parse(raw) as never) : null;
        },
        setItem: (name, value) => storage.setItem(name, JSON.stringify(value)),
        removeItem: (name) => storage.removeItem(name),
      },
      partialize: (state) =>
        ({
          choices: state.choices,
          units: state.units,
          lessonId: state.lessonId,
          tab: state.tab,
          saves: state.saves,
        }) as State,
    },
  ),
);
