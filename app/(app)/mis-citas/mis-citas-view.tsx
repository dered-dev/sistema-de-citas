"use client";

import { useState } from "react";
import {
  AppointmentCalendar,
  type CalAppointment,
} from "@/components/appointment-calendar";
import { RescheduleButton } from "./reschedule-button";
import { CancelButton } from "./cancel-button";

export function MisCitasView({
  listSlot,
  appointments,
  professionals,
}: {
  listSlot: React.ReactNode;
  appointments: CalAppointment[];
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
        <AppointmentCalendar
          appointments={appointments}
          professionals={professionals}
          showClient={false}
          renderActions={(a) => {
            const upcoming =
              a.status === "confirmed" &&
              new Date(a.starts_at).getTime() >= Date.now();
            if (!upcoming) return null;
            return (
              <div className="flex items-center gap-2">
                <RescheduleButton
                  id={a.id}
                  professionalId={a.professional_id}
                  professionalName={a.professionals?.name ?? "el profesional"}
                />
                <CancelButton id={a.id} />
              </div>
            );
          }}
        />
      )}
    </div>
  );
}
