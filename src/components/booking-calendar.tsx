"use client";

import { useState } from "react";
import type { BookingDay } from "@/lib/booking-schedule";

type Props = {
  days: BookingDay[];
  today: string;
  selected: string;
  themeColor: string;
  iconColor: string;
  onSelect: (date: string) => void;
};

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

/** Month grid in which only dates with a free time can be picked; all others are greyed out. */
export function BookingCalendar({ days, today, selected, themeColor, iconColor, onSelect }: Props) {
  const open = new Set(days.filter((d) => d.times.some((t) => t.available)).map((d) => d.date));
  const firstMonth = today.slice(0, 7);
  const lastMonth = (days.at(-1)?.date ?? today).slice(0, 7);
  const [month, setMonth] = useState(() => (days.find((d) => open.has(d.date))?.date ?? today).slice(0, 7));

  const [year, monthNumber] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const dayCount = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }).format(date);
  const shift = (by: number) =>
    setMonth(new Date(Date.UTC(year, monthNumber - 1 + by, 1)).toISOString().slice(0, 7));

  const arrow =
    "size-9 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] disabled:cursor-not-allowed disabled:opacity-30";

  return (
    <div className="flex min-h-0 flex-col rounded-2xl border border-[var(--color-border)] p-3">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label="Previous month" disabled={month <= firstMonth} onClick={() => shift(-1)} className={arrow}>
          ‹
        </button>
        <p aria-live="polite" className="text-sm font-semibold text-[var(--color-text)]">
          {format(first, { month: "long", year: "numeric" })}
        </p>
        <button type="button" aria-label="Next month" disabled={month >= lastMonth} onClick={() => shift(1)} className={arrow}>
          ›
        </button>
      </div>
      <div className="grid flex-1 auto-rows-fr grid-cols-7 grid-rows-[auto] gap-1 text-center">
        {WEEKDAYS.map((name) => (
          <span key={name} className="py-1 text-xs font-medium text-[var(--color-text-muted)]">
            {name}
          </span>
        ))}
        {Array.from({ length: first.getUTCDay() }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length: dayCount }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, "0")}`;
          const available = open.has(date);
          return (
            <button
              key={date}
              type="button"
              disabled={!available}
              aria-pressed={selected === date}
              aria-label={format(new Date(`${date}T00:00:00Z`), { weekday: "long", month: "long", day: "numeric" })}
              onClick={() => onSelect(date)}
              className="min-h-10 rounded-lg text-sm font-medium text-[var(--color-text)] enabled:border enabled:border-[var(--color-border)] disabled:cursor-not-allowed disabled:text-[var(--color-text-muted)] disabled:opacity-35"
              style={selected === date ? { background: themeColor, borderColor: themeColor, color: iconColor } : undefined}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
