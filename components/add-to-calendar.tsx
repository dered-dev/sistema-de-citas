"use client";

import { googleCalendarUrl, buildIcs } from "@/lib/calendar-links";

/** Botones "Agregar a calendario": Google Calendar (link) + .ics (descarga). */
export function AddToCalendar({
  title,
  startISO,
  endISO,
  description,
}: {
  title: string;
  startISO: string;
  endISO: string;
  description?: string;
}) {
  const ev = { title, startISO, endISO, description };
  const gcal = googleCalendarUrl(ev);
  const ics =
    "data:text/calendar;charset=utf-8," + encodeURIComponent(buildIcs(ev));

  const cls =
    "rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs text-[var(--color-muted)] transition hover:border-[var(--color-accent)]/50 hover:text-[var(--color-text)]";

  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs text-[var(--color-faint)]">📅</span>
      <a href={gcal} target="_blank" rel="noopener noreferrer" className={cls}>
        Google
      </a>
      <a href={ics} download="cita.ics" className={cls}>
        .ics
      </a>
    </div>
  );
}
