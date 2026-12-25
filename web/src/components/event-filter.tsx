"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { Filter } from "@/data/events";

/** Jour choisi dans « Cette semaine » : tout, le week-end, ou une date (AAAA-MM-JJ) */
export type DayFilter = "tout" | "week-end" | string;

type FilterState = {
  /** Date du jour (AAAA-MM-JJ), calculée côté serveur */
  today: string;
  filter: Filter;
  setFilter: (f: Filter) => void;
  query: string;
  setQuery: (q: string) => void;
  day: DayFilter;
  setDay: (d: DayFilter) => void;
};

const FilterContext = createContext<FilterState | null>(null);

/** Partage la recherche et les raccourcis du hero avec les sections de l'accueil */
export function EventFilterProvider({ today, children }: { today: string; children: ReactNode }) {
  const [filter, setFilter] = useState<Filter>("tout");
  const [query, setQuery] = useState("");
  const [day, setDay] = useState<DayFilter>("tout");
  return (
    <FilterContext.Provider value={{ today, filter, setFilter, query, setQuery, day, setDay }}>{children}</FilterContext.Provider>
  );
}

export function useEventFilter() {
  const ctx = useContext(FilterContext);
  if (!ctx) throw new Error("useEventFilter doit être utilisé dans <EventFilterProvider>");
  return ctx;
}
