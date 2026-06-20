"use client";

import { useState } from "react";
import type { AppointmentWithRelations } from "@/lib/types";
import { AdminCalendar } from "./admin-calendar";

export function ReservasView({
  listSlot,
  appointments,
  professionals,
}: {
  listSlot: React.ReactNode;
  appointments: AppointmentWithRelations[];
  professionals: { id: string; name: string }[];
}) {
  const [view, setView] = useState<"list" | "calendar">("list");

  return (
    <div>
      <div className="mb-4 inline-flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]/60 p-1">
        {(
          [
            ["list", "Lista"],
            ["calendar", "Calendario"],
          ] as ["list" | "calendar", string][]
        ).map(([v, label]) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              view === v
                ? "bg-[var(--color-surface-2)] text-[var(--color-text)]"
                : "text-[var(--color-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {view === "list" ? (
        listSlot
      ) : (
        <AdminCalendar
          appointments={appointments}
          professionals={professionals}
        />
      )}
    </div>
  );
}
