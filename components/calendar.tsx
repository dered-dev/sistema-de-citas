"use client";

import { useState } from "react";

const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const DOW = ["L", "M", "M", "J", "V", "S", "D"];

function toDateStr(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

interface CalendarProps {
  /** Fecha seleccionada como "YYYY-MM-DD" o null */
  value: string | null;
  onSelect: (dateStr: string) => void;
  /** Días de la semana laborables (0=domingo..6=sábado). Si vacío, todos. */
  enabledWeekdays?: number[];
  /** Rangos de fechas bloqueadas (festivos/vacaciones), inclusivos. */
  disabledRanges?: { start: string; end: string }[];
}

export function Calendar({
  value,
  onSelect,
  enabledWeekdays,
  disabledRanges,
}: CalendarProps) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [view, setView] = useState(() => {
    const base = value ? new Date(value + "T00:00:00") : today;
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const year = view.getFullYear();
  const month = view.getMonth();

  // getDay(): 0=domingo. Convertimos a índice con lunes=0.
  const firstDay = new Date(year, month, 1).getDay();
  const offset = (firstDay + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (Date | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));

  const canGoPrev =
    year > today.getFullYear() ||
    (year === today.getFullYear() && month > today.getMonth());

  function isEnabled(date: Date) {
    if (date < today) return false;
    if (enabledWeekdays && enabledWeekdays.length > 0) {
      if (!enabledWeekdays.includes(date.getDay())) return false;
    }
    if (disabledRanges && disabledRanges.length > 0) {
      const str = toDateStr(date);
      const blocked = disabledRanges.some(
        (r) => str >= r.start && str <= r.end,
      );
      if (blocked) return false;
    }
    return true;
  }

  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <span className="font-medium">
          {MONTHS[month]} {year}
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setView(new Date(year, month - 1, 1))}
            disabled={!canGoPrev}
            className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border)] text-[var(--color-muted)] transition hover:text-[var(--color-text)] disabled:opacity-30"
            aria-label="Mes anterior"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => setView(new Date(year, month + 1, 1))}
            className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border)] text-[var(--color-muted)] transition hover:text-[var(--color-text)]"
            aria-label="Mes siguiente"
          >
            ›
          </button>
        </div>
      </div>

      <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs text-[var(--color-faint)]">
        {DOW.map((d, i) => (
          <div key={i}>{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((date, i) => {
          if (!date) return <div key={i} />;
          const str = toDateStr(date);
          const enabled = isEnabled(date);
          const selected = value === str;
          const isToday = date.getTime() === today.getTime();

          return (
            <button
              key={i}
              type="button"
              disabled={!enabled}
              onClick={() => onSelect(str)}
              className={[
                "relative grid h-10 place-items-center rounded-lg text-sm transition",
                selected
                  ? "bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] font-semibold text-white shadow-lg"
                  : enabled
                    ? "text-[var(--color-text)] hover:bg-[var(--color-surface-2)]"
                    : "cursor-not-allowed text-[var(--color-faint)]/40",
              ].join(" ")}
            >
              {date.getDate()}
              {isToday && !selected && (
                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[var(--color-accent-soft)]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
