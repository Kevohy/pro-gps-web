"use client";

import { useState } from "react";
import { CalendarRange } from "lucide-react";
import { addDays, fmtDayShort, nairobiDay } from "@/lib/orders/format";

export type Preset = "today" | "yesterday" | "7d" | "30d" | "month" | "last_month" | "custom";
export type Range = { preset: Preset; from: string; to: string };

export const presetLabels: Record<Preset, string> = {
  today: "Today",
  yesterday: "Yesterday",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  month: "This month",
  last_month: "Last month",
  custom: "Custom range",
};

/** Calendar days in Nairobi time, inclusive. */
export function rangeFor(preset: Preset, custom?: { from: string; to: string }): Range {
  const today = nairobiDay(new Date());
  const monthStart = `${today.slice(0, 8)}01`;
  switch (preset) {
    case "today":
      return { preset, from: today, to: today };
    case "yesterday":
      return { preset, from: addDays(today, -1), to: addDays(today, -1) };
    case "7d":
      return { preset, from: addDays(today, -6), to: today };
    case "30d":
      return { preset, from: addDays(today, -29), to: today };
    case "month":
      return { preset, from: monthStart, to: today };
    case "last_month": {
      const end = addDays(monthStart, -1);
      return { preset, from: `${end.slice(0, 8)}01`, to: end };
    }
    case "custom":
      return { preset, from: custom?.from ?? addDays(today, -13), to: custom?.to ?? today };
  }
}

export const daysIn = (r: { from: string; to: string }) => {
  const out: string[] = [];
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) out.push(d);
  return out;
};

/** The same number of days immediately before the range, for comparisons. */
export const previousRange = (r: { from: string; to: string }) => {
  const n = daysIn(r).length;
  return { from: addDays(r.from, -n), to: addDays(r.from, -1) };
};

export const rangeText = (r: Range) => (r.from === r.to ? fmtDayShort(r.from) : `${fmtDayShort(r.from)} – ${fmtDayShort(r.to)}`);

export function DateRangeSelect({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const [from, setFrom] = useState(value.from);
  const [to, setTo] = useState(value.to);
  const today = nairobiDay(new Date());
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor="range-preset" className="sr-only">Date range</label>
      <div className="relative">
        <CalendarRange size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <select
          id="range-preset"
          value={value.preset}
          onChange={(e) => onChange(rangeFor(e.target.value as Preset, { from, to }))}
          className="h-10 appearance-none rounded-lg border border-line bg-panel pl-9 pr-8 text-sm font-medium text-ink focus:border-brand focus:outline-none"
        >
          {(Object.keys(presetLabels) as Preset[]).map((p) => (
            <option key={p} value={p}>{presetLabels[p]}</option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted" aria-hidden>▾</span>
      </div>
      {value.preset === "custom" ? (
        <div className="flex items-center gap-1.5">
          <label className="sr-only" htmlFor="range-from">From</label>
          <input id="range-from" type="date" max={to} value={from} onChange={(e) => { setFrom(e.target.value); if (e.target.value && e.target.value <= to) onChange({ preset: "custom", from: e.target.value, to }); }} className="h-10 rounded-lg border border-line bg-panel px-2 text-sm text-ink" />
          <span className="text-muted" aria-hidden>–</span>
          <label className="sr-only" htmlFor="range-to">To</label>
          <input id="range-to" type="date" min={from} max={today} value={to} onChange={(e) => { setTo(e.target.value); if (e.target.value && from <= e.target.value) onChange({ preset: "custom", from, to: e.target.value }); }} className="h-10 rounded-lg border border-line bg-panel px-2 text-sm text-ink" />
        </div>
      ) : (
        <span className="text-sm text-copy">{rangeText(value)}</span>
      )}
    </div>
  );
}
