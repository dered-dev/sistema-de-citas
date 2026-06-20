"use client";

import { useState } from "react";
import {
  AppointmentCalendar,
  type CalAppointment,
} from "@/components/appointment-calendar";
import { DoctorAppointmentActions } from "./appointment-actions";

export function MiAgendaView({
  listSlot,
  appointments,
  professional,
}: {
  listSlot: React.ReactNode;
  appointments: CalAppointment[];
  professional: { id: string; name: string };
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
        <AppointmentCalendar
          appointments={appointments}
          professionals={[professional]}
          showClient
          renderActions={(a) => (
            <DoctorAppointmentActions id={a.id} status={a.status} />
          )}
        />
      )}
    </div>
  );
}
